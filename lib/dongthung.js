// Đóng thùng bằng PDA (trang /dong-thung/ và tab "Đóng thùng" ở /nx/). Gọi qua /api/nx/pack/<việc>.
// Nguyên tắc: mọi thao tác là một dòng trong pack_ev, chỉ thêm, không sửa/xóa. Trang tự cộng dồn từ các dòng này.
// Mỗi thao tác có mã riêng (uid) do máy PDA sinh ra: gửi lại nhiều lần vẫn chỉ tính một lần.
// Điều kiện được kiểm tra ngay trong câu lệnh ghi, nên nhiều người bấm cùng lúc không giẫm lên nhau.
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

async function session(env, user, role) {
  const token = rnd(24), now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM pack_sess WHERE exp < ?").bind(now),
    env.DB.prepare("INSERT INTO pack_sess (token, user, exp) VALUES (?, ?, ?)").bind(await sha(token), user, now + HOURS[role] * 3600e3),
  ]);
  return token;
}
async function whoami(request, env) {
  const t = request.headers.get("x-pack-token") || "";
  const u = t && await env.DB.prepare("SELECT u.id, u.name, u.role FROM pack_sess s JOIN pack_user u ON u.id = s.user WHERE s.token = ? AND s.exp > ? AND u.active = 1").bind(await sha(t), Date.now()).first();
  if (!u) bad("login", "Hết phiên, nhập lại mã PIN", 401);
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
  return { token: await session(env, u.id, u.role), me: { id: u.id, name: u.name, role: u.role } };
}
/* Thẻ QR: mã trên thẻ là 20 chữ số ngẫu nhiên (chỉ dùng số để bộ gõ tiếng Việt trên PDA không làm méo), máy chủ chỉ giữ bản băm nên lộ dữ liệu cũng không dựng lại được thẻ. */
const digits = n => { let s = ""; while (s.length < n) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 250 && s.length < n) s += x % 10; return s; };
const cardHash = c => sha("the:" + c);
async function scanCard(env, b) {
  const c = String(b.code || ""), u = CARD.test(c) && await env.DB.prepare("SELECT u.id, u.name, u.role, c.raw FROM pack_card c JOIN pack_user u ON u.id = c.user WHERE c.code = ? AND u.active = 1 AND u.role = 'nv'").bind(await cardHash(c)).first();
  if (!u) bad("bad_card", "Thẻ này hết dùng, xin quản lý in thẻ mới", 403);
  if (!u.raw) await env.DB.prepare("UPDATE pack_card SET raw = ? WHERE user = ? AND raw IS NULL").bind(c, u.id).run();   // thẻ cũ quét được một lần là từ đó mở lại được
  return { token: await session(env, u.id, u.role), me: { id: u.id, name: u.name, role: u.role } };
}
async function newCards(env, b) {
  const ids = [...new Set((Array.isArray(b.users) ? b.users : []).map(String))].slice(0, 200); if (!ids.length) bad("bad_value", "Chưa chọn ai");
  const us = (await env.DB.prepare("SELECT u.id, u.name, c.user had FROM pack_user u LEFT JOIN pack_card c ON c.user = u.id WHERE u.active = 1 AND u.role = 'nv' AND u.id IN (SELECT value FROM json_each(?)) ORDER BY u.name").bind(JSON.stringify(ids)).all()).results;
  if (!us.length) bad("no_user", "Không có người này", 404);
  const out = us.map(u => ({ id: u.id, name: u.name, code: digits(20) })), sts = [];
  for (const [i, u] of us.entries()) {
    sts.push(env.DB.prepare("INSERT INTO pack_card (user, code, raw) VALUES (?, ?, ?) ON CONFLICT (user) DO UPDATE SET code = excluded.code, raw = excluded.raw").bind(u.id, await cardHash(out[i].code), out[i].code));
    if (u.had) sts.push(env.DB.prepare("DELETE FROM pack_sess WHERE user = ?").bind(u.id));   // thẻ cũ có thể đã mất: máy đang vào bằng thẻ đó cũng thoát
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
/* Sửa phần data của đợt: đọc, sửa, ghi kèm điều kiện "chưa ai sửa trong lúc đó", bị chen ngang thì đọc lại làm lại */
async function patchJob(env, id, fn) {
  for (let i = 0; i < 12; i++) {
    const j = await jobRow(env, id), r = await fn(j); if (!r) return j;
    const w = await env.DB.prepare("UPDATE pack_job SET data = ?, status = ?, rev = rev + 1 WHERE id = ? AND rev = ?").bind(JSON.stringify(j.data), j.status, j.id, j.rev).run();
    if (w.meta.changes) return j;
  }
  bad("busy", "Nhiều người đang sửa cùng lúc, thử lại", 409);
}
const userName = async (env, id) => (await env.DB.prepare("SELECT name FROM pack_user WHERE id = ?").bind(id).first())?.name || "người khác";

/* ---------- Dải số thùng ----------
   data.own = { SKU: [người phụ trách] }: nhân viên quét SKU thì tự nhận, hoặc quản lý giao trước. Mã một người làm thì lấy số trong dải của người đó, mã nhiều người làm chung có dải riêng.
   data.bands = [{ k: người hoặc "s:" + SKU, a, b }]. Nhờ vậy một SKU nhiều thùng, hay các SKU liền nhau của một người, có số thùng liền nhau.
   Ai xong hết mã của mình thì số dư trong dải được trả lại, người khác thiếu số sẽ lấy các số đó trước rồi mới sang số mới. */
const keyOf = (own, sku, user) => (own?.[sku]?.length || 0) > 1 ? "s:" + sku : user;
async function stock(env, job) {   // số còn phải nhặt của từng SKU, các số thùng đã dùng, số cái trung bình một thùng
  const sum = "SELECT x.sku, SUM(e.qty) q FROM pack_ev e JOIN pack_line x ON x.job = e.job AND x.id = e.line WHERE e.job = ?1 AND e.type IN ('put', 'void') GROUP BY x.sku";
  const rs = await env.DB.batch([
    env.DB.prepare(`SELECT l.sku, SUM(l.qty) - COALESCE(p.q, 0) n FROM pack_line l LEFT JOIN (${sum}) p ON p.sku = l.sku WHERE l.job = ?1 GROUP BY l.sku`).bind(job),
    env.DB.prepare("SELECT user <> '' new, COUNT(DISTINCT box) c, SUM(qty) q FROM pack_ev WHERE job = ? AND type IN ('put', 'void') GROUP BY user <> ''").bind(job),
    env.DB.prepare("SELECT no FROM pack_box WHERE job = ? ORDER BY no").bind(job),
    env.DB.prepare("SELECT x.sku, e.type FROM pack_ev e JOIN pack_line x ON x.job = e.job AND x.id = e.line WHERE e.job = ? AND e.type IN ('lack', 'unshort') ORDER BY e.seq").bind(job)]);
  const left = new Map(rs[0].results.map(r => [r.sku, Math.max(0, r.n)])), av = rs[1].results.filter(x => x.c >= 20).sort((a, b) => b.new - a.new)[0], avg = av ? Math.min(500, Math.max(5, av.q / av.c)) : 34;
  const lack = new Map(rs[3].results.map(r => [r.sku, r.type === "lack"])); for (const [sku, y] of lack) if (y) left.set(sku, 0);   // đã báo thiếu là xong, không chờ thêm
  return { left, nos: rs[2].results.map(r => r.no), boxes: n => Math.ceil(n / avg) };
}
/* Việc còn lại của từng dải, theo thứ tự SKU: dải của người trước, rồi tới dải của mã làm chung */
function work(d, st) {
  const one = new Map(), many = new Map();
  for (const sku of Object.keys(d.own || {}).sort()) { const us = d.own[sku], n = st.left.get(sku) || 0; if (!n || !us.length) continue; if (us.length > 1) many.set("s:" + sku, n); else one.set(us[0], (one.get(us[0]) || 0) + n); }
  return new Map([...one, ...many]);
}
/* Cắt phần không cần giữ: dải của người đã xong việc, và dải cũ của người đã được cấp dải mới */
function trim(d, st) {
  const w = work(d, st), last = new Map((d.bands || []).map((b, i) => [b.k, i]));
  d.bands = (d.bands || []).map((b, i) => { if (w.has(b.k) && last.get(b.k) === i) return b; const u = st.nos.filter(n => n >= b.a && n <= b.b); return { ...b, b: u.length ? u[u.length - 1] : b.a - 1 }; }).filter(b => b.b >= b.a);
}
/* Cấp dải mới, dài tối đa want thùng: nối ngay sau số at nếu chỗ đó là số người khác trả lại; không thì khoảng trống đầu tiên đủ min thùng; hết chỗ trống mới đánh tiếp ở cuối */
function give(d, st, k, want, min, at) {
  if (at) { const hit = [...st.nos, ...d.bands.filter(b => b.b >= at).map(b => Math.max(at, b.a))].filter(n => n >= at), end = hit.length ? Math.min(...hit) : 0; if (end - at >= Math.max(1, min)) { d.bands.push({ k, a: at, b: Math.min(end - 1, at + want - 1) }); return; } }
  const busy = [...st.nos.map(n => [n, n]), ...d.bands.map(b => [b.a, b.b])].sort((x, y) => x[0] - y[0]); let a = d.start || 1, b = 0;
  for (const [x, y] of busy) { if (x - a >= Math.max(1, min)) { b = Math.min(x - 1, a + want - 1); break; } a = Math.max(a, y + 1); }
  d.bands.push({ k, a, b: b || a + Math.max(1, want) - 1 });
}
/* Chia lại sau khi phân công: dải đã có thùng thì giữ, còn lại xếp theo thứ tự SKU */
function plan(d, st) {
  const last = b => st.nos.filter(n => n >= b.a && n <= b.b).pop();   // số lớn nhất đã dùng trong dải
  d.bands = (d.bands || []).filter(last).map(b => b.a < (d.start || 1) ? { ...b, b: last(b) } : b); trim(d, st);   // đổi số bắt đầu thì phần chưa dùng ở dải cũ bỏ luôn
  const have = new Set(d.bands.filter(b => last(b) < b.b).map(b => b.k)); for (const [k, n] of work(d, st)) if (!have.has(k)) { const x = st.boxes(n); give(d, st, k, x, Math.min(x, 20)); }   // khoảng trống từ 20 số trở lên thì dùng luôn, hết mới sang dải khác
}

/* ---------- Thao tác của nhân viên và quản lý ---------- */
const UI = 6;   // số bản của trang PDA; tăng cùng lúc với UI trong public/dong-thung/pda.js khi luồng đổi, PDA đang mở trang cũ sẽ tự tải lại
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
  // hàng chờ in của trạm in: đóng xong thì vào hàng, mở lại thùng thì ra khỏi hàng
  const queue = () => db.prepare(`INSERT INTO pack_prt (job, box, at) SELECT ?, ?, ? WHERE ${moved} ON CONFLICT DO NOTHING`).bind(job, box, now, job, box, uid);
  const needQl = () => { if (!ql) bad("forbidden", "Chỉ quản lý làm được việc này", 403); };

  if (type === "open") {   // máy chủ cấp số trong dải của người đó (hoặc của mã làm chung), chọn và ghi trong cùng một lượt nên không trùng số
    const sku = b.sku == null ? bad("old_page", "Trang đã có bản mới. Tải lại trang rồi quét SKU để làm tiếp", 409) : text(b.sku, 80, "SKU");
    for (let i = 0; i < 10 && !await had(); i++) {
      const o = await db.prepare("SELECT no FROM pack_box WHERE job = ? AND user = ? AND status = 'open'").bind(job, me.id).first(); if (o) bad("has_open", `Thùng ${o.no} chưa đóng xong`, 409);
      const { data } = await jobRow(env, job), k = keyOf(data.own, sku, me.id), st = await stock(env, job), bd = (data.bands || []).filter(x => x.k === k).pop();
      const used = bd ? st.nos.filter(n => n >= bd.a && n <= bd.b) : [], no = bd ? (used.length ? used[used.length - 1] + 1 : bd.a) : 0, min = Math.max(1, st.boxes(st.left.get(sku) || 0));
      const begun = !sku || await db.prepare("SELECT 1 FROM pack_ev e JOIN pack_line l ON l.job = e.job AND l.id = e.line WHERE e.job = ? AND e.type = 'put' AND e.user <> '' AND l.sku = ? LIMIT 1").bind(job, sku).first();
      if (!bd || no > bd.b || (!begun && used.length && min > bd.b - no + 1)) {   // hết dải, hoặc mã sắp làm không đủ số liền nhau: cấp dải khác
        const was = JSON.stringify(data.bands || []);
        await patchJob(env, job, x => { const d = x.data; if (JSON.stringify(d.bands || []) !== was) return false; const w = Math.max(min, st.boxes(work(d, st).get(k) || 0), k === me.id ? 20 : 0);   // mỗi người giữ sẵn chừng 20 số để mã nhận sau vẫn liền số
          d.bands = (d.bands || []).filter(b => b.k !== k || st.nos.some(n => n >= b.a && n <= b.b)).map(b => b.k !== k ? b : { ...b, b: st.nos.filter(n => n >= b.a && n <= b.b).pop() }); trim(d, st); give(d, st, k, w, min, bd && no); return true; });
        continue;
      }
      await db.batch([
        db.prepare("INSERT INTO pack_box (job, no, user, status, luid) SELECT ?, ?, ?, 'open', ? WHERE NOT EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND user = ? AND status = 'open') ON CONFLICT DO NOTHING").bind(job, no, me.id, uid, job, me.id),
        ev({ box: no, ref: k === me.id ? null : sku }, "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND luid = ?)", job, no, uid),
      ]);
    }
    if (!await had()) bad("busy", "Nhiều người đang mở thùng cùng lúc, bấm lại", 409);
  } else if (type === "cancel") {   // thùng mở ra chưa bỏ gì: trả lại số để thùng sau dùng
    await db.batch([
      ev({ box }, mine + " AND (SELECT COALESCE(SUM(qty), 0) FROM pack_ev WHERE job = ? AND box = ? AND type IN ('put', 'void')) = 0", job, box, me.id, job, box),
      db.prepare("DELETE FROM pack_box WHERE job = ? AND no = ? AND user = ? AND status = 'open' AND EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)").bind(job, box, me.id, uid),
    ]);
    if (!await had()) bad("cant_cancel", `Thùng ${box ?? ""} đã có hàng hoặc đã đóng`, 409);
  } else if (type === "put") {
    const qty = int(b.qty, 1, 100000, "Số lượng");
    const l = await db.prepare("SELECT sku FROM pack_line WHERE job = ? AND id = ?").bind(job, line).first(); if (!l) bad("no_line", "Không có dòng hàng này", 404);
    // thùng chỉ đựng đúng số hệ thống: hai người cùng làm một mã cũng không vượt được
    await ev({ box, line, qty, note }, mine + " AND ? + (SELECT COALESCE(SUM(e.qty), 0) FROM pack_ev e JOIN pack_line x ON x.job = e.job AND x.id = e.line WHERE e.job = ? AND e.type IN ('put', 'void') AND x.sku = ?) <= (SELECT SUM(qty) FROM pack_line WHERE job = ? AND sku = ?)", job, box, me.id, qty, job, l.sku, job, l.sku).run();
    if (!await had()) { const x = await getBox(); if (x && x.user === me.id && x.status === "open") bad("over", `${l.sku}: ${qty} cái là nhiều hơn số còn lại, đếm lại`, 409); bad("box_closed", `Thùng ${box} không còn mở cho bạn`, 409); }
  } else if (type === "void") {
    const p = await db.prepare("SELECT * FROM pack_ev WHERE uid = ? AND job = ? AND type = 'put'").bind(String(b.ref || ""), job).first();
    if (!p) bad("no_item", "Không thấy dòng cần bỏ ra", 404);
    // mỗi dòng chỉ bỏ ra được một lần: chỉ mục pack_ev_void. Lấy ra một phần (keep = số để lại) thì ghi luôn dòng còn lại trong cùng giao dịch, để người làm chung không chen vào giữa
    const keep = b.keep == null ? 0 : int(b.keep, 0, p.qty - 1, "Số để lại");
    await db.batch([ev({ box: p.box, line: p.line, qty: -p.qty, ref: p.uid, note: keep ? String(keep) : null }, mine, job, p.box, me.id),
      ...(keep ? [db.prepare("INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box, line, qty) SELECT ? || '.1', ?, ?, ?, 'put', ?, ?, ? WHERE EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)").bind(uid, job, now, me.id, p.box, p.line, keep, uid)] : [])]);
    if (!await had()) bad("box_closed", "Dòng này đã bỏ ra, hoặc thùng không còn mở", 409);
  } else if (type === "close") {
    const n = int(b.n, 1, 1e7, "Tổng số trong thùng"), d = b.d == null ? null : dims(b.d);   // trang cũ chưa hỏi kích thước: vẫn cho đóng, quản lý bổ sung sau
    await db.batch([
      db.prepare("UPDATE pack_box SET status = 'done', luid = ? WHERE job = ? AND no = ? AND status = 'open' AND (user = ? OR ?) AND (SELECT COALESCE(SUM(qty), 0) FROM pack_ev WHERE job = ? AND box = ? AND type IN ('put', 'void')) = ?").bind(uid, job, box, me.id, ql ? 1 : 0, job, box, n),
      ev({ box, qty: n, note: d }, moved, job, box, uid), queue(),
    ]);
    if (!await had()) { const x = await getBox(); bad("cant_close", x?.status === "open" ? `Số trong thùng ${box} trên máy khác với máy chủ, tải lại rồi thử lại` : `Thùng ${box} đã đóng xong`, 409); }
  } else if (type === "dim") {   // thùng đã đóng chưa có kích thước (kể cả thùng cũ): ai cũng nhập được. Có rồi thì chỉ người đóng hoặc quản lý sửa
    const has = "SELECT note FROM pack_ev WHERE job = ? AND box = ? AND type IN ('close', 'dim') AND note IS NOT NULL ORDER BY seq DESC LIMIT 1", ok = "EXISTS (SELECT 1 FROM pack_ev WHERE uid = ?)";
    await db.batch([
      ev({ box, note: dims(b.d) }, `EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done' AND (? OR user = ?)) OR EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done') AND NOT EXISTS (${has})`, job, box, ql ? 1 : 0, me.id, job, box, job, box),
      ...(b.print ? [db.prepare(`INSERT OR IGNORE INTO pack_ev (uid, job, at, user, type, box) SELECT ? || '.1', ?, ?, ?, 'reprint', ? WHERE ${ok}`).bind(uid, job, now, me.id, box, uid),
        db.prepare(`INSERT INTO pack_prt (job, box, at) SELECT ?, ?, ? WHERE ${ok} ON CONFLICT DO NOTHING`).bind(job, box, now, uid)] : []),
    ]);
    if (!await had()) {
      const x = await getBox(), z = x && await db.prepare(has).bind(job, box).first(); if (!x) bad("no_box", "Không có thùng này", 404);
      if (x.status !== "done") bad("no_box", `Thùng ${box} chưa đóng xong`, 409);
      bad("forbidden", `Thùng ${box} đã có kích thước${z ? " " + JSON.parse(z.note).d.join("×") : ""}. Chỉ người đóng hoặc quản lý sửa được`, 403);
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
      if (!x) bad("no_box", "Không có thùng này", 404);
      if (x.status === "open") bad("open", `Thùng ${box} đang mở rồi`, 409);
      if (!x.user) bad("old_box", "Thùng lấy từ file cũ, không có người đóng nên không mở lại được", 409);
      if (!ql && x.user !== me.id) bad("forbidden", `Thùng ${box} của ${await userName(env, x.user)}. Chỉ người đóng hoặc quản lý mở lại được`, 403);
      bad("has_open", `${x.user === me.id ? "Bạn" : await userName(env, x.user)} đang mở thùng khác, ${x.user === me.id ? "đóng xong thùng đó đã" : "chờ đóng xong đã"}`, 409);
    }
  } else if (type === "reprint") {   // tem không ra hoặc hỏng: đưa lại vào hàng chờ in. Nhân viên chỉ in lại được thùng của mình
    await db.batch([
      ev({ box }, "EXISTS (SELECT 1 FROM pack_box WHERE job = ? AND no = ? AND status = 'done' AND (user = ? OR ?))", job, box, me.id, ql || me.role === "in" ? 1 : 0),
      db.prepare("INSERT INTO pack_prt (job, box, at) SELECT job, box, at FROM pack_ev WHERE uid = ? ON CONFLICT DO NOTHING").bind(uid),
    ]);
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
  const data = { cust: code(b.cust, "Mã khách"), custN: String(b.custN || "").trim().slice(0, 60), ord: code(b.ord, "Mã phiếu"), start: int(b.start, 1, 99999, "Số thùng bắt đầu"), own: {}, bands: [], codes: b.codes && typeof b.codes === "object" ? b.codes : {} };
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
  const st = own || start != null ? await stock(env, b.id) : null, us = own && new Set((await env.DB.prepare("SELECT id FROM pack_user WHERE active = 1 AND role = 'nv'").all()).results.map(u => u.id));
  await patchJob(env, b.id, j => {   // chỉ nhận phần thay đổi, nên hai quản lý phân công cùng lúc không đè nhau
    const d = j.data; if (codes) d.codes = codes; if (b.status != null) j.status = b.status; if (start != null) d.start = start;
    if (own) { d.own = d.own || {}; for (const [sku, l] of own) { if (!st.left.has(sku)) continue; const x = [...new Set((Array.isArray(l) ? l : []).map(String))].filter(u => us.has(u)); if (x.length) d.own[sku] = x; else delete d.own[sku]; } }
    if (st) plan(d, st); return true;
  });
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
  return { ok: true };
}

/* Nhân viên quét SKU để nhận mã (off: trả lại). Ai quét trước thì được; làm xong hoặc trả lại mã đang giữ rồi mới nhận mã khác */
async function claim(env, me, b) {
  if (me.role !== "nv") bad("forbidden", "Chỉ nhân viên nhận mã được", 403);
  const job = String(b.job || ""), sku = text(b.sku, 80, "SKU"), st = await stock(env, job); let who = null, wrote = false;
  const j = await patchJob(env, job, j => {
    const own = j.data.own = j.data.own || {}, l = own[sku] || [], mine = l.includes(me.id); who = null; wrote = false;
    if (j.status !== "mo") bad("job_closed", "Đợt xuất đã kết thúc", 409);
    if (b.off) { if (!mine) return false; if (l.length > 1) own[sku] = l.filter(u => u !== me.id); else delete own[sku]; return wrote = true; }
    if (mine) return false;
    if (l.length) { who = l; return false; }
    if (!st.left.has(sku)) bad("no_sku", "Mã này không có trong đợt", 404);
    if (!st.left.get(sku)) bad("sku_done", "Mã này đã nhặt xong", 409);
    const h = Object.keys(own).find(x => own[x].includes(me.id) && st.left.get(x)); if (h) bad("has_sku", `Bạn đang giữ mã ${h} chưa xong`, 409);
    own[sku] = [me.id]; return wrote = true;
  });
  if (who) bad("taken", `${(await Promise.all(who.map(u => userName(env, u)))).join(", ")} đang làm mã này`, 409);
  return { ok: true, own: j.data.own, rev: j.rev + (wrote ? 1 : 0) };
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

export async function handlePack(request, env, act) {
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
    if (at === "GET me") return json({ me });
    if (at === "POST logout") { await env.DB.prepare("DELETE FROM pack_sess WHERE token = ?").bind(await sha(request.headers.get("x-pack-token"))).run(); return json({ ok: true }); }
    if (at === "POST pull") { if (me.role === "nv") bad("forbidden", "Chỉ trạm in làm được việc này", 403); return json(await pull(env, me, b)); }
    if (me.role === "in" && !(at === "POST op" && b.type === "reprint")) bad("forbidden", "Trạm in không làm được việc này", 403);
    if (at === "GET jobs") return json({ jobs: await all(`SELECT id, name, status, rev, created_at FROM pack_job ${me.role === "ql" ? "" : "WHERE status = 'mo'"} ORDER BY created_at DESC LIMIT 50`) });
    if (at === "GET job") {
      const j = await jobRow(env, q("id")), lines = (await env.DB.prepare("SELECT id, loc, sku, qty, zone FROM pack_line WHERE job = ? ORDER BY id").bind(j.id).all()).results;
      return json({ job: { id: j.id, name: j.name, status: j.status, rev: j.rev, created_at: j.created_at, ...j.data }, lines, users: await all("SELECT id, name, role, active, EXISTS (SELECT 1 FROM pack_card c WHERE c.user = pack_user.id) card, EXISTS (SELECT 1 FROM pack_card c WHERE c.user = pack_user.id AND c.raw IS NOT NULL) see FROM pack_user WHERE role <> 'in' ORDER BY name") });
    }
    if (at === "GET ev") {
      const j = await env.DB.prepare("SELECT rev, status FROM pack_job WHERE id = ?").bind(q("job")).first(); if (!j) bad("no_job", "Không có đợt xuất này", 404);
      return json({ rev: j.rev, status: j.status, ui: UI, ev: await events(env, q("job"), Number(q("after")) || 0) });
    }
    if (at === "POST op") return json(await op(env, me, b));
    if (at === "POST line") return json(await addLine(env, me, b));
    if (at === "POST claim") return json(await claim(env, me, b));

    ql();
    if (at === "POST job") return json(await createJob(env, me, b));
    if (at === "POST tram") {   // quản lý mở trạm in: cấp phiên riêng, máy ở kho không giữ quyền quản lý
      await env.DB.prepare("INSERT INTO pack_user (id, name, role, salt, pin, active, fails, lock_until) VALUES ('tram', 'Trạm in', 'in', '', '', 1, 0, 0) ON CONFLICT (id) DO UPDATE SET active = 1").run();
      return json({ token: await session(env, "tram", "in") });
    }
    if (at === "POST jobset") return json(await setJob(env, b));
    if (at === "POST users") {
      const names = [...new Set((Array.isArray(b.names) ? b.names : []).map(n => text(n, 60, "Tên").normalize("NFC").replace(/\s+/g, " ")))].slice(0, 200); if (!names.length) bad("bad_value", "Chưa có tên nào");
      const have = new Set((await all("SELECT name FROM pack_user WHERE active = 1")).map(u => u.name.toLowerCase())), out = [], sts = [];
      for (const n of names) { if (have.has(n.toLowerCase())) continue; have.add(n.toLowerCase()); const pin = newPin(), u = await userRow(env, n, b.role === "ql" ? "ql" : "nv", pin); sts.push(u.st); out.push({ id: u.id, name: n, pin }); }
      if (sts.length) await env.DB.batch(sts);
      return json({ added: out, skipped: names.length - out.length });
    }
    if (at === "POST card") return json(await newCards(env, b));
    if (at === "GET cards") return json({ cards: await all("SELECT u.id, u.name, c.raw code FROM pack_card c JOIN pack_user u ON u.id = c.user WHERE u.active = 1 AND u.role = 'nv' AND c.raw IS NOT NULL ORDER BY u.name") });
    if (at === "POST pin") {
      const pin = b.pin == null ? newPin() : String(b.pin), salt = rnd(8); if (!PIN.test(pin)) bad("bad_value", "Mã PIN gồm 4 đến 6 chữ số");
      const r = await env.DB.batch([env.DB.prepare("UPDATE pack_user SET salt = ?, pin = ?, fails = 0, lock_until = 0 WHERE id = ? AND active = 1").bind(salt, await pinHash(pin, salt), String(b.user || "")), env.DB.prepare("DELETE FROM pack_sess WHERE user = ? AND user <> ?").bind(String(b.user || ""), me.id)]);
      if (!r[0].meta.changes) bad("no_user", "Không có người này", 404);
      return json({ pin });
    }
    if (at === "POST off") return json(await removeUsers(env, me, b));
    bad("not_found", "Không có đường dẫn này", 404);
  } catch (e) {
    if (e instanceof Bad) return json({ error: { code: e.code, message: e.message } }, e.status);
    throw e;
  }
}
