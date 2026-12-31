// Đóng thùng bằng PDA (trang /dong-thung/ và tab "Đóng thùng" ở /nx/). Gọi qua /api/nx/pack/<việc>.
// Nguyên tắc: mọi thao tác là một dòng trong pack_ev, chỉ thêm, không sửa/xóa. Trang tự cộng dồn từ các dòng này.
// Mỗi thao tác có mã riêng (uid) do máy PDA sinh ra: gửi lại nhiều lần vẫn chỉ tính một lần.
// Điều kiện được kiểm tra ngay trong câu lệnh ghi, nên nhiều người bấm cùng lúc không giẫm lên nhau.
import { join, secret, tell } from "./tin.js";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
class Bad extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const bad = (code, message, status = 400) => { throw new Bad(status, code, message); };

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
async function pinHash(pin, salt) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 20000 }, k, 256));
}
const newPin = () => { let v; do v = crypto.getRandomValues(new Uint32Array(1))[0]; while (v >= 4294960000); return String(v % 10000).padStart(4, "0"); };
const PIN = /^\d{4,6}$/, CARD = /^\d{20}$/, UID = /^[A-Za-z0-9-]{8,48}$/, MAX_FAIL = 5, LOCK_MS = 60000;
const HOURS = { nv: 16, ql: 24 * 7, in: 24 * 180 };   // in = trạm in tem, chỉ lấy tem về in được, không làm được việc khác
const int = (v, lo, hi, what) => { if (!Number.isInteger(v) || v < lo || v > hi) bad("bad_value", `${what} không hợp lệ`); return v; };
const text = (v, max, what) => { const s = String(v ?? "").trim(); if (!s || s.length > max) bad("bad_value", `${what} không hợp lệ`); return s; };

/* Phiên trên PDA (quét thẻ, hoặc PIN gõ ở PDA) chỉ có quyền nhân viên, kể cả khi người đó là quản lý: nhặt được thẻ quản lý cũng không vào được phần quản lý. Mã phiên loại này bắt đầu bằng "nv." */
const sessKey = async t => (t.startsWith("nv.") ? "nv." : "") + await sha(t);
async function session(env, user, role, pda) {
  const token = (pda ? "nv." : "") + rnd(24), now = Date.now(); if (pda) role = "nv";
  await env.DB.batch([
    env.DB.prepare("DELETE FROM pack_sess WHERE exp < ?").bind(now),
    env.DB.prepare("INSERT INTO pack_sess (token, user, exp) VALUES (?, ?, ?)").bind(await sessKey(token), user, now + HOURS[role] * 3600e3),
  ]);
  return token;
}
async function whoami(request, env) {
  const t = request.headers.get("x-pack-token") || secret(request, "t");
  const u = t && await env.DB.prepare("SELECT u.id, u.name, u.role FROM pack_sess s JOIN pack_user u ON u.id = s.user WHERE s.token = ? AND s.exp > ? AND u.active = 1").bind(await sessKey(t), Date.now()).first();
  if (!u) bad("login", "Hết phiên, nhập lại mã PIN", 401);
  if (t.startsWith("nv.") && u.role === "ql") u.role = "nv";
  return u;
}
async function login(env, b) {
  // cộng lần thử và khóa ngay trong một câu lệnh, trước khi so mã: thử dồn nhiều mã cùng lúc cũng chỉ được MAX_FAIL lần
  const now = Date.now(), id = String(b.user || "");
  const u = await env.DB.prepare("UPDATE pack_user SET lock_until = CASE WHEN fails + 1 >= ? THEN ? ELSE 0 END, fails = CASE WHEN fails + 1 >= ? THEN 0 ELSE fails + 1 END WHERE id = ? AND active = 1 AND lock_until <= ? RETURNING *")
    .bind(MAX_FAIL, now + LOCK_MS, MAX_FAIL, id, now).first();
  if (!u) { if (await env.DB.prepare("SELECT 1 FROM pack_user WHERE id = ? AND active = 1").bind(id).first()) bad("locked", "Nhập sai nhiều lần, chờ 1 phút rồi thử lại", 429); bad("no_user", "Không có người này", 404); }
  if (!PIN.test(String(b.pin || "")) || await pinHash(String(b.pin), u.salt) !== u.pin) bad("bad_pin", "Sai mã PIN", 403);
  await env.DB.prepare("UPDATE pack_user SET fails = 0, lock_until = 0 WHERE id = ?").bind(u.id).run();
  return { token: await session(env, u.id, u.role, !!b.pda), me: { id: u.id, name: u.name, role: b.pda ? "nv" : u.role } };
}
/* Thẻ QR: mã trên thẻ là 20 chữ số ngẫu nhiên (chỉ dùng số để bộ gõ tiếng Việt trên PDA không làm méo), máy chủ chỉ giữ bản băm nên lộ dữ liệu cũng không dựng lại được thẻ. */
const digits = n => { let s = ""; while (s.length < n) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 250 && s.length < n) s += x % 10; return s; };
const cardHash = c => sha("the:" + c);
async function scanCard(env, b) {
  const c = String(b.code || ""), u = CARD.test(c) && await env.DB.prepare("SELECT u.id, u.name, u.role, c.raw FROM pack_card c JOIN pack_user u ON u.id = c.user WHERE c.code = ? AND u.active = 1 AND u.role <> 'in'").bind(await cardHash(c)).first();
  if (!u) bad("bad_card", "Thẻ này hết dùng, xin quản lý in thẻ mới", 403);
  if (!u.raw) await env.DB.prepare("UPDATE pack_card SET raw = ? WHERE user = ? AND raw IS NULL").bind(c, u.id).run();   // thẻ cũ quét được một lần là từ đó mở lại được
  return { token: await session(env, u.id, u.role, true), me: { id: u.id, name: u.name, role: "nv" } };
}
async function newCards(env, b) {
  const ids = [...new Set((Array.isArray(b.users) ? b.users : []).map(String))].slice(0, 200); if (!ids.length) bad("bad_value", "Chưa chọn ai");
  const us = (await env.DB.prepare("SELECT u.id, u.name, u.role, c.user had FROM pack_user u LEFT JOIN pack_card c ON c.user = u.id WHERE u.active = 1 AND u.role <> 'in' AND u.id IN (SELECT value FROM json_each(?)) ORDER BY u.name").bind(JSON.stringify(ids)).all()).results;
  if (!us.length) bad("no_user", "Không có người này", 404);
  const out = us.map(u => ({ id: u.id, name: u.name, code: digits(20) })), sts = [];
  for (const [i, u] of us.entries()) {
    sts.push(env.DB.prepare("INSERT INTO pack_card (user, code, raw) VALUES (?, ?, ?) ON CONFLICT (user) DO UPDATE SET code = excluded.code, raw = excluded.raw").bind(u.id, await cardHash(out[i].code), out[i].code));
    if (u.had) sts.push(env.DB.prepare("DELETE FROM pack_sess WHERE user = ? AND (? = 'nv' OR token LIKE 'nv.%')").bind(u.id, u.role));   // thẻ cũ có thể đã mất: máy đang vào bằng thẻ đó cũng thoát, còn trang quản lý thì giữ
  }
  await env.DB.batch(sts);
  return { cards: out };
}
async function userRow(env, name, role, pin) {
  const id = "u" + rnd(5), salt = rnd(8);
  return { id, st: env.DB.prepare("INSERT INTO pack_user (id, name, role, salt, pin, active, fails, lock_until) VALUES (?, ?, ?, ?, ?, 1, 0, 0)").bind(id, name, role, salt, await pinHash(pin, salt)) };
}

const EV = "seq, uid, at, user, type, box, line, qty, ref, note";
const events = async (env, job, after) => (await env.DB.prepare(`SELECT ${EV} FROM pack_ev WHERE job = ? AND seq > ? ORDER BY seq LIMIT 20000`).bind(job, after).all()).results;
const jobRow = async (env, id) => { const j = await env.DB.prepare("SELECT * FROM pack_job WHERE id = ?").bind(String(id || "")).first(); if (!j) bad("no_job", "Không có đợt xuất này", 404); return { ...j, data: JSON.parse(j.data) }; };
const lastSeq = async (env, job, before = 1e15) => (await env.DB.prepare("SELECT MAX(seq) n FROM pack_ev WHERE job = ? AND seq < ?").bind(job, before).first()).n || 0;
/* ---------- Báo tin cho các máy đang mở (lib/tin.js) ----------
   { job, from, ev }: các dòng mới sau dòng số from; máy đã có tới from thì nối thẳng vào, thiếu thì tự hỏi lại.
   { job, prev, rev, status, data }: đợt vừa đổi từ bản prev sang bản rev. { job, again }: tải lại đợt. { in: 1 }: có tem chờ in. */
const PRT = new Set(["close", "reprint", "merge", "dim"]);
const news = (b, r) => { const from = Number(b.after) || 0, job = String(b.job), ok = r.ev.length && r.ev.length <= 400; return { job, ...(ok ? { from, ev: r.ev } : { ask: 1 }), ...(PRT.has(b.type) ? { in: 1 } : {}) }; };
/* Sửa phần data của đợt: đọc, sửa, ghi kèm điều kiện "chưa ai sửa trong lúc đó", bị chen ngang thì đọc lại làm lại */
async function patchJob(env, id, fn, more) {   // more(j): câu lệnh ghi cùng lượt, chạy trước và phải tự kèm điều kiện rev = j.rev
  for (let i = 0; i < 12; i++) {
    const j = await jobRow(env, id), r = await fn(j); if (!r) return j;
    const w = (await env.DB.batch([...(more ? more(j) : []), env.DB.prepare("UPDATE pack_job SET data = ?, status = ?, rev = rev + 1 WHERE id = ? AND rev = ?").bind(JSON.stringify(j.data), j.status, j.id, j.rev)])).at(-1);
    if (w.meta.changes) { const { codes, ...data } = j.data; env.say?.({ job: j.id, prev: j.rev, rev: j.rev + 1, status: j.status, data }); return j; }   // codes (mã vạch) dài, đổi thì báo tải lại
  }
  bad("busy", "Nhiều người đang sửa cùng lúc, thử lại", 409);
}
const userName = async (env, id) => (await env.DB.prepare("SELECT name FROM pack_user WHERE id = ?").bind(id).first())?.name || "người khác";

