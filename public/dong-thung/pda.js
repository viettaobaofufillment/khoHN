/* Màn hình PDA đóng thùng. Hai ô nhập thật ở đầu trang: SKU (hoặc kệ) ở trên, mã thùng ở dưới. Máy quét gõ mã vào ô đang có con trỏ;
   quét ở ô nào cũng nhận đủ mọi loại mã, có hoặc không có phím Enter ở cuối đều được.
   Luồng: quét SKU → trang tự chọn kệ đầu tiên còn hàng, đếm, gõ số, bỏ vào thùng (không phải quét kệ; lấy ở kệ khác thì quét hoặc bấm kệ đó) → thùng đầy thì đóng, nhập kích thước, mở thùng kế tiếp →
   hết kệ thì mã đó đủ, thiếu (báo thiếu) hoặc thừa (mang ra khu hàng thừa). Quét SKU chưa ai làm là nhận luôn mã đó;
   mỗi người giữ một mã, xong, báo thiếu hoặc trả lại rồi mới nhận mã khác. Mã 2 người cùng làm thì quản lý thêm người.
   Bỏ hàng / bỏ ra / đóng thùng / báo thừa thiếu được ghi vào hàng chờ trong máy rồi mới gửi, nên mất mạng ngắn không mất số.
   Riêng MỞ THÙNG phải có mạng, vì máy chủ cấp số thùng và xác nhận chưa ai dùng số đó.
   Quét tem thùng đã đóng thì chọn: thêm / bớt hàng (mở lại thùng), nhập kích thước (thùng vẫn đóng), hoặc gộp sang thùng khác.
   Đóng thùng xong thì máy chủ đưa tem vào hàng chờ, trạm in (/nx/?tram=1) tự in.
   Quét thẻ xong thì chọn việc: Đóng thùng, Xếp xe hoặc Kiểm kê, các phần tách riêng. Tải lại trang vẫn ở đúng việc đang làm; quét lại thẻ của mình hoặc bấm “Đổi việc” để chọn lại.
   Kiểm kê nằm ở kiem.js: đang kiểm kê thì mã quét và màn hình do file đó giữ.
   Xếp xe: chọn xe rồi quét tem từng kiện, quét sót thì tích tay. Lần quét cũng nằm trong hàng chờ như trên nên mất mạng vẫn quét được. */
(function () {
"use strict";
var API = "/api/nx/pack/", $ = function (id) { return document.getElementById(id); }, D = window.DT;
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
var nf = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
var LS = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } } };
var uid = function () { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); };
var token = LS.get("dt-token", null), me = LS.get("dt-me", null), queue = LS.get("dt-q", []), refused = LS.get("dt-bad", []);
var job = null, lines = [], users = {}, evs = [], seq = 0, S = null, read = null, net = true, busy = false;
var UI = 14;         // số bản của trang, giống UI trong lib/dongthung.js
var sku = null;      // mã đang nhặt
var line = null;     // dòng kệ đang đếm (id)
var shelf = "";      // mã kệ vừa quét
var qty = "", byScan = false, skuAt = 0, showBox = false, opening = null, summary = null, sumAt = 0, newUid = null, seek = false, last = null, sending = false;
var odd = null;      // kệ hệ thống không ghi, đang chờ quét thử một cái: {loc, sku}
var taken = null, ownRev = 0;   // mã vừa quét mà người khác đang làm; số bản của đợt lúc vừa nhận mã
var size = null;     // đang nhập kích thước: {d: ["", "", ""], i: ô đang gõ}. Có thêm no = nhập cho thùng no đã đóng, không có = để đóng thùng đang mở
var num = null;      // đang gõ số cái lấy ra khỏi thùng: {line, q}
var mg = null;       // đang gộp thùng: {from, to, uid}; to = 0 là đang chờ quét thùng nhận
var bx = false;      // đã bấm "Quét mã thùng", đang chờ quét tem của thùng đã đóng
var ent = null;      // đang nhập hàng có sẵn trong thùng cũ thiếu thông tin (b.free): {sku, line, loc, q, scan}; line = 0 là đang chọn kệ, -1 là không rõ kệ
var saved = null;    // vừa xong việc với thùng đã đóng, để báo ở màn hình chính: {no} lưu kích thước, {no, from} gộp thùng
var work = LS.get("dt-work", null);   // đang làm việc gì: "chon" = màn hình chọn việc, "dong" = đóng thùng, "xe" = xếp xe, "kiem" = kiểm kê (kiem.js)
var setWork = function (w) { work = w; LS.set("dt-work", w); tr = w === "xe" ? { k: 0 } : null; };
var tr = null;       // đang xếp xe: {k: số xe, 0 = đang chọn xe; pick: kiện đang tích tay {số kiện: 1} hoặc null; last: kiện vừa quét {no, again}; bad: các kiện máy chủ không nhận}
var reset = function () { tr = null; sku = null; line = null; qty = ""; byScan = false; showBox = false; size = null; seek = false; last = null; summary = null; taken = null; num = null; mg = null; saved = null; bx = false; ent = null; };

/* ---------- Mạng ---------- */
function call(act, body, api) {
  var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
  return fetch((api || API) + act, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-pack-token": token || "" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: ctl ? ctl.signal : undefined })
    .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
    .then(function (x) { clearTimeout(t); if (x.r.ok) { net = true; return x.j; }
      var e = new Error(x.j && x.j.error ? x.j.error.message : "Máy chủ báo lỗi " + x.r.status); e.status = x.r.status; e.code = x.j && x.j.error ? x.j.error.code : ""; e.final = !!(x.j && x.j.error) && x.r.status >= 400 && x.r.status < 500 && x.r.status !== 429; throw e; },
    function (e) { clearTimeout(t); net = false; e.offline = true; throw e; });
}
function take(j) { if (!j || !j.ev) return; j.ev.forEach(function (e) { if (e.seq > seq) { evs.push(e); seq = e.seq; } }); }
function refold() { S = D.fold(lines, evs.concat(queue.filter(function (q) { return job && q.job === job.id && !evs.some(function (e) { return e.uid === q.uid; }); }).reduce(function (a, q) { a.push({ uid: q.uid, at: q.cat, user: me.id, type: q.type, box: q.box, line: q.line, qty: q.type === "void" ? -q.vq : q.type === "close" ? q.n : q.qty, ref: q.ref, note: q.d ? JSON.stringify({ d: q.d }) : q.nk ? "nk" : q.hand ? "tay" : q.note });
  // hai thao tác mà máy chủ ghi thành hai dòng: lấy ra một phần, và lưu kích thước kèm in tem
  if (q.keep) a.push({ uid: q.uid + ".1", at: q.cat, user: q.own, type: "put", box: q.box, line: q.line, qty: q.keep, note: q.onk ? "nk" : undefined }); if (q.print) a.push({ uid: q.uid + ".1", at: q.cat, user: me.id, type: "reprint", box: q.box }); return a; }, []))); }
function saveQ() { if (!LS.set("dt-q", queue)) alertBox("Máy hết bộ nhớ", "Không lưu được số vừa nhập. Báo quản lý trước khi làm tiếp."); LS.set("dt-bad", refused); }
function push(o, more) { o.uid = o.uid || uid(); o.job = job.id; o.by = me.id; o.cat = new Date().toISOString(); queue.push(o); if (more) return o.uid; saveQ(); refold(); flush(); return o.uid; }
var flushing = null;
function flush() {
  if (flushing) return flushing;
  var step = function () {
    if (!queue.length || !token) return Promise.resolve(true);
    var q = queue[0];
    return call("op", { uid: q.uid, job: q.job, type: q.type, box: q.box, line: q.line, qty: q.qty, ref: q.ref, n: q.n, d: q.d, keep: q.keep, print: q.print, nk: q.nk, from: q.from, hand: q.hand, loc: q.loc, code: q.code, after: job && q.job === job.id ? seq : 1e15 }).then(function (j) {
      if (job && q.job === job.id) take(j); queue.shift(); saveQ(); return step();
    }, function (e) {
      if (e.status === 401) { expired(); return false; }
      if (!e.final) return false;       // mất mạng hoặc máy chủ bận: giữ nguyên, lát gửi lại
      // máy chủ từ chối hẳn: bỏ luôn các thao tác sau của cùng thùng để không đóng thùng với số thiếu
      var out = queue.filter(function (x, i) { return i === 0 || (q.box != null && x.box === q.box && x.job === q.job); });
      queue = queue.filter(function (x) { return out.indexOf(x) < 0; });
      out.forEach(function (x) { var l = lines.filter(function (y) { return y.id === x.line; })[0]; refused.push({ uid: x.uid, type: x.type, box: x.box, qty: x.qty, sku: l ? l.sku : "", why: e.message }); });
      saveQ(); return step();
    });
  };
  flushing = step().then(function (ok) { flushing = null; refold(); draw(); loadBad(); return ok; }, function (e) { flushing = null; throw e; });
  return flushing;
}
var asked = 0;
function poll() {
  asked = Date.now(); if (token && !document.hidden) KIEM.tick(); if (!token || !job || document.hidden || KIEM.on()) return Promise.resolve();   // đang kiểm kê thì không hỏi đợt xuất
  return flush().then(function () { return token && job ? call("ev?job=" + job.id + "&after=" + seq) : null; }).then(function (j) { if (!j) return; take(j);
    if (j.status !== "mo") { job = null; return start(); }
    if (renew(j.ui)) return;
    if (j.rev !== job.rev || redo) return loadJob(job.id); refold(); draw(); }).catch(function (e) { if (e.status === 401) expired(); else draw(); });
}
/* Máy chủ đã có bản mới: tự tải lại lúc tay đang rảnh (không đếm dở, không nhập cỡ thùng, đã gửi hết), chờ 3 phút mới thử lại nếu vẫn ra trang cũ */
function renew(v) {
  if (!(v > UI) || queue.length || KIEM.pending() || KIEM.busy() || qty !== "" || size || num || mg || ent || tr && tr.pick || opening || sending || openLayer || Date.now() - (LS.get("dt-re") || 0) < 180000) return false;
  LS.set("dt-re", Date.now()); location.reload(); return true;
}
/* Máy chủ tự báo khi có máy khác ghi (/tin.js), kèm luôn dòng mới nên không phải hỏi. Rớt đường dây thì tự hỏi định kỳ như cũ. */
var wire = window.KhoTin ? KhoTin("nx/pack/live", function () { return token ? KhoTin.code("t", token) : null; }, news, function () { if (job) poll(); }) : { on: false, kick: function () {} };
var ahead = [], gapT = 0, soonT = 0, touched = 0;
["pointerdown", "touchstart", "keydown", "input"].forEach(function (k) { document.addEventListener(k, function () { touched = Date.now(); }, true); });
function soon() {   // gom nhiều tin thành một lần vẽ, và chờ tay rời màn hình: vẽ lại đúng lúc đang bấm thì mất lần bấm đó
  if (soonT) return; var go = function () { var w = (inp.value ? 1800 : 700) - (Date.now() - touched); if (w > 0) { soonT = setTimeout(go, w); return; } soonT = 0; if (!token || !job || !S) return; refold(); if (KIEM.on()) return; still(); draw(); };
  soonT = setTimeout(go, tr ? 300 : 1500);
}
function catchUp() { clearTimeout(gapT); gapT = setTimeout(poll, 500 + Math.random() * 1500); }   // thiếu tin: hỏi lại, mỗi máy lệch nhau một chút
function news(m) {
  if (!token || !m) return; if (KIEM.on()) return; if (m.moi && !job) return start(); if (!job || m.job !== job.id) return;
  if (m.again || m.ask) return m.again ? soonLoad() : catchUp();
  if (m.ev) { ahead.push(m); var n; do { n = ahead.length; ahead = ahead.filter(function (x) { if (x.from > seq) return true; take(x); return false; }); } while (ahead.length < n && ahead.length); if (ahead.length > 50) ahead = []; if (ahead.length) catchUp(); soon(); }
  if (m.rev > job.rev) {
    if (m.prev !== job.rev || m.status !== "mo" || Object.keys(m.data.own || {}).some(function (k) { return m.data.own[k].some(function (u) { return !users[u]; }); })) return soonLoad();   // có người mới hoặc nhảy bản: tải lại đợt
    for (var k in m.data) job[k] = m.data[k]; job.rev = m.rev; soon();
  }
}
var loadT = 0; function soonLoad() { clearTimeout(loadT); loadT = setTimeout(poll, 300 + Math.random() * 1200); redo = true; }
var redo = false;   // đợt có thay đổi phải tải lại dù số bản không lệch
setInterval(function () { if (Date.now() - asked >= (wire.on ? 118000 : 28000)) poll(); }, 5000);
setInterval(function () { if (tr && !queue.length && !wire.on) poll(); }, 8000);   // đang xếp xe: cập nhật số các máy khác vừa quét
setInterval(function () { if (queue.length || KIEM.pending() || !net) poll(); }, 4000);
setInterval(function () { var b = summary && S && S.boxes.get(summary); if (b && !b.printed && !queue.length && net && !wire.on && Date.now() - sumAt < 180000) poll(); }, 3000);   // chờ xem máy in đã nhận tem chưa
document.addEventListener("visibilitychange", function () { if (!document.hidden) { poll(); focus(); } });
window.addEventListener("online", poll);

/* ---------- Âm báo ---------- */
var ac = null; function sound(ok) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); (ok ? [[1200, 0, .09]] : [[220, 0, .22], [180, .27, .3]]).forEach(function (n) { var o = ac.createOscillator(), g = ac.createGain(); o.type = ok ? "sine" : "square"; o.frequency.value = n[0]; g.gain.value = ok ? .25 : .35; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + n[1]); o.stop(ac.currentTime + n[1] + n[2]); }); } catch (_) {} if (!ok && navigator.vibrate) navigator.vibrate([150, 80, 150]); }

/* ---------- Ô nhận mã ----------
   Trang chỉ có MỘT ô chữ thật (#scan), đặt con trỏ một lần lúc mở trang rồi không rời nữa. Hai hàng trên màn hình là hình vẽ, ô thật nằm đè lên hàng đang chờ quét.
   Hai điều đã gặp trên PDA của kho, đừng làm ngược:
   - Chặn bàn phím bằng inputmode="none" hay virtualkeyboardpolicy là chặn luôn mã quét, vì máy đẩy mã qua bộ gõ (máy bíp mà ô trống, 26/12 và 30/12).
   - Cho con trỏ rời ô rồi vào lại, chuyển sang ô khác, hoặc để Android nhận cú chạm lúc con trỏ đang trong ô, là bàn phím bật lên che màn hình (30/12). */
