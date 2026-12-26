/* Đường dây báo tin: nối một lần với máy chủ, có ai ghi gì thì máy chủ gửi xuống ngay, khỏi phải hỏi liên tục.
   KhoTin(đường dẫn, lấy mã, nhận tin, vừa nối): lấy mã trả "k.<hex>" hoặc "t.<hex>", trả null là chưa nối.
   .on = đang nối. Rớt thì tự nối lại; trong lúc rớt, trang tự hỏi định kỳ như cũ. .at = lần cuối còn nghe thấy máy chủ.
   Viết kiểu cũ vì PDA cũng dùng file này. */
(function () {
"use strict";
var hex = function (s) { return Array.prototype.map.call(unescape(encodeURIComponent(s)), function (c) { return ("0" + c.charCodeAt(0).toString(16)).slice(-2); }).join(""); };
window.KhoTin = function (path, code, got, opened) {
  var T = { on: false, at: 0, kick: kick, stop: stop }, ws = null, used = null, wait = 0, tm = 0, heard = true, since = 0;
  function drop() { var w = ws; ws = null; T.on = false; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch (_) {} } }
  function stop() { clearTimeout(tm); tm = 0; used = null; drop(); }
  function again(ok) { drop(); clearTimeout(tm); wait = ok && Date.now() - since > 60000 ? 1500 : Math.min(wait * 2 || 4000, 300000); tm = setTimeout(open, wait + Math.random() * 1500); }   // nối không được thì giãn dần tới 5 phút
  function open() {
    clearTimeout(tm); tm = 0; var c = code(); if (!c || !window.WebSocket) return stop();
    if (ws && used === c) return; drop(); used = c; var w, was = false;
    try { w = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/" + path, ["kho", c]); } catch (_) { return again(false); }
    ws = w; heard = true; var slow = setTimeout(function () { if (ws === w && !was) again(false); }, 15000);
    w.onopen = function () { clearTimeout(slow); was = true; T.on = true; T.at = since = Date.now(); opened && opened(); };
    w.onmessage = function (e) { heard = true; T.at = Date.now(); if (e.data === "p") return; var m; try { m = JSON.parse(e.data); } catch (_) { return; } got(m); };
    w.onclose = w.onerror = function () { clearTimeout(slow); if (ws === w) again(was); };
  }
  function kick() { var c = code(); if (!c) return used ? stop() : undefined; if (used !== c) { wait = 0; open(); } }   // gọi lúc nào cũng được: vừa đăng nhập hoặc đổi người thì nối lại, còn không thì thôi
  function now() { if (!ws && code()) { wait = 0; open(); } }
  setInterval(function () { if (!ws || !T.on) return; if (!heard) return again(true); heard = false; try { ws.send("p"); } catch (_) { again(true); } }, 25000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) now(); });
  window.addEventListener("online", now);
  setTimeout(kick, 0); return T;
};
window.KhoTin.code = function (kind, s) { return kind + "." + hex(s); };
})();