/* ---------- Hàng còn lại và số thùng ----------
   data.own = { SKU: [người phụ trách] }: nhân viên quét SKU thì tự nhận, hoặc quản lý giao trước. */
/* Số còn phải nhặt của các SKU cần hỏi, SKU không có trong đợt thì không có trong kết quả. Chỉ đọc các dòng của SKU đó (chỉ mục pack_line_sku, pack_ev_line), không cộng lại cả đợt */
const GOT = "(SELECT COALESCE(SUM(e.qty), 0) FROM pack_line x CROSS JOIN pack_ev e ON e.job = x.job AND e.line = x.id AND e.type IN ('put', 'void') WHERE x.job = ? AND x.sku = ?)";   // số đã vào thùng của một SKU
async function stock(env, job, skus) {
  const l = JSON.stringify(skus), rs = await env.DB.batch([
    env.DB.prepare("SELECT l.sku, SUM(l.qty - (SELECT COALESCE(SUM(e.qty), 0) FROM pack_ev e WHERE e.job = l.job AND e.line = l.id AND e.type IN ('put', 'void'))) n FROM (SELECT DISTINCT value s FROM json_each(?2)) k CROSS JOIN pack_line l ON l.job = ?1 AND l.sku = k.s GROUP BY l.sku").bind(job, l),
    env.DB.prepare("SELECT x.sku, e.type FROM (SELECT DISTINCT value s FROM json_each(?2)) k CROSS JOIN pack_line x ON x.job = ?1 AND x.sku = k.s CROSS JOIN pack_ev e ON e.job = x.job AND e.line = x.id AND e.type IN ('lack', 'unshort') ORDER BY e.seq").bind(job, l)]);
  const left = new Map(rs[0].results.map(r => [r.sku, Math.max(0, r.n)])), lack = new Map(rs[1].results.map(r => [r.sku, r.type === "lack"]));
  for (const [sku, y] of lack) if (y) left.set(sku, 0);   // đã báo thiếu là xong, không chờ thêm
  return left;
}
/* Số thùng phải liền nhau, nên thùng mở ra luôn lấy số trống nhỏ nhất: số của thùng đã gộp (status 'gop'), rồi số chưa dùng từ số bắt đầu (?2) trở lên.
   Số khuyết trước số bắt đầu (vd số 3 của thùng cũ) để nguyên. */
const NEXT = `SELECT MIN(n) FROM (SELECT no n FROM pack_box WHERE job = ?1 AND status = 'gop' UNION ALL SELECT ?2 WHERE NOT EXISTS (SELECT 1 FROM pack_box WHERE job = ?1 AND no = ?2)
  UNION ALL SELECT b.no + 1 FROM pack_box b WHERE b.job = ?1 AND b.no >= ?2 AND NOT EXISTS (SELECT 1 FROM pack_box c WHERE c.job = ?1 AND c.no = b.no + 1))`;

/* ---------- Kiện đã lên xe ----------
   Xếp trước trên web nằm ở data.xe (kế hoạch). Kiện đã lên xe là dòng 'load' (ref = số xe) trong pack_ev, bỏ khỏi xe là 'unload'.
   Dòng cuối của kiện quyết định, mở lại hay gộp thùng thì coi như đã rời xe. Kiện đã lên xe thì xe đó mới là xe thật, không theo kế hoạch. */
const ONS = "('load', 'unload', 'reopen', 'open', 'merge')";
const onNow = no => `COALESCE((SELECT CASE type WHEN 'load' THEN ref END FROM pack_ev WHERE job = ? AND box = ${no} AND type IN ${ONS} ORDER BY seq DESC LIMIT 1), '0')`;
const notOut = "NOT EXISTS (SELECT 1 FROM pack_job j, json_each(j.data, '$.xe') x, json_each(x.value, '$.out') o WHERE j.id = ? AND o.key = ?)";
async function trucks(env, j, only) {   // tình hình các xe: on = xe đã quét, eff = xe thật, out = giờ xuất, max = số xe lớn nhất. only = chỉ cần biết các kiện này (đọc ít hơn hẳn), khi đó không có max
  const at = only ? "INDEXED BY pack_ev_box WHERE job = ? AND box IN (SELECT value FROM json_each(?))" : "WHERE job = ?", v = only ? [j.id, JSON.stringify(only)] : [j.id];
  const r = await env.DB.batch([env.DB.prepare(`SELECT box, type, ref, user FROM pack_ev ${at} AND type IN ${ONS} ORDER BY seq`).bind(...v), env.DB.prepare(`SELECT box, type, seq, at FROM pack_ev ${at} AND type IN ('open', 'close') ORDER BY seq`).bind(...v)]);
  const on = new Map(), first = new Map(), plan = new Map(), all = Object.values(j.data.xe || {});
  for (const e of r[0].results) if (e.type === "load") on.set(e.box, { k: +e.ref, user: e.user }); else on.delete(e.box);
  for (const e of r[1].results) if (e.type === "open") first.delete(e.box); else if (!first.has(e.box)) first.set(e.box, e);
  for (const x of all) for (const [n, [k, s]] of Object.entries(x.b)) if (first.get(+n)?.seq === s) plan.set(+n, k);   // thùng đã gộp đi, số có thể đã sang thùng khác
  const eff = n => on.get(n)?.k || plan.get(n) || 0;
  return { on, first, plan, eff, out: k => all.map(x => x.out[k]).find(Boolean), max: only ? null : Math.max(0, ...plan.values(), ...[...on.values()].map(x => x.k), ...all.flatMap(x => Object.keys(x.out).map(Number))) };
}

