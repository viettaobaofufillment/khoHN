// Kiểm kê (tab "Kiểm tồn" ở /nx/ và việc "Kiểm kê" trên PDA). Gọi qua /api/nx/kiem/<việc>, dùng chung người, thẻ và phiên đăng nhập với Đóng thùng.
// Lưu trong bảng docs có sẵn (site "nx"), ở các mục không mở cho /api/nx/db: "tondot" = đợt đang kiểm, "tonke" = file tồn chia phần, "tonkhu" = khu đã giao cho từng người, "tondem" = số đếm, mỗi kệ một dòng.
// PDA quét kệ, quét SKU, gõ số đều chạy trong máy; bấm "Xong kệ" mới gọi một lần, gửi lại nhiều lần vẫn chỉ là một dòng.
// Máy chủ chỉ cất giữ. Đọc file, chia lịch, tìm chỗ bất thường làm ở trình duyệt: public/kiemton-chung.js. Không ghi gì sang BEST, không đổi tồn.
import { json, Bad, bad, whoami, UI } from "./dongthung.js";

const DAY = /^20\d\d-\d\d-\d\d$/, UID = /^[0-9a-f]{20}$/, NX = "site = 'nx' AND col = ";
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);   // giờ Việt Nam
const day = v => DAY.test(v || "") ? v : bad("bad_value", "Ngày không hợp lệ"), uid = v => UID.test(v || "") ? v : bad("bad_value", "Mã không hợp lệ");
const str = (v, n, what) => typeof v === "string" && v.length <= n ? v : bad("bad_value", `${what} không hợp lệ`), ds = (v, n, m, what) => Array.isArray(v) && v.length <= n ? v.map(x => str(x, m, what)) : bad("bad_value", `${what} không hợp lệ`);
const mang = (v, n, what) => Array.isArray(v) && v.length <= n ? v : bad("bad_value", `${what} không hợp lệ`), so = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e7 ? v : bad("bad_value", "Số lượng không hợp lệ");
const nguyen = (v, lo, hi, what) => Number.isInteger(v) && v >= lo && v <= hi ? v : bad("bad_value", `${what} phải từ ${lo} đến ${hi}`), per = v => nguyen(v, 1, 500, "Số kệ mỗi ngày");
const put = (env, col, id, o) => env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) VALUES ('nx', ?, ?, ?, ?) ON CONFLICT (site, col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(col, id, JSON.stringify(o), new Date().toISOString());
const lay = async env => { const r = await env.DB.prepare(`SELECT data FROM docs WHERE ${NX}'tondot' AND id = 'nay'`).first(); return r ? JSON.parse(r.data) : null; };
const phan = (env, col, k, sau = "") => env.DB.prepare(`SELECT data, updated_at u FROM docs WHERE ${NX}? AND id >= ? AND id < ? AND updated_at > ? ORDER BY id`).bind(col, k + "|", k + "}", sau);
const noi = r => "[" + r.results.map(x => x.data).join(",") + "]", raw = s => new Response(s, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });   // ghép chữ, không đọc lại từng phần
const ban = (env, dot, me) => env.DB.prepare(`SELECT COUNT(*) || ' ' || IFNULL(MAX(updated_at), '') v FROM docs WHERE ${NX}'tonkhu' AND id >= ? AND id < ? AND json_extract(data, '$.who') = ?`).bind(dot.id + "|", dot.id + "}", me.id);   // đổi khi quản lý giao thêm hoặc đổi người

/* ---------- Nhân viên trên PDA ---------- */
async function viec(env, me, dot) {
  if (!dot) return json({ today: today(), ui: UI, dot: null, khu: [], dem: [], v: "" });
  const [k, v] = await env.DB.batch([env.DB.prepare(`SELECT id, data FROM docs WHERE ${NX}'tonkhu' AND id >= ? AND id < ? AND json_extract(data, '$.who') = ? AND json_array_length(data, '$.ke') > 0 ORDER BY id`).bind(dot.id + "|", dot.id + "}", me.id), ban(env, dot, me)]);
  const dem = k.results.length ? await env.DB.batch(k.results.map(x => phan(env, "tondem", x.id))) : [];
  return raw(`{"today":"${today()}","ui":${UI},"dot":${JSON.stringify(dot.id)},"ng":${JSON.stringify(dot.ng || null)},"v":${JSON.stringify(v.results[0].v)},"khu":${noi(k)},"dem":[${dem.flatMap(r => r.results.map(x => x.data)).join(",")}]}`);
}
async function xong(env, me, dot, b) {
  const id = uid(b.khu), loc = str(b.loc, 60, "Kệ"), key = `${dot?.id}|${id}`, n = nguyen;
  const lines = mang(b.lines, 500, "Số đếm").map(r => Array.isArray(r) && r.length === 4 ? [str(r[0], 160, "SKU"), so(r[1]), n(r[2], 0, 999999, "Số đếm"), mang(r[3], 20, "Lần đếm").map(x => n(x, 0, 999999, "Số đếm"))] : bad("bad_value", "Số đếm không hợp lệ")), them = mang(b.them, 200, "Hàng ghi thêm").map(r => Array.isArray(r) && r.length === 2 ? [str(r[0], 160, "Mã"), n(r[1], 1, 999999, "Số đếm")] : bad("bad_value", "Hàng ghi thêm không hợp lệ"));
  const [k, c] = await env.DB.batch([env.DB.prepare(`SELECT json_extract(data, '$.day') day, json_extract(data, '$.lai') lai FROM docs WHERE ${NX}'tonkhu' AND id = ?`).bind(key), env.DB.prepare(`SELECT json_extract(data, '$.who') who, (SELECT name FROM pack_user WHERE id = json_extract(docs.data, '$.who')) ten FROM docs WHERE ${NX}'tondem' AND id = ?`).bind(key + "|" + loc)]);
  if (!dot || !k.results.length) bad("no_khu", "Khu này không còn trong đợt kiểm, số của kệ chưa được ghi", 409); if (c.results[0] && c.results[0].who !== me.id) bad("da_dem", `${c.results[0].ten || "Người khác"} đã đếm kệ này rồi, giữ số của người đó`, 409);
  // quản lý vừa đổi người mà kệ chưa ai đếm thì vẫn nhận, không bỏ công đã đếm
  const r = await env.DB.batch([put(env, "tondem", key + "|" + loc, { khu: id, loc, who: me.id, day: today(), at: new Date().toISOString(), ...(k.results[0].lai ? { lai: true } : {}), lines, them }), ban(env, dot, me)]);
  return json({ ok: true, v: r[1].results[0].v });
}

