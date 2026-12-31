/* Tab "Hàng đến" ở /nx/ (quản lý): một trang đi theo việc trong ngày: 1. lô quá hẹn và chưa rõ ngày, 2. hàng của ngày đang xem theo từng xe (lịch thu nhỏ bên cạnh), 3. phân người; ô tìm và danh sách cả tháng thay chỗ khi dùng. Nhập lịch mở riêng (hai ô: khách báo và bên vận chuyển báo, tự khớp).
   Dữ liệu: sheet KDocs (tự lấy nếu đã nối, hoặc chép bảng rồi dán), tin nhắn khách hay bên vận chuyển dán nguyên văn, hoặc nhập tay. Máy chủ: lib/hangden.js. Cách đọc bảng và cộng: /hangden-chung.js. Dùng chung đăng nhập với tab Đóng thùng. */
(() => {
const $ = id => document.getElementById(id), V = $("hdView"), N = window.NX, H = window.HD; if (location.pathname.split("/")[1] !== "nx" || !V || !N || !H || window.TRAM) return;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN"), f1 = n => (Math.round((n + 1e-9) * 10) / 10).toLocaleString("vi-VN", { minimumFractionDigits:1 }), f2 = n => n == null ? "" : n.toLocaleString("vi-VN", { maximumFractionDigits:3 });
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } }, dm = d => d.slice(8) + "/" + d.slice(5, 7), full = d => dm(d) + "/" + d.slice(0, 4), dow = d => new Date(d + "T00:00:00Z").getUTCDay(), THU = ["Chủ nhật","Thứ Hai","Thứ Ba","Thứ Tư","Thứ Năm","Thứ Sáu","Thứ Bảy"];
const VIEC = [["boc", "Bốc dỡ hàng"], ["kiem", "Kiểm hàng đến"], ["ke", "Lên kệ"], ["don", "Dọn chỗ"]], TEN = { thue:"Thuê bốc dỡ", tu:"Tự bốc dỡ", "?":"Thiếu số khối" }, CL = { thue:"th", tu:"tu", "?":"q" };
const K = { ym:null, day:null, lots:[], viec:new Map(), today:null, kd:{}, X:null, tab:"lich", ds:false, tim:"", moQ:false, moL:false, chonVe:null, chonK:null, chonT:0, pick:null, vao:[], G:[], sua:null, Q:null, staff:new Map(), src:null, all:false, busy:false, gan:true };   // gan: xem 5 tuần quanh hôm nay, tắt thì xem cả tháng
const token = () => { try { return localStorage.getItem("dt-ql"); } catch(_){ return null; } }, keep = t => { try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} };
async function call(act, body, api = "/api/nx/hang/"){
  let r; try { r = await fetch(api + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":token() || "" }, body: body ? JSON.stringify(body) : undefined }); } catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j;
  const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; if (r.status === 401 && token()){ keep(null); K.today = null; vLogin("Hết phiên, đăng nhập lại."); } throw e;
}

/* ---------- Đăng nhập: cùng tên và mã PIN quản lý của tab Đóng thùng ---------- */
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Lịch hàng đến</h2><div class="status" id="hlS">Đang tải…</div></div>`; let w; try { w = await call("who", null, "/api/nx/pack/"); } catch(e){ return st("hlS", "Chưa dùng được: " + e.message, "err"); }
  V.innerHTML = `<div class="card"><h2>Lịch hàng đến</h2><div class="muted" style="font-size:13px">${w.setup ? "Vào tab Đóng thùng tạo quản lý trước." : "Phần này dành cho quản lý, dùng chung mã PIN với tab Đóng thùng."}</div>${w.setup ? "" : `<form class="nxopts" id="hlF"><label>Quản lý<select id="hlU">${w.users.filter(u => u.role === "ql").map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN (4–6 số)<input type="password" id="hlP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">Vào</button></form>`}<div class="status" id="hlS" role="status"></div></div>`;
  if (msg) st("hlS", msg); if (!w.setup) $("hlF").onsubmit = async e => { e.preventDefault(); try { keep((await call("login", { user:$("hlU").value, pin:$("hlP").value }, "/api/nx/pack/")).token); await enter(); } catch(x){ st("hlS", x.message, "err"); } };
}

/* ---------- Tải ---------- */
const cuoi = ym => H.cong(sau(ym, 1) + "-01", -1), sau = (ym, n) => { const [y, m] = ym.split("-").map(Number), t = y * 12 + m - 1 + n; return Math.floor(t / 12) + "-" + String(t % 12 + 1).padStart(2, "0"); };
const tuan = d => { const a = H.cong(d, -((dow(d) + 6) % 7) - 7); return [a, H.cong(a, 34)]; };   // từ thứ Hai tuần trước, 5 tuần
async function load(){
  const ym = K.ym || new Date(Date.now() + 252e5).toISOString().slice(0, 7), t = new Date(Date.now() + 252e5).toISOString().slice(0, 10), [w1, w2] = tuan(t), j = await call(`lich?from=${[H.cong(ym + "-01", -6), w1].sort()[0]}&to=${[H.cong(cuoi(ym), 6), w2].sort()[1]}`); if (K.ym && K.ym !== ym) return false;
  Object.assign(K, { ym, lots:j.lots, today:j.today, kd:{ ...j.kd }, viec:new Map(j.viec.map(v => [v.id, v])) }); K.X = H.xep(j.lots, j.today); if (!K.day) K.day = j.today; return true;
}
async function enter(){ await load(); shell(); layKd(false); }
/* Mở trang thì nhờ máy chủ lấy sheet mới nhất; máy chủ tự giới hạn 5 phút một lần */
async function layKd(gap){
  if (!K.kd.on || K.busy) return; K.busy = true; if (gap) st("hdK", "Đang lấy từ KDocs…");
  try { const { kd } = await call("kdocs", { gap }); if (!kd.cho || gap){ if (await load()) paint(); } if (gap && kd.cho) st("hdK", "Vừa lấy xong, đợi 20 giây rồi bấm lại."); else if (gap && !kd.err) st("hdK", `Đã lấy xong: ${kd.moi} lô mới, ${kd.doi} lô thay đổi.`, "ok"); } catch(e){ if (e.status !== 401) st("hdK", "Chưa lấy được từ KDocs: " + e.message, "err"); }
  K.busy = false;
}

/* ---------- Khung trang ---------- */
const hep = matchMedia("(max-width:760px)"), tuanHep = () => hep.matches && !K.moL, t2 = d => H.cong(d, -((dow(d) + 6) % 7));   // điện thoại: lịch chỉ hiện tuần của ngày đang xem
hep.addEventListener("change", () => paint());
function shell(){
  V.innerHTML = `<div class="card"><div class="row hdtop"><h2>Hàng đến</h2><input id="hdF" type="search" placeholder="Tìm khách, mã lô, mã nhập kho" aria-label="Tìm khách, mã lô, mã nhập kho, hãng xe" autocomplete="off"><span class="spacer"></span><span class="muted" id="hdKg"></span><button class="btn sm" id="hdKd" hidden>Lấy lại từ KDocs</button><button class="btn primary" id="hdNh">+ Nhập lịch</button></div><div class="status" id="hdK" role="status"></div></div>
    <div class="card" id="hdL" hidden></div>
    <div id="hdM0"><div class="card" id="hdQ"></div>
      <div class="hdgr"><div class="card" id="hdA"><div class="row hdlh"><button class="btn" id="hdP">‹</button><b id="hdM"></b><button class="btn" id="hdS">›</button><span class="spacer"></span><button class="btn sm" id="hdH">Hôm nay</button><button class="btn sm" id="hdMo"></button></div><div class="hdc" id="hdC"></div>
        <div class="muted hdcg0">Số dưới ngày là số khối. <span class="hdn1">Nền hồng</span>: trên ${H.NHIEU} khối. <span class="hdn2">Viền đỏ</span>: còn lô chưa về.</div><button class="btn sm" id="hdTh"></button></div>
      <div class="card" id="hdB"><div id="hdD"></div></div></div></div>
    <div class="card" id="hdN"></div><div class="hdtb" id="hdTb" role="status" hidden></div>`;
  $("hdF").value = K.tim; $("hdF").oninput = e => { K.tim = e.target.value; hien(); }; $("hdNh").onclick = () => tab(K.tab === "nhap" ? "lich" : "nhap");
  const th = n => { if (tuanHep()) return xem(H.cong(K.day, 7 * n)); if (!K.gan) return go(n); K.gan = false; go(0, sau(K.today.slice(0, 7), n < 0 ? 0 : 1)); };
  $("hdP").onclick = () => th(-1); $("hdS").onclick = () => th(1); $("hdH").onclick = () => { K.gan = true; xem(K.today); }; $("hdMo").onclick = () => { K.moL = !K.moL; cal(); }; $("hdKd").onclick = () => layKd(true); $("hdTh").onclick = () => { K.ds = true; hien(); scrollTo(0, 0); };
  $("hdC").onclick = e => { const b = e.target.closest("[data-d]"); if (b) xem(b.dataset.d); };
  $("hdL").onclick = $("hdQ").onclick = $("hdD").onclick = click; $("hdTb").onclick = hoan; form(); paint(); tab(K.tab);
}
function tab(t){ K.tab = t; const n = t === "nhap"; $("hdN").hidden = !n; $("hdF").hidden = n; $("hdNh").textContent = n ? "‹ Về lịch" : "+ Nhập lịch"; $("hdNh").classList.toggle("primary", !n); if (n) khach(); hien(); }
/* Trang chính hay danh sách tìm được */
function hien(){ const n = K.tab === "nhap", l = !n && (K.ds || !!K.tim.trim()); $("hdL").hidden = !l; $("hdM0").hidden = n || l; if (l) list(); }
/* Xem một ngày: chỉ đổi phần ngày, không nhảy trang. Ngày nằm ngoài 5 tuần quanh hôm nay thì lịch chuyển sang tháng đó */
function xem(d){ const [a, z] = tuan(K.today), ym = d.slice(0, 7); K.pick = K.chonVe = null; K.ds = false; if (K.tim){ K.tim = ""; $("hdF").value = ""; } hien(); if (K.gan && (d < a || d > z)) K.gan = false; if (ym === K.ym){ K.day = d; return paint(); } return go(0, ym, d); }
async function go(n, ym, day){ const cu = K.ym, cd = K.day; K.ym = ym || sau(K.ym, n); if (day) K.day = day; else if (K.ym !== cu && K.day.slice(0, 7) !== K.ym) K.day = K.today.slice(0, 7) === K.ym ? K.today : K.ym + "-01"; K.pick = null; try { if (K.ym === cu || await load()) paint(); } catch(e){ K.ym = cu; K.day = cd; st("hdK", "Không tải được: " + e.message, "err"); } }
function paint(){ if (!$("hdC")) return; const k = K.kd; $("hdKd").hidden = !k.on; $("hdKg").textContent = k.on && k.ok ? "Lấy từ KDocs lúc " + gio(k.ok) : "";
  if (k.on && k.err) st("hdK", `Chưa lấy được từ KDocs: ${k.err}. Vẫn dán tay được.`, "err"); else if (/^Chưa lấy được/.test($("hdK").textContent)) st("hdK"); cal(); canXem(); detail(); hien(); }
const gio = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }) + " ngày " + new Date(t).toLocaleDateString("vi-VN", { day:"2-digit", month:"2-digit" });

const qh = d => K.X.qua.filter(l => H.hen(l, K.today) === d);   // lô hẹn đúng ngày d mà chưa về
function cal(){
  const w = tuanHep(), a = w ? t2(K.day) : K.gan ? tuan(K.today)[0] : K.ym + "-01", n = w ? 7 : K.gan ? 35 : +cuoi(K.ym).slice(8), pad = (dow(a) + 6) % 7; let h = ["T2","T3","T4","T5","T6","T7","CN"].map(t => `<span>${t}</span>`).join("") + "<div></div>".repeat(pad);
  for (let i = 0; i < n; i++){ const d = H.cong(a, i), T = K.X.days.get(d), r = H.ne(d, T), it = T && (T.v || !T.thieuV), Q = qh(d);
    const nh = `${THU[dow(d)]} ${dm(d)}${d === K.today ? ", hôm nay" : ""}${T ? `, ${it ? f1(T.v) + " khối" : "chưa ghi khối"}, ${T.lo} lô, ${nf(T.k)} kiện${T.thue ? `, thuê bốc dỡ ${T.thue} xe` : ""}` : d > K.today ? ", chưa ai báo" : ""}${Q.length ? `, quá hẹn ${Q.length} lô` : ""}${r ? `, né kiểm tồn: ${r}` : ""}`;
    h += `<button type="button" class="hdd${T?.nhieu ? " nh" : dow(d) ? "" : " cn"}${d === K.today ? " td" : ""}${Q.length ? " qh" : ""}" data-d="${d}" aria-pressed="${d === K.day}" aria-label="${nh}" title="${nh}"><span class="n">${d.slice(8) === "01" && !w ? "1/" + +d.slice(5, 7) : +d.slice(8)}</span><span class="v">${T ? it ? T.v >= 100 ? nf(Math.round(T.v)) : f1(T.v) : "?" : ""}</span></button>`; }
  $("hdC").innerHTML = h; $("hdM").textContent = w ? `${dm(a)} đến ${dm(H.cong(a, 6))}` : K.gan ? tuan(K.today).map(dm).join(" đến ") : `Tháng ${K.ym.slice(5)}/${K.ym.slice(0, 4)}`;
  $("hdP").setAttribute("aria-label", w ? "Tuần trước" : K.gan ? "Xem cả tháng này" : "Tháng trước"); $("hdS").setAttribute("aria-label", w ? "Tuần sau" : "Tháng sau"); $("hdH").hidden = K.day === K.today && (w || K.gan); $("hdMo").hidden = !hep.matches; $("hdMo").textContent = K.moL ? "Thu gọn" : "Cả tháng"; $("hdTh").textContent = `Danh sách cả tháng ${+K.ym.slice(5)}`;
}
/* "SG261224025-POZ9EA010471*3件+POZ9EA010472*3件": đầu là mã lô, sau là từng mã nhập kho kèm số kiện. Chỉ tách lúc hiện và in, dữ liệu lưu giữ nguyên chữ gốc để còn khớp với sheet */
const MAK = /^([A-Za-z0-9][A-Za-z0-9-]{4,}?)\s*(?:\*+|×)\s*(\d{1,5})(?!\d)\s*(?:件货|件|捆|kiện)?\s*((?![*×\d]).*)$/, MAN = /^[A-Za-z0-9][A-Za-z0-9-]{7,}$/;
function maDs(l){   // → { lo mã lô, ds [{ m, k, g ghi chú }], t tổng nếu mã nào cũng có số }
  let s = String(l.ma || "").replace(/^[:：\s]+/, "").replace(/\n\s*(?=-|\*)/g, ""), lo = String(l.lo || "").split("\n").map(x => x.trim()).filter(Boolean), g;
  if ((g = /^([A-Za-z0-9]{4,}(?:\*\d*)*)\s*-{1,3}\s*(?=[A-Za-z0-9]{8,}\s*[*×])/.exec(s)) || (g = /^(S[GQ]\d{6,})(?:-+|\s*\n\s*)(?=[A-Za-z0-9]{8,})/.exec(s))){ s = s.slice(g[0].length); const m = g[1].replace(/\*$/, ""); if (!lo.includes(m)) lo.unshift(m); }
  const ds = s.split(/\s*(?:\+|\n)\s*/).flatMap(x => { if (MAK.test(x)) return [x]; const a = x.split(/\s*[，,、；;]\s*|\s+/).filter(Boolean); return a.length > 1 && a.every(y => MAN.test(y) && /\d{4}/.test(y)) ? a : [x]; }).map(x => x.trim()).filter(Boolean).map(x => { const m = MAK.exec(x); return m ? { m:m[1], k:+m[2], g:m[3] } : { m:x, k:null, g:"" }; });
  return { lo, ds, t:ds.length && ds.every(x => x.k != null) ? ds.reduce((a, x) => a + x.k, 0) : null };
}
const dongMa = x => `<div class="hdm"><span>${esc(x.m)}${x.g ? ` <span class="muted">${esc(x.g)}</span>` : ""}</span>${x.k == null ? "" : `<b>${nf(x.k)}</b>`}</div>`, lechMa = (l, M) => M.t != null && l.k != null && M.t !== l.k ? `cộng các mã được ${nf(M.t)} kiện, lô ghi ${nf(l.k)}` : "";
/* du: hiện hết từng mã (chi tiết một ngày); không thì gọn một dòng, bấm mới mở */
const maTx = (l, du) => { const M = maDs(l), t = M.lo.map(x => `<div class="hdlo">${esc(x)}</div>`).join(""); if (!M.ds.length && !t) return `<span class="hdt q">Thiếu mã</span>`; const b = M.ds.map(dongMa).join("");
  return !M.ds.length || M.ds.length === 1 || du && M.ds.length <= 12 ? t + b : `<details class="hdo"><summary>${M.lo.length ? `<b>${esc(M.lo[0].slice(0, 40))}</b>` : esc(M.ds[0].m.slice(0, 40))}${M.lo.length ? `, ${M.ds.length} mã` : ` và ${M.ds.length - 1} mã`}</summary>${M.lo.slice(1).map(x => `<div class="hdlo">${esc(x)}</div>`).join("")}${b}</details>`; };
const CHO = { kh:"Chưa có tin bên vận chuyển", vc:"Chưa có tin của khách" }, daVe = d => `<span class="hdt tot">✓ Đã về${d ? " " + dm(d) : ""}</span>`;
const BAO = { kh:"Khách báo", vc:"Bên vận chuyển báo", ca:"Hai bên đã báo" }, nguon = l => l.ng ? BAO[H.phia(l)] : "", choAi = l => !l.ng || l.r.length || (l.m || []).length ? "" : H.phia(l) === "kh" ? CHO.kh : H.phia(l) === "vc" ? CHO.vc : "", nhanCho = l => choAi(l) ? `<div><span class="hdt ch">${choAi(l)}</span></div>` : "", sua = l => l.ng && !l.r.length ? `<button class="btn sm" data-su="${l.id}">Sửa</button>` : "";
/* Lô nào cũng cùng bốn nút: Về hôm nay, Về ngày khác, Chưa về, Không về nữa. K.chonK: "ve" đang chọn ngày đã về, "doi" mới mở bốn nút của lô đã về */
const henCu = l => { const h = H.hen(l, K.today); return h && h < K.today ? h : ""; }, nut = (t, a, c = "") => `<button type="button" class="btn sm${c}" ${a}>${t}</button>`;
/* Chưa về thì treo sang hôm sau: ngày liền sau ngày đang hẹn (lô ghi nhầm đã về thì sau ngày đó), nhưng không lùi về trước hôm nay */
const homSau = l => { const d = H.cong(l.m?.[0]?.d || H.hen(l, K.today) || K.today, 1); return d < K.today ? K.today : d; };
const bonNut = l => { const c = K.chonVe === l.id ? K.chonK : null, co = (l.m || [])[0]?.d; return `<div class="hd4">${nut("Về hôm nay", `data-ve="${l.id}"${co === K.today ? " disabled" : ""}`, " primary")}${nut("Về ngày khác", `data-hv="${l.id}" data-hk="ve" aria-expanded="${c === "ve"}"`)}${nut("Chưa về", `data-hen="${l.id}" title="Treo sang ${dm(homSau(l))}"`)}${nut("Không về nữa", `data-bo="${l.id}"`)}</div>`; };
/* Về ngày khác: lịch ba tuần mở ngay dưới lô, bấm một ngày là ghi luôn, chỉ chọn được từ hôm nay trở về trước */
const oVe = l => { if (K.chonVe !== l.id || K.chonK !== "ve") return ""; const a = H.cong(t2(K.today), -14 + 21 * K.chonT), h = H.hen(l, K.today), co = l.m?.[0]?.d; let o = ["T2","T3","T4","T5","T6","T7","CN"].map(t => `<span>${t}</span>`).join("");
  for (let i = 0; i < 21; i++){ const d = H.cong(a, i), n = d === co ? "đã về" : d === K.today ? "hôm nay" : d === h ? "hẹn" : ""; o += `<button type="button" data-ve="${l.id}" data-d="${d}"${d > K.today || d === co ? " disabled" : ""}${d === h ? ' class="he"' : ""} aria-label="${THU[dow(d)]} ${dm(d)}${n ? ", " + n : ""}"><b>${d.slice(8) === "01" || !i ? +d.slice(8) + "/" + +d.slice(5, 7) : +d.slice(8)}</b>${n ? `<i>${n}</i>` : ""}</button>`; }
  return `<div class="hdnv"><div class="row"><b>Hàng đã về ngày nào?</b><span class="spacer"></span>${nut("‹", 'data-ht3="-1" aria-label="Ba tuần trước"')}<span class="muted">${dm(a)} đến ${dm(H.cong(a, 20))}</span>${nut("›", `data-ht3="1" aria-label="Ba tuần sau"${K.chonT ? "" : " disabled"}`)}${nut("Thôi", 'data-hv=""', " ghost")}</div><div class="hd3t">${o}</div></div>`; };
const soLo = (k, v) => `${k == null ? `<span class="hdt q">thiếu số kiện</span>` : nf(k) + " kiện"}, ${v == null ? `<span class="hdt q">thiếu số khối</span>` : f2(v) + " khối"}`, ghiChu = l => l.r.length || l.m ? l.w.filter(s => !/^đã báo \d+ lần|^ngày về đã qua/.test(s)) : l.w, chuY = l => [...ghiChu(l).filter(s => !/^không/.test(s)), lechMa(l, maDs(l))].filter(Boolean).join("; ");
/* Một lô: khách và số kiện | mã | nút. Điện thoại thì xếp chồng */
const dongLo = (l, so, nhan, ma, nuts) => { const w = chuY(l); return `<div class="hdr" data-l="${l.id}"><div class="hdr1"><div><b>${esc(l.kh) || `<span class="hdt q">Không ghi khách</span>`}</b> <span>${so}</span></div>${nhan ? `<div class="hdrn">${nhan}</div>` : ""}${w ? `<div class="hdw">${esc(w)}</div>` : ""}</div><div class="hdr2">${ma}</div><div class="hdr3">${nuts}</div>${oVe(l)}</div>`; };
const phu = (l, bo) => [l.b && "đặt " + dm(l.b), l.e && l.e !== bo && "dự kiến " + dm(l.e), nguon(l).toLowerCase()].filter(Boolean).join(", "), nhanCho1 = l => choAi(l) ? ` <span class="hdt ch">${choAi(l)}</span>` : "";
/* Lô quá hẹn hoặc chưa rõ ngày, dùng ở phần 1 và ở danh sách tìm được */
const dongQ = l => { const h = henCu(l); return dongLo(l, soLo(l.k, l.v), `<span class="hdt qh${h ? "" : " cr"}">${h ? "hẹn " + dm(h) : "chưa rõ ngày"}</span>${nhanCho1(l)} <span class="muted">${phu(l, l.e)}</span>`, maTx(l),
  sua(l) + bonNut(l)); };
/* ---------- 1. Lô quá hẹn và chưa rõ ngày ---------- */
function canXem(){
  const q = K.X.qua, c = K.X.chua, ls = [...q, ...c], D = $("hdQ"), n = hep.matches ? 2 : 4; D.hidden = !ls.length; if (!ls.length) return; const i = ls.findIndex(l => l.id === K.chonVe), xemH = K.moQ || ls.length <= n + 1 || i >= n ? ls : ls.slice(0, n);
  D.innerHTML = `<div class="row"><span class="hdso">1</span><h2>${[q.length && `${q.length} lô quá hẹn`, c.length && `${c.length} lô chưa rõ ngày`].filter(Boolean).join(", ")}</h2></div><div>${xemH.map(dongQ).join("")}</div>${ls.length > n + 1 && i < n ? `<div>${nut(K.moQ ? "Thu gọn" : `Xem ${ls.length - n} lô nữa`, 'data-mq="1"')}</div>` : ""}`;
}
/* ---------- Tìm, hoặc danh sách cả tháng: thay chỗ trang chính ---------- */
function list(){
  const f = H.flat(K.tim.trim()), co = l => !f || H.flat([l.kh, l.ma, l.lo, l.x].join(" ")).includes(f), L = $("hdL"), ds = [...K.X.days].filter(([d]) => f || d.slice(0, 7) === K.ym).sort((a, b) => (a[0] < b[0] ? -1 : 1) * (f ? -1 : 1)), q = f ? [...K.X.qua, ...K.X.chua].filter(co) : [], bo = f ? K.lots.filter(l => l.bo && !l.r.length && !(l.m || []).length && co(l)) : []; let n = 0, h = "";
  for (const [d, T] of ds){ const ls = T.ls.filter(x => co(x.l)); n += ls.length; if (ls.length) h += `<div class="hdng">${nut(`${THU[dow(d)]} ${dm(d)}`, `data-ng="${d}"`)}<span class="muted">${ls.length} lô</span></div>` + ls.map(x => dongLo(x.l, soLo(x.k, x.v), `${x.ve ? daVe() : `<span class="hdt ch">Chưa về</span>`}${x.l.x ? ` <span class="muted">xe ${esc(x.l.x)}</span>` : ""}${nhanCho1(x.l)}`, maTx(x.l), "")).join(""); }
  L.innerHTML = `<div class="row"><h2>${f ? `Tìm thấy ${nf(n + q.length + bo.length)} lô` : `Cả tháng ${+K.ym.slice(5)}: ${nf(n)} lô`}</h2><span class="spacer"></span>${nut("‹ Về lịch", 'data-ve0="1"')}</div>${f ? `<div class="muted" style="font-size:13px">Tìm trong khoảng 60 ngày trước và sau hôm nay. Lô cũ hơn thì chuyển lịch về tháng đó rồi tìm.</div>` : ""}<div>${q.map(dongQ).join("")}${h}${bo.map(l => dongLo(l, soLo(l.k, l.v), `<span class="hdt ch">Không về nữa</span> <span class="muted">${phu(l)}</span>`, maTx(l), nut("Vẫn chờ lô này", `data-xoa="${l.id}"`))).join("")}</div>${n + q.length + bo.length ? "" : `<div class="muted">${f ? "Không có lô nào khớp." : "Tháng này chưa có lô nào."}</div>`}`;
}

/* ---------- 2. Hàng của một ngày, theo từng xe. 3. Phân người ---------- */
const mo = (T, k) => { if (!T) return ""; const n = T.ls.filter(x => x.k == null).length; return k === "boc" ? [T.thue && `thuê bốc dỡ ${T.thue} xe`, T.tu && `tự bốc dỡ ${T.tu} xe`, T.xe.length - T.thue - T.tu && `${T.xe.length - T.thue - T.tu} xe thiếu số khối`].filter(Boolean).join(", ").replace(/^./, c => c.toUpperCase()) : k === "kiem" ? `${T.lo} lô, ${nf(T.k)} kiện${n ? `, còn ${n} lô chưa rõ số kiện` : ""}` : k === "ke" ? "Lô nào kiểm xong thì lên kệ" : T.v ? `Cần chỗ cho khoảng ${nf(Math.round(T.v))} khối${T.thieuV ? ", chưa kể lô thiếu số khối" : ""}` : "Chưa rõ số khối"; };
function detail(){
  const d = K.day, T = K.X.days.get(d), r = H.ne(d, T), v = K.viec.get(d) || {}, D = $("hdD"), q = qh(d).length, so = K.X.qua.length + K.X.chua.length ? 2 : 1, ten = d === K.today ? "Hôm nay, " : d === H.cong(K.today, 1) ? "Ngày mai, " : d === H.cong(K.today, -1) ? "Hôm qua, " : "";
  const lot = x => { const l = x.l, bao = x.ve && l.k != null && l.r.length === 1 && x.k != null && x.k !== l.k ? ` <span class="hdw">báo ${nf(l.k)}</span>` : ""; return dongLo(l, soLo(x.k, x.v) + bao, `<span class="muted">${phu(l, d)}</span>${nhanCho1(l)}`, maTx(l, 1), l.r.length ? daVe(d) : l.m ? daVe(d) + sua(l) + (K.chonVe === l.id ? bonNut(l) : nut("Đổi ngày", `data-hv="${l.id}" data-hk="doi"`, " ghost")) : sua(l) + bonNut(l)); };
  D.innerHTML = `<div class="row hdnd"><span class="hdso">${so}</span><h2>${ten}${THU[dow(d)]} ${dm(d)}</h2>${T ? `<span class="muted">${T.lo} lô, ${nf(T.k)} kiện${T.thieuK ? "+" : ""}, ${T.v || !T.thieuV ? f1(T.v) + " khối" : "chưa ghi khối"}${T.thieuV && T.v ? ` (${T.thieuV} lô thiếu khối)` : ""}</span>` : ""}${r ? `<span class="hdt ne">né kiểm tồn: ${r}</span>` : ""}<span class="spacer"></span>${T ? `<button class="btn sm" id="hdIn">In phiếu việc</button><button class="btn sm" id="hdX">Xem Excel</button>` : ""}</div><div class="status" id="hdDs" role="status"></div>${q ? `<div class="row"><span class="hdt qh">Còn ${q} lô hẹn ngày này chưa về</span>${nut("Xem ở phần 1", 'data-oq="1"')}</div>` : ""}
    ${T ? `${T.xe.map((x, i) => { const c = x.ls.filter(y => !y.ve).length; return `<div class="hdx"><div class="row hdxh"><b>${x.ten ? "Xe " + esc(x.ten) : "Chưa rõ xe"}</b><span class="muted">${x.ls.length > 1 ? x.ls.length + " lô, " : ""}${x.ls.every(y => y.k == null) ? "chưa rõ số kiện" : nf(x.k) + " kiện"}${x.v ? `, ${f1(x.v)} khối` : ""}${x.t ? `, hẹn ${x.t}` : ""}</span><span class="hdt ${CL[x.viec]}">${TEN[x.viec].toLowerCase()}</span><span class="spacer"></span>${d === K.today && c > 1 ? nut(c === x.ls.length ? "Cả xe về hôm nay" : `${c} lô còn lại về hôm nay`, `data-cx="${i}"`, " primary") : ""}</div>${x.ls.map(lot).join("")}</div>`; }).join("")}
    <div class="row hdnd"><span class="hdso">${so + 1}</span><h2>Phân người cho ngày này</h2></div><div class="hdvs">${VIEC.map(([k, t]) => { const n = v[k] || []; return `<button type="button" class="hdv1" data-pk="${k}" aria-expanded="${K.pick === k}"><b>${t}</b><span class="muted">${esc(mo(T, k))}</span><u>${n.length ? esc(n.join(", ")) : "Chọn người"}</u></button>`; }).join("")}</div>${K.pick ? `<div class="hdx"><b>${VIEC.find(x => x[0] === K.pick)[1]}</b><div id="hdPk"></div></div>` : ""}` : q ? "" : `<div class="muted">${d > K.today ? "Chưa ai báo hàng đến ngày này." : "Không có hàng về ngày này."}</div>`}`;
  if (T){ $("hdIn").onclick = () => phieu(d, T).catch(e => st("hdDs", "Không in được: " + e.message, "err")); $("hdX").onclick = () => excel(d, T); } if (K.pick && $("hdPk")) people(d, K.pick);
}
/* Báo kết quả ở mép dưới màn hình, kèm nút Hoàn tác. cu: [[id, dấu cũ]] để trả lại đúng như trước khi bấm */
let hTb = 0; function bao(t, cu, loi, d){ const D = $("hdTb"); if (!D) return; clearTimeout(hTb); K.cu = cu || null; K.ve0 = null; D.className = "hdtb" + (loi ? " loi" : ""); D.innerHTML = `<span>${esc(t)}</span>${d ? nut("Xem ngày " + dm(d), `data-xn="${d}"`) : ""}${cu ? nut("Hoàn tác", 'data-ht="1"') : ""}`; D.hidden = false; hTb = setTimeout(() => { D.hidden = true; K.cu = null; }, cu ? 12000 : 7000); }
const dauCu = l => [l.id, l.m ? { dau:"ve", d:l.m[0].d } : l.bo ? { dau:"bo" } : { dau:"xoa" }], loiGhi = x => { if (x.status !== 401) bao("Không ghi được: " + x.message, null, 1); };
async function hoan(e){ const n = e.target.closest("[data-xn]"); if (n){ xem(n.dataset.xn); $("hdTb").hidden = true; return $("hdB").scrollIntoView({ block:"start" }); } const b = e.target.closest("[data-ht]"), cu = K.cu; if (!b || !cu) return; b.disabled = true; K.cu = null; const ve0 = K.ve0; try { for (const [id, x, lot] of cu){ if (lot) await call("nhap", { lots:gui([lot]) }); if (x) await call("dau", { id, ...x }); } await load(); if (ve0 && ve0 !== K.day && !K.ds && !K.tim.trim()) await xem(ve0); else paint(); bao("Đã trả lại như trước khi bấm."); } catch(x){ await load().then(paint, () => {}); loiGhi(x); } }
/* Lô vừa ghi ngày về: lịch mở luôn ngày đó, dòng của lô tô xanh vài giây để thấy lô nằm ở đâu */
function sang(id){ const x = $("hdD").querySelector(`[data-l="${id}"]`); if (!x) return; x.style.cssText = "background:#d6f1e6;color:#1f3d33;border-radius:10px"; setTimeout(() => { x.style.cssText = ""; }, 6000); }
/* Vẽ lại các dòng khi mở, đóng lịch nhỏ. Lịch vừa mở nằm khuất dưới màn hình thì cuộn vừa đủ thấy */
function veLai(id){ canXem(); detail(); hien(); if (id) [...V.querySelectorAll(".hdnv")].find(x => x.offsetParent)?.scrollIntoView({ block:"nearest" }); }
/* Chưa về: treo lô sang hôm sau. Ghi vào ngày hẹn (h), ngày dự kiến khách báo (e) giữ nguyên. Đang có dấu đã về thì bỏ dấu */
async function treo(b, id){
  const l = K.lots.find(x => x.id === id), d = homSau(l), cu = [[id, l.m ? dauCu(l)[1] : null, l]], ve0 = K.day; b.disabled = true;
  try { await call("nhap", { lots:gui([{ ...l, h:d, t:d === l.h ? l.t : null }]) }); if (l.m) await call("dau", { id, dau:"xoa" }); K.chonVe = K.chonK = null; await load(); if (!K.ds && !K.tim.trim()) await xem(d); else paint(); sang(id); bao(`Lô ${l.kh} chưa về, treo sang ${d === K.today ? "hôm nay" : "ngày"} ${dm(d)}.`, cu, 0, d); K.ve0 = ve0; } catch(x){ loiGhi(x); if (b.isConnected) b.disabled = false; }
}
async function click(e){
  const b = e.target.closest("button"); if (!b) return; const s = b.dataset;
  if (s.ve0){ K.ds = false; K.tim = $("hdF").value = ""; return hien(); } if (s.mq){ K.moQ = !K.moQ; return canXem(); } if (s.oq){ K.moQ = true; canXem(); return $("hdQ").scrollIntoView({ block:"start" }); } if (s.ng){ xem(s.ng); return scrollTo(0, 0); }
  if (s.su){ const l = K.lots.find(x => x.id === s.su); form(); khach(); K.sua = { ...l, w:l.ng === "ca" ? l.w : [] }; K.G = [{ key:"sua", tt:"sua", kh:[], vc:[], chon:{}, ls:[K.sua] }]; tab("nhap"); the(); return scrollTo(0, 0); }
  if (s.pk){ K.pick = K.pick === s.pk ? null : s.pk; return detail(); }
  if (s.hv != null){ const mo = s.hv && !(K.chonVe === s.hv && K.chonK === s.hk); K.chonVe = mo ? s.hv : null; K.chonK = mo ? s.hk : null; K.chonT = 0; return veLai(mo && s.hk !== "doi" ? s.hv : ""); }
  if (s.ht3){ K.chonT += +s.ht3; return veLai(); } if (s.hen) return treo(b, s.hen);
  if (s.cx){ const T = K.X.days.get(K.day), ls = T.xe[+s.cx].ls.filter(x => !x.ve).map(x => x.l), cu = []; b.disabled = true; let loi = null;
    for (const l of ls) try { await call("dau", { id:l.id, dau:"ve", d:K.today }); cu.push(dauCu(l)); } catch(x){ loi = x; break; }
    await load().then(paint, () => {}); return loi ? (loi.status === 401 ? 0 : bao(`Mới ghi được ${cu.length}/${ls.length} lô: ${loi.message}`, cu.length ? cu : null, 1)) : bao(`Đã ghi cả ${ls.length} lô về hôm nay ${dm(K.today)}.`, cu); }
  const id = s.ve || s.bo || s.xoa; if (!id) return; const d = s.d || K.today; if (s.ve && (!d || d > K.today)) return bao("Chọn ngày về từ hôm nay trở về trước.", null, 1); b.disabled = true; const l = K.lots.find(x => x.id === id), cu = [dauCu(l)];
  try { await call("dau", { id, dau: s.ve ? "ve" : s.bo ? "bo" : "xoa", ...(s.ve ? { d } : {}) }); K.chonVe = null; await load(); const ve0 = K.day; if (s.ve && !K.ds && !K.tim.trim()) await xem(d); else paint(); if (s.ve) sang(id); bao(s.ve ? `Đã ghi lô ${l.kh} về ${d === K.today ? "hôm nay" : "ngày"} ${dm(d)}.` : s.bo ? `Đã bỏ lô ${l.kh} khỏi danh sách chờ. Sheet báo lại thì lô hiện lại.` : `Lô ${l.kh} lại nằm trong danh sách chờ.`, cu, 0, s.ve ? d : ""); K.ve0 = ve0; } catch(x){ loiGhi(x); if (b.isConnected) b.disabled = false; }
}

/* ---------- Chọn người: đọc từ Xếp lịch tuần của ngày đó, người nghỉ thì không hiện ---------- */
const KHU = [["nx", "Nhập xuất"], ["hn1", "Tầng 1"], ["hn2", "Tầng 2"]], OFF = { am:"nghỉ sáng", pm:"nghỉ chiều" };
async function staff(d){
  if (K.staff.has(d)) return K.staff.get(d); const w = H.cong(d, -((dow(d) + 6) % 7)).replace(/-/g, "");
  const out = await Promise.all(KHU.map(async ([s, t]) => { try { const r = await fetch(`/api/${s}/db/lichtuan/w${w}`, { cache:"no-store" }); if (!r.ok) throw 0; const l = (await r.json()).data?.staff || []; return { t, l:l.filter(p => String(p?.name || "").trim() && p.offs?.[d] !== "full").map(p => ({ n:p.name.normalize("NFC").replace(/\s+/g, " ").trim(), o:OFF[p.offs?.[d]] || "" })) }; } catch(_){ return { t, err:true, l:[] }; } }));
  if (!out.some(x => x.err)) K.staff.set(d, out); return out;
}
async function people(d, k){
  $("hdPk").innerHTML = `<div class="status">Đang đọc lịch tuần…</div>`; const a = await staff(d), box = $("hdPk"); if (!box || K.pick !== k || K.day !== d) return; const on = new Set((K.viec.get(d) || {})[k] || []), all = new Set(a.flatMap(x => x.l.map(p => p.n))), le = [...on].filter(n => !all.has(n));
  const one = (n, o) => `<label><input type="checkbox" value="${esc(n)}" ${on.has(n) ? "checked" : ""}><span>${esc(n)}</span>${o ? `<span class="muted" style="font-size:12px">${o}</span>` : ""}</label>`;
  box.innerHTML = `<div class="hdp">${a.map(x => `<b style="font-size:13px">${x.t}</b>${x.err ? `<span class="status err">Chưa đọc được lịch khu này.</span>` : x.l.length ? x.l.map(p => one(p.n, p.o)).join("") : `<span class="muted" style="font-size:13px">Tuần này chưa xếp lịch.</span>`}`).join("")}${le.length ? `<b style="font-size:13px">Đã chọn, không có trong lịch</b>${le.map(n => one(n)).join("")}` : ""}</div><button class="btn sm primary" id="hdSv">Lưu</button>`;
  $("hdSv").onclick = async e => { e.target.disabled = true; try { const { ten } = await call("viec", { day:d, viec:k, ten:[...box.querySelectorAll("input:checked")].map(i => i.value) }); K.viec.set(d, { ...K.viec.get(d), id:d, [k]:ten }); K.pick = null; detail(); st("hdDs", "Đã lưu.", "ok"); } catch(x){ st("hdDs", "Không lưu được: " + x.message, "err"); e.target.disabled = false; } };
}

/* ---------- Nhập lịch: hai ô dán, khách báo và bên vận chuyển báo, web khớp hai bên với nhau và với lô đang chờ trên lịch ---------- */
const O2 = [["kh", "Khách báo", "Tin nhắn hoặc ảnh khách gửi"], ["vc", "Bên vận chuyển báo", "Phiếu, dòng Excel hoặc tin nhắn của bên vận chuyển"]], oT = o => $("hdT-" + o);
function form(){
  K.all = false; K.vao = []; K.G = []; K.sua = null; K.o = "vc";
  $("hdN").innerHTML = `<div class="hd2">${O2.map(([o, t, s]) => `<div class="hdbo ${o}" data-o="${o}"><b>${t}</b><div class="muted" style="font-size:13px;margin:2px 0 8px">${s}</div><textarea class="hdtx" id="hdT-${o}" aria-label="${t}: tin nhắn hoặc bảng" spellcheck="false" placeholder="Bấm vào đây rồi dán"></textarea><div class="hdao" id="hdAo-${o}"></div></div>`).join("")}</div><div class="row" style="margin-top:12px"><button class="btn" id="hdTy">Thêm lô nhập tay</button><span class="muted" style="font-size:13px;flex:1;min-width:220px">Có một bên trước vẫn lưu được. Cả bảng KDocs thì dán vào ô nào cũng được. Số điện thoại, CCCD, địa chỉ không lưu lên web.</span></div><div class="status" id="hdIs" role="status"></div><div id="hdV"></div><datalist id="hdKh"></datalist><datalist id="hdHg">${["Bảo Hán","BEST","Thủy Hiếu","Vĩnh Lập","An Phát","VHG","Thành Kỳ","Sơn Duy","Trung Việt","NCC Bát Tràng"].map(x => `<option>${x}</option>`).join("")}</datalist>`;
  boAnh(); for (const [o] of O2){ oAnh(o); oT(o).oninput = () => read(o); } const hop = e => e.target.closest?.("[data-o]")?.dataset.o, sang = o => { for (const [x] of O2) $("hdAo-" + x).classList.toggle("on", x === o); };
  $("hdN").onfocusin = $("hdN").onclick = e => { const o = hop(e); if (o) K.o = o; }; $("hdN").addEventListener("focusin", e => { const o = hop(e); if (o) K.o = o; });
  $("hdN").ondragover = e => { if ([...e.dataTransfer.types].includes("Files")){ e.preventDefault(); sang(hop(e) || K.o); } }; $("hdN").ondragleave = e => { if (!$("hdN").contains(e.relatedTarget)) sang(); }; $("hdN").ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); sang(); themAnh(e.dataTransfer.files, hop(e) || K.o); };
  $("hdTy").onclick = () => { boSua(); if (K.src){ K.src = null; for (const [o] of O2) oT(o).value = ""; } K.vao.push(vao(H.moi(K.today, "kh"), "tay")); gom(); the(); [...$("hdV").querySelectorAll("[name=kh]")].pop()?.focus(); };
}
/* Danh sách khách để chọn. Khung nhập dựng lại (bấm Sửa, lưu xong) thì danh sách trống, nên lần nào cũng đổ lại dù đã tải rồi */
async function khach(){ if (!K.Q) try { K.Q = await call("khach"); } catch(_){} const D = $("hdKh"); if (K.Q && D && !D.options.length) D.innerHTML = K.Q.ten.slice(0, 200).map(n => `<option>${esc(n)}</option>`).join(""); return K.Q || { ten:[], ma:{} }; }
/* K.vao: các lô vừa nhập, tu = từ đâu ("t-kh", "t-vc" ô chữ, "a5" ảnh số 5, "tay"). K.G: các nhóm sau khi khớp */
let maV = 0; const vao = (l, tu, ng) => ({ ...l, ...(ng ? { ng } : {}), uid:"v" + ++maV, tu }), boSua = () => { if (K.sua){ K.sua = null; K.G = []; } };
/* ---------- Ảnh phiếu: đọc ngay trên máy (doc-anh.js), ra thẻ để xem lại, ảnh không lưu ---------- */
const boAnh = () => { for (const a of K.anh || []) URL.revokeObjectURL(a.url); K.anh = []; }, bo1Anh = id => { const i = K.anh.findIndex(y => y.id === id); if (i < 0) return; const { o, url } = K.anh[i]; URL.revokeObjectURL(url); K.anh.splice(i, 1); oAnh(o); };
function oAnh(o){
  const a = K.anh.filter(x => x.o === o), dang = a.filter(x => x.tt === "cho" || x.tt === "doc").length, loi = a.filter(x => x.tt === "loi").length, D = $("hdAo-" + o); if (!D) return;
  D.innerHTML = a.map(x => `<span class="hdan"><button type="button" class="hdab" data-xem="${esc(x.url)}" aria-label="Phóng to ảnh"><img src="${esc(x.url)}" alt="Ảnh phiếu"></button>${x.tt === "xong" || x.tt === "loi" ? `<button type="button" class="hdax" data-bo="${x.id}" aria-label="Bỏ ảnh này">×</button>` : ""}</span>`).join("") + `<div style="flex:1;min-width:150px"><b>${!a.length ? "Có ảnh thì dán luôn vào đây" : dang ? `Đang đọc ảnh ${a.length - dang + 1}/${a.length}` : loi ? `${a.length} ảnh, ${loi} ảnh chưa đọc được` : `Đã đọc xong ${a.length} ảnh`}</b><div class="muted hdat" style="font-size:13px" role="status">${!a.length ? matchMedia("(pointer:coarse)").matches ? "Nhiều ảnh một lần cũng được." : "Dán, kéo thả hoặc bấm nút. Nhiều ảnh một lần cũng được." : dang ? "" : "So với ảnh rồi mới lưu."}</div></div><label class="btn">${matchMedia("(pointer:coarse)").matches ? "Chụp hoặc chọn ảnh" : "Chọn ảnh"}<input type="file" accept="image/*" multiple aria-label="Chọn ảnh"></label>`;
  D.querySelector("input").onchange = e => themAnh(e.target.files, o); D.onclick = e => { const b = e.target.closest("[data-bo]"), x = e.target.closest("[data-xem]"); if (x) return phong(x.dataset.xem); if (!b) return; thu(); K.vao = K.vao.filter(l => l.tu !== "a" + b.dataset.bo); bo1Anh(+b.dataset.bo); gom(); the(); };
}
function phong(u){ const d = document.createElement("dialog"); d.className = "hdph"; d.innerHTML = `<img src="${esc(u)}" alt="Ảnh phiếu phóng to"><button class="btn" type="button">Đóng</button>`; document.body.append(d); d.onclick = () => d.close(); d.onclose = () => d.remove(); d.showModal(); }
document.addEventListener("paste", e => { if (V.hidden || K.tab !== "nhap" || !$("hdAo-kh")?.offsetParent) return; const f = [...(e.clipboardData?.files || [])].filter(x => /^image\//.test(x.type)); if (!f.length || (e.clipboardData.getData("text/plain") || "").trim()) return; e.preventDefault(); themAnh(f, e.target.closest?.("[data-o]")?.dataset.o || K.o); });   // chép từ Excel có cả chữ lẫn ảnh: lấy chữ
let maAnh = 0, hang = Promise.resolve();
const napDoc = () => window.DOCANH ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/doc-anh.js"; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("không tải được phần đọc ảnh, kiểm tra mạng rồi thử lại")); }; document.head.append(s); });
function themAnh(fs, o){
  const f = [...fs].filter(x => /^image\//.test(x.type)); if (!f.length) return st("hdIs", "File này không phải ảnh.", "err"); if (K.src){ K.src = null; $("hdV").innerHTML = ""; for (const [x] of O2) oT(x).value = ""; } if (K.sua){ boSua(); the(); }
  for (const x of f){ const a = { id:++maAnh, o, url:URL.createObjectURL(x), tt:"cho" }; K.anh.push(a); hang = hang.then(() => docAnh(a, x)); } oAnh(o);
}
async function docAnh(a, x){
  if (!K.anh.includes(a)) return; a.tt = "doc"; oAnh(a.o); let ls = [], loi = "";
  try { await napDoc(); const [Q, r] = await Promise.all([khach(), DOCANH.doc(x, t => { const s = $("hdAo-" + a.o)?.querySelector(".hdat"); if (s) s.textContent = t; }), moiNhat()]);
    if (r.rows) r.rows.forEach((row, i) => { for (const l of H.tin([row], K.today, Q)) ls.push({ ...l, anh:{ id:a.id, nho:r.cat[i], to:a.url } }); }); else { const p = H.phieu(r.text, K.today, Q, r.ro), t = !p || /客户|入库|预约|kiện/.test(r.text) ? H.tin(r.text.replace(/(^|\n).{0,2}(件数|方数)\s*[:：]/g, "$1货物$2:"), K.today, Q) : []; ls = (t.length ? t : p ? [p] : []).map(l => ({ ...l, anh:{ id:a.id, nho:a.url, to:a.url } })); }
    if (!ls.length) loi = "web không đọc ra lô nào trong ảnh này, điền tay giúp"; } catch(e){ loi = e.message; }
  if (!K.anh.includes(a)) return; a.tt = loi ? "loi" : "xong"; if (loi) ls = [{ ...H.moi(K.today, "vc"), w:[loi], anh:{ id:a.id, nho:a.url, to:a.url } }];
  thu(); boSua(); K.vao.push(...ls.map(l => vao(l, "a" + a.id, a.o))); gom(); the(); oAnh(a.o);
}
/* Lịch trên máy cũ quá 2 phút thì tải lại trước khi khớp */
async function moiNhat(gap){ if (!gap && Date.now() - (K.luc || 0) < 12e4) return; try { await load(); K.luc = Date.now(); } catch(_){} }
const seq = { kh:0, vc:0 };
async function read(o){
  const s = ++seq[o], t = oT(o).value, tu = "t-" + o; let j = null; st("hdK"); thu(); boSua(); const cu = K.vao.filter(l => l.tu === tu); K.vao = K.vao.filter(l => l.tu !== tu); if (K.src){ K.src = null; $("hdV").innerHTML = ""; if (t.trim()) oT(o === "kh" ? "vc" : "kh").value = ""; }
  if (!t.trim()){ gom(); the(); return; } try { j = H.doc(t, K.today); if (!j.lots.length) j = null; } catch(_){}
  if (!j){ const [Q] = await Promise.all([khach(), moiNhat()]); if (s !== seq[o]) return; thu(); const ls = H.tin(t, K.today, Q).map(l => { const g0 = JSON.stringify(l), i = cu.findIndex(c => c.g0 === g0); return i >= 0 ? cu.splice(i, 1)[0] : { ...vao(l, tu, o), g0 }; }); K.vao = [...K.vao.filter(l => l.tu !== tu), ...ls]; gom(); the();   // tin nào không đổi thì giữ phần đã sửa
    return ls.length ? 0 : st("hdIs", "Chưa nhận ra lô hàng nào trong đoạn vừa dán. Hãy chép cả tin, hoặc bấm “Thêm lô nhập tay”.", "err"); }
  gom(); the(); if (K.vao.length || K.anh.length) return st("hdIs", "Lưu các lô đang nhập trước, rồi hãy dán cả bảng KDocs.", "err");
  st("hdIs", "Đang so với lịch trên web…"); let g; try { g = await call("nhap", { lots:gui(j.lots), dry:true }); } catch(e){ if (s === seq[o]) st("hdIs", "Không so được: " + e.message, "err"); return; } if (s !== seq[o]) return; K.src = { j, g }; st("hdIs"); preview();
}
/* ---------- Khớp hai bên ---------- */
const mucLech = g => H.so2(g).filter(x => x.lech), mucChon = g => mucLech(g).filter(x => x.chon), quyet = g => g.qd === "cung" && mucChon(g).every(x => g.chon[x.m]), moiG = g => [...g.kh, ...g.vc].filter(l => !l.id);
/* Khớp lại từ đầu. Nhóm nào vẫn gồm đúng các lô cũ thì giữ nguyên lựa chọn và phần đã sửa */
function gom(){
  const cu = new Map(K.G.map(g => [g.key, g])); let moi = 0;
  K.G = H.khop(K.vao, K.lots).map(g => { const key = (g.trung ? "x" : "") + [...g.kh, ...g.vc].map(l => l.id || l.uid).sort().join("+"), c = cu.get(key); if (c) return Object.assign(c, { lap:g.lap }); if (g.tt !== "le") moi++;
    Object.assign(g, { key, chon:{}, qd:g.tt === "khop" || g.tt === "lech" && g.ma ? "cung" : null, ls:g.tt === "le" ? moiG(g) : [] }); if (g.tt !== "le" && quyet(g)) g.ls = H.gop2(g, g.chon); return g; });
  return moi;
}
const ds = () => K.G.flatMap(g => g.trung ? [] : g.ls.map(l => ({ g, l })));
const CAN = ["kh", "b", "e", "k", "v"], TM = { kh:"Khách", k:"Số kiện", v:"Số khối", e:"Ngày về", lo:"Mã vận đơn", ma:"Mã nhập kho", x:"Hãng xe" }, hv = (m, v) => v == null || v === "" ? "" : m === "e" ? dm(v) : m === "k" ? nf(v) : m === "v" ? f2(v) : String(v);   // CAN: thiếu thì tô vàng
/* Cột "Lưu vào lịch": tính từ các thẻ, nên sửa thẻ là đổi theo */
const luuCot = (m, ls) => { const v = ls.map(l => hv(m, m === "e" ? l.h || l.e : l[m])); if (ls.length > 1 && (m === "k" || m === "v")) return (m === "k" ? `${ls.length} lô: ` : "") + v.map(x => x || "?").join(" và "); const u = [...new Set(v.filter(Boolean))]; return u.join(m === "lo" || m === "ma" ? "\n" : ", "); };
function bang(g){
  const ro = quyet(g), S = H.so2(g), cot = p => `<th>${p === "kh" ? "Khách báo" : "Bên vận chuyển báo"}${g[p].some(l => l.id) ? `<div class="hdnh">đang có trên lịch</div>` : ""}<div>${[...new Set(g[p].map(l => l.anh?.to).filter(Boolean))].map(u => `<button type="button" class="hdab hdab1" data-xem="${esc(u)}" aria-label="Phóng to ảnh"><img src="${esc(u)}" alt="Ảnh phiếu"></button>`).join("")}</div></th>`;
  const lechTx = x => x.m === "k" ? `lệch ${nf(Math.abs(x.a - x.b))} kiện` : x.m === "v" ? `lệch ${f2(H.r3(Math.abs(x.a - x.b)))} khối` : x.m === "e" ? `lệch ${Math.abs(H.lech(x.a, x.b))} ngày` : x.m === "lo" ? `chưa có phiếu ${x.thieu.join(", ")}` : "khác khách", tong = x => g.vc.length > 1 && (x.m === "k" || x.m === "v") && g.vc.every(l => l[x.m] != null) ? g.vc.map(l => hv(x.m, l[x.m])).join(" + ") + " = " + hv(x.m, x.b) : hv(x.m, x.b);
  const rows = [...S, ...(g.kh[0].x || g.vc.some(l => l.x) ? [{ m:"x", a:g.kh[0].x, b:[...new Set(g.vc.map(l => l.x).filter(Boolean))].join(", ") }] : [])];
  return `<table class="hdss"><thead><tr><th></th>${cot("kh")}${cot("vc")}<th>${ro ? "Lưu vào lịch" : "So"}</th></tr></thead><tbody>${rows.map(x => { const o = (p, t) => `<td data-p="${p === "kh" ? "Khách" : "Vận chuyển"}">${x.lech && x.chon && g.qd === "cung" ? `<button type="button" class="hdch" data-ch="${x.m}" data-v="${p}" aria-pressed="${g.chon[x.m] === p}">${esc(t)}</button>` : t ? esc(t) : `<span class="muted">không ghi</span>`}</td>`;
    return `<tr${x.lech ? ' class="lx"' : ""}><td>${TM[x.m]}</td>${o("kh", hv(x.m, x.a))}${o("vc", tong(x))}<td class="kq" data-kq="${x.m}">${ro ? esc(luuCot(x.m, g.ls)) || `<span class="hdt q">thiếu</span>` : x.lech ? lechTx(x) : x.m === "lo" && !g.ma ? "không có mã chung" : ""}</td></tr>`; }).join("")}</tbody></table>`;
}
/* Một thẻ sửa được. kieu: "sua" lô cũ, "le" mới có một bên, "gop" lô đã khớp */
function mot(g, gi, l0, j, so, kieu){
  const l = roi(l0), o = (n, t, v, x = "", c = CAN.includes(n)) => `<label${c ? ` class="can${v === "" || v == null ? " tr" : ""}"` : ""}>${t}<input name="${n}" value="${esc(v ?? "")}" ${x}></label>`, a = (n, t, v) => `<label class="w2">${t}<textarea name="${n}" rows="${Math.min(10, String(v).split("\n").length)}">${esc(v)}</textarea></label>`, sx = kieu === "sua", ai = [["kh", "Khách"], ["vc", "Bên vận chuyển"], ...(l.ng === "ca" ? [["ca", "Cả hai bên"]] : [])], tay = sx || l.tu === "tay";
  return `<form class="hdx hdf" data-g="${gi}" data-j="${j}"${kieu === "le" ? " data-le" : ""}><div class="row"><b>${sx ? "Sửa lô" : `Lô ${so}`}${kieu === "le" && !tay ? `, ${l.ng === "kh" ? "khách báo" : "bên vận chuyển báo"}` : ""}</b>${kieu === "le" ? `<span class="hdt ch" data-cho>${g.lap ? "Đã có trên lịch" : g.qd === "khac" ? "Lô riêng" : CHO[l.ng]}</span>` : ""}${ghiChu(l).filter(x => kieu !== "gop" || !/^(khách|bên vận chuyển) báo|^chưa có phiếu/.test(x)).map(x => `<span class="hdt q"${/^không ghi ngày về$/.test(x) ? " data-ne" : /^không ghi khách$/.test(x) ? " data-nk" : ""}>${esc(x)}</span>`).join("")}<span class="spacer"></span>${kieu === "gop" ? "" : `<button type="button" class="btn sm${sx ? " danger" : ""}" data-rm>${sx ? "Xóa lô này" : "Bỏ thẻ này"}</button>`}</div>${l.anh ? `<div class="hdcs${l.anh.nho === l.anh.to ? "" : " ng"}"><button type="button" class="hdab" data-xem="${esc(l.anh.to)}" aria-label="Phóng to ảnh"><img src="${esc(l.anh.nho)}" alt="Ảnh phiếu"><span>Bấm để phóng to</span></button>` : ""}<div class="hdi">${o("kh", "Khách", l.kh, 'list="hdKh" maxlength="60"')}${tay ? `<label>Ai báo<select name="ng">${ai.map(([k, t]) => `<option value="${k}"${l.ng === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : `<input type="hidden" name="ng" value="${esc(l.ng)}">`}${o("b", "Ngày đặt", l.b, 'type="date" required')}${o("e", "Ngày dự kiến về", l.h || l.e, 'type="date"')}${o("k", "Số kiện", l.k, 'type="number" min="0" step="1" inputmode="numeric"')}${o("v", "Số khối", l.v, 'type="number" min="0" step="any" inputmode="decimal"')}${o("x", "Hãng xe", l.x, 'list="hdHg" maxlength="40"', l.anh)}${o("t", "Giờ hẹn", l.t, 'type="time"')}${a("lo", "Mã lô, mã vận đơn", l.lo)}${a("ma", "Mã nhập kho", l.ma)}</div>${l.anh ? "</div>" : ""}</form>`;
}
/* Vẽ các nhóm: lô mới có một bên là một thẻ, lô có hai bên là bảng so, thẻ sửa nằm gọn bên dưới */
function the(){
  if (!$("hdV")) return; let so = 0; const sx = !!K.sua, le = K.G.filter(g => !g.trung && (g.tt === "le" || g.qd === "khac")).flatMap(g => g.ls), n = ds().length, con = K.G.filter(g => g.tt !== "le" && g.tt !== "sua" && g.qd !== "khac" && !quyet(g)).length, ghep = K.G.some(g => g.tt === "khop" || g.tt === "lech");
  const bar = !sx && (le.length > 1 || le[0]?.anh) ? `<div class="hdca" id="hdCa"><b>${ghep ? `${le.length} lô mới có một bên` : le.length > 1 ? `Cả ${le.length} lô` : "Lô này"}:</b><span>về</span><span class="hdcg"><button type="button" data-e="${K.today}">Hôm nay</button><button type="button" data-e="${H.cong(K.today, 1)}">Mai</button><input type="date" id="hdCe" aria-label="Ngày khác"></span><span>hãng xe</span><span class="hdcg">${["Bảo Hán","NCC Bát Tràng","BEST"].map(x => `<button type="button" data-x="${x}">${x}</button>`).join("")}<input id="hdCx" list="hdHg" maxlength="40" placeholder="Hãng khác" aria-label="Hãng khác"></span></div>` : "";
  st("hdIs"); $("hdV").innerHTML = bar + K.G.map((g, i) => {
    if (g.tt === "sua") return mot(g, i, g.ls[0], 0, 0, "sua"); if (g.trung){ const l = moiG(g)[0]; return `<div class="hdx row" data-g="${i}"><span class="hdt ch">Dán lặp</span><span>Lô ${esc(l.kh || l.lo.split("\n")[0])}, ${l.k ?? "?"} kiện đã có ở trên, web không lưu lần hai.</span><span class="spacer"></span><button type="button" class="btn sm" data-rm>Bỏ</button></div>`; }
    if (g.tt === "le") return mot(g, i, g.ls[0], 0, ++so, "le"); const kh = g.kh[0].kh || g.vc.find(l => l.kh)?.kh || "", cu = [...g.kh, ...g.vc].some(l => l.id);
    if (g.qd === "khac") return `<div class="hdkh" data-g="${i}"><div class="row"><span class="hdt ch">Khách ${esc(kh)}: để riêng, không gộp${cu ? " với lô trên lịch" : ""}</span><button type="button" class="btn sm" data-qd="">Xem lại</button></div></div>` + g.ls.map((l, j) => mot(g, i, l, j, ++so, "le")).join("");
    const L = mucLech(g), C = mucChon(g), ro = quyet(g), hoi = !g.qd, dau = L.length ? `<span class="hdt q">Lệch ${L.length} chỗ</span>` : g.tt === "khop" ? `<span class="hdt tot">Khớp</span>` : `<span class="hdt q">Chưa chắc cùng một lô</span>`, mo = g.mo ?? (ro && g.ls.some(l => !l.kh || !(l.h || l.e) || l.k == null || l.v == null || l.w.some(x => /không chắc|đọc|xem lại/.test(x)))), dv = g.vc.length > 1 && !g.kh[0].id;
    return `<div class="hdx hdk" data-g="${i}"><div class="row"><b style="font-size:16px">Khách ${esc(kh) || "chưa ghi"}</b>${dau}${cu ? `<span class="hdt ch">${g.vc.some(l => l.id) ? "Bên vận chuyển đã báo trước" : "Khách đã báo trước"}</span>` : ""}<span class="spacer"></span>${hoi ? "" : `<button type="button" class="btn sm" data-qd="khac">Không cùng một lô</button>`}</div>${bang(g)}
      ${hoi ? `<div class="hdq"><b>Đây là:</b><button type="button" class="btn" data-qd="cung">Cùng một lô</button><button type="button" class="btn" data-qd="khac">Hai lô khác nhau</button></div>` : C.length ? `<div class="hdq"><b>${ro ? "Đang lấy số ở ô màu tím. Đổi cả theo:" : "Chọn số đúng ở từng dòng vàng, hoặc lấy cả theo:"}</b>${C.length > 1 || !ro ? `<button type="button" class="btn sm" data-ca="kh">Khách</button><button type="button" class="btn sm" data-ca="vc">Bên vận chuyển</button>` : ""}</div>` : ""}${dv && L.some(x => !x.chon) ? `<div class="hdw" style="font-size:13px;margin-top:6px">Mỗi phiếu một lô, giữ số của từng phiếu. Lưu xong lô có ghi chú số khách báo.</div>` : ""}
      ${ro ? `<details class="hdsu"${mo ? " open" : ""}><summary>Sửa ${g.ls.length > 1 ? `từng lô (${g.ls.length} lô)` : "trước khi lưu"}</summary>${g.ls.map((l, j) => mot(g, i, l, j, ++so, "gop")).join("")}</details>` : ""}</div>`; }).join("") + (n || con ? `<button class="btn primary" id="hdLu">${sx ? "Lưu sửa" : con ? `Còn ${con} chỗ cần chọn` : `Lưu ${n} lô vào lịch`}</button>` : "");
  for (const f of $("hdV").querySelectorAll("form")){ f.onsubmit = e => { e.preventDefault(); luu(); }; f.oninput = e => { doi(e.target); chung(); cot4(f); }; for (const x of ["kh", "e"]) doi(f.elements[x]); if (f.elements.ng.tagName === "SELECT" && !sx) f.elements.ng.onchange = () => { const c = f.querySelector("[data-cho]"); if (c) c.textContent = CHO[f.elements.ng.value]; }; } chung();
  for (const d of $("hdV").querySelectorAll(".hdsu")) d.ontoggle = () => { const g = K.G[+d.closest("[data-g]").dataset.g]; if (g) g.mo = d.open; };
  if ($("hdCa")){ const dat = (n, v) => { for (const f of $("hdV").querySelectorAll("form[data-le]")){ f.elements[n].value = v; doi(f.elements[n]); } chung(); }; $("hdCa").onclick = e => { const b = e.target.closest("button"); if (b) b.dataset.e ? dat("e", b.dataset.e) : dat("x", b.dataset.x); }; $("hdCe").onchange = e => { if (e.target.value) dat("e", e.target.value); }; $("hdCx").onchange = e => { if (e.target.value.trim()) dat("x", e.target.value.trim()); }; }
  $("hdV").onclick = bam; if ($("hdLu")) $("hdLu").onclick = luu;
}
async function bam(e){
  const x = e.target.closest("[data-xem]"); if (x) return phong(x.dataset.xem); const b = e.target.closest("[data-rm],[data-qd],[data-ch],[data-ca]"); if (!b) return; const g = K.G[+b.closest("[data-g]").dataset.g], s = b.dataset;
  if (g.tt === "sua"){ const l = g.ls[0]; if (s.ok !== "1"){ s.ok = "1"; b.textContent = "Bấm lần nữa để xóa hẳn"; return; } try { await call("xoalo", { id:l.id }); await xongNhap("Đã xóa lô " + l.kh + "."); } catch(x){ st("hdIs", "Không xóa được: " + x.message, "err"); } return; }
  thu(); if (s.rm != null){ const l = g.trung ? moiG(g)[0] : g.ls[+(b.closest("form")?.dataset.j || 0)]; K.vao = K.vao.filter(y => y.uid !== l.uid); if (/^t-/.test(l.tu) && !K.vao.some(y => y.tu === l.tu)) oT(l.tu.slice(2)).value = ""; if (l.anh && !K.vao.some(y => y.tu === l.tu)) bo1Anh(l.anh.id); gom(); return the(); }
  const y = scrollY; if (s.qd != null){ g.qd = s.qd || (g.tt === "khop" || g.ma ? "cung" : null); g.ls = g.qd === "khac" ? moiG(g) : []; }
  const muc = s.ch ? [s.ch] : s.ca ? mucChon(g).map(x => x.m) : []; for (const m of muc) g.chon[m] = s.v || s.ca;
  if (g.qd !== "khac" && quyet(g)){ const m2 = H.gop2(g, g.chon); g.ls = g.ls.length === m2.length ? g.ls.map((l, j) => ({ ...l, ...Object.fromEntries(muc.flatMap(m => m === "e" ? ["e", "h", "t"] : [m]).map(m => [m, m2[j][m]])), w:m2[j].w })) : m2; }
  the(); scrollTo(0, y);
}
/* Ô vừa đổi: bỏ tô vàng và bỏ nhãn "không ghi…" khi đã điền */
function doi(i){ const b = i.closest("label"), t = i.closest("form").querySelector(i.name === "e" ? "[data-ne]" : i.name === "kh" ? "[data-nk]" : "x"); if (b && b.classList.contains("can")) b.classList.toggle("tr", !i.value); if (t) t.hidden = !!i.value; }
/* Sửa thẻ của lô đã khớp thì cột "Lưu vào lịch" đổi theo */
function cot4(f){ const D = f.closest(".hdk"); if (!D) return; const g = K.G[+D.dataset.g], ls = [...D.querySelectorAll("form")].map((x, j) => docThe(x, g.ls[j])); for (const c of D.querySelectorAll("[data-kq]")) c.innerHTML = esc(luuCot(c.dataset.kq, ls)) || `<span class="hdt q">thiếu</span>`; }
/* Thanh chọn chung sáng nút nào khi mọi thẻ đang cùng giá trị đó */
function chung(){ if (!$("hdCa")) return; const F = [...$("hdV").querySelectorAll("form[data-le]")], c = n => { const v = [...new Set(F.map(f => f.elements[n].value.trim()))]; return v.length === 1 ? v[0] : ""; }, e = c("e"), x = c("x"); let ce = e, cx = x; for (const b of $("hdCa").querySelectorAll("button")){ const on = b.dataset.e ? b.dataset.e === e : b.dataset.x === x; b.setAttribute("aria-pressed", on); if (on) b.dataset.e ? ce = "" : cx = ""; } $("hdCe").value = ce; $("hdCx").value = cx; }
/* Đọc các thẻ ra lô */
const roi = l => { if (l.goc || !/\*/.test(l.ma || "")) return l; const M = maDs(l); if (!M.lo.length || M.t == null) return l; const lo = M.lo.join("\n"), ma = M.ds.map(x => `${x.m}*${x.k}件${x.g}`).join("\n"); return { ...l, lo, ma, goc:{ lo, ma, l0:l.lo, m0:l.ma } }; };
const ghepMa = ({ goc, ...l }) => !goc ? l : l.lo === goc.lo && l.ma === goc.ma ? { ...l, lo:goc.l0, ma:goc.m0 } : !goc.l0 && l.lo && !/\n/.test(l.lo) && l.ma ? { ...l, lo:"", ma:l.lo + "-" + l.ma.split(/\s*\n\s*/).filter(Boolean).join("+") } : l;   // sửa tay thì ghép lại cùng kiểu, để lần sau sheet báo vẫn nhận ra lô
const docThe = (f, l0) => { const g = n => f.elements[n].value.trim(), l = roi(l0), b = g("b"), e = g("e") || null, xe = l.h ? { h:e, e:l.e } : { h:null, e }; return ghepMa({ ...l, kh:g("kh"), ng:g("ng"), b:b || null, bs:b ? [...new Set([...(l.id ? l.bs || [] : []), b])].sort() : [], ...xe, k:g("k") === "" ? null : Math.round(+g("k")), v:g("v") === "" ? null : +g("v"), x:g("x") || null, t:g("t") || null, lo:g("lo"), ma:g("ma") }); };
/* Lấy phần đang sửa trên các thẻ về, thẻ của lô mới có một bên thì ghi luôn vào K.vao để khớp lại theo số đã sửa */
function thu(){ for (const f of $("hdV")?.querySelectorAll("form") || []){ const g = K.G[+f.dataset.g], j = +f.dataset.j; if (!g?.ls[j]) continue; const l = docThe(f, g.ls[j]); if (g.tt === "le" || g.qd === "khac") Object.assign(g.ls[j], l); else g.ls[j] = l; } }
async function luu(){
  if ($("hdLu").disabled) return; $("hdLu").disabled = true; const mo = () => { if ($("hdLu")) $("hdLu").disabled = false; }, bao = t => { st("hdIs", t, "err"); mo(); $("hdIs").scrollIntoView({ block:"center" }); }; thu();
  if (!K.sua){ await moiNhat(true); if (gom()){ the(); return bao("Vừa tìm thấy bên kia của một lô, web đã khớp lại. Xem lại rồi bấm Lưu."); } if (K.G.some(g => g.tt !== "le" && g.qd !== "khac" && !quyet(g))) return bao("Còn lô lệch chưa chọn: bấm chọn ở bảng vàng rồi mới lưu."); }
  const a = ds(), i = a.findIndex(({ l }) => !l.b || (!l.kh && !l.lo && !l.ma)); if (i >= 0) return bao(`Lô ${i + 1} cần có ngày đặt, và có khách hoặc mã.`); if (!a.length) return mo();
  const lots = a.map(({ g, l }) => ({ ...l, w:[...(l.ng === "ca" ? l.w.filter(x => /^(khách|bên vận chuyển) báo|^chưa có phiếu/.test(x)) : []), !l.kh && "không ghi khách", !l.e && !l.h && "không ghi ngày về"].filter(Boolean), ...(g.qd === "khac" ? { khac:[...g.kh, ...g.vc].map(x => x.id).filter(Boolean) } : {}) }));
  try { if (K.sua){ const { id, m, bo, ...lot } = lots[0]; await call("sua", { id, lot }); return await xongNhap(`Đã sửa lô ${lot.kh}.`, lots[0]); }
    const r = await call("nhap", { lots:gui(lots) }); await xongNhap(`Đã lưu: ${nf(r.moi)} lô mới, ${nf(r.doi)} lô cập nhật${r.y ? `, ${nf(r.y)} lô đã có sẵn` : ""}.`, lots[0]); } catch(e){ bao("Không lưu được: " + e.message); }
}
/* Lưu xong thì về đúng ngày của lô đầu tiên */
async function xongNhap(t, l){ K.src = K.Q = null; form(); const d = l && (l.h || l.e); K.ds = false; K.tim = $("hdF").value = ""; const [a, z] = tuan(K.today); if (d){ K.day = d; K.ym = d.slice(0, 7); if (d < a || d > z) K.gan = false; } else if (l) K.moQ = true; await load(); paint(); tab("lich"); bao(t); scrollTo(0, 0); }
const gui = ls => ls.map(({ raw, s, anh, goc, uid, tu, g0, ...l }) => l), can = l => l.w.filter(x => !/^không có ngày đặt/.test(x));
function preview(){
  const { j, g } = K.src, bad = j.lots.filter(l => can(l).length), ls = K.all ? j.lots : bad, d = x => x ? dm(x) : "";
  const ghi = l => [l.raw.e && "dự kiến " + l.raw.e, l.raw.h && "xe " + l.raw.h, (l.raw.k || l.raw.v) && `${l.raw.k || "?"} kiện, ${l.raw.v || "?"} khối`, l.raw.g && `nhận ${l.raw.g}${l.raw.a ? ` (${l.raw.a})` : ""}`].filter(Boolean).join("; "), hieu = l => `${l.r.length ? "về " + [...new Set(l.r.map(x => full(x.d)))].join(", ") : d(l.h || l.e) ? "đến " + d(l.h || l.e) : "chưa rõ ngày"}; ${l.k ?? "?"} kiện, ${l.v == null ? "?" : f2(l.v)} khối`;
  $("hdV").innerHTML = `<div style="margin:8px 0"><b>Đọc được ${nf(j.lots.length)} lô:</b> ${nf(g.moi)} lô mới, ${nf(g.doi)} lô thay đổi, ${nf(g.y)} lô giữ nguyên.${j.bao + j.trung ? ` Đã gộp ${j.bao + j.trung} dòng ghi lặp cùng một lô.` : ""}${j.skip ? ` Bỏ ${j.skip} dòng đầu không có ngày.` : ""}</div>
    <div class="row" style="margin-bottom:8px"><button class="btn primary" id="hdOk" ${g.moi + g.doi ? "" : "disabled"}>${g.moi + g.doi ? "Lưu lịch hàng đến" : "Không có gì mới"}</button><button class="btn sm" id="hdAl">${K.all ? `Chỉ xem ${bad.length} lô cần xem lại` : `Xem cả ${j.lots.length} lô`}</button></div>
    ${ls.length ? `<div class="tblwrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Dòng</th><th>Khách</th><th>Trong sheet ghi</th><th>Web hiểu là</th><th>Cần xem lại</th></tr></thead><tbody>${ls.map(l => `<tr><td>${l.s}</td><td style="overflow-wrap:anywhere">${esc(l.kh)}</td><td style="font-size:13px">${esc(ghi(l))}</td><td style="font-size:13px">${esc(hieu(l))}</td><td>${can(l).map(x => `<span class="hdt q">${esc(x)}</span>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="status ok">Không có dòng nào cần xem lại.</div>`}`;
  $("hdAl").onclick = () => { K.all = !K.all; preview(); };
  $("hdOk").onclick = async e => { e.target.disabled = true; try { const r = await call("nhap", { lots:gui(j.lots) }); K.src = K.Q = null; form(); await load(); paint(); tab("lich"); bao(`Đã lưu: ${nf(r.moi)} lô mới, ${nf(r.doi)} lô thay đổi.`); } catch(x){ st("hdIs", "Không lưu được: " + x.message, "err"); e.target.disabled = false; } };
}

/* ---------- Phiếu việc và Excel, có tiếng Trung ---------- */
const CN = { thue:"外请装卸", tu:"自行装卸", "?":"缺方数" }, VCN = { boc:"装卸", kiem:"来货清点", ke:"上架", don:"腾库位" };
async function phieu(d, T){
  st("hdDs", "Đang tạo phiếu…"); const v = K.viec.get(d) || {}, rows = T.xe.flatMap(x => x.ls.flatMap((y, i) => { const M = maDs(y.l), ds = M.ds.length ? M.ds : [{ m:"", k:null }]; return ds.map((z, j) => Object.assign([i || j ? "" : (x.ten || "Chưa rõ xe") + (x.t ? " " + x.t : ""), i || j ? "" : `${f1(x.v)} khối, ${TEN[x.viec].toLowerCase()}`, j ? "" : y.l.kh, j ? "" : M.lo.join("\n").slice(0, 160), z.m, z.k == null ? "" : nf(z.k), j ? "" : y.k == null ? "?" : nf(y.k), j ? "" : y.v == null ? "?" : f2(y.v), ""], { group:!j })); }));
  const pages = N.a4Pages({ title:"PHIẾU VIỆC HÀNG ĐẾN 来货作业单", fs:3.5, foot:`Hàng đến ${full(d)}`, sub:[`${THU[dow(d)]} ${full(d)}  ·  ${T.lo} lô 批  ·  ${nf(T.k)} kiện 件${T.thieuK ? " (có lô chưa rõ số kiện)" : ""}  ·  ${f1(T.v)} khối 方${T.thieuV ? ` (${T.thieuV} lô thiếu khối)` : ""}`],
    blocks:[{ cols:[{ t:"Việc 工作", w:34, b:true }, { t:"Nội dung 内容", w:70 }, { t:"Người làm 负责人", w:86 }], rows:VIEC.map(([k, t]) => [`${t} ${VCN[k]}`, mo(T, k), (v[k] || []).join(", ")]), minH:9 }, { h2:"Hàng trong ngày 当日来货" }, { cols:[{ t:"Xe 车", w:20, b:true }, { t:"Bốc dỡ 装卸", w:20 }, { t:"Khách 客户", w:25 }, { t:"Mã lô 货批编号", w:27 }, { t:"Mã nhập kho 入库单号", w:40 }, { t:"Kiện mỗi mã 件", w:15, a:"right" }, { t:"Kiện cả lô 件", w:14, a:"right" }, { t:"Khối 方", w:13, a:"right" }, { t:"Thực nhận 实收", w:16 }], rows, total:["Cộng 合计", "", "", "", "", "", nf(T.k), f2(T.v), ""], minH:7 }] });
  const n = `Phieu_viec_hang_den_${d}.pdf`; N.download(await N.makePdf(pages, 12, n), n); st("hdDs", "Đã tải " + n, "ok");
}
function excel(d, T){
  const A = [[`HÀNG ĐẾN NGÀY ${full(d)} · 当日来货`], ["Xe\n车辆", "Bốc dỡ\n装卸", "Khách\n客户", "Mã lô\n货批编号", "Mã nhập kho\n入库单号", "Kiện mỗi mã\n单号件数", "Kiện cả lô\n件数", "Số khối\n方数", "Tình trạng\n状态"]], M = [], gopO = (a, cs) => { if (A.length - a > 1) for (const c of cs) M.push({ s:{ r:a, c }, e:{ r:A.length - 1, c } }); };
  for (const x of T.xe){ const a = A.length; x.ls.forEach((y, i) => { const b = A.length, m = maDs(y.l), ds = m.ds.length ? m.ds : [{ m:"", k:null }]; ds.forEach((z, j) => A.push([i || j ? "" : x.ten || "Chưa rõ xe 未知", i || j ? "" : `${TEN[x.viec]} ${CN[x.viec]}`, j ? "" : y.l.kh, j ? "" : m.lo.join("\n"), z.m + (z.g ? " " + z.g : ""), z.k ?? "", j ? "" : y.k ?? "", j ? "" : y.v ?? "", j ? "" : y.ve ? "Đã về 已到" : "Chưa về 未到"])); gopO(b, [2, 3, 6, 7, 8]); }); gopO(a, [0, 1]); } A.push(["Cộng 合计", "", "", "", "", "", T.k, T.v, ""]);
  const B = [[`LỊCH HÀNG ĐẾN THÁNG ${K.ym.slice(5)}/${K.ym.slice(0, 4)} · 来货日历`], ["Ngày\n日期", "Thứ\n星期", "Số lô\n批数", "Số kiện\n件数", "Số khối\n方数", "Lô thiếu khối\n缺方数批数", "Xe thuê bốc dỡ\n外请装卸车数", "Quá hẹn chưa về\n逾期未到", "Né kiểm tồn\n避开盘点"]], NC = { "sale đơn đôi":"双日大促", "sau sale":"大促次日", "nhiều hàng":"来货多", "Chủ nhật":"周日" }; let s = [0, 0, 0, 0, 0], sq = 0;
  for (let e = K.ym + "-01"; e <= cuoi(K.ym); e = H.cong(e, 1)){ const t = K.X.days.get(e), r = H.ne(e, t); B.push([full(e), `${THU[dow(e)]} ${"周" + "日一二三四五六"[dow(e)]}`, ...(t ? [t.lo, t.k, t.v || !t.thieuV ? t.v : "", t.thieuV || "", t.thue || ""] : ["", "", "", "", ""]), qh(e).length || "", r ? `${r} ${NC[r]}` : ""]); sq += qh(e).length; if (t) s = [s[0] + t.lo, s[1] + t.k, H.r3(s[2] + t.v), s[3] + t.thieuV, s[4] + t.thue]; } B.push(["Cộng 合计", "", ...s, sq || "", ""]);
  const L = (r, x) => ({ title:[0], head:[1], headH:36, total:[r.length - 1], ...x }); window.XEM(`Hang_den_${d}.xlsx`, [{ name:"Ngày " + dm(d).replace("/", "-"), rows:A, merges:M, cols:[18, 26, 22, 22, 28, 12, 11, 10, 18], layout:L(A, { dec3:7, wrap:[3, 4] }) }, { name:"Cả tháng", rows:B, cols:[13, 18, 9, 11, 11, 14, 16, 14, 26], layout:L(B, { dec3:4 }) }], $("hdDs"));
}

let begun = false; const begin = async () => { if (begun || $("app").dataset.tab !== "hang") return; begun = true; if (!token()) return vLogin(); try { await enter(); } catch(e){ if (e.status !== 401){ V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; begun = false; } } };
new MutationObserver(begin).observe($("app"), { attributes:true, attributeFilter:["data-tab"] }); begin();
setInterval(() => { if (!document.hidden && $("app").dataset.tab === "hang" && $("hdC") && K.tab !== "nhap" && !K.pick && !K.chonVe) layKd(false); }, 3e5);   // trang để mở thì 5 phút lấy một lần
})();
