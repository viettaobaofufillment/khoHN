/* Kiểm kho trên PDA: quét kệ → quét SKU → gõ số đếm. Dùng chung đăng nhập, hàng chờ gửi và lớp thông báo với pda.js (đối tượng P).
   Máy chủ không gửi số hệ thống, chỉ gửi dấu vết f để máy biết số vừa gõ khớp hay khác, kể cả lúc mất mạng.
   Khác thì nhắc đếm lại một lần, số lần 2 là số chốt. Dòng được giao kiểm lại (re) thì chỉ đếm một lần. */
window.KIEM = function (P) {
"use strict";
var D = window.DT, esc = P.esc, nf = P.nf, $ = P.$;
var W = null, on = false, mode = "", read = null, mine = {}, pushes = 0;   // mine: số vừa đếm trong máy, chờ máy chủ xác nhận
var at = null, cur = null, qty = "", first = null, left = false;           // at: kệ đang đứng {name, keys}; cur: {k: dòng} hoặc {sku: mã ngoài hệ thống}; left: đang hỏi mã chưa đếm
var key = function (l) { return l.ky + ":" + l.id; };
function mark(l, q) { var s = l.ky + "|" + l.id + "|" + q, h = 2166136261, i; for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
var lines = function () { return W ? W.lines : []; }, isDone = function (l) { return l.got != null; };
var here = function () { return at ? lines().filter(function (l) { return D.shelves(l.loc).some(function (s) { return at.keys.indexOf(D.flat(s)) >= 0; }); }) : []; };
var byKey = function (k) { return lines().filter(function (l) { return key(l) === k; })[0]; };
var todo = function () { return lines().filter(function (l) { return !isDone(l); }); };
var stand = function (loc) { return { name: loc, keys: D.shelves(loc).map(D.flat) }; };
var today = function () { return W ? W.today : ""; }, tag = function () { return P.me().id + "|" + today(); };
var dm = function (d) { var t = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][new Date(d + "T00:00:00Z").getUTCDay()], a = d.split("-"); return t + " " + a[2] + "/" + a[1]; };

function overlay() { lines().forEach(function (l) { var m = mine[key(l)]; if (m != null) l.got = m; }); }
function load() {
  var n = 0; return P.flush().then(function () { n = pushes; return P.call("viec", null, "/api/nx/kiem/"); }).then(function (j) {
    if (n === pushes && !P.pending()) mine = {}; W = j; overlay(); read = D.scanner({ cust: "KIEMKHO", ord: "KIEMKHO", codes: {} }, W.lines);
    if (cur && cur.k && !byKey(cur.k)) { cur = null; qty = ""; first = null; P.toast("Quản lý vừa đổi phần kiểm", true); } return j; });
}
function push(o, sku) { pushes++; P.push({ type: "kiem", what: o.type, sku: sku, kiem: o }); }
var save = function () { P.LS.set("kk-d", on && mode === "dem" ? { by: tag(), at: at, cur: cur, qty: qty, first: first } : null); };

/* Vào từ lúc đăng nhập: có việc kiểm thì hỏi làm gì, đang kiểm dở thì vào thẳng. Trả về false nếu không có việc kiểm */
function enter() {
  var d = P.LS.get("kk-d", null); if (d && d.by === tag() && lines().length) { at = d.at; cur = d.cur && d.cur.k && !byKey(d.cur.k) ? null : d.cur; qty = cur ? d.qty : ""; first = cur ? d.first : null; go("dem"); return true; }
  if (!todo().length) return false; go("chon"); return true;
}
function go(m) { on = true; mode = m; left = false; draw(); }
function off() { on = false; mode = ""; at = null; cur = null; qty = ""; first = null; left = false; P.LS.set("kk-d", null); }
/* Hết phiên hoặc đổi người: giữ lại chỗ đang làm trong máy để người đó vào lại là làm tiếp */
function drop() { on = false; mode = ""; W = null; mine = {}; at = null; cur = null; qty = ""; first = null; }

function open(l) { cur = { k: key(l) }; qty = ""; first = null; left = false; P.sound(true); draw(); }
function got(raw) {
  var c = D.clean(raw), i, r; if (mode !== "dem") return c && P.sound(false);
  if (cur && P.layerKind() !== "ask" && /^\d{0,4}$/.test(c)) { if (c === "") return Date.now() - P.scanAt() < 500 ? undefined : keep(); for (i = 0; i < c.length; i++) press(c[i]); return; }
  if (c === "") return; P.scanned(); if (P.layerKind() === "ask") return P.sound(false); P.closeLayer(); r = read(raw);
  var name = cur && (cur.k ? byKey(cur.k).sku : cur.sku);
  if (cur && qty !== "") return r.kind === "sku" && r.sku === name ? P.toast("Gõ tổng số đếm được") : P.err("Chưa lưu số đếm", name + ": đang gõ " + nf(qty) + " cái.\nBấm lưu hoặc xóa số trước khi quét tiếp.");
  if (r.kind === "loc") return shelf(r);
  if (!at) return P.err("Quét kệ trước", "Vừa quét\n" + r.code + "\n\nQuét mã dán ở kệ rồi mới quét hàng.");
  if (r.kind === "sku") { var l = here().filter(function (x) { return x.sku === r.sku; }), t = l.filter(function (x) { return !isDone(x); })[0] || l[0]; if (t) return open(t); }
  if (cur && cur.sku === (r.sku || r.code)) return P.toast("Gõ tổng số đếm được");
  cur = { sku: r.sku || r.code }; qty = ""; first = null; left = false; P.sound(false); draw();
}
function shelf(r) {
  var to = stand(r.loc), rest = here().filter(function (l) { return !isDone(l); });
  if (at && at.keys.indexOf(to.keys[0]) >= 0) { P.sound(true); left = false; cur = null; return draw(); }
  var move = function () { P.closeLayer(); at = to; cur = null; qty = ""; first = null; left = false; P.sound(true); draw(); };
  if (rest.length && !left && here().some(isDone)) { cur = null; left = true; P.sound(false); return draw(); }   // mới đếm được một phần kệ đã đi kệ khác: hỏi lại
  if (!r.ids.length) return P.ask("Kệ ngoài phần của bạn", "Kệ " + r.loc + " không có trong danh sách kiểm hôm nay của bạn.\nTrên kệ có hàng mà hệ thống không ghi thì vào kệ này để ghi thêm.", "Vào kệ này ghi thêm", move);
  move();
}
function press(k) { if (!cur) return; if (k === "⌫") qty = qty.slice(0, -1); else if (k === "C") qty = ""; else if (qty.length < 6) qty = (qty + k).replace(/^0+(?=\d)/, ""); draw(); }
function keep() {
  if (qty === "") { P.sound(false); return P.toast("Gõ số đếm được", true); }
  var n = +qty, l = cur.k && byKey(cur.k);
  if (!l) { if (!n) { P.sound(false); return P.toast("Gõ số lượng trước", true); } var ky = (here()[0] || lines()[0]).ky, u = P.uid(); push({ uid: u, ky: ky, type: "them", loc: at.name, sku: cur.sku, qty: n }, cur.sku); W.extra.push({ uid: u, ky: ky, loc: at.name, sku: cur.sku, qty: n }); return saved("Đã ghi thêm " + nf(n) + " " + cur.sku); }
  if (!l.re && first == null && mark(l, n) !== l.f) { first = n; qty = ""; P.sound(false); return draw(); }
  put(l, n, first); saved("Đã lưu " + nf(n) + " " + l.sku);
}
function put(l, n, f) { push({ ky: l.ky, type: l.re ? "lai" : "dem", line: l.id, qty: n, first: f }, l.sku); mine[key(l)] = n; l.got = n; }
function saved(m) { cur = null; qty = ""; first = null; P.sound(true); P.toast(m); draw(); }
function zero() { var l = here().filter(function (x) { return !isDone(x); }); l.forEach(function (x) { put(x, 0, null); }); left = false; P.sound(true); P.toast("Đã ghi 0 cho " + l.length + " mã"); at = null; draw(); }

/* ---------- Màn hình ---------- */
var row = function (a, m, q, attr, d) { return "<" + (attr ? "button " + attr : "div") + " class='ln" + (d ? " d" : "") + "'><div><b>" + esc(a) + "</b><div class='mu'>" + esc(m) + "</div></div><span class='q'>" + esc(q) + "</span></" + (attr ? "button" : "div") + ">"; };
var okBox = function (t, v) { return "<div class='ok'><span class='mu'>" + t + "</span><b>" + esc(v) + "</b><em>✓</em></div>"; };
function groups() { var m = {}, a = []; lines().forEach(function (l) { if (!m[l.loc]) { m[l.loc] = { loc: l.loc, n: 0, re: 0, all: 0 }; a.push(m[l.loc]); } m[l.loc].all++; if (!isDone(l)) { m[l.loc].n++; if (l.re) m[l.loc].re++; } }); return a; }
function vPick() {
  var l = lines(), t = todo(), re = t.filter(function (x) { return x.re; }).length, own = l.filter(function (x) { return !x.re; }), card = function (id, big, a, b, hot) { return "<button id='" + id + "' style='display:block;width:100%;text-align:left;border:3px solid " + (hot ? "#7b61d9;background:#efe9fb" : "#ddd5f2") + ";border-radius:18px;padding:18px;margin-top:14px'><b style='display:block;font-size:26px;color:#3a2f70'>" + big + "</b><span style='font-size:17px'>" + a + (b ? "<br>" + b : "") + "</span></button>"; };
  var a = own.length ? "Kệ " + esc(own[0].loc) + " đến " + esc(own[own.length - 1].loc) : "Đếm lại các dòng bị lệch", b = own.length ? nf(own.length) + " dòng, còn " + nf(t.length - re) + (re ? "<br>" + nf(re) + " dòng kiểm lại" : "") : nf(re) + " dòng";
  return "<div class='body' data-v='kk-chon'><p class='mu'>Hôm nay " + dm(today()) + "</p>" + card("kk-a", "Kiểm kho", a, b, true) + card("kk-b", "Đóng thùng", "Làm như bình thường", "", false) + "</div>";
}
function vList() {
  var g = groups(), t = g.filter(function (x) { return x.n; }), d = g.filter(function (x) { return !x.n; }), h = "<div class='body' data-v='kk-ke'>";
  if (!t.length) h += "<div class='big'>✓</div><h1 class='c'>Đã đếm xong phần của bạn</h1><p class='mu c' style='margin:8px 0 16px'>" + nf(lines().length) + " dòng. Cần sửa số nào thì quét lại kệ đó.</p>"; else h += "<div class='wait'>Quét mã kệ</div>";
  return h + t.slice(0, 80).map(function (x, i) { return row("Kệ " + x.loc, x.re ? "kiểm lại " + x.re + " mã" : i ? "" : "đi kệ này trước", x.n + " mã", "data-l='" + esc(x.loc) + "'"); }).join("") + (t.length > 80 ? "<p class='mu c' style='padding:10px'>Còn " + (t.length - 80) + " kệ nữa</p>" : "") +
    d.slice(-20).reverse().map(function (x) { return row("Kệ " + x.loc, "đã đếm ✓", "", "data-l='" + esc(x.loc) + "'", true); }).join("") + "</div><div class='foot'><button class='btn' id='kk-b'>Sang đóng thùng</button></div>";
}
var extraHere = function () { return W.extra.filter(function (x) { return D.shelves(x.loc).some(function (s) { return at.keys.indexOf(D.flat(s)) >= 0; }); }); };
function vShelf() {
  var l = here(), t = l.filter(function (x) { return !isDone(x); }), g = groups().filter(function (x) { return x.n; }), nx = g.filter(function (x) { return !D.shelves(x.loc).some(function (s) { return at.keys.indexOf(D.flat(s)) >= 0; }); })[0], h = "<div class='body' data-v='kk-ma'>" + okBox("Kệ", at.name);
  if (left) return h + "<p style='font-size:20px;margin:14px 0 6px'>Kệ này còn <b>" + t.length + " mã</b> chưa đếm</p>" + t.map(function (x) { return row(x.sku, "chưa đếm", "", "data-c='" + key(x) + "'"); }).join("") + "<p class='mu' style='margin-top:12px'>Tìm kỹ trên kệ. Thấy thì quét mã, không thấy thì ghi 0.</p></div><div class='foot'><button class='btn pk' id='kk-0'>Không thấy " + (t.length > 1 ? "cả " + t.length + " mã" : "hàng") + ", ghi 0</button><button class='btn' id='kk-n'>Quét kệ khác</button></div>";
  h += t.length ? "<div class='wait' style='padding:16px 8px'>Quét SKU</div><p class='mu c' style='margin-top:6px'>Không quét được thì bấm vào tên mã</p>" : "<div class='wait' style='padding:16px 8px'>" + (l.length ? "Kệ xong, quét kệ tiếp" : "Quét hàng có trên kệ") + "</div>" + (nx && l.length ? "<p class='c' style='margin-top:8px;font-size:19px'>Kệ tiếp <b>" + esc(nx.loc) + "</b></p>" : "") + (l.length ? "<p class='mu c' style='margin-top:6px'>Trên kệ còn hàng khác thì cứ quét hàng đó</p>" : "");
  return h + t.map(function (x) { return row(x.sku, x.re ? "kiểm lại" : "", "", "data-c='" + key(x) + "'"); }).join("") + l.filter(isDone).map(function (x) { return row(x.sku, "đã đếm ✓", nf(x.got), "data-c='" + key(x) + "'", true); }).join("") +
    extraHere().map(function (x) { return row(x.sku, "ghi thêm, hệ thống không ghi", nf(x.qty), "data-g='" + x.uid + "'", true); }).join("") + "</div><div class='foot'>" + (t.length ? "<button class='btn' id='kk-h'>Kệ hết hàng, còn " + t.length + " mã chưa đếm</button>" : "") + "<button class='btn' id='kk-n'>Danh sách kệ</button></div>";
}
function vCount() {
  var l = cur.k && byKey(cur.k), h = "<div class='body' data-v='kk-so' style='padding-bottom:4px'>", n = qty === "" ? "" : nf(qty) + " cái";
  if (!l) h += "<div class='res o' style='padding:10px'><b style='font-size:24px'>" + esc(cur.sku) + "</b>hệ thống không ghi ở kệ này</div>" + okBox("Kệ", at.name);
  else if (first != null) h += "<div class='res o' style='padding:8px'><b style='font-size:26px'>Đếm lại lần nữa</b>số vừa gõ khác hệ thống</div><p class='c' style='overflow-wrap:anywhere'>Kệ <b>" + esc(at.name) + "</b> · <b>" + esc(l.sku) + "</b></p>";
  else h += okBox("Kệ", at.name) + okBox("SKU", l.sku);
  return h + "<p class='mu c'>" + (first != null ? "Lần 1: " + nf(first) + " cái. Lần 2:" : l && isDone(l) ? "Đã lưu " + nf(l.got) + " cái. Gõ số mới để thay" : "Đếm được bao nhiêu cái?") + "</p><div class='inp" + (qty === "" ? " e" : "") + "'>" + (qty === "" ? "Gõ số" : nf(qty)) + "</div>" + P.keys() + "</div><div class='foot'><button class='btn pk' id='kk-s'>" + (!l ? "Ghi " + (n || "số") + " ở kệ này" : (first != null ? "Chốt " : "Lưu ") + (n || "số đếm")) + "</button><button class='btn' id='kk-x'>" + (l ? "Quay lại" : "Quét nhầm, bỏ qua") + "</button></div>";
}
function draw() {
  if (!on || !W) return; if (left && !here().some(function (l) { return !isDone(l); })) left = false; save();
  var n = lines().length, d = n - todo().length, h = "<div class='top'><b>" + esc(P.me().name) + "</b>" + (mode === "chon" ? "<button class='tag' id='kk-o'>Đổi người</button>" : "<span class='tag o'>Kiểm kho · " + nf(d) + "/" + nf(n) + "</span>") + "</div>" + P.net();
  h += mode === "chon" ? vPick() : cur ? vCount() : at ? vShelf() : vList();
  var o = $("view").querySelector(".body"), y = o ? [o.dataset.v, o.scrollTop] : null; $("view").innerHTML = h; var b = $("view").querySelector(".body"); if (y && y[0] === b.dataset.v) b.scrollTop = y[1];
  var f = function (id, fn) { if ($(id)) $(id).onclick = fn; };
  f("kk-o", P.logout); f("kk-a", function () { go("dem"); }); f("kk-b", function () { off(); P.pack(); }); f("rf", P.showRefused);
  f("kk-s", keep); f("kk-x", function () { cur = null; qty = ""; first = null; draw(); }); f("kk-0", zero); f("kk-h", function () { left = true; draw(); }); f("kk-n", function () { at = null; left = false; draw(); });
  P.each("[data-k]", function (x) { x.onclick = function () { press(x.dataset.k); }; });
  P.each("[data-l]", function (x) { x.onclick = function () { at = stand(x.dataset.l); draw(); }; });
  P.each("[data-c]", function (x) { x.onclick = function () { open(byKey(x.dataset.c)); }; });
  P.each("[data-g]", function (x) { x.onclick = function () { var e = W.extra.filter(function (y) { return y.uid === x.dataset.g; })[0]; P.ask("Bỏ dòng ghi thêm?", e.sku + ": " + nf(e.qty) + " cái ở kệ " + e.loc, "Bỏ dòng này", function () { P.closeLayer(); push({ ky: e.ky, type: "go", ref: e.uid }, e.sku); W.extra = W.extra.filter(function (y) { return y !== e; }); draw(); }); }; });
  P.focus();
}
return { load: load, enter: enter, off: off, drop: drop, draw: draw, got: got, press: press, on: function () { return on; }, busy: function () { return on && qty !== ""; }, typing: function () { return on && !!cur; }, left: function () { return todo().length; },
  want: function () { var d = P.LS.get("kk-d", null); return !!(d && P.me() && String(d.by).split("|")[0] === P.me().id); }, open: function () { go("dem"); }, undo: function (o) { if (o.line) { delete mine[o.ky + ":" + o.line]; var l = byKey(o.ky + ":" + o.line); if (l) l.got = null; } } };
};