var inp = $("scan"), bars = $("bars"), tm = 0, inAt = 0, slow = false, cur = 1, pick2 = false, later = [], hitT = 0, hitE = 0, now1 = "", now2 = "";   // cur: hàng đang chờ quét, 1 trên 2 dưới; now1: mã đang làm, hiện sẵn ở hàng trên
var rows = [0, { f: $("f1"), g: $("g1") }, { f: $("f2"), g: $("g2") }];
(function () {
  if ($("kb")) $("kb").remove(); LS.set("dt-kb", null); if ($("scanb")) $("scanb").remove();
  [1, 2].forEach(function (n) { var t = document.createElement("i"); rows[n].f.insertBefore(t, rows[n].g); rows[n].t = t; }); bars.appendChild(inp);
  inp.setAttribute("inputmode", "text"); inp.removeAttribute("virtualkeyboardpolicy"); inp.setAttribute("aria-label", "Ô quét mã");
  var c = document.createElement("style"); c.textContent = "#bars{position:relative;-webkit-user-select:none;user-select:none}#bars.mini{position:absolute;left:0;top:0;right:0;width:auto;height:70px;opacity:.01;overflow:hidden;padding:10px 12px 0;pointer-events:none}" +
    "#scan{position:absolute;left:106px;right:84px;top:12px;height:46px;border:0;outline:0;margin:0;padding:0 10px;min-width:0;width:calc(100% - 190px);background:none;font:inherit;font-size:19px;font-weight:700;color:#2d2942;caret-color:#7b61d9;pointer-events:none}#bars.r2 #scan{top:70px}" +
    ".sf i{flex:1;min-width:0;display:flex;align-items:center;font-style:normal;font-size:19px;color:#8a84a0;padding:0 10px;white-space:nowrap;overflow:hidden}.sf.hit i{color:#1f6b50;font-weight:700}";
  document.head.appendChild(c);
})();
var typing = function () { return token && KIEM.on() ? KIEM.typing() : !token || work !== "chon" && (size || !mg && (line || num || ent && ent.line > 0 || ent && ent.line < 0)); };   // đang gõ số: từng phím vào ngay
function focus() { if (document.activeElement !== inp) try { inp.focus({ preventScroll: true }); } catch (_) { inp.focus(); } lamp(); }   // đang ở trong ô thì không làm gì
function lamp() {
  var live = document.activeElement === inp && (!document.hasFocus || document.hasFocus()), hit = Date.now() < hitT; bars.classList.toggle("r2", cur === 2);
  [1, 2].forEach(function (n) { var x = rows[n], me = n === cur, has = n === 1 ? now1 : now2; x.g.hidden = !(slow && me && inp.value); if (n === hitE && hit && !(me && inp.value)) return;
    x.f.className = "sf" + (me ? live ? has ? " hit" : " on" : " off" : has && KIEM.on() ? " hit" : ""); x.t.textContent = me && inp.value ? "" : me && !live ? "Chạm vào đây rồi quét" : has ? has : me ? "Sẵn sàng quét" : ""; });
}
/* Mã vừa vào thì hiện luôn trong ô, để biết trang đã đọc được */
function shown(n, x) { hitT = 0; lamp(); hitE = n; hitT = Date.now() + 1500; rows[n].t.textContent = x; rows[n].f.className = "sf hit"; setTimeout(lamp, 1550); }
function fire(enter) {
  clearTimeout(tm); var v = inp.value; inp.value = ""; slow = false; inAt = 0; lamp();
  var xs = v.split(/[\r\n\t]+/).filter(function (x) { return x.trim(); }); if (xs.length && !bx) { cur = 1; pick2 = false; }
  if (xs.length && !typing() || xs.length && xs[0].length > 4) shown(cur, D.cardOf(xs[0]) ? "Thẻ nhân viên" : xs[xs.length - 1].trim());
  xs.forEach(got); if (enter && !xs.length) got("");
}
/* Đầu quét đẩy cả mã vào trong chớp mắt, người gõ thì chậm: gõ tay chờ bấm "Nhận" hoặc Enter, hoặc đã thành một mã đúng */
function typed() {
  var el = inp, now = Date.now(); clearTimeout(tm); if (el.value.length > 1 && inAt && now - inAt > 120) slow = true; if (!el.value) slow = false; inAt = now; hitT = 0; lamp();
  if (/[\r\n\t]/.test(el.value)) return fire(false);
  tm = setTimeout(function () { if (typing() || !slow && el.value.length > 3) return fire(false); if (!el.value) return; slow = true; lamp();
    tm = setTimeout(function () { if (token && (KIEM.on() ? KIEM.read(el.value).kind !== "unknown" : read && read(el.value).kind !== "unknown")) fire(false); }, 1500); }, 180);
}
inp.addEventListener("input", typed); inp.addEventListener("focus", lamp); inp.addEventListener("blur", function () { setTimeout(lamp, 60); });
inp.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); fire(true); } else if (e.key === "Backspace" && !inp.value && typing() && token) KIEM.on() ? KIEM.press("⌫") : key("⌫"); });
/* Chạm nút: trang tự bấm nút đó và không chuyển cú chạm cho Android, vì con trỏ đang trong ô mà Android nhận cú chạm là nó bật bàn phím. Vuốt cuộn vẫn để máy làm như thường. */
var taps = {}, rolled = 0, held1 = 0;
document.addEventListener("scroll", function () { rolled = Date.now(); }, true);
document.addEventListener("mousedown", function (e) { e.preventDefault(); }, true);
document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
document.addEventListener("touchstart", function (e) {
  var stop = Date.now() - rolled < 90; [].forEach.call(e.changedTouches, function (t) { taps[t.identifier] = { x: t.clientX, y: t.clientY, no: stop }; });
  clearTimeout(held1); if (e.touches.length === 1 && bars.contains(e.target) && !(e.target.closest && e.target.closest("button"))) { var me = taps[e.changedTouches[0].identifier]; held1 = setTimeout(function () { if (!me.no) { me.no = true; me.eat = true; byHand(); } }, 700); }
}, { capture: true, passive: true });
document.addEventListener("touchmove", function (e) { [].forEach.call(e.changedTouches, function (t) { var p = taps[t.identifier]; if (p && Math.abs(t.clientX - p.x) + Math.abs(t.clientY - p.y) > 14) { p.no = true; clearTimeout(held1); } }); }, { capture: true, passive: true });
document.addEventListener("touchcancel", function () { taps = {}; clearTimeout(held1); }, true);
document.addEventListener("touchend", function (e) {
  clearTimeout(held1); var go = []; [].forEach.call(e.changedTouches, function (t) { var p = taps[t.identifier]; delete taps[t.identifier]; if (!p) return; if (p.no) { if (p.eat && e.cancelable) e.preventDefault(); return; } go.push(t); });
  if (!go.length || !e.cancelable) return; e.preventDefault(); go.forEach(function (t) { var x = document.elementFromPoint(t.clientX, t.clientY); x = x && x.closest && x.closest("button") || x; if (x && x.click) x.click(); });
}, { capture: true, passive: false });
/* Giữ tay trên ô: rời ô rồi vào lại để Android bật bàn phím, dành cho tem rách phải gõ tay. Cũng là cách nối lại đầu quét. */
function byHand() { inp.blur(); setTimeout(function () { focus(); }, 160); }
/* Con trỏ lỡ nằm ngoài ô mà mã vẫn tới trang thì đưa vào ô */
document.addEventListener("keydown", function (e) { if (e.target === inp || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); if (inp.value) fire(true); } else if (e.key && e.key.length === 1) { e.preventDefault(); inp.value += e.key; focus(); typed(); } });
document.addEventListener("paste", function (e) { if (e.target === inp) return; var t = e.clipboardData && e.clipboardData.getData("text"); if (t) { e.preventDefault(); inp.value = t; fire(false); } });
$("f1").onclick = function (e) { if (e.target.id === "g1" || KIEM.on() && now1) return; cur = 1; pick2 = false; if (bx) { bx = false; saved = null; draw(); } focus(); };
$("f2").onclick = function (e) { if (e.target.id === "g2") return; if (KIEM.on()) { cur = 2; return focus(); } if (opening || !job || !S) return; var b = mybox(); cur = 2; pick2 = true;
  if (!bx && !size && !mg && !num && !line && !odd && !(b && (b.free || b.reopened || showBox))) { bx = true; sku = null; seek = false; saved = null; taken = null; summary = null; draw(); } focus(); };   // mã đang nhặt vẫn giữ, nằm ở “Mã của bạn”
$("g1").onclick = $("g2").onclick = function () { fire(true); };
document.addEventListener("click", function () { focus(); setTimeout(focus, 0); });
setInterval(focus, 1000); window.addEventListener("focus", focus);
/* Ô nào hiện, đang chờ quét gì. n = 0 giấu ô (vẫn nhận mã), 1 chỉ ô trên, 2 cả hai ô */
function showBars(n, label) { bars.className = n ? "" : "mini";
  $("f2").hidden = n < 2; label = label || "SKU"; if ($("l1").textContent !== label) { $("l1").textContent = label; hitT = 0; } if (n < 2) pick2 = false; if (!bx && !pick2) cur = 1; if (bx && n > 1) cur = 2; bars.classList.toggle("r2", cur === 2); }
/* Kiểm kê: ô trên là kệ, ô dưới là SKU. Quét ở ô nào cũng nhận đủ cả hai loại mã */
function kkBars(loc, s, hien) { now1 = loc; now2 = s; showBars(hien ? loc ? 2 : 1 : 0, "Mã kệ"); $("bx").textContent = "SKU"; pick2 = false; cur = loc && hien ? 2 : 1; hitT = 0; lamp(); }
function setBars(b) {
  now2 = ""; $("bx").textContent = "Mã thùng";
  var add = b && (b.free || b.reopened); now1 = size || num || mg || summary ? "" : add ? ent && ent.line ? ent.sku : "" : line || odd ? sku || "" : "";
  if (work === "chon") { now1 = ""; return showBars(0); }
  if (tr) { now1 = ""; return tr.k && !tr.pick ? showBars(1, "Mã kiện") : showBars(0); }
  if (size || num) showBars(0); else if (mg) showBars(1, "Thùng nhận"); else if (add) ent ? showBars(1, ent.line ? "SKU" : "Mã kệ") : showBars(2);
  else if (summary || bx || b && showBox) showBars(2); else if (line || odd) showBars(1); else showBars(2);
}
/* Quét lúc trang đang gửi: giữ mã lại, gửi xong thì xử lý tiếp, không bỏ mã nào */
function keepScan(raw) { if (String(raw).trim().length < 4) return; if (later.length < 30) later.push({ raw: raw, at: Date.now() }); }
function runLater() {
  if (!later.length || opening || sending || L.wait || token && !S) return; if (openLayer) { later = []; return; }
  var x = later.shift(); if (Date.now() - x.at > 15000) return runLater(); skuAt = 0; got(x.raw); if (later.length) setTimeout(runLater, 0);
}

