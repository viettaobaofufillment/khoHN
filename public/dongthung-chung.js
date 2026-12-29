/* Phần dùng chung của trang PDA (/dong-thung/) và tab Đóng thùng (/nx/): cộng dồn nhật ký và nhận mã quét.
   Viết theo JavaScript cũ (không dùng ?. và ??) vì trình duyệt trên PDA có thể đã lâu không cập nhật. */
(function (root) {
"use strict";
var clean = function (s) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u200b\ufeff]/g, "").trim().toUpperCase(); };
var flat = function (s) { return clean(s).replace(/[^A-Z0-9]/g, ""); };
var shelves = function (loc) { return String(loc).split(",").map(function (x) { return x.trim(); }).filter(Boolean); };

var MISS = "gõ nhầm", BACK = "lấy lại";   // ghi chú của op settle cho hàng thừa
/* Cộng dồn nhật ký → trạng thái từng dòng kệ, từng thùng và từng SKU.
   Hàng cũ (dòng "put" không có tên người) coi như đã xong từ trước: need = số còn lẻ phải nhặt, got = số đã nhặt trong đợt này. */
function fold(lines, evs) {
  var S = { lines: new Map(), boxes: new Map(), issues: new Map(), extras: new Map(), skus: new Map(), merged: new Map(), log: [], fixes: [], crew: new Map() }, nth = 0;
  lines.forEach(function (l) { S.lines.set(l.id, { id: l.id, loc: l.loc, sku: l.sku, qty: l.qty, zone: l.zone, old: 0, got: 0, extra: 0, short: null, by: new Set() });
    if (!S.skus.has(l.sku)) S.skus.set(l.sku, { sku: l.sku, ids: [], need: 0, got: 0, extra: 0, old: 0, oldBoxes: [], lack: null, by: new Set() }); S.skus.get(l.sku).ids.push(l.id); });
  var skuOf = function (l) { return S.skus.get(l.sku); }, dim = function (e) { try { return JSON.parse(e.note).d || null; } catch (_) { return null; } };
  evs.forEach(function (e) {
    var b = e.box == null ? null : S.boxes.get(e.box), l = e.line == null ? null : S.lines.get(e.line);
    if (e.type === "open") { var gone = S.merged.get(e.box); S.merged.delete(e.box); S.boxes.set(e.box, { was: gone || null, no: e.box, user: e.user, status: "open", only: e.ref || null, free: e.note === "cu", dim: null, opened: e.at, closed: null, closedBy: null, total: 0, items: new Map(), printed: false, reopened: 0 }); }   // số của thùng đã gộp được dùng lại cho thùng mới
    else if (e.type === "cancel") { if (b && b.was) S.merged.set(e.box, b.was); S.boxes.delete(e.box); }
    else if (e.type === "put") { if (!b) return; b.items.set(e.uid, { uid: e.uid, line: e.line, qty: e.qty, at: e.at, user: e.user, nk: e.note === "nk" }); b.total += e.qty; if (!l) return;
      if (e.user) { l.got += e.qty; l.by.add(e.user); skuOf(l).by.add(e.user); } else l.old += e.qty; }   // người để trống = hàng từ file cũ, dù đã gộp sang thùng mới
    else if (e.type === "void") { if (!b || !b.items.has(e.ref)) return; var was = b.items.get(e.ref); b.items.delete(e.ref); b.total += e.qty; if (l) { if (was.user) l.got += e.qty; else l.old += e.qty; } if (b.reopened && e.note !== "gop" && e.note !== "sua") S.log.push(e); }
    else if (e.type === "merge") { S.merged.forEach(function (x) { if (x.to === e.box) x.to = +e.ref; }); S.merged.set(e.box, { to: +e.ref }); S.boxes.delete(e.box); S.log.push(e); }
    else if (e.type === "close") { if (b) { if (!b.c0) { b.c0 = e.seq; b.at0 = e.at; } b.status = "done"; b.closed = e.at; b.closedBy = e.user; b.dim = dim(e) || b.dim; } }
    else if (e.type === "dim") { if (b) b.dim = dim(e); }
    else if (e.type === "load") { if (b) b.load = { k: +e.ref, user: e.user, at: e.at, hand: !!e.note, i: ++nth }; if (e.note !== "web") S.crew.set(e.user + "|" + e.ref, true); }   // kiện đã lên xe: quét bằng PDA, tích tay trên PDA ("tay") hoặc trên web ("web")
    else if (e.type === "unload") { if (b) b.load = null; }
    else if (e.type === "xong") S.crew.set(e.user + "|" + e.ref, false);   // người này đã bấm “Xong xe”
    else if (e.type === "reopen") { if (b) { b.load = null; b.status = "open"; b.closed = null; b.printed = false; b.reopened++; } S.log.push(e); }
    else if (e.type === "fix") { var f = {}; try { f = JSON.parse(e.note); } catch (_) {} f.to = +e.ref; f.no = e.box; f.at = e.at; f.user = e.user; S.fixes.push(f); S.log.push(e); if (b) b.fixed = true; }   // quản lý sửa hoặc chuyển xe sau khi xe đã đi
    else if (e.type === "print") { if (b) { b.printed = true; b.asked = false; b.printedAt = e.at; } }
    else if (e.type === "reprint") { if (b) { b.printed = false; b.asked = true; } }
    else if (e.type === "short") { if (l) l.short = { user: e.user, at: e.at }; }
    else if (e.type === "lack") { if (l) skuOf(l).lack = { user: e.user, at: e.at, qty: e.qty }; }
    else if (e.type === "unshort") { if (l) { skuOf(l).lack = null; skuOf(l).ids.forEach(function (i) { S.lines.get(i).short = null; }); } }   // đếm lại cả mã
    else if (e.type === "extra") { if (l) { l.extra += e.qty; skuOf(l).by.add(e.user); S.extras.set(e.uid, { uid: e.uid, line: e.line, miss: false, user: e.user, at: e.at, loc: l.loc, sku: l.sku, qty: e.qty, settled: null }); } }
    else if (e.type === "issue") { var n = {}; try { n = JSON.parse(e.note); } catch (_) {} S.issues.set(e.uid, { uid: e.uid, user: e.user, at: e.at, loc: n.loc, code: n.code, settled: null }); }
    else if (e.type === "settle") { var i = S.issues.get(e.ref) || S.extras.get(e.ref), x = S.extras.get(e.ref), on = e.note === MISS, off = e.note === BACK; if (!i) return;
      if (x && (on ? !x.miss : off && x.miss)) { x.miss = on; x.settled = on ? MISS : null; l = S.lines.get(x.line); if (l) l.extra += on ? -x.qty : x.qty; S.log.push(e); }   // số thừa gõ nhầm: không tính nữa, lấy lại được
      else if (!on && !off && !(x && x.miss)) i.settled = e.note || "xong"; }
  });
  S.boxes.forEach(function (b) { b.old = 0; b.items.forEach(function (it) { var l = S.lines.get(it.line), k; if (it.user) return; b.old += it.qty; if (l) { k = skuOf(l); if (k.oldBoxes.indexOf(b.no) < 0) k.oldBoxes.push(b.no); } }); });
  S.lines.forEach(function (l) { l.need = Math.max(0, l.qty - l.old); var k = skuOf(l); k.need += l.need; k.got += l.got; k.extra += l.extra; k.old += l.old; });
  S.skus.forEach(function (k) { k.left = Math.max(0, k.need - k.got); k.todo = k.ids.filter(function (i) { return !isDone(S.lines.get(i)); });
    k.done = !k.need || !k.todo.length && (!k.left || !!k.lack); k.oldBoxes.sort(function (a, b) { return a - b; }); });
  return S;
}
/* Lần gõ ra số thừa này cũng bỏ hàng vào thùng nào: cùng người, cùng mã, cách nhau dưới 15 giây (PDA gửi hai việc liền nhau). [[số thùng, số cái]] */
var withExtra = function (S, x) { var o = []; S.boxes.forEach(function (b) { var n = 0; b.items.forEach(function (it) { var l = S.lines.get(it.line); if (l && l.sku === x.sku && it.user === x.user && Math.abs(Date.parse(it.at) - Date.parse(x.at)) < 15e3) n += it.qty; }); if (n) o.push([b.no, n]); }); return o; };
/* Thùng đánh dấu từ trước mà file cũ thiếu thông tin: số khuyết giữa các thùng cũ, dưới số thùng bắt đầu */
var blanks = function (job, S) { var hi = 0, o = []; S.boxes.forEach(function (b) { if (!b.user && b.no > hi) hi = b.no; }); for (var i = 1; i < Math.min(hi, job.start || 1); i++) if (!S.boxes.has(i) && !S.merged.has(i)) o.push(i); return o; };
/* Ngày của thùng là ngày đóng lần đầu (giờ Việt Nam), hôm sau mở ra sửa vẫn thuộc ngày cũ */
var dayOf = function (at) { return new Date(Date.parse(at) + 252e5).toISOString().slice(0, 10); };
/* Thùng nằm trên xe nào trong file ngày của nó: 0 = chưa xếp. job.xe[ngày] = { b: { số thùng: [xe, seq lần đóng đầu] }, out: { xe: giờ xuất } }. Khớp cả seq vì số của thùng đã gộp được dùng lại cho thùng mới.
   Đó là xe đã xếp trước (planOf). Kiện đã quét lên xe thì xe quét được mới là xe thật. */
