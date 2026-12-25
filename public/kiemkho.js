/* Tab "Kiểm kho" ở /nx/ (quản lý): tạo lịch từ file tồn, lịch tháng có né ngày, tiến độ, dòng lệch, giao kiểm lại, xem và tải kết quả Excel.
   Máy chủ: lib/kiemkho.js. Nhân viên đếm trên PDA: /dong-thung/ (public/dong-thung/kiem.js). Dùng chung đăng nhập quản lý với tab Đóng thùng. */
(() => {
const $ = id => document.getElementById(id), V = $("ktView"), N = window.NX;
if (location.pathname.split("/")[1] !== "nx" || !V || !N || window.TRAM) return;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c])), nf = n => (Number(n) || 0).toLocaleString("vi-VN");
const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } };
const DOW = ["CN","T2","T3","T4","T5","T6","T7"], dow = d => new Date(d + "T00:00:00Z").getUTCDay(), add = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dm = d => d.slice(8) + "/" + d.slice(5, 7), dd = d => `${DOW[dow(d)]} ${dm(d)}`, full = d => dm(d) + "/" + d.slice(0, 4), monday = d => add(d, -((dow(d) + 6) % 7));
const cmp = new Intl.Collator("en", { numeric:true }).compare, bay = l => l.split(",")[0].trim().split("-").slice(0, 2).join("-"), pc = (a, b) => b ? (a / b * 100).toLocaleString("vi-VN", { maximumFractionDigits:1 }) + "%" : "–";
const K = { c:null, id:null, d:null, rev:0, ev:[], seq:0, day:null, form:false, src:null, pv:null, off:new Set(), from:{}, people:false, rows:false, q:"", fl:"all", tick:null };
const token = () => { try { return localStorage.getItem("dt-ql"); } catch(_){ return null; } }, keep = t => { try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} };