/* ---------- Thao tác của nhân viên và quản lý ---------- */
const UI = 14;   // số bản của trang PDA; tăng cùng lúc với UI trong public/dong-thung/pda.js khi luồng đổi, PDA đang mở trang cũ sẽ tự tải lại
const dims = d => { if (!Array.isArray(d) || d.length !== 3) bad("no_dim", "Thiếu kích thước thùng, tải lại trang rồi nhập"); return JSON.stringify({ d: d.map(x => int(x, 1, 999, "Kích thước")) }); };   // cm
async function op(env, me, b) {
  const uid = String(b.uid || ""), job = String(b.job || ""), type = String(b.type || ""), ql = me.role === "ql";
  if (!UID.test(uid)) bad("bad_value", "Mã thao tác không hợp lệ");
  const had = () => env.DB.prepare("SELECT seq FROM pack_ev WHERE uid = ?").bind(uid).first();
  const done = async () => ({ ok: true, ev: await events(env, job, Number(b.after) || 0) });
  if (await had()) return done();   // đã ghi ở lần gửi trước
  const j = await jobRow(env, job);
  if (j.status !== "mo") bad("job_closed", "Đợt xuất đã kết thúc", 409);
  const now = new Date().toISOString(), db = env.DB, note = String(b.note || "").slice(0, 200) || null;
  const box = b.box == null ? null : int(b.box, 1, 99999, "Số thùng"), line = b.line == null ? null : int(b.line, 1, 1e6, "Dòng hàng");
  // ghi một dòng nhật ký nếu điều kiện đúng
  const ev = (o, where, ...args) => db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty, ref, note) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${where}`)
    .bind(uid, job, now, me.id, type, o.box ?? null, o.line ?? null, o.qty ?? null, o.ref ?? null, o.note ?? null, ...args);
  const moved = "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND luid = ?)";
  const mine = "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND user = ? AND status = 'open')";
  const getBox = () => db.prepare("SELECT * FROM pack_box WHERE job = ? AND no = ?").bind(job, box).first();
  const gone = async x => { if (x?.status === "gop") {   // thùng nhận có thể đã gộp tiếp
    const at = "SELECT ref, seq FROM pack_ev WHERE job = ? AND box = ? AND type = 'merge' AND seq > ? ORDER BY seq"; let g = await db.prepare(at + " DESC LIMIT 1").bind(job, x.no, 0).first(), to = g; while (g) { to = g; g = await db.prepare(at + " LIMIT 1").bind(job, +g.ref, g.seq).first(); }
    bad("merged", `Thùng ${x.no} đã gộp vào thùng ${to?.ref ?? "khác"}`, 409); } };
  const hasDim = "SELECT note FROM pack_ev WHERE job = ? AND box = ? AND type IN ('close', 'dim') AND note IS NOT NULL ORDER BY seq DESC LIMIT 1";
  // hàng chờ in của trạm in: đóng xong thì vào hàng, mở lại thùng thì ra khỏi hàng
  const queue = () => db.prepare(`INSERT INTO pack_prt (job, box, at) SELECT ?, ?, ? WHERE ${moved} ON CONFLICT DO NOTHING`).bind(job, box, now, job, box, uid);
  const needQl = () => { if (!ql) bad("forbidden", "Chỉ quản lý làm được việc này", 403); };

  // thùng đã xuất theo xe thì khóa: không mở lại, không gộp, không đổi kích thước. Đã lên xe mà chưa xuất thì bỏ khỏi xe rồi mới mở, mới gộp
  if (type === "reopen" || type === "dim" || type === "merge") { const ns = type === "merge" ? [box, b.to] : [box], t = await trucks(env, j, ns); for (const n of ns) {
    const k = t.eff(n); if (k && t.out(k)) bad("shipped", `Thùng ${n} đã xuất theo xe ${k}. Cần sửa thì báo quản lý sửa trên web`, 409);
    if (type !== "dim" && t.on.has(n)) bad("loaded", `Thùng ${n} đã lên xe ${k}. Bỏ khỏi xe ${k} rồi mới sửa được`, 409); } }
  if (type === "open" && b.no != null) {   // thùng đánh dấu từ trước mà file cũ thiếu thông tin (số khuyết giữa các thùng cũ): nhập đúng số đó, ghi chú 'cu'
    const no = int(b.no, 1, 99999, "Số thùng");
    await db.batch([
      db.prepare("INSERT INTO pack_box (job, no, user, status, luid) SELECT ?1, ?2, ?3, 'open', ?4 WHERE ?2 < ?5 AND NOT EXISTS (SELECT 1 FROM pack_box WHERE job = ?1 AND (no = ?2 OR user = ?3 AND status = 'open')) AND EXISTS (SELECT 1 FROM pack_box WHERE job = ?1 AND user = '' AND no > ?2)").bind(job, no, me.id, uid, j.data.start || 1),
      db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, note) SELECT ?, job, ?, user, 'open', no, 'cu' FROM pack_box WHERE job = ? AND luid = ? AND status = 'open'").bind(uid, now, job, uid),
    ]);
    if (!await had()) {
      const o = await db.prepare("SELECT no FROM pack_box WHERE job = ? AND user = ? AND status = 'open'").bind(job, me.id).first(); if (o) bad("has_open", `Thùng ${o.no} chưa đóng xong`, 409);
      const x = await db.prepare("SELECT user, status FROM pack_box WHERE job = ? AND no = ?").bind(job, no).first();
      bad("cant_open", x ? `Thùng ${no} ${x.status === "open" ? `đang được ${await userName(env, x.user)} nhập` : "đã có thông tin rồi"}` : `Số ${no} không phải thùng cũ còn thiếu thông tin`, 409);
    }
  } else if (type === "open") {   // chọn số và ghi trong cùng một lượt nên không trùng số
    const sku = b.sku == null ? bad("old_page", "Trang đã có bản mới. Tải lại trang rồi quét SKU để làm tiếp", 409) : text(b.sku, 80, "SKU"), many = (j.data.own?.[sku]?.length || 0) > 1;   // mã nhiều người làm chung thì dùng thùng riêng
    await db.batch([
      db.prepare(`INSERT INTO pack_box (job, no, user, status, luid) SELECT ?1, (${NEXT}), ?3, 'open', ?4 WHERE NOT EXISTS (SELECT 1 FROM pack_box WHERE job = ?1 AND user = ?3 AND status = 'open') ON CONFLICT (job, no) DO UPDATE SET user = excluded.user, status = 'open', luid = excluded.luid WHERE pack_box.status = 'gop'`).bind(job, j.data.start || 1, me.id, uid),
      db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, ref) SELECT ?, job, ?, user, 'open', no, ? FROM pack_box WHERE job = ? AND luid = ? AND status = 'open'").bind(uid, now, many ? sku : null, job, uid),
    ]);
    if (!await had()) { const o = await db.prepare("SELECT no FROM pack_box WHERE job = ? AND user = ? AND status = 'open'").bind(job, me.id).first(); if (o) bad("has_open", `Thùng ${o.no} chưa đóng xong`, 409); bad("busy", "Nhiều người đang mở thùng cùng lúc, bấm lại", 409); }
  } else if (type === "cancel") {   // thùng mở ra chưa bỏ gì: trả lại số để thùng sau dùng
    await db.batch([
      ev({ box }, mine + " AND (SELECT COALESCE(SUM(qty), 0) FROM pack_ev WHERE job = ? AND box = ? AND type IN ('put', 'void')) = 0", job, box, me.id, job, box),
      db.prepare("UPDATE pack_box SET status = 'gop' WHERE job = ? AND no = ? AND user = ? AND status = 'open' AND EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?) AND EXISTS (SELECT 1 FROM pack_ev WHERE job = ? AND box = ? AND type = 'merge')").bind(job, box, me.id, uid, job, box),   // vẫn là số trống sau khi gộp
      db.prepare("DELETE FROM pack_box WHERE job = ? AND no = ? AND user = ? AND status = 'open' AND EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)").bind(job, box, me.id, uid),
    ]);
    if (!await had()) bad("cant_cancel", `Thùng ${box ?? ""} đã có hàng hoặc đã đóng`, 409);
  } else if (type === "put") {
    const qty = int(b.qty, 1, 100000, "Số lượng");
    const l = await db.prepare("SELECT sku FROM pack_line WHERE job = ? AND id = ?").bind(job, line).first(); if (!l) bad("no_line", "Không có dòng hàng này", 404);
    // thùng chỉ đựng đúng số hệ thống: hai người cùng làm một mã cũng không vượt được
    await ev({ box, line, qty, note: b.nk ? "nk" : null }, mine + " AND ? + " + GOT + " <= (SELECT SUM(qty) FROM pack_line WHERE job = ? AND sku = ?)", job, box, me.id, qty, job, l.sku, job, l.sku).run();
    if (!await had()) { const x = await getBox(); if (x && x.user === me.id && x.status === "open") bad("over", `${l.sku}: ${qty} cái là nhiều hơn số còn lại, đếm lại`, 409); bad("box_closed", `Thùng ${box} không còn mở cho bạn`, 409); }
  } else if (type === "void") {
    const p = await db.prepare("SELECT * FROM pack_ev WHERE uid = ? AND job = ? AND type = 'put'").bind(String(b.ref || ""), job).first();
    if (!p) bad("no_item", "Không thấy dòng cần bỏ ra", 404);
    // mỗi dòng chỉ bỏ ra được một lần: chỉ mục pack_ev_void. Lấy ra một phần (keep = số để lại) thì ghi luôn dòng còn lại trong cùng giao dịch, để người làm chung không chen vào giữa
    const keep = b.keep == null ? 0 : int(b.keep, 0, p.qty - 1, "Số để lại");
    await db.batch([ev({ box: p.box, line: p.line, qty: -p.qty, ref: p.uid, note: keep ? String(keep) : null }, mine, job, p.box, me.id),
      ...(keep ? [db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty, note) SELECT ? || '.1', ?, ?, ?, 'put', ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)").bind(uid, job, now, p.user, p.box, p.line, keep, p.note === "nk" ? "nk" : null, uid)] : [])]);
    if (!await had()) bad("box_closed", "Dòng này đã bỏ ra, hoặc thùng không còn mở", 409);
  } else if (type === "close") {
    const n = int(b.n, 1, 1e7, "Tổng số trong thùng"), d = b.d == null ? null : dims(b.d);   // trang cũ chưa hỏi kích thước: vẫn cho đóng, quản lý bổ sung sau
    await db.batch([
      db.prepare("UPDATE pack_box SET status = 'done', luid = ? WHERE job = ? AND no = ? AND status = 'open' AND (user = ? OR ?) AND (SELECT COALESCE(SUM(qty), 0) FROM pack_ev WHERE job = ? AND box = ? AND type IN ('put', 'void')) = ?").bind(uid, job, box, me.id, ql ? 1 : 0, job, box, n),
      ev({ box, qty: n, note: d }, moved, job, box, uid), queue(),
    ]);
    if (!await had()) { const x = await getBox(); bad("cant_close", x?.status === "open" ? `Số trong thùng ${box} trên máy khác với máy chủ, tải lại rồi thử lại` : `Thùng ${box} đã đóng xong`, 409); }
  } else if (type === "dim") {   // thùng đã đóng chưa có kích thước (kể cả thùng cũ): ai cũng nhập được. Có rồi thì chỉ người đóng hoặc quản lý sửa
    const ok = "EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)";
    await db.batch([
      ev({ box, note: dims(b.d) }, `EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done' AND (? OR user = ?)) OR EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done') AND NOT EXISTS (${hasDim})`, job, box, ql ? 1 : 0, me.id, job, box, job, box),
      ...(b.print ? [db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box) SELECT ? || '.1', ?, ?, ?, 'reprint', ? WHERE ${ok}`).bind(uid, job, now, me.id, box, uid),
        db.prepare(`INSERT INTO pack_prt (job, box, at) SELECT ?, ?, ? WHERE ${ok} ON CONFLICT DO NOTHING`).bind(job, box, now, uid)] : []),
    ]);
    if (!await had()) {
      const x = await getBox(), z = x && await db.prepare(hasDim).bind(job, box).first(); if (!x) bad("no_box", "Không có thùng này", 404); await gone(x);
      if (x.status !== "done") bad("no_box", `Thùng ${box} chưa đóng xong`, 409);
      bad("forbidden", `Thùng ${box} đã có kích thước${z ? " " + JSON.parse(z.note).d.join("×") : ""}. Chỉ người đóng hoặc quản lý sửa được`, 403);
    }
  } else if (type === "merge") {   // gộp cả thùng box vào thùng to, hai thùng đều đã đóng. Số thùng box để trống (status 'gop'), thùng mở sau lấy lại số đó
    // Từng dòng hàng được ghi "bỏ ra" ở thùng cũ và "bỏ vào" ở thùng nhận, giữ nguyên người đã nhặt nên số đã nhặt và hàng cũ không đổi
    const to = int(b.to, 1, 99999, "Số thùng nhận"), n = int(b.n, 1, 1e7, "Tổng số trong thùng"), d = b.d == null ? null : dims(b.d); if (to === box) bad("same", "Hai thùng phải khác nhau");
    const may = "(user = '' OR user = ? OR ?)", q = ql ? 1 : 0, items = `FROM pack_ev p WHERE p.job = ? AND p.box = ? AND p.type = 'put' AND NOT EXISTS (SELECT 1 FROM pack_ev v WHERE v.type = 'void' AND v.ref = p.uid) AND ${moved} ORDER BY p.seq`;
    await db.batch([
      db.prepare(`UPDATE pack_box SET status = 'gop', luid = ? WHERE job = ? AND no = ? AND status = 'done' AND ${may} AND EXISTS (SELECT 1 FROM pack_box t WHERE t.job = ? AND t.no = ? AND t.status = 'done' AND ${may.replaceAll("user", "t.user")}) AND (SELECT COALESCE(SUM(qty), 0) FROM pack_ev WHERE job = ? AND box = ? AND type IN ('put', 'void')) = ?`).bind(uid, job, box, me.id, q, job, to, me.id, q, job, box, n),
      db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty, note) SELECT ? || '.p' || p.seq, p.job, ?, p.user, 'put', ?, p.line, p.qty, 'gop' ${items}`).bind(uid, now, to, job, box, job, box, uid),
      db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty, ref, note) SELECT ? || '.v' || p.seq, p.job, ?, p.user, 'void', p.box, p.line, -p.qty, p.uid, 'gop' ${items}`).bind(uid, now, job, box, job, box, uid),
      ev({ box, ref: String(to), qty: n }, moved, job, box, uid),
      ...(d ? [db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, note) SELECT ? || '.d', ?, ?, ?, 'dim', ?, ? WHERE ${moved} AND NOT EXISTS (${hasDim})`).bind(uid, job, now, me.id, to, d, job, box, uid, job, to)] : []),
      db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box) SELECT ? || '.r', ?, ?, ?, 'reprint', ? WHERE ${moved}`).bind(uid, job, now, me.id, to, job, box, uid),
      db.prepare(`INSERT INTO pack_prt (job, box, at) SELECT ?, ?, ? WHERE ${moved} ON CONFLICT DO NOTHING`).bind(job, to, now, job, box, uid),
      db.prepare(`DELETE FROM pack_prt WHERE job = ? AND box = ? AND ${moved}`).bind(job, box, job, box, uid),
    ]);
    if (!await had()) {
      for (const no of [box, to]) {
        const x = await db.prepare("SELECT * FROM pack_box WHERE job = ? AND no = ?").bind(job, no).first(); if (!x) bad("no_box", `Không có thùng ${no}`, 404); await gone(x);
        if (x.status !== "done") bad("open", `Thùng ${no} chưa đóng xong`, 409);
        if (!ql && x.user && x.user !== me.id) bad("forbidden", `Thùng ${no} của ${await userName(env, x.user)}. Chỉ người đóng thùng đó gộp được`, 403);
      }
      bad("changed", `Số trong thùng ${box} vừa thay đổi, quét lại`, 409);
    }
  } else if (type === "short" || type === "lack" || type === "extra") {   // kệ đã hết hàng / cả mã thiếu / hàng thừa mang ra khu riêng
    await ev({ line, note, qty: type === "short" ? null : int(b.qty, 1, 100000, "Số lượng") }, "EXISTS (SELECT 1 FROM pack_line WHERE job = ? AND id = ?)", job, line).run();
    if (!await had()) bad("no_line", "Không có dòng hàng này", 404);
  } else if (type === "issue") {
    await ev({ note: JSON.stringify({ loc: text(b.loc, 60, "Mã kệ"), code: text(b.code, 80, "Mã vừa quét") }) }, "1").run();
  } else if (type === "unshort") {
    needQl(); await ev({ line }, "EXISTS (SELECT 1 FROM pack_line WHERE job = ? AND id = ?)", job, line).run();
  } else if (type === "settle") {   // quản lý đã xử lý một báo cáo sai kệ hoặc hàng thừa
    needQl(); await ev({ ref: String(b.ref || ""), note }, "EXISTS (SELECT 1 FROM pack_ev WHERE uid = ? AND job = ? AND type IN ('issue', 'extra'))", String(b.ref || ""), job).run();
  } else if (type === "reopen") {   // người đóng tự mở lại thùng của mình; quản lý mở được mọi thùng
    await db.batch([
      db.prepare("UPDATE pack_box SET status = 'open', luid = ? WHERE job = ? AND no = ? AND status = 'done' AND user <> '' AND (user = ? OR ?) AND NOT EXISTS (SELECT 1 FROM pack_box o WHERE o.job = pack_box.job AND o.user = pack_box.user AND o.status = 'open')").bind(uid, job, box, me.id, ql ? 1 : 0),
      ev({ box, note }, moved, job, box, uid),
      db.prepare(`DELETE FROM pack_prt WHERE job = ? AND box = ? AND ${moved}`).bind(job, box, job, box, uid),
    ]);
    if (!await had()) {
      const x = await getBox();
      if (!x) bad("no_box", "Không có thùng này", 404); await gone(x);
      if (x.status === "open") bad("open", `Thùng ${box} đang mở rồi`, 409);
      if (!x.user) bad("old_box", "Thùng lấy từ file cũ, không có người đóng nên không mở lại được", 409);
      if (!ql && x.user !== me.id) bad("forbidden", `Thùng ${box} của ${await userName(env, x.user)}. Chỉ người đóng hoặc quản lý mở lại được`, 403);
      bad("has_open", `${x.user === me.id ? "Bạn" : await userName(env, x.user)} đang mở thùng khác, ${x.user === me.id ? "đóng xong thùng đó đã" : "chờ đóng xong đã"}`, 409);
    }
  } else if (type === "load") {   // quét tem lúc xếp hàng lên xe, ai cũng làm được. from = xe mà người quét đã đồng ý chuyển kiện đi
    const k = int(Number(b.ref), 1, 999, "Số xe"), from = int(Number(b.from || 0), 0, 999, "Số xe"), t = await trucks(env, j, [box]), on = t.on.get(box)?.k || 0, at = t.eff(box);
    if (on === k) return done();   // máy khác đã quét rồi: không ghi thêm
    if (t.out(k)) bad("shipped", `Xe ${k} đã xuất rồi`, 409); if (k > 1 && at !== k && !await db.prepare("SELECT 1 FROM pack_ev WHERE job = ? AND type = 'load' AND ref = ? LIMIT 1").bind(job, String(k)).first() && k > (await trucks(env, j)).max + 1) bad("bad_value", "Không có xe này");
    if (at && at !== k && t.out(at)) bad("shipped", `Đã xuất theo xe ${at}`, 409); if (at && at !== k && at !== from) bad("other", `Đang ở xe ${at}${on ? ", " + await userName(env, t.on.get(box).user) + " đã quét" : ""}`, 409);
    await ev({ box, ref: String(k), note: b.hand ? "tay" : null }, `EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done') AND ${onNow("?")} = ? AND ${notOut}`, job, box, job, box, String(on), job, String(k)).run();
    if (!await had()) {
      const x = await getBox(); if (!x) bad("no_box", "Không có kiện này trong đợt", 404); await gone(x); if (x.status !== "done") bad("open", "Chưa đóng xong", 409);
      const z = await trucks(env, await jobRow(env, job), [box]), o = z.on.get(box)?.k; if (o !== k) bad(z.out(k) ? "shipped" : "other", z.out(k) ? `Xe ${k} đã xuất rồi` : o ? `Đang ở xe ${o}` : "Vừa có người sửa, quét lại", 409);
    }
  } else if (type === "unload") {   // bỏ khỏi xe: người đã quét kiện đó hoặc quản lý
    const k = int(Number(b.ref), 1, 999, "Số xe"), t = await trucks(env, j, [box]), on = t.on.get(box); if (on?.k !== k) return done();
    if (t.out(k)) bad("shipped", `Xe ${k} đã xuất rồi`, 409); if (!ql && on.user !== me.id) bad("forbidden", `${await userName(env, on.user)} quét kiện này. Chỉ người đó hoặc quản lý bỏ được`, 403);
    await ev({ box, ref: String(k) }, `${onNow("?")} = ? AND ${notOut}`, job, box, String(k), job, String(k)).run();
    if (!await had() && (await trucks(env, j, [box])).on.get(box)?.k === k) bad("shipped", `Xe ${k} đã xuất rồi`, 409);
  } else if (type === "xong") {   // người này đã xếp xong xe, máy không còn lần quét nào chưa gửi
    await ev({ ref: String(int(Number(b.ref), 1, 999, "Số xe")) }, "1").run();
  } else if (type === "reprint") {   // tem không ra hoặc hỏng: đưa lại vào hàng chờ in. Nhân viên chỉ in lại được thùng của mình
    await db.batch([
      ev({ box }, "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done' AND (user = ? OR ?))", job, box, me.id, ql || me.role === "in" ? 1 : 0),
      db.prepare("INSERT INTO pack_prt (job, box, at) SELECT job, box, at FROM pack_ev WHERE uid = ? ON CONFLICT DO NOTHING").bind(uid),
    ]);
    if (!await had()) await gone(await getBox());
    if (!await had()) bad("cant_print", `Thùng ${box ?? ""} chưa đóng xong hoặc không phải của bạn`, 409);
  } else if (type === "print") {
    needQl();
    const boxes = Array.isArray(b.boxes) ? b.boxes.slice(0, 5000).map(x => int(x, 1, 99999, "Số thùng")) : [];
    if (!boxes.length) bad("bad_value", "Chưa chọn thùng");
    // dòng đầu mang đúng uid để lần gửi lại nhận ra
    await db.batch([db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box) SELECT ? || CASE WHEN key = 0 THEN '' ELSE '.' || key END, ?, ?, ?, 'print', value FROM json_each(?) WHERE EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = value AND status = 'done')")
      .bind(uid, job, now, me.id, JSON.stringify(boxes), job),
      db.prepare("DELETE FROM pack_prt WHERE job = ? AND box IN (SELECT value FROM json_each(?))").bind(job, JSON.stringify(boxes))]);   // đã in bằng PDF thì trạm in không in nữa
  } else bad("bad_type", "Không có thao tác này");
  return done();
}

