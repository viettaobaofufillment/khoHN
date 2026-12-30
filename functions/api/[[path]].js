// API cho trang Lịch công Kho HN — chạy trên Cloudflare Pages Functions.
//   GET  /api/config                 → { auth, ai } (không cần mật khẩu)
//   POST /api/login                  → kiểm tra mật khẩu nhóm
//   GET  /api/:tầng/version                → số phiên bản dữ liệu của tầng (tăng mỗi lần ghi)
//   GET  /api/:tầng/live                   → WebSocket: máy chủ tự báo khi có người ghi (lib/tin.js)
//   GET  /api/:tầng/db/:col?w=[[f,op,v]]   → danh sách tài liệu theo điều kiện
//   GET|PUT|PATCH|DELETE /api/:tầng/db/:col/:id
//   POST /api/:tầng/ai                     → đọc ảnh, trả JSON
//   GET|POST /api/nx/pack/:việc            → đóng thùng bằng PDA (lib/dongthung.js)
//   GET|POST /api/nx/hang/:việc            → lịch hàng đến (lib/hangden.js)
//   GET|POST /api/nx/kiem/:việc            → kiểm kê tồn kho, cả PDA (lib/kiemton.js)
//   GET|POST /api/nx/sodo/:việc            → sơ đồ kho theo file tồn, chỉ quản lý (lib/sodo.js)
// Mỗi tầng (hn1, hn2, ...) có dữ liệu riêng, không đọc/ghi lẫn nhau.
// Biến môi trường: DB (D1), TEAM_PASSWORD (tuỳ chọn),
//   ANTHROPIC_API_KEY (tuỳ chọn: có thì đọc ảnh bằng Claude, tính phí theo tài khoản Anthropic),
//   AI (binding Workers AI: dùng khi không có key Anthropic, miễn phí trong hạn mức ngày của Cloudflare),
//   AI_MODEL (tuỳ chọn: đổi mô hình Workers AI, mặc định WAI_MODEL bên dưới),
//   KDOCS_URL, KDOCS_TOKEN (tuỳ chọn: có thì lịch hàng đến tự lấy từ sheet KDocs, xem lib/hangden.js),
//   AI_THINKING (tuỳ chọn: "1" để mô hình Workers AI suy nghĩ trước khi trả lời; chậm và tốn hạn mức hơn).

import { handlePack } from "../../lib/dongthung.js";
import { join, secret, tell } from "../../lib/tin.js";
import { handleHang } from "../../lib/hangden.js";
import { handleKiem } from "../../lib/kiemton.js";
import { handleSodo } from "../../lib/sodo.js";

const SITES = new Set(["hn1", "hn2", "nx"]);   // thêm tầng mới vào đây; "nx" = bộ phận Nhập xuất (trang riêng như một tầng)
// Mọi tầng dùng chung các bảng này (dữ liệu vẫn tách theo tầng); "posdays" là vị trí đứng theo ngày của tầng 1;
// "suco" là bảng sự cố nhặt/đóng sai theo mã đơn; "vattu" là phiếu đề xuất vật tư tiêu hao;
// "kiemton" là lịch kiểm tồn kho và số đếm (trang Nhập xuất).
const COLS = new Set(["chamcong", "lichtuan", "loi", "hotro", "gopy", "cauhinh", "posdays", "suco", "vattu", "kiemton"]);
const OPS = { "==": "=", "!=": "!=", ">=": ">=", "<=": "<=", ">": ">", "<": "<" };
const MODEL = "claude-opus-5-5";
const WAI_MODEL = "@cf/google/gemma-4-26b-a4b-it";   // mô hình đọc ảnh miễn phí trên Cloudflare

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (status, code, message) => json({ error: { code, message } }, status);

function authed(request, env) {
  if (!env.TEAM_PASSWORD) return true;
  const got = request.headers.get("x-kho-key") || secret(request, "k");
  if (got.length !== env.TEAM_PASSWORD.length) return false;
  let d = 0; for (let i = 0; i < got.length; i++) d |= got.charCodeAt(i) ^ env.TEAM_PASSWORD.charCodeAt(i);
  return d === 0;
}

