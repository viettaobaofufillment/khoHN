// Lịch hàng đến (tab "Hàng đến" ở /nx/). Gọi qua /api/nx/hang/<việc>, chỉ quản lý, dùng chung phiên đăng nhập với Đóng thùng.
// Lưu trong bảng docs có sẵn (site "nx"), ở các mục không mở cho /api/nx/db: "hangden" = lô theo sheet, "hangve" = dấu bấm trên web, "hangviec" = người làm từng ngày, "hangkd" = lần lấy KDocs gần nhất.
// Sheet là gốc: dán hoặc lấy lại bao nhiêu lần cũng được, không xóa lô nào, không đụng tới dấu bấm trên web.
// Tự lấy từ KDocs: đặt KDOCS_URL (link webhook của đoạn mã trong sheet) và KDOCS_TOKEN (脚本令牌) ở phần biến bí mật của Cloudflare, không ghi vào repo.
import { json, Bad, bad, text, whoami } from "./dongthung.js";
import "../public/hangden-chung.js";

const HD = globalThis.HD, DAY = /^20\d\d-\d\d-\d\d$/, ID = /^h[0-9a-f]{20}$/, VIEC = ["boc", "kiem", "ke", "don"], NGHI = 5 * 60e3;
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);   // giờ Việt Nam
const newId = () => "h" + [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, "0")).join("");
const day = (v, what) => { if (!DAY.test(v || "")) bad("bad_value", `${what} không hợp lệ`); return v; };