/* ---------- Trạm in tem ---------- */
// Mỗi lần gọi lấy về đúng một tem. Nhận tem và rút khỏi hàng chờ nằm trong cùng một giao dịch, nên nhiều trạm cũng không in trùng.
// Trạm giữ nguyên uid tới khi in xong: mất mạng giữa chừng rồi gọi lại vẫn nhận đúng tem đó.
async function pull(env, me, b) {
  const db = env.DB, uid = String(b.uid || ""); if (!UID.test(uid)) bad("bad_value", "Mã thao tác không hợp lệ");
  const count = async () => (await db.prepare("SELECT COUNT(*) n FROM pack_prt").first()).n;
  const mine = () => db.prepare("SELECT e.job, e.box, b.status, u.name who, j.data, (SELECT MAX(at) FROM pack_ev WHERE job = e.job AND box = e.box AND type = 'close') closed FROM pack_ev e JOIN pack_box b ON b.job = e.job AND b.no = e.box JOIN pack_job j ON j.id = e.job LEFT JOIN pack_user u ON u.id = b.user WHERE e.uid = ? AND e.type = 'print'").bind(uid).first();
  const n = await count(); if (b.peek) return { label: null, waiting: n };
  let e = await mine();
  if (!e) {
    if (!n) return { label: null, waiting: 0 };
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box) SELECT ?, job, ?, ?, 'print', box FROM pack_prt ORDER BY at, box LIMIT 1").bind(uid, new Date().toISOString(), me.id),
      db.prepare("DELETE FROM pack_prt WHERE (job, box) IN (SELECT job, box FROM pack_ev WHERE uid = ?)").bind(uid),
    ]);
    e = await mine(); if (!e) return { label: null, waiting: await count() };
    if (env.say) { const s = (await db.prepare("SELECT seq FROM pack_ev WHERE uid = ?").bind(uid).first()).seq, from = await lastSeq(env, e.job, s); env.say({ job: e.job, from, ev: await events(env, e.job, from) }); }   // PDA đang chờ xem tem đã in chưa
  }
  if (e.status !== "done") return { label: null, skip: true, waiting: await count() };   // quản lý vừa mở lại thùng: bỏ tem này
  const items = (await db.prepare("SELECT l.sku, SUM(e.qty) qty FROM pack_ev e JOIN pack_line l ON l.job = e.job AND l.id = e.line WHERE e.job = ? AND e.box = ? AND e.type IN ('put', 'void') GROUP BY l.sku HAVING SUM(e.qty) > 0 ORDER BY MIN(e.seq)").bind(e.job, e.box).all()).results;
  const z = await db.prepare("SELECT note FROM pack_ev WHERE job = ? AND box = ? AND type IN ('close', 'dim') AND note IS NOT NULL ORDER BY seq DESC LIMIT 1").bind(e.job, e.box).first();
  const d = JSON.parse(e.data); return { label: { dim: z ? JSON.parse(z.note).d : null, job: e.job, box: e.box, cust: d.cust, custN: d.custN || "", ord: d.ord, who: e.who || "", closed: e.closed, items }, waiting: await count() };
}

