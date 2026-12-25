// Kiểm kho: tab "Kiểm kho" ở /nx/ (quản lý) và mục "Kiểm kho" trên PDA (/dong-thung/). Gọi qua /api/nx/kiem/<việc>.
// Dữ liệu riêng hẳn: kk_ky (đợt), kk_dong (từng dòng kệ + SKU, ngày kiểm, người kiểm), kk_ev (số đếm, chỉ thêm), kk_ngay (ngày quản lý đánh dấu).
// Dùng chung người và đăng nhập với phần đóng thùng. Tồn kho, lịch làm lấy từ kiemkho-nguon.js. Chia và dời lịch ở kiemkho-lich.js.
// Loại số đếm: dem = đếm (first: số gõ lần 1 nếu phải đếm lại) · lai = người khác kiểm lại · them = có hàng, hệ thống không ghi · go = bỏ dòng ghi thêm
import { json, Bad, bad, int, text, whoami, UID, UI } from "./dongthung.js";
import { nhanVien, diLam, chuaCo, tonHeThong } from "./kiemkho-nguon.js";
import { homNay, ne, chonNgay, chia, xep, chonNguoi, doi_lich } from "./kiemkho-lich.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ngay = v => { const s = String(v || ""), d = new Date(s + "T00:00:00Z"); if (!DAY.test(s) || isNaN(d) || d.toISOString().slice(0, 10) !== s) bad("bad_value", "Ngày không hợp lệ"); return s; };
const all = (env, sql, ...a) => env.DB.prepare(sql).bind(...a).all().then(r => r.results);
const marksOf = async env => Object.fromEntries((await all(env, "SELECT day, kind FROM kk_ngay")).map(x => [x.day, x.kind]));
const kyRow = async (env, id, open) => { const k = await env.DB.prepare("SELECT * FROM kk_ky WHERE id = ?").bind(String(id || "")).first(); if (!k) bad("no_ky", "Không có đợt kiểm này", 404); if (open && k.status !== "mo") bad("ky_closed", "Đợt kiểm đã kết thúc", 409); return { ...k, data: JSON.parse(k.data) }; };
const DEM = "EXISTS (SELECT 1 FROM kk_ev e WHERE e.ky = kk_dong.ky AND e.line = kk_dong.id AND e.type = 'dem')";   // dòng đã có số đếm
const bump = (env, id) => env.DB.prepare("UPDATE kk_ky SET rev = rev + 1 WHERE id = ?").bind(id);
/* Ghi ngày và người cho nhiều dòng một lượt; chỉ đụng dòng chưa đếm, phòng khi có người vừa đếm xong */
const place = (env, ky, rows) => env.DB.prepare(`UPDATE kk_dong SET day = v.day, who = v.who FROM (SELECT value->>0 id, value->>1 day, value->>2 who FROM json_each(?)) v WHERE kk_dong.ky = ? AND kk_dong.id = v.id AND NOT ${DEM}`).bind(JSON.stringify(rows), ky);

function rowsOf(b) {
  if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 20000) bad("bad_value", "Danh sách tồn trống hoặc quá dài");
  return b.rows.map(r => ({ sku: text(r[0], 80, "SKU"), loc: text(r[1], 200, "Mã kệ"), sys: int(r[2], -1e7, 1e7, "Số lượng"), grp: String(r[3] ?? "").trim().slice(0, 60) })).sort(xep);
}
const side = l => (Array.isArray(l) ? l : []).slice(0, 5000).map(x => [text(x[0], 80, "SKU"), int(x[1], -1e7, 1e7, "Số lượng")]);
/* Chia các dòng thành từng ngày và từng người. rows đã xếp theo kệ */
async function plan(env, rows, b) {
  const today = homNay(), marks = await marksOf(env), start = ngay(b.start), n = int(b.n, 1, 60, "Số ngày kiểm"), per = int(b.per, 1, 20, "Số người mỗi ngày"), off = new Set((Array.isArray(b.off) ? b.off : []).map(String));
  if (start < today) bad("bad_value", "Ngày bắt đầu đã qua");
  const parts = chia(rows, n).filter(p => p.length), days = chonNgay(start, parts.length, marks), on = await diLam(env, days), count = new Map();
  return { start, per, off: [...off], days: days.map((day, i) => { const w = chonNguoi(on.get(day), per, count, off), who = w.length ? chia(parts[i], w.length) : [parts[i]]; return { day, who: w, known: !!on.get(day), rows: parts[i], parts: who }; }) };
}
const brief = d => ({ day: d.day, n: d.rows.length, from: d.rows[0].loc, to: d.rows[d.rows.length - 1].loc, who: d.who, known: d.known });

