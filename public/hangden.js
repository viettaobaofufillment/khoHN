/* Tab "Hàng đến" ở /nx/ (quản lý): ba trang Lịch / Danh sách / Nhập lịch; chi tiết từng xe, xếp người cho từng việc, in phiếu việc, xem Excel.
   Dữ liệu: sheet KDocs (tự lấy nếu đã nối, hoặc chép bảng rồi dán), tin nhắn khách hay bên vận chuyển dán nguyên văn, hoặc nhập tay. Máy chủ: lib/hangden.js. Cách đọc bảng và cộng: /hangden-chung.js. Dùng chung đăng nhập với tab Đóng thùng. */
(() => {
const $ = id => document.getElementById(id), V = $("hdView"), N = window.NX, H = window.HD; if (location.pathname.split("/")[1] !== "nx" || !V || !N || !H || window.TRAM) return;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN"), f1 = n => (Math.round((n + 1e-9) * 10) / 10).toLocaleString("vi-VN", { minimumFractionDigits:1 }), f2 = n => n == null ? "" : n.toLocaleString("vi-VN", { maximumFractionDigits:3 });
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } }, dm = d => d.slice(8) + "/" + d.slice(5, 7), full = d => dm(d) + "/" + d.slice(0, 4), dow = d => new Date(d + "T00:00:00Z").getUTCDay(), THU = ["Chủ nhật","Thứ Hai","Thứ Ba","Thứ Tư","Thứ Năm","Thứ Sáu","Thứ Bảy"];
const VIEC = [["boc", "Bốc dỡ hàng"], ["kiem", "Kiểm hàng đến"], ["ke", "Lên kệ"], ["don", "Dọn chỗ"]], TEN = { thue:"Thuê bốc dỡ", tu:"Tự bốc dỡ", "?":"Thiếu số khối" }, CL = { thue:"th", tu:"tu", "?":"q" };
const K = { ym:null, day:null, lots:[], viec:new Map(), today:null, kd:{}, X:null, tab:"lich", loc:"ngay", tim:"", pick:null, tay:null, Q:null, staff:new Map(), src:null, all:false, busy:false, gan:true };   // gan: xem 5 tuần quanh hôm nay, tắt thì xem cả tháng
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
  const ym = K.ym || new Date(Date.now() + 252e5).toISOString().slice(0, 7), t = new Date(Date.now() + 252e5).toISOString().slice(0, 10), [w1, w2] = tuan(t), j = await call(`lich?from=${[ym + "-01", w1].sort()[0]}&to=${[cuoi(ym), w2].sort()[1]}`); if (K.ym && K.ym !== ym) return false;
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
const TAB = [["lich", "Lịch"], ["ds", "Danh sách"], ["nhap", "Nhập lịch"]];
function shell(){
  V.innerHTML = `<div class="card"><div class="row"><h2>Hàng đến</h2><div class="dtseg" role="tablist" id="hdTab">${TAB.map(([k, t]) => `<button class="btn" role="tab" data-t="${k}">${t}</button>`).join("")}</div><span class="spacer"></span><button class="btn sm" id="hdKd" hidden>Lấy từ KDocs ngay</button></div><div class="status" id="hdK" role="status"></div></div>
    <div class="card" id="hdA"><div class="row"><button class="btn" id="hdP" aria-label="Tháng trước">‹</button><b id="hdM" style="font-size:19px"></b><button class="btn" id="hdS" aria-label="Tháng sau">›</button><button class="btn sm" id="hdH">Hôm nay</button><span class="spacer"></span><span id="hdW"></span></div>
      <div class="hdc" id="hdC"></div><div class="muted" style="font-size:13px">Bấm vào một ngày để xem danh sách. Trên ${H.NHIEU} khối một ngày là ngày nhiều hàng. Một xe trên ${H.THUE} khối thì thuê bốc dỡ, từ ${H.THUE} khối trở xuống tự bốc dỡ.</div></div>
    <div class="card" id="hdB"><div class="dtseg" id="hdO"></div><div id="hdL"></div><div id="hdD"></div></div><div class="card" id="hdN"></div>`;
  $("hdTab").onclick = e => { const b = e.target.closest("[data-t]"); if (b) tab(b.dataset.t); };
  const th = n => { if (!K.gan) return go(n); K.gan = false; go(0, sau(K.today.slice(0, 7), n < 0 ? 0 : 1)); };
  $("hdP").onclick = () => th(-1); $("hdS").onclick = () => th(1); $("hdH").onclick = () => { K.gan = true; K.day = K.today; go(0, K.today.slice(0, 7)); }; $("hdW").onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; K.loc = b.dataset.o; tab("ds"); }; $("hdKd").onclick = () => layKd(true);
  $("hdO").onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; K.loc = b.dataset.o; list(); detail(); };
  $("hdC").onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; K.day = b.dataset.d; K.pick = null; K.loc = !K.X.days.has(K.day) && qh(K.day).length ? "qua" : "ngay"; cal(); tab("ds"); scrollTo(0, 0); };
  $("hdL").onclick = $("hdD").onclick = click; form(); paint(); tab(K.tab);
}
function tab(t){ K.tab = t; for (const b of $("hdTab").children) b.setAttribute("aria-selected", b.dataset.t === t); $("hdA").hidden = t !== "lich"; $("hdB").hidden = t !== "ds"; $("hdN").hidden = t !== "nhap"; if (t === "ds"){ list(); detail(); } if (t === "nhap") khach(); }
async function go(n, ym, day){ const cu = K.ym, cd = K.day; K.ym = ym || sau(K.ym, n); if (day) K.day = day; else if (K.ym !== cu && K.day.slice(0, 7) !== K.ym) K.day = K.today.slice(0, 7) === K.ym ? K.today : K.ym + "-01"; K.pick = null; try { if (K.ym === cu || await load()) paint(); } catch(e){ K.ym = cu; K.day = cd; st("hdK", "Không tải được: " + e.message, "err"); } }
function paint(){ if (!$("hdC")) return; const k = K.kd; $("hdKd").hidden = !k.on;
  if (k.on) k.err ? st("hdK", `Chưa lấy được từ KDocs: ${k.err}.${k.ok ? ` Lần gần nhất lấy được: ${gio(k.ok)}.` : ""} Vẫn dán tay được.`, "err") : k.ok ? st("hdK", `Tự lấy từ KDocs, lần gần nhất ${gio(k.ok)}.`) : 0;
  $("hdM").textContent = K.gan ? tuan(K.today).map(dm).join(" đến ") : `Tháng ${K.ym.slice(5)}/${K.ym.slice(0, 4)}`; $("hdP").setAttribute("aria-label", K.gan ? "Xem cả tháng này" : "Tháng trước");
  $("hdW").innerHTML = [["qua", "Quá hẹn chưa về", K.X.qua, " qh"], ["chua", "Chưa rõ ngày", K.X.chua, ""]].filter(x => x[2].length).map(([k, t, l, c]) => `<button class="btn sm${c}" data-o="${k}">${t}: ${l.length}</button>`).join(" "); cal(); list(); detail(); }