/* ---------- Tạo đợt xuất ---------- */
async function createJob(env, me, b) {
  const id = String(b.id || ""); if (!UID.test(id)) bad("bad_value", "Mã đợt không hợp lệ");
  if (await env.DB.prepare("SELECT 1 FROM pack_job WHERE id = ?").bind(id).first()) return { ok: true, id };
  const code = (v, what) => { const s = text(v, 40, what); if (!/^[\x21-\x7e]+$/.test(s)) bad("bad_value", `${what} chỉ dùng chữ không dấu và số, không có dấu cách`); return s.toUpperCase(); };
  const data = { cust: code(b.cust, "Mã khách"), custN: String(b.custN || "").trim().slice(0, 60), ord: code(b.ord, "Mã phiếu"), start: int(b.start, 1, 99999, "Số thùng bắt đầu"), own: {}, codes: b.codes && typeof b.codes === "object" ? b.codes : {} };
  if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 20000) bad("bad_value", "Danh sách hàng trống hoặc quá dài");
  const lines = b.lines.map((l, i) => [i + 1, text(l[0], 200, "Mã kệ"), text(l[1], 80, "SKU"), int(l[2], 0, 1e7, "Số lượng"), text(l[3], 40, "Dãy kệ")]);
  const old = (Array.isArray(b.old) ? b.old : []).map(x => [int(x[0], 1, 99999, "Số thùng cũ"), int(x[1], 1, lines.length, "Dòng hàng"), int(x[2], 1, 1e7, "Số lượng")]);
  const nos = [...new Set(old.map(x => x[0]))]; if (nos.some(n => n >= data.start)) bad("bad_value", "Số thùng bắt đầu phải lớn hơn mọi thùng đã có");
  const now = new Date().toISOString(), db = env.DB;
  await db.batch([
    db.prepare("INSERT INTO pack_job (id, name, status, rev, created_at, created_by, data) VALUES (?, ?, 'mo', 1, ?, ?, ?)").bind(id, text(b.name, 80, "Tên đợt"), now, me.id, JSON.stringify(data)),
    db.prepare("INSERT INTO pack_line (job, id, loc, sku, qty, zone) SELECT ?, value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?)").bind(id, JSON.stringify(lines)),
    db.prepare("INSERT INTO pack_box (job, no, user, status, luid) SELECT ?, value, '', 'done', '' FROM json_each(?)").bind(id, JSON.stringify(nos)),
    db.prepare("INSERT INTO pack_ev (uid, job, at, user, type, box) SELECT ? || '.o' || key, ?, ?, '', 'open', value FROM json_each(?)").bind(id, id, now, JSON.stringify(nos)),
    db.prepare("INSERT INTO pack_ev (uid, job, at, user, type, box, line, qty) SELECT ? || '.p' || key, ?, ?, '', 'put', value->>0, value->>1, value->>2 FROM json_each(?)").bind(id, id, now, JSON.stringify(old)),
    db.prepare("INSERT INTO pack_ev (uid, job, at, user, type, box) SELECT ? || '.c' || key, ?, ?, '', 'close', value FROM json_each(?)").bind(id, id, now, JSON.stringify(nos)),
  ]);
  return { ok: true, id };
}
async function setJob(env, b) {
  const own = b.own && typeof b.own === "object" ? Object.entries(b.own) : null, start = b.start == null ? null : int(b.start, 1, 99999, "Số thùng bắt đầu"), codes = b.codes && typeof b.codes === "object" ? b.codes : null;
  if (b.status != null && !["mo", "xong"].includes(b.status)) bad("bad_value", "Trạng thái không hợp lệ");
  if (!own && start == null && !codes && b.status == null) bad("bad_value", "Không có gì để lưu");
  const left = own && await stock(env, b.id, own.map(x => x[0])), us = own && new Set((await env.DB.prepare("SELECT id FROM pack_user WHERE active = 1 AND role <> 'in'").all()).results.map(u => u.id));
  await patchJob(env, b.id, j => {   // chỉ nhận phần thay đổi, nên hai quản lý phân công cùng lúc không đè nhau
    const d = j.data; if (codes) d.codes = codes; if (b.status != null) j.status = b.status; if (start != null) d.start = start;
    if (own) { d.own = d.own || {}; for (const [sku, l] of own) { if (!left.has(sku)) continue; const x = [...new Set((Array.isArray(l) ? l : []).map(String))].filter(u => us.has(u)); if (x.length) d.own[sku] = x; else delete d.own[sku]; } }
    return true;
  });
  if (codes) env.say?.({ job: String(b.id), again: 1 });
  return { ok: true };
}

/* Thêm kệ hệ thống không ghi cho một mã, số hệ thống là 0. Nhân viên thêm được cho mã mình đang làm, tổng cả mã vẫn chặn khi bỏ vào thùng. */
async function addLine(env, me, b) {
  const j = await jobRow(env, b.job), loc = text(b.loc, 60, "Mã kệ"), zone = text(b.zone, 40, "Dãy kệ"); let sku = text(b.sku, 80, "SKU");
  if (j.status !== "mo") bad("job_closed", "Đợt xuất đã kết thúc", 409);
  const x = await env.DB.prepare("SELECT sku FROM pack_line WHERE job = ? AND UPPER(sku) = UPPER(?) LIMIT 1").bind(j.id, sku).first();
  if (me.role !== "ql") {
    if (!x) bad("no_sku", "Mã này không có trong đợt", 404);
    if (me.role !== "nv" || !(j.data.own?.[x.sku] || []).includes(me.id)) bad("forbidden", "Mã này không phải của bạn", 403);
  }
  sku = x ? x.sku : sku.toUpperCase();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO pack_line (job, id, loc, sku, qty, zone) SELECT ?, (SELECT COALESCE(MAX(id), 0) + 1 FROM pack_line WHERE job = ?), ?, ?, 0, ? WHERE NOT EXISTS (SELECT 1 FROM pack_line WHERE job = ? AND loc = ? AND sku = ?)").bind(j.id, j.id, loc, sku, zone, j.id, loc, sku),
    env.DB.prepare("UPDATE pack_job SET rev = rev + 1 WHERE id = ?").bind(j.id),
  ]);
  env.say?.({ job: j.id, again: 1 });
  return { ok: true };
}