async function create(env, me, b) {
  const id = String(b.id || ""); if (!UID.test(id)) bad("bad_value", "Mã đợt không hợp lệ");
  if (await env.DB.prepare("SELECT 1 FROM kk_ky WHERE id = ?").bind(id).first()) return { ok: true, id };   // bấm gửi lại
  const p = await plan(env, rowsOf(b), b), out = []; let i = 0;
  for (const d of p.days) d.parts.forEach((l, k) => { for (const r of l) out.push([++i, r.loc, r.sku, r.sys, r.grp, d.day, d.who[k] || null]); });
  const data = { per: p.per, off: p.off, start: p.start, frozen: side(b.frozen), nosys: side(b.nosys) }, st = [];
  st.push(env.DB.prepare("INSERT INTO kk_ky (id, name, status, rev, created_at, created_by, data) VALUES (?, ?, 'mo', 1, ?, ?, ?)").bind(id, text(b.name, 80, "Tên đợt"), new Date().toISOString(), me.id, JSON.stringify(data)));
  for (let k = 0; k < out.length; k += 5000) st.push(env.DB.prepare("INSERT INTO kk_dong (ky, id, loc, sku, sys, grp, day, who) SELECT ?, value->>0, value->>1, value->>2, value->>3, value->>4, value->>5, value->>6 FROM json_each(?)").bind(id, JSON.stringify(out.slice(k, k + 5000))));
  await env.DB.batch(st);
  return { ok: true, id };
}

