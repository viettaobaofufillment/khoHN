/* Tab "Đóng thùng" ở /nx/ (quản lý): tạo đợt xuất từ file, chia dãy kệ, theo dõi ai đóng thùng nào, in tem, xuất Excel.
   Nhân viên dùng trang /dong-thung/ trên PDA. Máy chủ: lib/dongthung.js. Cách cộng dồn: /dongthung-chung.js. */
(() => {
if (location.pathname.split("/")[1] !== "nx" || !document.getElementById("dtView") || !window.NX || window.TRAM) return;
const $ = id => document.getElementById(id), N = window.NX, D = window.DT, V = $("dtView");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const nf = n => (Number(n) || 0).toLocaleString("vi-VN"), cmp = (a, b) => a.localeCompare(b, "en", { numeric:true });
const hm = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }), dhm = t => hm(t) + " " + new Date(t).toLocaleDateString("vi-VN", { day:"2-digit", month:"2-digit" });
const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } };
const Q = { token:null, me:null, jobs:[], job:null, lines:[], users:[], evs:[], seq:0, S:null, src:null, pins:[], q:"", tmp:uid(), open:new Set(), ros:null, staffOpen:null, pick:new Set(), known:new Set(), wide:new Set() };
try { Q.token = localStorage.getItem("dt-ql"); } catch(_){}
const keep = t => { Q.token = t; try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} };

async function call(act, body){
  let r; try { r = await fetch("/api/nx/pack/" + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":Q.token || "" }, body: body ? JSON.stringify(body) : undefined }); }
  catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j){ const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; e.code = j?.error?.code; if (r.status === 401 && Q.token){ keep(null); Q.job = null; vLogin("Hết phiên, đăng nhập lại."); } throw e; }
  return j;
}
const name = id => id ? Q.users.find(u => u.id === id)?.name || "?" : "Chưa rõ (file cũ)";
const op = async o => { const j = await call("op", { uid:uid(), job:Q.job.id, after:Q.seq, ...o }); take(j); paint(); };
const take = j => { for (const e of j.ev) if (e.seq > Q.seq){ Q.evs.push(e); Q.seq = e.seq; } Q.S = D.fold(Q.lines, Q.evs); };
/* Bấm nút: khóa nút trong lúc chạy, báo lỗi vào dòng trạng thái */
const run = (id, stId, fn) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { await fn(b); } catch(e){ st(stId, "Không làm được: " + e.message, "err"); } if (b.isConnected) b.disabled = false; }; };