/* Nhân viên quét SKU để nhận mã (off: trả lại). Ai quét trước thì được; làm xong hoặc trả lại mã đang giữ rồi mới nhận mã khác */
async function claim(env, me, b) {
  if (me.role !== "nv") bad("forbidden", "Chỉ nhân viên nhận mã được", 403);
  const job = String(b.job || ""), sku = text(b.sku, 80, "SKU"); let who = null, wrote = false;
  const j = await patchJob(env, job, async j => {
    const own = j.data.own = j.data.own || {}, l = own[sku] || [], mine = l.includes(me.id); who = null; wrote = false;
    if (j.status !== "mo") bad("job_closed", "Đợt xuất đã kết thúc", 409);
    if (b.off) { if (!mine) return false; if (l.length > 1) own[sku] = l.filter(u => u !== me.id); else delete own[sku]; return wrote = true; }
    if (mine) return false;
    if (l.length) { who = l; return false; }
    const left = await stock(env, job, [sku, ...Object.keys(own).filter(x => own[x].includes(me.id))]);
    if (!left.has(sku)) bad("no_sku", "Mã này không có trong đợt", 404);
    if (!left.get(sku)) bad("sku_done", "Mã này đã nhặt xong", 409);
    const h = Object.keys(own).find(x => own[x].includes(me.id) && left.get(x)); if (h) bad("has_sku", `Bạn đang giữ mã ${h} chưa xong`, 409);
    own[sku] = [me.id]; return wrote = true;
  });
  if (who) bad("taken", `${(await Promise.all(who.map(u => userName(env, u)))).join(", ")} đang làm mã này`, 409);
  return { ok: true, own: j.data.own, rev: j.rev + (wrote ? 1 : 0) };
}
/* Chia thùng của một ngày lên các xe: { day, boxes, to } xếp vào xe to (0 = bỏ khỏi xe, xe mới = số xe lớn nhất + 1); thêm load: 1 = kiện đã nằm trên xe đó rồi (tích tay);
   { day, truck, out } đánh dấu xe đã xuất hoặc hủy dấu. Kiện đã quét lên xe khác thì phải kèm move: 1 (người dùng đã đồng ý chuyển) */
async function setTruck(env, me, b) {
  const day = String(b.day || ""); if (!/^\d{4}-\d\d-\d\d$/.test(day)) bad("bad_value", "Ngày không hợp lệ");
  const job = String(b.job || ""), boxes = [...new Set((Array.isArray(b.boxes) ? b.boxes : []).slice(0, 5000).map(n => int(n, 1, 99999, "Số thùng")))], dOf = f => new Date(Date.parse(f.at) + 252e5).toISOString().slice(0, 10);
  const go = b.out == null ? null : int(b.truck, 1, 999, "Số xe"), to = go ? 0 : int(b.to, 0, 999, "Số xe"); if (!go && !boxes.length) bad("bad_value", "Chưa tích kiện nào"); if (b.load && !to) bad("bad_value", "Chưa chọn xe");
  let off = [];
  const plan = async j => {
    const st = new Map((await env.DB.prepare("SELECT no, status FROM pack_box WHERE job = ?").bind(job).all()).results.map(x => [x.no, x.status])), t = await trucks(env, j), xe = j.data.xe = j.data.xe || {};
    for (const x of Object.values(xe)) for (const n of Object.keys(x.b)) if (st.get(+n) === "gop" || t.first.get(+n)?.seq !== x.b[n][1]) delete x.b[n];   // thùng đã gộp đi, số có thể đã sang thùng khác
    const dayX = d => xe[d] = xe[d] || { b: {}, out: {} };
    if (go) {
      if (!b.out) { for (const x of Object.values(xe)) delete x.out[go]; return true; }
      const ns = [...t.first.keys()].filter(n => st.get(n) !== "gop" && t.eff(n) === go); if (!ns.length) bad("empty", `Xe ${go} chưa có kiện nào`, 409);
      const op = ns.filter(n => st.get(n) !== "done"); if (op.length) bad("open", `Thùng ${op.join(", ")} đang mở, đóng xong rồi mới xuất được`, 409);
      const at = t.out(go) || new Date().toISOString(); for (const n of ns) dayX(dOf(t.first.get(n))).out[go] = at; return true;
    }
    if (to > t.max + 1) bad("bad_value", "Không có xe này"); if (t.out(to)) bad("shipped", `Xe ${to} đã xuất rồi`, 409); off = [];
    for (const n of boxes) {
      const f = t.first.get(n), at = t.eff(n), on = t.on.get(n)?.k; if (st.get(n) !== "done" || !f) bad("open", `Thùng ${n} chưa đóng xong`, 409); if (dOf(f) !== day) bad("bad_day", `Thùng ${n} không thuộc file ngày này`, 409);
      if (t.out(at)) bad("shipped", `Thùng ${n} đã xuất theo xe ${at}`, 409); if (on && on !== to && !b.move) bad("loaded", `Kiện ${n} đã lên xe ${on}`, 409);
      if (on !== to && (on || b.load)) off.push([n, String(on || 0)]); if (b.load) continue; const d = dayX(day); if (to) d.b[n] = [to, f.seq]; else delete d.b[n];
    }
    return !b.load;
  };
  await patchJob(env, job, plan);
  // ghi một lượt, kiện nào vừa bị máy khác đổi thì thôi
  const from = off.length && env.say ? await lastSeq(env, job) : 0;
  if (off.length) await env.DB.prepare(`INSERT INTO pack_ev (uid, job, at, user, type, box, ref, note) SELECT lower(hex(randomblob(16))), ?, ?, ?, ?, value->>0, COALESCE(?, value->>1), ? FROM json_each(?) v WHERE EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = v.value->>0 AND status = 'done') AND ${onNow("v.value->>0")} = v.value->>1 AND ${notOut.replace("o.key = ?", "o.key = COALESCE(?, v.value->>1)")}`)
    .bind(job, new Date().toISOString(), me.id, b.load ? "load" : "unload", b.load ? String(to) : null, b.load ? "web" : null, JSON.stringify(off), job, job, job, b.load ? String(to) : null).run();
  if (off.length && env.say) env.say({ job, from, ev: await events(env, job, from) });
  return { ok: true };
}
/* ---------- Kiện đã xuất kho ----------
   Xe đã đi thì kiện khóa với PDA. Quản lý vẫn sửa được trên web, không phải hủy dấu xuất của cả xe: chuyển kiện sang xe khác, sửa hàng và kích thước trong kiện.
   Mỗi lần ghi một dòng 'fix' (ref = số xe mới, note = JSON { a: "xe" | "sua", k: xe cũ, why, … }) để biết ai sửa gì, vì sao. Số liệu vẫn đi theo các dòng load, unload, put, void, dim như thường. */
const PUTS = "INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty, ref, note) SELECT v.value->>0, ?, COALESCE(v.value->>8, ?), COALESCE(v.value->>1, ?), v.value->>2, v.value->>3, v.value->>4, v.value->>5, v.value->>6, v.value->>7 FROM json_each(?) v WHERE ";
async function fixing(env, b) {
  const uid = String(b.uid || ""), job = String(b.job || ""); if (!UID.test(uid)) bad("bad_value", "Mã thao tác không hợp lệ");
  const had = () => env.DB.prepare("SELECT seq FROM pack_ev WHERE uid = ?").bind(uid).first(), from = await lastSeq(env, job);
  const done = async () => { if (env.say) env.say({ job, from, ev: await events(env, job, from) }); return { ok: true, ev: await events(env, job, Number(b.after) || 0) }; };
  return { uid, job, note: text(b.note, 200, "Lý do"), had, done, again: !!await had() };
}
/* { boxes, to, note }: to = 0 là bỏ khỏi xe. Sang xe đã đi thì tính là đã xuất theo xe đó. Sang xe chưa đi hoặc bỏ khỏi xe thì kiện coi như còn ở kho, lên xe phải quét lại */
async function moveShipped(env, me, b) {
  const x = await fixing(env, b), { uid, job } = x, to = int(b.to, 0, 999, "Số xe"), boxes = [...new Set((Array.isArray(b.boxes) ? b.boxes : []).slice(0, 5000).map(n => int(n, 1, 99999, "Số thùng")))];
  if (x.again) return x.done(); if (!boxes.length) bad("bad_value", "Chưa tích kiện nào"); let E = [];
  await patchJob(env, job, async j => {
    const st = new Map((await env.DB.prepare("SELECT no, status FROM pack_box WHERE job = ?").bind(job).all()).results.map(r => [r.no, r.status])), t = await trucks(env, j), xe = j.data.xe = j.data.xe || {}; E = [];
    if (to > t.max + 1) bad("bad_value", "Không có xe này"); const scan = to && t.out(to) && [...t.on.values()].some(o => o.k === to);   // xe đã đi có quét kiện thì ghi kiện này là đã lên xe, để số đã quét vẫn đủ
    boxes.forEach((n, i) => {
      const f = t.first.get(n), at = t.eff(n), on = t.on.get(n)?.k; if (st.get(n) !== "done" || !f) bad("open", `Kiện ${n} chưa đóng xong`, 409); if (!at || !t.out(at)) bad("not_out", `Kiện ${n} chưa xuất, xếp xe như bình thường`, 409); if (at === to) bad("same", `Kiện ${n} đang ở xe ${to} rồi`, 409);
      const day = new Date(Date.parse(f.at) + 252e5).toISOString().slice(0, 10), d = xe[day] = xe[day] || { b: {}, out: {} }; if (to) d.b[n] = [to, f.seq]; else delete d.b[n];
      if (scan) E.push([`${uid}.s${i}`, null, "load", n, null, null, String(to), "web"]); else if (on) E.push([`${uid}.s${i}`, null, "unload", n, null, null, String(on), null]);
      E.push([i ? `${uid}.${i}` : uid, null, "fix", n, null, null, String(to), JSON.stringify({ a: "xe", k: at, why: x.note })]);
    });
    return true;
  }, j => [env.DB.prepare(PUTS + "EXISTS (SELECT 1 FROM pack_job WHERE id = ? AND rev = ?) ORDER BY v.key").bind(job, new Date().toISOString(), me.id, JSON.stringify(E), job, j.rev)]);
  return x.done();
}
/* Hàng ngoài file đi kèm xe (thùng bìa, phụ kiện, thanh lý…): data.bia[số xe] = { i: [dòng], by, at }. Không cộng vào số cái của phiếu, xe đã đi vẫn ghi được.
   dòng = [loại, tên, số lượng, đơn vị, số kiện hoặc bó, [dài, rộng, cao] của một kiện hoặc null]; 0 kiện là để chung thùng với hàng của phiếu. Dòng cũ của hộp bìa [dài, rộng, cao, số cái] giữ nguyên. cm và lẻ được đến 1 số.
   { truck, i, was }: ghi lại cả danh sách của xe; was = danh sách lúc mở ô, để hai người ghi cùng lúc không đè nhau */