/* Đổi ngày cho phần chưa đếm của một đợt theo các ngày phải né hiện tại. toggled: ngày vừa đánh dấu hoặc bỏ dấu */
async function shift(env, k, marks, toggled) {
  const today = homNay(), data = JSON.parse(k.data), rows = await all(env, `SELECT id, loc, sku, day, who, ${DEM} done FROM kk_dong WHERE ky = ?`, k.id), todo = rows.filter(r => !r.done), late = todo.filter(r => r.day < today);
  // việc trễ của các ngày trước nằm yên, PDA vẫn hiện; hôm nay mà không kiểm được thì dồn sang ngày kiểm kế tiếp cùng các việc khác
  const move = doi_lich(new Set(todo.filter(r => r.day >= today).map(r => r.day)), data.start, today, marks, toggled !== today && rows.some(r => r.day === today));
  if (late.length && ne(today, marks)) { const d = chonNgay(today, 1, marks)[0]; for (const r of late) move.set(r.day, d); }
  const days = [...new Set([...move].filter(([a, z]) => a !== z).map(x => x[1]))]; if (!days.length) return 0;
  const on = await diLam(env, days), count = new Map(), off = new Set(data.off || []), out = [];
  for (const r of rows) if (r.who && !r.done) count.set(r.who, (count.get(r.who) || 0) + 1e-3);
  for (const [a, z] of [...move].sort((x, y) => x[1] < y[1] ? -1 : 1)) { if (a === z) continue;
    const w = on.get(z), swap = new Map(), used = new Set(todo.filter(r => r.day === a && r.who && w && w.has(r.who)).map(r => r.who));
    for (const r of todo.filter(x => x.day === a)) { let who = r.who;
      if (w && !(who && w.has(who))) { if (!swap.has(who)) { const [x] = chonNguoi(w, 1, count, new Set([...off, ...used])); if (x) used.add(x); swap.set(who, x || null); } who = swap.get(who); }   // người nghỉ ngày mới thì đổi người khác
      out.push([r.id, z, who]); } }
  await env.DB.batch([place(env, k.id, out), bump(env, k.id)]);
  return out.length;
}
async function mark(env, me, b) {
  const day = ngay(b.day), kind = b.kind == null ? null : String(b.kind); if (kind && !["cont", "le", "mo"].includes(kind)) bad("bad_value", "Loại ngày không hợp lệ");
  if (day < homNay()) bad("past", "Ngày này đã qua", 409);
  if (kind) await env.DB.prepare("INSERT INTO kk_ngay (day, kind, by, at) VALUES (?, ?, ?, ?) ON CONFLICT (day) DO UPDATE SET kind = excluded.kind, by = excluded.by, at = excluded.at").bind(day, kind, me.id, new Date().toISOString()).run();
  else await env.DB.prepare("DELETE FROM kk_ngay WHERE day = ?").bind(day).run();
  const marks = await marksOf(env); let n = 0;
  for (const k of await all(env, "SELECT id, data FROM kk_ky WHERE status = 'mo'")) n += await shift(env, k, marks, day);
  return { ok: true, marks, moved: n };
}
/* Đổi người của một ngày: chia lại các dòng chưa đếm cho những người được chọn */
async function setPeople(env, b) {
  const k = await kyRow(env, b.ky, true), day = ngay(b.day), okId = new Set((await nhanVien(env)).map(u => u.id)), who = [...new Set((Array.isArray(b.users) ? b.users : []).map(String))].filter(u => okId.has(u)).slice(0, 20);
  const rows = (await all(env, `SELECT id, loc, sku FROM kk_dong WHERE ky = ? AND day = ? AND NOT ${DEM}`, k.id, day)).sort(xep), out = [];
  if (who.length) chia(rows, who.length).forEach((l, i) => { for (const r of l) out.push([r.id, day, who[i]]); }); else for (const r of rows) out.push([r.id, day, null]);
  if (out.length) await env.DB.batch([place(env, k.id, out), bump(env, k.id)]);
  return { ok: true, n: out.length };
}
/* Xếp người cho các ngày chưa có ai (lúc tạo lịch thì tuần đó chưa có lịch làm) */
async function fill(env, b) {
  const k = await kyRow(env, b.ky, true), today = homNay(), rows = (await all(env, `SELECT id, loc, sku, day, who FROM kk_dong WHERE ky = ? AND NOT ${DEM}`, k.id)).sort(xep), days = [...new Set(rows.filter(r => !r.who && r.day >= today).map(r => r.day))].sort();
  const on = await diLam(env, days), count = new Map(), seen = new Set(), out = [], done = []; for (const r of rows) if (r.who && !seen.has(r.day + r.who)) { seen.add(r.day + r.who); count.set(r.who, (count.get(r.who) || 0) + 1); }
  for (const day of days) { const w = chonNguoi(on.get(day), k.data.per || 2, count, new Set(k.data.off || [])); if (!w.length) continue; done.push(day); chia(rows.filter(r => r.day === day && !r.who), w.length).forEach((l, i) => { for (const r of l) out.push([r.id, day, w[i]]); }); }
  if (out.length) await env.DB.batch([place(env, k.id, out), bump(env, k.id)]);
  return { ok: true, days: done, left: days.length - done.length };
}
/* Giao người khác kiểm lại. Không chọn ai thì tự chia đều cho người đi làm hôm nay, tránh người đã đếm dòng đó */
async function recheck(env, b) {
  const k = await kyRow(env, b.ky, true), ids = JSON.stringify([...new Set((Array.isArray(b.lines) ? b.lines : []).map(Number))].slice(0, 5000)), today = homNay();
  const rows = await all(env, "SELECT id, (SELECT user FROM kk_ev e WHERE e.ky = kk_dong.ky AND e.line = kk_dong.id AND e.type IN ('dem', 'lai') ORDER BY seq DESC LIMIT 1) last FROM kk_dong WHERE ky = ? AND id IN (SELECT value FROM json_each(?))", k.id, ids);
  if (!rows.some(r => r.last)) bad("bad_value", "Chưa chọn dòng nào đã đếm");
  const nv = new Set((await nhanVien(env)).map(u => u.id)), pick = b.user ? String(b.user) : ""; if (pick && !nv.has(pick)) bad("no_user", "Không có người này", 404);
  const off = new Set(k.data.off || []), on = pick ? null : (await diLam(env, [today])).get(today), pool = pick ? [pick] : [...(on || [])].filter(u => !off.has(u)), count = new Map(), out = [];
  for (const r of rows) { if (!r.last) continue; const u = pool.filter(x => x !== r.last).sort((x, y) => (count.get(x) || 0) - (count.get(y) || 0) || (x < y ? -1 : 1))[0]; if (!u) continue; count.set(u, (count.get(u) || 0) + 1); out.push([r.id, u]); }
  if (!out.length) bad("no_one", pick ? "Người này đã đếm chính các dòng đó, chọn người khác" : "Hôm nay không còn ai khác đi làm, chọn tên người kiểm lại", 409);
  await env.DB.batch([env.DB.prepare("UPDATE kk_dong SET re = v.u FROM (SELECT value->>0 id, value->>1 u FROM json_each(?)) v WHERE kk_dong.ky = ? AND kk_dong.id = v.id").bind(JSON.stringify(out), k.id), bump(env, k.id)]);
  return { ok: true, n: out.length, skip: rows.length - out.length };
}
/* Đưa file tồn mới: chỉ đổi số hệ thống của dòng chưa đếm; dòng mới thêm vào đúng khu của ngày chưa kiểm */
async function refresh(env, b) {
  const k = await kyRow(env, b.ky, true), src = new Map(), today = homNay(), key = r => r.sku + "\u0001" + r.loc;
  for (const r of rowsOf(b)) { const q = key(r); src.has(q) ? src.get(q).push(r) : src.set(q, [r]); }
  const rows = (await all(env, `SELECT id, loc, sku, sys, day, who, ${DEM} done FROM kk_dong WHERE ky = ?`, k.id)).sort(xep), upd = []; let gone = 0, open = 0;
  for (const r of rows) { const x = src.get(key(r))?.shift(); if (r.done) continue; open++; if (!x) gone++; const q = x ? x.sys : 0; if (q !== r.sys) upd.push([r.id, q]); }
  if (open && gone > open * .3 && !b.force) bad("many_gone", `${gone} trong ${open} dòng chưa đếm không có trong file này. Có thể file chỉ là một phần của kho`, 409);
  const fresh = [...src.values()].flat().filter(r => r.sys !== 0), todo = rows.filter(r => !r.done && r.day >= today), base = todo.length ? todo : rows, ins = []; let id = rows.reduce((a, r) => Math.max(a, r.id), 0);
  for (const r of fresh) { const near = [...base].reverse().find(x => xep(x, r) <= 0) || base[0]; ins.push([++id, r.loc, r.sku, r.sys, r.grp, near.day < today ? chonNgay(today, 1, await marksOf(env))[0] : near.day, near.who]); }
  const data = { ...k.data, ...(Array.isArray(b.frozen) ? { frozen: side(b.frozen) } : {}), ...(Array.isArray(b.nosys) ? { nosys: side(b.nosys) } : {}) };
  await env.DB.batch([env.DB.prepare(`UPDATE kk_dong SET sys = v.q FROM (SELECT value->>0 id, value->>1 q FROM json_each(?)) v WHERE kk_dong.ky = ? AND kk_dong.id = v.id AND NOT ${DEM}`).bind(JSON.stringify(upd), k.id),
    env.DB.prepare("INSERT INTO kk_dong (ky, id, loc, sku, sys, grp, day, who) SELECT ?, value->>0, value->>1, value->>2, value->>3, value->>4, value->>5, value->>6 FROM json_each(?)").bind(k.id, JSON.stringify(ins)),
    env.DB.prepare("UPDATE kk_ky SET data = ?, rev = rev + 1 WHERE id = ?").bind(JSON.stringify(data), k.id)]);
  return { ok: true, changed: upd.length, gone, added: ins.length };
}

