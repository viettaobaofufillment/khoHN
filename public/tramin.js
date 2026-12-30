/* In tem tự động trên máy tính nối máy in: nhân viên bấm "Đóng thùng" trên PDA là tem tự ra. Có 2 cách mở:
   - Trang quản lý /nx/, tab Đóng thùng, Cài đặt, bật "In tem trên máy này" (window.TRAMIN, giao diện ở /dongthung.js).
   - Cửa sổ riêng /nx/?tram=1, mở bằng file "Mở trạm in".
   Máy chủ tự báo khi có tem mới (/tin.js); rớt đường dây thì 3 giây hỏi một lần. Nhận từng tem rồi gọi lệnh in của trình duyệt. Muốn không hiện hộp hỏi in thì mở Chrome/Edge
   bằng file "Mở trạm in" (có --kiosk-printing). Máy này chỉ giữ quyền in, không giữ quyền quản lý. */
(() => {
if (location.pathname.split("/")[1] !== "nx" || !document.getElementById("dtView") || !window.NX) return;
const SOLO = new URLSearchParams(location.search).has("tram"); if (SOLO) window.TRAM = true;   // cửa sổ riêng: báo cho /dongthung.js không vẽ phần quản lý
const $ = id => document.getElementById(id), N = window.NX, V = $("dtView"), AUTO = new URLSearchParams(location.search).has("tudong");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN");
const hm = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }), uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(_){ return d; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(_){} };
const SIZES = [["100x150", "100 × 150 mm"], ["150x100", "150 × 100 mm (ngang)"], ["100x100", "100 × 100 mm"], ["100x80", "100 × 80 mm"], ["80x80", "80 × 80 mm"]];
const R = { token:get("tram-token", null), uid:get("tram-uid", null) || uid(), log:get("tram-log", []), size:get("tram-size", "100x150"), paused:false, hold:0, waiting:0, last:0, act:Date.now(), err:"", busy:false, now:null, first:true, on:!SOLO && !!get("tram-on", false), run:SOLO, other:false };
put("tram-uid", R.uid);
if (SOLO) document.title = "Trạm in tem · Kho HN", document.querySelector('.tab[data-tab="dong"]').click(), $("dtNav")?.remove();

async function call(act, body, token){
  let r; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
  try { r = await fetch("/api/nx/pack/" + act, { method: body ? "POST" : "GET", cache:"no-store", signal:ctl.signal, headers:{ "content-type":"application/json", "x-pack-token":token || "" }, body: body ? JSON.stringify(body) : undefined }); } catch(_){ throw new Error("không có mạng"); } finally { clearTimeout(t); }
  const j = await r.json().catch(() => null); if (!r.ok || !j){ const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; throw e; } return j;
}