const NGOAI = ["bia", "pk", "tl", "khac"], le1 = (v, lo, hi, what) => typeof v === "number" ? int(Math.round(v * 1e6) / 1e5, lo * 10, hi * 10, what) / 10 : bad("bad_value", what + " không hợp lệ");
async function setBia(env, me, b) {
  const k = int(b.truck, 1, 999, "Số xe"), l = Array.isArray(b.i) ? b.i : bad("bad_value", "Thiếu danh sách hàng ngoài file"), key = x => JSON.stringify(x || []), cm = v => le1(v, .1, 999, "Kích thước"); if (l.length > 30) bad("bad_value", "Nhiều nhất 30 dòng một xe");
  const i = l.map(x => { if (!Array.isArray(x)) bad("bad_value", "Dòng hàng không hợp lệ"); if (x.length === 4) return [...x.slice(0, 3).map(cm), int(x[3], 1, 1e6, "Số cái hộp bìa")];
    if (x.length !== 6 || !NGOAI.includes(x[0])) bad("bad_value", "Dòng hàng không hợp lệ"); const c = int(x[4], 0, 9999, "Số kiện"), d = x[5]; if (d !== null && (!c || !Array.isArray(d) || d.length !== 3)) bad("bad_value", "Kích thước không hợp lệ");
    return [x[0], text(x[1], 80, "Tên hàng"), le1(x[2], .1, 1e6, "Số lượng"), text(x[3], 12, "Đơn vị"), c, d && d.map(cm)]; });
  if (new Set(i.map(x => x.length === 4 ? x.slice(0, 3).join() : JSON.stringify([x[0], x[1], x[3], x[5]]))).size < i.length) bad("bad_value", "Có hai dòng trùng nhau, gộp lại một dòng");
  await patchJob(env, String(b.job || ""), async j => {
    const all = j.data.bia || {}, now = key(all[k]?.i); if (now === key(i)) return false; if (now !== key(b.was)) bad("changed", `Người khác vừa sửa hàng ngoài file của xe ${k}, mở lại để xem số mới`, 409);
    if (i.length && k > (await trucks(env, j)).max) bad("bad_value", "Không có xe này");
    j.data.bia = { ...all, [k]: { i, by: me.id, at: new Date().toISOString() } }; return true;
  });
  return { ok: true };
}
/* { box, n, items: { SKU: số đúng }, d, note }: n = tổng số quản lý đang nhìn thấy, items chỉ gồm mã cần đổi. Bớt ra thì số đó quay về chưa nhặt, thêm vào thì không vượt số của phiếu */
async function fixShipped(env, me, b) {
  const x = await fixing(env, b), { uid, job } = x, db = env.DB, box = int(b.box, 1, 99999, "Số thùng"), n = int(b.n, 1, 1e7, "Tổng số trong thùng"), d = b.d == null ? null : JSON.parse(dims(b.d)).d; if (x.again) return x.done();
  const want = Object.entries(b.items && typeof b.items === "object" ? b.items : {}).slice(0, 500).map(([k, q]) => [k, int(q, 0, 100000, "Số lượng")]);
  const j = await jobRow(env, job), t = await trucks(env, j, [box]), k = t.eff(box), row = await db.prepare("SELECT user, status, luid FROM pack_box WHERE job = ? AND no = ?").bind(job, box).first();
  if (!row || row.status === "gop") bad("no_box", `Không có kiện ${box}`, 404); if (row.status !== "done" || !k || !t.out(k)) bad("not_out", `Kiện ${box} chưa xuất. Bấm “Mở lại” ở mục Theo thùng để sửa`, 409);
  const its = (await db.prepare("SELECT p.uid, p.user, p.line, p.qty, p.note, p.at, l.sku FROM pack_ev p JOIN pack_line l ON l.job = p.job AND l.id = p.line WHERE p.job = ? AND p.box = ? AND p.type = 'put' AND NOT EXISTS (SELECT 1 FROM pack_ev v WHERE v.type = 'void' AND v.ref = p.uid) ORDER BY p.seq").bind(job, box).all()).results;
  const has = new Map(); for (const i of its) has.set(i.sku, (has.get(i.sku) || 0) + i.qty); const sum = its.reduce((a, i) => a + i.qty, 0), changed = () => bad("changed", `Kiện ${box} vừa có người sửa, xem lại số rồi sửa tiếp`, 409); if (sum !== n) changed();
  const z = await db.prepare("SELECT note FROM pack_ev WHERE job = ? AND box = ? AND type IN ('close', 'dim') AND note IS NOT NULL ORDER BY seq DESC LIMIT 1").bind(job, box).first(), old = z ? JSON.parse(z.note).d : null, size = d && String(d) !== String(old) ? [old, d] : null;
  const diff = want.map(([s, q]) => [s, has.get(s) || 0, q]).filter(([, a, q]) => a !== q); if (!diff.length && !size) bad("same", "Chưa đổi gì"); if (sum + diff.reduce((a, [, o, q]) => a + q - o, 0) < 1) bad("empty", "Kiện phải còn ít nhất 1 cái. Kiện không đi thì chọn “Bỏ khỏi xe”", 409);
  const lines = diff.length ? (await db.prepare("SELECT l.id, l.sku, l.qty - (SELECT COALESCE(SUM(e.qty), 0) FROM pack_ev e WHERE e.job = l.job AND e.line = l.id AND e.type IN ('put', 'void')) n FROM pack_line l WHERE l.job = ? AND l.sku IN (SELECT value FROM json_each(?)) ORDER BY l.id").bind(job, JSON.stringify(diff.map(x => x[0]))).all()).results : [];
  const E = [], add = (...v) => E.push([`${uid}.${E.length + 1}`, ...v]), over = (s, q, l) => bad("over", `${s}: cả phiếu chỉ còn ${l.reduce((a, r) => a + r.n, 0)} cái chưa vào kiện nào, không thêm ${q} cái được`, 409);
  for (const [s, a, q] of diff) {
    const l = lines.filter(r => r.sku === s); if (!l.length) bad("no_line", `Phiếu này không có mã ${s}`, 404);
    let m = a - q;   // bớt: lấy từ lần bỏ vào sau cùng, phần để lại giữ nguyên người và giờ nhặt
    for (const i of its.filter(i => i.sku === s).reverse()) { if (m <= 0) break; const r = Math.max(0, i.qty - m); m -= i.qty - r; add(null, "void", box, i.line, -i.qty, i.uid, "sua"); if (r) add(i.user, "put", box, i.line, r, null, i.note === "nk" ? "nk" : "sua", i.at); }
    if (m < 0) { m = -m; if (l.reduce((g, r) => g + r.n, 0) < m) over(s, m, l); const mine = new Set(its.filter(i => i.sku === s).map(i => i.line)), o = [...l].sort((p, q) => mine.has(q.id) - mine.has(p.id) || q.n - p.n);
      for (const r of o) { const g = Math.min(m, r.n); if (g > 0) { add(row.user, "put", box, r.id, g, null, "sua"); m -= g; } } }
  }
  if (size) add(null, "dim", box, null, null, null, JSON.stringify({ d }));
  E.push([uid, null, "fix", box, null, null, String(k), JSON.stringify({ a: "sua", k, why: x.note, ...(diff.length ? { sku: diff } : {}), ...(size ? { dim: size } : {}) })]);
  const inc = JSON.stringify(diff.filter(([, a, q]) => q > a).map(([s, a, q]) => [s, q - a]));
  await db.batch([
    db.prepare(`UPDATE pack_box SET luid = ? WHERE job = ? AND no = ? AND status = 'done' AND luid IS ? AND NOT EXISTS (SELECT 1 FROM json_each(?) i WHERE (i.value->>1) + ${GOT.replace("x.sku = ?", "x.sku = i.value->>0")} > (SELECT SUM(qty) FROM pack_line WHERE job = ? AND sku = i.value->>0))`).bind(uid, job, box, row.luid, inc, job, job),
    db.prepare(PUTS + "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND luid = ?) ORDER BY v.key").bind(job, new Date().toISOString(), me.id, JSON.stringify(E), job, box, uid),
  ]);
  if (!await x.had()) changed(); return x.done();
}
/* Xóa nhân viên: không vào được nữa, mã đang giữ trả về chưa ai nhận, thùng đã đóng vẫn còn tên. Ai đang mở thùng thì chưa xóa */
async function removeUsers(env, me, b) {
  const one = !Array.isArray(b.users), ids = JSON.stringify([...new Set((one ? [b.user] : b.users).map(String))].slice(0, 200));
  if (JSON.parse(ids).includes(me.id)) bad("self", "Không tự xóa chính mình được");
  const busy = "SELECT b.user, b.no, u.name FROM pack_box b JOIN pack_job j ON j.id = b.job JOIN pack_user u ON u.id = b.user WHERE b.status = 'open' AND j.status = 'mo'";
  const kept = (await env.DB.prepare(busy + " AND b.user IN (SELECT value FROM json_each(?))").bind(ids).all()).results;
  if (one && kept.length) bad("has_open", `Người này đang mở thùng ${kept[0].no}, đóng xong thùng đó đã`, 409);
  const free = `u.id IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM (${busy}) o WHERE o.user = u.id)`;
  const gone = (await env.DB.prepare(`UPDATE pack_user AS u SET active = 0 WHERE active = 1 AND ${free} RETURNING id`).bind(ids).all()).results.map(x => x.id), out = new Set(JSON.parse(ids).filter(u => !kept.some(k => k.user === u)));
  await env.DB.prepare("DELETE FROM pack_sess WHERE user IN (SELECT value FROM json_each(?))").bind(JSON.stringify([...out])).run();
  for (const { id } of (await env.DB.prepare("SELECT id FROM pack_job WHERE status = 'mo'").all()).results)
    await patchJob(env, id, j => { let n = 0; const own = j.data.own || {}; for (const sku of Object.keys(own)) { const l = own[sku].filter(u => !out.has(u)); if (l.length === own[sku].length) continue; n++; if (l.length) own[sku] = l; else delete own[sku]; } return n > 0; });
  return { ok: true, off: gone.length, kept: kept.map(k => ({ name: k.name, no: k.no })) };
}