const EV = "seq, uid, at, user, type, line, qty, first, sys, loc, sku, ref";
const events = (env, ky, after) => all(env, `SELECT ${EV} FROM kk_ev WHERE ky = ? AND seq > ? ORDER BY seq LIMIT 20000`, ky, after);
/* Ghi số đếm. Mã uid do máy sinh ra nên gửi lại nhiều lần vẫn tính một lần */
async function count(env, me, b) {
  const uid = String(b.uid || ""), type = String(b.type || ""), ql = me.role === "ql"; if (!UID.test(uid)) bad("bad_value", "Mã thao tác không hợp lệ");
  if (await env.DB.prepare("SELECT 1 FROM kk_ev WHERE uid = ?").bind(uid).first()) return { ok: true };
  const k = await kyRow(env, b.ky, true), at = new Date().toISOString(), ins = (o, ...then) => env.DB.batch([env.DB.prepare(`INSERT OR IGNORE INTO kk_ev (uid, ky, at, user, type, line, qty, first, sys, loc, sku, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(uid, k.id, at, me.id, type, o.line ?? null, o.qty ?? null, o.first ?? null, o.sys ?? null, o.loc ?? null, o.sku ?? null, o.ref ?? null), ...then]);
  if (type === "dem" || type === "lai") {
    const qty = int(b.qty, 0, 1e6, "Số đếm"), first = b.first == null ? null : int(b.first, 0, 1e6, "Số đếm lần 1"), d = await env.DB.prepare("SELECT * FROM kk_dong WHERE ky = ? AND id = ?").bind(k.id, int(b.line, 1, 1e6, "Dòng")).first(); if (!d) bad("no_line", "Không có dòng này", 404);
    const last = await env.DB.prepare("SELECT user, sys FROM kk_ev WHERE ky = ? AND line = ? AND type IN ('dem', 'lai') ORDER BY seq DESC LIMIT 1").bind(k.id, d.id).first();
    if (type === "lai" && !last) bad("no_line", "Dòng này chưa đếm lần nào", 409);
    if (type === "lai" && last.user === me.id && !ql) bad("same", "Bạn đã đếm dòng này rồi, phải người khác kiểm lại", 409);
    // số hệ thống lấy lúc đếm; kiểm lại thì so với đúng số của lần đếm trước
    await ins({ line: d.id, qty, first, sys: last && (type === "lai" || ql) ? last.sys : await tonHeThong(env, d) }, ...(d.re ? [env.DB.prepare("UPDATE kk_dong SET re = NULL WHERE ky = ? AND id = ? AND (re = ? OR ?)").bind(k.id, d.id, me.id, ql ? 1 : 0), bump(env, k.id)] : []));
  } else if (type === "them") await ins({ qty: int(b.qty, 1, 1e6, "Số đếm"), loc: text(b.loc, 200, "Mã kệ"), sku: text(b.sku, 80, "SKU") });
  else if (type === "go") {
    const x = await env.DB.prepare("SELECT user FROM kk_ev WHERE uid = ? AND ky = ? AND type = 'them'").bind(String(b.ref || ""), k.id).first(); if (!x) bad("no_item", "Không thấy dòng ghi thêm này", 404);
    if (!ql && x.user !== me.id) bad("forbidden", "Dòng này của người khác", 403); await ins({ ref: String(b.ref) });
  } else bad("bad_type", "Không có thao tác này");
  return { ok: true };
}
const vet = l => { let h = 2166136261; for (const c of `${l.ky}|${l.id}|${l.sys}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };   // giống mark() trong public/dong-thung/kiem.js
/* Việc hôm nay của một nhân viên: phần của mình (kể cả phần trễ) và dòng được giao kiểm lại */
async function work(env, me) {
  const today = homNay(), got = "(SELECT e.qty FROM kk_ev e WHERE e.ky = d.ky AND e.line = d.id AND e.type = 'dem' ORDER BY seq DESC LIMIT 1)";
  const lines = await all(env, `SELECT * FROM (SELECT d.ky, d.id, d.loc, d.sku, d.sys, d.day, d.re = ?1 re, ${got} got FROM kk_dong d JOIN kk_ky k ON k.id = d.ky WHERE k.status = 'mo' AND (d.re = ?1 OR (d.who = ?1 AND d.day <= ?2))) WHERE re = 1 OR day = ?2 OR got IS NULL`, me.id, today);
  const kys = [...new Set(lines.map(l => l.ky))], extra = kys.length ? await all(env, "SELECT e.uid, e.ky, e.loc, e.sku, e.qty FROM kk_ev e WHERE e.user = ? AND e.type = 'them' AND e.ky IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM kk_ev g WHERE g.type = 'go' AND g.ref = e.uid) AND e.at >= ?", me.id, JSON.stringify(kys), new Date(Date.parse(today + "T00:00:00+07:00")).toISOString()) : [];
  // không gửi số hệ thống cho người đếm, chỉ gửi dấu vết f để PDA biết số gõ vào khớp hay khác; dòng kiểm lại thì cũng không nói người trước đếm bao nhiêu
  return { ui: UI, today, extra, lines: lines.sort(xep).map(l => ({ ky: l.ky, id: l.id, loc: l.loc, sku: l.sku, f: vet(l), re: l.re === 1 ? 1 : 0, got: l.re === 1 ? null : l.got })) };
}

export async function handleKiem(request, env, act) {
  const url = new URL(request.url), q = k => url.searchParams.get(k) || "", post = request.method === "POST";
  try {
    let b = {}; if (post) { b = await request.json().catch(() => null); if (!b || typeof b !== "object" || Array.isArray(b)) bad("bad_body", "Dữ liệu gửi lên không hợp lệ"); } else if (request.method !== "GET") bad("method", "Phương thức không hỗ trợ", 405);
    const me = await whoami(request, env), at = (post ? "POST " : "GET ") + act; if (me.role === "in") bad("forbidden", "Trạm in không làm được việc này", 403);
    if (at === "GET viec") return json(await work(env, me));
    if (at === "POST dem") return json(await count(env, me, b));
    if (me.role !== "ql") bad("forbidden", "Chỉ quản lý làm được việc này", 403);
    if (at === "GET chung") {   // danh sách đợt, ngày đánh dấu, người, ai đi làm hôm nay
      const today = homNay(), on = (await diLam(env, [today])).get(today);
      return json({ today, marks: await marksOf(env), users: await nhanVien(env), names: await all(env, "SELECT id, name FROM pack_user"), on: on ? [...on] : null, thieu: await chuaCo(env, today), ky: await all(env, "SELECT k.id, k.name, k.status, k.created_at, (SELECT MIN(day) FROM kk_dong d WHERE d.ky = k.id) a, (SELECT MAX(day) FROM kk_dong d WHERE d.ky = k.id) z FROM kk_ky k ORDER BY k.created_at DESC LIMIT 60") });
    }
    if (at === "GET dot") {
      const k = await kyRow(env, q("id")), rev = Number(q("rev")) || 0, ev = await events(env, k.id, Number(q("after")) || 0); if (rev === k.rev) return json({ rev, ev, today: homNay(), marks: await marksOf(env) });
      const lines = await all(env, "SELECT id, loc, sku, sys, grp, day, who, re FROM kk_dong WHERE ky = ?", k.id), days = [...new Set(lines.map(l => l.day))], on = await diLam(env, days);
      return json({ rev: k.rev, ky: { id: k.id, name: k.name, status: k.status, ...k.data }, lines: lines.sort(xep), ev, marks: await marksOf(env), on: Object.fromEntries([...on].map(([d, s]) => [d, s ? [...s] : null])), today: homNay() });
    }
    if (at === "POST thu") return json({ days: (await plan(env, rowsOf(b), b)).days.map(brief) });
    if (at === "POST tao") return json(await create(env, me, b));
    if (at === "POST ngay") return json(await mark(env, me, b));
    if (at === "POST nguoi") return json(await setPeople(env, b));
    if (at === "POST xep") return json(await fill(env, b));
    if (at === "POST lai") return json(await recheck(env, b));
    if (at === "POST ton") return json(await refresh(env, b));
    if (at === "POST xong") { const k = await kyRow(env, b.ky); await env.DB.batch([env.DB.prepare("UPDATE kk_ky SET status = ? WHERE id = ?").bind(b.mo ? "mo" : "xong", k.id), bump(env, k.id)]); return json({ ok: true }); }
    if (at === "POST xoa") {   // chỉ xóa được đợt chưa ai đếm
      const k = await kyRow(env, b.ky), free = "NOT EXISTS (SELECT 1 FROM kk_ev WHERE ky = ?1)";
      const r = await env.DB.batch([env.DB.prepare(`DELETE FROM kk_dong WHERE ky = ?1 AND ${free}`).bind(k.id), env.DB.prepare(`DELETE FROM kk_ky WHERE id = ?1 AND ${free}`).bind(k.id)]);
      if (!r[1].meta.changes) bad("has_count", "Đợt này đã có số đếm nên không xóa được. Bấm Kết thúc đợt", 409); return json({ ok: true });
    }
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) { if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status); throw e; }
}
