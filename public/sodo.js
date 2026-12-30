/* Tab "Sơ đồ kho" ở /nx/ (quản lý): mặt bằng từng dãy kệ, mỗi khách một màu, bấm vào dãy hoặc ô để xem khách, SKU, số cái. Hàng lấy từ file tồn theo vị trí của BEST do quản lý đưa lên.
   Bản vẽ (khung) và hàng tồn nằm ở máy chủ, không ghi trong mã nguồn. Máy chủ: lib/sodo.js. Đọc file tồn: /kiemton-chung.js. Dùng chung đăng nhập với tab Đóng thùng.
   khung { tang: [{ ten, vb: khung nhìn, ve: [hình] }], mau: { khách: màu }, ten: { tên trong file: khách }, rieng: [{ day, khach, ma, ten }] = dãy trùng số với dãy khác, tách theo khách }
   hình: r ô chữ nhật · t chữ · x chữ dọc · l đường · v ô màu của khách · d dãy kệ hai bên lối đi · p hàng pallet · k khu để một dãy, chỉ biết chỗ chứ chưa biết từng ô */
(() => {
const $ = id => document.getElementById(id), V = $("sdView"), N = window.NX, Q = window.KTL; if (location.pathname.split("/")[1] !== "nx" || !V || !N || !Q || window.TRAM) return;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN"), h2 = n => String(n).padStart(2, "0"), cmp = Q.cmp;
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } }, uid = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, "0")).join("");
const luc = t => { const d = new Date(Date.parse(t) + 252e5).toISOString(); return `${d.slice(11, 16)} ngày ${d.slice(8, 10)}/${d.slice(5, 7)}`; }, hep = matchMedia("(max-width:900px)");
const K = { S:null, A:null, tang:0, chon:null, q:"", at:0 };   // A: dãy → ô → tầng → [[khách, SKU, tên, số cái]]; chon: { d: dãy, o: ô, t: tầng }
const token = () => { try { return localStorage.getItem("dt-ql"); } catch(_){ return null; } }, keep = t => { try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} };
async function call(act, body, api = "/api/nx/sodo/"){
  let r; try { r = await fetch(api + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":token() || "" }, body: body ? JSON.stringify(body) : undefined }); } catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j;
  const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; if (r.status === 401 && token()){ keep(null); K.S = null; vLogin("Hết phiên, đăng nhập lại."); } throw e;
}
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Sơ đồ kho</h2><div class="status" id="slS">Đang tải…</div></div>`; let w; try { w = await call("who", null, "/api/nx/pack/"); } catch(e){ return st("slS", "Chưa dùng được: " + e.message, "err"); }
  V.innerHTML = `<div class="card"><h2>Sơ đồ kho</h2><div class="muted" style="font-size:13px">${w.setup ? "Vào tab Đóng thùng tạo quản lý trước." : "Phần này dành cho quản lý, dùng chung mã PIN với tab Đóng thùng."}</div>${w.setup ? "" : `<form class="nxopts" id="slF"><label>Quản lý<select id="slU">${w.users.filter(u => u.role === "ql").map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN (4–6 số)<input type="password" id="slP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">Vào</button></form>`}<div class="status" id="slS" role="status"></div></div>`;
  if (msg) st("slS", msg); if (!w.setup) $("slF").onsubmit = async e => { e.preventDefault(); try { keep((await call("login", { user:$("slU").value, pin:$("slP").value }, "/api/nx/pack/")).token); await enter(); } catch(x){ st("slS", x.message, "err"); } };
}

/* ---------- Xếp hàng tồn vào dãy, ô, tầng ---------- */
/* Có hai hệ thống tồn: BEST và file stock của tầng 2, 3 (cột grid, Customer name, Stock Qty). Dòng của file stock có dấu # trước tên khách, đưa file bên nào chỉ thay hàng của bên đó */
const STOCK = { ma:[/^customer id$/, null], kh:[/^customer name$/, null], loc:[/^grid$/, null], sku:[/^sku$/, null], q:[/^stock qty$/, null] }, ben = chu => chu[0] === "#" ? 1 : 0, BEN = ["BEST", "tầng 2, 3"];
const gio = () => { const n = K.S.nay; if (!n) return [null, null]; try { const a = JSON.parse(n.file); if (Array.isArray(a)) return a; } catch(_){} return [n.at, null]; };   // giờ cập nhật của từng bên, để trong tên file
const khach = s => ben(s) ? K.S.khung.ten?.[s.slice(1)] || (/^#(\d{4,})(?=-|$)/.exec(s) || [])[1] || s.slice(1) || "Không rõ" : K.S.khung.ten?.[s] || (/(?<!\d)\d{4}(?!\d)/.exec(s) || [s || "Không rõ"])[0], NGOAI = "Mã khác";
let MAU = new Map(); const mau = k => { if (!MAU.has(k)) MAU.set(k, K.S.khung.mau?.[k] || `hsl(${Math.round((MAU.size * 137.5 + 20) % 360)} 38% 62%)`); return MAU.get(k); };   // khách mới chưa có màu: tự lấy một màu dịu
function xep(ton){
  const A = new Map(), C = new Map(), lay = (m, k, f) => m.get(k) || m.set(k, f()).get(k);
  for (const [chu, loc, sku, ten, sl] of ton){
    const k = khach(chu), m = /^([A-Z0-9]+)-(\d{1,3})-(\d{1,2})$/.exec(loc), r = m && (K.S.khung.rieng || []).find(x => x.day === m[1] && x.khach === k), d = m ? r ? r.ma : m[1] : NGOAI;
    lay(lay(lay(A, d, () => new Map()), m ? +m[2] : loc, () => new Map()), m ? +m[3] : 0, () => []).push([k, sku, ten, sl]); C.set(k, (C.get(k) || 0) + 1);
  }
  K.A = A; K.C = C; MAU = new Map(Object.entries(K.S.khung.mau || {}).filter(([k]) => C.has(k)));
  K.ve = new Map(); K.S.khung.tang.forEach((t, i) => t.ve.forEach(x => { if (x[0] === "d") K.ve.set(x[1], { tang:i, per:x[5], tong:x[6] * 2 * x[5] + x[9] * 5 }); else if (x[0] === "p") K.ve.set(x[1], { tang:i, per:x[5], tong:x[5], pallet:true }); else if (x[0] === "h") K.ve.set(x[1], { tang:i, per:5, tong:x[4].length, pallet:true }); else if (x[0] === "k") K.ve.set(x[1], { tang:i, per:5, tong:0, khu:true }); }));
}
const tenDay = d => (K.S.khung.rieng || []).find(x => x.ma === d)?.ten || d, cuaDay = d => (K.S.khung.rieng || []).find(x => x.ma === d)?.khach, goi = d => d === NGOAI ? NGOAI : "Dãy " + tenDay(d) + (cuaDay(d) ? " của " + cuaDay(d) : ""), maO = (d, o, t) => d === NGOAI ? o : [tenDay(d), h2(o), ...(t == null ? [] : [h2(t)])].join("-");
const dem = l => { const m = new Map(); for (const [k, n] of l) m.set(k, (m.get(k) || 0) + n); return [...m].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])); };
const khachO = G => dem([...G.values()].flat().map(r => [r[0], 1])).map(x => x[0]), khachDay = d => dem([...(K.A.get(d) || new Map()).values()].flatMap(G => khachO(G).map(k => [k, 1]))), viTri = d => [...(K.A.get(d) || new Map()).values()].reduce((s, G) => s + G.size, 0);
const nen = (l, h = "90deg") => l.length < 2 ? mau(l[0]) : `linear-gradient(${h},${l.map((k, i) => `${mau(k)} ${i / l.length * 100}% ${(i + 1) / l.length * 100}%`).join(",")})`;
const sang = c => { const m = /^#(..)(..)(..)$/.exec(c); return !m || parseInt(m[1], 16) * .299 + parseInt(m[2], 16) * .587 + parseInt(m[3], 16) * .114 > 150; };

/* ---------- Vẽ ---------- */
const R = (x, y, w, h, f, s = "none", sw = 1, rx = 0, da = "") => `<rect x="${+x}" y="${+y}" width="${+w}" height="${+h}" rx="${+rx}" fill="${esc(f)}" stroke="${esc(s)}" stroke-width="${+sw}"${da ? ` stroke-dasharray="${esc(da)}"` : ""}/>`;
const T = (x, y, s, z = 22, b = 400, c = "#241d3d", a = "start") => `<text x="${+x}" y="${+y}" font-size="${+z}" font-weight="${+b}" fill="${esc(c)}" text-anchor="${esc(a)}">${esc(s)}</text>`, v2 = n => Math.round(n * 100) / 100;
function veO(d, o, x, y, w, h, chu){   // một ô: trống, một khách, hoặc chia màu khi nhiều khách để chung
  const G = K.A.get(d)?.get(o); x = v2(x); y = v2(y); w = v2(w); h = v2(h); if (!G) return R(x, y, w, h, "#f3f2f8", "#cfcadf", .8, chu ? 3 : 1);
  const L = khachO(G), ngang = !chu && w >= h, f = (ngang ? w : h) / L.length;
  return `<g data-o="${esc(d + "|" + o)}">` + L.map((k, i) => R(v2(x + (ngang ? f * i : 0)), v2(y + (ngang ? 0 : f * i)), v2(ngang ? f : w), v2(ngang ? h : f), mau(k)) + (chu ? T(x + w / 2, v2(y + f * i + f / 2 + 6), k, L.length > 2 ? 12 : Math.min(16, v2(w * .42)), 600, sang(mau(k)) ? "#241d3d" : "#fff", "middle") : "")).join("") + R(x, y, w, h, "none", L.length > 1 ? "#1c1630" : "#6b6580", L.length > 1 ? chu ? 2.4 : 1.8 : .6, chu ? 3 : 1) + "</g>";
}
// khung bấm và khung chọn của một dãy; [a, b] là đoạn kệ ngang nhô lên hoặc xuống dãy bên cạnh
const khung = (x, y, x2, y2, a, b, keo) => `<path class="nen" d="M${+x} ${+y}${keo < 0 && a ? `H${+a}V${y + keo}H${+b}V${+y}` : ""}H${+x2}V${+y2}${keo > 0 && a ? `H${+b}V${y2 + keo}H${+a}V${+y2}` : ""}H${+x}Z" fill="transparent" stroke-linejoin="round"/>`;
const HINH = {
  r:([, ...a]) => R(...a), t:([, ...a]) => T(...a), x:([, x, y, z, c, s]) => `<text transform="translate(${+x} ${+y}) rotate(-90)" font-size="${+z}" font-weight="600" fill="${esc(c)}" text-anchor="middle">${esc(s)}</text>`,
  l:([, d, f, s, w, da]) => `<path d="${esc(d)}" fill="${esc(f)}" stroke="${esc(s)}" stroke-width="${+w}"${da ? ` stroke-dasharray="${esc(da)}"` : ""}/>`, v:([, x, y, k, z]) => `<g data-kh="${esc(k)}">${R(x, y, z, z, mau(k), "#3a3450", .8, 3)}</g>`,
  p([, d, x, y, cw, n, lx]){ let h = `<g data-d="${esc(d)}">` + R(lx - 6, y - 4, x - lx + n * cw + 8, 50, "transparent", "none", 0, 8).replace("<rect", '<rect class="nen"') + T(lx, y + 30, tenDay(d), 26, 700); for (let o = 1; o <= n; o++) h += veO(d, o, x + (n - o) * cw, y, cw - 3.4, 42, true); return h + "</g>"; },
  h:([, d, lx, ly, L, D = []]) => `<g data-d="${esc(d)}">` + (([a, b, c, e]) => R(a - 6, b - 4, c - a + 12, e - b + 8, "transparent", "none", 0, 8).replace("<rect", '<rect class="nen"'))(L.reduce((m, [, x, y, w, h]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x + w), Math.max(m[3], y + h)], [lx, ly - 24, lx, ly])) + T(lx, ly, tenDay(d), 26, 700) + D.map(([x, y, w, h]) => R(x, y, w, h, "#edf6ef", "none", 1, 3) + T(x + w / 2, y + h / 2 + 6, "lối đi " + tenDay(d), 17, 400, "#24603a", "middle")).join("") + L.map(([o, x, y, w, h]) => { const c = K.A.get(d)?.has(o); return veO(d, o, x, y, w, h, true) + T(c ? x + 5 : x + w / 2, c ? y + 14 : y + h / 2 + 5, o, c ? 13 : 17, 600, c ? "#241d3d" : "#5d5775", c ? "start" : "middle"); }).join("") + "</g>",   // pallet để sàn, mỗi ô: [số ô, x, y, rộng, cao], D: các đoạn lối đi của dãy
  k([, d, x, y, w, h]){ const L = khachDay(d), a = Math.min(24, (w - 12) / (L.length || 1)); return `<g data-d="${esc(d)}">` + R(x, y, w, h, "#fff", "#8b90a0", 1.5, 4).replace("<rect", '<rect class="nen"') + T(x + w / 2, y + 28, tenDay(d), 24, 700, "#241d3d", "middle") + T(x + w / 2, y + 52, `${nf(viTri(d))} vị trí`, 17, 400, "#5d5775", "middle") + L.map(([k], i) => R(v2(x + 6 + i * a), y + 6, v2(a - 3), 14, mau(k), "#3a3450", .8, 3)).join("") + "</g>"; },
  /* per: số ô một ngăn · n: số ngăn mỗi bên · trai: ô 1 ở đầu trái · phai: kệ ngang nằm bên phải · c: số ngăn của kệ ngang ở cuối dãy · keo: kệ ngang kéo thêm sang dãy bên cạnh (âm là lên trên, dương là xuống dưới) · hh, lo: bề sâu kệ và bề rộng lối đi */
  d([, d, x0, y, w, per, n, trai, phai, c, lx, keo = 0, hh = 15, lo = 25]){
    const H = hh * 2 + lo, cw = w / n, a = (cw - 5) / per - 1.2, G = K.A.get(d), cap = n * 2 * per;
    let h = `<g data-d="${esc(d)}">` + khung(Math.min(lx, x0) - 6, y - 5, x0 + w + (phai && c ? 30 : 2), y + H + 5, c && keo ? phai ? x0 + w - 1 : x0 - 10 - hh : 0, phai ? x0 + w + 30 : x0 - 2, +keo) + T(lx, y + H / 2 + 9, tenDay(d), 26, 700) + R(x0, y + hh + 1, w - 2, lo - 2, "#edf6ef");
    for (let o = 1; o <= cap; o++){ const k = Math.floor((o - 1) / per), q = (k >> 1) * cw + (o - 1) % per * (cw - 5) / per; h += veO(d, o, trai ? x0 + q : x0 + w - 5 - q - a, y + k % 2 * (hh + lo), a, hh); }
    const dai = H + Math.abs(keo), b = Math.min(cw / per, dai / (c * per || 1));   // kệ ngang kê liền một dải, ô dài bằng ô kệ thường, chỉ ép lại khi không đủ chỗ
    for (let i = 0; i < c * per; i++) h += veO(d, cap + 1 + i, phai ? x0 + w + 3 : x0 - 6 - hh, y + Math.min(0, keo) + (dai - b * c * per) / 2 + i * b, hh, b - 1.2);
    const so = G ? `${G.size} ô` : coHang() ? "trống" : "", het = x0 + w - 74; let xx = x0 + 6; for (const [k, s] of khachDay(d)){ const t = `${k}: ${s}`, dai = 21 + t.length * 8.6 + 12; if (xx + dai > het){ h += T(xx, y + hh + lo / 2 + 6, "…", 16, 600); break; } h += R(xx, y + hh + lo / 2 - 8.5, 17, 17, mau(k), "#3a3450", .8, 3) + T(xx + 21, y + hh + lo / 2 + 6, t, 16, 600); xx += dai; }
    return h + T(x0 + w - 10, y + hh + lo / 2 + 6, so, 16, 400, "#5d5775", "end") + "</g>";
  },
};
const coHang = () => [...K.ve].some(([d, x]) => x.tang === K.tang && K.A.has(d));   // tầng đang xem có hàng trong file tồn không
const sau = x => +(x[0] === "d" && x[11] > 0);   // kệ ngang kéo xuống thì vẽ sau dãy bên dưới, để bấm vào còn trúng
function veMap(){
  const t = K.S.khung.tang[K.tang]; $("sdM").innerHTML = `<svg viewBox="${t.vb.map(Number).join(" ")}" font-family="Arial,sans-serif" role="img" aria-label="Sơ đồ ${esc(t.ten)}">${[...t.ve].sort((a, b) => sau(a) - sau(b)).map(x => HINH[x[0]] ? HINH[x[0]](x) : "").join("")}</svg>`;
  const co = new Set(), khac = new Set(); for (const [d, G] of K.A){ const v = K.ve.get(d); for (const x of G.values()) for (const k of khachO(x)) (v?.tang === K.tang ? co : v ? khac : new Set()).add(k); }   // chú thích màu: khách của tầng đang xem, và khách chưa có chỗ trên sơ đồ
  $("sdG").innerHTML = [...K.C.keys()].filter(k => co.has(k) || !khac.has(k)).sort(cmp).map(k => `<button data-kh="${esc(k)}" aria-pressed="false"><b style="background:${mau(k)}"></b>${esc(k)}</button>`).join("");
  const L = [...K.A.keys()].filter(d => !K.ve.has(d)).sort(cmp), du = [...K.ve].map(([d, x]) => [d, [...(K.A.get(d) || new Map()).keys()].filter(o => !x.khu && o > x.tong).length]).filter(x => x[1]);
  $("sdX").innerHTML = (K.A.size && !coHang() ? `<div class="muted">File tồn đang dùng không có hàng của ${esc(t.ten)}.</div>` : "") + (L.length ? `<span class="muted">Có hàng nhưng chưa có trên sơ đồ:</span> ${L.map(d => `<button class="nxchip" data-d="${esc(d)}">${esc(tenDay(d))}: ${nf(viTri(d))}</button>`).join(" ")}` : "") + (du.length ? `<div class="muted">Số ô lớn hơn sơ đồ: ${du.map(([d, n]) => `${esc(goi(d))} (${n} ô)`).join(", ")}.</div>` : "");
  $("sdL").innerHTML = [...[...K.ve].filter(x => x[1].tang === K.tang).map(x => x[0]), ...L].map(d => { const k = khachDay(d); return `<button data-d="${esc(d)}"><span>${esc(tenDay(d))}</span><i>${k.map(([x, n]) => `<b style="flex:${n};background:${mau(x)}"></b>`).join("")}</i></button>`; }).join("");
}

/* ---------- Khung trang ---------- */
function shell(){
  const { khung, nay } = K.S;
  V.innerHTML = `<div class="sdb"><input type="search" id="sdQ" placeholder="Tìm mã kệ, SKU, mã khách" aria-label="Tìm mã kệ, SKU, mã khách" autocomplete="off">${khung.tang.map((t, i) => `<button class="btn sdt" data-t="${i}" aria-pressed="${i === K.tang}">${esc(t.ten)}</button>`).join("")}<label class="btn primary" id="sdU" title="Cập nhật file tồn"><b aria-hidden="true">⬆</b> <span>Cập nhật file tồn</span><input type="file" id="sdF" accept=".xlsx,.xls,.csv" multiple hidden aria-label="Cập nhật file tồn"></label></div>
    <div class="status" id="sdS" role="status"></div><div id="sdP"></div>
    <div class="sdg"><div class="card" id="sdMap"><div class="muted" id="sdN" style="font-size:13px"></div><div class="sdk" id="sdG"></div><div id="sdM"></div><div id="sdX" style="font-size:13px"></div></div>
    <div class="sdr"><div class="card" id="sdT" hidden></div><details class="card" id="sdC" open><summary><h2>Chọn dãy</h2></summary><div id="sdL"></div></details><div class="card" id="sdD"></div></div></div>`;
  const [ga, gb] = gio(); $("sdN").textContent = nay ? `${ga ? `Hàng tốt trên BEST: file lúc ${luc(ga)}. ` : ""}${gb ? `Tầng 2, 3: file stock lúc ${luc(gb)}, file này không ghi hàng tốt hay hỏng. ` : ""}Ô viền đen, chia màu là nhiều khách để chung.` : "Chưa có file tồn. Xuất tồn theo vị trí trên BEST (Location_Stock_Export) rồi bấm Cập nhật file tồn.";
  $("sdF").onchange = e => { const L = [...e.target.files]; e.target.value = ""; if (L.length) moFile(L); }; let cho; $("sdQ").oninput = () => { clearTimeout(cho); cho = setTimeout(() => tim($("sdQ").value), 150); };
  V.querySelectorAll(".sdt").forEach(b => b.onclick = () => { const i = +b.dataset.t, D = [...K.ve].filter(x => x[1].tang === i).map(x => x[0]); if (i !== K.tang) mo({ d:D.find(d => K.hit && [...K.hit].some(h => h.startsWith(d + "|"))) || D.find(d => K.A.has(d)) || D[0] }, false); });
  $("sdMap").onclick = $("sdL").onclick = $("sdT").onclick = $("sdD").onclick = bam; veMap(); tim(K.q); $("sdQ").value = K.q; mo(K.chon || { d:[...K.ve.keys()].find(d => K.A.has(d)) || [...K.A.keys()][0] }, false);
}
function bam(e){
  const o = e.target.closest("[data-o]"), k = e.target.closest("[data-kh]"), d = e.target.closest("[data-d]"), v = e.target.closest("[data-v]");
  if (v){ const [a, b, c] = JSON.parse(v.dataset.v); return mo({ d:a, o:b, t:c }); }
  if (o){ const i = o.dataset.o.lastIndexOf("|"); return mo({ d:o.dataset.o.slice(0, i), o:+o.dataset.o.slice(i + 1) }); }
  if (k){ const s = k.dataset.kh === K.q ? "" : k.dataset.kh; $("sdQ").value = s; return tim(s); }
  if (d) mo({ d:d.dataset.d });
}

/* ---------- Chi tiết một dãy ---------- */
function mo(c, cuon = true){
  if (!c.d){ $("sdD").hidden = true; $("sdC").hidden = true; return; } $("sdD").hidden = $("sdC").hidden = false;
  K.chon = c; const tg0 = K.ve.get(c.d)?.tang; if (tg0 != null && tg0 !== K.tang){ K.tang = tg0; V.querySelectorAll(".sdt").forEach(x => x.setAttribute("aria-pressed", +x.dataset.t === tg0)); veMap(); }   // dãy ở tầng khác thì đổi sang tầng đó
  const { d } = c, G = K.A.get(d) || new Map(), v = K.ve.get(d), per = v?.per || 5, KH = khachDay(d); let h = `<div class="row"><h2>${esc(goi(d))}</h2><span class="muted">${nf(viTri(d))} vị trí có hàng</span></div>${KH.length ? `<div class="sdk">${KH.map(([k]) => `<button data-kh="${esc(k)}" aria-pressed="${k === K.q}"><b style="background:${mau(k)}"></b>${esc(k)}</button>`).join("")}</div>` : ""}`;
  if (d !== NGOAI){
    const os = [...G.keys()], cuoi = Math.max(v?.tong || 0, ...os), tg = Math.max(v?.pallet ? 1 : 4, ...[...G.values()].flatMap(x => [...x.keys()])), moi = v?.pallet ? v.tong > 18 ? 10 : hep.matches ? 9 : 18 : Math.floor((hep.matches ? 15 : 30) / per) * per, nh = v?.pallet ? moi : per;
    for (let a = 1; a <= cuoi; a += moi){
      const z = Math.min(a + moi - 1, cuoi), cot = [], so = []; for (let o = a; o < a + moi; o += nh){ if (cot.length) cot.push("5px"); cot.push(`repeat(${nh},minmax(0,1fr))`); }
      let g = ""; for (let t = tg; t >= 1; t--){ g += `<small>T${t}</small>`; for (let o = a; o < a + moi; o++){ if (o > a && (o - a) % nh === 0) g += "<s></s>"; const x = o <= z && G.get(o)?.get(t); if (!x){ g += o <= z ? "<i></i>" : "<s></s>"; continue; } const L = dem(x.map(r => [r[0], 1])).map(y => y[0]); g += `<button data-v="${esc(JSON.stringify([d, o, t]))}" style="background:${nen(L)}" aria-label="${esc(maO(d, o, t) + ", khách " + L.join(", "))}" title="${esc(maO(d, o, t))}"></button>`; } }
      g += "<s></s>"; for (let o = a; o < a + moi; o += nh){ if (o > a) g += "<s></s>"; if (v?.pallet) for (let i = 0; i < nh; i++) g += `<em>${o + i <= z ? o + i : ""}</em>`; else g += `<em style="grid-column:span ${nh}">${o <= z ? o : ""}</em>`; }
      h += `<div class="sdo" style="grid-template-columns:22px ${cot.join(" ")}">${g}</div>`;
    }
  }
  $("sdD").innerHTML = h + `<div id="sdI"></div>`; oNao(); danhDau(); if (hep.matches && cuon){ $("sdC").open = false; const e = c.o != null ? $("sdI") : $("sdD"); e.scrollIntoView({ block:c.o != null ? "nearest" : "start" }); } else if (cuon){ const e = document.querySelector(".sdr"); if (c.o != null) $("sdI").scrollIntoView({ block:"nearest" }); else if ($("sdT").hidden) e.scrollTop = 0; }
}
function oNao(){
  const { d, o, t } = K.chon, G = K.A.get(d), E = $("sdI"); $("sdD").querySelectorAll("[data-v]").forEach(b => { const [, x, y] = JSON.parse(b.dataset.v); b.setAttribute("aria-pressed", x === o && (t == null || y === t)); });
  let L = [], ma = "", cot = ""; if (!G){ E.innerHTML = `<p class="muted">Dãy này chưa có hàng trong file tồn.</p>`; return; }
  if (d === NGOAI){ ma = "Các mã kệ không theo mẫu dãy, ô, tầng"; cot = "Mã kệ"; for (const [loc, x] of [...G].sort((a, b) => cmp(a[0], b[0]))) if (o == null || loc === o) for (const r of x.get(0)) L.push([loc, ...r]); }
  else if (o == null){ E.innerHTML = `<p class="muted">Bấm một ô có màu để xem hàng trong ô.</p>`; return; }
  else { const x = G.get(o); ma = maO(d, o, t); if (!x || t != null && !x.has(t)){ E.innerHTML = `<h3>${esc(ma)}</h3><p class="muted">Không có hàng trong file tồn.</p>`; return; } if (t == null && x.size > 1) cot = "Tầng"; if (t == null && x.size === 1) ma = maO(d, o, [...x.keys()][0]); for (const [y, l] of [...x].sort((a, b) => a[0] - b[0])) if (t == null || y === t) for (const r of l) L.push([y, ...r]); }
  E.innerHTML = `<h3>${esc(ma)}</h3><table><thead><tr>${cot ? `<th>${cot}</th>` : ""}<th>Khách</th><th>SKU</th><th class="r">Số cái</th></tr></thead><tbody>${L.map(([y, k, s, n, q]) => `<tr>${cot ? `<td>${esc(y)}</td>` : ""}<td><b style="background:${mau(k)}"></b>${esc(k)}</td><td>${esc(s)}${n ? `<small>${esc(n)}</small>` : ""}</td><td class="r">${nf(q)}</td></tr>`).join("")}</tbody>${L.length > 1 ? `<tfoot><tr><td colspan="${cot ? 3 : 2}">Cộng</td><td class="r">${nf(L.reduce((a, x) => a + x[4], 0))}</td></tr></tfoot>` : ""}</table>`;
}

/* ---------- Tìm ---------- */
const theo = L => { if (K.chon && !L.includes(K.chon.d)) mo({ d:L.find(d => K.ve.get(d)?.tang === K.tang) || L[0] }, false); };   // dãy đang mở không có thứ đang tìm thì mở dãy có
function* moiDong(){ for (const [d, G] of K.A) for (const [o, x] of G) for (const [t, l] of x) for (const r of l) yield [d, o, t, r]; }
function tim(s){
  const cu = K.q, flat = x => String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toUpperCase().replace(/\s+/g, " ").trim(), q = flat(s); K.q = q; K.hit = K.hitV = null; const E = $("sdT"); E.hidden = !q; if (!q){ E.innerHTML = ""; danhDau(); return; }
  const m = /^([A-Z]*\d+)(?:-(\d{1,3})(?:-(\d{1,2}))?)?$/.exec(q), D = m ? [...new Set([m[1], ...(K.S.khung.rieng || []).filter(x => x.ten === m[1]).map(x => x.ma)])].filter(d => K.A.has(d) || K.ve.has(d)) : [];
  if (K.C.has(q)){   // mã khách: đếm theo dãy
    const H = new Set(), n = new Map(); let cai = 0; const sk = new Set(), vt = new Set(); for (const [d, o, t, r] of moiDong()) if (r[0] === q){ H.add(d + "|" + o); const v = `${d}|${o}|${t}`; if (!vt.has(v)){ vt.add(v); n.set(d, (n.get(d) || 0) + 1); } cai += r[3]; sk.add(r[1]); } K.hit = H; K.hitV = vt; const xs = [...n].sort((a, b) => b[1] - a[1]); if (cu !== q) theo(xs.map(x => x[0]));
    E.innerHTML = `<div class="row"><h2>Khách ${esc(q)}</h2><span class="muted">${nf(vt.size)} vị trí, ${nf(sk.size)} SKU, ${nf(cai)} cái</span></div><div class="chips">${xs.map(([d, c]) => `<button class="nxchip" data-d="${esc(d)}">${esc(goi(d))}: ${nf(c)}</button>`).join(" ")}</div>`;
  } else if (K.S.khung.mau?.[q]){ K.hit = new Set(); E.innerHTML = `<p class="muted" style="margin:0">Khách ${esc(q)} không có hàng trong file tồn.</p>`;
  } else if (D.length){   // mã kệ
    const o = m[2] == null ? null : +m[2], t = m[3] == null ? null : +m[3]; K.hit = new Set(D.flatMap(d => [...(K.A.get(d) || new Map())].filter(([x, y]) => (o == null || x === o) && (t == null || y.has(t))).map(([x]) => d + "|" + x)));
    const N2 = D.length > 1; E.hidden = !N2; E.innerHTML = N2 ? `<p class="muted" style="margin:0 0 8px">Có hai dãy cùng số ${esc(m[1])}:</p><div class="chips">${D.map(d => `<button class="nxchip" ${o == null ? `data-d="${esc(d)}"` : `data-v="${esc(JSON.stringify([d, o, ...(t == null ? [] : [t])]))}"`}>${esc(goi(d))}: ${o == null ? nf(viTri(d)) + " vị trí" : K.A.get(d)?.get(o) && (t == null || K.A.get(d).get(o).has(t)) ? "có hàng" : "không có hàng"}</button>`).join(" ")}</div>` : "";
    const d = D.find(x => [...K.hit].some(y => y.startsWith(x + "|"))) || D[0]; if (cu !== q) mo({ d, ...(o == null ? {} : { o }), ...(t == null ? {} : { t }) }, !hep.matches || q.includes("-"));
  } else {   // SKU, tên hàng, hoặc mã kệ không theo mẫu
    const L = []; let cai = 0; for (const x of moiDong()) if (flat(x[3][1]).includes(q) || flat(x[3][2]).includes(q) || x[0] === NGOAI && x[1].includes(q)){ L.push(x); cai += x[3][3]; } K.hit = new Set(L.map(x => x[0] + "|" + x[1])); K.hitV = new Set(L.map(x => `${x[0]}|${x[1]}|${x[2]}`)); L.sort((a, b) => cmp(maO(a[0], a[1], a[2]), maO(b[0], b[1], b[2]))); if (L.length && cu !== q) theo(L.map(x => x[0]));
    E.innerHTML = L.length ? `<div class="row"><h2>${nf(new Set(L.map(x => x[0] + "|" + x[1] + "|" + x[2])).size)} vị trí</h2><span class="muted">${nf(new Set(L.map(x => x[3][1])).size)} SKU, ${nf(cai)} cái</span></div><div class="sdq"><table><thead><tr><th>Mã kệ</th><th>Khách</th><th>SKU</th><th class="r">Số cái</th></tr></thead><tbody>${L.slice(0, 200).map(([d, o, t, r]) => `<tr><td><button class="link" data-v="${esc(JSON.stringify(d === NGOAI ? [d, o] : [d, o, t]))}">${esc(maO(d, o, t))}</button></td><td><b style="background:${mau(r[0])}"></b>${esc(r[0])}</td><td>${esc(r[1])}${r[2] ? `<small>${esc(r[2])}</small>` : ""}</td><td class="r">${nf(r[3])}</td></tr>`).join("")}</tbody></table></div>${L.length > 200 ? `<p class="muted" style="margin:8px 0 0">Đang hiện 200 trên ${nf(L.length)} dòng, gõ thêm để thu hẹp.</p>` : ""}` : `<p class="muted" style="margin:0">Không thấy “${esc(s.trim())}” trong file tồn.</p>`;
  }
  danhDau();
}
function danhDau(){   // làm mờ ô không khớp, viền dãy đang mở
  const H = K.hit, Z = K.hitV; $("sdD").querySelectorAll("[data-v]").forEach(b => { const [d, o, t] = JSON.parse(b.dataset.v); b.classList.toggle("mo", !!Z && !Z.has(`${d}|${o}|${t}`)); }); $("sdM").querySelectorAll("[data-o]").forEach(g => g.classList.toggle("mo", !!H && !H.has(g.dataset.o))); const { d, o } = K.chon || {};
  $("sdM").querySelectorAll("[data-d]").forEach(g => g.classList.toggle("on", g.dataset.d === d)); $("sdM").querySelectorAll(".chon").forEach(g => g.classList.remove("chon")); if (o != null) [...$("sdM").querySelectorAll("[data-o]")].find(g => g.dataset.o === d + "|" + o)?.classList.add("chon");
  $("sdL").querySelectorAll("[data-d]").forEach(b => b.setAttribute("aria-pressed", b.dataset.d === d)); V.querySelectorAll(".sdk [data-kh]").forEach(b => b.setAttribute("aria-pressed", b.dataset.kh === K.q));
}

/* ---------- Đưa file tồn mới ---------- */
async function moFile(L){
  st("sdS", "Đang đọc file…"); $("sdP").innerHTML = ""; const F = [], ten = new Map();   // ten: mã khách của file stock → tên, vì có dòng bỏ trống tên
  for (const f of L){
    const loi = t => st("sdS", `${L.length > 1 ? f.name + ": " : ""}${t}`, "err"); let sh, h; try { sh = (await N.readBook(f)).filter(s => !s.hidden && s.rows.length); } catch(e){ return loi("Không đọc được file: " + e.message); }
    const du = m => m.sku != null && m.loc != null && m.q != null; h = N.findHeader(sh, STOCK, m => du(m) && m.kh != null ? 5 : 0); const b = h ? 1 : 0; if (!h) h = N.findHeader(sh, Q.TON, m => du(m) ? 5 + (m.kh != null) : 0);
    if (!h || h.m.kh == null) return loi(`File không có cột ${h ? "khách (Owner)" : "mã kệ, SKU và số lượng"}. Dùng file Location_Stock_Export của BEST, hoặc file stock của tầng 2, 3.`);
    const rows = h.sh.rows.slice(h.r + 1); if (b && h.m.ma != null) for (const r of rows) if (String(r[h.m.kh]).trim()) ten.set(String(r[h.m.ma]).trim(), String(r[h.m.kh]).trim()); F.push({ f, b, h, rows });
  }
  const M = new Map(), so = [0, 0], cai = [0, 0]; let trung = 0, thieu = 0; const hong = new Map();
  for (const { b, h, rows } of F){
    const D = Q.docTon(b ? rows.map(r => { const x = [...r]; x[h.m.kh] = "#" + (String(r[h.m.kh]).trim() || ten.get(String(r[h.m.ma] ?? "").trim()) || ""); return x; }) : rows, h.m, N.num, h.r + 2 + (h.sh.r0 || 0)), T = new Map(); thieu += D.bad.length; D.bo.forEach(([t, n]) => hong.set(t, (hong.get(t) || 0) + n));
    for (const [k, l, s, t, tt, q] of D.rows) if (Q.tot(tt)){ const i = [k, l, s].join("\u0001"), o = T.get(i); if (o) o[4] += q; else T.set(i, [k, l, s, t, q]); } for (const [i, r] of T) if (M.has(i)) trung++; else { M.set(i, r); so[b]++; cai[b] += r[4]; }   // cùng dòng ở hai file là chọn trùng, chỉ lấy một
  }
  const rows = [...M.values()], co = [0, 1].filter(b => so[b]); if (!rows.length) return st("sdS", "File không có dòng hàng tốt nào.", "err"); st("sdS", "");
  const KH = new Set(rows.map(r => khach(r[0]))), mat = [...new Set(K.S.ton.filter(r => co.includes(ben(r[0]))).map(r => khach(r[0])))].filter(k => !KH.has(k)).sort(cmp), hn = [...hong.values()].reduce((a, b) => a + b, 0), S2 = F.filter(x => x.b), ghet = S2.length && S2.every(x => x.rows.length >= 2000), giu = [0, 1].filter(b => !so[b] && K.S.ton.some(r => ben(r[0]) === b));
  $("sdP").innerHTML = `<div class="card">${F.map(x => `<b style="display:block;overflow-wrap:anywhere">${esc(x.f.name)}</b>`).join("")}${co.map(b => `<p style="margin:6px 0">${b ? "Tầng 2, 3" : "BEST"}: ${nf(new Set(rows.filter(r => ben(r[0]) === b).map(r => r[1])).size)} vị trí, ${nf(new Set(rows.filter(r => ben(r[0]) === b).map(r => khach(r[0]))).size)} khách, ${nf(so[b])} dòng${b ? "" : " hàng tốt"}, ${nf(cai[b])} cái.</p>`).join("")}<p class="muted" style="margin:6px 0">${giu.map(b => `Hàng ${BEN[b]} đang có trên sơ đồ được giữ nguyên. `).join("")}${hn ? `Bỏ ra ${nf(hn)} dòng không phải hàng tốt: ${esc([...hong.keys()].join(", "))}. ` : ""}${thieu ? `Bỏ ${nf(thieu)} dòng thiếu kệ, SKU hoặc số lượng. ` : ""}${trung ? `Bỏ ${nf(trung)} dòng trùng giữa các file.` : ""}</p>${ghet ? `<p style="margin:6px 0;color:var(--danger)">File stock đủ 2.000 dòng, có thể còn phần sau. Chọn tất cả các phần cùng một lúc, thiếu phần nào thì hàng phần đó mất khỏi sơ đồ.</p>` : ""}${mat.length ? `<p style="margin:6px 0;color:var(--danger)">File này không có hàng của ${nf(mat.length)} khách đang có trên sơ đồ: ${esc(mat.slice(0, 12).join(", "))}${mat.length > 12 ? "…" : ""}. Lưu thì các khách đó không còn trên sơ đồ.</p>` : ""}<div class="row" style="margin:12px 0 0"><button class="btn primary" id="sdOk">Lưu, đổi sang file này</button><button class="btn" id="sdHuy">Đóng</button></div></div>`;
  $("sdHuy").onclick = () => { $("sdP").innerHTML = ""; }; $("sdOk").onclick = async () => { const b = $("sdOk"); b.disabled = true; try {
    st("sdS", "Đang lưu…"); await load(); const all = [...K.S.ton.filter(r => !co.includes(ben(r[0]))), ...rows], g = gio(), nay = new Date().toISOString(); for (const x of co) g[x] = nay;   // lấy bản mới nhất trước khi ghép phần của bên kia
    const lan = uid(), n = Math.ceil(all.length / 1500); for (let i = 0; i < n; i++){ st("sdS", `Đang lưu… ${i + 1}/${n}`); await call("ton", { lan, i, rows:all.slice(i * 1500, (i + 1) * 1500) }); } await call("chot", { lan, n, file:JSON.stringify(g) }); await load(); shell(); st("sdS", "Đã đổi sang file tồn mới.", "ok"); } catch(e){ st("sdS", "Chưa lưu được: " + e.message, "err"); b.disabled = false; } };
}

/* ---------- Mở tab ---------- */
async function load(){ const S = await call("tai" + (K.S ? "?co=" + encodeURIComponent(K.S.ban) : "")); K.at = Date.now(); if (S.cu) return false; if (!S.khung) throw new Error("chưa có bản vẽ mặt bằng"); S.ton = S.ton.flat(); K.S = S; K.tang = Math.min(K.tang, S.khung.tang.length - 1); xep(S.ton); if (K.chon && !K.A.has(K.chon.d) && !K.ve.has(K.chon.d)) K.chon = null; return true; }
async function enter(){ await load(); shell(); }
let begun = false; const begin = async () => {
  if ($("app").dataset.tab !== "sodo") return; if (begun){ if ($("sdM") && !$("sdP").innerHTML && Date.now() - K.at > 30000) load().then(m => m && shell()).catch(() => {}); return; } begun = true; if (!token()) return vLogin(); V.innerHTML = `<div class="card"><div class="status">Đang tải sơ đồ…</div></div>`;
  try { await enter(); } catch(e){ if (e.status !== 401){ V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; begun = false; } } };
new MutationObserver(begin).observe($("app"), { attributes:true, attributeFilter:["data-tab"] }); begin(); document.addEventListener("visibilitychange", () => { if (!document.hidden) begin(); }); hep.addEventListener("change", () => { if ($("sdM") && K.chon) mo(K.chon, false); });
})();