export async function handlePack(request, env0, act, later) {
  const env = env0.TIN && later ? Object.assign(Object.create(env0), { say: m => later(tell(env0, "pack", m)) }) : env0;
  const url = new URL(request.url), post = request.method === "POST", q = k => url.searchParams.get(k) || "";
  try {
    let b = {};
    if (post) { b = await request.json().catch(() => null); if (!b || typeof b !== "object" || Array.isArray(b)) bad("bad_body", "Dữ liệu gửi lên không hợp lệ"); }
    else if (request.method !== "GET") bad("method", "Phương thức không hỗ trợ", 405);
    const at = (post ? "POST " : "GET ") + act, all = s => env.DB.prepare(s).all().then(r => r.results);

    if (at === "GET who") { const us = await all("SELECT id, name, role FROM pack_user WHERE active = 1 AND role <> 'in' ORDER BY name"); return json({ users: us, setup: !us.some(u => u.role === "ql") }); }
    if (at === "POST login") return json(await login(env, b));
    if (at === "POST scan") return json(await scanCard(env, b));
    if (at === "POST setup") {   // lần đầu: tạo quản lý. Có quản lý rồi thì không dùng được nữa
      const name = text(b.name, 60, "Tên"), pin = String(b.pin || ""); if (!PIN.test(pin)) bad("bad_value", "Mã PIN gồm 4 đến 6 chữ số");
      const id = "u" + rnd(5), salt = rnd(8);
      const r = await env.DB.prepare("INSERT INTO pack_user (id, name, role, salt, pin, active, fails, lock_until) SELECT ?, ?, 'ql', ?, ?, 1, 0, 0 WHERE NOT EXISTS (SELECT 1 FROM pack_user WHERE role = 'ql' AND active = 1)").bind(id, name, salt, await pinHash(pin, salt)).run();
      if (!r.meta.changes) bad("has_ql", "Đã có quản lý rồi", 409);
      return json({ token: await session(env, id, "ql"), me: { id, name, role: "ql" } });
    }

    const me = await whoami(request, env), ql = () => { if (me.role !== "ql") bad("forbidden", "Chỉ quản lý làm được việc này", 403); };
    if (at === "GET live") return await join(request, env, "pack");
    if (at === "GET me") return json({ me });
    if (at === "POST logout") { await env.DB.prepare("DELETE FROM pack_sess WHERE token = ?").bind(await sessKey(request.headers.get("x-pack-token"))).run(); return json({ ok: true }); }
    if (at === "POST pull") { if (me.role === "nv") bad("forbidden", "Chỉ trạm in làm được việc này", 403); return json(await pull(env, me, b)); }
    if (me.role === "in" && !(at === "POST op" && b.type === "reprint")) bad("forbidden", "Trạm in không làm được việc này", 403);
    if (at === "GET jobs") return json({ jobs: await all(`SELECT id, name, status, rev, created_at FROM pack_job ${me.role === "ql" ? "" : "WHERE status = 'mo'"} ORDER BY created_at DESC LIMIT 50`) });
    if (at === "GET job") {
      const j = await jobRow(env, q("id")), lines = (await env.DB.prepare("SELECT id, loc, sku, qty, zone FROM pack_line WHERE job = ? ORDER BY id").bind(j.id).all()).results;
      return json({ job: { id: j.id, name: j.name, status: j.status, rev: j.rev, created_at: j.created_at, ...j.data }, lines, users: await all("SELECT id, name, role, active, c.user IS NOT NULL card, c.raw IS NOT NULL see FROM pack_user LEFT JOIN pack_card c ON c.user = pack_user.id WHERE role <> 'in' ORDER BY name") });
    }
    if (at === "GET ev") {
      const j = await env.DB.prepare("SELECT rev, status FROM pack_job WHERE id = ?").bind(q("job")).first(); if (!j) bad("no_job", "Không có đợt xuất này", 404);
      return json({ rev: j.rev, status: j.status, ui: UI, ev: await events(env, q("job"), Number(q("after")) || 0) });
    }
    if (at === "POST op") { const r = await op(env, me, b); env.say?.(news(b, r)); return json(r); }
    if (at === "POST line") return json(await addLine(env, me, b));
    if (at === "POST claim") return json(await claim(env, me, b));

    ql();
    if (at === "POST job") { const r = await createJob(env, me, b); env.say?.({ job: r.id, moi: 1 }); return json(r); }
    if (at === "POST tram") {   // quản lý mở trạm in: cấp phiên riêng, máy ở kho không giữ quyền quản lý
      await env.DB.prepare("INSERT INTO pack_user (id, name, role, salt, pin, active, fails, lock_until) VALUES ('tram', 'Trạm in', 'in', '', '', 1, 0, 0) ON CONFLICT (id) DO UPDATE SET active = 1").run();
      return json({ token: await session(env, "tram", "in") });
    }
    if (at === "POST jobset") return json(await setJob(env, b));
    if (at === "POST users") {
      const names = [...new Set((Array.isArray(b.names) ? b.names : []).map(n => text(n, 60, "Tên").normalize("NFC").replace(/\s+/g, " ")))].slice(0, 200); if (!names.length) bad("bad_value", "Chưa có tên nào");
      // người đã xóa mà đi làm lại thì mở lại đúng người đó: thẻ và mã PIN cũ dùng tiếp. Người đang là nhân viên mà thêm với vai trò quản lý thì lên quản lý.
      const role = b.role === "ql" ? "ql" : "nv", have = new Map(), out = [], back = [], up = [], sts = [];
      for (const u of await all("SELECT u.id, u.name, u.role, u.active, EXISTS (SELECT 1 FROM pack_card c WHERE c.user = u.id) card FROM pack_user u WHERE u.role <> 'in' ORDER BY u.active, card, u.rowid")) have.set(u.name.toLowerCase(), u);
      for (const n of names) {
        const k = n.toLowerCase(), h = have.get(k); if (h && h.new) continue;
        if (h && h.active) { if (role === "ql" && h.role === "nv") { sts.push(env.DB.prepare("UPDATE pack_user SET role = 'ql' WHERE id = ?").bind(h.id), env.DB.prepare("DELETE FROM pack_sess WHERE user = ?").bind(h.id)); up.push(h.name); h.role = "ql"; } continue; }
        if (h) { sts.push(env.DB.prepare("UPDATE pack_user SET active = 1, role = ?, fails = 0, lock_until = 0 WHERE id = ?").bind(role, h.id)); back.push({ id: h.id, name: h.name, card: h.card }); have.set(k, { new: true }); continue; }
        have.set(k, { new: true }); const pin = newPin(), u = await userRow(env, n, role, pin); sts.push(u.st); out.push({ id: u.id, name: n, pin });
      }
      if (sts.length) await env.DB.batch(sts);
      return json({ added: out, back, up, skipped: names.length - out.length - back.length - up.length });
    }
    if (at === "POST card") return json(await newCards(env, b));
    if (at === "GET cards") return json({ cards: await all("SELECT u.id, u.name, c.raw code FROM pack_card c JOIN pack_user u ON u.id = c.user WHERE u.active = 1 AND u.role <> 'in' AND c.raw IS NOT NULL ORDER BY u.name") });
    if (at === "POST pin") {
      const pin = b.pin == null ? newPin() : String(b.pin), salt = rnd(8); if (!PIN.test(pin)) bad("bad_value", "Mã PIN gồm 4 đến 6 chữ số");
      const r = await env.DB.batch([env.DB.prepare("UPDATE pack_user SET salt = ?, pin = ?, fails = 0, lock_until = 0 WHERE id = ? AND active = 1").bind(salt, await pinHash(pin, salt), String(b.user || "")), env.DB.prepare("DELETE FROM pack_sess WHERE user = ? AND user <> ?").bind(String(b.user || ""), me.id)]);
      if (!r[0].meta.changes) bad("no_user", "Không có người này", 404);
      return json({ pin });
    }
    if (at === "POST xe") return json(await setTruck(env, me, b));
    if (at === "POST chuyen") return json(await moveShipped(env, me, b));
    if (at === "POST bia") return json(await setBia(env, me, b));
    if (at === "POST sua") return json(await fixShipped(env, me, b));
    if (at === "POST off") return json(await removeUsers(env, me, b));
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) {
    if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status);
    throw e;
  }
}

export { json, Bad, bad, text, whoami, UI };   // dùng lại ở lib/hangden.js, lib/kiemton.js