/* Chỉ nhận đúng các trường đã biết, đúng kiểu */
function sach(l) {
  const d = v => v == null || v === "" ? null : day(String(v), "Ngày"), s = (v, n) => String(v ?? "").slice(0, n), n = (v, hi) => v == null ? null : Number.isFinite(+v) && +v >= 0 && +v <= hi ? +v : bad("bad_value", "Số lượng không hợp lệ");
  if (!l || typeof l !== "object") bad("bad_value", "Dòng dữ liệu không hợp lệ");
  const o = { b: d(l.b), e: d(l.e), h: d(l.h), t: /^\d\d:\d\d$/.test(l.t || "") ? l.t : null, x: l.x ? s(l.x, 40) : null, kh: s(l.kh, 60), k: n(l.k, 1e6), v: n(l.v, 1e5), lo: s(l.lo, 1500), ma: s(l.ma, 1500),
    r: (Array.isArray(l.r) ? l.r : []).slice(0, 60).map(x => ({ d: day(x?.d, "Ngày nhận"), k: n(x?.k, 1e6) })), bs: (Array.isArray(l.bs) ? l.bs : []).slice(0, 60).map(x => day(x, "Ngày đặt")), w: (Array.isArray(l.w) ? l.w : []).slice(0, 12).map(x => s(x, 80)), ...(["kh", "vc", "ca"].includes(l.ng) ? { ng: l.ng } : {}) };   // ng: nhập tay, khách (kh), bên vận chuyển (vc) hay cả hai (ca) báo
  const ds = [o.b, o.e, o.h, ...o.r.map(x => x.d), ...o.bs].filter(Boolean).sort(); if (!ds.length) bad("bad_value", "Có dòng không có ngày nào"); return { ...o, first: ds[0], last: ds[ds.length - 1] };
}
const rows = async (env, col, where = "", ...a) => (await env.DB.prepare(`SELECT id, data FROM docs WHERE site = 'nx' AND col = ? ${where}`).bind(col, ...a).all()).results.map(r => ({ id: r.id, ...JSON.parse(r.data) }));
const put = (env, col, list) => env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) SELECT 'nx', ?, value->>0, value->1, ? FROM json_each(?) WHERE true ON CONFLICT (site, col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
  .bind(col, new Date().toISOString(), JSON.stringify(list.map(({ id, ...d }) => [id, d])));

async function nhap(env, lots, dry) {
  if (!Array.isArray(lots) || !lots.length) bad("bad_value", "Bảng không có lô nào"); if (lots.length > 3000) bad("bad_value", "Bảng dài quá 3.000 lô, hãy chép phần mới nhất");
  /* Lô đã khớp với lô trên lịch thì gửi kèm id: ghi thẳng vào lô đó. khac: người dùng đã bảo là lô khác với các lô này */
  const sua = lots.filter(l => l?.id), ids = sua.map(l => ID.test(l.id) ? l.id : bad("bad_value", "Mã lô không hợp lệ")), khac = lots.map(l => Array.isArray(l?.khac) ? l.khac.slice(0, 20).map(String) : []), neu = lots.map(sach), lo = neu.map(l => l.first).sort()[0], old = await rows(env, "hangden", "AND json_extract(data, '$.last') >= ?", HD.cong(lo, -120));
  if (new Set(ids).size !== ids.length) bad("bad_value", "Hai lô cùng ghi vào một lô trên lịch");
  const co = ids.length ? await rows(env, "hangden", "AND id IN (SELECT value FROM json_each(?))", JSON.stringify(ids)) : [];
  for (const id of ids) { const o = co.find(x => x.id === id); if (!o) bad("no_lot", "Lô trên lịch vừa bị xóa, hãy dán lại để khớp lại", 409); if (o.r.length) bad("has_r", `Lô ${o.kh} trên lịch đã nhận rồi, hãy dán lại để khớp lại`, 409); }
  const g = { moi: 0, doi: ids.length, y: 0, ghi: lots.flatMap((l, i) => l?.id ? [{ ...neu[i], id: l.id }] : []) }, nhom = new Map(); lots.forEach((l, i) => { if (l?.id) return; const k = khac[i].join(); nhom.has(k) ? nhom.get(k).push(neu[i]) : nhom.set(k, [neu[i]]); });
  for (const [k, ds] of nhom) { const bo = new Set([...ids, ...k.split(",")]), x = HD.ghep(old.filter(o => !bo.has(o.id)), ds, newId); g.moi += x.moi; g.doi += x.doi; g.y += x.y; g.ghi.push(...x.ghi); }
  if (!dry) for (let i = 0; i < g.ghi.length; i += 500) await put(env, "hangden", g.ghi.slice(i, i + 500).map(l => ({ ...sach(l), id: l.id }))).run();
  return { moi: g.moi, doi: g.doi, y: g.y };
}

/* Lấy cả bảng từ KDocs. Đoạn mã trong sheet trả về các dòng, dòng đầu là tiêu đề. */
const coKd = env => !!(env.KDOCS_TOKEN && /^https:\/\/www\.kdocs\.cn\/api\/v3\/ide\/file\/[\w-]+\/script\/[\w-]+\/sync_task$/.test(env.KDOCS_URL || ""));
async function kdocs(env, gap) {
  if (!coKd(env)) return { on: false };
  const now = Date.now(), cho = new Date(now - (gap ? 20e3 : NGHI)).toISOString(), at = new Date(now).toISOString();   // nhiều máy cùng mở thì chỉ một máy đi lấy
  const r = await env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) VALUES ('nx', 'hangkd', 'kd', '{}', ?) ON CONFLICT (site, col, id) DO UPDATE SET updated_at = excluded.updated_at WHERE docs.updated_at < ?").bind(at, cho).run();
  if (!r.meta.changes) return { on: true, ...(await rows(env, "hangkd"))[0], cho: true };
  let o;
  try {
    const res = await fetch(env.KDOCS_URL, { method: "POST", headers: { "content-type": "application/json", "AirScript-Token": env.KDOCS_TOKEN }, body: '{"Context":{"argv":{}}}', signal: AbortSignal.timeout(25000) }), j = await res.json().catch(() => null);
    if (!res.ok || !j || j.error) throw new Error(res.status === 401 || res.status === 403 ? "KDocs không nhận mã, có thể mã đã hết hạn" : "KDocs báo lỗi " + String(j?.error || res.status).slice(0, 120));
    let d = j.data?.result; if (typeof d === "string") d = JSON.parse(d); if (!Array.isArray(d)) throw new Error("KDocs không trả về bảng");
    o = { at, ok: at, ...(await nhap(env, HD.doc(d, today()).lots)) };
  } catch (e) { const cu = (await rows(env, "hangkd"))[0] || {}; o = { at, ok: cu.ok || null, err: e.name === "TimeoutError" ? "KDocs không trả lời" : String(e.message).slice(0, 200) }; }
  await env.DB.prepare("UPDATE docs SET data = ? WHERE site = 'nx' AND col = 'hangkd' AND id = 'kd'").bind(JSON.stringify(o)).run();
  return { on: true, ...o };
}