const bump = (env, site) => env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, 1) ON CONFLICT (k) DO UPDATE SET v = v + 1 RETURNING v").bind("version:" + site);
const verOf = (env, site) => env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind("version:" + site);
// Ghi xong: trả số phiên bản cho máy vừa ghi, báo các máy khác kèm nội dung mới để khỏi phải tải lại. Bản ghi quá lớn thì chỉ báo tên
const wrote = (env, later, site, col, id, data, v, back) => {
  const s = JSON.stringify(data); later(tell(env, site, { c: col, id, v, ...(s.length > 200000 ? { big: 1 } : { d: data }) }));
  return json({ ok: true, v, ...(back ? { data } : {}) });
};
const getDoc = async (env, site, col, id) => {
  const r = await env.DB.prepare("SELECT data FROM docs WHERE site = ? AND col = ? AND id = ?").bind(site, col, id).first();
  return r ? JSON.parse(r.data) : null;
};
const putDoc = async (env, site, col, id, data) =>
  (await env.DB.batch([
    env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (site, col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
      .bind(site, col, id, JSON.stringify(data), new Date().toISOString()),
    bump(env, site),
  ]))[1].results[0].v;

async function handleDb(request, env, later, site, col, id) {
  if (!COLS.has(col)) return fail(404, "not_found", "Không có bảng dữ liệu này");
  const m = request.method;
  if (!id) {
    if (m !== "GET") return fail(405, "method", "Chỉ hỗ trợ GET");
    let where = [];
    try { where = JSON.parse(new URL(request.url).searchParams.get("w") || "[]"); } catch { return fail(400, "bad_query", "Điều kiện lọc sai"); }
    let sql = "SELECT id, data FROM docs WHERE site = ? AND col = ?"; const args = [site, col];
    for (const [f, op, v] of where) {
      if (!/^[A-Za-z0-9_]+$/.test(String(f)) || !OPS[op]) return fail(400, "bad_query", "Điều kiện lọc sai");
      sql += ` AND json_extract(data, '$.${f}') ${OPS[op]} ?`; args.push(v);
    }
    const [ver, { results }] = await env.DB.batch([verOf(env, site), env.DB.prepare(sql + " ORDER BY id").bind(...args)]);   // v = phiên bản lúc đọc, để máy biết bản này đã gồm những thay đổi nào
    return json({ v: ver.results[0]?.v ?? 0, docs: results.map(r => ({ id: r.id, data: JSON.parse(r.data) })) });
  }
  if (m === "GET") {
    const [ver, { results: [r] }] = await env.DB.batch([verOf(env, site), env.DB.prepare("SELECT data FROM docs WHERE site = ? AND col = ? AND id = ?").bind(site, col, id)]);
    const data = r ? JSON.parse(r.data) : null; return json({ v: ver.results[0]?.v ?? 0, id, exists: !!data, data });
  }
  if (m === "DELETE") {
    const r = await env.DB.batch([env.DB.prepare("DELETE FROM docs WHERE site = ? AND col = ? AND id = ?").bind(site, col, id), bump(env, site)]);
    return wrote(env, later, site, col, id, null, r[1].results[0].v);
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400, "bad_body", "Dữ liệu gửi lên không hợp lệ");
  if (m === "PUT") return wrote(env, later, site, col, id, body, await putDoc(env, site, col, id, body));
  if (m === "PATCH") {
    const cur = await getDoc(env, site, col, id);
    if (!cur) return fail(404, "not_found", "Bản ghi không còn tồn tại");
    const data = { ...cur, ...body }; return wrote(env, later, site, col, id, data, await putDoc(env, site, col, id, data), true);
  }
  return fail(405, "method", "Phương thức không hỗ trợ");
}

// Lấy khối JSON đầu tiên trong câu trả lời của AI
function extractJson(text) {
  const s = String(text || "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try { return JSON.parse(s); } catch {}
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch {} }
  return null;
}

// Kiểm tra dữ liệu gửi lên: { prompt, images:[{type,data(base64)}] }
async function readAiBody(request) {
  const body = await request.json().catch(() => null);
  const prompt = String(body?.prompt || "");
  const images = Array.isArray(body?.images) ? body.images.slice(0, 5) : [];
  if (!prompt) return { err: fail(400, "bad_body", "Thiếu nội dung yêu cầu") };
  for (const im of images)
    if (!/^image\/(jpeg|png|webp|gif)$/.test(im?.type || "") || typeof im?.data !== "string") return { err: fail(400, "image_rejected", "Ảnh không hợp lệ") };
  return { prompt, images };
}

async function handleAi(request, env) {
  if (!env.ANTHROPIC_API_KEY && !env.AI) return fail(503, "ai_disabled", "Chưa bật tính năng đọc ảnh cho trang");
  const { err, prompt, images } = await readAiBody(request);
  if (err) return err;
  return env.ANTHROPIC_API_KEY ? aiClaude(env, prompt, images) : aiWorkers(env, prompt, images);
}

// Đọc ảnh bằng Workers AI (Cloudflare) — miễn phí trong hạn mức hằng ngày
async function aiWorkers(env, prompt, images) {
  const content = images.map(im => ({ type: "image_url", image_url: { url: `data:${im.type};base64,${im.data}` } }));
  content.push({ type: "text", text: prompt + "\nChỉ trả lời bằng một khối JSON, không giải thích thêm." });
  const model = env.AI_MODEL || WAI_MODEL;
  const input = { messages: [{ role: "user", content }], max_completion_tokens: 8192, temperature: 0.1 };
  // Gemma/Qwen mặc định có thể "suy nghĩ" lâu: tắt trừ khi AI_THINKING = "1" (mô hình khác không nhận tham số này)
  if (/gemma|qwen/i.test(model)) input.chat_template_kwargs = { enable_thinking: env.AI_THINKING === "1" };
  let res;
  try {
    res = await env.AI.run(model, input);
  } catch (e) {
    const msg = String(e?.message || e);
    if (/429|rate|capacity|3040/i.test(msg)) return fail(429, "rate_limited", "Máy chủ AI đang bận, thử lại sau ít phút");
    if (/neuron|quota|limit.*(day|daily)|4006/i.test(msg)) return fail(429, "rate_limited", "Đã hết lượt đọc ảnh miễn phí hôm nay (tính lại lúc 7 giờ sáng)");
    if (/image|decode|too large|size/i.test(msg)) return fail(400, "image_rejected", msg);
    return fail(502, "ai_error", "Lỗi AI Cloudflare: " + msg);
  }
  const msg = res?.choices?.[0]?.message;
  const text = typeof res?.response === "string" ? res.response
    : res?.response && typeof res.response === "object" ? JSON.stringify(res.response)
    : typeof msg?.content === "string" ? msg.content
    : Array.isArray(msg?.content) ? msg.content.map(p => p?.text || "").join("") : "";
  const out = extractJson(text);
  if (out == null) return fail(502, "bad_output", "AI trả kết quả không đúng dạng, thử lại hoặc chụp ảnh rõ hơn");
  return json({ result: out, engine: "workers-ai", usage: res?.usage || null });
}

// Đọc ảnh bằng Claude (cần ANTHROPIC_API_KEY)
async function aiClaude(env, prompt, images) {
  const content = images.map(im => ({ type: "image", source: { type: "base64", media_type: im.type, data: im.data } }));
  content.push({ type: "text", text: prompt });

  // Gọi thẳng Messages API (không dùng SDK để gói code nhỏ khi tải lên Cloudflare)
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 16000, fallbacks: "default", messages: [{ role: "user", content }] }),
  });
  const res = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = res?.error?.message || `Lỗi API Claude (${r.status})`;
    if (r.status === 429) return fail(429, "rate_limited", "Đang gửi quá nhiều yêu cầu");
    if (r.status === 400) return fail(400, "image_rejected", msg);
    return fail(502, "ai_error", msg);
  }
  if (res.stop_reason === "refusal") return fail(422, "refused", "Claude từ chối xử lý ảnh này");
  const text = res.content.filter(b => b.type === "text").map(b => b.text).join("");
  const out = extractJson(text);
  if (out == null) return fail(502, "bad_output", "Không đọc được kết quả từ Claude");
  return json({ result: out, engine: "claude" });
}