/* ---------- In một tem: chữ là ảnh đen trắng, mã vạch là nét vẽ cho sắc, khổ giấy đúng bằng khổ tem ---------- */
function sheet(pages){
  const cv = document.createElement("canvas"), one = pg => { const g = N.paint(cv, pg, 12), im = g.getImageData(0, 0, cv.width, cv.height), p = im.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i+1] = p[i+2] = p[i] < 150 ? 0 : 255; g.putImageData(im, 0, 0);
    return `<div class="p"><img src="${cv.toDataURL("image/png")}"><svg viewBox="0 0 ${pg.w} ${pg.h}" shape-rendering="crispEdges">${pg.bars.map(b => `<rect x="${b[0].toFixed(3)}" y="${b[1].toFixed(3)}" width="${b[2].toFixed(3)}" height="${b[3].toFixed(3)}"/>`).join("")}</svg></div>`; };
  const { w, h } = pages[0];
  return `<!doctype html><html><head><meta charset="utf-8"><title>Tem thung</title><style>@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0;background:#fff}.p{position:relative;width:${w}mm;height:${h - .3}mm;overflow:hidden;break-after:page}.p:last-child{break-after:auto}img,svg{position:absolute;left:0;top:0;width:${w}mm;height:${h}mm}</style></head><body>${pages.map(one).join("")}</body></html>`;
}
const frames = [];
async function print(pages){
  const f = document.createElement("iframe"); f.className = "tramf"; f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0"; f.srcdoc = sheet(pages);
  await new Promise((ok, no) => { f.onload = ok; f.onerror = () => no(new Error("không dựng được tem")); document.body.appendChild(f); });
  await Promise.all([...f.contentDocument.images].map(i => i.decode()));
  await new Promise(ok => { let t = 0; const end = () => { clearTimeout(t); ok(); }; f.contentWindow.addEventListener("afterprint", end, { once:true }); f.contentWindow.focus(); f.contentWindow.print(); t = setTimeout(end, 4000); });
  frames.push(f); while (frames.length > 3) frames.shift().remove();   // giữ khung vài tem gần nhất, xóa ngay có thể làm hỏng lệnh in đang chạy
}
const wh = () => R.size.split("x").map(Number);
function pagesOf(l){ const [w, h] = wh(), O = { cust:l.cust, custN:l.custN, total:null, code:n => l.ord + "-" + n };
  return N.labelPages(O, { n:l.box, pcs:l.items.reduce((a, x) => a + x.qty, 0), items:l.items, size: l.dim ? `${l.dim.join("×")} cm · ${(l.dim[0] * l.dim[1] * l.dim[2] / 1e6).toFixed(3).replace(".", ",")} m³` : "", who: l.who ? `${l.who} · ${hm(l.closed || Date.now())}` : "" }, w, h, true); }

/* ---------- Vòng lặp: nhận tem → in → ghi vào danh sách ---------- */
async function step(){
  if (R.busy || !R.run || !R.token || R.paused || R.hold) return; R.busy = true;
  try {
    if (R.first){ const j = await call("pull", { uid:R.uid, peek:true }, R.token); R.waiting = j.waiting; R.last = Date.now(); if (j.waiting > 10){ R.hold = j.waiting; return; } R.first = false; }
    while (!R.paused && R.run){
      const j = await call("pull", { uid:R.uid }, R.token); R.waiting = j.waiting; R.last = Date.now(); R.err = "";
      if (j.skip){ put("tram-uid", R.uid = uid()); continue; }
      if (!j.label) break;
      const l = j.label; R.act = Date.now(); R.now = l; draw(); await print(pagesOf(l));
      put("tram-uid", R.uid = uid()); R.now = null;
      R.log = [{ job:l.job, box:l.box, who:l.who, qty:l.items.reduce((a, x) => a + x.qty, 0), at:Date.now() }, ...R.log].slice(0, 60); put("tram-log", R.log); draw();
    }
  } catch(e){ R.now = null; if (e.status === 401){ R.token = null; put("tram-token", null); if (!SOLO) return void await renew(); return login("Trạm in đã hết phiên, quản lý nhập lại mã PIN."); } R.err = e.message; }
  finally { R.busy = false; if (more){ more = false; due = 0; } draw(); }
}
/* Đường dây báo tin chỉ mở khi máy này đang in. Có tin "in" thì hỏi ngay; đang nối vẫn 30 giây hỏi lại một lần cho chắc */
let wire = null, more = false;
const link = () => { const on = R.run && R.token; if (on && !wire && window.KhoTin) wire = KhoTin("nx/pack/live", () => R.run && R.token ? KhoTin.code("t", R.token) : null, m => { if (m.in){ R.act = Date.now(); if (R.busy) more = true; else { due = 0; tick(); } } }, () => { due = 0; }); else wire?.kick(); };
let due = 0; const tick = () => { link(); if (Date.now() >= due){ due = Date.now() + (wire?.on ? 30000 : Date.now() - R.act > 600000 ? 8000 : 3000); step(); } else clock(); };
function begin(){   // hẹn giờ chạy trong Worker: cửa sổ bị che hoặc thu nhỏ thì trình duyệt làm chậm hẹn giờ thường, tem sẽ ra trễ
  try { const w = new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),1000)"], { type:"text/javascript" }))); w.onmessage = tick; w.onerror = () => setInterval(tick, 1000); } catch(_){ setInterval(tick, 1000); }
  const awake = () => { if (!document.hidden) navigator.wakeLock?.request("screen").catch(() => {}); }; document.addEventListener("visibilitychange", awake); awake();
}