export async function handleHang(request, env, act) {
  const url = new URL(request.url), post = request.method === "POST";
  try {
    let b = {}; if (post) { b = await request.json().catch(() => null); if (!b || typeof b !== "object" || Array.isArray(b)) bad("bad_body", "Dữ liệu gửi lên không hợp lệ"); } else if (request.method !== "GET") bad("method", "Phương thức không hỗ trợ", 405);
    const me = await whoami(request, env); if (me.role !== "ql") bad("forbidden", "Chỉ quản lý xem được lịch hàng đến", 403);
    const at = (post ? "POST " : "GET ") + act;
    if (at === "GET lich") {
      const from = day(url.searchParams.get("from"), "Ngày"), to = day(url.searchParams.get("to"), "Ngày"), t = today(), lo = [from, HD.cong(t, -60)].sort()[0], hi = [to, HD.cong(t, 60)].sort()[1];
      const [lots, marks, viec, kd] = await Promise.all([rows(env, "hangden", "AND json_extract(data, '$.last') >= ? AND json_extract(data, '$.first') <= ?", lo, hi), rows(env, "hangve"), rows(env, "hangviec", "AND id >= ? AND id <= ?", from, to), rows(env, "hangkd")]), M = new Map(marks.map(m => [m.id, m]));
      for (const l of lots) { const m = M.get(l.id); if (m?.m) l.m = m.m; if (m?.bo && (l.b || "") <= m.bo) l.bo = true; }   // báo lại sau khi đã bỏ thì hiện lại
      return json({ today: t, lots, viec, kd: { on: coKd(env), ...kd[0] } });
    }
    if (at === "GET khach") return json(HD.quen(await rows(env, "hangden")));
    if (at === "POST sua" || at === "POST xoalo") {   // chỉ lô nhập tay; lô trong sheet thì sửa ở sheet
      const id = String(b.id || ""), l = ID.test(id) && (await rows(env, "hangden", "AND id = ?", id))[0]; if (!l) bad("no_lot", "Không có lô này", 404); if (!l.ng) bad("in_sheet", "Lô này lấy từ sheet, hãy sửa trong sheet", 409); if (l.r.length) bad("has_r", "Sheet đã ghi lô này nhận rồi", 409);
      if (act === "xoalo") await env.DB.prepare("DELETE FROM docs WHERE site = 'nx' AND id = ? AND col IN ('hangden', 'hangve')").bind(id).run(); else { const n = sach(b.lot); if (!n.ng) bad("bad_value", "Thiếu người báo"); await put(env, "hangden", [{ ...n, id }]).run(); }
      return json({ ok: true });
    }
    if (at === "POST nhap") return json(await nhap(env, b.lots, b.dry === true));
    if (at === "POST kdocs") return json({ kd: await kdocs(env, b.gap === true) });
    if (at === "POST dau") {   // ve: đã về (d = ngày về thật, không gửi thì là hôm nay), bo: không về nữa, xoa: bỏ dấu
      const id = String(b.id || ""); if (!ID.test(id)) bad("bad_value", "Không có lô này"); const l = (await rows(env, "hangden", "AND id = ?", id))[0]; if (!l) bad("no_lot", "Không có lô này", 404);
      if (b.dau === "xoa") await env.DB.prepare("DELETE FROM docs WHERE site = 'nx' AND col = 'hangve' AND id = ?").bind(id).run();
      else { if (l.r.length) bad("has_r", "Sheet đã ghi lô này nhận rồi", 409); if (b.dau !== "ve" && b.dau !== "bo") bad("bad_value", "Thao tác không hợp lệ"); const t = today(), d = b.d == null ? t : day(b.d, "Ngày về"); if (d > t) bad("bad_value", "Ngày về không được sau hôm nay"); if (d < HD.cong(t, -365)) bad("bad_value", "Ngày về quá xa, xem lại"); await put(env, "hangve", [{ id, by: me.id, ...(b.dau === "ve" ? { m: [{ d, k: l.k }] } : { bo: l.b || l.last }) }]).run(); }
      return json({ ok: true });
    }
    if (at === "POST viec") {
      const d = day(b.day, "Ngày"), v = String(b.viec || ""); if (!VIEC.includes(v)) bad("bad_value", "Không có việc này"); const ten = [...new Set((Array.isArray(b.ten) ? b.ten : []).map(n => text(n, 60, "Tên")))].slice(0, 60), js = JSON.stringify(ten);
      await env.DB.prepare("INSERT INTO docs (site, col, id, data, updated_at) VALUES ('nx', 'hangviec', ?, json_object(?, json(?)), ?) ON CONFLICT (site, col, id) DO UPDATE SET data = json_set(docs.data, ?, json(?)), updated_at = excluded.updated_at").bind(d, v, js, new Date().toISOString(), "$." + v, js).run();   // sửa đúng một việc, người khác sửa việc khác cùng lúc không mất
      return json({ ok: true, ten });
    }
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) { if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status); throw e; }
}
