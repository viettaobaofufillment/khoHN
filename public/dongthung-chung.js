/* Phần dùng chung của trang PDA (/dong-thung/) và tab Đóng thùng (/nx/): cộng dồn nhật ký và nhận mã quét.
   Viết theo JavaScript cũ (không dùng ?. và ??) vì trình duyệt trên PDA có thể đã lâu không cập nhật. */
(function (root) {
"use strict";
var clean = function (s) { return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u200b\ufeff]/g, "").trim().toUpperCase(); };
var flat = function (s) { return clean(s).replace(/[^A-Z0-9]/g, ""); };
var shelves = function (loc) { return String(loc).split(",").map(function (x) { return x.trim(); }).filter(Boolean); };

/* Cộng dồn nhật ký → trạng thái từng dòng kệ và từng thùng */
function fold(lines, evs) {
  var S = { lines: new Map(), boxes: new Map(), issues: new Map(), log: [] };
  lines.forEach(function (l) { S.lines.set(l.id, { id: l.id, loc: l.loc, sku: l.sku, qty: l.qty, zone: l.zone, got: 0, short: null, by: new Set() }); });
  var puts = new Map();
  evs.forEach(function (e) {
    var b = e.box == null ? null : S.boxes.get(e.box), l = e.line == null ? null : S.lines.get(e.line);
    if (e.type === "open") S.boxes.set(e.box, { no: e.box, user: e.user, status: "open", opened: e.at, closed: null, closedBy: null, total: 0, items: new Map(), printed: false, reopened: 0 });
    else if (e.type === "put") { if (!b) return; b.items.set(e.uid, { uid: e.uid, line: e.line, qty: e.qty, at: e.at }); b.total += e.qty; puts.set(e.uid, e); if (l) { l.got += e.qty; l.by.add(e.user); } }
    else if (e.type === "void") { if (!b || !b.items.has(e.ref)) return; b.items.delete(e.ref); b.total += e.qty; if (l) l.got += e.qty; if (b.reopened) S.log.push(e); }
    else if (e.type === "close") { if (b) { b.status = "done"; b.closed = e.at; b.closedBy = e.user; } }
    else if (e.type === "reopen") { if (b) { b.status = "open"; b.closed = null; b.printed = false; b.reopened++; } S.log.push(e); }
    else if (e.type === "print") { if (b) { b.printed = true; b.asked = false; b.printedAt = e.at; } }
    else if (e.type === "reprint") { if (b) { b.printed = false; b.asked = true; } }
    else if (e.type === "short") { if (l) l.short = { user: e.user, at: e.at }; }
    else if (e.type === "unshort") { if (l) l.short = null; }
    else if (e.type === "issue") { var n = {}; try { n = JSON.parse(e.note); } catch (_) {} S.issues.set(e.uid, { uid: e.uid, user: e.user, at: e.at, loc: n.loc, code: n.code, settled: null }); }
    else if (e.type === "settle") { var i = S.issues.get(e.ref); if (i) i.settled = e.note || "xong"; }
  });
  return S;
}
var isDone = function (l) { return !!l.short || l.got >= l.qty; };
var left = function (l) { return isDone(l) ? 0 : l.qty - l.got; };
/* Gộp các dòng cùng SKU trong một thùng: [{sku, qty, locs}] theo thứ tự bỏ vào */
function boxItems(S, b) {
  var m = new Map();
  b.items.forEach(function (it) { var l = S.lines.get(it.line); if (!l) return; var x = m.get(l.sku); if (!x) m.set(l.sku, x = { sku: l.sku, qty: 0, locs: [] }); x.qty += it.qty; if (x.locs.indexOf(l.loc) < 0) x.locs.push(l.loc); });
  return Array.from(m.values());
}
/* Mã trên thẻ nhân viên: địa chỉ trang kèm #THE-<mã>, camera quét thì mở trang, máy quét trong trang thì đăng nhập */
var cardOf = function (raw) { var m = /THE-(\d{20})\s*$/i.exec(String(raw == null ? "" : raw)); return m ? m[1] : null; };
var boxCode = function (job, no) { return job.ord + "-" + no; };   // mã khách chỉ in bằng chữ trên tem

/* Bộ nhận mã: trả {kind:"box"|"loc"|"sku"|"otherbox"|"unknown", ...} */
function scanner(job, lines) {
  var locs = new Map(), skus = new Map(), codes = new Map();
  lines.forEach(function (l) {
    shelves(l.loc).forEach(function (s) { var k = flat(s); if (!locs.has(k)) locs.set(k, { loc: s, ids: [] }); locs.get(k).ids.push(l.id); });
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
    // mã QR dài có chứa SKU: chỉ nhận khi có đúng một SKU đứng riêng trong đó
    var hit = []; c.split(/[^A-Z0-9]+/).forEach(function (t) { if (skus.has(t) && hit.indexOf(t) < 0) hit.push(t); });
    if (hit.length === 1) return { kind: "sku", sku: skus.get(hit[0]), code: c };
    if (/^[A-Z]{1,3}\d{9,}-\d{1,5}$/.test(c) || /^[^-\s]+-[^-\s]+-\d{1,5}$/.test(c) && /[A-Z]/.test(c)) return { kind: "otherbox", code: c };
    return { kind: "unknown", code: c };
  };
}
root.DT = { clean: clean, flat: flat, shelves: shelves, fold: fold, isDone: isDone, left: left, boxItems: boxItems, boxCode: boxCode, cardOf: cardOf, scanner: scanner };
})(typeof window === "undefined" ? globalThis : window);