/* ---------- Đăng nhập ---------- */
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Đóng thùng bằng PDA</h2><div class="status" id="dlSt">Đang tải…</div></div>`;
  let w; try { w = await call("who"); } catch(e){ st("dlSt", "Chưa dùng được: " + e.message, "err"); return; }
  const ql = w.users.filter(u => u.role === "ql");
  V.innerHTML = `<div class="card"><div class="row"><h2>Đóng thùng bằng PDA</h2><span class="spacer"></span><a class="btn sm" href="/dong-thung/" target="_blank" rel="noopener">Mở trang PDA</a></div><div class="muted" style="font-size:13px">${w.setup ? "Lần đầu dùng: đặt tên và mã PIN cho quản lý. Mã này xem được toàn bộ đợt xuất và mở lại thùng, chỉ đưa cho người quản lý." : "Phần này dành cho quản lý. Nhân viên đóng thùng thì bấm “Mở trang PDA”."}</div>
    <form class="nxopts" id="dlF">${w.setup ? `<label>Tên quản lý<input type="text" id="dlN" required maxlength="60"></label>` : `<label>Quản lý<select id="dlU">${ql.map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label>`}
    <label>Mã PIN (4–6 số)<input type="password" id="dlP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">${w.setup ? "Tạo quản lý" : "Vào"}</button></form><div class="status" id="dlSt" role="status"></div></div>`;
  if (msg) st("dlSt", msg);
  $("dlF").onsubmit = async e => { e.preventDefault(); try { const j = await call(w.setup ? "setup" : "login", w.setup ? { name:$("dlN").value, pin:$("dlP").value } : { user:$("dlU").value, pin:$("dlP").value }); keep(j.token); Q.me = j.me; await home(); } catch(x){ st("dlSt", x.message, "err"); } };
}

/* ---------- Danh sách nhân viên, chỉ đọc từ Xếp lịch tuần của 3 khu ---------- */
const AREAS = [["nx", "Nhập xuất"], ["hn1", "Tầng 1"], ["hn2", "Tầng 2"]], OFF = { full:"nghỉ hôm nay", am:"nghỉ sáng nay", pm:"nghỉ chiều nay" };
const clean = s => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim(), key = s => clean(s).toLowerCase();
const isoOf = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
async function readStaff(){
  const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const get = async (site, path) => { const r = await fetch(`/api/${site}/db/${path}`, { cache:"no-store" }); if (!r.ok) throw new Error("lỗi " + r.status); return (await r.json()).data; };
  const out = await Promise.all(AREAS.map(async ([site, label]) => { try {
    let l = (await get(site, "lichtuan/w" + isoOf(mon).replace(/-/g, "")))?.staff, old = false;
    if (!Array.isArray(l) || !l.some(p => clean(p?.name))){ old = true; l = (await get(site, "cauhinh/lichtuan"))?.roster || []; }
    return { site, label, old, list:l.filter(p => clean(p?.name)).map(p => ({ name:clean(p.name), off: old ? "" : OFF[p.offs?.[isoOf(now)]] ? p.offs[isoOf(now)] : "" })) };
  } catch(_){ return { site, label, err:true, list:[] }; } }));
  const seen = new Set(); for (const a of out) a.list = a.list.filter(p => !seen.has(key(p.name)) && seen.add(key(p.name)));   // một người ở hai khu thì chỉ hiện một lần
  for (const a of out) for (const p of a.list){ const k = key(p.name); if (!Q.known.has(k)){ Q.known.add(k); if (a.site === "nx" && !a.old && p.off !== "full") Q.pick.add(k); } }
  Q.ros = out;
}
const chip = (u, note) => `<span class="nxchip">${esc(u.name)}${note ? ` <span style="color:var(--danger)">${note}</span>` : ""} <button data-pin="${esc(u.id)}" title="Cấp mã PIN mới" style="color:var(--lav-ink)">Đổi PIN</button>${u.role === "nv" ? ` <button data-off="${esc(u.id)}" aria-label="Khóa ${esc(u.name)}">×</button>` : ""}</span>`;
/* Vẽ danh sách đánh dấu và nhóm đã có PIN. Trạng thái đánh dấu nằm ở Q.pick, nên vẽ lại không mất. */
function drawStaff(all){
  if (!$("dRos")) return; const has = new Map(all.map(u => [key(u.name), u])), ros = Q.ros || [], free = ros.flatMap(a => a.list).filter(p => !has.has(key(p.name))), okAll = Q.ros && !ros.some(a => a.err), inRos = new Set(ros.flatMap(a => a.list.map(p => key(p.name))));
  $("dRos").innerHTML = !Q.ros ? `<div class="status">Đang đọc danh sách…</div>` : ros.map(a => { const more = a.site !== "nx" && !Q.wide.has(a.site) && a.list.length > 6, l = more ? a.list.slice(0, 6) : a.list;
    return `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="row" style="flex-wrap:wrap"><b>${a.label} (${a.list.length})</b>${a.list.some(p => !has.has(key(p.name)) && p.off !== "full") ? `<button class="btn sm" data-all="${a.site}">${a.old ? "Chọn hết" : "Chọn hết người đi làm hôm nay"}</button>` : ""}</div>
      ${a.err ? `<div class="status err">Chưa đọc được danh sách khu này, bấm “Đọc lại danh sách”.</div>` : a.old && a.list.length ? `<div class="muted" style="font-size:13px">Tuần này chưa xếp lịch, đang lấy danh sách nhân viên chung nên chưa biết ai nghỉ.</div>` : !a.list.length ? `<div class="muted" style="font-size:13px">Chưa có ai trong lịch tuần.</div>` : ""}
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 18px;margin-top:4px">${l.map(p => { const k = key(p.name), u = has.get(k); return `<label style="display:flex;align-items:center;gap:8px;font-size:14px;padding:6px 0;color:var(--ink)"><input type="checkbox" data-k="${esc(k)}" style="width:18px;height:18px;flex:none" ${u ? "checked disabled" : Q.pick.has(k) ? "checked" : ""}><span>${esc(p.name)}</span>${u ? `<span style="color:var(--mint-ink);font-size:12px;font-weight:700">${u.role === "ql" ? "quản lý" : "đã có PIN"}</span>` : p.off ? `<span class="muted" style="font-size:12px">${OFF[p.off]}</span>` : ""}</label>`; }).join("")}</div>
      ${more ? `<button class="btn sm" data-wide="${a.site}" style="margin-top:6px">Xem thêm ${a.list.length - 6} người${n(a.list.slice(6))}</button>` : ""}</div>`; }).join("");
  function n(l){ const c = l.filter(p => Q.pick.has(key(p.name)) && !has.has(key(p.name))).length; return c ? ` (${c} đã chọn)` : ""; }
  const us = all.filter(u => u.role === "nv"), sel = () => free.filter(p => Q.pick.has(key(p.name))), go = () => { const c = sel().length; $("dGo").disabled = !c; $("dGo").textContent = c ? `Cấp mã PIN cho ${c} người đã chọn` : "Cấp mã PIN"; };
  $("dHas").innerHTML = us.length ? `<div class="row" style="flex-wrap:wrap;margin-top:12px"><b style="font-size:13px">Đã có mã PIN (${us.length})</b>${us.map(u => chip(u, okAll && !inRos.has(key(u.name)) ? "không có trong lịch tuần" : "")).join("")}</div>` : "";
  go();
  for (const c of $("dRos").querySelectorAll("[data-k]")) c.onchange = () => { Q.pick[c.checked ? "add" : "delete"](c.dataset.k); go(); };
  for (const b of $("dRos").querySelectorAll("[data-wide]")) b.onclick = () => { Q.wide.add(b.dataset.wide); drawStaff(all); };
  for (const b of $("dRos").querySelectorAll("[data-all]")) b.onclick = () => { for (const p of ros.find(a => a.site === b.dataset.all).list) if (p.off !== "full") Q.pick.add(key(p.name)); Q.wide.add(b.dataset.all); drawStaff(all); };
  run("dGo", "dUs", () => addUsers(sel().map(p => p.name), "nv"));
  bindUsers(all);
}
const PICKER = `<div id="dRos"></div>
      <div class="row" style="flex-wrap:wrap;margin-top:14px"><button class="btn primary" id="dGo" disabled>Cấp mã PIN</button><button class="btn sm" id="dMore" aria-expanded="false" aria-controls="dForm">Thêm người ngoài danh sách</button></div>
      <div class="nxopts" id="dForm" hidden><label style="flex:1">Thêm người, mỗi dòng một tên<textarea id="dNew" rows="3" style="border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);padding:6px 10px;font:inherit"></textarea></label><label>Vai trò<select id="dRole"><option value="nv">Nhân viên</option><option value="ql">Quản lý</option></select></label><button class="btn" id="dAdd">Thêm</button></div><div class="status" id="dUs" role="status"></div>
      <div id="dHas"></div>`;
async function addUsers(names, role){ const j = await call("users", { names, role }); Q.pins = j.added; if (j.added.length) Q.staffOpen = null; await again(); say(`Đã thêm ${j.added.length} người.` + (j.skipped ? ` ${j.skipped} tên đã có, bỏ qua.` : ""), "ok"); if (j.added.length) $("dPins").scrollIntoView({ block:"center" }); }
function bindUsers(all){
  for (const b of V.querySelectorAll("[data-pin]")) b.onclick = async () => { const u = all.find(x => x.id === b.dataset.pin); if (!confirm(`Cấp mã PIN mới cho ${u.name}? Mã cũ hết dùng và máy đang đăng nhập sẽ thoát. Thùng đang đóng dở vẫn giữ nguyên.`)) return; try { Q.pins = [{ name:u.name, pin:(await call("pin", { user:u.id })).pin }]; pins(); $("dPins").scrollIntoView({ block:"center" }); } catch(e){ say(e.message, "err"); } };
  for (const b of V.querySelectorAll("[data-off]")) b.onclick = async () => { const u = all.find(x => x.id === b.dataset.off); if (!confirm(`Khóa ${u.name}? Người này không đăng nhập được nữa, các thùng đã đóng vẫn giữ tên.`)) return; try { await call("off", { user:u.id }); Q.pick.delete(key(u.name)); await again(); } catch(e){ say(e.message, "err"); } };
}
/* Sau khi thêm hoặc khóa người: đang ở trong đợt thì tải lại đợt, không thì vẽ lại màn hình ngoài */
const again = () => Q.job ? reload() : home(), say = (t, c) => st(Q.job && $("jStaff").hidden ? "jSt" : "dUs", t, c);
const active = () => Q.users.filter(u => u.active);
function bindPicker(all){
  run("dAdd", "dUs", async () => { const names = $("dNew").value.split("\n").map(s => s.trim()).filter(Boolean); if (!names.length) return st("dUs", "Chưa gõ tên nào.", "err"); await addUsers(names, $("dRole").value); if ($("dNew")) $("dNew").value = ""; });
  $("dMore").onclick = () => { const f = $("dForm"); f.hidden = !f.hidden; $("dMore").setAttribute("aria-expanded", String(!f.hidden)); if (!f.hidden) $("dNew").focus(); };
  const box = $("dRos"), load = async () => { await readStaff(); if (box.isConnected) drawStaff(all()); };
  run("dRe", "dUs", async () => { await load(); const bad = Q.ros.filter(a => a.err); st("dUs", bad.length ? "Chưa đọc được: " + bad.map(a => a.label).join(", ") + "." : "Đã đọc lại danh sách.", bad.length ? "err" : "ok"); });
  drawStaff(all()); load();
}
/* Trong đợt: chưa có ai thì mở sẵn phần chọn người, có rồi thì thu lại sau nút "Thêm người" */
function showStaff(){
  const n = active().filter(u => u.role === "nv").length, on = Q.staffOpen ?? (Q.job.status === "mo" && !n); $("jStaff").hidden = !on; $("jAdd").hidden = !n && on; $("jAdd").textContent = on ? "Đóng phần thêm người" : n ? "Thêm người" : "Chọn nhân viên"; $("jAdd").setAttribute("aria-expanded", String(on));
  $("jWhoH").textContent = "Ai đang làm gì" + (n ? ` (${n} người)` : ""); $("jStaffN").textContent = n ? "Đánh dấu thêm người đi đóng thùng rồi bấm cấp mã PIN. Ai đã có mã thì dùng lại mã cũ." : "Đợt này chưa có ai. Đánh dấu người đi đóng thùng rồi bấm cấp mã PIN. Danh sách tự lấy từ Xếp lịch tuần này.";
}

/* ---------- Danh sách đợt, nhân viên ---------- */
async function home(){
  if (!Q.me) Q.me = (await call("me")).me; Q.job = null; Q.jobs = (await call("jobs")).jobs; const all = (await call("who")).users, qs = all.filter(u => u.role === "ql");
  V.innerHTML = `<div class="card"><div class="row"><h2>Đợt xuất kho</h2><span class="spacer"></span><a class="btn sm" href="/nx/?tram=1" target="_blank" rel="noopener">Trạm in tem</a><a class="btn sm" href="/dong-thung/" target="_blank" rel="noopener">Mở trang PDA</a><button class="btn sm" id="dOut">Thoát</button></div>
      ${Q.jobs.length ? `<div class="tblwrap"><table><thead><tr><th>Đợt</th><th>Tạo lúc</th><th>Trạng thái</th><th></th></tr></thead><tbody>${Q.jobs.map(j => `<tr><td><b>${esc(j.name)}</b></td><td>${dhm(j.created_at)}</td><td>${j.status === "mo" ? "Đang làm" : "Đã kết thúc"}</td><td class="r"><button class="btn sm" data-j="${esc(j.id)}">Mở</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="muted">Chưa có đợt nào. Chọn file tồn kho ở dưới để tạo.</div>`}</div>
    <div class="card"><h2>Tạo đợt mới từ file</h2><div class="muted" style="font-size:13px">File cần có SKU, mã kệ và số lượng. Nhận cả kiểu một ô nhiều kệ (<b>500-01-02*59, 500-02-01*117</b>) và thùng đã ghi sẵn (<b>k7-50, k8-50</b>).</div>
      <div class="drop" id="dDrop"><div class="txt"><b id="dName">Kéo file vào đây</b><div class="muted" style="font-size:13px">.xlsx, .xls hoặc .csv</div></div><label class="btn primary">⬆ Chọn file<input type="file" id="dFile" accept=".xlsx,.xls,.csv" hidden></label></div><div class="status" id="dSt" role="status"></div><div id="dPv"></div></div>
    <div class="card"><div class="row"><h2>Nhân viên đóng thùng</h2><span class="spacer"></span><button class="btn sm" id="dRe">Đọc lại danh sách</button></div><div class="muted" style="font-size:13px">Tự lấy từ Xếp lịch tuần này. Đánh dấu người đi đóng thùng rồi bấm cấp mã PIN. Mã chỉ hiện <b>một lần</b>, chép đưa cho từng người.</div>
      <div id="dPins"></div>${PICKER}
      <div class="row" style="flex-wrap:wrap;margin-top:8px"><b style="font-size:13px">Quản lý</b>${qs.map(u => chip(u)).join("")}</div>${qs.length < 2 ? `<div class="muted" style="font-size:13px">Nên có ít nhất 2 quản lý, để một người quên mã PIN thì người kia đổi giúp. Bấm “Thêm người ngoài danh sách”, chọn vai trò Quản lý.</div>` : ""}</div>`;
  pins();
  run("dOut", "dSt", async () => { await call("logout", {}).catch(() => {}); keep(null); Q.me = null; await vLogin(); });
  for (const b of V.querySelectorAll("[data-j]")) b.onclick = () => openJob(b.dataset.j).catch(e => st("dSt", e.message, "err"));
  bindPicker(() => all);
  $("dFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; loadFile(f); }; N.dropZone("dDrop", loadFile);
}
function pins(){ if (Q.job) $("jPinC").hidden = !Q.pins.length; $("dPins").innerHTML = Q.pins.length ? `<div class="tblwrap" style="max-width:420px"><table style="min-width:0;width:100%"><thead><tr><th>Tên</th><th>Mã PIN</th></tr></thead><tbody>${Q.pins.map(p => `<tr><td>${esc(p.name)}</td><td><b style="font-size:18px;letter-spacing:2px">${p.pin}</b></td></tr>`).join("")}</tbody></table></div>` : ""; }

/* ---------- Đọc file tồn / file xuất ---------- */
const DEF = {
  box: [/^(件数和数量|箱号和数量|thung va so luong|ghi thung moi|thung da ghi)$/, /件数和|thung va/],
  loc: [/^(location|vi tri|仓位|库位|货位|储位|bin|ma ke|ke)$/, /location|vi tri|仓位|库位|货位|储位|ma ke/],
  sku: [/^(sku|库存sku|商品编码|ma sku|ma hang)$/, /sku|编码|ma hang/],
  qty: [/^(qty|sl he thong|so luong he thong|he thong|库存量|库存数量|数量|so luong|ton( kho)?|stock|quantity|so luong con lai)$/, /he thong|系统|库存数|数量|qty|so luong|ton kho/],
};
function parseRows(sh, r0, m){
  const errs = [], warns = [], lines = new Map(), old = [], seen = new Map(), zone = l => (l.split("-")[0] || l).trim().slice(0, 40);
  const add = (loc, sku, qty) => { const k = loc + "\u0001" + sku; if (lines.has(k)) lines.get(k)[2] += qty; else lines.set(k, [loc, sku, qty, zone(loc)]); return k; };
  sh.rows.slice(r0 + 1).forEach((r, i) => {
    const sku = D.clean(r[m.sku]), at = `Dòng ${r0 + 2 + i + sh.r0}`, q = N.num(r[m.qty]); if (r.every(c => N.str(c) === "")) return;
    if (N.RE_TOTAL.test(N.norm(sku)) || (!sku && r.some(c => N.RE_TOTAL.test(N.norm(c))))) return;
    if (!sku) return void (q && errs.push(`${at}: có số lượng ${nf(q)} nhưng thiếu SKU.`));
    if (q == null || q < 0 || !Number.isInteger(q)) return void errs.push(`${at}: ${sku} không có số lượng hợp lệ.`);
    const ls = N.str(r[m.loc]).split(/[\s,，;；]+/).filter(Boolean).map(x => { const p = /^(.+?)[*×x](\d+)$/i.exec(x); return p ? [p[1].toUpperCase(), +p[2]] : [x.toUpperCase(), null]; });
    if (!ls.length) return void errs.push(`${at}: ${sku} thiếu mã kệ.`);
    const bx = m.box == null ? [] : [...N.str(r[m.box]).matchAll(/(\d+)\s*[-*×]\s*(\d+)/g)].map(x => [+x[1], +x[2]]).filter(x => x[0] && x[1]);
    if (m.box != null && N.str(r[m.box]) && !bx.length) warns.push(`${at}: không hiểu ô thùng “${N.str(r[m.box]).slice(0, 40)}”, coi như chưa có thùng.`);
    const has = ls.filter(x => x[1] != null), sum = has.reduce((a, x) => a + x[1], 0);
    if (ls.length > 1 && has.length === ls.length && sum !== q) return void errs.push(`${at}: ${sku} cộng các kệ ra ${nf(sum)}, khác số lượng ${nf(q)}.`);
    if (bx.length || (ls.length > 1 && has.length !== ls.length)){   // không biết phần nào ở kệ nào → giữ chung một dòng nhiều kệ
      const k = add(ls.map(x => x[0]).join(", "), sku, q), t = bx.reduce((a, x) => a + x[1], 0); for (const [n, c] of bx) old.push([n, k, c]);
      if (t > q) warns.push(`${at}: ${sku} đã ghi thùng ${nf(t)}, nhiều hơn số phải xuất ${nf(q)}.`);
    } else if (ls.length === 1) add(ls[0][0], sku, q); else for (const [l, n] of ls) add(l, sku, n);
  });
  const L = [...lines.entries()].sort((a, b) => cmp(a[1][0], b[1][0]) || cmp(a[1][1], b[1][1])), ix = new Map(L.map(([k], i) => [k, i + 1]));
  return { errs, warns, lines: L.map(x => x[1]), old: old.map(([n, k, c]) => [n, ix.get(k), c]), skus: new Set(L.map(x => x[1][1])).size };
}
async function loadFile(f){
  if (!f) return; $("dName").textContent = f.name; $("dPv").innerHTML = ""; st("dSt", "Đang đọc file…");
  try {
    const sheets = await N.readBook(f), h = N.findHeader(sheets, DEF, m => m.sku != null && m.loc != null && m.qty != null ? 5 + (m.box != null) : 0);
    if (!h) throw new Error("không thấy đủ 3 cột SKU, mã kệ và số lượng");
    const P = Q.src = parseRows(h.sh, h.r, h.m); if (!P.lines.length && !P.errs.length) throw new Error("file không có dòng hàng nào");
    const tot = P.lines.reduce((a, l) => a + l[2], 0), nos = [...new Set(P.old.map(x => x[0]))], inOld = P.old.reduce((a, x) => a + x[2], 0), start = nos.length ? nos.reduce((a, b) => Math.max(a, b)) + 1 : 1;
    const lst = (t, a, c) => a.length ? `<div style="font-size:13px;color:var(${c})"><b>${t} (${a.length})</b><br>${a.slice(0, 12).map(esc).join("<br>")}${a.length > 12 ? `<br>… và ${a.length - 12} dòng nữa` : ""}</div>` : "";
    st("dSt", P.errs.length ? "File còn lỗi, sửa rồi chọn lại." : "Đã đọc xong file.", P.errs.length ? "err" : "ok");
    $("dPv").innerHTML = `<div class="nxform"><div class="nxstat"><div><b>${nf(P.skus)}</b><span>SKU</span></div><div><b>${nf(P.lines.length)}</b><span>dòng kệ</span></div><div><b>${nf(tot)}</b><span>cái phải xuất</span></div>${nos.length ? `<div><b>${nf(nos.length)}</b><span>thùng đã có</span></div><div><b>${nf(inOld)}</b><span>cái đã vào thùng</span></div><div><b>${nf(tot - inOld)}</b><span>cái còn lại</span></div>` : ""}</div>${lst("Cần sửa trong file", P.errs, "--danger")}${lst("Nên xem lại", P.warns, "--muted")}
      ${P.errs.length ? "" : `<form class="nxopts" id="dMk"><label>Tên đợt<input type="text" id="mN" required maxlength="80" value="${esc("Xuất kho " + new Date().toLocaleDateString("vi-VN"))}"></label><label>Mã khách<input type="text" id="mC" required maxlength="40" placeholder="vd: QY123456"></label><label>Tên khách<input type="text" id="mCN" maxlength="60"></label><label>Mã phiếu<input type="text" id="mO" required maxlength="40" placeholder="vd: A2612240000001"></label><label>Thùng mới bắt đầu từ số<input type="number" id="mS" required min="${start}" max="99999" value="${start}" style="width:110px"></label>
        ${nos.length ? `<label class="ck"><input type="checkbox" id="mK" checked> Giữ ${nos.length} thùng đã ghi trong file</label>` : ""}<button class="btn primary" id="mGo">Tạo đợt</button></form><div class="muted" style="font-size:13px">Mã khách và mã phiếu nằm trong mã vạch tem thùng, gõ sai thì phải in lại tem.</div>`}</div>`;
    if (P.errs.length) return; Q.tmp = uid();
    if ($("mK")) $("mK").onchange = () => { $("mS").min = $("mK").checked ? start : 1; if (!$("mK").checked) $("mS").value = 1; else $("mS").value = start; };
    $("dMk").onsubmit = async e => { e.preventDefault(); $("mGo").disabled = true; st("dSt", "Đang tạo đợt…"); const old = $("mK") && !$("mK").checked ? [] : P.old;
      try { const j = await call("job", { id:Q.tmp, name:$("mN").value, cust:$("mC").value, custN:$("mCN").value, ord:$("mO").value, start:+$("mS").value, lines:P.lines, old }); await openJob(j.id); } catch(x){ st("dSt", "Chưa tạo được: " + x.message, "err"); $("mGo") && ($("mGo").disabled = false); } };
  } catch(e){ st("dSt", "Không đọc được file: " + e.message + ".", "err"); }
}

/* ---------- Theo dõi một đợt ---------- */
async function openJob(id){
  const j = await call("job?id=" + encodeURIComponent(id)); Q.job = j.job; Q.lines = j.lines; Q.users = j.users; Q.evs = []; Q.seq = 0; Q.q = ""; Q.pins = []; Q.staffOpen = null; Q.open.clear();
  for (;;){ const x = await call(`ev?job=${id}&after=${Q.seq}`); take(x); if (x.ev.length < 20000) break; }
  frame(); paint(); bindPicker(active);
}
async function reload(){ const j = await call("job?id=" + encodeURIComponent(Q.job.id)); Q.job = j.job; Q.lines = j.lines; Q.users = j.users; Q.S = D.fold(Q.lines, Q.evs); paint(); pins(); drawStaff(active()); }
let ticking = false;
setInterval(async () => { if (ticking || !Q.job || document.hidden || document.getElementById("app").dataset.tab !== "dong") return; ticking = true;
  try { const id = Q.job.id, x = await call(`ev?job=${id}&after=${Q.seq}`); if (Q.job?.id === id){ const had = x.ev.length; if (had) take(x); if (x.rev !== Q.job.rev || x.status !== Q.job.status) await reload(); else if (had) paint(); else if ([...Q.S.boxes.values()].some(b => b.status === "open")) pTime(); st("jNet", "Cập nhật " + new Date().toLocaleTimeString("vi-VN")); } } catch(e){ st("jNet", "Mất kết nối, số có thể chưa mới nhất", "err"); } ticking = false; }, 8000);

function frame(){
  const J = Q.job;
  V.innerHTML = `<div class="card"><div class="row"><button class="btn sm" id="jBk">‹ Các đợt</button><h2>${esc(J.name)}</h2><span class="muted">${esc(J.cust)}${J.custN ? "-" + esc(J.custN) : ""} · ${esc(J.ord)}</span><span class="spacer"></span><span class="status" id="jNet"></span><button class="btn sm" id="jX">⬇ Excel theo thùng</button><button class="btn sm" id="jEnd"></button></div><div class="nxstat" id="jStat"></div><div class="status" id="jSt" role="status"></div></div>
    <div class="card" id="jPinC" hidden><h2>Mã PIN vừa cấp</h2><div class="muted" style="font-size:13px">Mã chỉ hiện <b>một lần</b>. Chụp lại hoặc chép đưa cho từng người rồi mới đóng. Ai quên thì bấm “Đổi PIN” cạnh tên.</div><div id="dPins"></div><div class="row"><button class="btn sm" id="jPinOk">Đã chép xong</button></div></div>
    <div class="card" id="jStaff" hidden><div class="row"><h2>Chọn nhân viên đóng thùng</h2><span class="spacer"></span><button class="btn sm" id="dRe">Đọc lại danh sách</button></div><div class="muted" style="font-size:13px" id="jStaffN"></div>
      ${PICKER}</div>
    <div class="card"><h2>In tem</h2><div class="nxopts"><label>Khổ tem<select id="jSize"><option value="100x150">100 × 150 mm</option><option value="150x100">150 × 100 mm (ngang)</option><option value="100x100">100 × 100 mm</option><option value="100x80">100 × 80 mm</option><option value="80x80">80 × 80 mm</option></select></label>
      <label>Thùng mới đánh số từ<input type="number" id="jS" min="1" max="99999" style="width:110px"></label><button class="btn" id="jSv">Lưu số</button><a class="btn primary" style="text-decoration:none" href="/nx/?tram=1" target="_blank" rel="noopener">Trạm in tem</a><button class="btn" id="jPD"></button></div><div class="muted" style="font-size:13px"><b id="jNx"></b> Mở <b>Trạm in tem</b> trên máy tính nối máy in và để đó: nhân viên bấm “Đóng thùng” trên PDA là tem tự ra. Không có trạm in thì tải PDF về in.</div>
      <details id="jOld" style="margin-top:8px"><summary style="cursor:pointer;font-size:13px">In sẵn tem số thùng (không bắt buộc)</summary><div class="nxopts"><label>Từ số<input type="number" id="jF" min="1" max="99999" style="width:110px"></label><label>Bao nhiêu tem<input type="number" id="jC" min="1" max="500" value="50" style="width:90px"></label><button class="btn" id="jPN">⬇ Tem số thùng</button></div><div class="muted" style="font-size:13px">Dán lên vỏ thùng rỗng rồi quét tem để mở thùng. Tem chi tiết in sau dán đè lên, hai tem cùng một mã vạch.</div></details><div class="status" id="jP" role="status"></div></div>
    <div class="card"><div class="row"><h2 id="jWhoH">Ai đang làm gì</h2><span class="spacer"></span><button class="btn sm" id="jAdd" aria-controls="jStaff"></button></div><div class="tblwrap"><table><thead><tr><th>Người</th><th>Dãy kệ</th><th class="r">Thùng xong</th><th class="r">Số cái đã đóng</th><th>Đang đóng</th><th>Lần quét cuối</th><th>Mã PIN</th></tr></thead><tbody id="jWho"></tbody></table></div></div>
    <div class="card"><h2>Thời gian làm của từng người</h2><div class="muted" style="font-size:13px">Tính từ lúc mở thùng tới lúc báo đóng xong. Đã trừ giờ nghỉ 9:45–10:00, 12:00–13:00, 15:00–15:15. PDA mất mạng thì giờ tính theo lúc có mạng lại.</div><div class="tblwrap"><table><thead><tr><th>Người</th><th>Bắt đầu</th><th class="r">Thùng xong</th><th class="r">Số cái</th><th class="r">Thời gian đóng</th><th class="r">TB một thùng</th><th class="r">Cái mỗi giờ</th><th class="r">Chờ giữa các thùng</th><th>Đang đóng</th></tr></thead><tbody id="jTm"></tbody></table></div></div>
    <div class="card"><h2>Chia dãy kệ</h2><div class="muted" style="font-size:13px">Bấm tên để giao dãy. Một dãy giao nhiều người được. Chưa chia dãy nào thì ai cũng thấy cả kho.</div><div class="tblwrap"><table><thead><tr><th>Dãy</th><th class="r">Chỗ còn / tổng</th><th class="r">Còn lại (cái)</th><th>Người lấy</th></tr></thead><tbody id="jZone"></tbody></table></div></div>
    <div class="card"><div class="row"><h2>Các thùng</h2><span class="spacer"></span><input type="search" id="jQ" placeholder="Tìm số thùng, SKU, tên người" style="border:1px solid var(--line);border-radius:12px;padding:6px 12px;background:var(--paper);color:var(--ink);min-width:0;width:240px"></div><div class="tblwrap" style="max-height:560px;overflow:auto"><table><thead><tr><th>Thùng</th><th>Người đóng</th><th>Mở lúc</th><th>Xong lúc</th><th class="r">Mất</th><th>Trong thùng có</th><th class="r">Tổng</th><th></th></tr></thead><tbody id="jBox"></tbody></table></div></div>
    <div class="card" id="jIsC"><h2>Hàng để sai kệ</h2><div class="tblwrap"><table><thead><tr><th>Kệ</th><th>Mã quét được</th><th>Người báo</th><th></th></tr></thead><tbody id="jIs"></tbody></table></div></div>
    <div class="card"><h2>Đếm lệch so với hệ thống</h2><div class="tblwrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Mã kệ</th><th>SKU</th><th class="r">Hệ thống</th><th class="r">Thực tế</th><th class="r">Lệch</th><th>Người lấy</th><th></th></tr></thead><tbody id="jDf"></tbody></table></div></div>
    <div class="card" id="jLgC"><h2>Thùng đã sửa lại</h2><div class="tblwrap"><table><tbody id="jLg"></tbody></table></div></div>
    <div class="card"><h2>Bảng mã vạch và SKU</h2><div class="muted" style="font-size:13px">Chỉ cần khi quét sản phẩm ra mã khác với SKU trong file. File có 2 cột: mã vạch và SKU.</div><div class="row"><label class="btn">⬆ Chọn file<input type="file" id="jCd" accept=".xlsx,.xls,.csv" hidden></label><span class="status" id="jCs" role="status"></span></div></div>`;
  const size = $("jSize"); try { const v = localStorage.getItem("kho-kho-tem"); if ([...size.options].some(o => o.value === v)) size.value = v; } catch(_){}
  size.onchange = () => { try { localStorage.setItem("kho-kho-tem", size.value); } catch(_){} };
  $("jPinOk").onclick = () => { Q.pins = []; pins(); };
  $("jAdd").onclick = () => { Q.staffOpen = $("jStaff").hidden; showStaff(); if (Q.staffOpen) $("jStaff").scrollIntoView({ block:"start" }); };
  $("jBk").onclick = () => home().catch(() => {}); $("jQ").oninput = () => { Q.q = $("jQ").value; pBox(); };
  $("jF").value = Math.max(J.start, (J.printedTo || 0) + 1); $("jS").value = J.start;
  run("jSv", "jP", async () => { const n = Math.round(+$("jS").value); if (!(n >= 1 && n <= 99999)) return st("jP", "Số thùng chưa hợp lệ.", "err"); await call("jobset", { id:Q.job.id, start:n }); await reload(); $("jS").value = Q.job.start; const x = nextNo(); st("jP", x === n ? `Đã lưu. Thùng mở tiếp theo là số ${n}.` : `Đã lưu. Các số tới ${x - 1} đã dùng nên thùng tiếp theo là số ${x}.`, "ok"); });
  run("jEnd", "jSt", async () => { const on = Q.job.status === "mo", op = [...Q.S.boxes.values()].filter(b => b.status === "open"), rest = [...Q.S.lines.values()].filter(l => !D.isDone(l)).length;
    if (on && op.length) return st("jSt", `Còn ${op.length} thùng đang mở (${op.map(b => b.no + " · " + name(b.user)).join(", ")}). Đóng xong hết rồi mới kết thúc đợt.`, "err");
    if (!confirm(on ? (rest ? `Còn ${rest} chỗ chưa lấy xong. ` : "") + "Kết thúc đợt? PDA sẽ không ghi thêm được. Mở lại lúc nào cũng được." : "Mở lại đợt này để đóng tiếp?")) return; await call("jobset", { id:Q.job.id, status: on ? "xong" : "mo" }); await reload(); });
  run("jX", "jSt", b => excel(b));
  run("jPN", "jP", async () => { const a = Math.round(+$("jF").value), n = Math.round(+$("jC").value); if (!(a >= 1 && n >= 1 && n <= 500 && a + n <= 1e5)) return st("jP", "Từ số và số tem chưa hợp lệ (mỗi lần tối đa 500 tem).", "err");
    const used = [...Q.S.boxes.keys()].filter(x => x >= a && x < a + n); if (used.length) return st("jP", `Số ${used.slice(0, 5).join(", ")}${used.length > 5 ? "…" : ""} đã dùng rồi, chọn số bắt đầu khác.`, "err");
    if ((Q.job.printedTo || 0) >= a && !confirm(`Tem tới số ${Q.job.printedTo} đã in rồi. In lại từ ${a}? Hai thùng dán trùng số sẽ bị chặn khi quét.`)) return;
    const [w, h] = $("jSize").value.split("x").map(Number); st("jP", "Đang tạo PDF…"); const blob = await N.makePdf(Array.from({ length:n }, (_, i) => numPage(a + i, w, h)), 8, `Tem so thung ${a}-${a+n-1}`);
    N.download(blob, `Tem_so_thung_${Q.job.ord}_${a}-${a+n-1}.pdf`); await call("jobset", { id:Q.job.id, printedTo:a+n-1 }); await reload(); $("jF").value = a + n; st("jP", `Đã tải tem số ${a} đến ${a+n-1}.`, "ok"); });
  run("jPD", "jP", () => printBoxes(waiting().map(b => b.no)));
  $("jCd").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { st("jCs", "Đang đọc…"); const hd = N.findHeader(await N.readBook(f), { code:[/^(ma vach|barcode|条码|商品条码|ean|upc|ma quet)$/, /vach|barcode|条码/], sku:DEF.sku }, m => m.code != null && m.sku != null ? 1 : 0); if (!hd) throw new Error("không thấy 2 cột mã vạch và SKU");
      const have = new Set(Q.lines.map(l => D.clean(l.sku))), codes = {}, dup = new Set(); let skip = 0; for (const r of hd.sh.rows.slice(hd.r + 1)){ const c = D.clean(r[hd.m.code]), s = D.clean(r[hd.m.sku]); if (!c || !s) continue; if (!have.has(s)){ skip++; continue; } if (codes[c] && codes[c] !== s) dup.add(c); codes[c] = s; }
      if (dup.size) throw new Error(`mã vạch ${[...dup].slice(0, 3).join(", ")} ứng với nhiều SKU`); if (!Object.keys(codes).length) throw new Error("không có SKU nào thuộc đợt này");
      await call("jobset", { id:Q.job.id, codes }); await reload(); st("jCs", `Đã lưu ${nf(Object.keys(codes).length)} mã vạch.` + (skip ? ` Bỏ qua ${nf(skip)} dòng không thuộc đợt này.` : ""), "ok"); } catch(x){ st("jCs", "Chưa lưu được: " + x.message + ".", "err"); } };
}
/* ---------- Thời gian làm ----------
   Tính từ lúc mở thùng tới lúc đóng xong, trừ giờ nghỉ (giờ Việt Nam). Cộng theo từng đoạn giữa hai lần thao tác trong cùng ngày, nên thùng để qua đêm không bị tính cả đêm. */