export async function onRequest({ request, env, params, waitUntil }) {
  const later = p => waitUntil(p);
  const parts = [].concat(params.path || []).map(decodeURIComponent);
  const [first, area, col] = parts;
  try {
    if (first === "config") return json({ auth: !!env.TEAM_PASSWORD, ai: !!(env.ANTHROPIC_API_KEY || env.AI) });
    if (!authed(request, env)) return fail(401, "permission_denied", "Sai mật khẩu nhóm");
    if (first === "login") return json({ ok: true });
    // còn lại: /api/:tầng/version | /api/:tầng/db/... | /api/:tầng/ai
    const site = first;
    if (!SITES.has(site)) return fail(404, "not_found", "Không có tầng này");
    if (area === "version") {
      const r = await verOf(env, site).first();
      return json({ v: r?.v ?? 0 });
    }
    if (area === "live") return await join(request, env, site);
    if (area === "pack" && site === "nx") return await handlePack(request, env, col, later);
    if (area === "hang" && site === "nx") return await handleHang(request, env, col);
    if (area === "kiem" && site === "nx") return await handleKiem(request, env, col);
    if (area === "sodo" && site === "nx") return await handleSodo(request, env, col);
    if (area === "db") return await handleDb(request, env, later, site, col, parts.length > 3 ? parts.slice(3).join("/") : undefined);
    if (area === "ai" && request.method === "POST") return await handleAi(request, env);
    return fail(404, "not_found", "Không có đường dẫn này");
  } catch (err) {
    return fail(500, "server_error", String(err?.message || err));
  }
}