var truckOf = function (job, b) { return b.load ? b.load.k : planOf(job, b); };
var outAt = function (job, k) { var r = null; Object.keys(job.xe || {}).forEach(function (d) { r = r || job.xe[d].out[k]; }); return r; };   // số xe dùng chung cho cả đợt
/* Mọi xe của đợt, từ 1 tới số lớn nhất: all = kiện của xe, on = đã lên xe, left = xếp cho xe này mà chưa quét, crew = người đang quét chưa bấm “Xong xe” */
function trucks(job, S) {
  var o = [], at = function (k) { while (o.length < k) o.push({ k: o.length + 1, out: outAt(job, o.length + 1), all: [], on: [], left: [], crew: [] }); return o[k - 1]; };
  Object.keys(job.xe || {}).forEach(function (d) { Object.keys(job.xe[d].out).forEach(function (k) { at(+k); }); });
  S.boxes.forEach(function (b) { var k = b.at0 ? truckOf(job, b) : 0, t; if (!k) return; t = at(k); t.all.push(b); (b.load ? t.on : t.left).push(b); });
  o.forEach(function (t) { [t.all, t.on, t.left].forEach(function (l) { l.sort(function (a, b) { return a.no - b.no; }); }); });
  S.crew.forEach(function (on, x) { var i = x.lastIndexOf("|"), t = o[+x.slice(i + 1) - 1]; if (on && t) t.crew.push(x.slice(0, i)); });
  return o;
}
var planOf = function (job, b) { var d = b.at0 && job.xe && job.xe[dayOf(b.at0)], x = d && d.b[b.no]; return x && x[1] === b.c0 ? x[0] : 0; };
/* Thùng đã gộp: hàng giờ nằm ở thùng nào (có thể đã gộp tiếp) */
var movedTo = function (S, no) { var m = S.merged.get(no); return m ? m.to : no; };
/* Một kệ xong khi đã đếm đủ số hệ thống ghi ở kệ đó, hoặc người nhặt báo kệ hết hàng */
var isDone = function (l) { return !!l.short || l.got + l.extra >= l.need; };
var left = function (l) { return isDone(l) ? 0 : l.need - l.got - l.extra; };
var cbm = function (d) { return d ? d[0] * d[1] * d[2] / 1e6 : 0; };   // cm → m³
var m3 = function (v) { return v.toFixed(3).replace(".", ","); };
var dimText = function (d) { return d ? d.join("×") : ""; };
var ranges = function (ns) { var o = []; for (var i = 0; i < ns.length; i++) { var j = i; while (ns[j + 1] === ns[j] + 1) j++; o.push(j > i ? ns[i] + "–" + ns[j] : "" + ns[i]); i = j; } return o.join(", "); };
/* Ai phụ trách mã này. Mã từ 2 người trở lên là mã làm chung, dùng thùng riêng */
var owners = function (job, sku) { return job.own && job.own[sku] || []; };
/* Gộp các dòng cùng SKU trong một thùng: [{sku, qty, locs}] theo thứ tự bỏ vào */
function boxItems(S, b) {
  var m = new Map();
  b.items.forEach(function (it) { var l = S.lines.get(it.line); if (!l) return; var x = m.get(l.sku); if (!x) m.set(l.sku, x = { sku: l.sku, qty: 0, locs: [] }); x.qty += it.qty; var at = it.nk ? "không rõ kệ" : l.loc; if (x.locs.indexOf(at) < 0) x.locs.push(at); });
  return Array.from(m.values());
}
/* Mã trên thẻ nhân viên: địa chỉ trang kèm #THE-<mã>, camera quét thì mở trang, máy quét trong trang thì đăng nhập */
var cardOf = function (raw) { var m = /THE-(\d{20})\s*$/i.exec(String(raw == null ? "" : raw)); return m ? m[1] : null; };
var boxCode = function (job, no) { return job.ord + "-" + no; };   // mã khách chỉ in bằng chữ trên tem