/* ---------- Xử lý mã quét ---------- */
var mybox = function () { var r = null; if (S) S.boxes.forEach(function (b) { if (b.status === "open" && b.user === me.id) r = b; }); return r; };
var lineOf = function (id) { return S.lines.get(id); }, K = function (x) { return S.skus.get(x || sku); };
var shared = function (x) { return D.owners(job, x).length > 1; }, isMine = function (x) { return D.owners(job, x).indexOf(me.id) >= 0; };
var openLayer = null, scanAt = 0;
function got(raw) {
  var cd = D.cardOf(raw); if (cd) return card(cd);
  if (!token) return pinType(raw);
  if (KIEM.on()) return KIEM.got(raw);
  if (!job || !S || opening || sending) return keepScan(raw);
  var c = D.clean(raw), i;
  if (work === "chon" && !openLayer) return c ? err("Chọn việc trước", "Bấm “Đóng thùng”, “Xếp xe” hoặc “Kiểm kê” rồi mới quét.") : undefined;
  if ((size || !mg && (line || num || ent && ent.line)) && openLayer !== "ask" && openLayer !== "box" && /^\d{0,4}$/.test(c)) { if (c === "") return Date.now() - scanAt < 500 ? undefined : size ? saveSize() : num ? numGo() : ent ? entGo() : confirmQty(); for (i = 0; i < c.length; i++) key(c[i]); return; }   // phím số trên PDA
  if (c === "") return;
  scanAt = Date.now();   // Enter đến trễ ngay sau mã quét không được tính là phím xác nhận
  if (openLayer === "ask" || openLayer === "stop") { toast("Trả lời câu hỏi trên màn hình trước", true); return sound(false); }      // đang chờ trả lời câu hỏi: chưa nhận mã
  var sm = summary; closeLayer(); taken = null; saved = null;
  if (num && num.q) return err("Đang lấy hàng ra", "Đang gõ lấy ra " + num.q + " cái.\nBấm xong hoặc quay lại rồi mới quét tiếp.");
  num = null;
  var r = read(raw), b = mybox();
  if (tr) return gotLoad(r);
  if (r.kind === "box") return ent && ent.q ? entBusy() : gotBox(r.no, b, sm);
  if (r.kind === "otherbox") return err("Tem của đơn khác", "Vừa quét " + r.code + "\nĐợt này có mã phiếu " + job.ord);
  if (size) return err("Đang nhập kích thước", "Nhập xong kích thước thùng " + (size.no || b.no) + " rồi mới quét tiếp.");
  if (mg) return err("Đang gộp thùng " + mg.from, "Quét mã trên thùng nhận, hoặc bấm “Quay lại” để thôi gộp.");
  if (b && (b.free || b.reopened)) return gotEnt(r);   // thùng cũ, thùng mở lại: SKU nào cũng thêm được, không phải nhận mã
  if (bx) { if (r.kind !== "sku") return err("Đây không phải mã thùng", "Vừa quét " + r.code + "\nQuét mã trên tem của thùng đã đóng."); bx = false; }
  if (line && qty !== "" && !(r.kind === "sku" && r.sku === sku)) return err("Chưa bỏ vào thùng", sku + ": đang gõ " + qty + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước khi quét mã khác.");
  if (odd && r.kind !== "loc") return r.kind === "sku" && r.sku === odd.sku ? takeHere() : layerErr("Sai SKU", "Vừa quét\n" + r.code + "\n\nĐang nhặt\n" + odd.sku + "\n\nChưa cộng gì vào thùng.", [["Quét lại", "", function () { closeLayer(); draw(); }], ["Hàng để sai kệ, báo quản lý", "bad", function () { var l = odd.loc; odd = null; report(l, r.code); }]]);
  odd = null;
  if (r.kind === "loc") return gotShelf(r);
  if (r.kind === "sku") {
    if (r.sku !== sku) return sku && !K().done ? other(r.sku) : pick(r.sku);
    summary = null; showBox = false;
    if (!line) { nextShelf(); skuAt = Date.now(); sound(true); return draw(); }
    if (Date.now() - skuAt < 250) return;
    skuAt = Date.now(); qty = String(+qty + 1); byScan = true; sound(true); return draw();   // quét từng cái
  }
  if (line) return wrong(r.code);
  err("Mã không có trong đợt này", "Vừa quét " + r.code);
}
/* Chọn mã để nhặt: mã của mình thì làm luôn, mã chưa ai làm thì nhận, mã của người khác thì báo tên */
function pick(x) {
  var k = K(x), b = mybox(), only = shared(x) ? x : null; taken = null;
  if (k.done) return err(k.need ? "Mã này đã xong" : "Kiện đã đánh dấu, bỏ qua", x + (k.need ? "\nĐã nhặt " + nf(k.got) + (k.lack ? ", đã báo thiếu " + nf(k.left) : "") + "." : "\nHàng đã đóng hết trong thùng " + D.ranges(k.oldBoxes) + "."));
  if (b && b.only !== only && b.items.size) return layerErr("Đóng thùng " + b.no + " trước", only ? x + " có nhiều người cùng làm nên dùng thùng riêng, không bỏ chung với mã khác." : "Thùng " + b.no + " chỉ dành cho mã làm chung " + b.only + ".", [["Đóng thùng " + b.no, "pk", function () { closeLayer(); startClose(b); }], ["Quay lại", "", function () { closeLayer(); draw(); }]]);
  if (!isMine(x)) return claim(x);
  sku = x; line = null; qty = ""; byScan = false; seek = false; summary = null; showBox = false; last = null; sound(true);
  if (k.left) nextShelf();
  if (b && b.only !== only) { push({ type: "cancel", box: b.no }); b = null; }
  if (b) return draw(); openBox();
}
function busyBy(x) { sku = null; line = null; qty = ""; summary = null; showBox = false; taken = x; sound(false); draw(); }
/* Nhận mã, trả mã: máy chủ quyết định ai quét trước, nên phải có mạng. Gửi hết số đang chờ trước, để máy chủ biết mã cũ đã xong. */
function hold(x, off) {
  opening = { text: off ? "Đang trả mã…" : "Đang nhận mã…" }; summary = null; showBox = false; draw();
  return flush().then(function (ok) { if (!ok) throw new Error("mạng"); return call("claim", { job: job.id, sku: x, off: off ? 1 : undefined }); })
    .then(function (j) { opening = null; if (!job) return false; if (j.rev >= job.rev) { job.own = j.own; ownRev = j.rev; if (j.rev === job.rev + 1) job.rev = j.rev; } return true; }, function (e) { opening = null; throw e; });
}
function claim(x) {
  var h = myList().todo[0], o = D.owners(job, x).length;   // danh sách trong máy có thể trễ nửa phút, nên có người hay chưa thì hỏi máy chủ
  if (h && o) return busyBy(x);
  if (h) return layerErr("Làm xong mã đang giữ đã", "Bạn đang giữ " + h.sku + ", còn " + nf(h.left) + " cái.\nNhặt đủ, báo thiếu hoặc trả lại mã đó rồi mới nhận mã khác.", [["Làm tiếp " + h.sku, "pk", function () { closeLayer(); pick(h.sku); }], ["Quay lại", "", function () { closeLayer(); draw(); }]]);
  hold(x).then(function (ok) { if (!ok) return; toast("Đã nhận mã " + x); pick(x); }, function (e) {
    if (e.status === 401) return expired();
    if (!e.final) { if (o) busyBy(x); else err("Mất mạng", "Chưa nhận được mã " + x + ".\nTới chỗ có wifi rồi quét lại."); return poll(); }
    var show = function () { if (!job) return; e.code === "taken" && D.owners(job, x).length ? busyBy(x) : err("Chưa nhận được mã", x + "\n" + e.message); };
    loadJob(job.id).then(show, show); });
}
function giveBack() {
  var x = sku, k = K(), b = mybox(); if (line && qty !== "") return err("Chưa bỏ vào thùng", sku + ": đang gõ " + qty + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước khi trả mã.");
  ask("Trả lại mã này?", x + ", còn " + nf(k.left) + " cái.\nNgười khác sẽ nhận được mã này." + (k.got ? " Số đã nhặt vẫn giữ nguyên trong thùng." : ""), "Trả lại mã", function () { closeLayer();
    hold(x, true).then(function (ok) { if (!ok) return; sku = null; line = null; qty = ""; seek = false; b = mybox(); if (b && !b.items.size) push({ type: "cancel", box: b.no }); sound(true); toast("Đã trả lại mã " + x); draw(); },
      function (e) { if (e.status === 401) return expired(); err(e.final ? "Chưa trả được mã" : "Mất mạng", e.final ? e.message : "Chưa trả lại được mã. Tới chỗ có wifi rồi bấm lại."); poll(); }); });
}
/* Tự chọn kệ: kệ đầu còn hàng, hết thì kệ còn thiếu nhiều nhất */
function nextShelf() {
  var k = K(), ls = k.ids.map(lineOf), l = k.todo.map(lineOf).sort(cmp)[0] || ls.sort(function (a, b) { return (b.need - b.got) - (a.need - a.got); })[0];
  stand(l.id); shelf = D.shelves(l.loc)[0] || l.loc;
}
/* Số gõ vào là của cả mã: chia vào kệ đang chọn trước, rồi các kệ chưa báo hết, rồi kệ đã báo hết. Kệ ngoài hệ thống thì ghi hết ở kệ đó. */
function spread(x, first, n) {
  if (!first.qty) return [[first.id, n]];
  var o = [], all = K(x).ids.map(lineOf).sort(cmp), put1 = function (l, c) { var h = o.filter(function (p) { return p[0] === l.id; })[0]; if (h) h[1] += c; else o.push([l.id, c]); };
  [first].concat(all.filter(function (l) { return l !== first && !l.short; }), all.filter(function (l) { return l !== first && l.short; })).forEach(function (l) { var c = Math.min(n, Math.max(0, l.need - l.got - l.extra)); if (c) { put1(l, c); n -= c; } });
  if (n) put1(first, n); return o;
}
var stand = function (id, at) { line = id; shelf = at || lineOf(id).loc; qty = ""; byScan = false; showBox = false; summary = null; };
function gotShelf(r) {
  if (!sku) return err("Quét SKU trước", "Vừa quét kệ " + r.loc + ".\nQuét SKU để biết mã đó nằm ở những kệ nào.");
  var id = r.ids.filter(function (i) { return lineOf(i).sku === sku; })[0];
  if (id) { stand(id, r.loc); sound(true); return draw(); }
  var loc = r.loc, x = sku;
  sound(false);
  layer("odd", "<div class='res o'><b style='font-size:30px'>Kệ " + esc(loc) + "</b>hệ thống không ghi có mã này</div><p class='c' style='margin:14px 0 10px;font-size:18px'>Đang nhặt <b>" + esc(x) + "</b></p><p class='mu'>Hệ thống ghi ở</p>" + K().ids.map(lineOf).filter(function (l) { return l.need || l.got; }).sort(cmp).slice(0, 5).map(function (l) { return row(l.loc, D.isDone(l) ? "đã xong ✓" : "", D.left(l), "", D.isDone(l)); }).join("") + "<div class='sp'></div>",
    [["Hàng ở đây thật, lấy ở đây", "pk", function () { closeLayer(); line = null; qty = ""; summary = null; showBox = false; odd = { loc: loc, sku: x }; draw(); }], ["Quét kệ khác", "", function () { closeLayer(); draw(); }]]);
}
/* Quét thử đúng mã rồi mới thêm kệ này vào đợt. Cần mạng để mọi máy cùng thấy kệ mới. */
function takeHere() {
  var o = odd, near = lines.filter(function (l) { return D.shelves(l.loc).indexOf(o.loc) >= 0; })[0]; if (opening) return;
  opening = { text: "Đang ghi kệ…" }; draw();
  flush().then(function (ok) { if (!ok) throw new Error("mạng"); return call("line", { job: job.id, loc: o.loc, sku: o.sku, zone: near ? near.zone : o.loc.split("-")[0] }); }).then(function () { return loadJob(job.id); })
    .then(function () { opening = null; odd = null; if (!job || sku !== o.sku) return draw(); var id = K().ids.filter(function (i) { return lineOf(i).loc === o.loc; })[0]; if (id) { stand(id, o.loc); sound(true); } draw(); },
      function (e) { opening = null; if (e.status === 401) return expired(); err(e.final ? "Chưa lấy được ở kệ này" : "Mất mạng", e.final ? e.message : "Chưa ghi được kệ " + o.loc + ".\nTới chỗ có wifi rồi quét lại SKU."); poll(); });
}
function vOdd() {
  return "<div class='body' data-v='odd'><p class='c' style='font-size:20px;margin:22px 0 16px'>Lấy 1 cái ở kệ <b>" + esc(odd.loc) + "</b></p><div class='wait'>Quét SKU trên hàng</div><p class='mu c' style='margin-top:14px'>Sai mã thì máy báo ngay, chưa cộng gì vào thùng.</p></div><div class='foot'><button class='btn' id='bk'>Quay lại</button><button class='btn' id='on'>Hàng không có mã, báo quản lý</button></div>";
}
/* Đang nhặt dở mã này mà quét ra mã khác: có thể là hàng lẫn trên kệ, nên hỏi chứ không tự chuyển */
function other(x) {
  var loc = line ? shelf : "";
  layerErr("Khác mã đang nhặt", "Vừa quét " + x + "\nĐang nhặt " + sku + ", còn " + nf(K().left) + " cái." + (isMine(x) ? "" : "\nMuốn đổi thì trả lại mã đang nhặt trước."), [["Nhặt tiếp " + sku, "", function () { closeLayer(); draw(); }]].concat(isMine(x) ? [["Chuyển sang " + x, "", function () { closeLayer(); pick(x); }]] : [["Trả lại " + sku, "", function () { closeLayer(); giveBack(); }]]).concat(loc ? [["Hàng để sai kệ, báo quản lý", "bad", function () { report(loc, x); }]] : []));
}
function wrong(code) {
  var loc = shelf, bs = [["Quét lại", "", function () { closeLayer(); draw(); }], ["Hàng để sai kệ, báo quản lý", "bad", function () { report(loc, code); }]];
  layerErr("Sai SKU", "Vừa quét\n" + code + "\n\nĐang nhặt\n" + sku + "\n\nChưa cộng gì vào thùng.", bs);
}
function report(loc, code) { push({ type: "issue", loc: loc, code: code }); closeLayer(); toast("Đã báo quản lý"); draw(); }
function gotBox(no, b, sm) {
  var x = S.boxes.get(no);
  if (size) { var cur = size.no || b.no; if (no === cur) { sound(true); return draw(); }   // quét lại đúng thùng đang nhập: giữ số đã gõ
    if (!size.no || size.d.join("") !== size.was) return err("Đang nhập kích thước", "Nhập xong kích thước thùng " + cur + " rồi mới quét thùng khác."); size = null; }
  if (S.merged.has(no)) return err("Thùng " + no + " đã gộp", "Hàng đã chuyển sang thùng " + D.movedTo(S, no) + ".\nBóc tem " + no + " bỏ đi.");
  if (mg) return mergeTo(no, x);
  if (sm && !b && x) return checkLabel(no, sm);
  if (b && b.no === no) return startClose(b);
  if (x && x.status === "done") return boxMenu(x);
  if (!x && D.blanks(job, S).indexOf(no) >= 0) return enterBox(no);
  err("Đây là tem thùng " + no, (x ? "Thùng " + no + " của " + (users[x.user] || "người khác") + " đang đóng dở.\n" : "Đợt này chưa có thùng " + no + ".\n") + (b ? "Đang đóng thùng " + b.no + "." : "Quét SKU để nhặt tiếp."));
}
/* Quét thử tem vừa dán (không bắt buộc): đúng thùng vừa đóng thì báo đúng, tem thùng khác thì báo nhầm */
function checkLabel(no, mine) {
  var x = S.boxes.get(no); if (no === mine) { sound(true); toast("Đúng tem thùng " + no); return draw(); }
  sound(false); layer("err", "<h2>Nhầm tem</h2><p>Tem vừa quét là <b>thùng " + no + "</b>" + (x.user && x.user !== me.id ? " của " + esc(users[x.user] || "người khác") : "") + ".</p><p>Thùng vừa đóng là <b>" + mine + "</b>. Bóc ra và tìm đúng tem " + mine + ".</p><div class='sp'></div>", [["Quét lại", "", function () { closeLayer(); draw(); }]].concat(x.status === "done" ? [["Không dán nhầm, muốn sửa thùng " + no, "", function () { closeLayer(); summary = null; boxMenu(x); }]] : []));
}
/* Máy chủ tự cấp số. Giữ nguyên mã thao tác khi mất mạng để bấm lại không mở hai thùng. */
function openBox() {
  if (opening) return;
  if (!newUid || evs.some(function (e) { return e.uid === newUid; })) newUid = uid();
  opening = { uid: newUid }; summary = null; showBox = false; draw();
  flush().then(function (ok) { if (!ok) { var e = new Error("mạng"); throw e; } return call("op", { uid: newUid, job: job.id, type: "open", sku: sku || undefined, after: seq }); })
    .then(function (j) { take(j); opening = null; newUid = null; refold(); sound(true); var b = mybox(); if (b) toast("Đã mở thùng " + b.no); if (sku && !line && K().left && K().todo.length) nextShelf(); draw(); poll(); })
    .catch(function (e) { opening = null; if (e.status === 401) return expired();
      if (e.final) { newUid = null; err("Không mở được thùng", e.message); return poll(); }
      err("Mất mạng", "Chưa mở được thùng mới. Tới chỗ có wifi rồi bấm “Mở thùng mới”."); poll(); });
}
/* ---------- Thùng cũ thiếu thông tin (chưa có tem): nhập hàng có sẵn trong thùng rồi in tem ----------
   Hàng đã nằm trong thùng nên không phải nhận mã; mã người khác đang giữ hoặc đã báo thiếu vẫn nhập được. Tổng cả mã không vượt số hệ thống. */
function enterBox(no) {
  var b = mybox(), id = uid(); if (opening) return;
  if (b && b.items.size) return layerErr("Đóng thùng " + b.no + " trước", "Mỗi người chỉ mở một thùng một lúc.", [["Đóng thùng " + b.no, "pk", function () { closeLayer(); startClose(b); }], ["Quay lại", "", function () { closeLayer(); draw(); }]]);
  if (b) push({ type: "cancel", box: b.no });
  opening = { text: "Đang mở thùng " + no + "…" }; draw();
  flush().then(function (ok) { if (!ok) throw new Error("mạng"); return call("op", { uid: id, job: job.id, type: "open", no: no, after: seq }); })
    .then(function (j) { take(j); opening = null; bx = false; refold(); sound(true); draw(); poll(); })
    .catch(function (e) { opening = null; if (e.status === 401) return expired();
      if (e.final) err("Chưa nhập được thùng " + no, e.message); else err("Mất mạng", "Chưa mở được thùng " + no + ".\nTới chỗ có wifi rồi bấm lại."); poll(); });
}
function entBusy() { return err("Chưa bỏ vào thùng", ent.sku + ": đang gõ " + ent.q + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước."); }
function gotEnt(r) {
  if (ent && ent.q && !(r.kind === "sku" && r.sku === ent.sku)) return entBusy();
  if (r.kind === "sku") {
    if (!ent || r.sku !== ent.sku) return entPick(r.sku);
    if (!ent.line || Date.now() - skuAt < 250) return draw();
    skuAt = Date.now(); ent.q = String(+ent.q + 1); ent.scan = true; sound(true); return draw();
  }
  if (r.kind !== "loc") return err("Mã không có trong đợt này", "Vừa quét " + r.code);
  if (!ent) return err("Quét SKU trước", "Vừa quét kệ " + r.loc + ".\nQuét SKU của hàng trong thùng trước.");
  var id = r.ids.filter(function (i) { return lineOf(i).sku === ent.sku; })[0];
  if (!id) return err("Kệ này không có mã đó", "Hệ thống không ghi " + ent.sku + " ở kệ " + r.loc + ".\nQuét kệ khác, hoặc bấm “Không rõ kệ”.");
  ent.line = id; ent.loc = r.loc; sound(true); draw();
}
function entPick(x) {
  if (!mybox().free) return addPick(x);
  var k = K(x), ns = []; S.boxes.forEach(function (b) { b.items.forEach(function (it) { if (lineOf(it.line).sku === x && ns.indexOf(b.no) < 0) ns.push(b.no); }); });
  if (!k.left) return err("Mã này đã đủ số", x + "\nHệ thống có " + nf(k.need + k.old) + " cái, đã nằm hết trong thùng " + D.ranges(ns.sort(function (a, b) { return a - b; })) + ".\nĐếm lại, đúng là còn hàng thì báo quản lý.");
  var ls = entLines(x); ent = { sku: x, line: ls.length === 1 ? ls[0].id : 0, loc: ls.length === 1 ? ls[0].loc : "", q: "", scan: false }; sound(true); draw();
}
/* Thêm hàng vào thùng mở lại: mã mới, mã đang giữ, mã đã báo thiếu hay đã đủ số đều quét được. Đủ số rồi thì số gõ vào là hàng thừa. Chỉ chặn mã người khác đang làm dở. */
function addPick(x) {
  var k = K(x), b = mybox(), only = shared(x) ? x : null, o = D.owners(job, x), ls = entLines(x), fr = ls.filter(entFree); summary = null; showBox = true;
  if (b.only !== only && b.items.size) return err("Không bỏ chung được", only ? x + " có nhiều người cùng làm nên dùng thùng riêng." : "Thùng " + b.no + " chỉ dành cho mã làm chung " + b.only + ".");
  if (o.length && !isMine(x) && !k.done) return err("Có người làm rồi", x + "\n" + o.map(function (u) { return users[u] || "?"; }).join(", ") + " đang làm mã này.");
  var l = fr[0] || ls[0] || lineOf(k.ids[0]); ent = { sku: x, line: l.id, loc: l.loc, q: "", scan: false }; sound(true); draw();
}
var entFree = function (l) { return Math.max(0, l.need - l.got); };
function entLines(x) { return K(x).ids.map(lineOf).filter(function (l) { return l.qty; }).sort(cmp); }
function entGo() {
  var b = mybox(), n = +ent.q, k = K(ent.sku), x = ent, ids = []; if (sending) return; if (!n) { sound(false); return toast("Gõ số lượng trước", true); }
  if (n > k.left && !b.free) { var el = x.line > 0 ? lineOf(x.line) : entLines(x.sku)[0]; return surplus(b, el, k, n, function (ex) { ent = null; put(b, el, k.left, ex); }); }
  if (n > k.left) return err("Nhiều hơn số còn lại", x.sku + "\nHệ thống chỉ còn " + nf(k.left) + " cái chưa vào thùng nào, đang gõ " + nf(n) + ".\nĐếm lại, đúng là có " + nf(n) + " cái thì báo quản lý.");
  if (x.line > 0) (b.free ? [[x.line, n]] : spread(x.sku, lineOf(x.line), n)).forEach(function (p) { ids.push(push({ type: "put", box: b.no, line: p[0], qty: p[1] })); });
  else { var ls = entLines(x.sku).sort(function (p, q) { return entFree(q) - entFree(p); }), parts = [], rest = n;   // không rõ kệ: trừ vào kệ còn nhiều trước, để số từng kệ không bị âm
    ls.forEach(function (l) { var c = Math.min(rest, entFree(l)); if (c) { parts.push([l.id, c]); rest -= c; } }); if (rest) { if (parts.length) parts[0][1] += rest; else parts.push([ls[0].id, rest]); }
    parts.forEach(function (p) { ids.push(push({ type: "put", box: b.no, line: p[0], qty: p[1], nk: 1 })); }); }
  sending = true; draw(); var end = function () { ent = null; sound(true); toast("Thùng " + b.no + ": +" + nf(n) + " " + x.sku); draw(); };
  flush().then(function () { sending = false; var bad = refused.filter(function (r) { return ids.indexOf(r.uid) >= 0; }); if (!bad.length) return end();
    refused = refused.filter(function (r) { return bad.indexOf(r) < 0; }); saveQ(); ent = null; return poll().then(function () { err("Chưa ghi được " + x.sku, bad[0].why + ".\nXem lại số đã nhập trong thùng " + b.no + "."); }); }, function () { sending = false; end(); });
}
/* Quét tem thùng đã đóng: chọn thêm / bớt hàng hay nhập kích thước. Việc nào người này không làm được thì ẩn nút, ghi lý do. */
function boxMenu(x) {
  var by = {}, ks, own = x.user === me.id, dimOk = own || !x.dim, bs = [], why = ""; x.items.forEach(function (it) { var s = lineOf(it.line).sku; by[s] = (by[s] || 0) + it.qty; }); ks = Object.keys(by); sound(true);
  if (own) bs.push(["Thêm / bớt hàng", "pk", function () { closeLayer(); editBox(x); }, "Mở lại thùng, bóc tem cũ"]);
  if (dimOk) bs.push([x.dim ? "Sửa kích thước" : "Nhập kích thước", "pk", function () { closeLayer(); startDim(x); }, x.dim ? "Không mở thùng" : "Không mở thùng, tem giữ nguyên"]);
  if (own || !x.user) bs.push(["Gộp sang thùng khác", "pk", function () { closeLayer(); mg = { from: x.no, to: 0, uid: uid() }; summary = null; num = null; draw(); }, "Đổ hết hàng thùng này vào thùng khác"]);
  if (!own) why = (x.user ? "Chỉ người đóng hoặc quản lý " : "Kiện đã đánh dấu từ trước, không nhặt lại. Không ") + "thêm, bớt hàng được." + (dimOk ? "" : x.user ? " Kích thước cũng vậy." : " Kích thước có rồi, chỉ quản lý sửa được.");
  if (x.load) { own = false; bs = dimOk && !D.outAt(job, x.load.k) ? bs.filter(function (y) { return /kích thước/.test(y[0]); }) : []; why = "Kiện này đã lên xe " + x.load.k + (D.outAt(job, x.load.k) ? " và xe đã xuất, không sửa được nữa." : ". Muốn thêm, bớt hàng hay gộp thì vào “Xếp xe” bỏ kiện khỏi xe trước."); }
  layer("box", "<div class='res' style='background:#efe9fb;color:#5b49a8;margin-bottom:4px;padding:10px'><b>Thùng " + x.no + "</b>" + (x.user === me.id ? "bạn đã đóng" : x.user ? esc(users[x.user] || "người khác") + " đã đóng" : "thùng cũ") + " · " + nf(x.total) + " cái</div>" + ks.slice(0, ks.length > 4 ? 3 : 4).map(function (s) { return row(s, "", by[s]); }).join("") + (ks.length > 4 ? "<div class='mu c' style='padding-top:6px'>Còn " + (ks.length - 3) + " mã nữa</div>" : "") +
    "<div style='margin:10px 0 12px'>Kích thước: <b>" + (x.dim ? D.dimText(x.dim) + " · " + D.m3(D.cbm(x.dim)) + " khối" : "chưa có") + "</b>" + (why ? "<div class='mu' style='margin-top:4px'>" + why + "</div>" : "") + "</div>", bs.concat([["Quay lại", "end", function () { closeLayer(); draw(); }]]));
}
/* Gộp thùng: quét thùng nhận, đổ hàng sang, rồi mới ghi. Cần mạng vì máy chủ phải chắc hai thùng không ai đang sửa. */
function mergeTo(no, x) {
  var f = mg.from, no2 = function (m) { err("Không gộp vào thùng " + no + " được", m + "\nQuét thùng khác."); };
  if (no === f) return no2("Đây chính là thùng đang muốn gộp đi.");
  if (!x) return no2("Đợt này chưa có thùng " + no + ".");
  if (x.status !== "done") return no2("Thùng " + no + (x.user === me.id ? " bạn đang mở. Đóng xong thùng đó rồi mới gộp." : " của " + (users[x.user] || "người khác") + " đang đóng dở."));
  if (x.user && x.user !== me.id) return no2("Thùng của " + (users[x.user] || "người khác") + ". Chỉ người đóng thùng đó gộp được.");
  if (mg.to !== no) mg = { from: f, to: no, uid: uid() }; sound(true); draw();
}
var mergedText = function () { return "<div class='res k'><b style='font-size:28px'>Đã gộp " + saved.from + " vào " + saved.no + "</b>Thùng " + saved.no + " giờ có " + nf(S.boxes.get(saved.no).total) + " cái</div><div class='res o'>Bóc tem cũ của cả hai thùng<br>Dán tem " + saved.no + " mới</div>"; };
function doMerge(d) {
  var m = mg, x = S.boxes.get(m.from); if (opening) return;
  opening = { text: "Đang gộp thùng…" }; draw();
  flush().then(function (ok) { if (!ok) throw new Error("mạng"); return call("op", { uid: m.uid, job: job.id, type: "merge", box: m.from, to: m.to, n: x.total, d: d, after: seq }); })
    .then(function (j) { take(j); opening = null; mg = null; size = null; refold(); sound(true); toast("Đã gộp thùng " + m.from + " vào " + m.to); saved = { no: m.to, from: m.from }; if (sku) layer("box", mergedText(), [["Nhặt tiếp " + sku, "pk", function () { closeLayer(); draw(); }]]); draw(); poll(); })
    .catch(function (e) { opening = null; if (e.status === 401) return expired();
      if (e.final) { mg = null; size = null; err("Chưa gộp được", e.message + "\nChưa ghi gì, số trong hai thùng giữ nguyên."); } else err("Mất mạng", "Chưa ghi được việc gộp thùng.\nTới chỗ có wifi rồi bấm lại."); poll(); });
}
/* Mở lại thùng mình đã đóng để thêm, bớt hàng. Thùng đang mở mà còn trống thì bỏ đi trước, có hàng rồi thì phải đóng xong đã. */
function editBox(x) {
  var b = mybox(); if (line && qty !== "") return err("Chưa bỏ vào thùng", sku + ": đang gõ " + qty + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước khi mở thùng khác.");
  if (b && b.items.size) return layerErr("Đóng thùng " + b.no + " trước", "Muốn mở lại thùng " + x.no + " thì đóng thùng đang mở đã.\nMỗi người chỉ mở một thùng một lúc.", [["Đóng thùng " + b.no, "pk", function () { closeLayer(); startClose(b); }], ["Quay lại", "", function () { closeLayer(); draw(); }]]);
  reopen(x.no);
}
/* Nhập kích thước cho thùng đã đóng. Thùng đang mở và số đang đếm dở giữ nguyên, lưu xong quay lại đúng chỗ đó. */
function startDim(x) { var d = x.dim ? x.dim.map(String) : ["", "", ""]; size = { no: x.no, d: d, i: 0, was: d.join("") }; summary = null; num = null; draw(); }
function reopen(no) {
  var b = mybox(), id = uid(); if (opening) return; if (b && b.no !== no && !b.items.size) push({ type: "cancel", box: b.no });
  bx = false; opening = { text: "Đang mở lại thùng " + no + "…" }; summary = null; showBox = false; draw();
  flush().then(function (ok) { if (!ok) throw new Error("mạng"); return call("op", { uid: id, job: job.id, type: "reopen", box: no, after: seq }); })
    .then(function (j) { take(j); opening = null; refold(); var b = mybox(); line = null; qty = ""; if (b && sku && b.only !== (shared(sku) ? sku : null)) sku = null; showBox = true; sound(true); toast("Đã mở lại thùng " + no); draw(); poll(); })
    .catch(function (e) { opening = null; if (e.status === 401) return expired();
      if (e.final) err("Chưa mở lại được", e.message); else err("Mất mạng", "Chưa mở lại được thùng " + no + ".\nTới chỗ có wifi rồi quét lại tem."); poll(); });
}
/* Đóng thùng: nhập dài × rộng × cao trước, lưu xong máy in mới in tem */
function startClose(b) {
  if (ent && ent.q) return entBusy(); ent = null;
  if (line && qty !== "") return err("Chưa bỏ vào thùng", sku + ": đang gõ " + qty + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước khi đóng.");
  if (!b.items.size) return err("Thùng " + b.no + " chưa có gì", "Bỏ hàng vào trước rồi mới đóng.");
  size = { d: b.dim ? b.dim.map(String) : ["", "", ""], i: 0 }; showBox = false; summary = null; sound(true); draw();
}
function saveSize(print) {
  var b = mybox(), no = size.no, d = size.d.map(Number), i = 0; while (i < 3 && d[i]) i++;
  if (i < 3) { if (!d[size.i]) { sound(false); return toast("Nhập đủ dài, rộng, cao", true); } size.i = i; return draw(); }
  var go = size.from ? function () { closeLayer(); doMerge(d); } : no ? function () { closeLayer(); push({ type: "dim", box: no, d: d, print: print === true ? 1 : undefined }); size = null; sound(true); toast("Đã lưu thùng " + no + (print === true ? ", đang in tem" : "")); saved = { no: no }; draw(); } : function () { closeLayer(); push({ type: "close", box: b.no, n: b.total, d: d }); size = null; summary = b.no; sumAt = Date.now(); sound(true); if (sku && K().done) finish(); draw(); poll(); };
  if (d.some(function (x) { return x < 10 || x > 150; })) { sound(false); return ask("Kiểm lại kích thước", d.join(" × ") + " cm = " + D.m3(D.cbm(d)) + " khối.\nNhập theo cm, không phải mm.", no && !size.from && print !== true ? "Đúng, lưu" : "Đúng, lưu và in tem", go); }
  go();
}
/* Cỡ thùng hay dùng nhất trong đợt */
function usual() { var m = {}; S.boxes.forEach(function (b) { if (b.dim) { var k = b.dim.join("×"); m[k] = (m[k] || 0) + 1; } }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3); }
function reprint(no) {
  var b = S.boxes.get(no); if (!b) return; if (!b.printed) return toast("Tem " + no + " đang chờ máy in", true);
  push({ type: "reprint", box: no }); sumAt = Date.now(); toast("Đã gửi in lại tem " + no); draw();
}
function key(k) {
  if (size) { var v = size.d[size.i]; if (size.fresh !== size.i && /\d/.test(k)) v = ""; size.fresh = size.i; size.d[size.i] = k === "⌫" ? v.slice(0, -1) : k === "C" ? "" : (v + k).replace(/^0+/, "").slice(0, 3); return draw(); }
  if (num) { num.q = k === "⌫" ? num.q.slice(0, -1) : k === "C" ? "" : num.q.length < 5 ? (num.q + k).replace(/^0+/, "") : num.q; return draw(); }
  if (ent && ent.line) { if (ent.scan && /\d/.test(k)) ent.q = ""; ent.scan = false; ent.q = k === "⌫" ? ent.q.slice(0, -1) : k === "C" ? "" : ent.q.length < 5 ? (ent.q + k).replace(/^0+/, "") : ent.q; return draw(); }
  if (!line) return; if (byScan && /\d/.test(k)) qty = "";   // đang đếm bằng quét mà gõ số: số gõ thay cho số quét, không nối đuôi
  byScan = false; if (k === "⌫") qty = qty.slice(0, -1); else if (k === "C") qty = ""; else if (qty.length < 5) qty = (qty + k).replace(/^0+/, ""); draw();
}
/* Lấy bớt hàng ra khỏi thùng đang mở */
function inBox(b, id) { var a = []; b.items.forEach(function (it) { if (it.line === id) a.push(it); }); return a; }
var sumQ = function (a) { return a.reduce(function (n, it) { return n + it.qty; }, 0); };
function numGo() {
  var n = +num.q, b = mybox(); if (!n) { sound(false); return toast("Gõ số cái lấy ra", true); }
  var its = inBox(b, num.line), l = lineOf(num.line), t = sumQ(its), rest = n; if (n > t) { sound(false); return toast("Trong thùng chỉ có " + nf(t) + " cái", true); }
  for (var i = its.length - 1; i >= 0 && rest; i--) { var it = its[i], c = Math.min(rest, it.qty); rest -= c; push({ type: "void", box: b.no, line: it.line, vq: it.qty, ref: it.uid, own: it.user, onk: it.nk || undefined, keep: it.qty - c || undefined }); }   // lấy từ lần bỏ vào sau cùng trước
  num = null; sound(true); toast("Đã lấy ra " + nf(n) + " " + l.sku); draw();
}
function confirmQty() {
  var b = mybox(), l = line && lineOf(line), k = l && K(), n = +qty; if (!l || !b && k.left) return; if (!n) { sound(false); return toast("Gõ số lượng trước", true); }
  if (n > k.left) return surplus(b, l, k, n);
  var go = function () { closeLayer(); put(b, l, n); }, prev = null; b.items.forEach(function (it) { prev = it; });
  if (prev && prev.line === l.id && prev.qty === n) { sound(false); return ask("Bỏ thêm lần nữa?", "Vừa bỏ " + nf(n) + " cái " + l.sku + " vào thùng " + b.no + " rồi.\nBỏ thêm " + nf(n) + " cái nữa?", "Đúng, thêm " + nf(n) + " cái nữa", go); }
  go();
}
/* Mã làm chung thì chờ máy chủ gật đầu ngay, vì người kia có thể vừa nhặt mất phần còn lại */
function put(b, l, n, extra) {
  var ids = !n ? [] : spread(l.sku, l, n).map(function (p) { return push({ type: "put", box: b.no, line: p[0], qty: p[1] }); }), end = function () {
    if (extra) push({ type: "extra", line: l.id, qty: extra });
    sound(true); toast(extra ? "Đã báo thừa " + nf(extra) : "Thùng " + b.no + ": +" + nf(n) + " " + l.sku); qty = ""; byScan = false; after(l.id); draw(); };
  if (!ids.length || !shared(l.sku)) return end();
  sending = true; draw();
  flush().then(function () { sending = false; var r = refused.filter(function (x) { return ids.indexOf(x.uid) >= 0; }); if (!r.length) return end();
    refused = refused.filter(function (x) { return r.indexOf(x) < 0; }); saveQ(); return poll().then(function () { err("Người kia vừa nhặt thêm", l.sku + " chỉ còn " + nf(K(l.sku).left) + " cái.\nXem lại số trong thùng rồi đếm lại."); }); }, function () { sending = false; end(); });
}
/* Xong một kệ, xong một mã thì chuyển màn hình */
function after(id) { seek = false; if (id && (D.isDone(lineOf(id)) || !K(lineOf(id).sku).left)) line = null; if (sku && K().done) finish(); else if (sku && !line && K().left && K().todo.length) nextShelf(); }
function finish() { last = sku; sku = null; line = null; qty = ""; seek = false; }
/* Thừa quá 10 cái thì phần lớn là gõ nhầm (51 thành 451): bắt đếm lại, gõ lại đúng số đó lần nữa mới cho báo thừa */
var MANY = 10, again = "";
function surplus(b, l, k, n, fn) {
  var ex = n - k.left, all = k.got + k.extra + n, key = l.sku + "|" + (b ? b.no : 0) + "|" + n; sound(false);
  if (ex > MANY && again !== key) {
    again = key; qty = ""; byScan = false; if (ent) ent.q = ""; draw();
    return layer("err", "<h2>Thừa " + nf(ex) + " cái, đếm lại!</h2><p>" + esc(l.sku) + "</p><div class='cnt2'><span>Vừa gõ<b>" + nf(n) + "</b></span><span>Chỉ còn<b>" + nf(k.left) + "</b></span></div><p>Đếm lại hàng rồi gõ lại số.\nĐếm lại vẫn ra " + nf(n) + " thì gõ " + nf(n) + " lần nữa để báo thừa.</p><div class='sp'></div>", [["Đếm lại", "", function () { closeLayer(); draw(); }]]);
  }
  again = "";
  layer("ask", "<div class='res r'><b>Thừa " + nf(ex) + "</b>" + esc(l.sku) + "</div><div class='ln'><div><b>Hệ thống</b></div><span class='q'>" + nf(k.need) + "</span></div><div class='ln'><div><b>Đếm được</b></div><span class='q'>" + nf(all) + "</span></div><div class='res o' style='font-weight:400;font-size:18px;text-align:left;margin-top:12px'>" + (k.left ? "Bỏ <strong>" + nf(k.left) + " cái</strong> vào thùng " + b.no + ".<br>" : "") + "Mang <strong>" + nf(ex) + " cái</strong> ra <strong>khu hàng thừa</strong>, không bỏ vào thùng.</div><div class='sp'></div>",
    [["Đã để riêng " + nf(ex) + " cái, báo thừa", "pk", function () { closeLayer(); fn ? fn(ex) : put(b, l, k.left, ex); }], ["Đếm lại", "", function () { closeLayer(); draw(); }]]);
}
function askShort() {
  var l = lineOf(line); if (qty !== "") return err("Chưa bỏ vào thùng", "Bỏ " + qty + " cái đang gõ vào thùng trước, rồi mới báo hết.");
  ask(l.got ? "Kệ đã hết hàng?" : "Kệ không có hàng?", l.sku + " ở kệ " + shelf + "\nHệ thống ghi " + nf(l.need) + ", đã lấy " + nf(l.got) + ".", "Đúng, kệ hết hàng", function () { closeLayer(); empty(l.id); });
}
function empty(id) { push({ type: "short", line: id }); toast("Đã ghi kệ hết hàng"); after(id); draw(); }

/* ---------- Lớp phủ ---------- */
function layer(kind, html, btns) { openLayer = kind; $("toast").hidden = true; var el = $("layer"); el.innerHTML = "<div class='over" + (kind === "err" || kind === "stop" ? "" : " w") + "'>" + html + "</div>"; btns.forEach(function (b) { var x = document.createElement("button"); x.className = "btn " + b[1]; x.textContent = b[0]; if (b[3]) { var m = document.createElement("small"); m.textContent = b[3]; x.appendChild(m); } x.onclick = b[2]; el.firstChild.appendChild(x); }); focus(); }
function closeLayer() { openLayer = null; $("layer").innerHTML = ""; }
function layerErr(t, m, bs) { sound(false); layer("err", "<h2>" + esc(t) + "</h2><p>" + esc(m) + "</p><div class='sp'></div>", bs); }
function err(t, m) { layerErr(t, m, [["Đã hiểu", "", function () { closeLayer(); draw(); }]]); }
function ask(t, m, yes, fn) { layer("ask", "<h2>" + esc(t) + "</h2><p>" + esc(m) + "</p><div class='sp'></div>", [[yes, "pk", fn], ["Quay lại", "", function () { closeLayer(); draw(); }]]); }
function alertBox(t, m) { err(t, m); }
var tt = 0; function toast(m, bad) { var e = $("toast"); e.textContent = m; e.style.background = bad ? "#b3261e" : ""; e.hidden = false; clearTimeout(tt); tt = setTimeout(function () { e.hidden = true; }, 1800); }

/* ---------- Đăng nhập ---------- */
var L = { users: null, mode: "card", setup: false, pick: null, pin: "", msg: "", wait: false };
function expired() { token = null; LS.set("dt-token", null); wire.kick(); L.msg = "Hết phiên, quét lại thẻ"; L.mode = "card"; L.pick = null; job = null; S = null; KIEM.drop(); closeLayer(); who(); focus(); }
function who() { drawLogin(); return call("who").then(function (j) { L.users = j.users; if (!token) drawLogin(); }).catch(function () { if (token) return; L.msg = "Không có mạng, đang thử lại…"; drawLogin(); setTimeout(function () { if (!token) who(); }, 4000); }); }
function pinType(raw) { var c = D.clean(raw); if (L.mode === "card") { if (c) { sound(false); L.msg = "Đây không phải thẻ nhân viên"; drawLogin(); } return; } if (!L.pick || !/^\d+$/.test(c)) return; L.pin = (L.pin + c).slice(0, 6); L.pin.length >= 4 ? doLogin() : drawLogin(); }
function doLogin() {
  if (L.wait) return;
  if (held() && holder() !== L.pick) { L.pin = ""; L.msg = "Máy này còn " + held() + " thao tác chưa gửi của " + (me ? me.name : "người trước") + ". Người đó đăng nhập lại để gửi đã."; return drawLogin(); }
  L.wait = true; L.msg = ""; drawLogin();
  call("login", { user: L.pick, pin: L.pin, pda: 1 }).then(function (j) { L.wait = false; L.pin = ""; token = j.token; me = j.me; LS.set("dt-token", token); LS.set("dt-me", me); sound(true); setWork("chon"); return start(); })
    .catch(function (e) { L.wait = false; L.pin = ""; L.msg = e.offline ? "Không có mạng" : e.message; sound(false); drawLogin(); });
}
/* Số chưa gửi trong máy, của đóng thùng và của kiểm kê */
var held = function () { return queue.length + KIEM.pending(); }, holder = function () { return queue.length ? queue[0].by : KIEM.by(); };
/* Vào bằng thẻ: đang có người khác trong máy thì gửi hết số của người đó rồi mới đổi */
function bye(t) { if (t) fetch(API + "logout", { method: "POST", headers: { "content-type": "application/json", "x-pack-token": t }, body: "{}" }).catch(function () {}); }
function card(code) {
  if (L.wait || opening || sending) return keepScan("THE-" + code);
  if (token && ent && ent.q && S) return entBusy();
  if (token && line && qty !== "" && S) return err("Chưa bỏ vào thùng", sku + ": đang gõ " + qty + " cái.\nBấm “Bỏ vào thùng” hoặc xóa số trước khi đổi người.");
  if (token && KIEM.on() && KIEM.busy()) return err("Chưa lưu số đếm", KIEM.sku() + "\nLưu số hoặc bấm quay lại trước khi đổi người.");
  L.wait = true; L.msg = ""; closeLayer(); if (!token) drawLogin(); else if (!S && !KIEM.on()) $("view").innerHTML = "<div class='body'><p class='mu'>Đang vào…</p></div>";
  var fail = function (t, m) { L.wait = false; if (token && (S || KIEM.on())) return err(t, m); sound(false); L.msg = m; if (token) return start().then(function () { err(t, m); }); drawLogin(); };
  (token && held() ? Promise.all([flush(), KIEM.flush()]) : Promise.resolve()).then(function () { return call("scan", { code: code }); }).then(function (j) {
    if (held() && holder() !== j.me.id) { bye(j.token); return fail("Chưa đổi người được", "Máy này còn " + held() + " thao tác chưa gửi của " + (me ? me.name : "người trước") + ". Chờ có mạng, hoặc người đó quét thẻ để gửi đã."); }
    var same = token && (S || KIEM.on()) && me && me.id === j.me.id, old = token; L.wait = false; token = j.token; me = j.me; LS.set("dt-token", token); LS.set("dt-me", me); if (old !== token) bye(old); sound(true);
    if (same && KIEM.on()) { if (KIEM.busy()) return KIEM.draw(); return menu(); }
    if (same) { if (size || mg || num || ent || tr && tr.pick || work === "chon") toast("Đang là " + me.name + " rồi"); else toMenu(); return draw(); }
    L.pick = null; L.pin = ""; L.msg = ""; L.mode = "card"; job = null; S = null; reset(); KIEM.drop(); setWork("chon"); return start();
  }).catch(function (e) { fail("Chưa vào được", e.offline ? "Không có mạng, tới chỗ có wifi rồi quét lại thẻ." : e.message); });
}
function logout() { if (held()) return err("Còn " + held() + " thao tác chưa gửi", "Chờ có mạng để gửi xong rồi mới đổi người."); ask("Đổi người?", me.name + " sẽ thoát khỏi máy này." + (mybox() ? "\nThùng " + mybox().no + " vẫn mở, đăng nhập lại là làm tiếp." : ""), "Đổi người", function () { var out = call("logout", {}); closeLayer(); token = null; LS.set("dt-token", null); L.pick = null; L.msg = ""; L.mode = "card"; job = null; S = null; KIEM.drop(); who(); focus(); out.catch(function () {}); }); }
/* Dòng nhỏ ở màn quét thẻ: số bản và trang đã nhận được gì từ đầu quét, chụp lại là biết hỏng ở đâu */
var gotN = 0, gotK = ""; function seen(k) { if (k) { gotN++; gotK = k; } if ($("bn")) $("bn").textContent = "Bản " + UI + ".2" + (/Chrome\/(\d+)/.test(navigator.userAgent) ? " · Chrome " + RegExp.$1 : "") + (gotN ? " · đã nhận " + gotN + " tín hiệu (" + gotK + ")" : " · chưa nhận tín hiệu quét"); }
["keydown", "input", "paste"].forEach(function (t) { document.addEventListener(t, function (e) { if (!token) seen(t === "keydown" ? "phím " + (e.key && e.key.length > 1 ? e.key : "chữ") : t === "input" ? "vào ô" : "dán"); }, true); });
function drawLogin() {
  if (token) return; bx = false; cur = 1; pick2 = false; now1 = ""; L.mode === "card" ? showBars(1, "Thẻ") : showBars(0); setTimeout(focus, 0); if (later.length) setTimeout(runLater, 0);
  if (L.mode === "card") {
    $("view").innerHTML = "<div class='body'><h1>Đóng thùng</h1><div class='wait' style='margin-top:18px;font-size:26px'>" + (L.wait ? "Đang vào…" : "Quét thẻ của bạn") + "</div><p class='mu c' style='margin-top:14px'>Quét là vào luôn. Dùng điện thoại thì mở camera lên quét thẻ.</p><p class='c' style='margin-top:14px'><b>Quét mà không vào?</b> Tải lại trang rồi quét lại.</p><p class='mu c' id='bn' style='margin-top:10px;font-size:14px'></p>" + (L.msg ? "<p class='c' style='color:#b3261e;font-weight:700;margin-top:14px'>" + esc(L.msg) + "</p>" : "") + "</div><div class='foot'><button class='btn' id='pn'>Quên thẻ? Dùng mã PIN</button></div>";
    seen(); $("pn").onclick = function () { L.mode = "pin"; L.msg = ""; drawLogin(); }; return;
  }
  var h = "<div class='body'><h1>Đóng thùng</h1>";
  if (!L.users) h += "<p class='mu'>" + (L.msg || "Đang tải…") + "</p>";
  else if (!L.users.length) h += "<p style='margin-top:12px'>Chưa có nhân viên nào. Quản lý thêm người ở trang Nhập xuất, tab Thẻ nhân viên.</p>";
  else { h += "<p class='mu'>Chọn tên mình, rồi nhập mã PIN</p><div class='names'>" + L.users.map(function (u) { return L.pick && L.pick !== u.id ? "" : "<button data-u='" + esc(u.id) + "' class='" + (L.pick === u.id ? "on" : "") + "'>" + esc(u.name) + "</button>"; }).join("") + (L.pick ? "<button data-u=''>Chọn lại</button>" : "") + "</div>";
    if (L.pick) h += "<div class='inp" + (L.pin ? "" : " e") + "'>" + (L.pin ? L.pin.replace(/./g, "●") : "Mã PIN") + "</div>" + keys(); }
  if (L.msg && L.users) h += "<p style='color:#b3261e;font-weight:700;margin-top:10px'>" + esc(L.msg) + "</p>";
  $("view").innerHTML = h + "</div>" + (L.pick ? "<div class='foot'><button class='btn pk' id='go'" + (L.wait ? " disabled" : "") + ">" + (L.wait ? "Đang vào…" : "Vào làm") + "</button></div>" : "<div class='foot'><button class='btn' id='cd'>Quay lại quét thẻ</button></div>");
  if ($("cd")) $("cd").onclick = function () { L.mode = "card"; L.msg = ""; drawLogin(); };
  each("[data-u]", function (b) { b.onclick = function () { L.pick = b.dataset.u || null; L.pin = ""; L.msg = ""; drawLogin(); }; });
  each("[data-k]", function (b) { b.onclick = function () { L.pin = b.dataset.k === "⌫" ? L.pin.slice(0, -1) : b.dataset.k === "C" ? "" : (L.pin + b.dataset.k).slice(0, 6); L.msg = ""; drawLogin(); }; });
  if ($("go")) $("go").onclick = function () { if (L.pin.length >= 4) doLogin(); };
}
var keys = function () { return "<div class='keys'>" + ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"].map(function (k) { return "<button data-k='" + k + "' aria-label='" + (k === "⌫" ? "Xóa một số" : k === "C" ? "Xóa hết" : k) + "'>" + k + "</button>"; }).join("") + "</div>"; };
var each = function (q, f) { Array.prototype.forEach.call($("view").querySelectorAll(q), f); };

/* ---------- Đợt xuất ---------- */
function start() { wire.kick(); if (work === "kiem") return KIEM.open();
  KIEM.preload().then(function () { if (token && !KIEM.on() && work === "chon" && !openLayer) job && S ? draw() : job === null && $("kiem0") && kiem0(); }, function () {});
  $("view").innerHTML = "<div class='body'><p class='mu'>Đang tải…</p></div>";
  return call("jobs").then(function (j) { var js = j.jobs.filter(function (x) { return x.status === "mo"; }), want = LS.get("dt-job", null), w = js.filter(function (x) { return x.id === want; })[0];
    if (js.length === 1) return loadJob(js[0].id); if (w) return loadJob(w.id);
    job = null; $("view").innerHTML = "<div class='top'><b>" + esc(me.name) + "</b><button class='tag' id='out'>Đổi người</button></div><div class='body'><h1>" + (js.length ? "Chọn đợt xuất" : "Chưa có đợt xuất nào") + "</h1>" + (js.length ? "" : "<p class='mu'>Chờ quản lý tạo đợt, trang tự cập nhật.</p>") + js.map(function (x) { return "<button class='btn' style='margin-top:10px' data-j='" + esc(x.id) + "'>" + esc(x.name) + "</button>"; }).join("") + "<div id='kiem0'></div></div>";
    showBars(0); kiem0(); $("out").onclick = logout; each("[data-j]", function (b) { b.onclick = function () { loadJob(b.dataset.j); }; }); if (!js.length) setTimeout(function () { if (token && !job && !KIEM.on()) start(); }, 15000);
  }).catch(function (e) { if (e.status === 401) return expired(); $("view").innerHTML = "<div class='body'><p>Không tải được, đang thử lại…</p></div>"; setTimeout(function () { if (token && !job && !KIEM.on()) start(); }, 4000); });
}
function loadJob(id) {
  var keep = job && job.id === id;
  return call("job?id=" + encodeURIComponent(id)).then(function (j) { if (keep && job && j.job.rev < job.rev) { j.job = job; if (j.lines.length < lines.length) j.lines = lines; } else if (keep && job && j.job.rev < ownRev) j.job.own = job.own; else ownRev = 0; job = j.job; lines = j.lines; redo = false; users = {}; j.users.forEach(function (u) { users[u.id] = u.name; }); LS.set("dt-job", id); read = D.scanner(job, lines); if (!keep) { evs = []; seq = 0; newUid = null; reset(); }
    var more = function () { return call("ev?job=" + id + "&after=" + seq).then(function (x) { if (renew(x.ui)) return new Promise(function () {}); take(x); if (x.ev.length >= 20000) return more(); }); };   // máy chủ có bản mới: tải lại luôn, không hiện giao diện cũ
    return more(); }).then(function () { refold();
      var f = keep ? null : LS.get("dt-draft", null), b = mybox();
      if (f && f.job === job.id && f.by === me.id && f.sku && isMine(f.sku) && S.skus.has(f.sku) && !K(f.sku).done) { sku = f.sku; seek = f.seek; if (f.line && S.lines.has(f.line)) { line = f.line; shelf = f.shelf; qty = f.qty; byScan = f.byScan; if (qty !== "") toast("Còn số đang đếm dở: " + qty); } }
      if (f && f.job === job.id && f.by === me.id && f.size && (f.size.no || b && f.box === b.no)) size = f.size;   // thùng đã đóng thì draw kiểm lại còn đóng không
      var xe = keep ? null : LS.get("dt-xe", null); if (!keep) { if (!work) setWork(b || f && f.job === job.id && f.by === me.id ? "dong" : "chon"); tr = work === "xe" ? { k: xe && xe.job === job.id && xe.by === me.id ? xe.k : 0 } : null; }   // đang xếp xe dở
      if (still()) finish();
      draw(); flush(); });
}
function still() {   // mã đang nhặt còn là của mình không; trả true nếu mã đó vừa xong
  if (sku && !isMine(sku)) { toast("Quản lý đã chuyển mã " + sku, true); sku = null; line = null; qty = ""; }
  return sku && K().done && !size;
}

/* ---------- Vẽ màn hình ---------- */
function draw() {
  if (token && KIEM.on()) return KIEM.draw();
  if (!token || !job || !S) return;
  var b = mybox(), z = size && size.no && S.boxes.get(size.no); if (size && size.no ? !z || z.status !== "done" : !b) size = null; if (!b) showBox = false;
  if (mg) { var mf = S.boxes.get(mg.from), mt = mg.to ? S.boxes.get(mg.to) : null; if (!opening && (!mf || mf.status !== "done")) mg = null; else if (mg.to && (!mt || mt.status !== "done")) mg.to = 0; if (size && size.from && !(mg && mg.to === size.no)) size = null; }
  if (b && b.free) { sku = null; line = null; qty = ""; showBox = false; } else if (b && b.reopened) { line = null; qty = ""; odd = null; bx = false; showBox = true; } else ent = null;
  if (num && !(b && inBox(b, num.line).length)) num = null;
  if (sku || size || num || mg || summary) saved = null; if (sku || b && b.free) bx = false;
  if (taken && !D.owners(job, taken).length) taken = null;   // người kia vừa trả lại mã
  if (sku && !size && (!line || qty === "") && !sending && !(b && b.reopened) && K().done) finish();   // người làm cùng vừa nhặt nốt
  if (odd && (line || size || num || mg || summary || showBox || odd.sku !== sku)) odd = null;
  LS.set("dt-draft", sku || size && !size.from ? { job: job.id, by: me.id, box: b ? b.no : 0, sku: sku, line: line, shelf: shelf, qty: qty, byScan: byScan, seek: seek, size: size && size.from ? null : size } : null);   // đang làm dở: tải lại trang vẫn còn
  if (tr && tr.k && D.outAt(job, tr.k)) { toast("Xe " + tr.k + " đã xuất", true); tr = { k: 0 }; }
  LS.set("dt-xe", tr ? { job: job.id, by: me.id, k: tr.k } : null);
  var h = "<div class='top'><b>" + esc(me.name) + "</b>" + (work === "chon" ? "<button class='tag' id='out'>Đổi người</button>" : tr ? tr.k ? "<button class='tag' id='tc'>Xe " + tr.k + " ⇄</button>" : "<button class='tag' id='dv'>Đổi việc</button>" : opening ? "<span class='tag o'>" + (opening.text || "Đang mở thùng…") + "</span>" : mg ? "<span class='tag'>Gộp thùng " + mg.from + "</span>" : size && size.no ? "<span class='tag'>Nhập kích thước</span>" : b ? (sku || line || odd || num || ent || showBox || b.free || b.reopened ? "" : "<button class='tag' id='dv' style='margin-right:6px'>Đổi việc</button>") + "<button class='tag o' id='tb'>Thùng " + b.no + " · " + nf(b.total) + " cái</button>" : bx ? "<span class='tag'>Thùng đã đóng</span>" : "<button class='tag' id='dv'>Đổi việc</button>") + "</div>";
  if (refused.length) h += "<button class='net r' id='rf' style='text-align:left'>" + refused.length + " thao tác bị từ chối, bấm để xem</button>";
  else if (!net) h += "<div class='net'>Mất mạng" + (queue.length ? ", đang giữ " + queue.length + " thao tác trong máy" : "") + "</div>";
  if (work === "chon") h += vMenu(b); else if (tr) h += tr.pick ? vTick() : tr.k ? vTruck() : vTrucks(); else if (size) h += vSize(z || b); else if (mg) h += vMerge(); else if (num) h += vCut(b); else if (summary && S.boxes.get(summary) && S.boxes.get(summary).status === "done") h += vSummary(S.boxes.get(summary)); else if (b && (b.free || b.reopened && ent)) h += vEnt(b); else if (b && showBox) h += vBox(b); else if (line) h += vQty(b); else if (odd) h += vOdd(); else if (sku) h += vSku(b); else if (bx) h += vBx(); else h += vHome(b);
  var old = $("view").querySelector(".body"), y = old && old.dataset.v ? [old.dataset.v, old.scrollTop] : null; $("view").innerHTML = h; var nw = $("view").querySelector(".body"); if (y && nw.dataset.v === y[0]) nw.scrollTop = y[1];
  setBars(b); bind(b); focus(); if (later.length) setTimeout(runLater, 0);   // vẽ lại làm mất nút vừa bấm, trả con trỏ về ô nhận mã ngay
}
var cmp = function (a, b) { return a.loc < b.loc ? -1 : a.loc > b.loc ? 1 : a.id - b.id; };
var row = function (a, m, q, attr, done) { return "<" + (attr ? "button " + attr : "div") + " class='ln" + (done ? " d" : "") + "'><div><b>" + esc(a) + "</b><div class='mu'>" + esc(m) + "</div></div><span class='q'>" + nf(q) + "</span></" + (attr ? "button" : "div") + ">"; };
var full = function (b) { return b && b.total ? "<button class='btn' id='cl'>Thùng đầy, đóng thùng " + b.no + "</button>" : ""; };
/* Mã của mình theo thứ tự SKU, để thùng của các mã liền nhau có số liền nhau */
function myList() { var a = Array.from(S.skus.values()).filter(function (k) { return k.need && isMine(k.sku); }).sort(function (x, y) { return x.sku < y.sku ? -1 : 1; }); return { all: a, todo: a.filter(function (k) { return !k.done; }) }; }
/* Mã chưa ai nhận: các mã liền sau mã vừa xong lên trước, để thùng của các mã liền nhau có số liền nhau */
function freeList() { var a = Array.from(S.skus.values()).filter(function (k) { return !k.done && !D.owners(job, k.sku).length; }).sort(function (x, y) { return x.sku < y.sku ? -1 : 1; }); return last ? a.filter(function (k) { return k.sku > last; }).concat(a.filter(function (k) { return k.sku <= last; })) : a; }
var where = function (k) { var n = 0, one = ""; k.ids.forEach(function (i) { var l = lineOf(i); if (l.need) { n++; one = l.loc; } }); return (n === 1 ? one : n + " kệ") + (k.got ? " · đã nhặt " + nf(k.got) : "") + (shared(k.sku) ? " · làm chung" : ""); };
/* Vừa xong việc với thùng đã đóng */
function savedTop() {
  var x = saved && S.boxes.get(saved.no); if (!x) return ""; if (saved.from) return mergedText();
  return x.dim ? "<div class='res k'><b style='font-size:28px'>Đã lưu thùng " + saved.no + "</b>" + D.dimText(x.dim) + " · " + D.m3(D.cbm(x.dim)) + " khối</div>" : "";
}
/* Đã bấm "Quét mã thùng": chờ quét tem. Thùng cũ thiếu thông tin chưa có tem nên có nút riêng. */
function vBx() {
  var done = savedTop(), bl = D.blanks(job, S);
  return "<div class='body' data-v='bx'>" + done + "<div class='wait'>" + (done ? "Quét mã thùng tiếp theo" : "Quét mã trên thùng") + "</div><p class='mu c' style='margin-top:8px'>Thêm, bớt hàng, nhập kích thước, gộp thùng</p>" + (bl.length > 2 ? "<div class='res o' style='margin-top:20px;font-weight:400'><strong style='font-size:18px'>Thùng cũ chưa có thông tin</strong><br>Bấm vào số để nhập<div class='names' style='justify-content:center'>" + bl.map(function (n) { return "<button data-n='" + n + "'>" + n + "</button>"; }).join("") + "</div></div>" : bl.map(function (n) { return "<div class='res o' style='margin-top:20px;font-weight:400'><strong style='font-size:20px'>Thùng " + n + " chưa có thông tin</strong><button class='btn pk' style='margin-top:10px' data-n='" + n + "'" + (opening ? " disabled" : "") + ">Nhập thùng " + n + "</button></div>"; }).join("")) + "</div><div class='foot'><button class='btn' id='bk'>Quay lại</button></div>";
}
function vEnt(b) {
  var k, its = [], by = {};
  if (ent && !ent.line) return "<div class='body' data-v='ent1'><div class='ok'><span class='mu'>SKU</span><b>" + esc(ent.sku) + "</b><em>✓</em></div><div class='wait'>Lấy từ kệ nào?</div><p class='mu c'>Quét mã kệ hoặc bấm vào kệ</p>" + entLines(ent.sku).map(function (l) { return row(l.loc, l.got ? "đã vào thùng " + nf(l.got) : "", entFree(l), "data-el='" + l.id + "'"); }).join("") + "</div><div class='foot'><button class='btn pk' id='eu'>Không rõ kệ</button><button class='btn' id='bk'>Quay lại</button></div>";
  if (ent) { k = K(ent.sku);
    return "<div class='body' data-v='ent2' style='padding-bottom:4px'><div class='ok'><span class='mu'>Kệ</span><b>" + (ent.line < 0 ? "Không rõ kệ" : esc(ent.loc)) + "</b><em>✓</em></div><div>" + (k.left ? (k.lack && !b.free ? "Đã báo thiếu" : "Chưa vào thùng nào") + ": <b>" + nf(k.left) + "</b> cái" : "<b style='color:#b3261e'>Đã đủ số hệ thống, còn hàng là hàng thừa</b>") + "</div><div class='inp" + (ent.q ? "" : " e") + "'>" + (ent.q ? nf(ent.q) : "" + (b.free ? "Gõ số cái có trong thùng " + b.no : k.left ? "Gõ số cái bỏ thêm" : "Đếm số hàng thừa")) + "</div>" + (ent.scan ? "<div class='mu c'>Đang đếm bằng quét. Gõ số nếu quét dư.</div>" : "") + keys() + "</div><div class='foot'><button class='btn pk' id='eg'" + (sending ? " disabled" : "") + ">" + (sending ? "Đang ghi…" : !k.left ? "Báo thừa" + (ent.q ? " " + nf(ent.q) + " cái" : "") : ent.q ? "Bỏ " + nf(ent.q) + " cái vào thùng " + b.no : "Bỏ vào thùng " + b.no) + "</button><button class='btn' id='bk'" + (sending ? " disabled" : "") + ">Quay lại</button></div>"; }
  b.items.forEach(function (it) { var x = by[it.line]; if (!x) its.push(x = by[it.line] = { id: it.line, q: 0, nk: true }); x.q += it.qty; if (!it.nk) x.nk = false; }); its.reverse();
  return "<div class='body' data-v='ent'><div class='wait'>Quét SKU trong thùng " + b.no + "</div>" + (its.length ? "<div style='display:flex;margin-top:16px;font-size:14px'><b style='flex:1'>Đã nhập</b><span class='mu'>" + nf(b.total) + " cái</span></div><table>" + its.map(function (x) { var l = lineOf(x.id); return "<tr><td><b>" + esc(l.sku) + "</b><div class='mu'>" + (x.nk ? "không rõ kệ" : "Kệ " + esc(l.loc)) + "</div></td><td class='n'>" + nf(x.q) + "</td><td class='x' style='width:92px'><button class='tag r' style='padding:8px 12px' data-x='" + x.id + "'>Bỏ bớt</button></td></tr>"; }).join("") + "</table>" : "<p class='mu c' style='margin-top:14px'>Quét từng SKU đang có trong thùng, gõ số cái.<br>Nhập xong mới nhập kích thước và in tem.</p>") + "</div><div class='foot'>" +
    (its.length ? "<button class='btn pk' id='cl'>Nhập xong, đóng thùng " + b.no + "</button>" : "<button class='btn' id='ex'>Để sau, chưa nhập</button>") + "</div>";
}
function vHome(b) {
  var m = myList(), fr = freeList(), rest = m.todo.reduce(function (a, k) { return a + k.left; }, 0), k = last && K(last), h = "<div class='body' data-v='home'>", foot = b && b.total ? "<div class='foot'>" + full(b) + "</div>" : "", sv = saved && S.boxes.get(saved.no);
  var tip = function (t) { return "<div class='wait'>" + (sv ? "Quét tem thùng tiếp theo" : t) + "</div>" + (sv ? "<p class='mu c'>Quét SKU thì quay lại đóng thùng</p>" : ""); };
  var list = function (l) { return l.slice(0, 60).map(function (k) { return row(k.sku, where(k), k.left, "data-s='" + esc(k.sku) + "'"); }).join("") + (l.length > 60 ? "<p class='mu c' style='padding:10px'>Còn " + (l.length - 60) + " mã nữa</p>" : "") + "</div>" + foot; };
  var head = function (a, c) { return "<div style='display:flex;margin-top:12px;font-size:14px'><b style='flex:1'>" + a + "</b><span class='mu'>" + c + "</span></div>"; };
  if (savedTop()) h += savedTop();
  else if (taken) h += "<div class='res r'><b style='font-size:30px'>Có người làm rồi</b>" + esc(taken) + "</div><p class='c' style='margin:12px 0;font-size:18px'><b>" + esc(D.owners(job, taken).map(function (u) { return users[u] || "?"; }).join(", ")) + "</b><br>đang làm mã này</p><p class='mu c' style='margin-bottom:12px'>Cần làm cùng thì nhờ quản lý thêm bạn vào mã này.</p>";
  else if (k) h += k.lack && k.left ? "<div class='res o'><b>Đã báo thiếu " + nf(k.left) + "</b>" + esc(last) + "</div>" : "<div class='res k'><b>Đủ " + nf(k.got) + "</b>" + esc(last) + "</div>";
  if (m.todo.length) return h + tip("Quét SKU") + head("Mã của bạn", "còn " + m.todo.length + " mã · " + nf(rest) + " cái") + list(m.todo);
  if (fr.length) return h + tip(taken ? "Quét SKU khác" : k ? "Quét SKU tiếp theo" : "Quét SKU để nhận mã") + head(k && !taken ? "Nên nhận tiếp, liền mã vừa xong" : "Mã chưa ai nhận", nf(fr.length) + " mã") + list(fr);
  return h + "<div class='big'>✓</div><h1 class='c'>Không còn mã nào để nhận</h1><p class='mu c' style='margin-top:8px'>" + (b && b.total ? "Đóng nốt thùng " + b.no + " là xong." : "Các mã còn lại đang có người làm.") + "</p></div>" + (b && b.total ? "<div class='foot'><button class='btn pk' id='cl'>Đóng thùng " + b.no + "</button></div>" : "");
}
/* ---------- Chọn việc ---------- */
var nutKiem = function () { var m = KIEM.moTa(); return "<button class='job kk' data-w='kiem'><b>Kiểm kê</b><span>" + (m ? m.t : "Đang tải…") + "</span></button>"; };
/* Chưa có đợt xuất nào thì vẫn vào kiểm kê được */
function kiem0() { var e = $("kiem0"); if (!e) return; e.innerHTML = nutKiem(); e.firstChild.onclick = function () { setWork("kiem"); KIEM.open(); }; }
function menu() { KIEM.off(); toMenu(); closeLayer(); if (!(job && S)) return start(); draw(); poll(); KIEM.preload().then(function () { if (work === "chon" && !openLayer) draw(); }, function () {}); }
function toMenu() { bx = false; saved = null; taken = null; summary = null; showBox = false; odd = null; setWork("chon"); }
function vMenu(b) {
  var m = myList().todo.length, f = freeList().length, n = 0; S.boxes.forEach(function (x) { if (x.status === "done" && !x.load && !D.outAt(job, D.truckOf(job, x))) n++; });
  var any = D.trucks(job, S).some(function (t) { return !t.out && t.all.length; });
  return "<div class='body' data-v='menu'><h1>Bạn làm việc nào?</h1><button class='job' data-w='dong'><b>Đóng thùng</b><span>" + (b ? "Thùng " + b.no + " đang mở dở" + (b.total ? ", " + nf(b.total) + " cái" : "") : m ? "Bạn còn " + nf(m) + " mã đang làm" : f ? "Còn " + nf(f) + " mã chưa ai nhận" : "Không còn mã nào để nhận") + "</span></button>" +
    "<button class='job xe' data-w='xe'" + (n || any ? "" : " disabled") + "><b>Xếp xe</b><span>" + (n ? "Còn " + nf(n) + " kiện chưa lên xe" : any ? "Các kiện đã lên xe hết" : "Chưa có kiện nào đóng xong") + "</span></button>" + nutKiem() + "</div>";
}
/* ---------- Xếp xe ---------- */
var truck = function (k) { return D.trucks(job, S)[k - 1] || { k: k, all: [], on: [], left: [], crew: [] }; };
/* Kiện đóng xong mà chưa thuộc xe nào */
var free = function () { var a = []; S.boxes.forEach(function (x) { if (x.status === "done" && !D.truckOf(job, x)) a.push(x); }); return a.sort(function (x, y) { return x.no - y.no; }); };
var inside = function (x) { var i = D.boxItems(S, x); return (i.length === 1 ? i[0].sku : i.length + " mã") + " · " + nf(x.total) + " cái"; };
function vTrucks() {
  var ts = D.trucks(job, S), gone = ts.filter(function (t) { return t.out; }), on = ts.filter(function (t) { return !t.out; });
  return "<div class='body' data-v='xe0'><h1 style='margin-bottom:8px'>Xếp vào xe nào?</h1>" + on.map(function (t) { return "<button class='ln' data-t='" + t.k + "'><div><b>Xe " + t.k + "</b><div class='mu'>" + (t.on.length ? "đã lên xe " + t.on.length + " kiện" : t.all.length ? "chưa quét kiện nào" : "chưa có kiện") + "</div></div><span class='q'>" + (t.left.length ? t.on.length + " / " + t.all.length : t.on.length) + "</span></button>"; }).join("") +
    (on.length ? "" : "<p class='mu'>Chưa có xe nào đang xếp. Bấm thêm xe để bắt đầu.</p>") + (gone.length ? "<p class='mu' style='margin-top:12px'>Xe " + D.ranges(gone.map(function (t) { return t.k; })) + " đã xuất nên không hiện ở đây.</p>" : "") + "</div><div class='foot'><button class='btn" + (on.length ? "" : " pk") + "' data-t='" + (ts.length + 1) + "'>+ Thêm xe " + (ts.length + 1) + "</button></div>";
}
function vTruck() {
  var t = truck(tr.k), x = tr.last && S.boxes.get(tr.last.no), fr = free(), plan = t.left.length || t.on.some(function (y) { return D.planOf(job, y) === tr.k; }), l = t.on.slice().sort(function (a, b) { return b.load.i - a.load.i; });
  var top = x && x.load && x.load.k === tr.k ? "<div class='res " + (tr.last.again ? "o" : "k") + "'><b>Kiện " + x.no + " ✓</b>" + (tr.last.again ? "quét rồi, đã ở trên xe " + tr.k : "đã lên xe " + tr.k) + "</div>" : "<div class='wait' style='padding:14px 6px'>Quét tem từng kiện</div>";
  return "<div class='body' data-v='xe1'>" + top + "<div class='cnt2' style='margin-top:4px'><span>Đã lên xe<b>" + t.on.length + "</b></span><span>" + (plan ? "Chưa quét<b" + (t.left.length ? " style='color:#8a5a00'" : "") + ">" + t.left.length : "Kiện chưa xếp xe<b>" + fr.length) + "</b></span></div>" +
    (l.length ? "<div class='mu' style='margin-top:12px;font-weight:700'>Vừa lên xe</div>" + l.slice(0, 40).map(function (y) { var mine = y.load.user === me.id; return "<div class='ln' style='padding:5px 2px'><div><b>Kiện " + y.no + "</b><div class='mu'>" + (mine ? "bạn" : esc(users[y.load.user] || "người khác")) + (y.load.hand ? " tích tay" : " quét") + " · " + nf(y.total) + " cái</div></div>" + (mine ? "<button class='xx' data-u='" + y.no + "' aria-label='Bỏ kiện " + y.no + " khỏi xe'>✕</button>" : "") + "</div>"; }).join("") + (l.length > 40 ? "<p class='mu c' style='padding:10px'>Còn " + (l.length - 40) + " kiện nữa</p>" : "") : "") +
    "</div><div class='foot'>" + (t.left.length || fr.length ? "<button class='btn' id='xt'>Quét sót? Tích tay</button>" : "") + "<button class='btn pk' id='xd'>Xong xe " + tr.k + "</button></div>";
}
function vTick() {
  var t = truck(tr.k), fr = free(), n = 0, list = function (l) { return l.map(function (x) { var on = tr.pick[x.no] && x.status === "done"; if (on) n++; return "<button class='ln" + (x.status === "done" ? "" : " d") + "' data-c='" + x.no + "'" + (x.status === "done" ? "" : " disabled") + "><i class='ck" + (on ? " on" : "") + "' style='font-style:normal'>" + (on ? "✓" : "") + "</i><div><b>Kiện " + x.no + "</b><div class='mu'>" + (x.status === "done" ? esc(inside(x)) : "đang mở sửa") + "</div></div></button>"; }).join(""); };
  var a = list(t.left), b = list(fr);
  return "<div class='body' data-v='xe2'>" + (t.left.length ? "<h1>Còn " + t.left.length + " kiện chưa quét</h1><p class='mu' style='margin:4px 0 6px'>Nhìn thấy kiện trên xe rồi mới tích</p>" + a : "") + (fr.length ? "<h1" + (t.left.length ? " style='margin-top:20px'" : "") + ">" + fr.length + " kiện chưa xếp xe nào</h1><p class='mu' style='margin:4px 0 6px'>Nhìn thấy kiện trên xe rồi mới tích</p>" + b : "") + (t.left.length || fr.length ? "" : "<h1>Không còn kiện nào chưa quét</h1>") +
    "</div><div class='foot'>" + (n ? "<button class='btn pk' id='xg'>" + n + " kiện đã lên xe " + tr.k + "</button>" : "") + "<button class='btn' id='xq'>Quay lại quét</button></div>";
}
/* Quét tem lúc đang xếp xe: báo ngay trên máy, rồi máy chủ kiểm lại lần nữa */
function gotLoad(r) {
  var k = tr.k, x, at, no = r.no; if (!k) return err("Chọn xe trước", "Bấm vào xe đang xếp rồi mới quét kiện.");
  if (r.kind === "otherbox") return err("Tem của đơn khác", "Vừa quét " + r.code + "\nĐợt này có mã phiếu " + job.ord + ". Không cho lên xe " + k + ".");
  if (r.kind !== "box") return err("Đây không phải tem kiện", "Vừa quét " + r.code + "\nĐang xếp xe " + k + ", quét mã trên tem kiện.");
  if (S.merged.has(no)) return err("Kiện " + no + " đã gộp", "Hàng đã chuyển sang kiện " + D.movedTo(S, no) + ". Bóc tem " + no + " bỏ đi, quét tem kiện " + D.movedTo(S, no) + ".");
  x = S.boxes.get(no); if (!x) return err("Không có kiện " + no, "Đợt này chưa có kiện " + no + ". Không cho lên xe.");
  if (x.status !== "done") return err("Kiện " + no + " chưa đóng xong", (users[x.user] || "Có người") + " đang mở kiện này. Đóng xong rồi mới cho lên xe.");
  at = D.truckOf(job, x); if (at === k && x.load) { tr.last = { no: no, again: true }; sound(true); return draw(); }
  if (at && at !== k && D.outAt(job, at)) return err("Kiện " + no + " đã xuất", "Kiện này đã xuất theo xe " + at + ". Để riêng ra, báo quản lý.");
  if (at && at !== k) return layerErr("Kiện " + no + " đang ở xe " + at, (x.load ? (x.load.user === me.id ? "Bạn" : users[x.load.user] || "Có người") + " đã quét kiện này lên xe " + at + "." : "Quản lý xếp kiện này cho xe " + at + ".") + "\nChuyển sang xe " + k + " không?", [["Chuyển sang xe " + k, "pk", function () { closeLayer(); loadBox(no, at); }], ["Không, quét kiện khác", "", function () { closeLayer(); draw(); }]]);
  loadBox(no);
}
function loadBox(no, from) { tr.last = { no: no }; if (tr.pick) delete tr.pick[no]; sound(true); push({ type: "load", box: no, ref: tr.k, from: from }); draw(); }
/* Máy chủ không nhận (máy khác vừa quét lên xe khác, xe vừa xuất…): chặn màn hình cho tới khi người quét bấm đã hiểu */
function loadBad() {
  var is = function (r) { return r.type === "load" || r.type === "unload"; }; if (!tr || !refused.some(is)) return;
  tr.bad = (tr.bad || []).concat(refused.filter(is)); refused = refused.filter(function (r) { return !is(r); }); saveQ(); tr.last = null; sound(false);
  layer("stop", "<h2>" + (tr.bad.length > 1 ? tr.bad.length + " kiện chưa ghi được" : "Kiện " + tr.bad[0].box + (tr.bad[0].type === "load" ? " chưa lên được xe" : " chưa bỏ khỏi xe")) + "</h2><p>" + esc(tr.bad.map(function (r) { return "Kiện " + r.box + ": " + r.why; }).join("\n")) + "</p><p>Xem lại kiện rồi quét lại.</p><div class='sp'></div>", [["Đã hiểu", "", function () { if (tr) tr.bad = null; closeLayer(); draw(); }]]);
  setTimeout(poll, 0);
}
function bindTruck() {
  var on = function (id, f) { if ($(id)) $(id).onclick = f; };
  on("dv", function () { toMenu(); draw(); }); each("[data-w]", function (y) { y.onclick = function () { setWork(y.dataset.w); if (work === "kiem") return KIEM.open(); draw(); poll(); }; }); if (!tr) return;
  on("tc", function () { tr = { k: 0 }; draw(); });
  each("[data-t]", function (y) { y.onclick = function () { tr = { k: +y.dataset.t }; draw(); poll(); }; });
  each("[data-u]", function (y) { y.onclick = function () { var n = +y.dataset.u, k = tr.k; ask("Bỏ kiện " + n + " khỏi xe " + k + "?", "Dùng khi quét nhầm hoặc đã lấy kiện xuống.", "Bỏ khỏi xe", function () { closeLayer(); tr.last = null; push({ type: "unload", box: n, ref: k }); draw(); }); }; });
  on("xt", function () { tr.pick = {}; draw(); }); on("xq", function () { tr.pick = null; draw(); });
  each("[data-c]", function (y) { y.onclick = function () { var n = y.dataset.c; if (tr.pick[n]) delete tr.pick[n]; else tr.pick[n] = 1; draw(); }; });
  on("xg", function () { var ns = Object.keys(tr.pick).map(Number).filter(function (n) { var y = S.boxes.get(n), at = y && D.truckOf(job, y); return y && y.status === "done" && !y.load && (!at || at === tr.k); }); ns.forEach(function (n) { push({ type: "load", box: n, ref: tr.k, hand: 1 }, true); }); tr.pick = null; tr.last = null; saveQ(); refold(); sound(true); toast("Đã ghi " + ns.length + " kiện lên xe " + tr.k); draw(); flush(); });
  on("xd", function () {
    var k = tr.k, t = truck(k); if (queue.length) { flush(); return err("Còn " + queue.length + " lần quét chưa gửi", "Chờ có mạng, máy tự gửi hết rồi mới bấm xong xe " + k + "."); }
    var end = function () { closeLayer(); if (t.crew.indexOf(me.id) >= 0) push({ type: "xong", ref: k }); tr = { k: 0 }; toast("Xong xe " + k + ": " + t.on.length + " kiện"); draw(); };
    if (!t.left.length) return end();
    layer("ask", "<h2>Còn " + t.left.length + " kiện chưa quét</h2><p>Kiện " + esc(D.ranges(t.left.map(function (y) { return y.no; }))) + "</p><p>Kiện đã nằm trên xe thì quét hoặc tích tay cho đủ. Kiện không đi xe này thì báo quản lý bỏ khỏi xe.</p><div class='sp'></div>", [["Quay lại quét", "pk", function () { closeLayer(); draw(); }], ["Vẫn xong xe " + k, "", end]]);
  });
}
function vSku(b) {
  var k = K(), ls = k.ids.map(lineOf).filter(function (l) { return l.need || l.got || !l.old; }).sort(cmp), todo = ls.filter(function (l) { return !D.isDone(l); }), h = "<div class='body' data-v='sku'>", no = b ? "" : "<button class='btn pk' id='nw'" + (opening ? " disabled" : "") + ">Mở thùng mới</button>";
  var list = function () { return ls.map(function (l) { return row(l.loc, !l.qty ? "ngoài hệ thống" + (l.got ? ", đã lấy " + nf(l.got) : "") : D.isDone(l) ? l.short ? "đã lấy " + nf(l.got) + ", kệ hết hàng" : "đã lấy " + nf(l.got) + " ✓" : (l.got ? "đã lấy " + nf(l.got) : todo[0] === l ? "đi kệ này trước" : ""), D.left(l), "data-p='" + l.id + "'", D.isDone(l)); }).join(""); };
  if (!todo.length && k.left && !seek) {
    var bx = {}; S.boxes.forEach(function (x) { x.items.forEach(function (it) { if (it.user && lineOf(it.line).sku === sku) bx[x.no] = (bx[x.no] || 0) + it.qty; }); });
    var t = Object.keys(bx).map(function (n) { return n + ": " + nf(bx[n]); });
    return h + "<div class='res o'><b>Thiếu " + nf(k.left) + "</b>" + esc(sku) + "</div>" + row("Hệ thống", "", k.need) + row("Đã nhặt", t.length ? "thùng " + t.slice(0, 6).join(" · ") + (t.length > 6 ? " …" : "") : "", k.got) + "<p class='mu' style='margin-top:12px'>Đã qua hết các kệ của mã này. Tìm thấy thêm thì quét lại SKU, không thì báo thiếu.</p></div><div class='foot'><button class='btn pk' id='lk'>Báo thiếu " + nf(k.left) + "</button><button class='btn' id='sk'>Tìm tiếp, chưa hết</button></div>";
  }
  if (todo.length && !k.left) {
    var l = todo[0];
    return h + "<div class='res k'><b>Đủ " + nf(k.got) + "</b>" + esc(sku) + "</div><p class='c' style='font-size:18px;margin-top:16px'>" + (todo.length > 1 ? "Còn " + todo.length + " kệ phải nhìn lại" : "Nhìn lại kệ này còn hàng không") + "</p><p class='c' style='font-size:28px;font-weight:700;overflow-wrap:anywhere'>" + esc(l.loc) + "</p><p class='c mu' style='margin-top:10px'>Còn hàng thì là hàng thừa: đếm rồi mang ra khu hàng thừa.</p></div><div class='foot'><button class='btn pk' id='em' data-e='" + l.id + "'>Kệ trống</button>" + "<button class='btn' data-p='" + l.id + "'>Còn hàng, đếm số thừa</button>" + "</div>";
  }
  h += "<div class='ok'><span class='mu'>SKU</span><b>" + esc(sku) + "</b><em>Đã nhận</em></div>";
  if (k.oldBoxes.length) h += "<div class='res o' style='text-align:left;padding:10px 12px;font-weight:400'><strong style='display:block;font-size:18px'>Bỏ qua thùng " + esc(D.ranges(k.oldBoxes)) + "</strong>Đã đóng và đánh dấu từ trước, " + nf(k.old) + " cái</div>";
  h += "<div style='display:flex;margin-bottom:8px'><span style='flex:1'>" + (k.oldBoxes.length ? "Còn lẻ" : "Hệ thống") + " <b>" + nf(k.need) + "</b></span><span>Còn <b>" + nf(k.left) + "</b></span></div>";
  if (shared(sku)) { var by = {}; S.boxes.forEach(function (x) { x.items.forEach(function (it) { if (it.user && lineOf(it.line).sku === sku) by[it.user] = (by[it.user] || 0) + it.qty; }); });
    h += "<p class='mu'>Đang cùng làm</p>" + D.owners(job, sku).map(function (u) { var o = null; S.boxes.forEach(function (x) { if (x.user === u && x.status === "open" && x.only === sku) o = x; }); return row(u === me.id ? "Bạn" : users[u] || "?", o ? "đang mở thùng " + o.no : "", by[u] || 0); }).join("") + "<div style='height:12px'></div>"; }
  return h + "<div class='wait'>Bấm vào kệ để lấy hàng</div>" + list() + "</div><div class='foot'>" + (todo.length || !k.left ? "" : "<button class='btn pk' id='lk'>Báo thiếu " + nf(k.left) + "</button>") + (no || full(b)) + (myList().todo.length > 1 ? "<div class='two'><button class='btn' id='bk'>Danh sách mã</button><button class='btn' id='rt'>Trả lại mã</button></div>" : "<button class='btn' id='rt'>Trả lại mã</button>") + "</div>";
}
function vQty(b) {
  var l = lineOf(line), k = K(), act = b && b.total && qty === "";
  return "<div class='body' data-v='qty' style='padding-bottom:4px'><div class='ok'><span class='mu'>Kệ</span><b>" + esc(shelf) + "</b>" + (k.ids.length > 1 ? "<button class='tag' id='dk'>Đổi kệ</button>" : "<em>✓</em>") + "</div><div style='display:flex'>" + (k.left ? (l.qty ? "<span style='flex:1'>Kệ này còn <b>" + nf(D.left(l)) + "</b></span>" : "<b style='flex:1;color:#6b4a00'>Kệ ngoài hệ thống</b>") + "<span>Cả mã còn <b>" + nf(k.left) + "</b></span>" : "<b style='color:#b3261e'>Đã đủ số, còn hàng là hàng thừa</b>") + "</div>" + (k.oldBoxes.length ? "<div class='mu' style='color:#6b4c00;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>Bỏ qua thùng " + esc(D.ranges(k.oldBoxes)) + ", đóng từ trước</div>" : "") + (shared(sku) ? "<div class='mu' style='white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>Đang cùng làm: " + esc(D.owners(job, sku).filter(function (u) { return u !== me.id; }).map(function (u) { return users[u] || "?"; }).join(", ")) + "</div>" : "") + "<div class='inp" + (qty === "" ? " e" : "") + "' id='qv'>" + (qty === "" ? "Gõ số đếm được, hoặc quét từng cái" : nf(qty)) + "</div>" + (byScan ? "<div class='mu c'>Đang đếm bằng quét. Gõ số nếu quét dư.</div>" : "") + keys() + "</div><div class='foot'>" +
    (!b && k.left ? "<button class='btn pk' id='nw'" + (opening ? " disabled" : "") + ">Mở thùng mới</button>" : act ? "<button class='btn pk' id='cl'>Thùng đầy, đóng thùng " + b.no + "</button>" : "<button class='btn pk' id='ad'" + (sending ? " disabled" : "") + ">" + (sending ? "Đang ghi…" : !k.left ? "Báo thừa" + (qty === "" ? "" : " " + nf(qty) + " cái") : qty === "" ? "Bỏ vào thùng " + b.no : "Bỏ " + nf(qty) + " cái vào thùng " + b.no) + "</button>") +
    "<div class='two'><button class='btn' id='bk'>Quay lại</button>" + (D.isDone(l) ? "" : "<button class='btn bad' id='sh'>" + (l.got ? "Kệ đã hết hàng" : "Kệ không có hàng") + "</button>") + "</div></div>";
}
function vSize(b) {
  var d = size.d.map(Number), ok = d[0] && d[1] && d[2], u = usual();
  return "<div class='body' data-v='size' style='padding-bottom:4px'><h1>Kích thước thùng " + b.no + "</h1>" + (size.no ? "<p class='mu' style='white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>Trong thùng: " + D.boxItems(S, b).map(function (x) { return esc(x.sku) + " ×" + nf(x.qty); }).join(", ") + "</p>" : "") + "<div class='kt'>" + ["Dài", "Rộng", "Cao"].map(function (t, i) { return "<button data-i='" + i + "' class='" + (size.i === i ? "on" : "") + "'>" + t + "<u>" + (size.d[i] || "&nbsp;") + "</u></button>"; }).join("<s>×</s>") + "</div><p class='c' style='font-size:18px'>" + (ok ? "<b style='font-size:28px;color:#1f7a55'>" + D.m3(D.cbm(d)) + "</b> khối" : "<span class='mu'>Nhập theo cm, máy tự ra số khối</span>") + "</p>" +
    (u.length ? "<div class='names' style='margin:4px -4px'>" + u.map(function (x) { return "<button data-z='" + x + "' class='" + (x === size.d.join("×") ? "on" : "") + "' style='padding:8px 12px;font-size:14px'>" + x + "</button>"; }).join("") + "</div>" : "") + keys() + "</div><div class='foot'><button class='btn pk' id='sv'>" + (!ok ? "Tiếp" : size.no && !size.from ? "Lưu" : "Lưu và in tem") + "</button>" + (!size.no ? "<button class='btn' id='bk'>Chưa đóng, quay lại</button>" : ok && !size.from ? "<div class='two'><button class='btn' id='sp'>Lưu và in tem</button><button class='btn' id='bk'>Quay lại</button></div>" : "<button class='btn' id='bk'>Quay lại</button>") + "</div>";
}
/* Gộp thùng: chờ quét thùng nhận, rồi xem lại hàng sau khi gộp */
function vMerge() {
  var x = S.boxes.get(mg.from), y = mg.to ? S.boxes.get(mg.to) : null, box = function (t, m) { return "<div class='res' style='background:#efe9fb;color:#5b49a8;padding:10px;margin-bottom:4px'><b>" + t + "</b>" + m + "</div>"; }, dis = opening ? " disabled" : "";
  if (!x) return "<div class='body'></div>";
  if (!y) return "<div class='body' data-v='mg'>" + box("Thùng " + x.no, nf(x.total) + " cái, sắp đổ sang thùng khác") + "<div class='c' style='font-size:34px;color:#5b49a8;line-height:1.4'>↓</div><div class='wait'>Quét mã thùng nhận hàng</div><p class='mu c' style='margin-top:12px'>Chọn thùng còn chỗ trống</p></div><div class='foot'><button class='btn' id='bk'>Quay lại</button></div>";
  var its = D.boxItems(S, y).map(function (i) { return row(i.sku, "sẵn trong thùng " + y.no, i.qty); }).concat(D.boxItems(S, x).map(function (i) { return row(i.sku, "từ thùng " + x.no + " sang", i.qty); }));
  return "<div class='body' data-v='mg2'>" + box(x.no + " → " + y.no, "sau khi gộp có " + nf(x.total + y.total) + " cái") + "<div class='res o' style='margin:10px 0 4px;font-weight:400;font-size:16px;text-align:left'><strong>Làm theo thứ tự</strong><br>1. Đổ hết hàng thùng " + x.no + " vào " + y.no + "<br>2. Bóc tem cũ của cả hai thùng<br>3. Dán tem " + y.no + " mới</div>" + its.join("") + "<p class='mu' style='margin-top:8px'>Số " + x.no + " để thùng mở sau dùng lại.</p></div><div class='foot'><button class='btn pk' id='mo'" + dis + ">" + (opening ? "Đang ghi…" : "Đã đổ xong, " + (y.dim ? "in tem " + y.no + " mới" : "nhập kích thước")) + "</button><button class='btn' id='bk'" + dis + ">Quay lại</button></div>";
}
/* Lấy bớt hàng ra khỏi thùng đang mở */
function vCut(b) {
  var l = lineOf(num.line), t = sumQ(inBox(b, num.line)), n = +num.q;
  return "<div class='body' data-v='cut' style='padding-bottom:4px'><h1>Lấy ra khỏi thùng " + b.no + "</h1><div class='ok' style='margin-top:8px'><span class='mu'>SKU</span><b>" + esc(l.sku) + "</b></div><div class='ok'><span class='mu' style='width:auto;margin-right:10px'>Trả về kệ</span><b>" + esc(l.loc) + "</b></div><div style='display:flex'><span style='flex:1'>Trong thùng có <b>" + nf(t) + "</b></span>" + (n && n <= t ? "<span>Còn lại <b>" + nf(t - n) + "</b></span>" : "") + "</div><div class='inp" + (num.q ? "" : " e") + "'>" + (num.q ? nf(n) : "Gõ số cái lấy ra") + "</div>" + keys() + "</div><div class='foot'><button class='btn pk' id='ng'>" + (n ? "Lấy ra " + nf(n) + " cái" : "Lấy ra") + "</button><div class='two'><button class='btn' id='bk'>Quay lại</button><button class='btn bad' id='na'>Lấy hết " + nf(t) + " cái</button></div></div>";
}
function vBox(b) {
  var m = [], re = b.reopened; b.items.forEach(function (it) { if (m.indexOf(it.line) < 0) m.push(it.line); }); m.reverse();
  return "<div class='body' data-v='box'><h1>Thùng " + b.no + (b.reopened ? " đang mở lại" : "") + "</h1><p class='mu'>" + nf(b.total) + " cái" + (b.only ? " · thùng của mã làm chung" : "") + "</p>" + (re ? "<div class='wait' style='margin-top:8px'>Quét SKU để thêm hàng</div>" : "") + "<table style='margin-top:8px'>" + m.map(function (id) { var l = lineOf(id); return "<tr><td><b>" + esc(l.sku) + "</b><div class='mu'>Kệ " + esc(l.loc) + "</div></td><td class='n'>" + nf(sumQ(inBox(b, id))) + "</td><td class='x' style='width:92px'><button class='tag r' style='padding:8px 12px' data-x='" + id + "'>Bỏ bớt</button></td></tr>"; }).join("") + "</table>" + (b.items.size ? "" : "<p class='c mu' style='padding:20px'>Thùng còn trống</p>") + "</div><div class='foot'>" +
    (re && b.items.size ? "<button class='btn pk' id='cl'>Đóng thùng " + b.no + ", in tem mới</button>" : re ? "<button class='btn' id='ex'>Bỏ thùng trống này</button>" : "<div class='two'><button class='btn' id='bk'>Nhặt tiếp</button>" + (b.items.size ? "<button class='btn pk' id='cl'>Đóng thùng</button>" : "") + "</div>") + "</div>";
}
function vSummary(b) {
  var late = !b.printed && !queue.length && Date.now() - sumAt > 20000, k = sku ? K() : null, nx = k ? k.todo.map(lineOf).sort(cmp)[0] : null, my = myList().todo.length || freeList().length;
  return "<div class='body' data-v='sum'><p class='mu c' style='font-size:16px'>Đã đóng thùng số</p><div class='c' style='font-size:84px;font-weight:700;line-height:1.05;color:#5b49a8'>" + b.no + "</div><p class='c' style='font-weight:700'>" + nf(b.total) + " cái" + (b.dim ? " · " + D.dimText(b.dim) + " · " + D.m3(D.cbm(b.dim)) + " khối" : "") + "</p>" +
    (late ? "<div class='res r' style='margin-top:12px'>Máy in chưa nhận tem " + b.no + "<br>Báo quản lý xem trạm in</div>" : b.reopened ? "<div class='res o' style='margin-top:12px'><b style='font-size:26px'>Bóc tem cũ</b>rồi dán tem " + b.no + " mới</div>" : "<div class='res k' style='margin-top:12px;font-size:20px'>Lấy tem " + b.no + " dán vào thùng</div>") +
    "<p class='mu c' style='margin:8px 0 4px'>" + (queue.length ? "Đang chờ mạng, có mạng lại là tem in ra" : b.printed ? "Đã gửi máy in. Muốn chắc thì quét tem vừa dán" : late ? "Thùng đã ghi xong, chỉ thiếu tem" : "Đang gửi máy in…") + "</p>" +
    (k ? "<div class='ok' style='margin-top:12px'><span class='mu'>SKU</span><b>" + esc(sku) + "</b></div><p class='c' style='font-size:19px'>Còn <b>" + nf(k.left) + "</b> cái" + (nx ? ", kệ tiếp<br><b style='white-space:nowrap'>" + esc(nx.loc) + "</b>" : "") + "</p>" : "") +
    "</div><div class='foot'>" + (k ? k.left && k.todo.length ? "<button class='btn pk' id='nw' style='font-size:20px'>Mở thùng mới, nhặt tiếp</button>" : "<button class='btn pk' id='bk'>Làm tiếp mã này</button>" : "<button class='btn pk' id='bk'>" + (my ? "Mã tiếp theo" : "Xong") + "</button>") + "<div class='two'><button class='btn' id='rp'>In lại tem</button><button class='btn' id='ro'>Mở lại thùng</button></div></div>";
}
function bind(b) {
  var b2 = summary, on = function (id, f) { if ($(id)) $(id).onclick = f; };
  each("[data-n]", function (x) { x.onclick = function () { enterBox(+x.dataset.n); }; });
  on("eg", entGo); on("eu", function () { ent.line = -1; draw(); }); on("ex", function () { push({ type: "cancel", box: b.no }); bx = !!b.free; showBox = false; draw(); }); each("[data-el]", function (x) { x.onclick = function () { ent.line = +x.dataset.el; ent.loc = lineOf(ent.line).loc; draw(); }; });
  bindTruck(); on("out", logout); on("tb", function () { if (size || mg) return; if (num) { num = null; return draw(); } if (b.reopened) return; showBox = !showBox; summary = null; draw(); });
  on("cl", function () { startClose(b); }); on("sv", function () { saveSize(); }); on("sp", function () { saveSize(true); });
  on("mo", function () { var y = S.boxes.get(mg.to); if (y.dim) return doMerge(); size = { no: y.no, from: mg.from, d: ["", "", ""], i: 0, was: "" }; draw(); }); on("ng", numGo); on("na", function () { num.q = String(sumQ(inBox(b, num.line))); numGo(); });
  on("on", function () { var o = odd; odd = null; report(o.loc, o.sku); });
  on("bk", function () { if (opening) return; if (size) size = null; else if (mg) { if (mg.to) mg.to = 0; else mg = null; } else if (num) num = null; else if (ent) { if (sending) return; if (b.free && ent.line && entLines(ent.sku).length > 1) { ent.line = 0; ent.q = ""; } else ent = null; } else if (odd) odd = null; else if (summary) { summary = null; if (sku && !line && K().left && K().todo.length) nextShelf(); } else if (showBox) showBox = false; else if (bx) { bx = false; saved = null; } else if (line) { line = null; qty = ""; } else { sku = null; seek = false; } draw(); });
  on("dk", function () { line = null; qty = ""; draw(); }); on("rt", giveBack); on("ad", confirmQty); on("sh", askShort); on("nw", openBox); on("rp", function () { reprint(b2); }); on("ro", function () { boxMenu(S.boxes.get(b2)); });
  on("lk", function () { var k = K(), n = k.left; push({ type: "lack", line: k.ids[0], qty: n }); sound(true); toast("Đã báo thiếu " + nf(n)); finish(); draw(); });
  on("sk", function () { seek = true; draw(); }); on("em", function () { empty(+$("em").dataset.e); });
  on("rf", function () { layer("ask", "<h2>Chưa ghi được</h2><p style='font-size:16px'>" + refused.map(function (r) { return (r.box ? "Thùng " + r.box + ": " : "") + (r.type === "put" ? "+" + r.qty + " " + esc(r.sku) : { close: "đóng thùng", void: "bỏ ra", dim: "kích thước", reprint: "in lại tem", lack: "báo thiếu " + esc(r.sku), extra: "báo thừa " + esc(r.sku), cancel: "bỏ thùng trống", load: "lên xe", unload: "bỏ khỏi xe", xong: "xong xe" }[r.type] || "báo cáo") + " (" + esc(r.why) + ")"; }).join("\n") + "</p><p>Kiểm lại hàng trong thùng và báo quản lý.</p><div class='sp'></div>", [["Đã báo quản lý", "pk", function () { refused = []; saveQ(); closeLayer(); draw(); }], ["Để sau", "", function () { closeLayer(); draw(); }]]); });
  each("[data-k]", function (x) { x.onclick = function () { key(x.dataset.k); }; });
  each("[data-i]", function (x) { x.onclick = function () { size.i = +x.dataset.i; size.fresh = -1; draw(); }; });
  each("[data-z]", function (x) { x.onclick = function () { size.d = x.dataset.z.split("×"); size.i = 0; size.fresh = -1; draw(); }; });
  each("[data-s]", function (x) { x.onclick = function () { pick(x.dataset.s); }; });
  each("[data-p]", function (x) { x.onclick = function () { stand(+x.dataset.p); draw(); }; });
  each("[data-x]", function (x) { x.onclick = function () { num = { line: +x.dataset.x, q: "" }; draw(); }; });
}
/* Mở trang bằng thẻ: lấy mã rồi xóa khỏi thanh địa chỉ. Trang đang mở sẵn mà quét bằng camera thì trình duyệt chỉ đổi phần sau dấu #. */
function fromLink() { var c = D.cardOf(location.hash); if (location.hash) try { history.replaceState(null, "", location.pathname); } catch (_) {} return c; }
window.addEventListener("hashchange", function () { var c = fromLink(); if (c) card(c); });
/* Quét bằng camera có thể mở thêm trang mới: trang cũ thấy đổi người thì tự tải lại, không giữ người cũ */
window.addEventListener("storage", function (e) { if (e.key !== "dt-token") return; var t = null; try { t = e.newValue ? JSON.parse(e.newValue) : null; } catch (_) {} if (t !== token) location.reload(); });
var KIEM = window.KIEM({ $: $, esc: esc, nf: nf, LS: LS, call: call, sound: sound, toast: toast, err: err, ask: ask, closeLayer: closeLayer, keys: keys, each: each, focus: focus, bars: kkBars, menu: menu, expired: expired, renew: renew,
  me: function () { return me; }, token: function () { return token; }, net: function () { return net; }, layer: function () { return openLayer; }, scanned: function () { scanAt = Date.now(); }, enterLate: function () { return Date.now() - scanAt < 500; },
  stop: function (t, m, b) { layerErr(t, m, [[b, "pk", function () { closeLayer(); KIEM.draw(); }]]); }, show: function (t, m, b, fn) { layer("ask", "<h2>" + esc(t) + "</h2><p>" + esc(m) + "</p><div class='sp'></div>", [[b, "pk", function () { closeLayer(); fn(); }], ["Để sau", "", function () { closeLayer(); KIEM.draw(); }]]); } });
focus(); var first = fromLink(); if (first) { if (!token) who(); card(first); } else if (token && me) start(); else who();
})();
