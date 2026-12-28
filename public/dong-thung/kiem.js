/* Kiểm kê trên PDA: quét kệ → quét SKU (mỗi lần quét cộng 1, nhiều hàng thì gõ tổng) → lưu → "Xong kệ". Chỉ kiểm hàng tốt.
   Khu, SKU, số hệ thống tải sẵn về máy một lần. Quét và gõ số không gọi web; bấm "Xong kệ" mới gửi một lần cho cả kệ.
   Mất mạng thì kệ đã xong nằm trong hàng chờ của máy, có mạng tự gửi; đang đếm dở mà tải lại trang vẫn còn.
   Lệch ít thì báo rồi cho lưu, lệch nhiều (theo ngưỡng quản lý đặt) thì bắt đếm lại, hai lần cùng số mới nhận.
   Dùng chung đăng nhập, ô quét và lớp thông báo với pda.js (đối tượng P). Máy chủ: lib/kiemton.js. */
window.KIEM = function (P) {
"use strict";
var D = window.DT, esc = P.esc, nf = P.nf, $ = P.$, LS = P.LS, API = "/api/nx/kiem/", NG = { c: 10, p: 20, m: 3 };
var W = null, on = false, Q = LS.get("kk-q", []), bad = LS.get("kk-bad", []), read = null, loadAt = 0, sending = null;
var at = null;      // kệ đang đếm: {k: mã khu, loc}
var dem = {};       // số đã lưu ở kệ này: {SKU: {n, go: [các lần gõ], la: hàng hệ thống không ghi}}
var cur = null;     // SKU đang đếm: {sku, la}
var qty = "", go = [], typed = false;   // go: các lần gõ bị chặn vì lệch nhiều; typed: số đang gõ tay
var view = "";      // "it": báo lệch ít, "sot": hỏi SKU chưa quét
var done = "";      // kệ vừa xong
var K1 = function (k, l) { return k + "|" + l; }, me = function () { return P.me(); };
var khu = function (id) { return W ? W.khu.filter(function (k) { return k.id === id; })[0] : null; };
var dong = function () { var k = at && khu(at.k); return k ? k.lines.filter(function (l) { return l[0] === at.loc; }) : []; };
var dongOf = function (s) { return dong().filter(function (l) { return l[1] === s; })[0]; };
var today = function () { return new Date(Date.now() + 252e5).toISOString().slice(0, 10); }, dm = function (d) { return d.slice(8) + "/" + d.slice(5, 7); };
var toi = function () { return W ? W.khu.filter(function (k) { return k.day <= today(); }).sort(function (a, b) { return (b.lai ? 1 : 0) - (a.lai ? 1 : 0) || (a.day < b.day ? -1 : a.day > b.day ? 1 : 0); }) : []; };   // kiểm lại lên trước
var xongKe = function (k, l) { return !!W.dem[K1(k.id, l)]; }, con = function (k) { return k.ke.filter(function (l) { return !xongKe(k, l); }); };
var ten = function (k) { var p = function (l) { return l.split(",")[0].trim().split(/[-_. ]/); }, a = p(k.ke[0]), z = p(k.ke[k.ke.length - 1]); if (a.length < 2 || z.length < 2) return "Kệ " + k.ke[0] + (k.ke.length > 1 ? " đến " + k.ke[k.ke.length - 1] : ""); return a[0] === z[0] ? "Dãy " + a[0] + ", ô " + a[1] + (a[1] === z[1] ? "" : " đến " + z[1]) : "Dãy " + a[0] + ", ô " + a[1] + " đến dãy " + z[0] + ", ô " + z[1]; };
var muc = function (n, sys) { var g = W.ng || NG, d = Math.abs(n - sys); return !d ? "" : d >= g.c || d >= g.m && d * 100 >= g.p * sys ? "nhieu" : "it"; };

/* ---------- Máy chủ ---------- */
function keep() { LS.set("kk-w", W && { by: me().id, W: W }); LS.set("kk-q", Q.length ? Q : null); LS.set("kk-bad", bad.length ? bad : null); }
function setup() {
  var codes = {}, ls = []; W.khu.forEach(function (k) { k.ke.forEach(function (l) { ls.push({ id: ls.length, loc: l, sku: "\u0001" }); }); k.lines.forEach(function (l) { ls.push({ id: ls.length, loc: l[0], sku: l[1] }); if (l[3]) codes[l[3]] = l[1]; }); });
  read = D.scanner({ cust: "KIEMKHO", ord: "KIEMKHO", codes: codes }, ls);
}
function load() {
  return P.call("viec", null, API).then(function (j) { var m = {}; loadAt = Date.now(); j.dem.forEach(function (f) { m[K1(f.khu, f.loc)] = f; }); Q.forEach(function (q) { m[K1(q.khu, q.loc)] = q; });
    var cu = at && khu(at.k); W = { dot: j.dot, ng: j.ng, v: j.v, khu: j.khu, dem: m }; setup(); keep();
    if (at && (!khu(at.k) || khu(at.k).ke.indexOf(at.loc) < 0)) { if (cu) P.toast("Quản lý vừa đổi khu của bạn", true); leave(); } return j; });
}
/* Mở máy lúc mất mạng: dùng danh sách đã tải lần trước */
function cu() { var c = LS.get("kk-w", null); if (!W && c && me() && c.by === me().id) { W = c.W; setup(); } return !!W; }
function flush() {
  if (sending) return sending; if (!Q.length) return Promise.resolve(true);
  var step = function () { var q = Q[0]; if (!q || !P.token() || q.by !== me().id) return Promise.resolve(!Q.length);
    return P.call("xong", { khu: q.khu, loc: q.loc, lines: q.lines, them: q.them }, API).then(function (j) { Q.shift(); keep(); if (W && j.v !== W.v) loadAt = 0; return step(); }, function (e) {
      if (e.status === 401) { P.expired(); return false; } if (!e.final) return false;
      Q.shift(); if (W) delete W.dem[K1(q.khu, q.loc)]; bad.push({ loc: q.loc, why: e.message }); loadAt = 0; keep(); return step(); }); };
  sending = step().then(function (r) { sending = null; if (r && !loadAt && P.token()) load().then(ve, ve); else ve(); return r; }, function (e) { sending = null; throw e; }); return sending;
}
/* Trang gọi 4 giây một lần khi còn số chưa gửi; rảnh ở danh sách kệ thì 5 phút hỏi một lần xem quản lý có giao thêm không */
function tick() { if (!P.token()) return; if (Q.length) return flush(); if (on && !at && Date.now() - loadAt > 300000) load().then(function (j) { if (!P.renew(j.ui)) draw(); }, function (e) { loadAt = Date.now() - 240000; if (e.status === 401) P.expired(); else draw(); }); }
function ve() { if (on && P.token()) draw(); }

/* ---------- Đang đếm dở: giữ trong máy ---------- */
function luu() { LS.set("kk-d", on && at ? { by: me().id, dot: W && W.dot, at: at, dem: dem, cur: cur, qty: qty, go: go, typed: typed, view: view } : null); }
function mo() {   // vào việc Kiểm kê
  on = true; view = ""; var f = LS.get("kk-d", null), lay = function () { if (f && W && f.by === me().id && f.dot === W.dot && khu(f.at.k) && khu(f.at.k).ke.indexOf(f.at.loc) >= 0) { at = f.at; dem = f.dem; cur = f.cur; qty = f.qty; go = f.go; typed = f.typed; view = f.view; } f = null; };
  if (cu()) { lay(); draw(); } else $("view").innerHTML = "<div class='body'><p class='mu'>Đang tải…</p></div>";
  return load().then(function (j) { if (!on) return; if (P.renew(j.ui)) return; lay(); draw(); flush(); }, function (e) { if (e.status === 401) return P.expired(); if (!on) return; if (W) return draw(); $("view").innerHTML = "<div class='body'><p>Không tải được, đang thử lại…</p></div>"; setTimeout(function () { if (on && !W && P.token()) mo(); }, 4000); });
}
function leave() { at = null; dem = {}; het(); view = ""; }
function het() { cur = null; qty = ""; go = []; typed = false; view = ""; }
function off() { on = false; leave(); done = ""; }
function drop() { off(); W = null; loadAt = 0; }   // đổi người hoặc hết phiên: phần đang đếm dở vẫn nằm trong máy cho người đó

/* ---------- Mã quét ---------- */
function got(raw) {
  var c = D.clean(raw), r, i; if (!W) return;
  if (cur && !view && !P.layer() && /^\d{0,4}$/.test(c)) { if (c === "") return P.enterLate() ? undefined : luuSo(); for (i = 0; i < c.length; i++) phim(c[i]); return; }
  if (c === "") return; P.scanned(); if (P.layer() === "ask") { P.toast("Trả lời câu hỏi trên màn hình trước", true); return P.sound(false); } P.closeLayer(); r = read(raw);
  if (view === "it") { P.sound(false); return P.toast("Bấm lưu hoặc đếm lại trước", true); }
  if (r.kind === "loc") return ke(r);
  if (!at) return P.err("Quét kệ trước", "Vừa quét " + r.code + "\nQuét mã dán ở kệ rồi mới quét hàng.");
  var s = r.kind === "sku" ? r.sku : r.code; if (view === "sot") view = "";
  if (cur && cur.sku === s) { qty = String((+qty || 0) + 1); typed = false; P.sound(true); return draw(); }
  if (cur && qty !== "" && !luuSo()) return;   // số của mã trước chưa lưu được (lệch): xử lý xong rồi quét lại
  chon(s, true);
}
function chon(s, quet) {
  var l = dongOf(s), d = dem[s], k = khu(at.k); if (!l && k.lai) { P.sound(false); return P.toast("Mã này không cần kiểm lại", true); }
  cur = { sku: s, la: !l }; go = []; typed = false; view = ""; done = ""; if (d) { qty = String(d.n); P.toast("Đã lưu " + nf(d.n) + ", quét thêm thì cộng tiếp"); } else qty = quet ? "1" : ""; P.sound(!!l); draw();
}
function ke(r) {
  var ks = toi().filter(function (k) { return k.ke.some(function (l) { return D.flat(l) === D.flat(r.loc); }); }), k, loc, d;
  if (cur && qty !== "" && !luuSo()) return; het();
  if (at && D.flat(at.loc) === D.flat(r.loc)) { P.sound(true); return draw(); }
  if (!ks.length) { d = W.khu.filter(function (x) { return x.ke.some(function (l) { return D.flat(l) === D.flat(r.loc); }); })[0]; return P.err("Kệ ngoài khu của bạn", "Kệ " + r.loc + (d ? " giao cho ngày " + dm(d.day) + "." : " không nằm trong khu bạn được giao.\nCần kiểm kệ này thì báo quản lý.")); }
  if (at && dong().length + them().length > sot().length) { if (sot().length) { view = "sot"; P.sound(false); P.toast("Kệ " + at.loc + " còn SKU chưa quét", true); return draw(); } guiKe(); }   // đếm đủ rồi mà quên bấm Xong kệ
  loc = function (x) { return x.ke.filter(function (l) { return D.flat(l) === D.flat(r.loc); })[0]; }; k = ks.filter(function (x) { return !xongKe(x, loc(x)); })[0] || ks[0]; vao(k, loc(k)); P.sound(true); draw();
}
function vao(k, loc) { var f = W.dem[K1(k.id, loc)]; at = { k: k.id, loc: loc }; dem = {}; het(); done = ""; if (f) { f.lines.forEach(function (x) { dem[x[0]] = { n: x[2], go: x[3] }; }); f.them.forEach(function (x) { dem[x[0]] = { n: x[1], go: [x[1]], la: true }; }); } }
var sot = function () { return dong().filter(function (l) { return !dem[l[1]]; }); }, them = function () { return Object.keys(dem).filter(function (s) { return dem[s].la; }); };

/* ---------- Số đếm ---------- */
function phim(k) { if (!cur || view) return; if (k === "C") qty = ""; else if (k === "⌫") qty = qty.slice(0, -1); else { if (!typed) qty = ""; if (qty.length < 6) qty = (qty + k).replace(/^0+(?=\d)/, ""); } typed = true; draw(); }   // gõ tay thì thay số đang quét
/* Trả true nếu đã lưu xong mã này */
function luuSo() {
  if (qty === "") { P.sound(false); P.toast("Quét hoặc gõ số đếm được", true); return false; }
  var n = +qty, l = dongOf(cur.sku), m = l && l[2] ? muc(n, l[2]) : "", s = cur.sku;
  if (!l) { if (!n) delete dem[s]; else dem[s] = { n: n, go: [n], la: true }; ok(n ? "Đã ghi " + nf(n) + " " + s : "Đã bỏ " + s); return true; }
  if (m === "nhieu" && go[go.length - 1] !== n) { var d = n - l[2], lan2 = go.length; go.push(n); qty = ""; typed = false; draw();
    P.stop(nf(n) + "/" + nf(l[2]) + ", " + (d > 0 ? "thừa " : "thiếu ") + nf(Math.abs(d)) + "!", s + "\nĐã nhập " + nf(n) + ", hệ thống " + nf(l[2]) + "." + (lan2 ? " Lần trước nhập " + nf(go[go.length - 2]) + "." : "") + "\n\nĐếm lại từ đầu rồi gõ lại số. Hai lần cùng số thì web nhận và đưa vào mục Kiểm lại.", "Đếm lại"); return false; }
  if (m === "it") { view = "it"; P.sound(false); draw(); return false; }
  ghi(n); return true;
}
function ghi(n) { dem[cur.sku] = { n: n, go: go.concat([n]) }; ok("Đã lưu " + nf(n) + " " + cur.sku); }
function ok(t) { het(); P.sound(true); P.toast(t); draw(); }

/* Xong kệ: gửi một lần cho cả kệ */
function guiKe() {
  var q = { khu: at.k, loc: at.loc, by: me().id, lines: dong().map(function (l) { var d = dem[l[1]]; return [l[1], l[2], d.n, d.go]; }), them: them().map(function (s) { return [s, dem[s].n]; }) };
  Q = Q.filter(function (x) { return sending && x === Q[0] || K1(x.khu, x.loc) !== K1(q.khu, q.loc); }); Q.push(q); W.dem[K1(q.khu, q.loc)] = q; keep(); done = at.loc; leave(); luu(); flush();
}
function xongNut() { if (sot().length) { view = "sot"; P.sound(false); return draw(); } guiKe(); P.sound(true); draw(); }

/* ---------- Màn hình ---------- */
var row = function (a, m, q, attr, c) { return "<" + (attr ? "button " + attr : "div") + " class='ln" + (c === "d" ? " d" : "") + "'><div><b style='overflow-wrap:anywhere" + (c && c !== "d" ? ";color:" + c : "") + "'>" + esc(a) + "</b>" + (m ? "<div class='mu'>" + esc(m) + "</div>" : "") + "</div><span class='q' style='white-space:nowrap" + (c && c !== "d" ? ";color:" + c : "") + "'>" + q + "</span></" + (attr ? "button" : "div") + ">"; };
var dau = function (a, b) { return "<div style='display:flex;margin-top:12px'><b style='flex:1'>" + a + "</b><span class='mu'>" + b + "</span></div>"; }, XANH = "#1f6b50", DO = "#b3261e";
var tongKe = function (k, l) { var f = W.dem[K1(k.id, l)], s = 0, n = 0; k.lines.forEach(function (x) { if (x[0] === l) s += x[2]; }); if (f) { f.lines.forEach(function (x) { n += x[2]; }); f.them.forEach(function (x) { n += x[1]; }); } return [n, s]; };
function vList() {
  var ks = toi(), t = ks.filter(function (k) { return con(k).length; }), h = "<div class='body' data-v='kk0'>", sau = W.khu.filter(function (k) { return k.day > today(); }), n = 0, het2 = [];
  if (done) h += "<div class='res k' style='padding:10px'><b style='font-size:26px'>Xong kệ " + esc(done) + " ✓</b></div>";
  h += t.length ? "<div class='wait'>" + (done ? "Quét kệ tiếp theo" : "Quét mã kệ để bắt đầu") + "</div>" : "<div class='big'>✓</div><h1 class='c'>" + (ks.length ? "Đã đếm xong phần của bạn" : "Chưa có khu nào giao cho bạn hôm nay") + "</h1><p class='mu c' style='margin-top:8px'>" + (ks.length ? "Cần sửa số thì quét lại kệ đó." : sau.length ? "Bạn có khu giao cho ngày " + dm(sau[0].day) + "." : "Quản lý giao xong thì bấm Tải lại.") + "</p>";
  t.forEach(function (k) { var c = con(k); h += dau(k.lai ? "Kiểm lại · " + (k.ke.length - c.length) + "/" + k.ke.length + " kệ" : esc(ten(k)) + " · " + (k.ke.length - c.length) + "/" + k.ke.length + " kệ", "đã quét/hệ thống");
    c.slice(0, Math.max(0, 80 - n)).forEach(function (l) { var x = k.lines.filter(function (y) { return y[0] === l; }); h += row(l, k.lai ? x.map(function (y) { return y[1] + (y[6] ? ": " + y[6].charAt(0).toLowerCase() + y[6].slice(1) : ""); }).join("; ") : x.length + " SKU", "0/" + nf(tongKe(k, l)[1]), "data-l='" + esc(l) + "' data-h='" + k.id + "'"); n++; }); });
  if (n >= 80) h += "<p class='mu c' style='padding:10px'>Quét kệ nào cũng được, danh sách chỉ hiện 80 kệ đầu</p>";
  ks.forEach(function (k) { k.ke.forEach(function (l) { if (xongKe(k, l)) het2.push([k, l]); }); }); if (het2.length) h += dau("Đã xong", het2.length + " kệ") + het2.slice(-30).reverse().map(function (x) { var a = tongKe(x[0], x[1]); return row(x[1], x[0].lai ? "kiểm lại" : "", nf(a[0]) + "/" + nf(a[1]), "data-l='" + esc(x[1]) + "' data-h='" + x[0].id + "'", "d"); }).join("");
  return h + "</div>" + (t.length ? "" : "<div class='foot'><button class='btn' id='kr'>Tải lại</button></div>");
}
function vShelf() {
  var k = khu(at.k), l = dong(), h = "<div class='body' data-v='kk1'>", s = sot(), x = them(), hg = k.hong && k.hong[at.loc];
  if (view === "sot") return h + "<h1>Còn " + s.length + " SKU chưa quét</h1><p class='mu' style='margin:6px 0'>Tìm kỹ trên kệ. Thấy thì quét SKU, không thấy hàng thì ghi 0.</p>" + s.map(function (y) { return row(y[1], y[4], "0/" + nf(y[2]), "data-s='" + esc(y[1]) + "'"); }).join("") + "</div><div class='foot'><button class='btn' id='kz'>Không thấy " + (s.length > 1 ? "cả " + s.length + " SKU" : "hàng") + ", ghi 0</button><button class='btn pk' id='kb'>Đếm tiếp</button></div>";
  h += "<div class='wait'>" + (s.length ? "Quét SKU để ghi nhận" : "Đủ rồi, bấm Xong kệ") + "</div>"; if (hg) h += "<div class='res o' style='margin:10px 0 0;font-size:17px;padding:10px'>Kệ này có " + nf(hg) + " cái hàng hư hỏng.<br>Bỏ riêng ra, không đếm.</div>";
  h += dau(k.lai ? "SKU cần kiểm lại" : "SKU trên kệ này", "đã quét/hệ thống") + s.concat(l.filter(function (y) { return dem[y[1]]; })).map(function (y) { var d = dem[y[1]]; return row(y[1], "", nf(d ? d.n : 0) + "/" + nf(y[2]), "data-s='" + esc(y[1]) + "'", d ? d.n === y[2] ? XANH : DO : ""); }).join("") + x.map(function (y) { return row(y, "hệ thống không ghi ở kệ này", nf(dem[y].n) + "/0", "data-s='" + esc(y) + "'", DO); }).join("");
  return h + "</div><div class='foot'>" + (k.lai ? "" : "<button class='btn' id='kl'>Có hàng không ghi trong kệ này</button>") + "<button class='btn pk' id='kx'>Xong kệ</button></div>";
}
function vCount() {
  var l = dongOf(cur.sku), n = qty === "" ? 0 : +qty, h = "<div class='body' data-v='kk2' style='padding-bottom:4px'>", d;
  if (view === "it") { d = n - l[2]; return h + "<div class='res o' style='margin-top:6px'><b>" + nf(n) + "/" + nf(l[2]) + " · " + (d > 0 ? "Thừa " : "Thiếu ") + nf(Math.abs(d)) + "</b>" + esc(cur.sku) + "</div><p class='c' style='font-size:17px'>Đếm đúng rồi thì lưu.<br>Web báo cho quản lý.</p></div><div class='foot'><button class='btn' id='kd'>Đếm lại</button><button class='btn pk' id='kg'>Đúng, lưu " + (d > 0 ? "thừa " : "thiếu ") + nf(Math.abs(d)) + "</button></div>"; }
  return h + "<div style='overflow-wrap:anywhere;font-weight:700'>" + esc(cur.sku) + "</div><div class='mu'>" + (!l ? "<b style='color:#8a5a00'>Hệ thống không ghi mã này ở kệ này</b>" : go.length ? "<b style='color:#b3261e'>Đếm lại từ đầu</b> · đã quét/hệ thống" : (l[4] ? esc(l[4]) + " · " : "") + "đã quét/hệ thống") + "</div><div class='inp'>" + (qty === "" ? "0" : nf(n)) + "<span style='color:#8d87a3'>/" + nf(l ? l[2] : 0) + "</span></div>" + P.keys() + "</div><div class='foot'><button class='btn pk' id='ks'>Lưu " + nf(n) + "/" + nf(l ? l[2] : 0) + "</button><button class='btn' id='kq'>Quay lại, không lưu</button></div>";
}
function draw() {
  if (!on || !W || !P.token()) return; if (cur && !at) het(); luu();
  var h = "<div class='top'><b>" + esc(me().name) + "</b>" + (at ? "<button class='tag' id='kn'>Danh sách kệ</button>" : "<button class='tag' id='kv'>Đổi việc</button>") + "</div>";
  if (bad.length) h += "<button class='net r' id='kf' style='text-align:left'>" + bad.length + " kệ chưa ghi được, bấm để xem</button>"; else if (!P.net()) h += "<div class='net'>Mất mạng" + (Q.length ? ", đang giữ " + Q.length + " kệ trong máy" : ", vẫn đếm được") + "</div>";
  h += cur ? vCount() : at ? vShelf() : vList();
  var o = $("view").querySelector(".body"), y = o ? [o.dataset.v, o.scrollTop] : null; $("view").innerHTML = h; var b = $("view").querySelector(".body"); if (y && y[0] === b.dataset.v) b.scrollTop = y[1];
  P.bars(at ? at.loc : "", cur ? cur.sku : "", view ? 0 : 1);
  var f = function (id, fn) { if ($(id)) $(id).onclick = fn; };
  f("kv", function () { if (at) return; P.menu(); }); f("kn", nghi); f("kr", function () { load().then(draw, function (e) { if (e.status === 401) P.expired(); else P.toast("Không có mạng", true); }); }); f("kx", xongNut); f("kb", function () { view = ""; draw(); });
  f("kz", function () { sot().forEach(function (l) { dem[l[1]] = { n: 0, go: [0] }; }); view = ""; guiKe(); P.sound(true); draw(); });
  f("kl", function () { P.toast("Quét mã trên hàng đó rồi gõ số"); }); f("ks", luuSo); f("kq", function () { het(); draw(); }); f("kd", function () { view = ""; qty = ""; typed = false; draw(); }); f("kg", function () { ghi(+qty); });
  f("kf", function () { P.show("Chưa ghi được", bad.map(function (x) { return "Kệ " + x.loc + ": " + x.why; }).join("\n") + "\n\nBáo quản lý.", "Đã báo quản lý", function () { bad = []; keep(); draw(); }); });
  P.each("[data-k]", function (x) { x.onclick = function () { phim(x.dataset.k); }; }); P.each("[data-s]", function (x) { x.onclick = function () { chon(x.dataset.s, false); }; });
  P.each("[data-l]", function (x) { x.onclick = function () { var k = khu(x.dataset.h), l = x.dataset.l; P.ask("Vào kệ " + l + "?", "Nên quét mã trên kệ để khỏi đếm nhầm kệ. Chỉ bấm vào đây khi mã kệ không quét được.", "Đang đứng ở kệ này", function () { P.closeLayer(); vao(k, l); draw(); }); }; });
  P.focus();
}
/* Về danh sách kệ khi kệ đang đếm dở: hỏi trước, vì số của kệ chưa gửi */
function nghi() { if (cur && qty !== "" && !luuSo()) return; var n = Object.keys(dem).length, k = khu(at.k); if (!n || xongKe(k, at.loc)) { leave(); return draw(); } P.ask("Kệ " + at.loc + " chưa xong", "Đã lưu " + n + " SKU ở kệ này. Bỏ dở thì lát phải đếm lại kệ này từ đầu.", "Bỏ dở kệ này", function () { P.closeLayer(); leave(); draw(); }); }
/* Dòng chữ ở màn chọn việc */
function moTa() { if (!W) return null; var t = toi().filter(function (k) { return con(k).length; }), n = 0, d = 0, l = t.filter(function (k) { return k.lai; }), a = t.filter(function (k) { return !k.lai; }), s; t.forEach(function (k) { var c = con(k); n += c.length; k.lines.forEach(function (x) { if (c.indexOf(x[0]) >= 0) d++; }); });
  if (!t.length) { s = W.khu.filter(function (k) { return k.day > today(); })[0]; return { co: W.khu.length > 0, t: toi().length ? "Đã đếm xong phần của bạn" : s ? "Bạn có khu giao cho ngày " + dm(s.day) : "Chưa có khu nào giao cho bạn" }; }
  return { co: true, t: (a.length ? "Khu của bạn: " + esc(ten(a[0]).replace(/^Dãy/, "dãy")) + (a.length > 1 ? " và " + (a.length - 1) + " khu nữa" : "") + "<br>" : "") + "Còn " + nf(n) + " kệ, " + nf(d) + " dòng" + (l.length ? ", có phần kiểm lại" : "") }; }
return { on: function () { return on; }, open: mo, off: off, drop: drop, draw: draw, got: got, press: phim, tick: tick, flush: flush, moTa: moTa,
  typing: function () { return on && !!cur && !view; }, busy: function () { return on && (!!cur || !!view); }, pending: function () { return Q.length; }, by: function () { return Q.length ? Q[0].by : null; }, read: function (r) { return read ? read(r) : { kind: "unknown" }; },
  preload: function () { cu(); return Date.now() - loadAt < 60000 && W ? Promise.resolve() : load(); }, sku: function () { return cur ? cur.sku : ""; } };
};