/* Bộ nhận mã: trả {kind:"box"|"loc"|"sku"|"otherbox"|"unknown", ...} */
function scanner(job, lines) {
  var locs = new Map(), skus = new Map(), codes = new Map(), forms = {}, form = function (s) { return s.replace(/\d/g, "9").replace(/[A-Z]/g, "A"); };
  lines.forEach(function (l) {
    shelves(l.loc).forEach(function (s) { var k = flat(s); if (/[^A-Z0-9]/.test(clean(s))) forms[form(clean(s))] = 1; if (!locs.has(k)) locs.set(k, { loc: s, ids: [] }); locs.get(k).ids.push(l.id); });
    skus.set(clean(l.sku), l.sku);
  });
  Object.keys(job.codes || {}).forEach(function (k) { codes.set(clean(k), clean(job.codes[k])); });
  var old = clean(job.cust + "-" + job.ord + "-"), pre = clean(job.ord + "-");   // tem in trước 25/12/2026 còn mã khách ở đầu
  var boxNo = function (c, p) { var m = c.slice(p.length); return c.indexOf(p) === 0 && /^\d{1,5}$/.test(m) && +m > 0 ? +m : 0; };
  return function (raw) {
    var c = clean(raw), n;
    if (!c) return { kind: "empty" };
    if ((n = boxNo(c, old))) return { kind: "box", no: n, code: c };
    if (skus.has(c)) return { kind: "sku", sku: skus.get(c), code: c };
    if (codes.has(c)) return { kind: "sku", sku: skus.get(codes.get(c)) || codes.get(c), code: c };
    if (locs.has(flat(c))) return { kind: "loc", loc: locs.get(flat(c)).loc, ids: locs.get(flat(c)).ids, code: c };
    if ((n = boxNo(c, pre))) return { kind: "box", no: n, code: c };   // sau SKU và kệ: mã phiếu ngắn có thể giống tên kệ
    if (forms[form(c)] === 1) return { kind: "loc", loc: c, ids: [], code: c };   // viết giống mã kệ nhưng đợt này không có: kệ ngoài hệ thống
    // mã QR dài có chứa SKU: chỉ nhận khi có đúng một SKU đứng riêng trong đó
    var hit = []; c.split(/[^A-Z0-9]+/).forEach(function (t) { if (skus.has(t) && hit.indexOf(t) < 0) hit.push(t); });
    if (hit.length === 1) return { kind: "sku", sku: skus.get(hit[0]), code: c };
    if (/^[A-Z]{1,3}\d{9,}-\d{1,5}$/.test(c) || /^[^-\s]+-[^-\s]+-\d{1,5}$/.test(c) && /[A-Z]/.test(c)) return { kind: "otherbox", code: c };
    return { kind: "unknown", code: c };
  };
}
root.DT = { MISS: MISS, BACK: BACK, withExtra: withExtra, clean: clean, flat: flat, shelves: shelves, fold: fold, blanks: blanks, dayOf: dayOf, truckOf: truckOf, planOf: planOf, outAt: outAt, trucks: trucks, movedTo: movedTo, isDone: isDone, left: left, cbm: cbm, m3: m3, dimText: dimText, ranges: ranges, owners: owners, boxItems: boxItems, boxCode: boxCode, cardOf: cardOf, scanner: scanner };
})(typeof window === "undefined" ? globalThis : window);