/* ---------- Màn hình ---------- */
async function login(msg){   // ô PIN không dùng type=password: trình duyệt sẽ mời lưu mã của quản lý trên máy ở kho
  V.innerHTML = `<div class="card"><h2>Trạm in tem</h2><div class="status" id="tSt">Đang tải…</div></div>`;
  let w; try { w = await call("who"); } catch(e){ $("tSt").textContent = "Chưa nối được máy chủ: " + e.message + ". Đang thử lại…"; return setTimeout(() => R.token || login(msg), 5000); }
  const ql = w.users.filter(u => u.role === "ql");
  V.innerHTML = `<div class="card"><h2>Trạm in tem</h2><div class="muted" style="font-size:13px">Quản lý nhập mã PIN một lần để máy này được in tem. Máy chỉ giữ quyền in, không vào được phần quản lý.</div>${ql.length ? `<form class="nxopts" id="tF"><label>Quản lý<select id="tU">${ql.map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN<input type="text" id="tP" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off" style="-webkit-text-security:disc"></label><button class="btn primary">Mở trạm in</button></form>` : ""}<div class="status" id="tSt" role="status">${ql.length ? esc(msg || "") : "Chưa có quản lý. Vào tab Đóng thùng đặt mã PIN quản lý trước."}</div></div>`;
  if (ql.length) $("tF").onsubmit = async e => { e.preventDefault(); const s = $("tSt"); s.className = "status"; s.textContent = "Đang vào…";
    try { const j = await call("login", { user:$("tU").value, pin:$("tP").value }), t = await call("tram", {}, j.token); call("logout", {}, j.token).catch(() => {}); R.token = t.token; put("tram-token", R.token); R.err = ""; frame(); due = 0; } catch(x){ s.className = "status err"; s.textContent = x.message; } };
}
function frame(){
  V.innerHTML = `<div class="card"><div class="row"><h2>Trạm in tem</h2><span class="nxchip" id="tOn"></span><span class="spacer"></span><button class="btn sm" id="tTry">In thử 1 tem</button><button class="btn sm" id="tPa"></button></div>
    <div class="muted" style="font-size:13px">Để trang này mở trên máy tính nối máy in. Nhân viên bấm “Đóng thùng” trên PDA là tem tự ra.</div>
    <div class="status err" id="tEr" role="alert" hidden></div><div class="row" id="tHo" hidden style="flex-wrap:wrap"><b id="tHoT"></b><button class="btn primary" id="tHoG"></button></div>
    <div class="nxstat"><div><b id="tN"></b><span>tem đã in hôm nay</span></div><div><b id="tW"></b><span>đang chờ in</span></div><div><b id="tL"></b><span>nối với máy chủ</span></div></div>
    <div class="nxopts"><label>Khổ tem<select id="tSz">${SIZES.map(s => `<option value="${s[0]}">${s[1]}</option>`).join("")}</select></label></div>
    <div class="tblwrap"><table><thead><tr><th>Thùng</th><th>Người đóng</th><th class="r">Số cái</th><th>Tem</th><th></th></tr></thead><tbody id="tB"></tbody></table></div><div class="status" id="tSt" role="status"></div></div>
    ${AUTO ? "" : `<div class="card"><h2>Để tem tự ra, không hỏi lại</h2><div class="muted" style="font-size:13px">Cửa sổ này đang mở kiểu thường nên mỗi tem trình duyệt sẽ hỏi trước khi in. Cài một lần trên máy tính nối máy in:</div>
      <ol style="margin:8px 0 8px 20px;font-size:14px;line-height:1.7"><li>Trong Windows, chọn máy in tem làm <b>máy in mặc định</b> và đặt khổ giấy <b>100 × 150 mm</b>.</li><li>Tải file dưới đây, để ngoài màn hình chính.</li><li>Đóng trang này, bấm đúp vào file đó. Mỗi ngày mở máy lên bấm lại một lần.</li></ol><div class="row"><button class="btn primary" id="tBat">⬇ Tải file “Mở trạm in”</button></div></div>`}`;
  $("tSz").value = R.size; $("tSz").onchange = () => put("tram-size", R.size = $("tSz").value);
  $("tPa").onclick = () => { R.paused = !R.paused; due = 0; draw(); };
  $("tHoG").onclick = () => { R.hold = 0; R.first = false; due = 0; draw(); };
  $("tTry").onclick = async b => { const e = b.currentTarget; e.disabled = true; try { await print(pagesOf({ cust:"THU", custN:"TEM IN THỬ", ord:"MAYIN", box:1, who:"In thử", items:[{ sku:"TEM-IN-THU", qty:1 }] })); $("tSt").textContent = "Đã gửi tem thử tới máy in."; } catch(x){ $("tSt").textContent = "Không in được: " + x.message; } e.disabled = false; };
  if ($("tBat")) $("tBat").onclick = () => N.download(new Blob([bat()], { type:"application/octet-stream" }), "Mo_tram_in_tem.bat");
  draw();
}
const bat = () => ["@echo off", "rem Mo tram in tem Kho HN: tem tu ra may in mac dinh, khong hoi lai", 'set "P="',
  'for %%D in ("%ProgramFiles%" "%ProgramFiles(x86)%" "%LocalAppData%") do if not defined P if exist "%%~D\\Google\\Chrome\\Application\\chrome.exe" set "P=%%~D\\Google\\Chrome\\Application\\chrome.exe"',
  'for %%D in ("%ProgramFiles(x86)%" "%ProgramFiles%") do if not defined P if exist "%%~D\\Microsoft\\Edge\\Application\\msedge.exe" set "P=%%~D\\Microsoft\\Edge\\Application\\msedge.exe"',
  "if not defined P echo Khong tim thay Chrome hoac Edge. Hay cai Chrome roi mo lai.& pause & exit /b 1",
  `start "" "%P%" --kiosk-printing --user-data-dir="%LocalAppData%\\KhoHN-TramIn" --no-first-run --no-default-browser-check --disable-background-timer-throttling --disable-backgrounding-occluded-windows --app="${location.origin}/nx/?tram=1&tudong=1"`, ""].join("\r\n");
function clock(){ if (!$("tL")) return; const s = Math.round((Date.now() - Math.max(R.last, wire?.on && R.last ? wire.at : 0)) / 1000); $("tL").textContent = !R.last ? "Đang nối…" : s < 60 ? `${s} giây trước` : `${Math.floor(s / 60)} phút trước`; $("tL").style.color = R.last && s > 45 && !R.paused && !R.hold && !R.now ? "var(--danger)" : ""; }
function draw(){
  if (!SOLO) return T.onchange?.();
  if (!$("tB")) return; const day = new Date().toDateString(), on = !R.paused && !R.hold && !R.err;
  $("tOn").textContent = R.paused ? "Đang tạm dừng" : R.hold ? "Chờ xác nhận" : R.err ? "Mất kết nối" : "Đang chạy"; $("tOn").setAttribute("aria-pressed", String(on)); $("tPa").textContent = R.paused ? "Chạy tiếp" : "Tạm dừng";
  $("tEr").hidden = !R.err; $("tEr").textContent = R.err ? `Chưa in được: ${R.err}. Đang tự thử lại, tem không mất.` : ""; $("tHo").hidden = !R.hold; $("tHoT").textContent = `Có ${R.hold} tem đang chờ từ trước.`; $("tHoG").textContent = `In ${R.hold} tem`;
  $("tN").textContent = nf(R.log.filter(x => new Date(x.at).toDateString() === day).length); $("tW").textContent = nf(R.waiting + (R.now ? 1 : 0)); clock();
  const row = (x, s, b) => `<tr><td><b style="font-size:16px">${x.box}</b></td><td>${esc(x.who)}</td><td class="r">${nf(x.qty)}</td><td>${s}</td><td class="r">${b}</td></tr>`;
  $("tB").innerHTML = (R.now ? row({ ...R.now, qty:R.now.items.reduce((a, x) => a + x.qty, 0) }, "Đang in…", "") : "") + R.log.slice(0, 30).map((x, i) => row(x, `Đã gửi máy in ${hm(x.at)}`, `<button class="btn sm" data-re="${i}">In lại</button>`)).join("") || `<tr><td colspan="5" class="muted">Chưa có tem nào.</td></tr>`;
  for (const b of $("tB").querySelectorAll("[data-re]")) b.onclick = async () => { const x = R.log[+b.dataset.re]; b.disabled = true; try { await call("op", { uid:uid(), job:x.job, type:"reprint", box:x.box, after:1e15 }, R.token); $("tSt").textContent = `Đang in lại tem ${x.box}.`; R.act = Date.now(); due = 0; } catch(e){ $("tSt").textContent = "Chưa in lại được: " + e.message; b.disabled = false; } };
}

/* Một trình duyệt chỉ chạy một trạm: mở thêm cửa sổ thì cửa sổ sau đứng chờ */
const T = { R, SIZES, print, renew, onchange:null, renewBy:null, bat: () => N.download(new Blob([bat()], { type:"application/octet-stream" }), "Mo_tram_in_tem.bat"), kick: () => { R.act = Date.now(); due = 0; },
  size: v => put("tram-size", R.size = v), go: () => { R.hold = 0; R.first = false; due = 0; draw(); },
  test: () => print(pagesOf({ cust:"THU", custN:"TEM IN THỬ", ord:"MAYIN", box:1, who:"In thử", items:[{ sku:"TEM-IN-THU", qty:1 }] })),
  async start(){ if (!R.token) put("tram-token", R.token = await T.renewBy()); R.on = true; put("tram-on", true); R.first = true; R.hold = 0; R.err = ""; resume(); },
  stop(){ R.on = R.run = R.other = false; put("tram-on", null); R.hold = 0; R.err = ""; ctl?.abort(); rel?.(); ctl = rel = null; draw(); } };
let rel = null, ctl = null, begun = false;
const hold = () => { if (!R.on) return; R.other = false; R.run = true; if (!begun){ begun = true; begin(); } due = 0; draw(); return new Promise(ok => rel = ok); };
function resume(){ if (!navigator.locks) return void hold(); ctl = new AbortController(); R.other = true; navigator.locks.request("kho-tram-in", { signal:ctl.signal }, hold).catch(() => {}); setTimeout(draw, 400); }
async function renew(){ try { put("tram-token", R.token = await T.renewBy()); R.err = ""; } catch(_){ R.err = "phiên in đã hết, quản lý tắt rồi bật lại “In tem trên máy này”"; } }
const go = () => { if (R.token) frame(); else login(); begin(); return new Promise(() => {}); };
if (!SOLO){ window.TRAMIN = T; if (R.on) resume(); }
else if (!navigator.locks) go();
else { V.innerHTML = `<div class="card"><h2>Trạm in tem</h2><div class="status">Cửa sổ khác trên máy này đang in tem. Đóng cửa sổ kia thì cửa sổ này tự chạy.</div></div>`; navigator.locks.request("kho-tram-in", go); }
})();