const gio = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }) + " ngày " + new Date(t).toLocaleDateString("vi-VN", { day:"2-digit", month:"2-digit" });

const qh = d => K.X.qua.filter(l => H.hen(l, K.today) === d);   // lô hẹn đúng ngày d mà chưa về
function cal(){
  const a = K.gan ? tuan(K.today)[0] : K.ym + "-01", n = K.gan ? 35 : +cuoi(K.ym).slice(8), pad = (dow(a) + 6) % 7; let h = ["T2","T3","T4","T5","T6","T7","CN"].map((t, i) => `<span><b>${THU[(i + 1) % 7]}</b><i>${t}</i></span>`).join("") + "<div></div>".repeat(pad);
  for (let i = 0; i < n; i++){ const d = H.cong(a, i), T = K.X.days.get(d), r = H.ne(d, T), it = T && (T.v || !T.thieuV), Q = qh(d);
    h += `<button type="button" class="hdd${T?.nhieu ? " nh" : dow(d) ? "" : " cn"}${d === K.today ? " td" : ""}${Q.length ? " qh" : ""}" data-d="${d}" aria-pressed="${d === K.day}" aria-label="${THU[dow(d)]} ${dm(d)}${T ? `, ${it ? f1(T.v) + " khối" : "chưa ghi khối"}, ${T.lo} lô` : ""}${Q.length ? `, quá hẹn ${Q.length} lô` : ""}"><span class="n">${K.gan && (!i || d.slice(8) === "01") ? dm(d) : +d.slice(8)}${d === K.today ? "<small>hôm nay</small>" : ""}</span>${T ? `${it ? `<span class="v">${f1(T.v)}<u style="text-decoration:none"> khối</u></span>` : `<span class="v hdw">?<u style="text-decoration:none"> chưa ghi khối</u></span>`}<span class="l">${T.lo} lô, ${nf(T.k)} kiện${T.thieuK ? "+" : ""}</span>${T.thieuV && T.v ? `<span class="w">${T.thieuV} lô thiếu khối</span>` : ""}${T.thue ? `<span class="hdt th">Thuê bốc dỡ ${T.thue} xe</span>` : ""}` : d > K.today ? `<span class="l">Chưa ai báo</span>` : ""}${Q.length ? `<span class="hdt qh">Quá hẹn: ${Q.length} lô</span><span class="l qh">${nf(Q.reduce((s, l) => s + (l.k || 0), 0))} kiện, chưa về</span>` : ""}${r ? `<span class="hdt ne">Né kiểm: ${r}</span>` : ""}</button>`; }
  $("hdC").innerHTML = h;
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
const BAO = { kh:"Khách báo", vc:"Bên vận chuyển báo" }, sua = l => l.ng && !l.r.length ? `<button class="btn sm" data-su="${l.id}">Sửa</button>` : "";
/* Danh sách: một ngày (detail), cả tháng, lô quá hẹn, lô chưa rõ ngày */
function list(){
  const q = K.X.qua, c = K.X.chua, L = $("hdL"); if ((K.loc === "qua" && !q.length) || (K.loc === "chua" && !c.length)) K.loc = "ngay";
  $("hdO").innerHTML = [["ngay", "Ngày " + dm(K.day)], ["thang", `Cả tháng ${+K.ym.slice(5)}`], ["qua", `Quá hẹn chưa về: ${q.length}`], ["chua", `Chưa rõ ngày: ${c.length}`]].filter(([k]) => k === "ngay" || k === "thang" || (k === "qua" ? q : c).length).map(([k, t]) => `<button class="btn sm" data-o="${k}" aria-pressed="${K.loc === k}">${t}</button>`).join("");
  L.hidden = K.loc === "ngay"; if (L.hidden){ L.innerHTML = ""; return; }
  if (K.loc === "thang"){ if (!$("hdF")) L.innerHTML = `<input id="hdF" type="search" placeholder="Tìm khách, mã, hãng xe" aria-label="Tìm trong danh sách" value="${esc(K.tim)}"><div id="hdG"></div>`; $("hdF").oninput = e => { K.tim = e.target.value; thang(); }; return thang(); }
  const ls = K.loc === "qua" ? q : c;
  L.innerHTML = `<div class="muted" style="font-size:13px;margin-bottom:6px">${K.loc === "qua" ? "Đã qua ngày hẹn mà sheet chưa ghi ngày nhận (60 ngày gần đây). Hàng về rồi thì ghi vào sheet, hoặc bấm “Đã về”." : "Lô không ghi ngày về, hoặc ghi sai nên web không đoán được."}</div><div class="tblwrap"><table class="hdl"><thead><tr><th>Hẹn</th><th>Khách</th><th class="m0">Mã nhập kho</th><th class="r">Kiện</th><th class="r">Khối</th><th class="m0">Cần xem</th><th></th></tr></thead><tbody>${ls.map(l => `<tr><td style="white-space:nowrap">${H.hen(l, K.today) ? dm(H.hen(l, K.today)) : l.b ? "đặt " + dm(l.b) : ""}</td><td>${esc(l.kh)}<div class="m1">${maTx(l)}</div></td><td class="m0">${maTx(l)}</td><td class="r">${l.k == null ? "" : nf(l.k)}</td><td class="r">${f2(l.v)}</td><td class="m0" style="font-size:13px">${esc(l.w.join("; "))}</td><td class="r"><div class="hdb">${sua(l)}<button class="btn sm" data-ve="${l.id}">Đã về</button><button class="btn sm danger" data-bo="${l.id}">Không về nữa</button></div></td></tr>`).join("")}</tbody></table></div>`;
}
function thang(){
  const f = H.flat(K.tim), ds = [...K.X.days].filter(([d]) => d.slice(0, 7) === K.ym).sort((a, b) => a[0] < b[0] ? -1 : 1); let n = 0, h = "";
  for (const [d, T] of ds){ const ls = T.ls.filter(({ l }) => !f || H.flat([l.kh, l.ma, l.lo, l.x].join(" ")).includes(f)); n += ls.length; ls.forEach((x, i) => { const l = x.l; h += `<tr${i ? "" : ' class="g"'}><td style="white-space:nowrap">${i ? "" : `<button class="btn sm" data-ng="${d}">${dm(d)}</button>`}</td><td>${esc(l.kh)}${l.ng ? `<div class="muted" style="font-size:12px">${BAO[l.ng]}</div>` : ""}<div class="m1">${maTx(l)}</div></td><td class="m0">${maTx(l)}</td><td class="r">${x.k == null ? "" : nf(x.k)}</td><td class="r">${f2(x.v)}</td><td class="m0">${esc(l.x || "")}</td><td>${x.ve ? `<span class="muted">Đã về</span>` : "Chưa về"}</td></tr>`; }); }
  $("hdG").innerHTML = n ? `<div class="muted" style="font-size:13px;margin:6px 0">${nf(n)} lô</div><div class="tblwrap"><table class="hdl"><thead><tr><th>Ngày</th><th>Khách</th><th class="m0">Mã nhập kho</th><th class="r">Kiện</th><th class="r">Khối</th><th class="m0">Xe</th><th>Tình trạng</th></tr></thead><tbody>${h}</tbody></table></div>` : `<div class="muted" style="margin-top:8px">${f ? "Không có lô nào khớp." : "Tháng này chưa có lô nào."}</div>`;
}

/* ---------- Chi tiết một ngày ---------- */
const mo = (T, k) => { if (!T) return ""; const n = T.ls.filter(x => x.k == null).length; return k === "boc" ? [T.thue && `thuê bốc dỡ ${T.thue} xe`, T.tu && `tự bốc dỡ ${T.tu} xe`, T.xe.length - T.thue - T.tu && `${T.xe.length - T.thue - T.tu} xe thiếu số khối`].filter(Boolean).join(", ").replace(/^./, c => c.toUpperCase()) : k === "kiem" ? `${T.lo} lô, ${nf(T.k)} kiện${n ? `, còn ${n} lô chưa rõ số kiện` : ""}` : k === "ke" ? "Lô nào kiểm xong thì lên kệ" : T.v ? `Cần chỗ cho khoảng ${nf(Math.round(T.v))} khối${T.thieuV ? ", chưa kể lô thiếu số khối" : ""}` : "Chưa rõ số khối"; };
function detail(){
  const d = K.day, T = K.X.days.get(d), r = H.ne(d, T), v = K.viec.get(d) || {}, D = $("hdD"); D.hidden = K.loc !== "ngay"; if (D.hidden) return;
  const lot = x => { const l = x.l, w = [...l.w.filter(s => !/^không/.test(s)), lechMa(l, maDs(l))].filter(Boolean); return `<tr><td>${esc(l.kh) || `<span class="hdt q">Không ghi khách</span>`}<div class="muted" style="font-size:12px">${[l.b && "đặt " + dm(l.b), l.e && "dự kiến " + dm(l.e), l.ng && BAO[l.ng].toLowerCase()].filter(Boolean).join(", ")}</div><div class="m1">${maTx(l, 1)}</div>${w.length ? `<div class="hdw" style="font-size:12px">${esc(w.join("; "))}</div>` : ""}</td><td class="m0">${maTx(l, 1)}</td><td class="r">${x.k == null ? `<span class="hdt q">Thiếu</span>` : nf(x.k)}${x.ve && l.k != null && l.r.length === 1 && x.k != null && x.k !== l.k ? `<div class="hdw" style="font-size:12px">báo ${nf(l.k)}</div>` : ""}</td><td class="r">${x.v == null ? `<span class="hdt q">Thiếu</span>` : f2(x.v)}</td><td class="r"><div class="hdb">${sua(l)}${l.r.length ? `<span class="muted">Đã về</span>` : l.m ? `<button class="btn sm" data-xoa="${l.id}" title="Bấm để bỏ dấu">Đã về ✓</button>` : `<button class="btn sm" data-ve="${l.id}">Đã về</button>`}</div></td></tr>`; };
  D.innerHTML = `<div class="row"><button class="btn" data-nd="-1" aria-label="Ngày trước">‹</button><h2>${THU[dow(d)]} ${dm(d)}</h2><button class="btn" data-nd="1" aria-label="Ngày sau">›</button>${T ? `<b>${T.v || !T.thieuV ? f1(T.v) + " khối" : "Chưa ghi khối"}</b>` : ""}${r ? `<span class="hdt ne">Né kiểm tồn: ${r}</span>` : ""}<span class="spacer"></span>${T ? `<button class="btn sm" id="hdIn">In phiếu việc</button><button class="btn sm" id="hdX">Xem Excel</button>` : ""}</div><div class="status" id="hdDs" role="status"></div>${qh(d).length ? `<div class="row" style="margin-bottom:10px"><span class="hdt qh">Còn ${qh(d).length} lô hẹn ngày này chưa về</span><button class="btn sm" data-oq="1">Xem</button></div>` : ""}
    ${T ? `<div class="hdg"><div>${T.xe.map(x => `<div class="hdx"><div class="row" style="margin-bottom:4px"><b style="font-size:16px">${x.ten ? "Xe " + esc(x.ten) : "Chưa rõ xe"}</b><span class="muted">${x.ls.length} lô, ${x.ls.every(y => y.k == null) ? "chưa rõ số kiện" : nf(x.k) + " kiện"}${x.t ? `, hẹn ${x.t}` : ""}</span><span class="spacer"></span><span class="hdt ${CL[x.viec]}">${x.v ? f1(x.v) + " khối, " : ""}${TEN[x.viec].toLowerCase()}</span></div><table><thead><tr><th>Khách</th><th class="m0">Mã lô, mã nhập kho và số kiện</th><th class="r">Kiện</th><th class="r">Khối</th><th></th></tr></thead><tbody>${x.ls.map(lot).join("")}</tbody></table></div>`).join("")}</div>
    <div class="hdx"><b style="font-size:16px">Việc cần xếp</b>${VIEC.map(([k, t]) => `<div class="hdv"><b>${t}</b>${esc(mo(T, k))}${(v[k] || []).length ? `<div style="font-weight:700;margin-top:3px">${esc(v[k].join(", "))}</div>` : ""}<div><button class="btn sm" data-pk="${k}" aria-expanded="${K.pick === k}">${(v[k] || []).length ? "Đổi người" : "Chọn người"}</button></div>${K.pick === k ? `<div id="hdPk"></div>` : ""}</div>`).join("")}</div></div>` : `<div class="muted">${d > K.today ? "Chưa ai báo hàng đến ngày này." : "Không có hàng về ngày này."}</div>`}`;
  if (T){ $("hdIn").onclick = () => phieu(d, T).catch(e => st("hdDs", "Không in được: " + e.message, "err")); $("hdX").onclick = () => excel(d, T); } if (K.pick && $("hdPk")) people(d, K.pick);
}
async function click(e){
  const b = e.target.closest("button"); if (!b) return; const s = b.dataset;
  if (s.oq){ K.loc = "qua"; list(); return detail(); } if (s.nd){ const d = H.cong(K.day, +s.nd); return go(0, d.slice(0, 7), d); } if (s.ng){ K.day = s.ng; K.loc = "ngay"; list(); return detail(); }
  if (s.su){ const l = K.lots.find(x => x.id === s.su); K.tay = [{ ...l, w:[] }]; tab("nhap"); return the(); }
  if (s.pk){ K.pick = K.pick === s.pk ? null : s.pk; return detail(); }
  const id = s.ve || s.bo || s.xoa; if (!id) return; b.disabled = true;
  try { await call("dau", { id, dau: s.ve ? "ve" : s.bo ? "bo" : "xoa" }); const l = K.lots.find(x => x.id === id); await load(); paint(); st("hdK", s.ve ? `Đã ghi lô ${l.kh} về hôm nay (${dm(K.today)}).` : s.bo ? `Đã bỏ lô ${l.kh} khỏi danh sách chờ. Sheet báo lại thì lô hiện lại.` : "Đã bỏ dấu.", "ok"); } catch(x){ if (x.status !== 401) st("hdK", "Không làm được: " + x.message, "err"); if (b.isConnected) b.disabled = false; }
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

/* ---------- Nhập lịch: một ô dán (bảng KDocs, tin nhắn, dòng Excel) và các thẻ nhập tay ---------- */
function form(){
  K.all = false; $("hdN").innerHTML = `<div class="hdg"><div><b>Dán nguyên văn vào đây</b><div class="muted" style="font-size:13px;margin:2px 0 8px">Tin nhắn khách gửi, tin nhắn bên vận chuyển, dòng Excel của bên vận chuyển, hoặc cả bảng KDocs. Dán nhiều tin một lần cũng được. Số điện thoại, CCCD, địa chỉ không lưu lên web.</div><textarea id="hdT" aria-label="Tin nhắn hoặc bảng" spellcheck="false" placeholder="Bấm vào đây rồi Ctrl + V"></textarea></div><div><b>Hoặc nhập tay</b><div class="muted" style="font-size:13px;margin:2px 0 8px">Mở một thẻ trống để điền.</div><button class="btn" id="hdTy">Thêm lô nhập tay</button></div></div><div class="status" id="hdIs" role="status"></div><div id="hdV"></div><datalist id="hdKh"></datalist><datalist id="hdHg">${["Bảo Hán","BEST","Thủy Hiếu","Vĩnh Lập","An Phát","VHG","Thành Kỳ","Sơn Duy","Trung Việt"].map(x => `<option>${x}</option>`).join("")}</datalist>`;
  $("hdT").oninput = read; $("hdTy").onclick = () => { K.tay = [...(K.tay ? lay() : []), H.moi(K.today, "kh")]; the(); [...$("hdV").querySelectorAll("[name=kh]")].pop().focus(); };
}
async function khach(){ if (K.Q) return K.Q; try { K.Q = await call("khach"); $("hdKh").innerHTML = K.Q.ten.slice(0, 200).map(n => `<option>${esc(n)}</option>`).join(""); } catch(_){} return K.Q || { ten:[], ma:{} }; }
let seq = 0;
async function read(){
  const s = ++seq, t = $("hdT").value; $("hdV").innerHTML = ""; K.src = K.tay = null; if (!t.trim()) return st("hdIs"); let j = null; try { j = H.doc(t, K.today); if (!j.lots.length) j = null; } catch(_){}
  if (!j){ const Q = await khach(); if (s !== seq) return; const ls = H.tin(t, K.today, Q); if (!ls.length) return st("hdIs", "Chưa nhận ra lô hàng nào trong đoạn vừa dán. Hãy chép cả tin, hoặc bấm “Thêm lô nhập tay”.", "err"); K.tay = ls; return the(); }
  st("hdIs", "Đang so với lịch trên web…"); let g; try { g = await call("nhap", { lots:gui(j.lots), dry:true }); } catch(e){ if (s === seq) st("hdIs", "Không so được: " + e.message, "err"); return; } if (s !== seq) return; K.src = { j, g }; st("hdIs"); preview();
}
const CAN = ["kh", "b", "e", "k", "v"];   // thiếu thì tô vàng
/* Mỗi lô một thẻ, ô nào cũng sửa được trước khi lưu */
function the(){
  const o = (n, t, v, x = "") => `<label${CAN.includes(n) ? ` class="can${v === "" || v == null ? " tr" : ""}"` : ""}>${t}<input name="${n}" value="${esc(v ?? "")}" ${x}></label>`, a = (n, t, v) => `<label class="w2">${t}<textarea name="${n}" rows="${Math.min(10, String(v).split("\n").length)}">${esc(v)}</textarea></label>`, ls = (K.tay || []).map(roi), sx = ls.length === 1 && ls[0].id;
  st("hdIs"); $("hdV").innerHTML = ls.map((l, i) => `<form class="hdx hdf" data-i="${i}"><div class="row"><b>${sx ? "Sửa lô" : `Lô ${i + 1}`}</b>${l.w.map(x => `<span class="hdt q">${esc(x)}</span>`).join("")}<span class="spacer"></span><button type="button" class="btn sm${sx ? " danger" : ""}" data-rm="${i}">${sx ? "Xóa lô này" : "Bỏ thẻ này"}</button></div><div class="hdi">${o("kh", "Khách", l.kh, 'list="hdKh" maxlength="60"')}<label>Ai báo<select name="ng"><option value="kh">Khách</option><option value="vc"${l.ng === "vc" ? " selected" : ""}>Bên vận chuyển</option></select></label>${o("b", "Ngày đặt", l.b, 'type="date" required')}${o("e", "Ngày dự kiến về", l.h || l.e, 'type="date"')}${o("k", "Số kiện", l.k, 'type="number" min="0" step="1" inputmode="numeric"')}${o("v", "Số khối", l.v, 'type="number" min="0" step="any" inputmode="decimal"')}${o("x", "Hãng xe", l.x, 'list="hdHg" maxlength="40"')}${o("t", "Giờ hẹn", l.t, 'type="time"')}${a("lo", "Mã lô, mã vận đơn", l.lo)}${a("ma", "Mã nhập kho", l.ma)}</div></form>`).join("") + (ls.length ? `<button class="btn primary" id="hdLu">${sx ? "Lưu sửa" : `Lưu ${ls.length} lô vào lịch`}</button>` : "");
  for (const f of $("hdV").querySelectorAll("form")){ f.onsubmit = e => { e.preventDefault(); luu(); }; f.oninput = e => { const b = e.target.closest("label"); if (b && b.classList.contains("can")) b.classList.toggle("tr", !e.target.value); }; }
  $("hdV").onclick = async e => { const b = e.target.closest("[data-rm]"); if (!b) return; const ds = lay(), l = ds[+b.dataset.rm];
    if (!l.id){ ds.splice(+b.dataset.rm, 1); K.tay = ds.length ? ds : null; if (!ds.length) $("hdT").value = ""; return the(); }
    if (b.dataset.ok !== "1"){ b.dataset.ok = "1"; b.textContent = "Bấm lần nữa để xóa hẳn"; return; } try { await call("xoalo", { id:l.id }); await xongNhap("Đã xóa lô " + l.kh + "."); } catch(x){ st("hdIs", "Không xóa được: " + x.message, "err"); } };
  if ($("hdLu")) $("hdLu").onclick = luu;
}
/* Đọc các thẻ ra lô */
const roi = l => { if (l.goc || !/\*/.test(l.ma || "")) return l; const M = maDs(l); if (!M.lo.length || M.t == null) return l; const lo = M.lo.join("\n"), ma = M.ds.map(x => `${x.m}*${x.k}件${x.g}`).join("\n"); return { ...l, lo, ma, goc:{ lo, ma, l0:l.lo, m0:l.ma } }; };
const lay = () => layT().map(({ goc, ...l }) => !goc ? l : l.lo === goc.lo && l.ma === goc.ma ? { ...l, lo:goc.l0, ma:goc.m0 } : !goc.l0 && l.lo && !/\n/.test(l.lo) && l.ma ? { ...l, lo:"", ma:l.lo + "-" + l.ma.split(/\s*\n\s*/).filter(Boolean).join("+") } : l);   // sửa tay thì ghép lại cùng kiểu, để lần sau sheet báo vẫn nhận ra lô
const layT = () => [...$("hdV").querySelectorAll("form")].map((f, i) => { const g = n => f.elements[n].value.trim(), l = roi(K.tay[i]), b = g("b"), e = g("e") || null, xe = l.h ? { h:e, e:l.e } : { h:null, e }; return { ...l, kh:g("kh"), ng:g("ng"), b:b || null, bs:b ? [b] : [], ...xe, k:g("k") === "" ? null : Math.round(+g("k")), v:g("v") === "" ? null : +g("v"), x:g("x") || null, t:g("t") || null, lo:g("lo"), ma:g("ma") }; });
async function luu(){
  const ds = lay(), i = ds.findIndex(l => !l.b || (!l.kh && !l.lo && !l.ma)); if (i >= 0) return st("hdIs", `Lô ${i + 1} cần có ngày đặt, và có khách hoặc mã.`, "err"); $("hdLu").disabled = true;
  for (const l of ds) l.w = [!l.kh && "không ghi khách", !l.e && !l.h && "không ghi ngày về"].filter(Boolean);
  try { if (ds[0].id){ const { id, m, bo, ...lot } = ds[0]; await call("sua", { id, lot }); return await xongNhap(`Đã sửa lô ${ds[0].kh}.`, ds[0]); }
    const r = await call("nhap", { lots:gui(ds) }); await xongNhap(`Đã lưu: ${nf(r.moi)} lô mới, ${nf(r.doi)} lô cập nhật${r.y ? `, ${nf(r.y)} lô đã có sẵn` : ""}.`, ds[0]); } catch(e){ st("hdIs", "Không lưu được: " + e.message, "err"); if ($("hdLu")) $("hdLu").disabled = false; }
}
/* Lưu xong thì về Danh sách đúng ngày của lô đầu tiên */
async function xongNhap(t, l){ K.tay = K.src = K.Q = null; form(); const d = l && (l.h || l.e); K.loc = d ? "ngay" : l ? "chua" : K.loc; if (d){ K.day = d; K.ym = d.slice(0, 7); } await load(); paint(); tab("ds"); st("hdK", t, "ok"); }
const gui = ls => ls.map(({ raw, s, ...l }) => l), can = l => l.w.filter(x => !/^không có ngày đặt/.test(x));
function preview(){
  const { j, g } = K.src, bad = j.lots.filter(l => can(l).length), ls = K.all ? j.lots : bad, d = x => x ? dm(x) : "";
  const ghi = l => [l.raw.e && "dự kiến " + l.raw.e, l.raw.h && "xe " + l.raw.h, (l.raw.k || l.raw.v) && `${l.raw.k || "?"} kiện, ${l.raw.v || "?"} khối`, l.raw.g && `nhận ${l.raw.g}${l.raw.a ? ` (${l.raw.a})` : ""}`].filter(Boolean).join("; "), hieu = l => `${l.r.length ? "về " + [...new Set(l.r.map(x => full(x.d)))].join(", ") : d(l.h || l.e) ? "đến " + d(l.h || l.e) : "chưa rõ ngày"}; ${l.k ?? "?"} kiện, ${l.v == null ? "?" : f2(l.v)} khối`;
  $("hdV").innerHTML = `<div style="margin:8px 0"><b>Đọc được ${nf(j.lots.length)} lô:</b> ${nf(g.moi)} lô mới, ${nf(g.doi)} lô thay đổi, ${nf(g.y)} lô giữ nguyên.${j.bao + j.trung ? ` Đã gộp ${j.bao + j.trung} dòng ghi lặp cùng một lô.` : ""}${j.skip ? ` Bỏ ${j.skip} dòng đầu không có ngày.` : ""}</div>
    <div class="row" style="margin-bottom:8px"><button class="btn primary" id="hdOk" ${g.moi + g.doi ? "" : "disabled"}>${g.moi + g.doi ? "Lưu lịch hàng đến" : "Không có gì mới"}</button><button class="btn sm" id="hdAl">${K.all ? `Chỉ xem ${bad.length} lô cần xem lại` : `Xem cả ${j.lots.length} lô`}</button></div>
    ${ls.length ? `<div class="tblwrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Dòng</th><th>Khách</th><th>Trong sheet ghi</th><th>Web hiểu là</th><th>Cần xem lại</th></tr></thead><tbody>${ls.map(l => `<tr><td>${l.s}</td><td style="overflow-wrap:anywhere">${esc(l.kh)}</td><td style="font-size:13px">${esc(ghi(l))}</td><td style="font-size:13px">${esc(hieu(l))}</td><td>${can(l).map(x => `<span class="hdt q">${esc(x)}</span>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="status ok">Không có dòng nào cần xem lại.</div>`}`;
  $("hdAl").onclick = () => { K.all = !K.all; preview(); };
  $("hdOk").onclick = async e => { e.target.disabled = true; try { const r = await call("nhap", { lots:gui(j.lots) }); K.src = K.Q = null; form(); await load(); paint(); tab("lich"); st("hdK", `Đã lưu: ${nf(r.moi)} lô mới, ${nf(r.doi)} lô thay đổi.`, "ok"); } catch(x){ st("hdIs", "Không lưu được: " + x.message, "err"); e.target.disabled = false; } };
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
setInterval(() => { if (!document.hidden && $("app").dataset.tab === "hang" && $("hdC") && K.tab !== "nhap" && !K.pick) layKd(false); }, 3e5);   // trang để mở thì 5 phút lấy một lần
})();