export async function handleKiem(request, env, act) {
  const post = request.method === "POST", url = new URL(request.url);
  try {
    let b = {}; if (post) { b = await request.json().catch(() => null); if (!b || typeof b !== "object" || Array.isArray(b)) bad("bad_body", "Dữ liệu gửi lên không hợp lệ"); } else if (request.method !== "GET") bad("method", "Phương thức không hỗ trợ", 405);
    const me = await whoami(request, env), at = new Date().toISOString(), lam = (post ? "POST " : "GET ") + act; if (me.role === "in") bad("forbidden", "Trạm in không dùng được phần này", 403); const dot = await lay(env);
    if (lam === "GET viec") return await viec(env, me, dot);
    if (lam === "POST xong") return await xong(env, me, dot, b);
    if (me.role !== "ql") bad("forbidden", "Chỉ quản lý xem được phần này", 403);
    const nguoi = () => env.DB.prepare("SELECT u.id, u.name, u.role, u.active, EXISTS (SELECT 1 FROM pack_card c WHERE c.user = u.id) the FROM pack_user u WHERE u.role <> 'in' ORDER BY u.name");
    if (lam === "GET tai") {
      const u = (await nguoi().all()).results; if (!dot) return json({ today: today(), at, dot: null, nguoi: u });
      const r = (await env.DB.batch([phan(env, "tonke", dot.lan), phan(env, "tonkhu", dot.id), phan(env, "tondem", dot.id)])).map(noi);
      return raw(`{"today":"${today()}","at":"${at}","dot":${JSON.stringify(dot)},"nguoi":${JSON.stringify(u)},"ton":${r[0]},"khu":${r[1]},"dem":${r[2]}}`);
    }
    if (lam === "GET tien") {   // chỉ phần vừa thay đổi
      const sau = str(url.searchParams.get("sau"), 30, "Thời điểm"); if (!dot) return json({ today: today(), at, dot: null });
      const r = (await env.DB.batch([phan(env, "tonkhu", dot.id, sau), phan(env, "tondem", dot.id, sau)])).map(noi); return raw(`{"today":"${today()}","at":"${at}","dot":${JSON.stringify(dot)},"khu":${r[0]},"dem":${r[1]}}`);
    }
    if (lam === "POST ton") {   // từng phần của file tồn; chưa dùng cho tới khi gọi "chot"
      const lan = uid(b.lan), i = nguyen(b.i, 0, 99, "Phần"); if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 1500) bad("bad_value", "File tồn không hợp lệ");
      const rows = b.rows.map(r => Array.isArray(r) && r.length === 7 ? [str(r[0], 80, "Khách"), str(r[1], 60, "Kệ"), str(r[2], 160, "SKU"), str(r[3], 200, "Tên hàng"), str(r[4], 60, "Tình trạng"), so(r[5]), str(r[6], 200, "Mã vạch")] : bad("bad_value", "Dòng tồn không hợp lệ"));
      await put(env, "tonke", lan + "|" + String(i).padStart(2, "0"), rows).run(); return json({ ok: true });
    }
    if (lam === "POST chot") {   // đổi sang file tồn mới; moi: bắt đầu đợt mới
      const lan = uid(b.lan), n = (await env.DB.prepare(`SELECT COUNT(*) n FROM docs WHERE ${NX}'tonke' AND id >= ? AND id < ?`).bind(lan + "|", lan + "}").first()).n; if (!n || n !== b.n) bad("thieu", "File tồn chưa lên đủ, hãy đưa lại", 409);
      const cu = b.moi || !dot ? { id: uid(b.id), start: day(b.start), per: per(b.per), thu: [], bo: [], ng: dot?.ng || { c: 10, p: 20, m: 3 }, by: me.id } : dot;
      await env.DB.batch([put(env, "tondot", "nay", { ...cu, lan, file: str(b.file, 200, "Tên file"), at }), env.DB.prepare(`DELETE FROM docs WHERE ${NX}'tonke' AND NOT (id >= ? AND id < ?)`).bind(lan + "|", lan + "}")]); return json({ ok: true });
    }
    if (!dot) bad("no_dot", "Chưa có file tồn, hãy đưa file tồn lên trước", 409); if (post && b.dot !== dot.id) bad("doi_dot", "Đã có đợt kiểm mới, hãy tải lại trang", 409);
    if (lam === "POST dat") {   // cách chia lịch và ngưỡng bắt đếm lại
      const g = b.ng && { c: nguyen(b.ng.c, 1, 100000, "Số cái"), p: nguyen(b.ng.p, 1, 1000, "Số phần trăm"), m: nguyen(b.ng.m, 1, 100000, "Số cái ít nhất") };
      await put(env, "tondot", "nay", { ...dot, start: b.start ? day(b.start) : dot.start, per: b.per == null ? dot.per : per(b.per), thu: b.thu ? ds(b.thu, 1000, 60, "Dãy") : dot.thu, bo: b.bo ? ds(b.bo, 1000, 60, "Dãy") : dot.bo, ng: g || dot.ng }).run(); return json({ ok: true });
    }
    if (lam === "POST giao") {   // giao khu mới, hoặc ghi lại khu cũ (bỏ bớt kệ chưa đếm, đổi số theo file tồn mới). Khu không xóa hẳn, để PDA đang mất mạng vẫn gửi được số đã đếm
      const L = mang(b.khu, 200, "Khu").map(k => ({ id: uid(k?.id), day: day(k.day), who: str(k.who, 40, "Người kiểm"), ke: ds(k.ke, 3000, 60, "Kệ"), hong: Object.fromEntries(Object.entries(k.hong || {}).slice(0, 3000).map(([l, n]) => [str(l, 60, "Kệ"), so(n)])), ...(k.lai ? { lai: true } : {}),
        lines: mang(k.lines, 6000, "Dòng").map(r => Array.isArray(r) && (r.length === 6 || r.length === 7) ? [str(r[0], 60, "Kệ"), str(r[1], 160, "SKU"), so(r[2]), ...r.slice(3).map(x => str(x, 200, "Chữ"))] : bad("bad_value", "Dòng không hợp lệ")) }));
      const [g, d, u] = await env.DB.batch([env.DB.prepare(`SELECT json_extract(data, '$.id') id, json_extract(data, '$.ke') ke, json_extract(data, '$.at') at, json_extract(data, '$.by') by FROM docs WHERE ${NX}'tonkhu' AND id >= ? AND id < ? AND json_extract(data, '$.lai') IS NULL`).bind(dot.id + "|", dot.id + "}"), env.DB.prepare(`SELECT json_extract(data, '$.loc') loc FROM docs WHERE ${NX}'tondem' AND id >= ? AND id < ?`).bind(dot.id + "|", dot.id + "}"), env.DB.prepare("SELECT id FROM pack_user WHERE active = 1 AND role <> 'in'")]);
      const cu = new Map(g.results.map(x => [x.id, x])), sua = new Set(L.map(k => k.id)), ban2 = new Set(g.results.filter(x => !sua.has(x.id)).flatMap(x => JSON.parse(x.ke))), da = new Set(d.results.map(x => x.loc)), ai = new Set(u.results.map(x => x.id));
      for (const k of L) if (!cu.has(k.id)) { if (!ai.has(k.who)) bad("no_user", "Người kiểm không còn trong danh sách"); if (!k.ke.length) bad("bad_value", "Khu không có kệ nào"); if (!k.lai && k.ke.some(l => ban2.has(l) || da.has(l))) bad("da_giao", "Có kệ vừa được giao hoặc đếm rồi, hãy tải lại trang", 409); }   // hai quản lý cùng bấm
      await env.DB.batch(L.map(k => put(env, "tonkhu", dot.id + "|" + k.id, { ...k, by: cu.get(k.id)?.by || me.id, at: cu.get(k.id)?.at || at }))); return json({ ok: true });
    }
    if (lam === "POST doi") {   // đổi người, kệ đã đếm giữ nguyên số
      const r = await env.DB.prepare(`UPDATE docs SET data = json_set(data, '$.who', ?1), updated_at = ?2 WHERE ${NX}'tonkhu' AND id = ?3 AND EXISTS (SELECT 1 FROM pack_user WHERE id = ?1 AND active = 1 AND role <> 'in')`).bind(str(b.who, 40, "Người kiểm"), at, dot.id + "|" + uid(b.id)).run(); if (!r.meta.changes) bad("no_khu", "Không đổi được, hãy tải lại trang", 404); return json({ ok: true });
    }
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) { if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status); throw e; }
}
