/* Tab "Kiểm tồn" ở /nx/ (quản lý): đưa file tồn lên, chọn ngày rồi bấm dãy cần kiểm, web nhắc ngày bận, chia khu cho từng người, xem số nhân viên đếm bằng PDA, giao kiểm lại chỗ bất thường.
   Đọc file, chia lịch, tìm chỗ bất thường: /kiemton-chung.js. Ngày nhiều hàng lấy từ tab Hàng đến (/hangden-chung.js). Màn hình PDA: /dong-thung/kiem.js. Máy chủ: lib/kiemton.js.
   Web chỉ ghi số đếm, không đổi tồn trên hệ thống. Dùng chung đăng nhập với tab Đóng thùng. */
(() => {
const $ = id => document.getElementById(id), V = $("tkView"), N = window.NX, H = window.HD, Q = window.KTL; if (location.pathname.split("/")[1] !== "nx" || !V || !N || !H || !Q || window.TRAM) return;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN"), f1 = n => n.toLocaleString("vi-VN", { minimumFractionDigits:1, maximumFractionDigits:1 }), dau = n => (n > 0 ? "+" : "") + nf(n);
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } }, dm = d => d.slice(8) + "/" + d.slice(5, 7), full = d => dm(d) + "/" + d.slice(0, 4), dow = d => new Date(d + "T00:00:00Z").getUTCDay(), THU = ["Chủ nhật","Thứ Hai","Thứ Ba","Thứ Tư","Thứ Năm","Thứ Sáu","Thứ Bảy"], gio = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }) + " ngày " + dm(new Date(Date.parse(t) + 252e5).toISOString().slice(0, 10));
const uid = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, "0")).join("");
const K = { S:null, T:null, X:null, day:null, chia:null, mo:null, chon:new Set(), them:new Set(), bo:new Set(), pick:[], nhom:null };   // pick: dãy đang bấm chọn theo thứ tự; nhom: nhóm dãy đang mở. chia: cách chia chưa giao của ngày đang xem; mo: khu đang mở xem; chon: người đã chọn; them, bo: dòng kiểm lại tự thêm, bỏ tích
const token = () => { try { return localStorage.getItem("dt-ql"); } catch(_){ return null; } }, keep = t => { try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} };
async function call(act, body, api = "/api/nx/kiem/"){
  let r; try { r = await fetch(api + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":token() || "" }, body: body ? JSON.stringify(body) : undefined }); } catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j;
  const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; if (r.status === 401 && token()){ keep(null); K.S = null; vLogin("Hết phiên, đăng nhập lại."); } throw e;
}
const gui = (act, b) => call(act, { dot:K.S.dot.id, ...b }), run = async (b, stId, fn) => { b.disabled = true; try { await fn(); } catch(e){ st(stId, "Không làm được: " + e.message, "err"); } if (b.isConnected) b.disabled = false; };

/* ---------- Đăng nhập: cùng tên và mã PIN quản lý của tab Đóng thùng ---------- */
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Kiểm kê tồn kho</h2><div class="status" id="tlS">Đang tải…</div></div>`; let w; try { w = await call("who", null, "/api/nx/pack/"); } catch(e){ return st("tlS", "Chưa dùng được: " + e.message, "err"); }
  V.innerHTML = `<div class="card"><h2>Kiểm kê tồn kho</h2><div class="muted" style="font-size:13px">${w.setup ? "Vào tab Đóng thùng tạo quản lý trước." : "Phần này dành cho quản lý, dùng chung mã PIN với tab Đóng thùng."}</div>${w.setup ? "" : `<form class="nxopts" id="tlF"><label>Quản lý<select id="tlU">${w.users.filter(u => u.role === "ql").map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN (4–6 số)<input type="password" id="tlP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">Vào</button></form>`}<div class="status" id="tlS" role="status"></div></div>`;
  if (msg) st("tlS", msg); if (!w.setup) $("tlF").onsubmit = async e => { e.preventDefault(); try { keep((await call("login", { user:$("tlU").value, pin:$("tlP").value }, "/api/nx/pack/")).token); await enter(); } catch(x){ st("tlS", x.message, "err"); } };
}

/* ---------- Tải và tính ---------- */
const ne = d => H.ne(d, K.X?.days.get(d)), ten = id => K.S.nguoi.find(u => u.id === id)?.name || "người đã xóa", dung = () => K.S.nguoi.filter(u => u.active);
const luuChon = () => { try { localStorage.setItem("tk-nguoi", JSON.stringify([...K.chon])); } catch(_){} };
function tinh(){ const S = K.S; K.T = S.dot ? Q.tinh(S, S.today) : null; }
async function load(){
  const S = await call("tai"); if (S.dot) S.ton = S.ton.flat(); const hd = await call(`lich?from=${H.cong(S.today, -45)}&to=${H.cong(S.today, 120)}`, null, "/api/nx/hang/").catch(e => { if (e.status === 401) throw e; return null; });
  if (S.dot) S.dem = S.dem.flat(); K.X = hd ? H.xep(hd.lots, hd.today) : null; K.S = S; K.at = Date.now(); tinh(); if (!K.day) K.day = K.T && [...K.T.ngay.keys()].sort().find(d => d >= S.today) || S.today;
}
async function enter(){ await load(); try { K.chon = new Set(JSON.parse(localStorage.getItem("tk-nguoi") || "[]").filter(i => dung().some(u => u.id === i))); } catch(_){} shell(); }
const again = async () => { await load(); paint(); };
/* Đang có khu chưa đếm xong thì 30 giây hỏi một lần, máy chủ chỉ trả phần vừa thay đổi */
async function tien(){
  if (document.hidden || $("app").dataset.tab !== "ton" || !K.S?.dot || !token() || !$("tkC") || $("tkP").innerHTML || !K.T.khu.some(g => !g.xong)) return;
  try { const r = await call("tien?sau=" + new Date(Date.parse(K.S.at) - 5000).toISOString()); if (!K.S || !r.dot || r.dot.id !== K.S.dot.id || r.dot.lan !== K.S.dot.lan || r.today !== K.S.today) return again(); K.S.at = r.at; const cu = JSON.stringify([K.S.khu, K.S.dem, K.S.dot]);
    const gop = (a, b, k) => { const M = new Map(a.map(x => [k(x), x])); for (const x of b) M.set(k(x), x); return [...M.values()]; }; K.S.dot = r.dot; K.S.khu = gop(K.S.khu, r.khu, g => g.id); K.S.dem = gop(K.S.dem, r.dem, f => f.khu + "|" + f.loc);
    if (JSON.stringify([K.S.khu, K.S.dem, K.S.dot]) === cu) return; tinh(); if (V.contains(document.activeElement) && /^(SELECT|INPUT)$/.test(document.activeElement.tagName)) return; paint(); } catch(_){}
}

/* ---------- Khung trang ---------- */
function shell(){
  V.innerHTML = `<div class="card"><div class="row"><h2>Kiểm kê tồn kho</h2><span class="muted" id="tkF" style="overflow-wrap:anywhere"></span><span class="spacer"></span><button class="btn" id="tkE">Xem kết quả Excel</button><button class="btn" id="tkEk">File cho khách (tiếng Trung)</button><label class="btn" id="tkTL"><span></span><input type="file" id="tkT" accept=".xlsx,.xls,.csv" hidden></label></div>
      <div class="status" id="tkS" role="status"></div><div id="tkEc"></div><div id="tkP"></div>
      <div id="tkL"><div class="nxstat" id="tkN" style="margin:10px 0"></div><div id="tkA"></div>
      <div class="hdc" id="tkC"></div><div class="muted" id="tkG" style="font-size:13px;margin-top:10px"></div></div></div>
    <div class="card" id="tkD"></div><div class="tk2" id="tk2"><div class="card" id="tkR"></div><div class="card" id="tkU"></div></div><div class="card" id="tkK"></div>`;
  $("tkT").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) moTon(f); }; $("tkE").onclick = excel; $("tkEk").onclick = chonKhach; $("tkEc").onclick = e => { const b = e.target.closest("[data-kh]"); if (b) khachExcel(b.dataset.kh); };
  $("tkA").onclick = chonBam; $("tkA").onchange = e => { if (e.target.id !== "tkNg") return; const d = e.target.value; if (!d || d < K.S.today){ e.target.value = ngayChon(); return st("tkAs", "Chọn từ hôm nay trở đi.", "err"); } K.day = d; K.mo = null; chon(); cal(); ngay(); };
  $("tkC").onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; K.day = b.dataset.d; K.mo = null; chon(); cal(); ngay(); $("tkD").scrollIntoView({ behavior:"smooth", block:"nearest" }); };
  $("tkD").onclick = bam; $("tkD").onchange = doiNguoi; $("tkR").onclick = laiBam; $("tkR").onchange = e => { const k = e.target.dataset.lk; if (k == null) return; e.target.checked ? K.bo.delete(k) : K.bo.add(k); laiNut(); };
  $("tkU").onchange = e => { const i = ["ngC", "ngP", "ngM"].map(x => Math.round(+$(x).value)); if (!e.target.id.startsWith("ng")) return; if (i.some(n => !(n >= 1)) || i[1] > 1000) return st("tkUs", "Mỗi ô phải từ 1 trở lên.", "err"); dat({ ng:{ c:i[0], p:i[1], m:i[2] } }, "tkUs", "Đã lưu. PDA nhận ngưỡng mới khi nhân viên vào lại Kiểm kê."); };
  paint();
}
/* Đổi cách chia, đổi ngưỡng: tính lại ngay trên máy, máy chủ không nhận thì trả về như cũ */
async function dat(o, noi = "tkS", xong = "Đã lưu."){ const cu = K.S.dot; K.S.dot = { ...cu, ...o }; tinh(); paint(); try { await gui("dat", o); st(noi, xong, "ok"); } catch(e){ K.S.dot = cu; tinh(); paint(); st(noi, "Không lưu được: " + e.message, "err"); } }
function paint(){
  if (!$("tkC")) return; const { dot } = K.S, T = K.T; $("tkTL").firstElementChild.textContent = dot ? "Đưa file tồn mới" : "Chọn file tồn"; $("tkTL").classList.toggle("primary", !dot); for (const i of ["tkL", "tkD", "tk2", "tkK", "tkE", "tkEk"]) $(i).hidden = !dot;
  $("tkF").textContent = dot ? `File tồn đưa lên lúc ${gio(dot.at)}` : ""; if (!dot) return st("tkS", "Xuất tồn theo vị trí trên hệ thống (Location_Stock_Export) rồi đưa file lên đây. Web lấy mã kệ, SKU, số tồn của hàng tốt, sau đó bạn chọn ngày và dãy cần kiểm.");
  $("tkE").disabled = $("tkEk").disabled = !T.dong.length; if ($("tkEc").innerHTML) veKhach();
  $("tkN").innerHTML = [[`${nf(T.xongKe)}/${nf(T.tong)}`, "kệ đã đếm"], [nf(T.dangGiao), "kệ đã giao, chưa đếm"], [nf(T.lech.length), "dòng lệch", T.lech.length], [T.cuoi ? dm(T.cuoi) : T.tong ? "Đã xong" : "–", T.cuoi ? "dự kiến xong" : "đợt này"]].map(x => `<div><b${x[2] ? ' style="color:var(--danger)"' : ""}>${x[0]}</b><span>${x[1]}</span></div>`).join("");
  $("tkG").textContent = `Web chỉ nhắc ngày sale đơn đôi, hôm sau sale, Chủ nhật và ngày hàng đến trên ${H.NHIEU} khối. Kiểm dãy nào, ngày nào là do bạn chọn.${K.X ? "" : " Chưa đọc được lịch Hàng đến nên chưa nhắc được ngày nhiều hàng, hãy tải lại trang."}`;
  chon(); cal(); ngay(); lai(); nguong(); dayKe();
}

/* ---------- Chọn ngày, bấm dãy ---------- */
const ngayChon = () => K.day > K.S.today ? K.day : K.S.today, nhomCua = d => /^\d{3}$/.test(d) ? d[0] + "00" : "Khác";
/* Hôm đó có gì đáng nhắc. Chỉ nhắc, vẫn xếp vào ngày đã chọn */
const viNe = d => { const r = ne(d), v = K.X?.days.get(d)?.v; return !r ? "" : r === "nhiều hàng" ? `hàng đến ${f1(v)} khối` : r === "sale đơn đôi" ? "ngày sale đơn đôi" : r === "sau sale" ? "hôm sau sale" : r; };
function chon(){
  const A = $("tkA"); if (!A || !K.T) return; const L = K.T.day.filter(k => k.xong < k.ke.size).sort((a, b) => (a.day === "Khác") - (b.day === "Khác") || Q.cmp(a.day, b.day)), D = ngayChon(), M = new Map(L.map(k => [k.day, k])); K.pick = K.pick.filter(k => M.get(k)?.con); if (!L.length){ A.innerHTML = ""; return; }
  const N = new Map(); for (const k of L){ const g = nhomCua(k.day); (N.get(g) || N.set(g, []).get(g)).push(k); } if (!K.nhom) K.nhom = new Set(L.length > 30 ? [[...N.keys()][0]] : N.keys());
  const nut = k => { const i = K.pick.indexOf(k.day), g = k.con ? k.hen : null; return `<button type="button" class="tkc${i >= 0 ? " on" : k.con && !g ? "" : " da"}" data-k="${esc(k.day)}" aria-pressed="${i >= 0}" ${k.con ? "" : "disabled"}>${i >= 0 ? `<i>${i + 1}</i>` : ""}<b>${esc(k.day === "Khác" ? "Kệ khác" : k.day)}</b><span>${!k.con ? `đã giao ${dm(k.ngay)}` : g ? `đã xếp ${dm(k.ngay)}` : `${k.con < k.ke.size ? "còn " : ""}${nf(k.con)} kệ`}</span></button>`; };
  const v = viNe(D), P = K.pick.map(k => M.get(k)), doi = P.filter(k => k.hen && k.ngay !== D);
  A.innerHTML = `<div class="tko"><label>Ngày kiểm<input type="date" id="tkNg" min="${K.S.today}" value="${D}"></label><span class="muted" style="padding-bottom:9px">${v ? `<b class="tkr">${dm(D)}: ${esc(v)}.</b> ` : ""}Bấm các dãy muốn kiểm hôm đó, theo thứ tự muốn làm.</span></div>
    ${[...N].map(([g, x]) => { const c = x.filter(k => K.pick.includes(k.day)).length; return `<details class="tkm" data-g="${esc(g)}" ${K.nhom.has(g) ? "open" : ""}><summary>${g === "Khác" ? "Khu khác" : "Dãy " + g} <span class="muted">${nf(x.length)} dãy${c ? `, chọn ${c}` : ""}</span></summary><div class="tkcs">${x.map(nut).join("")}</div></details>`; }).join("")}
    ${P.length ? `<div class="row tkx2"><b>${dm(D)}: ${esc(P.map(k => k.day === "Khác" ? "kệ khác" : k.day).join(", "))}. Tổng ${nf(P.reduce((s, k) => s + k.con, 0))} kệ</b><span class="spacer"></span><button class="btn" data-bo="1">Bỏ chọn</button><button class="btn primary" data-xep="1">Xếp vào ${dm(D)}</button></div>${doi.length ? `<div class="muted" style="font-size:13px">${esc(doi.map(k => `${tenDay(k.day)} chuyển từ ${dm(k.ngay)}`).join(", "))}.</div>` : ""}` : ""}<div class="status" id="tkAs" role="status"></div>`;
  A.querySelectorAll("details").forEach(x => x.ontoggle = () => x.open ? K.nhom.add(x.dataset.g) : K.nhom.delete(x.dataset.g));
}
/* Xếp các dãy vào một ngày, ngày null là bỏ khỏi lịch. Dãy khác giữ nguyên ngày */
async function xepNgay(L, d, noi, cau){ const S = new Set(L); await dat({ thu:[...[...Q.tach(K.S.dot.thu)].filter(([k]) => !S.has(k)), ...(d ? L.map(k => [k, d]) : [])].map(x => x.join("@")) }, noi, cau); }
function chonBam(e){
  const b = e.target.closest("button"); if (!b) return; const o = b.dataset;
  if (o.k != null){ const i = K.pick.indexOf(o.k); i < 0 ? K.pick.push(o.k) : K.pick.splice(i, 1); chon(); [...$("tkA").querySelectorAll("[data-k]")].find(x => x.dataset.k === o.k)?.focus({ preventScroll:true }); return; }
  if (o.bo){ K.pick = []; return chon(); }
  if (o.xep) return run(b, "tkAs", async () => { const L = K.pick, d = ngayChon(); K.pick = []; K.day = d; K.mo = null; await xepNgay(L, d, "tkAs", `Đã xếp ${nf(L.length)} dãy vào ${dm(d)}. Chọn người kiểm ở dưới rồi bấm Giao việc.`); });
}
const doiNgay = (id, d) => `<label class="tkdn">Đổi ngày<input type="date" data-dn="${id}" min="${K.S.today}" value="${d}"></label>`;
/* Đổi ngày: dãy chưa giao thì đổi trong lịch, khu đã giao thì giữ người, giữ số đã đếm */
async function doiSang(id, d, el){
  const g = K.T.khu.find(x => x.id === id), cu = g ? g.day : K.day; if (!d || d === cu) return; if (d < K.S.today){ el.value = cu; return st("tkDs", "Chọn từ hôm nay trở đi.", "err"); }
  const L = theoDay(g ? g.ke : K.chia.khu[+id.slice(1)].ke).map(x => x[0]), cau = `Đã chuyển ${g?.lai ? "phần kiểm lại" : L.map(k => tenDay(k).toLowerCase()).join(", ")} sang ${dm(d)}.`; el.disabled = true;
  try { if (g){ await gui("giao", { khu:[{ ...goc(g), day:d }] }); K.mo = null; K.day = d; await again(); st("tkDs", cau, "ok"); } else { K.mo = null; K.day = d; await xepNgay(L, d, "tkDs", cau); } } catch(x){ el.value = cu; el.disabled = false; st("tkDs", "Không đổi được: " + x.message, "err"); }
}

/* ---------- Lịch ---------- */
const theoDay = ke => { const M = new Map(); for (const l of ke) M.set(Q.day(l), (M.get(Q.day(l)) || 0) + 1); return [...M]; }, tenDay = d => d === "Khác" ? "Kệ khác" : "Dãy " + d;
function cal(){
  const T = K.T, t = K.S.today, ds = [...T.ngay.keys()].sort(), a0 = [t, ds[0] || t].sort()[0], z0 = [H.cong(t, 13), ds[ds.length - 1] || t].sort()[1], a = H.cong(a0, -((dow(a0) + 6) % 7)); let h = ["T2","T3","T4","T5","T6","T7","CN"].map((x, i) => `<span><b>${THU[(i + 1) % 7]}</b><i>${x}</i></span>`).join("");
  for (let d = a, i = 0; d <= z0 || i % 7; d = H.cong(d, 1), i++){
    const n = T.ngay.get(d), r = ne(d), hang = K.X?.days.get(d), lech = T.lech.filter(o => o.day === d).length, tu = [...new Set((n?.tu || []).map(x => dm(x[1])))], G = n ? n.khu.filter(g => !g.lai) : [], gk = G.reduce((s, g) => s + g.ke.length, 0), da = G.reduce((s, g) => s + g.da, 0), du = n ? n.du.length : 0, kl = n ? n.khu.filter(g => g.lai) : [], tong = gk + du;
    const dong = n ? theoDay([...G.flatMap(g => g.ke), ...n.du]).map(([k, c]) => `<span class="k">${esc(tenDay(k))} · ${nf(c)} kệ</span>`) : [];
    h += `<button type="button" class="hdd${n ? " kt" : r === "nhiều hàng" ? " nh" : r === "sale đơn đôi" ? " sale" : r ? " cn" : ""}${d === t ? " td" : ""}" data-d="${d}" aria-pressed="${d === K.day}" aria-label="${THU[dow(d)]} ${dm(d)}${tong ? `, kiểm ${tong} kệ` : ""}${r ? `, lưu ý: ${r}` : ""}"><span class="n">${dm(d)}${d === t ? "<small>hôm nay</small>" : ""}</span>${tong ? `<span class="x1">${nf(tong)}</span>` : ""}${dong.slice(0, 5).join("")}${dong.length > 5 ? `<span class="l">và ${dong.length - 5} dãy nữa</span>` : ""}${gk ? `<span class="l">${da === gk ? "đã đếm xong" : `đã đếm ${nf(da)}/${nf(gk)} kệ`}</span>` : ""}${du ? `<span class="l">chưa giao${gk ? ` ${nf(du)} kệ` : ""}</span>` : ""}${kl.length ? `<span class="l">kiểm lại ${nf(kl.reduce((s, g) => s + g.lines.length, 0))} dòng</span>` : ""}${tu.length ? `<span class="l">trễ từ ${tu.join(", ")}</span>` : ""}${lech ? `<span class="hdt qh">Lệch ${nf(lech)} dòng</span>` : ""}${r ? `<span class="hdt ne">${r[0].toUpperCase() + r.slice(1)}</span>` : ""}${hang && (hang.v || !hang.thieuV) ? `<span class="l">hàng đến ${f1(hang.v)} khối</span>` : ""}</button>`; }
  $("tkC").innerHTML = h;
}

/* ---------- Chia khu của một ngày ---------- */
const nang = l => K.T.T.KE.get(l)?.length || 1, sys = l => (K.T.T.KE.get(l) || []).reduce((s, x) => s + x.q, 0);
/* Tên khu: trọn dãy thì chỉ ghi tên dãy */
const tenK = ke => { const d = Q.day(ke[0] || ""), k = K.T.day.find(x => x.day === d); return ke.length && k && k.ke.size === ke.length && ke.every(l => Q.day(l) === d) ? tenDay(d) : Q.tenKhu(ke); };
/* Mỗi dãy một khu, chưa giao thì mỗi khu một người: ai đang ít dòng nhất thì nhận dãy kế. Giữ lại khi vẽ lại trang, bỏ khi danh sách kệ của ngày đổi */
function chiaNay(){ const du = K.T.ngay.get(K.day)?.du || [], sig = K.day + "|" + du.join("|"); if (K.chia?.sig !== sig){ const P = dung().filter(u => K.chon.has(u.id)), viec = new Map(); K.chia = { sig, khu:theoDay(du).map(([k]) => { const ke = du.filter(l => Q.day(l) === k), w = ke.reduce((s, l) => s + nang(l), 0), p = P.reduce((a, b) => !a || (viec.get(b.id) || 0) < (viec.get(a.id) || 0) ? b : a, null); if (p) viec.set(p.id, (viec.get(p.id) || 0) + w); return { ke, who:p?.id || "" }; }) }; } return K.chia.khu; }
const chonNguoi = (attr, id, them = "") => `<select ${attr} aria-label="Người kiểm">${id && !dung().some(u => u.id === id) ? `<option value="${esc(id)}" selected>${esc(ten(id))}</option>` : `<option value="" ${id ? "disabled" : "selected"}>${them || "Chọn người"}</option>`}${dung().map(u => `<option value="${esc(u.id)}" ${u.id === id ? "selected" : ""}>${esc(u.name)}${u.the ? "" : " (chưa có thẻ)"}</option>`).join("")}</select>`;
const tinhHinh = g => g.xong ? g.lech ? `<b class="tkr">xong, lệch ${nf(g.lech)} dòng</b>` : `<b class="tkx">xong, khớp hết</b>` : g.day < K.S.today ? `<b class="tkr">trễ, còn ${nf(g.con.length)} kệ</b>` : g.lech ? `<b class="tkr">lệch ${nf(g.lech)} dòng</b>` : g.da ? "đang đếm" : "chưa đếm";
function ngay(){
  const d = K.day, T = K.T, n = T.ngay.get(d), r = ne(d), D = $("tkD"), G = n ? n.khu : [], C = chiaNay(), ke = [...G.filter(g => !g.lai).flatMap(g => g.ke), ...(n?.du || [])], dong = G.filter(g => !g.lai).reduce((s, g) => s + g.lines.length, 0) + (n?.du || []).reduce((s, l) => s + nang(l), 0);
  const hang = (id, t, k, l, sel, q, bar, tt, mo, nut) => `<tr${K.mo === id ? ' class="mo"' : ""}><td><button class="tkh" data-mo="${id}" aria-expanded="${K.mo === id}">${esc(t)}</button></td><td class="r num">${nf(k)}</td><td class="r num m9">${nf(l)}</td><td>${sel}</td><td><div class="tkb"><b class="num">${q}</b><i class="m9"><i style="width:${bar}%"></i></i></div></td><td>${tt}</td><td class="m9 tkn">${nut}</td></tr>${K.mo === id ? `<tr class="ct"><td colspan="7">${mo()}</td></tr>` : ""}`;
  const o = (l, t, c) => `<span class="${c}">${esc(l)} <b>${t}</b></span>`;
  const rows = [...G.map((g, i) => { const da = new Set(g.ke.filter(l => !g.con.includes(l))), S = {}, f = {}; for (const y of g.lines) S[y[0]] = (S[y[0]] || 0) + y[2]; for (const l of da){ const q = g.lai ? K.S.dem.find(y => y.khu === g.id && y.loc === l) : T.xong.get(l); f[l] = [...q.lines.map(y => y[2]), ...q.them.map(y => y[1])].reduce((a, b) => a + b, 0); }
      const kia = G.filter(y => y !== g && !y.lai);
      return hang(g.id, g.lai ? g.ten : tenK(g.ke), g.ke.length, g.lines.length, chonNguoi(`data-ng="${g.id}"`, g.who), `${nf(g.n)}/${nf(g.sys)}`, Math.round(g.da / g.ke.length * 100), tinhHinh(g), () => `<div class="ke">${g.ke.map(l => o(l, `${nf(f[l] || 0)}/${nf(S[l] || 0)}`, da.has(l) ? f[l] === (S[l] || 0) ? "tkx" : "tkr" : "")).join("")}</div><div class="row" style="margin:0">${g.con.length && !g.lai ? `${g.con.length > 1 || g.da ? `<span>${g.da ? "Chuyển kệ chưa đếm cho" : "Tách nửa sau cho"}</span>${chonNguoi(`data-tn="${g.id}"`, "")}<button class="btn" data-tach="${g.id}">${g.da ? `Chuyển ${nf(g.con.length)} kệ` : "Tách khu"}</button>` : ""}${kia.map(y => `<button class="btn" data-gop="${g.id}" data-vao="${y.id}">Gộp vào ${esc(y.ten.replace(/^Dãy/, "dãy"))}</button>`).join("")}` : ""}${g.con.length ? doiNgay(g.id, g.day) : ""}${g.con.length ? `<button class="btn" data-thoi="${g.id}">Bỏ giao ${g.da ? `${nf(g.con.length)} kệ chưa đếm` : "khu này"}</button>` : ""}<span class="muted" style="font-size:13px">giao lúc ${gio(g.at)}</span></div>`, g.con.length ? `<button class="btn sm" data-mo="${g.id}">Đổi ngày</button>` : ""); }),
    ...C.map((c, i) => hang("c" + i, tenK(c.ke), c.ke.length, c.ke.reduce((s, l) => s + nang(l), 0), chonNguoi(`data-cn="${i}"`, c.who), `0/${nf(c.ke.reduce((s, l) => s + sys(l), 0))}`, 0, "chưa giao", () => `<div class="ke">${c.ke.map(l => o(l, "0/" + nf(sys(l)), "")).join("")}</div><div class="row" style="margin:0">${c.ke.length > 1 ? `<button class="btn" data-doi="${i}">Tách đôi</button>` : ""}${i && Q.day(C[i - 1].ke[0]) === Q.day(c.ke[0]) ? `<button class="btn" data-len="${i}">Gộp vào phần trên</button>` : ""}${doiNgay("c" + i, d)}<button class="btn" data-ra="${i}">Bỏ ${esc(tenDay(Q.day(c.ke[0])).toLowerCase())} khỏi lịch</button></div>`, `<button class="btn sm" data-mo="c${i}">Đổi ngày</button>${c.ke.length > 1 ? ` <button class="btn sm" data-doi="${i}">Tách đôi</button>` : ""}`))];
  D.innerHTML = `<div class="row"><button class="btn" data-nd="-1" aria-label="Ngày trước">‹</button><h2>Chia khu, ${THU[dow(d)]} ${dm(d)}</h2><button class="btn" data-nd="1" aria-label="Ngày sau">›</button>${ke.length ? `<span class="muted">${nf(ke.length)} kệ, ${nf(dong)} dòng, chỉ hàng tốt</span>` : ""}${r ? `<span class="hdt ne">${r[0].toUpperCase() + r.slice(1)}</span>` : ""}<span class="spacer"></span>${C.length ? `<button class="btn" data-deu="1">Chia dãy cho người đã chọn</button><button class="btn primary" data-giao="1">Giao việc</button>` : ""}</div>
    ${C.length ? `<div class="chips" style="margin:4px 0 10px"><span class="muted" style="font-size:13px;align-self:center">Người kiểm hôm đó:</span>${dung().map(u => `<button class="nxchip" data-ch="${esc(u.id)}" aria-pressed="${K.chon.has(u.id)}">${esc(u.name)}</button>`).join("")}${dung().some(u => !u.the) ? `<button class="btn sm" data-the="1">${dung().filter(u => !u.the).length} người chưa có thẻ, mở Thẻ nhân viên</button>` : ""}</div>` : ""}<div class="status" id="tkDs" role="status"></div>
    ${rows.length ? `<div class="tblwrap"><table class="tkt"><thead><tr><th>Dãy</th><th class="r">Kệ</th><th class="r m9">Dòng</th><th>Người kiểm</th><th>Đã quét/hệ thống</th><th>Tình hình</th><th class="m9"></th></tr></thead><tbody>${rows.join("")}</tbody></table></div><div class="muted" style="font-size:13px;margin-top:8px">Bấm vào tên dãy để xem từng kệ, tách nhỏ, đổi ngày hoặc bỏ khỏi lịch. Đổi người ngay ở cột Người kiểm. Kệ đã đếm rồi thì giữ nguyên số.</div>` : `<div class="muted">${d < K.S.today ? "Không có kệ nào được đếm." : T.conLai ? "Ngày này chưa có dãy nào. Bấm chọn dãy ở trên rồi xếp vào." : "Không còn dãy nào phải xếp."}</div>`}`;
}
/* Ghi lại khu đã giao: phần đã đếm giữ dòng cũ, phần chưa đếm lấy số theo file tồn đang dùng */
const goc = g => K.S.khu.find(y => y.id === g.id), khuMoi = (g, ke) => { const c = goc(g), cu = new Set(g ? c.ke.filter(l => K.T.xong.has(l)) : []), moi = Q.goiKhu(K.T.T, ke.filter(l => !cu.has(l))), giu = c.lines.filter(l => cu.has(l[0]) && ke.includes(l[0])); return { id:g.id, day:c.day, who:c.who, ke, lines:[...giu, ...moi.lines].sort((a, b) => Q.cmp(a[0], b[0]) || Q.cmp(a[1], b[1])), hong:moi.hong }; };
async function giao(L, noi, cau){ await gui("giao", { khu:L }); K.mo = null; await again(); st(noi, cau, "ok"); }
function bam(e){
  const b = e.target.closest("button"); if (!b) return; const o = b.dataset, C = K.chia.khu, tim = i => K.T.khu.find(g => g.id === i);
  if (o.the) return document.querySelector('.tab[data-tab="the"]').click();
  if (o.nd){ K.day = H.cong(K.day, +o.nd); K.mo = null; chon(); cal(); return ngay(); } if (o.mo){ K.mo = K.mo === o.mo ? null : o.mo; return ngay(); }
  if (o.ch){ K.chon.has(o.ch) ? K.chon.delete(o.ch) : K.chon.add(o.ch); luuChon(); b.setAttribute("aria-pressed", K.chon.has(o.ch)); return; }
  if (o.deu){ if (!K.chon.size) return st("tkDs", "Bấm chọn người kiểm trước.", "err"); K.chia = null; K.mo = null; ngay(); const n = K.chia.khu.length; return st("tkDs", n < K.chon.size ? `Ngày này có ${n} dãy, ${K.chon.size - n} người chưa có phần. Dãy dài thì bấm Tách đôi.` : "", ""); }
  if (o.doi){ const i = +o.doi, [x, y] = Q.chiaKhu(C[i].ke, 2, nang).length > 1 ? Q.chiaKhu(C[i].ke, 2, nang) : [C[i].ke.slice(0, Math.ceil(C[i].ke.length / 2)), C[i].ke.slice(Math.ceil(C[i].ke.length / 2))]; C.splice(i, 1, { ke:x, who:C[i].who }, { ke:y, who:"" }); K.mo = null; return ngay(); }
  if (o.ra){ const k = Q.day(C[+o.ra].ke[0]); return xepNgay([k], null, "tkDs", `Đã bỏ ${tenDay(k).toLowerCase()} khỏi lịch.`); }
  if (o.len){ const i = +o.len; C[i - 1].ke = [...C[i - 1].ke, ...C[i].ke]; C[i - 1].who ||= C[i].who; C.splice(i, 1); K.mo = null; return ngay(); }
  if (o.giao){ const thieu = C.filter(c => !c.who); if (thieu.length) return st("tkDs", `Chưa chọn người cho: ${thieu.map(c => tenK(c.ke)).join("; ")}.`, "err"); return run(b, "tkDs", () => giao(C.map(c => ({ id:uid(), day:K.day, who:c.who, ...Q.goiKhu(K.T.T, c.ke) })), "tkDs", `Đã giao ${nf(C.length)} khu. ${K.day > K.S.today ? `Đến ngày ${dm(K.day)} khu hiện trên PDA của từng người.` : "Nhân viên quét thẻ, bấm Kiểm kê là thấy khu của mình."}`)); }
  if (o.tach){ const g = tim(o.tach), who = $("tkD").querySelector(`[data-tn="${o.tach}"]`).value; if (!who) return st("tkDs", "Chọn người nhận trước.", "err"); const c = g.con, h = g.da ? c : c.slice(Math.ceil(c.length / 2)), S = new Set(h), ke = g.ke.filter(l => !S.has(l)); return run(b, "tkDs", () => giao([khuMoi(g, ke), { id:uid(), day:g.day < K.S.today ? K.S.today : g.day, who, ...Q.goiKhu(K.T.T, h) }], "tkDs", `Đã chuyển ${nf(h.length)} kệ cho ${ten(who)}.`)); }
  if (o.gop){ const g = tim(o.gop), v = tim(o.vao), S = new Set(g.con); return run(b, "tkDs", () => giao([khuMoi(g, g.ke.filter(l => !S.has(l))), khuMoi(v, [...v.ke, ...g.con].sort(Q.cmp))], "tkDs", `Đã gộp ${nf(g.con.length)} kệ cho ${ten(v.who)}.`)); }
  if (o.thoi){ const g = tim(o.thoi), S = new Set(g.con), ke = g.ke.filter(l => !S.has(l)); return run(b, "tkDs", () => giao([g.lai ? { ...goc(g), ke, lines:g.lines.filter(l => !S.has(l[0])) } : khuMoi(g, ke)], "tkDs", g.lai ? "Đã bỏ giao, các dòng này quay lại mục Kiểm lại." : "Đã bỏ giao, các kệ này quay lại phần chưa giao.")); }
}
async function doiNguoi(e){
  const o = e.target.dataset, v = e.target.value; if (o.dn) return doiSang(o.dn, v, e.target); if (o.cn != null){ K.chia.khu[+o.cn].who = v; return; } if (!o.ng) return; const g = K.S.khu.find(x => x.id === o.ng), t = K.T.khu.find(x => x.id === o.ng);
  if (g.lai && K.T.dong.some(x => x.lan.some(l => l.who === v) && t.lines.some(l => l[0] === x.loc && l[1] === x.sku))){ e.target.value = g.who; return st("tkDs", `${ten(v)} đã đếm dòng này lần trước, chọn người khác.`, "err"); }
  e.target.disabled = true; try { await gui("doi", { id:o.ng, who:v }); g.who = v; tinh(); paint(); st("tkDs", `Đã chuyển ${t.ten.replace(/^Dãy/, "dãy")} cho ${ten(v)}.${t.da ? ` ${nf(t.da)} kệ đã đếm giữ nguyên số.` : ""}`, "ok"); } catch(x){ e.target.value = g.who; e.target.disabled = false; st("tkDs", "Không đổi được: " + x.message, "err"); }
}

/* ---------- Kiểm lại ---------- */
const dsLai = () => { const M = new Map(K.T.lai.map(x => [x.k, x])); for (const k of K.them){ const x = K.T.dong.find(y => y.k === k); if (x && !M.has(k)) M.set(k, x); } return [...M.values()]; }, chonLai = () => dsLai().filter(x => !x.dang && !K.bo.has(x.k)), so2 = x => `<b class="num ${x.lech ? "tkr" : "tkx"}">${nf(x.n)}/${nf(x.sys)}</b>`;
function lai(){
  const L = dsLai(), cu = $("tkRn")?.value || "", R = $("tkR"), chot = K.T.dong.filter(x => x.chot && x.lech).length, tick = L.filter(x => !x.dang).length;
  R.innerHTML = `<div class="row"><h2>Kiểm lại</h2><span class="muted">${L.length ? `${nf(L.length)} dòng web tự đưa vào` : "chưa có dòng nào"}</span><span class="spacer"></span>${tick ? `<button class="btn primary" data-gl="1">Giao người khác đếm</button>` : ""}</div>${tick ? `<div class="row" style="margin:2px 0 0"><span class="muted">Người đếm lại</span>${chonNguoi('id="tkRn"', cu)}</div>` : ""}<div class="status" id="tkRs" role="status"></div>
    ${L.length ? `<div class="tblwrap" style="max-height:520px;overflow:auto"><table class="tkt"><thead><tr><th style="width:30px"></th><th>Kệ, SKU</th><th class="r">Đã quét/hệ thống</th><th>Vì sao</th></tr></thead><tbody>${L.map(x => `<tr><td>${x.dang ? "" : `<input type="checkbox" data-lk="${esc(x.k)}" ${K.bo.has(x.k) ? "" : "checked"} aria-label="Giao kiểm lại ${esc(x.loc)} ${esc(x.sku)}">`}</td><td style="overflow-wrap:anywhere"><b>${esc(x.loc)}</b><div>${esc(x.sku)}</div><div class="muted" style="font-size:13px">${esc([...new Set(x.lan.map(l => ten(l.who)))].join(", "))} đếm</div></td><td class="r">${so2(x)}</td><td>${esc(x.vi || "Bạn thêm vào")}${x.dang ? `<div class="muted" style="font-size:13px">${esc(ten(x.dang))} đang đếm lại</div>` : ""}</td></tr>`).join("")}</tbody></table></div>` : `<div class="muted">Dòng lệch quá ngưỡng, hệ thống có mà kệ không có, có hàng mà hệ thống không ghi, SKU thiếu kệ này thừa kệ kia sẽ tự vào đây.</div>`}
    <div class="row" style="margin:12px 0 0"><input type="text" id="tkRt" placeholder="Thêm kệ hoặc SKU cần đếm lại" style="flex:1;min-width:180px" autocomplete="off"><button class="btn" data-tl="1">Thêm</button></div>${chot ? `<div class="muted" style="font-size:13px;margin-top:8px">${nf(chot)} dòng lệch đã đếm hai lần ra cùng số, coi như chốt.</div>` : ""}`;
  $("tkRt").onkeydown = e => { if (e.key === "Enter") themLai(); }; laiNut();
}
const laiNut = () => { const b = $("tkR").querySelector("[data-gl]"); if (b) b.disabled = !chonLai().length; };
function themLai(){
  const v = Q.up($("tkRt").value); if (!v) return; const s = K.T.T.bar.get(v) || v, a = K.T.dong.filter(x => x.loc === v || x.sku === s); if (!a.length) return st("tkRs", K.T.T.KE.has(v) || K.T.T.sku.has(s) ? `${v} chưa đếm lần đầu, đang nằm trong lịch.` : `Không thấy kệ hoặc SKU ${v} trong file tồn.`, "err");
  for (const x of a){ K.them.add(x.k); K.bo.delete(x.k); } lai(); st("tkRs", `Đã thêm ${nf(a.length)} dòng.`, "ok");
}
function laiBam(e){
  const b = e.target.closest("button"); if (!b) return; if (b.dataset.tl) return themLai(); if (!b.dataset.gl) return; const who = $("tkRn").value; if (!who) return st("tkRs", "Chọn người đếm lại trước.", "err");
  const L = chonLai(), cu = L.filter(x => x.lan.some(l => l.who === who)), di = L.filter(x => !cu.includes(x)).sort((x, y) => Q.cmp(x.loc, y.loc)); if (!di.length) return st("tkRs", `${ten(who)} đã đếm các dòng này, chọn người khác.`, "err");
  run(b, "tkRs", async () => { const mv = x => (K.T.T.KE.get(x.loc) || []).find(y => y.sku === x.sku)?.bar || [...K.T.T.bar].find(([, s]) => s === x.sku)?.[0] || ""; await gui("giao", { khu:[{ id:uid(), day:K.S.today, who, lai:true, ke:[...new Set(di.map(x => x.loc))], hong:Object.fromEntries([...new Set(di.map(x => x.loc))].filter(l => K.T.T.hong.has(l)).map(l => [l, K.T.T.hong.get(l)])), lines:di.map(x => [x.loc, x.sku, x.sys, mv(x), x.ten, x.kh, (x.vi || "Quản lý yêu cầu").replace(/ khác nhau:.*/, " khác nhau")]) }] });
    for (const x of di) K.them.delete(x.k); await again(); st("tkRs", `Đã giao ${ten(who)} đếm lại ${nf(di.length)} dòng.${cu.length ? ` Còn ${nf(cu.length)} dòng ${ten(who)} đã đếm lần trước, chọn người khác.` : ""}`, "ok"); });
}

/* ---------- Ngưỡng bắt đếm lại ---------- */
function nguong(){
  const g = K.S.dot.ng || Q.NG, o = (id, v, m) => `<input type="number" id="${id}" min="1" max="${m}" inputmode="numeric" value="${v}" style="width:78px;text-align:center;font-weight:700;line-height:1.3">`;
  $("tkU").innerHTML = `<h2>Ngưỡng bắt đếm lại</h2><div class="status" id="tkUs" role="status"></div><div style="line-height:3;margin-top:-6px">Lệch từ ${o("ngC", g.c, 100000)} cái trở lên<br>hoặc lệch từ ${o("ngP", g.p, 1000)} % và ít nhất ${o("ngM", g.m, 100000)} cái</div><div class="tblwrap"><table class="tkt"><thead><tr><th>Đã quét/hệ thống</th><th>Web làm gì</th></tr></thead><tbody>${[[97, 100], [88, 100], [11, 15], [3, 4]].map(([n, s]) => `<tr><td class="num">${n}/${s}</td><td>${Q.muc(n, s, g) === "nhieu" ? `<b class="tkr">Bắt đếm lại</b>` : `Báo thiếu ${s - n}, cho lưu`}</td></tr>`).join("")}</tbody></table></div>`;
}

/* ---------- Dãy kệ: thứ tự làm, tiến độ ---------- */
function dayKe(){
  const L = K.T.day.filter(k => k.lam); $("tkK").hidden = !L.length; $("tkK").innerHTML = `<div class="row"><h2>Tiến độ từng dãy</h2><span class="muted">${nf(L.length)} dãy đã xếp${K.T.conLai ? `, ${nf(K.T.conLai)} dãy chưa xếp` : ""}</span></div><div class="tblwrap"><table class="tkt"><thead><tr><th>Dãy</th><th class="r">Kệ</th><th class="r m9">Dòng</th><th>Đã đếm</th><th class="r">Lệch</th><th>Ngày kiểm</th></tr></thead><tbody>${L.map(k => { const xong = k.xong >= k.ke.size, cho = K.T.khu.filter(g => !g.lai).reduce((s, g) => s + g.con.filter(l => Q.day(l) === k.day).length, 0);
    return `<tr><td><b>${esc(tenDay(k.day))}</b></td><td class="r num">${nf(k.ke.size)}</td><td class="r num m9">${nf(k.dong)}</td><td>${xong ? `<b class="tkx">đủ ${nf(k.xong)}</b>` : `${nf(k.xong)}${cho ? `, đã giao ${nf(cho)}` : ""}`}</td><td class="r num">${k.lech ? `<b class="tkr">${nf(k.lech)}</b>` : k.xong ? "0" : ""}</td><td>${k.ngay ? dm(k.ngay) : ""}</td></tr>`; }).join("")}</tbody></table></div>`;
}

/* ---------- File tiếng Trung gửi khách ----------
   Mỗi khách một file, chỉ có hàng của khách đó, cộng theo SKU. Không đưa tên nhân viên, mã kệ, số đếm lần 1 và đếm lại.
   Dòng không chắc của một khách (kệ để chung cùng SKU của nhiều khách, hàng thừa không có trong file tồn hoặc trùng mã với khách khác) thì không đưa vào file nào, chỉ báo cho quản lý. */
function theoKhach(){
  const M = new Map(), chu = new Map(), lai = new Set(K.T.lai.map(x => x.k)), la = [];
  for (const [kh, loc, sku, , tt] of K.S.ton){ if (kh) (chu.get(sku) || chu.set(sku, new Set()).get(sku)).add(kh); if (kh && Q.tot(tt)) (M.get(kh) || M.set(kh, { ke:new Set(), sku:new Map(), lai:0 }).get(kh)).ke.add(loc); }
  for (const o of K.T.dong){ const x = M.get(o.kh), co = K.T.T.KE.get(o.loc)?.some(y => y.sku === o.sku); if (!x || (!co && chu.get(o.sku)?.size > 1)){ la.push(o); continue; }
    const y = x.sku.get(o.sku) || x.sku.set(o.sku, { sku:o.sku, ten:o.ten, sys:0, n:0, day:o.day }).get(o.sku); y.sys += o.sys; y.n += o.n; if (o.day > y.day) y.day = o.day; if (lai.has(o.k) || o.dang) x.lai++; }
  return { la, khach:[...M].filter(([, x]) => x.sku.size).map(([kh, x]) => ({ kh, sku:[...x.sku.values()].sort((a, b) => Q.cmp(a.sku, b.sku)), ke:x.ke.size, da:[...x.ke].filter(l => K.T.xong.has(l)).length, lai:x.lai })).sort((a, b) => Q.cmp(a.kh, b.kh)) };
}
function veKhach(){
  const { khach, la } = theoKhach(); $("tkEc").innerHTML = `<div style="margin:8px 0"><b>Chọn khách để tải file</b><div class="chips" style="margin:8px 0;max-height:230px;overflow-y:auto">${khach.map(x => `<button type="button" class="nxchip" data-kh="${esc(x.kh)}" style="text-align:left">${esc(x.kh)}<br><span style="font-weight:400;font-size:13px">${nf(x.sku.length)} SKU, đã đếm ${nf(x.da)}/${nf(x.ke)} kệ${x.lai ? `, <b style="color:var(--danger)">${nf(x.lai)} dòng cần kiểm lại</b>` : ""}</span></button>`).join("") || "Chưa có dòng nào rõ là của khách nào."}</div>${la.length ? `<p class="tkr">${nf(la.length)} dòng không rõ của khách nào nên không đưa vào file: ${esc(la.slice(0, 5).map(o => `${o.sku} ở ${o.loc}`).join(", "))}${la.length > 5 ? "…" : ""}. Xem ở “Xem kết quả Excel”.</p>` : ""}</div>`;
}
function chonKhach(){ if ($("tkEc").innerHTML){ $("tkEc").innerHTML = ""; return; } veKhach(); const { khach } = theoKhach(); if (khach.length === 1) khachExcel(khach[0].kh); }
function khachExcel(kh){
  const x = theoKhach().khach.find(y => y.kh === kh); if (!x) return; const n0 = v => v.toLocaleString("en-US"), d = x.sku.map(y => y.day).sort(), a = d[0], b = d[d.length - 1], cong = k => x.sku.reduce((t, y) => t + y[k], 0), sys = cong("sys"), n = cong("n"), dau = v => (v > 0 ? "+" : "") + n0(v);
  const A = [["库存盘点结果"], [`客户 ${kh} · 盘点日期 ${a === b ? a : a + " 至 " + b}`], [`已盘货位 ${x.da} / ${x.ke} · SKU ${x.sku.length} 个 · 系统 ${n0(sys)} 件 · 实盘 ${n0(n)} 件 · 差异 ${dau(n - sys)} 件 · 仅盘点良品`], ["序号", "SKU", "商品名称", "系统数量", "实盘数量", "差异", "结果", "盘点日期"],
    ...x.sku.map((y, i) => [i + 1, y.sku, y.ten, y.sys, y.n, y.n - y.sys, y.n === y.sys ? "一致" : y.n < y.sys ? "短少" : "多出", y.day]), ["合计", "", "", sys, n, n - sys, "", ""]];
  const f = kh.normalize("NFD").replace(/[^A-Za-z0-9-]+/g, "_").replace(/^_+|_+$/g, "") || "khach";
  window.XEM(`KK_${f}_${b}.xlsx`, [{ name:"盘点结果", rows:A, print:true, foot:"第 &amp;P / &amp;N 页", cols:[7, 24, 40, 11, 11, 9, 9, 13], layout:{ title:[0], sub:[1, 2], head:[3], total:[A.length - 1], filter:true, rowH:21, wrap:[1, 2] } }], $("tkS"));
}

/* ---------- Kết quả ra Excel ---------- */
function excel(){
  const { dong, lech, day:L, xong } = K.T, H2 = r => ({ title:[0], head:[1], ...r }), tf = "Ket_qua_kiem_ke_" + K.S.today, kq = o => !o.lech ? "Khớp" : o.lech < 0 ? "Thiếu" : "Thừa", HD2 = ["Vị trí", "SKU", "Tên hàng", "Khách", "Số hệ thống", "Đếm lần 1", "Đếm lại", "Chênh lệch", "Kết quả", "Người đếm", "Người đếm lại", "Ngày đếm"], cols = [13, 30, 34, 20, 12, 11, 10, 12, 10, 22, 22, 13];
  const d = o => { const z = o.lan[o.lan.length - 1], hai = o.lan.length > 1; return [o.loc, o.sku, o.ten, o.kh, o.sys, o.lan[0].n, hai ? z.n : "", o.lech, kq(o), ten(o.lan[0].who), hai ? ten(z.who) : "", full(o.day)]; };
  const A = [[`KẾT QUẢ KIỂM KÊ TỒN KHO, HÀNG TỐT, tính đến ${full(K.S.today)}`], ["Dãy", "Số kệ", "Kệ đã đếm", "Kệ chưa đếm", "Dòng đã đếm", "Dòng khớp", "Dòng thiếu", "Dòng thừa", "Tổng thiếu", "Tổng thừa"]], sum = Array(9).fill(0);
  for (const k of L){ if (!k.lam) continue; const x = dong.filter(o => Q.day(o.loc) === k.day), t = x.filter(o => o.lech < 0), u = x.filter(o => o.lech > 0), r = [k.ke.size, k.xong, k.ke.size - k.xong, x.length, x.length - t.length - u.length, t.length, u.length, t.reduce((s, o) => s - o.lech, 0), u.reduce((s, o) => s + o.lech, 0)]; r.forEach((v, i) => sum[i] += v); A.push([tenDay(k.day), ...r]); } A.push(["Cộng", ...sum]);
  const B = [["DÒNG LỆCH"], HD2, ...lech.map(d)], C = [["TẤT CẢ DÒNG ĐÃ ĐẾM"], HD2, ...dong.map(d)], E = [["KỆ CHƯA ĐẾM"], ["Vị trí", "Số dòng", "Tình hình"]], G = new Map(K.T.khu.filter(g => !g.lai).flatMap(g => g.con.map(l => [l, g]))); for (const k of L) if (k.lam) for (const l of [...k.ke].sort(Q.cmp)) if (!xong.has(l)) E.push([l, nang(l), G.has(l) ? `đã giao ${ten(G.get(l).who)}, ngày ${dm(G.get(l).day)}` : "chưa giao"]);
  window.XEM(tf + ".xlsx", [{ name:"Tổng hợp", rows:A, cols:[14, 10, 12, 13, 13, 12, 12, 11, 12, 11], layout:H2({ total:[A.length - 1] }) }, { name:"Dòng lệch", rows:B, cols, layout:H2({ wrap:[1, 2] }) }, { name:"Tất cả dòng", rows:C, cols, layout:H2({ wrap:[1, 2] }) }, { name:"Kệ chưa đếm", rows:E, cols:[16, 10, 40], layout:H2() }], $("tkS"), lech.length ? 1 : 0);
}

/* ---------- Đưa file lên: đọc, cho xem trước, bấm Lưu mới lưu ---------- */
const chonCot = (F, fields) => `<details id="tkMap" ${F.du ? "" : "open"}><summary class="muted" style="cursor:pointer">Cột đang lấy trong file</summary><div class="tko" style="margin-top:10px">${fields.map(f => `<label>${esc(Q.TENCOT[f] || f)}<select data-f="${f}"><option value="">Không có</option>${F.head.map((h, i) => `<option value="${i}" ${F.m[f] === i ? "selected" : ""}>${esc(String(h).trim() || "Cột " + (i + 1))}</option>`).join("")}</select></label>`).join("")}</div></details>`;
async function docFile(f, defs, du, diem){ st("tkS", "Đang đọc file…"); $("tkP").innerHTML = ""; const sheets = (await N.readBook(f)).filter(s => !s.hidden && s.rows.length); let h = N.findHeader(sheets, defs, diem); if (!h){ const sh = sheets.sort((a, b) => b.rows.length - a.rows.length)[0]; if (!sh) throw new Error("file không có dòng nào"); const r = Math.max(0, sh.rows.findIndex(x => x.filter(c => String(c ?? "").trim()).length > 2)); h = { sh, r, m:N.mapCols(sh.rows[r], defs) }; } st("tkS", ""); return { name:f.name, head:Array.from(h.sh.rows[h.r], c => c ?? ""), rows:h.sh.rows.slice(h.r + 1), first:h.r + 2 + (h.sh.r0 || 0), m:h.m, du:du(h.m) }; }
const mo = (h, F, ve) => { $("tkP").innerHTML = `<div class="tkg" style="margin:0 0 14px">${h}</div>`; $("tkP").querySelectorAll("[data-f]").forEach(s => s.onchange = () => { if (s.value === "") delete F.m[s.dataset.f]; else F.m[s.dataset.f] = +s.value; ve(); }); const x = $("tkX"); if (x) x.onclick = () => { $("tkP").innerHTML = ""; st("tkS", ""); }; };
async function moTon(f){
  let F; try { F = await docFile(f, Q.TON, Q.duTon, m => m.sku != null && m.loc != null && m.q != null ? 5 + (m.tt != null) : 0); } catch(e){ return st("tkS", "Không đọc được file: " + e.message, "err"); } const bo = new Set(), dot = K.S.dot; let moi = false;
  const ve = () => { F.du = Q.duTon(F.m); if (!F.du) return mo(`<b style="overflow-wrap:anywhere">${esc(F.name)}</b><p style="margin:6px 0">Chưa thấy đủ cột mã kệ, SKU và số lượng. Chọn cột giúp web:</p>${chonCot(F, ["loc", "sku", "q", "bar", "tt", "ten", "kh"])}<div class="row" style="margin:12px 0 0"><button class="btn" id="tkX">Đóng</button></div>`, F, ve);
    const D = Q.docTon(F.rows, F.m, N.num, F.first), rows = D.rows.filter(r => !bo.has(r.loai)), tot = rows.filter(r => Q.tot(r[4])), KE = new Set(tot.map(r => r[1])), hong = D.bo.reduce((s, x) => s + x[1], 0), mat = dot && !moi ? [...K.T.T.KE.keys()].filter(l => !KE.has(l) && !K.T.xong.has(l)) : [];
    mo(`<b style="overflow-wrap:anywhere">${esc(F.name)}</b><p style="margin:6px 0">${nf(KE.size)} kệ, ${nf(tot.length)} dòng hàng tốt, ${nf(tot.reduce((s, r) => s + r[5], 0))} cái.${hong ? ` Bỏ ra ${nf(hong)} dòng không kiểm: ${esc(D.bo.map(x => x[0]).join(", "))}.` : ""}${D.khong ? ` Bỏ ${nf(D.khong)} dòng tồn bằng 0.` : ""}${D.bad.length ? ` Bỏ ${nf(D.bad.length)} dòng thiếu kệ, SKU hoặc số lượng: dòng ${D.bad.slice(0, 8).join(", ")}${D.bad.length > 8 ? "…" : ""}.` : ""}</p>${F.m.tt == null ? `<p class="tkr" style="margin:6px 0">File không có cột tình trạng, web coi tất cả là hàng tốt.</p>` : ""}${mat.length ? `<p class="tkr" style="margin:6px 0">File này không còn hàng tốt ở ${nf(mat.length)} kệ chưa đếm (${esc(mat.slice(0, 5).join(", "))}${mat.length > 5 ? "…" : ""}). Lưu thì các kệ đó ra khỏi lịch.</p>` : ""}
      ${D.loai.length > 1 ? `<div style="margin:8px 0"><span class="muted" style="font-size:13px">Loại vị trí, bấm để bỏ loại không cần kiểm:</span> ${D.loai.map(([l, n]) => `<button class="nxchip" data-l="${esc(l)}" aria-pressed="${!bo.has(l)}">${esc(l)}: ${nf(n)}</button>`).join(" ")}</div>` : ""}
      ${dot ? `<div class="chips" style="margin:8px 0"><button class="nxchip" data-moi="0" aria-pressed="${!moi}">Tiếp tục đợt này, kệ đã đếm giữ nguyên</button><button class="nxchip" data-moi="1" aria-pressed="${moi}">Bắt đầu đợt mới, đếm lại từ đầu</button></div>` : ""}${moi && K.T.dong.length ? `<p class="tkr" style="margin:6px 0">Đợt mới thì trang này không còn hiện kết quả đợt cũ, khu đã giao cũng bỏ. Cần thì bấm “Xem kết quả Excel” tải về trước.</p>` : ""}${chonCot(F, ["loc", "sku", "q", "bar", "tt", "ten", "kh"])}
      <div class="row" style="margin:12px 0 0"><button class="btn primary" id="tkOk" ${tot.length ? "" : "disabled"}>Lưu và chọn dãy</button><button class="btn" id="tkX">Đóng</button></div>`, F, ve);
    $("tkP").querySelectorAll("[data-l]").forEach(b => b.onclick = () => { bo.has(b.dataset.l) ? bo.delete(b.dataset.l) : bo.add(b.dataset.l); ve(); }); $("tkP").querySelectorAll("[data-moi]").forEach(b => b.onclick = () => { moi = b.dataset.moi === "1"; ve(); });
    $("tkOk").onclick = () => run($("tkOk"), "tkS", async () => { const lan = uid(), n = Math.ceil(rows.length / 1500); for (let i = 0; i < n; i++){ st("tkS", `Đang lưu… ${i + 1}/${n}`); await call("ton", { lan, i, rows:rows.slice(i * 1500, (i + 1) * 1500).map(r => r.slice(0, 7)) }); }
      const tao = !dot || moi; await call("chot", { lan, n, file:F.name.slice(0, 200), moi, ...(tao ? { id:uid(), start:K.S.today, per:40 } : {}) }); K.day = null; K.pick = []; K.nhom = null; K.them.clear(); K.bo.clear(); await load();
      const doi = tao ? [] : K.T.khu.filter(g => !g.lai && g.con.length).map(g => khuMoi(g, g.ke.filter(l => K.T.xong.has(l) || K.T.T.KE.has(l)))); if (doi.length){ await gui("giao", { khu:doi }); await load(); }   // khu đang giao: kệ chưa đếm lấy số của file mới
      $("tkP").innerHTML = ""; paint(); st("tkS", tao ? "Đã lưu file tồn. Chọn ngày rồi bấm các dãy cần kiểm." : "Đã đổi sang file tồn mới, kệ đã đếm giữ nguyên số.", "ok"); }); };
  ve();
}

/* ---------- Mở tab: lần đầu thì vào, lần sau thì tính lại theo Hàng đến mới nhất ---------- */
let begun = false; const begin = async () => { if ($("app").dataset.tab !== "ton") return; if (begun){ if ($("tkC") && !$("tkP").innerHTML && Date.now() - K.at > 5000) again().catch(() => {}); return; } begun = true; if (!token()) return vLogin(); try { await enter(); } catch(e){ if (e.status !== 401){ V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; begun = false; } } };
new MutationObserver(begin).observe($("app"), { attributes:true, attributeFilter:["data-tab"] }); begin();
document.addEventListener("visibilitychange", () => { if (!document.hidden) begin(); }); setInterval(tien, 30000);
})();
