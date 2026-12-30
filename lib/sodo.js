// Sơ đồ kho (tab "Sơ đồ kho" ở /nx/). Gọi qua /api/nx/sodo/<việc>, chỉ quản lý, dùng chung phiên đăng nhập với Đóng thùng.
// Lưu trong bảng docs có sẵn (site "nx"), ở các mục không mở cho /api/nx/db: "sodo" id "khung" = bản vẽ mặt bằng và màu của khách, "sodo" id "nay" = file tồn đang dùng, "sodoton" = file tồn chia phần.
// Mã nguồn để công khai nên khung và hàng tồn chỉ nằm ở đây, không ghi vào mã. Tách hẳn khỏi đợt kiểm ở tab Kiểm tồn: đổi file tồn bên này không đụng lịch kiểm.
import { json, Bad, bad, whoami } from "./dongthung.js";

const UID = /^[0-9a-f]{20}$/, NX = "site = 'nx' AND col = ";
const uid = v => UID.test(v || "") ? v : bad("bad_value", "Mã không hợp lệ"), str = (v, n, what) => typeof v === "string" && v.length <= n ? v : bad("bad_value", `${what} không hợp lệ`);
const so = v => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 1e7 ? v : bad("bad_value", "Số lượng không hợp lệ"), nguyen = (v, lo, hi, what) => Number.isInteger(v) && v >= lo && v <= hi ? v : bad("bad_value", `${what} không hợp lệ`);
const put = (env, col, id, o) => env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) VALUES ('nx', ?, ?, ?, ?) ON CONFLICT (site, col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(col, id, JSON.stringify(o), new Date().toISOString());
const raw = s => new Response(s, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export async function handleSodo(request, env, act) {
  const post = request.method === "POST";
  try {
    let b = {}; if (post) { b = await request.json().catch(() => null); if (!b || typeof b !== "object" || Array.isArray(b)) bad("bad_body", "Dữ liệu gửi lên không hợp lệ"); } else if (request.method !== "GET") bad("method", "Phương thức không hỗ trợ", 405);
    const me = await whoami(request, env); if (me.role !== "ql") bad("forbidden", "Chỉ quản lý xem được phần này", 403); const lam = (post ? "POST " : "GET ") + act;
    if (lam === "GET tai") {   // co = bản máy đang giữ, chưa có gì mới thì khỏi gửi lại
      const r = new Map((await env.DB.prepare(`SELECT id, data, updated_at u FROM docs WHERE ${NX}'sodo' AND id IN ('khung', 'nay')`).all()).results.map(x => [x.id, x])), k = r.get("khung"), n = r.get("nay"), ban = `${k?.u || ""} ${n?.u || ""}`;
      if (new URL(request.url).searchParams.get("co") === ban) return json({ cu: true }); const lan = n && JSON.parse(n.data).lan;
      const t = lan ? (await env.DB.prepare(`SELECT data FROM docs WHERE ${NX}'sodoton' AND id >= ? AND id < ? ORDER BY id`).bind(lan + "|", lan + "}").all()).results : [];
      return raw(`{"ban":${JSON.stringify(ban)},"khung":${k?.data || null},"nay":${n?.data || null},"ton":[${t.map(x => x.data).join(",")}]}`);
    }
    if (lam === "POST ton") {   // từng phần của file tồn; chưa dùng cho tới khi gọi "chot"
      const lan = uid(b.lan), i = nguyen(b.i, 0, 99, "Phần"); if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 1500) bad("bad_value", "File tồn không hợp lệ");
      const rows = b.rows.map(r => Array.isArray(r) && r.length === 5 ? [str(r[0], 80, "Khách"), str(r[1], 60, "Kệ"), str(r[2], 160, "SKU"), str(r[3], 200, "Tên hàng"), so(r[4])] : bad("bad_value", "Dòng tồn không hợp lệ"));
      await put(env, "sodoton", lan + "|" + String(i).padStart(2, "0"), rows).run(); return json({ ok: true });
    }
    if (lam === "POST chot") {   // đổi sang file tồn mới, bỏ file cũ
      const lan = uid(b.lan), n = (await env.DB.prepare(`SELECT COUNT(*) n FROM docs WHERE ${NX}'sodoton' AND id >= ? AND id < ?`).bind(lan + "|", lan + "}").first()).n; if (!n || n !== b.n) bad("thieu", "File tồn chưa lên đủ, hãy đưa lại", 409);
      await env.DB.batch([put(env, "sodo", "nay", { lan, file: str(b.file, 200, "Tên file"), at: new Date().toISOString(), by: me.id }), env.DB.prepare(`DELETE FROM docs WHERE ${NX}'sodoton' AND NOT (id >= ? AND id < ?)`).bind(lan + "|", lan + "}")]); return json({ ok: true });
    }
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) { if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status); throw e; }
}