const BREAKS = [[585, 600], [720, 780], [900, 915]], MIN = 6e4, DAY = 864e5, VN = 7 * 36e5;   // 9:45–10:00, 12:00–13:00, 15:00–15:15
const span = (a, b) => { const x = a + VN, y = b + VN, d = Math.floor(x / DAY); if (!(y > x) || Math.floor(y / DAY) !== d) return { ms:0, off:0 }; const off = BREAKS.reduce((s, [p, q]) => s + Math.max(0, Math.min(y, d * DAY + q * MIN) - Math.max(x, d * DAY + p * MIN)), 0); return { ms:y - x - off, off }; };
function times(){
  const box = new Map(), cur = new Map(), run = new Map(), add = (o, t) => { const k = span(o.last, t); o.b.ms += k.ms; o.b.off += k.off; o.last = Math.max(o.last, t); };
  for (const e of Q.evs){ const t = Date.parse(e.at);
    if (e.type === "open" || e.type === "reopen"){ const u = Q.S.boxes.get(e.box)?.user; if (!u) continue; if (!box.has(e.box)) box.set(e.box, { user:u, ms:0, off:0 }); const o = { b:box.get(e.box), user:u, from:t, last:t, to:null }; cur.set(e.box, o); (run.get(u) || run.set(u, []).get(u)).push(o); }
    else if (e.type === "close"){ const o = cur.get(e.box); if (o){ add(o, t); o.to = t; cur.delete(e.box); } }
    else if (e.type !== "print"){ const o = e.box != null ? cur.get(e.box) : [...cur.values()].find(x => x.user === e.user); if (o) add(o, t); } }
  for (const o of cur.values()) add(o, Date.now());
  const who = new Map(); for (const [u, l] of run){ let wait = 0; for (let i = 1; i < l.length; i++) if (l[i - 1].to) wait += span(l[i - 1].to, l[i].from).ms; who.set(u, { from:l[0].from, wait }); }
  return { box, who };
}
const dur = ms => { const m = Math.round(ms / MIN); return m < 1 ? "dưới 1 phút" : m < 60 ? m + " phút" : Math.floor(m / 60) + " giờ" + (m % 60 ? " " + m % 60 + " phút" : ""); };
const today = t => new Date(t).toDateString() === new Date().toDateString() ? hm(t) : dhm(t);
/* Một dòng cho mỗi người đã mở thùng trong đợt này */
function people(T){
  return [...T.who].map(([u, w]) => { const bs = [...Q.S.boxes.values()].filter(b => b.user === u), dn = bs.filter(b => b.status === "done"), ms = dn.reduce((a, b) => a + (T.box.get(b.no)?.ms || 0), 0), pcs = dn.reduce((a, b) => a + b.total, 0), o = bs.find(b => b.status === "open");
    return { user:u, name:name(u), from:w.from, wait:w.wait, n:dn.length, pcs, ms, avg: dn.length ? ms / dn.length : null, rate: ms >= MIN ? Math.round(pcs / ms * 36e5) : null, open:o ? { no:o.no, ms:T.box.get(o.no).ms } : null }; }).sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric:true }));
}
const took = x => !x ? "—" : `<b>${dur(x.ms)}</b>${x.off >= MIN ? `<div class="muted" style="font-size:12px">đã trừ ${dur(x.off)} nghỉ</div>` : ""}`;
function pTime(){
  if (!$("jTm")) return; const T = times();
  $("jTm").innerHTML = people(T).map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${today(p.from)}</td><td class="r">${p.n}</td><td class="r">${nf(p.pcs)}</td><td class="r"><b>${p.n ? dur(p.ms) : "—"}</b></td><td class="r">${p.avg == null ? "—" : dur(p.avg)}</td><td class="r"><b>${p.rate == null ? "—" : nf(p.rate)}</b></td><td class="r">${p.wait >= MIN / 2 ? dur(p.wait) : "—"}</td><td>${p.open ? `Thùng ${p.open.no} · ${dur(p.open.ms)}` : "—"}</td></tr>`).join("") || `<tr><td colspan="9" class="muted">Chưa có ai mở thùng.</td></tr>`;
  for (const c of $("jBox").querySelectorAll("[data-tm]")) c.innerHTML = took(T.box.get(+c.dataset.tm));
}
const nextNo = () => Math.max(Q.job.start, (Q.job.printedTo || 0) + 1, ...[...Q.S.boxes.keys()].map(n => n + 1));   // giống cách máy chủ cấp số
const waiting = () => [...Q.S.boxes.values()].filter(b => b.status === "done" && b.user && !b.printed).sort((a, b) => a.no - b.no);
const boxesDone = () => [...Q.S.boxes.values()].filter(b => b.status === "done");

function paint(){
  if (!Q.job || !$("jStat")) return; const S = Q.S, J = Q.job, ls = [...S.lines.values()], bs = [...S.boxes.values()], sys = ls.reduce((a, l) => a + l.qty, 0), dn = boxesDone(), opn = bs.filter(b => b.status === "open"), sum = a => a.reduce((x, b) => x + b.total, 0);
  const diff = ls.filter(l => (l.short || l.got > l.qty) && l.got !== l.qty), rest = ls.reduce((a, l) => a + D.left(l), 0), net = diff.reduce((a, l) => a + l.got - l.qty, 0);
  $("jStat").innerHTML = [[`${nf(sum(dn))} / ${nf(sys)}`, "cái trong thùng đã xong"], [nf(dn.length), "thùng đã xong"], [nf(opn.length), `thùng đang mở (${nf(sum(opn))} cái)`], [nf(rest), "cái chưa lấy"], [(net > 0 ? "+" : "") + nf(net), "lệch so với hệ thống", net || diff.length]].map(x => `<div><b${x[2] ? ' style="color:var(--danger)"' : ""}>${x[0]}</b><span>${x[1]}</span></div>`).join("");
  $("jEnd").textContent = J.status === "mo" ? "Kết thúc đợt" : "Mở lại đợt"; const w = waiting().length; $("jPD").textContent = `⬇ Tải PDF ${w} tem đang chờ`; $("jNx").textContent = `Thùng mở tiếp theo: số ${nextNo()}.`; $("jPD").disabled = !w;
  const last = new Map(); for (const e of Q.evs) if (e.user) last.set(e.user, e.at);
  const zs = J.zones || {}, zOf = u => Object.keys(zs).filter(z => zs[z].includes(u)).sort(cmp), nv = Q.users.filter(u => (u.role === "nv" && u.active) || bs.some(b => b.user === u.id));
  $("jWho").innerHTML = nv.map(u => { const b = bs.filter(x => x.user === u.id), d = b.filter(x => x.status === "done"), o = b.find(x => x.status === "open"); return `<tr><td><b>${esc(u.name)}</b></td><td>${esc(zOf(u.id).join(", ")) || "—"}</td><td class="r">${d.length}</td><td class="r"><b>${nf(sum(d))}</b></td><td>${o ? `Thùng ${o.no} · ${nf(o.total)} cái` : "—"}</td><td>${last.has(u.id) ? hm(last.get(u.id)) : "—"}</td><td>${u.active ? `<button class="btn sm" data-pin="${esc(u.id)}">Đổi PIN</button>` : `<span class="muted">đã khóa</span>`}</td></tr>`; }).join("") || `<tr><td colspan="7" class="muted">Chưa có nhân viên.</td></tr>`;
  showStaff(); bindUsers(active());
  const Z = new Map(); for (const l of ls){ const z = Z.get(l.zone) || { n:0, t:0, q:0 }; z.t++; if (!D.isDone(l)){ z.n++; z.q += D.left(l); } Z.set(l.zone, z); }
  const act = Q.users.filter(u => u.role === "nv" && u.active);
  $("jZone").innerHTML = [...Z].sort((a, b) => cmp(a[0], b[0])).map(([z, x]) => `<tr><td><b>${esc(z)}</b></td><td class="r">${x.n} / ${x.t}</td><td class="r">${nf(x.q)}</td><td><div class="row" style="flex-wrap:wrap;gap:6px">${act.map(u => `<button class="nxchip" data-z="${esc(z)}" data-u="${esc(u.id)}" aria-pressed="${(zs[z] || []).includes(u.id)}">${esc(u.name)}</button>`).join("")}</div></td></tr>`).join("");
  for (const b of $("jZone").querySelectorAll("[data-z]")) b.onclick = async () => { const n = JSON.parse(JSON.stringify(Q.job.zones || {})), a = n[b.dataset.z] || []; n[b.dataset.z] = a.includes(b.dataset.u) ? a.filter(x => x !== b.dataset.u) : [...a, b.dataset.u]; Q.job.zones = n; paint(); clearTimeout(Q.zt); Q.zt = setTimeout(async () => { try { await call("jobset", { id:Q.job.id, zones:Q.job.zones }); st("jSt", "Đã lưu chia dãy.", "ok"); } catch(e){ st("jSt", "Chưa lưu được chia dãy: " + e.message, "err"); await reload().catch(() => {}); } }, 500); };
  const iss = [...S.issues.values()].filter(i => !i.settled); $("jIsC").hidden = !iss.length;
  $("jIs").innerHTML = iss.map(i => `<tr><td><b>${esc(i.loc)}</b></td><td>${esc(i.code)}</td><td>${esc(name(i.user))} · ${hm(i.at)}</td><td class="r"><button class="btn sm" data-ok="${i.uid}">Cho lấy ở kệ này</button> <button class="btn sm" data-no="${i.uid}">Đã trả về kệ đúng</button></td></tr>`).join("");
  for (const b of $("jIs").querySelectorAll("button")) b.onclick = async () => { const i = S.issues.get(b.dataset.ok || b.dataset.no); b.disabled = true; try { if (b.dataset.ok){ const near = ls.find(l => D.shelves(l.loc).includes(i.loc)); await call("line", { job:J.id, loc:i.loc, sku:i.code, zone: near ? near.zone : i.loc.split("-")[0] }); } await op({ type:"settle", ref:i.uid, note: b.dataset.ok ? "cho lấy" : "trả kệ" }); await reload(); } catch(e){ st("jSt", e.message, "err"); b.disabled = false; } };
  $("jDf").innerHTML = diff.sort((a, b) => cmp(a.loc, b.loc)).map(l => `<tr><td><b>${esc(l.loc)}</b></td><td>${esc(l.sku)}</td><td class="r">${nf(l.qty)}</td><td class="r">${nf(l.got)}</td><td class="r"><b style="color:var(--danger)">${l.got > l.qty ? "+" : ""}${nf(l.got - l.qty)}</b></td><td>${esc([...new Set([...l.by, ...(l.short ? [l.short.user] : [])])].map(name).join(", "))}</td><td class="r">${l.short ? `<button class="btn sm" data-re="${l.id}">Đếm lại</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">Chưa có chỗ nào lệch.</td></tr>`;
  for (const b of $("jDf").querySelectorAll("[data-re]")) b.onclick = () => op({ type:"unshort", line:+b.dataset.re }).catch(e => st("jSt", e.message, "err"));
  $("jLgC").hidden = !S.log.length; $("jLg").innerHTML = S.log.slice().reverse().map(e => `<tr><td>${dhm(e.at)}</td><td><b>${esc(name(e.user))}</b></td><td>${e.type === "reopen" ? `mở lại thùng ${e.box}${e.note ? ": " + esc(e.note) : ""}` : `bỏ ${nf(-e.qty)} cái ${esc(S.lines.get(e.line)?.sku)} ra khỏi thùng ${e.box}`}</td></tr>`).join("");
  pBox();
}
function pBox(){
  const S = Q.S, q = N.norm(Q.q), bs = [...S.boxes.values()].sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || String(b.closed || b.opened).localeCompare(String(a.closed || a.opened)) || b.no - a.no).filter(b => !q || String(b.no) === q || N.norm(b.user ? name(b.user) : "").includes(q) || (/[a-z]/.test(q) && D.boxItems(S, b).some(x => N.norm(x.sku).includes(q))));
  $("jBox").innerHTML = bs.slice(0, 200).map(b => `<tr><td><b style="font-size:16px">${b.no}</b></td><td>${esc(name(b.user))}</td><td>${b.user ? today(b.opened) : "—"}</td><td>${b.status === "open" ? "Đang đóng" : b.user ? today(b.closed) : "—"}</td><td class="r" style="white-space:nowrap" ${b.user ? `data-tm="${b.no}"` : ""}>—</td><td>${D.boxItems(S, b).map(x => `<span title="Kệ ${esc(x.locs.join(", "))}">${esc(x.sku)} <b>×${nf(x.qty)}</b></span>`).join(" · ") || "—"}</td><td class="r"><b>${nf(b.total)}</b></td><td class="r" style="white-space:nowrap">${b.status === "done" ? `<button class="btn sm" data-pr="${b.no}">${b.printed ? "In lại" : "In tem"}</button>${b.user ? ` <button class="btn sm" data-ro="${b.no}">Mở lại</button>` : ""}` : ""}</td></tr>`).join("") + (bs.length > 200 ? `<tr><td colspan="8" class="muted">Còn ${bs.length - 200} thùng, tìm theo số thùng hoặc SKU để xem.</td></tr>` : "") || `<tr><td colspan="8" class="muted">Không có thùng nào.</td></tr>`;
  pTime();
  for (const b of $("jBox").querySelectorAll("[data-pr]")) b.onclick = () => printBoxes([+b.dataset.pr]).catch(e => st("jP", e.message, "err"));
  for (const b of $("jBox").querySelectorAll("[data-ro]")) b.onclick = async () => { const n = +b.dataset.ro, why = prompt(`Mở lại thùng ${n} cho ${name(Q.S.boxes.get(n).user)} sửa. Lý do?`); if (why == null) return; try { await op({ type:"reopen", box:n, note:why }); st("jSt", `Đã mở lại thùng ${n}. Sửa xong đóng lại thì tem mới tự in, nhớ bóc tem cũ.`, "ok"); } catch(e){ st("jSt", "Chưa mở lại được: " + e.message, "err"); } };
}
async function printBoxes(nos){
  if (!nos.length) return; const [w, h] = $("jSize").value.split("x").map(Number), J = Q.job, O = { cust:J.cust, custN:J.custN, total:null, code:n => D.boxCode(J, n) };
  st("jP", "Đang tạo PDF…"); const pages = nos.flatMap(n => { const b = Q.S.boxes.get(n); return N.labelPages(O, { n, pcs:b.total, items:D.boxItems(Q.S, b).map(x => ({ sku:x.sku, qty:x.qty })), who: b.user ? `${name(b.user)} · ${hm(b.closed)}` : "" }, w, h, true); });
  const blob = await N.makePdf(pages, 16, "Tem thung " + J.ord, (i, n) => st("jP", `Đang tạo PDF… ${i}/${n}`)); N.download(blob, `Tem_${J.ord}_${nos.length === 1 ? "thung_" + nos[0] : nos.length + "_thung"}.pdf`);
  await op({ type:"print", boxes:nos }); st("jP", `Đã tải tem của ${nos.length} thùng (${pages.length} trang).`, "ok");
}
/* Tem số thùng: số thật to + mã vạch cùng mã với tem chi tiết */
function numPage(no, W, H){
  const code = D.boxCode(Q.job, no), mods = N.code128(code), nm = [...mods].reduce((a, c) => a + +c, 0); let mw = Math.floor((W - 10) / nm * 8) / 8; if (mw < .25) mw = (W - 10) / nm;
  const bh = H * .2, by = H - bh - 11, bars = []; let x = (W - nm * mw) / 2; [...mods].forEach((c, i) => { if (i % 2 === 0) bars.push([x, by, +c * mw, bh]); x += +c * mw; });
  return { w:W, h:H, bars, draw: g => { const t = (s, y, px, b) => { g.font = N.font(px, b, N.F_LABEL); const k = Math.min(1, (W - 6) / g.measureText(s).width); g.font = N.font(px * k, b, N.F_LABEL); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(s, W/2, y); }; const big = Math.min(H * .42, W * .42);
    t("THÙNG", 11, 7, true); t(String(no), 12 + (by - 14) / 2 + big * .36, big, true); t(code, H - 5, 5, true); } };
}
async function excel(btn){
  const S = Q.S, J = Q.job, bs = [...S.boxes.values()].sort((a, b) => a.no - b.no), t = (n, c) => ({ title:[0], sub:[1], head:[2], total:[n], ...c }), sub = `${J.cust}${J.custN ? "-" + J.custN : ""} · ${J.ord} · xuất lúc ${dhm(new Date())}`;
  const A = [["DANH SÁCH THÙNG"], [sub], ["Số thùng", "Mã thùng", "SKU", "Số lượng", "Tổng cả thùng", "Mã kệ", "Người đóng", "Xong lúc"]]; let sum = 0;
  for (const b of bs) D.boxItems(S, b).forEach((x, i) => { A.push([b.no, D.boxCode(J, b.no), x.sku, x.qty, i ? "" : b.total, x.locs.join("; "), name(b.user), b.status === "open" ? "Đang đóng" : b.user ? dhm(b.closed) : ""]); sum += x.qty; }); A.push(["Cộng", "", "", sum, "", "", "", ""]);
  const ls = [...S.lines.values()], B = [["HÀNG CHƯA LẤY"], [sub], ["Mã kệ", "SKU", "Hệ thống", "Đã lấy", "Còn lại"]]; let r = 0; for (const l of ls) if (!D.isDone(l)){ B.push([l.loc, l.sku, l.qty, l.got, D.left(l)]); r += D.left(l); } B.push(["Cộng", "", "", "", r]);
  const C = [["ĐẾM LỆCH SO VỚI HỆ THỐNG"], [sub], ["Mã kệ", "SKU", "Hệ thống", "Thực tế", "Lệch", "Người lấy"]]; let d = 0; for (const l of ls) if ((l.short || l.got > l.qty) && l.got !== l.qty){ C.push([l.loc, l.sku, l.qty, l.got, l.got - l.qty, [...new Set([...l.by, ...(l.short ? [l.short.user] : [])])].map(name).join(", ")]); d += l.got - l.qty; } C.push(["Cộng", "", "", "", d, ""]);
  const G = [["THỜI GIAN LÀM CỦA TỪNG NGƯỜI"], [sub + " · đã trừ giờ nghỉ 9:45–10:00, 12:00–13:00, 15:00–15:15"], ["Người", "Bắt đầu", "Thùng xong", "Số cái", "Thời gian đóng (phút)", "TB một thùng (phút)", "Cái mỗi giờ", "Chờ giữa các thùng (phút)", "Đang đóng"]], ps = people(times()), m = x => x == null ? "" : Math.round(x / MIN * 10) / 10;
  for (const p of ps) G.push([p.name, dhm(p.from), p.n, p.pcs, m(p.ms), m(p.avg), p.rate ?? "", m(p.wait), p.open ? "Thùng " + p.open.no : ""]); const gm = ps.reduce((a, p) => a + p.ms, 0); G.push(["Cộng", "", ps.reduce((a, p) => a + p.n, 0), ps.reduce((a, p) => a + p.pcs, 0), m(gm), "", "", "", ""]);
  await window.KhoExport.save(`Dong_thung_${J.ord}.xlsx`, [{ name:"Theo thùng", rows:A, cols:[10, 32, 18, 11, 13, 30, 22, 14], layout:t(A.length - 1) }, { name:"Chưa lấy", rows:B, cols:[28, 18, 11, 11, 11], layout:t(B.length - 1) }, { name:"Đếm lệch", rows:C, cols:[28, 18, 11, 11, 11, 26], layout:t(C.length - 1) }, { name:"Thời gian", rows:G, cols:[26, 15, 12, 10, 22, 20, 12, 26, 14], layout:t(G.length - 1) }], $("jSt"), btn);
}

let begun = false; const begin = async () => { if (begun || document.getElementById("app").dataset.tab !== "dong") return; begun = true; if (!Q.token) return vLogin(); try { await home(); } catch(e){ if (e.status !== 401){ V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; begun = false; } } };
new MutationObserver(begin).observe(document.getElementById("app"), { attributes:true, attributeFilter:["data-tab"] }); begin();
})();