async function call(act, body, api = "/api/nx/kiem/"){
  let r; try { r = await fetch(api + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":token() || "" }, body: body ? JSON.stringify(body) : undefined }); } catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null); if (r.ok && j) return j;
  const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; e.code = j?.error?.code; if (r.status === 401 && token()){ keep(null); K.c = null; vLogin("Hết phiên, đăng nhập lại."); } throw e;
}
const run = (id, stId, fn) => { const b = $(id); if (!b) return; const h = b.onclick = async () => { b.disabled = true; try { await fn(b); } catch(e){ st(stId, "Không làm được: " + e.message, "err"); } if (b.isConnected && b.onclick === h) b.disabled = false; }; };

/* ---------- Đăng nhập: cùng tên và mã PIN quản lý của tab Đóng thùng ---------- */
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Kiểm kho</h2><div class="status" id="klSt">Đang tải…</div></div>`; let w; try { w = await call("who", null, "/api/nx/pack/"); } catch(e){ return st("klSt", "Chưa dùng được: " + e.message, "err"); }
  V.innerHTML = `<div class="card"><h2>Kiểm kho</h2><div class="muted" style="font-size:13px">${w.setup ? "Vào tab Đóng thùng tạo quản lý trước." : "Phần này dành cho quản lý, dùng chung mã PIN với tab Đóng thùng."}</div>${w.setup ? "" : `<form class="nxopts" id="klF"><label>Quản lý<select id="klU">${w.users.filter(u => u.role === "ql").map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN<input type="password" id="klP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">Vào</button></form>`}<div class="status" id="klSt" role="status">${esc(msg)}</div></div>`;
  if (!w.setup) $("klF").onsubmit = async e => { e.preventDefault(); try { keep((await call("login", { user:$("klU").value, pin:$("klP").value }, "/api/nx/pack/")).token); await enter(); } catch(x){ st("klSt", x.message, "err"); } };
}

/* ---------- Ngày phải né, giống ne() trong lib/kiemkho-lich.js ---------- */
const doi = d => d.slice(5, 7) === d.slice(8);
const auto = d => doi(d) ? "doi" : doi(add(d, -1)) ? "sau" : dow(d) === 0 ? "cn" : null;
const ne = d => { const m = K.c.marks[d]; return m === "mo" ? null : m || auto(d); };
const LABEL = { doi: d => `Đơn đôi ${+d.slice(8)}/${+d.slice(5, 7)}`, sau: () => "Sau sale", cont: () => "Nhiều cont", le: () => "Nghỉ lễ", cn: () => "Nghỉ" };

/* ---------- Số liệu ---------- */
const name = id => K.c.names.find(u => u.id === id)?.name || "?";
const last = (n, k) => n.trim().split(/\s+/).slice(-k).join(" ");
const short = id => { const n = name(id), a = last(n, 1); return K.c.names.some(u => u.id !== id && last(u.name, 1) === a) ? last(n, 2) : a; };
function fold(){
  const L = new Map(K.d.lines.map(l => [l.id, Object.assign(l, { dem:null, lai:null, all:[] })])), X = new Map();
  for (const e of K.ev){ const l = L.get(e.line); if (e.type === "them") X.set(e.uid, e); else if (e.type === "go") X.delete(e.ref); else if (l && e.type === "dem"){ l.dem = e; l.lai = null; l.all = [e.qty]; } else if (l){ l.lai = e; l.all.push(e.qty); } }
  for (const l of L.values()){ const f = l.lai || l.dem; l.qty = f ? f.qty : null; l.base = f ? f.sys : l.sys; l.diff = f ? f.qty - f.sys : 0; l.sure = !!l.lai && l.all.slice(0, -1).includes(l.lai.qty); }
  K.lines = [...L.values()]; K.extra = [...X.values()].sort((a, b) => cmp(a.loc, b.loc) || cmp(a.sku, b.sku)); K.by = new Map(); for (const l of K.lines) K.by.has(l.day) ? K.by.get(l.day).push(l) : K.by.set(l.day, [l]);
}
const people = ls => [...new Set(ls.map(l => l.who))].map(u => { const a = ls.filter(l => l.who === u); return { u, n:a.length, done:a.filter(l => l.dem).length }; });
const bad = () => K.lines.filter(l => l.diff).sort((a, b) => (a.sure - b.sure) || cmp(a.loc, b.loc)), need = l => l.diff && !l.re && !l.sure;
const range = ls => bay(ls[0].loc) === bay(ls[ls.length - 1].loc) ? bay(ls[0].loc) : `${bay(ls[0].loc)} đến ${bay(ls[ls.length - 1].loc)}`;

/* ---------- Tải ---------- */
async function enter(id){
  K.c = await call("chung"); const open = K.c.ky.filter(k => k.status === "mo"); K.id = id || (K.c.ky.some(k => k.id === K.id) ? K.id : (open[0] || K.c.ky[0])?.id) || null; K.d = null; K.rev = K.seq = 0; K.ev = []; K.form = !K.id; if (K.id) await pull(); shell();
}
async function pull(){
  const id = K.id; let more = true, ch = false; while (more){ const j = await call(`dot?id=${encodeURIComponent(id)}&rev=${K.rev}&after=${K.seq}`); if (id !== K.id) return false;
    if (j.lines){ K.d = j; K.rev = j.rev; ch = true; } const nw = j.ev.filter(e => e.seq > K.seq); K.ev.push(...nw); if (nw.length){ K.seq = nw[nw.length - 1].seq; ch = true; } if (JSON.stringify(j.marks) !== JSON.stringify(K.c.marks) || j.today !== K.c.today){ K.c.marks = j.marks; K.c.today = j.today; ch = true; } more = j.ev.length >= 20000; }
  if (ch) fold(); return ch;
}
const again = async () => { if (await pull()) paint(); };

/* ---------- Khung trang ---------- */
function shell(){
  V.innerHTML = `${K.c.ky.length ? "" : `<div class="card"><h2>Kiểm kho</h2><div class="muted">Đưa file tồn kho vào, web chia lịch theo kệ, né các ngày bận. Nhân viên quét thẻ trên PDA là thấy phần của mình.</div></div>`}
  <div class="card" id="kF" hidden></div>
  <div class="card" id="kC"><div class="row"><h2>Lịch kiểm kho</h2><span class="muted" id="kSub"></span><span class="spacer"></span>${K.c.ky.length > 1 ? `<select id="kSel" class="sel" aria-label="Đợt kiểm">${K.c.ky.map(k => `<option value="${esc(k.id)}" ${k.id === K.id ? "selected" : ""}>${esc(k.name)}${k.status === "mo" ? "" : " (xong)"}</option>`).join("")}</select>` : ""}${K.id ? `<label class="btn" id="kRefL">Cập nhật tồn hệ thống<input type="file" id="kRef" accept=".xlsx,.xls,.csv" hidden></label><button class="btn" id="kNew">Tạo lịch mới</button>` : ""}</div>
    <div class="nxstat" id="kStat"></div><div id="kCal"></div><div id="kDay"></div><div class="status" id="kSt" role="status"></div><div class="row" id="kEnd"></div></div>
  <div class="card" id="kL" hidden></div>`;
  if ($("kSel")) $("kSel").onchange = async e => { K.id = e.target.value; K.day = null; K.from = {}; try { await enter(K.id); } catch(x){ st("kSt", x.message, "err"); } };
  if ($("kNew")) $("kNew").onclick = () => { K.form = !K.form; form(); if (K.form) $("kF").scrollIntoView({ behavior:"smooth", block:"start" }); };
  if ($("kRef")) $("kRef").onchange = refresh;
  form(); paint();
}

/* ---------- Tạo lịch ---------- */
function form(){
  const F = $("kF"); F.hidden = !K.form; if (!K.form) return; let from = K.c.today; if (ne(from) || new Date().getHours() >= 12) from = add(from, 1); while (ne(from)) from = add(from, 1);
  F.innerHTML = `<div class="row"><h2>Tạo lịch kiểm kho</h2><span class="spacer"></span>${K.id ? `<button class="btn" id="fX">Đóng</button>` : ""}</div>
    <div class="drop" id="fDrop"><div class="txt"><b id="kfName">Kéo file tồn kho vào đây</b><div class="muted" id="fInfo" style="font-size:13px">Excel có các cột SKU, vị trí kệ, số lượng hệ thống</div></div><label class="btn primary">Chọn file<input type="file" id="fFile" accept=".xlsx,.xls,.csv" hidden></label></div>
    <div class="nxopts"><label>Bắt đầu<input type="date" id="fFrom" min="${K.c.today}" value="${from}"></label><label>Số ngày kiểm<input type="number" id="fN" min="1" max="60" value="6" style="width:110px"></label><label>Người mỗi ngày<input type="number" id="fP" min="1" max="20" value="2" style="width:120px"></label><button class="btn primary" id="fGo" disabled>Lưu lịch kiểm</button></div>
    <div class="row" style="flex-wrap:wrap;gap:8px"><span class="muted">Tự né:</span><span class="kkc doi">Đơn đôi 01/01, 02/02, 03/03…</span><span class="kkc sau">Sau sale 1 ngày</span><span class="kkc cont">Nhiều cont</span><span class="kkc cn">Chủ nhật, ngày lễ</span></div>
    <details><summary class="muted" style="cursor:pointer">Ai tham gia kiểm: <b id="fOffN"></b></summary><div class="chips" id="fOff" style="margin-top:8px"></div></details>
    ${K.c.thieu.length ? `<div class="muted" style="font-size:13px">Có lịch làm nhưng chưa có thẻ nhân viên nên web chưa xếp: ${esc(K.c.thieu.join(", "))}. Thêm ở tab Đóng thùng, mục Nhân viên.</div>` : ""}
    <div id="fPv"></div><div class="status" id="fSt" role="status"></div>`;
  const chips = () => { $("fOffN").textContent = `${K.c.users.length - K.off.size}/${K.c.users.length} người`; $("fOff").innerHTML = K.c.users.map(u => `<button class="nxchip" data-u="${esc(u.id)}" aria-pressed="${!K.off.has(u.id)}">${esc(u.name)}</button>`).join(""); };
  chips(); $("fOff").onclick = e => { const u = e.target.dataset.u; if (!u) return; K.off.has(u) ? K.off.delete(u) : K.off.add(u); chips(); preview(); };
  if ($("fX")) $("fX").onclick = () => { K.form = false; K.src = null; form(); };
  const load = async f => { if (!f) return; st("fSt", "Đang đọc file…"); try { const s = await N.readStock(f); K.src = { ...s, file:f.name }; showSrc(); await preview(); } catch(e){ K.src = null; $("fGo").disabled = true; $("fPv").innerHTML = ""; st("fSt", "Không đọc được file: " + e.message, "err"); } };
  $("fFile").onchange = e => { load(e.target.files[0]); e.target.value = ""; }; N.dropZone("fDrop", load);
  const showSrc = () => { $("kfName").textContent = K.src.file; $("fInfo").textContent = `${nf(K.src.rows.length)} dòng, ${nf(new Set(K.src.rows.map(r => r.s)).size)} SKU${K.src.bad.length ? `. Bỏ qua ${K.src.bad.length} dòng thiếu kệ hoặc số lượng: dòng ${K.src.bad.slice(0, 8).join(", ")}${K.src.bad.length > 8 ? "…" : ""}` : ""}`; };
  let t = 0; for (const i of ["fFrom", "fN", "fP"]) $(i).oninput = () => { clearTimeout(t); t = setTimeout(preview, 300); };
  run("fGo", "fSt", async () => { if (!K.src) return; st("fSt", "Đang lưu…"); K.tmp ??= uid(); await call("tao", { id:K.tmp, name:`Đợt ${dm(K.pv[0].day)} – ${full(K.pv[K.pv.length - 1].day)}`, ...body(), frozen:K.src.frozen, nosys:K.src.nosys }); const id = K.tmp; K.tmp = null; K.src = null; K.form = false; K.day = null; K.from = {}; await enter(id); st("kSt", "Đã lưu lịch. Đến ngày, nhân viên quét thẻ trên PDA là thấy phần của mình.", "ok"); });
  if (K.src){ showSrc(); preview(); }
}
const body = () => ({ rows:K.src.rows.map(r => [r.s, r.l, Math.round(r.q), r.g]), start:$("fFrom").value, n:Math.round(+$("fN").value), per:Math.round(+$("fP").value), off:[...K.off] });
let pvN = 0;
async function preview(){
  if (!K.src || !$("fGo")) return; const n = ++pvN; $("fGo").disabled = true; try { const j = await call("thu", body()); if (n !== pvN || !$("fPv")) return; K.pv = j.days;
    const m = new Map(K.pv.map(d => [d.day, d])), none = K.pv.filter(d => !d.who.length); $("fPv").innerHTML = cal(K.pv[0].day, K.pv[K.pv.length - 1].day, d => { const x = m.get(d); return x && { c:"k", h:`<b>Kiểm ${nf(x.n)} dòng</b><span class="hm">${esc(bay(x.from))} đến ${esc(bay(x.to))}</span>${x.who.length ? esc(x.who.map(short).join(", ")) : "chưa xếp người"}` }; });
    st("fSt", `Xem trước: ${K.pv.length} ngày kiểm, ${dm(K.pv[0].day)} đến ${dm(K.pv[K.pv.length - 1].day)}.${none.length ? ` ${none.length} ngày chưa có lịch làm nên chưa xếp người, xếp sau được.` : ""}`); $("fGo").disabled = false;
  } catch(e){ if (n === pvN){ $("fPv").innerHTML = ""; st("fSt", e.message, "err"); } }
}

/* ---------- Lịch tháng ---------- */
function cal(a, z, cell, tap){
  let h = `<div class="kkcal">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span>${DOW[i]}</span>`).join("")}`;
  for (let d = monday(a), e = add(monday(z), 6); d <= e; d = add(d, 1)){ const x = cell(d), w = ne(d), t = K.c.today, m = K.c.marks[d], cls = ["kkd", x && x.c || w || "", d === t ? "today" : "", d < t ? "past" : "", tap && d === K.day ? "pick" : ""].join(" ").trim();
    const in_ = x && x.c ? x.h : w ? `<b>${LABEL[w](d)}</b><span class="hm">${w === "cn" ? "" : w === m ? "quản lý đánh dấu" : "web tự né"}</span>${x ? `<span>${x.h}</span>` : ""}` : m === "mo" ? `<span class="hm">được kiểm</span>` : "";
    h += tap ? `<button class="${cls}" data-d="${d}" aria-label="${full(d)}"><small>${dm(d)}</small>${in_}</button>` : `<div class="${cls}"><small>${dm(d)}</small>${in_}</div>`; }
  return h + "</div>";
}
function paint(){
  if (!$("kCal")) return; const T = K.c.today;
  if (!K.d){ $("kCal").innerHTML = cal(T, add(T, 21), () => null, true); $("kStat").innerHTML = ""; $("kSub").textContent = "Chưa có đợt kiểm. Biết trước ngày nhiều cont thì bấm vào ngày để đánh dấu"; }
  else { const days = [...K.by.keys()].sort(), done = K.lines.filter(l => l.dem).length, b = bad(), ok = K.lines.filter(l => l.dem && !l.diff).length, ls = days.filter(d => K.by.get(d).some(l => !l.dem)), late = K.lines.filter(l => !l.dem && l.day < T).length;
    $("kSub").textContent = `${days.length} ngày kiểm, ${dm(days[0])} đến ${dm(days[days.length - 1])}${K.d.ky.status === "mo" ? "" : ", đã kết thúc"}`;
    $("kStat").innerHTML = [[`${nf(done)}/${nf(K.lines.length)}`, "dòng đã đếm"], [pc(ok, done), "khớp hệ thống"], [nf(b.length), "dòng lệch", b.length], ...(late ? [[nf(late), "dòng trễ ngày", 1]] : [])].map(x => `<div><b${x[2] ? ' style="color:var(--danger)"' : ""}>${x[0]}</b><span>${x[1]}</span></div>`).join("");
    const a = days[0] < T || !ls.length ? days[0] : T < days[0] ? T : days[0], z = add(days[days.length - 1], 7);
    $("kCal").innerHTML = cal(a, z, d => { const l = K.by.get(d); if (!l) return null; const n = l.filter(x => x.dem).length, w = ne(d), rest = l.length - n; if (w && !rest) return { h:`đã đếm ${nf(n)}` };
      const e = l.filter(x => x.diff).length, p = people(l); return { c:"k", h:`<b>${rest ? n ? `Đếm ${nf(n)}/${nf(l.length)}` : `Kiểm ${nf(l.length)} dòng` : `Xong ${nf(l.length)} dòng`}</b><span class="hm">${esc(range(l))}</span>${p.some(x => x.u) ? esc(p.filter(x => x.u).map(x => short(x.u)).join(", ")) : `<span style="color:var(--danger)">chưa xếp người</span>`}${d < T && rest ? `<span style="color:var(--danger)">trễ ${nf(rest)}</span>` : ""}${e ? `<span style="color:var(--danger)">lệch ${nf(e)}</span>` : ""}${K.from[d] ? `<span class="hm">dời từ ${dm(K.from[d])}</span>` : ""}` }; }, true);
  }
  for (const b of $("kCal").querySelectorAll("[data-d]")) b.onclick = () => { K.day = K.day === b.dataset.d ? null : b.dataset.d; K.people = K.rows = false; K.q = ""; K.fl = "all"; paint(); };
  dayPanel(); ends(); diffs();
}

/* ---------- Một ngày ---------- */
function dayPanel(){
  const P = $("kDay"), d = K.day; if (!d){ P.innerHTML = ""; return; } if (P.contains(document.activeElement) && document.activeElement.matches("input") && P.dataset.d === d) return;   // đang gõ dở thì chưa vẽ lại
  P.dataset.d = d; const l = K.d && K.by.get(d) || [], n = l.filter(x => x.dem).length, w = ne(d), m = K.c.marks[d], past = d < K.c.today, open = K.d && K.d.ky.status === "mo", rest = l.length - n, b = [];
  if (!past){ if (m === "mo") b.push(["mNull", "Né lại ngày này"]); else if (m) b.push(["mNull", m === "cont" ? "Bỏ dấu nhiều cont" : "Bỏ dấu nghỉ lễ"]); else if (w) b.push(["mMo", "Vẫn cho kiểm ngày này"]); else b.push(["mCont", rest ? "Nhiều cont, dời lịch" : "Nhiều cont", 1], ["mLe", rest ? "Nghỉ lễ, dời lịch" : "Nghỉ lễ"]); }
  if (rest && open) b.push(["pWho", "Đổi người kiểm"]); if (l.length) b.push(["pPdf", "In phiếu giấy"], ["pRow", K.rows ? "Ẩn danh sách" : "Xem từng dòng"]);
  P.innerHTML = `<div class="kkp"><div class="row"><h2>${dd(d)}</h2><span class="muted">${l.length ? `${nf(l.length)} dòng, ${esc(range(l))}, đã đếm ${nf(n)}` : w ? LABEL[w](d) + ", không kiểm" : "Không có lịch kiểm"}</span></div>
    ${l.length ? `<div class="row" style="flex-wrap:wrap;gap:6px 18px">${people(l).map(p => `<span>${p.u ? esc(name(p.u)) : `<span style="color:var(--danger)">Chưa xếp người</span>`} <b>${nf(p.done)}/${nf(p.n)}</b></span>`).join("")}</div>` : ""}
    <div class="row" style="flex-wrap:wrap">${b.map(x => `<button class="btn${x[2] ? " primary" : ""}" id="${x[0]}">${x[1]}</button>`).join("")}</div><div id="kkWho"></div><div id="kRows"></div><div class="status" id="kDs" role="status"></div></div>`;
  const mark = kind => async () => { const was = new Map((K.lines || []).map(x => [x.id, x.day])); K.from = {}; const j = await call("ngay", { day:d, kind }); K.c.marks = j.marks; if (K.id) await pull(); for (const x of K.lines || []) if (was.get(x.id) !== x.day) K.from[x.day] = was.get(x.id); paint(); st("kSt", j.moved ? `Đã dời ${nf(j.moved)} dòng sang ngày được kiểm kế tiếp. Số đã đếm giữ nguyên.` : "Đã lưu.", "ok"); };
  run("mCont", "kDs", mark("cont")); run("mLe", "kDs", mark("le")); run("mMo", "kDs", mark("mo")); run("mNull", "kDs", mark(null)); run("pPdf", "kDs", () => paper(d, l));
  if ($("pWho")) $("pWho").onclick = () => { K.people = !K.people; pickPeople(d, l); }; if ($("pRow")) $("pRow").onclick = () => { K.rows = !K.rows; dayPanel(); }; if (K.people) pickPeople(d, l); if (K.rows) rows(l);
}
function pickPeople(d, l){
  const B = $("kkWho"); if (!K.people){ B.innerHTML = ""; return; } const on = K.d.on[d], sel = new Set(people(l.filter(x => !x.dem)).map(p => p.u).filter(Boolean)), us = K.c.users.map(u => ({ ...u, in: !on || on.includes(u.id) })).sort((a, b) => b.in - a.in);
  B.innerHTML = `<div class="muted" style="font-size:13px;margin-bottom:6px">Chọn người kiểm ngày này. Phần chưa đếm chia đều theo thứ tự kệ.${on ? " Người mờ là hôm đó nghỉ hoặc không có trong lịch làm." : " Tuần này chưa có lịch làm."}</div><div class="chips">${us.map(u => `<button class="nxchip" data-u="${esc(u.id)}" aria-pressed="${sel.has(u.id)}" ${u.in ? "" : 'style="opacity:.55"'}>${esc(u.name)}</button>`).join("")}</div><div class="row" style="margin-top:8px"><button class="btn primary" id="pOk">Lưu người kiểm</button></div>`;
  for (const b of B.querySelectorAll("[data-u]")) b.onclick = () => { sel.has(b.dataset.u) ? sel.delete(b.dataset.u) : sel.add(b.dataset.u); b.setAttribute("aria-pressed", sel.has(b.dataset.u)); };
  run("pOk", "kDs", async () => { await call("nguoi", { ky:K.id, day:d, users:K.c.users.map(u => u.id).filter(u => sel.has(u)) }); K.people = false; await pull(); paint(); st("kDs", "Đã đổi người kiểm.", "ok"); });
}
/* Từng dòng của ngày: xem, và nhập số khi nhân viên đếm trên phiếu giấy */
function rows(l){
  const B = $("kRows"), open = K.d.ky.status === "mo"; B.innerHTML = `<div class="row"><input type="text" id="rQ" class="dtin" placeholder="Tìm SKU hoặc kệ" aria-label="Tìm SKU hoặc kệ" value="${esc(K.q)}"><select id="rF" class="sel" aria-label="Lọc">${[["all", "Tất cả"], ["todo", "Chưa đếm"], ["diff", "Bị lệch"]].map(x => `<option value="${x[0]}" ${K.fl === x[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select><span class="muted" style="font-size:13px">Đếm bằng phiếu giấy thì gõ số vào cột Đếm được</span></div><div class="tblwrap" style="max-height:520px;overflow:auto;margin-top:8px"><table class="kkt"><thead><tr><th>Kệ</th><th>SKU</th><th class="r">Hệ thống</th><th class="r">Đếm được</th><th class="r">Lệch</th><th>Người</th></tr></thead><tbody id="rB"></tbody></table></div>`;
  const draw = () => { const q = N.norm(K.q); $("rB").innerHTML = l.filter(x => (K.fl === "all" || (K.fl === "todo" ? !x.dem : x.diff)) && (!q || N.norm(x.sku).includes(q) || N.norm(x.loc).includes(q))).slice(0, 2000).map(x => `<tr><td>${loc(x.loc)}</td><td>${esc(x.sku)}</td><td class="r">${nf(x.base)}</td><td class="r">${open ? `<input type="number" min="0" data-i="${x.id}" value="${x.qty ?? ""}" aria-label="Đếm được ${esc(x.sku)}">` : x.qty ?? ""}</td><td class="r">${sign(x)}</td><td>${esc(x.dem ? name(x.dem.user) : x.who ? name(x.who) : "")}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">Không có dòng nào.</td></tr>`; };
  draw(); $("rQ").oninput = e => { K.q = e.target.value; draw(); }; $("rF").onchange = e => { K.fl = e.target.value; draw(); };
  $("rB").onchange = async e => { const i = +e.target.dataset.i, x = K.lines.find(y => y.id === i), v = e.target.value.trim(); if (!x) return; if (!/^\d{1,6}$/.test(v)){ e.target.value = x.qty ?? ""; return st("kDs", "Gõ số nguyên từ 0 trở lên.", "err"); } try { await call("dem", { uid:uid(), ky:K.id, type:"dem", line:i, qty:+v }); await pull(); const y = K.lines.find(z => z.id === i), tr = e.target.closest("tr"); if (tr){ tr.cells[2].textContent = nf(y.base); tr.cells[4].innerHTML = sign(y); tr.cells[5].textContent = name(y.dem.user); } diffs(); st("kDs", `Đã lưu ${x.sku}: ${v} cái.`, "ok"); } catch(z){ st("kDs", "Chưa lưu được: " + z.message, "err"); } };
  $("rB").onkeydown = e => { if (e.key !== "Enter" || !e.target.matches("input")) return; e.preventDefault(); const n = e.target.closest("tr").nextElementSibling?.querySelector("input"); n ? (n.focus(), n.select()) : e.target.blur(); };
}
const loc = s => esc(s).replace(/, */g, ",<br>");   // dòng ghi nhiều kệ thì mỗi kệ một hàng
const sign = x => x.qty == null ? "" : x.diff ? `<b style="color:var(--${x.diff < 0 ? "danger" : "ok"})">${x.diff > 0 ? "+" : ""}${nf(x.diff)}</b>` : "0";
async function paper(d, l){
  st("kDs", "Đang tạo PDF…"); const cols = [{ t:"STT", w:12, a:"center" }, { t:"Kệ", w:34, a:"center", b:true }, { t:"SKU", w:60 }, { t:"SL thực tế", w:30 }, { t:"Ghi chú", w:44 }], todo = l.filter(x => !x.dem), src = todo.length ? todo : l;
  const pages = people(src).flatMap(p => { const a = src.filter(x => x.who === p.u), nm = p.u ? name(p.u) : ""; return N.a4Pages({ title:"PHIẾU KIỂM KHO", fs:3.8, foot:`Kiểm kho ${full(d)}${nm ? " · " + nm : ""}`, sub:[`Ngày kiểm: ${full(d)}  ·  Người kiểm: ${nm || "................................"}`, `Khu vực: ${a[0].loc} đến ${a[a.length - 1].loc}  ·  Số dòng: ${a.length}`],
    blocks:[{ minH:6.6, cols, rows:a.map((x, i) => [String(i + 1), x.loc, x.sku, "", ""]) }, { h2:"Hàng có thực tế nhưng hệ thống không có" }, { minH:7, cols:[{ t:"Kệ", w:40 }, { t:"SKU", w:90 }, { t:"Số lượng", w:30 }, { t:"Ghi chú", w:39 }], rows:Array.from({ length:5 }, () => ["", "", "", ""]) }, { sign:["Người kiểm", "Người kiểm tra lại"] }] }); });
  const n = `Phieu_kiem_kho_${d}.pdf`; N.download(await N.makePdf(pages, 12, n), n); st("kDs", "Đã tải " + n, "ok");
}
function ends(){
  const E = $("kEnd"); if (!K.d){ E.innerHTML = ""; return; } const open = K.d.ky.status === "mo", none = open && K.lines.some(l => !l.who && !l.dem && l.day >= K.c.today), any = K.ev.length; $("kRefL").hidden = !open;
  E.innerHTML = `${none ? `<button class="btn" id="eFill">Xếp người cho ngày còn trống</button>` : ""}<span class="spacer"></span><button class="btn" id="eEnd">${open ? "Kết thúc đợt" : "Mở lại đợt"}</button>${any ? "" : `<button class="btn danger" id="eDel">Xóa đợt này</button>`}`;
  run("eFill", "kSt", async () => { const j = await call("xep", { ky:K.id }); await pull(); paint(); st("kSt", j.days.length ? `Đã xếp người cho ${j.days.length} ngày.${j.left ? ` Còn ${j.left} ngày chưa có lịch làm.` : ""}` : "Các ngày đó chưa có ai trong Xếp lịch tuần. Bấm vào ngày, chọn Đổi người kiểm để tự chọn.", j.days.length ? "ok" : "err"); });
  run("eEnd", "kSt", async () => { const rest = K.lines.filter(l => !l.dem).length; if (open && !confirm(rest ? `Còn ${nf(rest)} dòng chưa đếm. Kết thúc thì PDA không hiện phần này nữa. Kết thúc đợt?` : "Kết thúc đợt kiểm này?")) return; await call("xong", { ky:K.id, mo:!open }); await enter(K.id); });
  run("eDel", "kSt", async () => { if (!confirm("Xóa lịch kiểm này? Chưa có ai đếm nên không mất số liệu.")) return; await call("xoa", { ky:K.id }); K.id = null; K.day = null; await enter(); });
}
async function refresh(e){
  const f = e.target.files[0]; e.target.value = ""; if (!f) return; st("kSt", "Đang đọc file…");
  try { const s = await N.readStock(f), b = { ky:K.id, rows:s.rows.map(r => [r.s, r.l, Math.round(r.q), r.g]), ...(s.frozen ? { frozen:s.frozen } : {}), ...(s.nosys ? { nosys:s.nosys } : {}) }; let j;
    try { j = await call("ton", b); } catch(x){ if (x.code !== "many_gone") throw x; if (!confirm(x.message + ".\nCác dòng đó sẽ về 0. Vẫn cập nhật?")) return st("kSt", "Chưa đổi gì."); j = await call("ton", { ...b, force:true }); }
    await pull(); paint(); st("kSt", `Đã cập nhật tồn: ${nf(j.changed)} dòng đổi số${j.gone ? ` (${nf(j.gone)} dòng không còn trong file, về 0)` : ""}, thêm ${nf(j.added)} dòng mới. Dòng đã đếm giữ nguyên.`, "ok");
  } catch(x){ st("kSt", "Không cập nhật được: " + x.message, "err"); }
}

/* ---------- Dòng lệch và kiểm lại ---------- */
function diffs(){
  const B = $("kL"), done = K.d ? K.lines.filter(l => l.dem) : []; B.hidden = !done.length && !(K.d && K.extra.length); if (B.hidden){ B.innerHTML = ""; return; }
  const b = bad(), nd = b.filter(need), open = K.d.ky.status === "mo", lo = done.reduce((a, l) => a + Math.max(0, -l.diff), 0), hi = done.reduce((a, l) => a + Math.max(0, l.diff), 0), pick = $("lU")?.value || "", msg = $("lSt")?.textContent || "", mc = $("lSt")?.className || "status";
  if (B.contains(document.activeElement) && document.activeElement.id === "lU") return;
  const re = l => l.re ? `<span class="muted">chờ ${esc(name(l.re))} kiểm lại</span>` : !l.lai ? `<span class="muted">chưa giao</span>` : l.sure ? `<b style="color:var(--ok)">Đúng ${nf(l.lai.qty)} cái</b>, ${esc(name(l.lai.user))}` : `<b style="color:var(--danger)">Ra ${nf(l.lai.qty)} cái</b>, ${esc(name(l.lai.user))}. Hai người chưa khớp`;
  B.innerHTML = `<div class="row" style="flex-wrap:wrap"><h2>Dòng lệch</h2><span class="muted">${nf(done.length)}/${nf(K.lines.length)} dòng đã đếm · khớp ${pc(done.length - b.length, done.length)} · thiếu ${nf(lo)} · thừa ${nf(hi)}</span><span class="spacer"></span>${open && nd.length ? `<select id="lU" class="sel" aria-label="Giao cho"><option value="">Web tự chọn người</option>${K.c.users.map(u => `<option value="${esc(u.id)}" ${u.id === pick ? "selected" : ""}>${esc(u.name)}</option>`).join("")}</select><button class="btn" id="lGo">Giao kiểm lại ${nf(nd.length)} dòng</button>` : ""}<button class="btn primary" id="lX">Xem kết quả Excel</button></div>
    <div class="tblwrap" style="max-height:560px;overflow:auto"><table><thead><tr><th>Kệ</th><th>SKU</th><th class="r">Hệ thống</th><th class="r">Đếm được</th><th class="r">Lệch</th><th>Người đếm</th><th>Kiểm lại</th></tr></thead><tbody>${b.map(l => `<tr><td>${loc(l.loc)}</td><td>${esc(l.sku)}</td><td class="r">${nf(l.base)}</td><td class="r">${nf(l.dem.qty)}</td><td class="r">${sign(l)}</td><td>${esc(name(l.dem.user))}</td><td>${re(l)}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">Chưa có dòng nào lệch.</td></tr>`}</tbody></table></div>
    ${K.extra.length ? `<h2 style="margin-top:6px">Có hàng, hệ thống không ghi</h2><div class="tblwrap"><table><thead><tr><th>Kệ</th><th>SKU hoặc mã quét được</th><th class="r">Số lượng</th><th>Người ghi</th><th></th></tr></thead><tbody>${K.extra.map(x => `<tr><td>${esc(x.loc)}</td><td>${esc(x.sku)}</td><td class="r">${nf(x.qty)}</td><td>${esc(name(x.user))}</td><td class="r">${open ? `<button class="btn sm" data-go="${esc(x.uid)}">Bỏ dòng này</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : ""}<div class="${esc(mc)}" id="lSt" role="status">${esc(msg)}</div>`;
  run("lGo", "lSt", async () => { const j = await call("lai", { ky:K.id, lines:nd.map(l => l.id), user:$("lU").value }); await pull(); paint(); st("lSt", `Đã giao ${nf(j.n)} dòng, người đó thấy trên PDA.${j.skip ? ` ${nf(j.skip)} dòng chưa giao được vì chính người này đã đếm.` : ""}`, "ok"); });
  $("lX").onclick = () => excel(); for (const g of B.querySelectorAll("[data-go]")) g.onclick = async () => { const x = K.extra.find(y => y.uid === g.dataset.go); if (!confirm(`Bỏ dòng ${x.sku}, ${x.qty} cái ở kệ ${x.loc}?`)) return; g.disabled = true; try { await call("dem", { uid:uid(), ky:K.id, type:"go", ref:x.uid }); await again(); } catch(e){ st("lSt", e.message, "err"); g.disabled = false; } };
}
/* Mẫu 4 sheet của kho: Tổng hợp, Dữ liệu gốc, 库存冻结, 系统无库存 */
function excel(){
  const D = K.d.ky, H = { plain:true, headFill:"D9E1F2" }, all = [...K.lines].sort((a, b) => cmp(a.loc, b.loc) || cmp(a.sku, b.sku)), done = all.filter(l => l.dem), hasG = all.some(l => l.grp), fz = new Map(); for (const [s, q] of D.frozen || []) fz.set(s, (fz.get(s) || 0) + q);
  const by = new Map(); for (const l of done) if (l.diff){ const e = by.get(l.sku) || { locs:[], d:0 }; e.locs.push(`${l.loc} (${l.diff > 0 ? "+" : ""}${l.diff})`); e.d += l.diff; by.set(l.sku, e); }
  const sk = [...by].map(([s, e]) => { const f = fz.get(s) || 0; return [s, e.locs.join(", "), e.d, f, e.d < 0 ? Math.min(0, e.d + f) : e.d]; }).sort((a, b) => a[4] - b[4] || cmp(a[0], b[0])), ns = [...(D.nosys || []).map(x => [x[0], x[1], "", ""]), ...K.extra.map(x => [x.sku, x.qty, x.loc, name(x.user)])], days = [...K.by.keys()].sort();
  const re = l => l.lai ? `${l.lai.qty} (${name(l.lai.user)})` : l.re ? "chờ kiểm lại" : "";
  window.XEM(`Kiem_kho_${days[0]}_${days[days.length - 1]}.xlsx`, [
    { name:"Tổng hợp", cols:[28, 40, 14, 14, 14], layout:{ ...H, title:[0], head:[9], wrap:[1] }, rows:[["KẾT QUẢ KIỂM KHO"], ["Đợt kiểm", D.name], ["Dòng đã đếm / tổng", `${done.length} / ${all.length}`], ["Dòng khớp", done.filter(l => !l.diff).length], ["Dòng lệch", done.filter(l => l.diff).length], ["Sản phẩm thiếu", done.reduce((a, l) => a + Math.max(0, -l.diff), 0)], ["Sản phẩm thừa", done.reduce((a, l) => a + Math.max(0, l.diff), 0)], ["Có hàng, hệ thống không có", ns.reduce((a, x) => a + x[1], 0)], [], ["SKU lệch", "Vị trí lệch", "Chênh lệch", "Đóng băng", "Còn lệch"], ...sk] },
    { name:"Dữ liệu gốc", cols:[8, 24, 16, 16, 16, 12, ...(hasG ? [12] : []), 24, 26, 12], layout:{ ...H, head:[0] }, rows:[["STT", "SKU", "Location", "Qty (hệ thống)", "SLTT (thực tế)", "Chênh lệch", ...(hasG ? ["Nhóm"] : []), "Người đếm", "Kiểm lại", "Ngày kiểm"], ...all.map((l, i) => [i + 1, l.sku, l.loc, l.base, l.qty ?? "", l.dem ? l.diff : "", ...(hasG ? [l.grp] : []), l.dem ? name(l.dem.user) : "", re(l), full(l.day)])] },
    { name:"库存冻结", cols:[24, 12], layout:{ ...H, head:[0] }, rows:[["SKU", "数量"], ...fz] },
    { name:"系统无库存", cols:[24, 12, 18, 24], layout:{ ...H, head:[0] }, rows:[["SKU", "数量", "Kệ", "Người ghi"], ...ns] } ], $("lSt"));
}

let begun = false; const tab = () => $("app").dataset.tab === "kiemton";
const begin = async () => { if (begun || !tab()) return; begun = true; if (!token()) { begun = false; return vLogin(); } try { await enter(); } catch(e){ begun = false; if (e.status !== 401) V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; } };
new MutationObserver(() => { if (!tab()) return; if (begun && K.c && token()) again().catch(() => {}); else { begun = false; begin(); } }).observe($("app"), { attributes:true, attributeFilter:["data-tab"] }); begin();
setInterval(() => { if (K.c && K.id && tab() && !document.hidden && token() && !$("xemX")) again().catch(() => {}); }, 15000);
})();
