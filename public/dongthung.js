/* Tab "Đóng thùng" và tab "Thẻ nhân viên" ở /nx/ (quản lý): tạo đợt xuất từ file, xem ai đang làm mã nào, theo dõi ai đóng thùng nào, in tem, xuất Excel.
   Nhân viên dùng trang /dong-thung/ trên PDA. Máy chủ: lib/dongthung.js. Cách cộng dồn: /dongthung-chung.js. */
(() => {
if (location.pathname.split("/")[1] !== "nx" || !document.getElementById("dtView") || !window.NX || window.TRAM) return;
const $ = id => document.getElementById(id), N = window.NX, D = window.DT, T = window.TRAMIN, V = $("dtView"), TV = $("theView");   // TV: tab Thẻ nhân viên
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const nf = n => (Number(n) || 0).toLocaleString("vi-VN"), cmp = (a, b) => a.localeCompare(b, "en", { numeric:true });
const hm = t => new Date(t).toLocaleTimeString("vi-VN", { hour:"2-digit", minute:"2-digit" }), dhm = t => hm(t) + " " + new Date(t).toLocaleDateString("vi-VN", { day:"2-digit", month:"2-digit" });
const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
const st = (id, t, c) => { const e = $(id); if (e){ e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); } };
const Q = { token:null, me:null, jobs:[], job:null, lines:[], users:[], evs:[], seq:0, S:null, src:null, pins:[], cards:[], view:"td", q:"", tmp:uid(), open:new Set(), ros:null, staffOpen:null, pick:new Set(), known:new Set(), wide:new Set(), tick:new Set(), rm:new Set(), to:new Set(), split:null, aq:"", af:"", nf:"", tf:"" };
try { Q.token = localStorage.getItem("dt-ql"); } catch(_){}
const keep = t => { Q.token = t; try { t ? localStorage.setItem("dt-ql", t) : localStorage.removeItem("dt-ql"); } catch(_){} wire.kick(); };

async function call(act, body){
  let r; try { r = await fetch("/api/nx/pack/" + act, { method: body ? "POST" : "GET", cache:"no-store", headers:{ "content-type":"application/json", "x-pack-token":Q.token || "" }, body: body ? JSON.stringify(body) : undefined }); }
  catch(_){ throw new Error("không có mạng"); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j){ const e = new Error(j?.error?.message || "máy chủ báo lỗi " + r.status); e.status = r.status; e.code = j?.error?.code; if (r.status === 401 && Q.token){ keep(null); Q.job = null; vLogin("Hết phiên, đăng nhập lại."); if (TV.innerHTML) vThe("Hết phiên, đăng nhập lại."); } throw e; }
  return j;
}
const name = id => id ? Q.users.find(u => u.id === id)?.name || "?" : "Chưa rõ (file cũ)";
/* Hàng thừa do gõ nhầm số: bỏ ra khỏi số đếm, lấy lại được ở ngay dưới bảng */
const fixText = f => f.a === "xe" ? `Kiện ${f.no}: xe ${f.k} → <b>${f.to ? "xe " + f.to : "bỏ khỏi xe"}</b>` : `Kiện ${f.no}: ${[...(f.sku || []).map(([s, a, q]) => `${esc(s)} ${nf(a)} → <b>${nf(q)}</b> cái`), ...(f.dim ? [`kích thước ${f.dim[0] ? D.dimText(f.dim[0]) : "chưa có"} → <b>${D.dimText(f.dim[1])}</b>`] : [])].join(", ")}`;   // sửa sau khi xuất
const missLog = e => { const x = Q.S.extras.get(e.ref); return `${e.note === D.MISS ? "bỏ số gõ nhầm" : "lấy lại số đã bỏ"}: thừa ${nf(x.qty)} cái ${esc(x.sku)}, kệ ${esc(x.loc)}`; };
async function miss(b){
  const x = Q.S.extras.get(b.dataset.xm), back = !!b.dataset.back, w = D.withExtra(Q.S, x); b.disabled = true;
  try { await op({ type:"settle", ref:x.uid, note:back ? D.BACK : D.MISS }); st("jSt", back ? `Đã lấy lại số thừa ${nf(x.qty)} của mã ${x.sku}.` : `Đã bỏ số thừa ${nf(x.qty)} của mã ${x.sku}.${w.length ? ` Đếm lại thùng ${w.map(y => y[0]).join(", ")}, sai thì quét tem thùng bằng PDA rồi bấm Thêm / bớt hàng.` : ""}`, "ok"); }
  catch(e){ st("jSt", e.message, "err"); if (b.isConnected) b.disabled = false; }
}
const op = async o => { const j = await call("op", { uid:uid(), job:Q.job.id, after:Q.seq, ...o }); take(j); paint(); };
const take = j => { for (const e of j.ev) if (e.seq > Q.seq){ Q.evs.push(e); Q.seq = e.seq; } Q.S = D.fold(Q.lines, Q.evs); };
/* Bấm nút: khóa nút trong lúc chạy, báo lỗi vào dòng trạng thái */
const run = (id, stId, fn) => { const b = $(id); if (!b) return; const h = b.onclick = async () => { b.disabled = true; try { await fn(b); } catch(e){ st(stId, "Không làm được: " + e.message, "err"); } if (b.isConnected && b.onclick === h) b.disabled = false; }; };   // nút đã được vẽ lại trong lúc chạy thì giữ trạng thái mới

const HOST = /(^|\.)khohn\.pages\.dev$/.test(location.hostname) ? "https://khohn.pages.dev" : location.origin;

/* ---------- Đăng nhập ---------- */
async function vLogin(msg){
  V.innerHTML = `<div class="card"><h2>Đóng thùng bằng PDA</h2><div class="status" id="dlSt">Đang tải…</div></div>`;
  let w; try { w = await call("who"); } catch(e){ st("dlSt", "Chưa dùng được: " + e.message, "err"); return; }
  const ql = w.users.filter(u => u.role === "ql");
  V.innerHTML = `<div class="card"><h2>Đóng thùng bằng PDA</h2><div class="muted" style="font-size:13px">${w.setup ? "Lần đầu dùng: đặt tên và mã PIN cho quản lý. Mã này xem được toàn bộ đợt xuất và mở lại thùng, chỉ đưa cho người quản lý." : "Phần này dành cho quản lý."}</div>
    <form class="nxopts" id="dlF">${w.setup ? `<label>Tên quản lý<input type="text" id="dlN" required maxlength="60"></label>` : `<label>Quản lý<select id="dlU">${ql.map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label>`}
    <label>Mã PIN (4–6 số)<input type="password" id="dlP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">${w.setup ? "Tạo quản lý" : "Vào"}</button></form><div class="status" id="dlSt" role="status"></div></div>`;
  if (msg) st("dlSt", msg); if (T.R.on) V.firstElementChild.insertAdjacentHTML("beforeend", `<div class="muted" style="font-size:13px">Máy này vẫn đang in tem thùng.</div>`);
  $("dlF").onsubmit = async e => { e.preventDefault(); try { const j = await call(w.setup ? "setup" : "login", w.setup ? { name:$("dlN").value, pin:$("dlP").value } : { user:$("dlU").value, pin:$("dlP").value }); keep(j.token); Q.me = j.me; await enter(); } catch(x){ st("dlSt", x.message, "err"); } };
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
/* Vẽ danh sách đánh dấu và nhóm đã có PIN. Trạng thái đánh dấu nằm ở Q.pick, nên vẽ lại không mất. */
function drawStaff(all){
  if (!$("dRos")) return; const has = new Map(all.map(u => [key(u.name), u])), ros = Q.ros || [], free = ros.flatMap(a => a.list).filter(p => !has.has(key(p.name))), okAll = Q.ros && !ros.some(a => a.err), inRos = new Set(ros.flatMap(a => a.list.map(p => key(p.name))));
  $("dRos").innerHTML = !Q.ros ? `<div class="status">Đang đọc danh sách…</div>` : ros.map(a => { const more = a.site !== "nx" && !Q.wide.has(a.site) && a.list.length > 6, l = more ? a.list.slice(0, 6) : a.list;
    return `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:10px"><div class="row" style="flex-wrap:wrap"><b>${a.label} (${a.list.length})</b>${a.list.some(p => !has.has(key(p.name)) && p.off !== "full") ? `<button class="btn sm" data-all="${a.site}">${a.old ? "Chọn hết" : "Chọn hết người đi làm hôm nay"}</button>` : ""}</div>
      ${a.err ? `<div class="status err">Chưa đọc được danh sách khu này, bấm “Đọc lại danh sách”.</div>` : a.old && a.list.length ? `<div class="muted" style="font-size:13px">Tuần này chưa xếp lịch, đang lấy danh sách nhân viên chung nên chưa biết ai nghỉ.</div>` : !a.list.length ? `<div class="muted" style="font-size:13px">Chưa có ai trong lịch tuần.</div>` : ""}
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:0 18px;margin-top:4px">${l.map(p => { const k = key(p.name), u = has.get(k); return `<div style="display:flex;align-items:center;gap:8px"><label style="display:flex;align-items:center;gap:8px;font-size:14px;padding:6px 0;color:var(--ink);flex:1;min-width:0"><input type="checkbox" data-k="${esc(k)}" style="width:18px;height:18px;flex:none" ${u ? "checked disabled" : Q.pick.has(k) ? "checked" : ""}><span>${esc(p.name)}</span>${u ? `<span style="color:var(--mint-ink);font-size:12px;font-weight:700">${u.role === "ql" ? "quản lý" : "đã thêm"}</span>` : p.off ? `<span class="muted" style="font-size:12px">${OFF[p.off]}</span>` : ""}</label>${u && u.role === "nv" ? `<button class="btn sm danger" data-off="${esc(u.id)}" aria-label="Xóa ${esc(u.name)}">Xóa</button>` : ""}</div>`; }).join("")}</div>
      ${more ? `<button class="btn sm" data-wide="${a.site}" style="margin-top:6px">Xem thêm ${a.list.length - 6} người${n(a.list.slice(6))}</button>` : ""}</div>`; }).join("");
  function n(l){ const c = l.filter(p => Q.pick.has(key(p.name)) && !has.has(key(p.name))).length; return c ? ` (${c} đã chọn)` : ""; }
  const us = all.filter(u => u.role === "nv" || u.role === "ql").sort((a, b) => (a.role === "ql") - (b.role === "ql")), nvs = us.filter(u => u.role === "nv"), sel = () => free.filter(p => Q.pick.has(key(p.name))), go = () => { const c = sel().length; $("dGo").disabled = !c; $("dGo").textContent = c ? `Thêm ${c} người đã chọn` : "Thêm người đã chọn"; };
  for (const x of [...Q.rm]) if (!nvs.some(u => u.id === x)) Q.rm.delete(x);
  const no = us.filter(u => !u.card), lost = us.filter(u => u.card && !u.see), see = us.filter(u => u.see).length;
  $("dHas").innerHTML = us.length ? `${no.length || lost.length ? `<div class="row" style="flex-wrap:wrap;margin-bottom:8px">${no.length ? `<button class="btn primary" id="dCa">Tạo thẻ cho ${no.length} người chưa có thẻ</button>` : ""}${lost.length ? `<button class="btn primary" id="dLo">Tạo lại ${lost.length} thẻ cũ</button><span class="muted" style="font-size:13px">Thẻ tạo trước đây không mở lại được, tạo lại một lần là xem được mãi.</span>` : ""}</div>` : ""}<div class="row" style="margin-bottom:8px" id="dRmW" ${Q.rm.size ? "" : "hidden"}><button class="btn danger" id="dRm"></button></div>
    <div class="tblwrap" id="thB"><table><thead><tr><th style="width:30px"><input type="checkbox" id="dRmA" aria-label="Chọn hết nhân viên" style="width:18px;height:18px"></th><th>Người</th><th>Vai trò</th><th>Thẻ</th><th></th></tr></thead><tbody>${us.map(u => `<tr data-nv="${esc(u.id)}" data-t="${esc(N.norm(u.name))}" data-r="${u.role}" data-c="${u.card ? 1 : 0}"><td>${u.role === "ql" ? "" : `<input type="checkbox" data-rm="${esc(u.id)}" aria-label="Chọn ${esc(u.name)}" ${Q.rm.has(u.id) ? "checked" : ""} style="width:18px;height:18px">`}</td><td><b>${esc(u.name)}</b>${u.role === "nv" && okAll && !inRos.has(key(u.name)) ? `<div style="font-size:12px;color:var(--danger)">không có trong lịch tuần</div>` : ""}</td><td class="muted">${u.role === "ql" ? "Quản lý" : "Nhân viên"}</td><td><span class="the${u.see ? "" : " no"}">${u.see ? "Đã có thẻ" : u.card ? "Thẻ cũ" : "Chưa có thẻ"}</span></td><td class="r"><div class="dtact" style="--w:104px 88px 62px">${u.see ? `<button class="btn sm dtsee" data-see="${esc(u.id)}">Xem thẻ</button>` : `<button class="btn sm" data-card="${esc(u.id)}">${u.card ? "Tạo lại thẻ" : "Tạo thẻ"}</button>`}<button class="btn sm" data-pin="${esc(u.id)}">Đổi PIN</button>${u.role === "ql" ? "<span></span>" : `<button class="btn sm danger" data-off="${esc(u.id)}" aria-label="Xóa ${esc(u.name)}">Xóa</button>`}</div></td></tr>`).join("")}</tbody></table><div class="muted" id="thK" style="padding:12px" hidden>Không có ai.</div></div>` : "";
  const shown = () => nvs.filter(u => !$("dHas").querySelector(`[data-nv="${CSS.escape(u.id)}"]`)?.hidden);   // tick hết chỉ tính những người đang hiện
  const rmN = () => { $("dRmW").hidden = !Q.rm.size; $("dRm").textContent = `Xóa ${Q.rm.size} người đã chọn`; $("dRmA").checked = shown().length > 0 && Q.rm.size === shown().length; };
  if (us.length){ rmN(); run("dRm", "dUs", () => dropUsers(nvs.filter(u => Q.rm.has(u.id)))); $("dRmA").onchange = () => { Q.rm = new Set($("dRmA").checked ? shown().map(u => u.id) : []); for (const c of $("dHas").querySelectorAll("[data-rm]")) c.checked = Q.rm.has(c.dataset.rm); rmN(); };
    for (const c of $("dHas").querySelectorAll("[data-rm]")) c.onchange = () => { Q.rm[c.checked ? "add" : "delete"](c.dataset.rm); rmN(); }; }
  /* Tìm tên và lọc: dòng bị ẩn thì bỏ tích, để không xóa nhầm người không nhìn thấy */
  const loc = () => { const q = N.norm($("thQ").value), n = { "":0, nv:0, ql:0, no:0 }; let c = 0; for (const r of $("dHas").querySelectorAll("[data-nv]")){ const nh = ["", r.dataset.r, ...(r.dataset.c === "0" ? ["no"] : [])]; for (const k of nh) n[k]++; r.hidden = !(nh.includes(Q.tf) && r.dataset.t.includes(q)); if (r.hidden){ if (Q.rm.delete(r.dataset.nv)) r.querySelector("[data-rm]").checked = false; } else c++; }
    for (const b of $("thF").children){ b.setAttribute("aria-pressed", String(b.dataset.f === Q.tf)); b.lastElementChild.textContent = n[b.dataset.f]; } if (us.length){ $("thK").hidden = c > 0; rmN(); } };
  $("thQ").oninput = loc; for (const b of $("thF").children) b.onclick = () => { Q.tf = b.dataset.f; loc(); }; loc();
  run("dCa", "dUs", () => makeCards(no.map(u => u.id)));
  run("dLo", "dUs", async () => { if (confirm(`Tạo lại thẻ cho ${lost.length} người? Thẻ cũ đã in hết dùng và máy đang đăng nhập sẽ thoát.`)) await makeCards(lost.map(u => u.id)); });
  $("jAll").hidden = !see; $("jAll").textContent = `In tất cả ${see} thẻ`; run("jAll", "dUs", async () => { const [w, h] = sizeOf(); await T.print(cardPages((await call("cards")).cards, w, h)); st("dUs", "Đã gửi máy in.", "ok"); });
  go();
  for (const c of $("dRos").querySelectorAll("[data-k]")) c.onchange = () => { Q.pick[c.checked ? "add" : "delete"](c.dataset.k); go(); };
  for (const b of $("dRos").querySelectorAll("[data-wide]")) b.onclick = () => { Q.wide.add(b.dataset.wide); drawStaff(all); };
  for (const b of $("dRos").querySelectorAll("[data-all]")) b.onclick = () => { for (const p of ros.find(a => a.site === b.dataset.all).list) if (p.off !== "full") Q.pick.add(key(p.name)); Q.wide.add(b.dataset.all); drawStaff(all); };
  run("dGo", "dUs", () => addUsers(sel().map(p => p.name), "nv"));
  bindUsers(all); showStaff();
}
const PICKER = `<div id="dRos"></div>
      <div class="row" style="flex-wrap:wrap;margin-top:14px"><button class="btn primary" id="dGo" disabled>Thêm người đã chọn</button><button class="btn sm" id="dMore" aria-expanded="false" aria-controls="dForm">Thêm người ngoài danh sách</button></div>
      <div class="nxopts" id="dForm" hidden><label style="flex:1">Thêm người, mỗi dòng một tên<textarea id="dNew" rows="3" style="border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink);padding:6px 10px;font:inherit"></textarea></label><label>Vai trò<select id="dRole"><option value="nv">Nhân viên</option><option value="ql">Quản lý</option></select></label><button class="btn" id="dAdd">Thêm</button></div>`;
const mix = (a, b) => [...a.filter(x => !b.some(y => y.id === x.id)), ...b];   // cấp lại cho cùng một người thì chỉ giữ mã mới nhất
async function addUsers(names, role, extra){
  const j = await call("users", { names, role }), c = [...j.added, ...j.back.filter(u => !u.card)]; Q.pins = mix(Q.pins, j.added); if (j.added.length || j.back.length) Q.staffOpen = null; let er = "";
  if (c.length) try { await getCards(c.map(u => u.id)); } catch(e){ er = ` Chưa tạo được thẻ (${e.message}), bấm “Tạo thẻ” để thử lại.`; }
  await reload(); st("dUs", (extra ? extra + " " : "") + (j.added.length || !j.back.length && !j.up.length && !extra ? `Đã thêm ${j.added.length} người${extra ? " mới" : ""}.` : "") + (j.back.length ? ` Thêm lại ${j.back.length} người, dùng thẻ và mã PIN cũ.` : "") + (j.up.length ? ` ${j.up.join(", ")} giờ là quản lý, quét lại thẻ để vào.` : "") + (j.skipped && !extra ? ` ${j.skipped} tên đã có, bỏ qua.` : "") + er, er ? "err" : "ok"); if (j.added.length) $("jNew").scrollIntoView({ block:"center" });
}
async function getCards(ids){ const j = await call("card", { users:ids }); Q.cards = mix(Q.cards, j.cards); }
/* Cập nhật theo lịch hôm nay: ai đi làm thì vào danh sách (người cũ giữ thẻ), ai nghỉ hoặc không có trong lịch thì ra. Quản lý không bị đụng tới. */
async function rosterToday(){
  await readStaff(); const bad = Q.ros.filter(a => a.err || a.old); if (bad.length) throw new Error(`Chưa cập nhật được: ${bad.map(a => `${a.label} ${a.err ? "chưa đọc được lịch" : "tuần này chưa xếp lịch"}`).join(", ")}`);
  const cur = new Map(), old = new Map(), ros = new Map(); for (const u of Q.users) if (u.role === "ql" && u.active) cur.set(key(u.name), u); for (const u of Q.users) if (u.role === "nv" && u.active) cur.set(key(u.name), u); for (const u of Q.users) if (!u.active) old.set(key(u.name), u);
  for (const a of Q.ros) for (const p of a.list) ros.set(key(p.name), p); const G = { keep:[], back:[], add:[], out:[] }, note = p => p?.off ? ` <span class="muted">(${OFF[p.off].replace(" hôm nay", "").replace(" nay", "")})</span>` : "";
  for (const [k, p] of ros){ const u = cur.get(k); if (p.off === "full" || u?.role === "ql") continue; if (u) G.keep.push({ u, name:u.name, n:note(p) }); else if (old.has(k)) G.back.push({ name:p.name, n:note(p) }); else G.add.push({ name:p.name, n:note(p) }); }
  for (const u of cur.values()) if (u.role === "nv" && !G.keep.some(x => x.u === u)){ const p = ros.get(key(u.name)); G.out.push({ u, name:u.name, n: p ? note(p) : ` <span class="muted">(không có trong lịch)</span>` }); }
  const by = (a, b) => a.name.localeCompare(b.name, "vi"), T4 = [["keep", "Giữ, thẻ cũ", 1], ["back", "Thêm lại, dùng thẻ cũ", 1], ["add", "Thêm mới, in thẻ", 1], ["out", "Xóa khỏi danh sách", 0]]; for (const g in G) G[g].sort(by);
  document.getElementById("dtRos")?.remove(); const back = document.activeElement, o = document.createElement("div"); o.id = "dtRos"; o.className = "dtcard";
  o.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="rT" style="width:1080px;align-items:stretch;text-align:left"><h2 id="rT" style="font-size:20px">Cập nhật theo lịch hôm nay: <span id="rN"></span></h2><div class="muted" style="font-size:13px">Có dấu là vào danh sách, bỏ dấu là không. Quản lý không đổi.</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:12px;align-items:start">${T4.map(([g, t, on]) => `<div style="border:1px solid var(--line);border-radius:12px;padding:12px"><b>${t}</b> <span class="nxchip">${G[g].length}</span>${G[g].map((x, i) => `<label style="display:flex;gap:8px;align-items:center;padding:5px 0;font-size:14px;color:var(--ink)"><input type="checkbox" data-r="${g}.${i}" ${on ? "checked" : ""} style="width:18px;height:18px;flex:none"><span>${esc(x.name)}${x.n}</span></label>`).join("") || `<div class="muted" style="font-size:13px;margin-top:6px">Không có ai</div>`}</div>`).join("")}</div>
    <div class="row" style="justify-content:flex-start"><button class="btn primary" id="rG">Cập nhật danh sách</button><button class="btn" id="rX">Quay lại</button></div><div class="status" id="rS" role="status"></div></div>`;
  const shut = () => { o.remove(); document.removeEventListener("keydown", esc1); if (back?.isConnected) back.focus(); }, esc1 = e => { if (e.key === "Escape") shut(); }, pickd = (g, v) => G[g].filter((x, i) => o.querySelector(`[data-r="${g}.${i}"]`).checked === v), cnt = () => { $("rN").textContent = ["keep", "back", "add", "out"].reduce((a, g) => a + pickd(g, true).length, 0) + " người"; };
  document.body.appendChild(o); document.addEventListener("keydown", esc1); o.onclick = e => { if (e.target === o) shut(); }; o.onchange = cnt; cnt(); $("rX").onclick = shut; $("rG").focus();
  run("rG", "rS", async () => {
    const names = [...pickd("back", true), ...pickd("add", true)].map(x => x.name), out = [...pickd("keep", false), ...pickd("out", false)].map(x => x.u), j = out.length ? await call("off", { users:out.map(u => u.id) }) : { off:0, kept:[] }; for (const u of out) Q.pick.delete(key(u.name)); Q.rm.clear();
    const msg = "Đã cập nhật theo lịch hôm nay." + (j.off ? ` Xóa ${j.off} người.` : "") + (j.kept.length ? ` Chưa xóa ${j.kept.map(k => `${k.name} (đang mở thùng ${k.no})`).join(", ")}.` : ""); if (names.length) await addUsers(names, "nv", msg); else { await reload(); st("dUs", msg, "ok"); } shut(); });
}
async function makeCards(ids){ await getCards(ids); await reload(); $("jNew").scrollIntoView({ block:"center" }); }
/* Xóa nhân viên: thùng đã đóng vẫn giữ tên, mã đang giữ trả về chưa ai nhận; ai đang mở thùng thì máy chủ chưa cho xóa */
async function dropUsers(l){
  if (!l.length || !confirm(`Xóa ${l.length === 1 ? l[0].name : l.length + " người: " + l.map(u => u.name).join(", ")}?\n\nThẻ và mã PIN ngừng dùng, thêm lại thì dùng tiếp được. Thùng đã đóng vẫn giữ tên. Mã đang làm dở trả về “chưa ai nhận”.`)) return;
  const j = await call("off", { users:l.map(u => u.id) }); for (const u of l) if (!j.kept.some(k => k.name === u.name)) Q.pick.delete(key(u.name)); Q.rm.clear(); await reload();
  st("dUs", [j.off ? `Đã xóa ${j.off} người.` : "", j.kept.length ? `Chưa xóa được ${j.kept.map(k => `${k.name} (đang mở thùng ${k.no})`).join(", ")}: đóng xong thùng đó đã.` : ""].filter(Boolean).join(" ") || "Người này đã được xóa rồi.", j.kept.length ? "err" : "ok");
}
function bindUsers(all){
  for (const b of TV.querySelectorAll("[data-card]")) b.onclick = async () => { const u = all.find(x => x.id === b.dataset.card); if (u.card && !confirm(`Tạo thẻ mới cho ${u.name}? Thẻ cũ hết dùng và máy đang đăng nhập sẽ thoát. Thùng đang đóng dở vẫn giữ nguyên.`)) return; b.disabled = true; try { await oneCard(u); } catch(e){ st("dUs", "Chưa tạo được thẻ: " + e.message, "err"); b.disabled = false; } };
  for (const b of TV.querySelectorAll("[data-see]")) b.onclick = async () => { b.disabled = true; try { const c = (await call("cards")).cards.find(x => x.id === b.dataset.see); if (c) showCard(c); else { await reload(); st("dUs", "Thẻ này vừa bị đổi hoặc người này đã bị xóa.", "err"); } } catch(e){ st("dUs", "Chưa mở được thẻ: " + e.message, "err"); } b.disabled = false; };
  for (const b of TV.querySelectorAll("[data-pin]")) b.onclick = async () => { const u = all.find(x => x.id === b.dataset.pin); if (!confirm(`Cấp mã PIN mới cho ${u.name}? Mã cũ hết dùng và máy đang đăng nhập sẽ thoát. Thùng đang đóng dở vẫn giữ nguyên.`)) return; try { Q.pins = mix(Q.pins, [{ id:u.id, name:u.name, pin:(await call("pin", { user:u.id })).pin }]); fresh(); $("jNew").scrollIntoView({ block:"center" }); } catch(e){ st("dUs", e.message, "err"); } };
  for (const b of TV.querySelectorAll("[data-off]")) b.onclick = async e => { e.preventDefault(); b.disabled = true; try { await dropUsers(all.filter(x => x.id === b.dataset.off)); } catch(e){ st("dUs", e.message, "err"); } b.disabled = false; };
}
/* ---------- Thẻ QR ----------
   Mã trên thẻ là địa chỉ trang PDA kèm mã riêng của người đó: camera quét thì mở trang và vào luôn, máy quét trong trang thì đăng nhập. */
function cardPages(cards, W, H){
  const cols = W >= 1.4 * H ? 2 : 1, rows = H >= 1.4 * W ? 2 : 1, w = W / cols, h = H / rows, per = cols * rows, pages = [];
  for (let i = 0; i < cards.length; i += per){
    const bars = [], txt = [];
    cards.slice(i, i + per).forEach((c, k) => {
      const x0 = (k % cols) * w, y0 = Math.floor(k / cols) * h, side = w >= h, q = window.qrcode(0, "M"); q.addData(HOST + "/dong-thung/#THE-" + c.code, "Byte"); q.make();
      const n = q.getModuleCount(), m = Math.floor((side ? Math.min(w * .42, h - 12) : Math.min(w - 14, h * .56)) / n * 8) / 8, z = n * m;   // cạnh ô tròn theo chấm của máy in tem 203 dpi
      const qx = side ? x0 + 6 : x0 + (w - z) / 2, qy = side ? y0 + (h - z) / 2 : y0 + 6;
      for (let r = 0; r < n; r++) for (let a = 0; a < n; a++) if (q.isDark(r, a)){ let e = a; while (e + 1 < n && q.isDark(r, e + 1)) e++; bars.push([qx + a * m, qy + r * m, (e - a + 1) * m, m]); a = e; }
      txt.push(g => { const tx = side ? qx + z + 5 : x0 + 6, tw = x0 + w - tx - 4, mid = y0 + h / 2; g.textAlign = "left"; g.textBaseline = "alphabetic";
        let px = 7, L; for (;; px -= .5){ g.font = N.font(px, true, N.F_LABEL); L = [""]; for (const s of c.name.split(" ")){ const t = (L[L.length - 1] + " " + s).trim(); if (g.measureText(t).width <= tw || !L[L.length - 1]) L[L.length - 1] = t; else L.push(s); } if (px <= 3 || (L.length <= 3 && L.every(t => g.measureText(t).width <= tw))) break; }
        let y = side ? mid - L.length * px * .58 - 1 : qy + z + 6; g.font = N.font(3.4, false, N.F_LABEL); g.fillText("Kho HN · Đóng thùng", tx, y, tw); g.font = N.font(px, true, N.F_LABEL); for (const t of L) g.fillText(t, tx, y += px * 1.16, tw); g.font = N.font(3.4, false, N.F_LABEL); g.fillText("Quét để vào làm", tx, y + 6, tw); });
    });
    pages.push({ w:W, h:H, bars, draw: g => { txt.forEach(f => f(g)); if (per > 1){ g.lineWidth = .3; g.setLineDash([2, 1.5]); g.beginPath(); if (rows > 1){ g.moveTo(0, H / 2); g.lineTo(W, H / 2); } else { g.moveTo(W / 2, 0); g.lineTo(W / 2, H); } g.stroke(); g.setLineDash([]); } } });
  }
  return pages;
}
const sizeOf = () => T.R.size.split("x").map(Number);
/* Cấp thẻ cho một người rồi mở ra xem luôn */
async function oneCard(u){ const c = (await call("card", { users:[u.id] })).cards[0]; if (Q.cards.some(x => x.id === c.id)) Q.cards = mix(Q.cards, [c]); await reload(); showCard(c); }
/* Mở thẻ của một người: QR to để quét thẳng trên màn hình */
function showCard(c){
  document.getElementById("dtCard")?.remove(); const back = document.activeElement, o = document.createElement("div"), q = window.qrcode(0, "M"); q.addData(HOST + "/dong-thung/#THE-" + c.code, "Byte"); q.make();
  o.id = "dtCard"; o.className = "dtcard"; o.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="cN"><h2 id="cN">${esc(c.name)}</h2><div class="dtqr">${q.createSvgTag({ scalable:true, margin:4 })}</div><div class="muted">Đưa PDA hoặc điện thoại vào quét ngay trên màn hình</div>
    <div class="row"><button class="btn primary" id="cP">In thẻ</button><button class="btn" id="cD">⬇ PDF</button><button class="btn" id="cX">Đóng</button></div><div class="row" style="font-size:13px"><span class="muted">Mất thẻ?</span><button class="btn sm" id="cR">Đổi thẻ mới</button></div><div class="status" id="cS" role="status"></div></div>`;
  const shut = () => { o.remove(); document.removeEventListener("keydown", esc1); if (back?.isConnected) back.focus(); }, esc1 = e => { if (!o.isConnected) document.removeEventListener("keydown", esc1); else if (e.key === "Escape") shut(); };
  document.body.appendChild(o); document.addEventListener("keydown", esc1); o.onclick = e => { if (e.target === o) shut(); }; $("cX").onclick = shut; $("cX").focus();
  run("cP", "cS", async () => { const [w, h] = sizeOf(); await T.print(cardPages([c], w, h)); st("cS", "Đã gửi máy in.", "ok"); });
  run("cD", "cS", async () => { const [w, h] = sizeOf(); N.download(await N.makePdf(cardPages([c], w, h), 12, "The " + c.name), `The_${c.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, x => x === "đ" ? "d" : "D").replace(/[^A-Za-z0-9]+/g, "_")}.pdf`); st("cS", "Đã tải PDF thẻ.", "ok"); });
  run("cR", "cS", async () => { if (!confirm(`Đổi thẻ mới cho ${c.name}? Thẻ cũ hết dùng và máy đang đăng nhập sẽ thoát. Thùng đang đóng dở vẫn giữ nguyên.`)) return; await oneCard(c); });
}
/* Thẻ và mã PIN vừa cấp: thẻ thì mở lại được ở nút Xem thẻ, mã PIN thì máy chủ chỉ giữ bản băm nên không xem lại được */
function fresh(){
  if (!$("jNew")) return; const m = new Map(); for (const c of Q.cards) m.set(c.id, { name:c.name, code:c.code }); for (const p of Q.pins) m.set(p.id, { ...m.get(p.id), name:p.name, pin:p.pin });
  $("jNew").hidden = !m.size; $("jNewT").innerHTML = [...m.values()].map(x => `<tr><td>${esc(x.name)}</td><td>${x.code ? "Thẻ mới" : "—"}</td><td>${x.pin ? `<b style="font-size:18px;letter-spacing:2px">${x.pin}</b>` : `<span class="muted">giữ mã cũ</span>`}</td></tr>`).join("");
  const c = Q.cards.length; $("jCaP").hidden = $("jCaD").hidden = !c; $("jCaP").textContent = `In ${c} thẻ`; $("jCaD").textContent = "⬇ PDF thẻ";
}
const active = () => Q.users.filter(u => u.active);
function bindPicker(all){
  run("dAdd", "dUs", async () => { const names = $("dNew").value.split("\n").map(s => s.trim()).filter(Boolean); if (!names.length) return st("dUs", "Chưa gõ tên nào.", "err"); await addUsers(names, $("dRole").value); if ($("dNew")) $("dNew").value = ""; });
  $("dMore").onclick = () => { const f = $("dForm"); f.hidden = !f.hidden; $("dMore").setAttribute("aria-expanded", String(!f.hidden)); if (!f.hidden) $("dNew").focus(); };
  const box = $("dRos"), load = async () => { await readStaff(); if (box.isConnected) drawStaff(all()); };
  run("dRe", "dUs", async () => { await load(); const bad = Q.ros.filter(a => a.err); st("dUs", bad.length ? "Chưa đọc được: " + bad.map(a => a.label).join(", ") + "." : "Đã đọc lại danh sách.", bad.length ? "err" : "ok"); });
  drawStaff(all()); load();
}
/* Chưa có ai thì mở sẵn phần chọn người, có rồi thì thu lại sau nút "Thêm người" */
function showStaff(){
  const nv = active().filter(u => u.role === "nv"), n = nv.length, on = Q.staffOpen ?? !n, ql = active().filter(u => u.role === "ql"); $("jStaff").hidden = !on; $("jAdd").hidden = !n; $("jAdd").textContent = on ? "Đóng phần thêm người" : "Thêm người"; $("jAdd").setAttribute("aria-expanded", String(on));
  $("thN").textContent = n ? "Một thẻ dùng cho cả Đóng thùng, Xếp xe và Kiểm kê." : "Chưa có ai. Chọn người rồi in thẻ.";
  $("dQl").innerHTML = (ql.length < 2 ? `<div class="muted" style="font-size:13px;width:100%">Nên có ít nhất 2 quản lý, để một người quên mã PIN thì người kia đổi giúp. Bấm “Thêm người”, “Thêm người ngoài danh sách”, chọn vai trò Quản lý.</div>` : "");
}

/* ---------- Tab Thẻ nhân viên: dùng được cả khi chưa có đợt xuất nào ---------- */
const moThe = () => document.querySelector('.tab[data-tab="the"]').click();
/* Danh sách người đi kèm đợt xuất. Chưa có đợt nào thì ghép từ danh sách đăng nhập và danh sách thẻ */
async function layNguoi(){
  const id = Q.job?.id || (await call("jobs")).jobs[0]?.id; if (id) return void (Q.users = (await call("job?id=" + encodeURIComponent(id))).users);
  const [w, c] = await Promise.all([call("who"), call("cards")]), S = new Set(c.cards.map(x => x.id)); Q.users = w.users.map(u => ({ ...u, active:1, card:S.has(u.id), see:S.has(u.id) }));
}
async function vThe(msg){
  TV.innerHTML = `<div class="card"><h2>Thẻ nhân viên</h2><div class="status" id="tnS">Đang tải…</div></div>`; let w; try { w = await call("who"); } catch(e){ return st("tnS", "Chưa dùng được: " + e.message, "err"); }
  TV.innerHTML = `<div class="card"><h2>Thẻ nhân viên</h2><div class="muted" style="font-size:13px">${w.setup ? "Vào tab Đóng thùng tạo quản lý trước." : "Phần này dành cho quản lý, dùng chung mã PIN với tab Đóng thùng."}</div>${w.setup ? "" : `<form class="nxopts" id="tnF"><label>Quản lý<select id="tnU">${w.users.filter(u => u.role === "ql").map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join("")}</select></label><label>Mã PIN (4–6 số)<input type="password" id="tnP" inputmode="numeric" pattern="[0-9]{4,6}" required autocomplete="off"></label><button class="btn primary">Vào</button></form>`}<div class="status" id="tnS" role="status"></div></div>`;
  if (msg) st("tnS", msg); if (!w.setup) $("tnF").onsubmit = async e => { e.preventDefault(); try { const j = await call("login", { user:$("tnU").value, pin:$("tnP").value }); keep(j.token); Q.me = j.me; await vaoThe(); } catch(x){ st("tnS", x.message, "err"); } };
}
async function vaoThe(){
  await layNguoi(); TV.innerHTML = `<div class="card" id="jNew" hidden><h2>Thẻ và mã PIN vừa tạo</h2><div class="muted" style="font-size:13px">Mã PIN chỉ hiện <b>một lần</b>, chép lại rồi mới bấm “Xong”; dùng khi quên thẻ. Thẻ QR thì mở lại lúc nào cũng được ở nút “Xem thẻ”.</div><div class="tblwrap" style="max-width:520px"><table style="min-width:0;width:100%"><thead><tr><th>Tên</th><th>Thẻ QR</th><th>Mã PIN</th></tr></thead><tbody id="jNewT"></tbody></table></div><div class="row" style="flex-wrap:wrap"><button class="btn primary" id="jCaP"></button><button class="btn" id="jCaD"></button><button class="btn" id="jNewOk">Xong</button><span class="status" id="jCaS" role="status"></span></div></div>
    <div class="card"><div class="row" style="flex-wrap:wrap"><h2>Thẻ nhân viên</h2><span class="spacer"></span><button class="btn" id="jRos">Cập nhật theo lịch hôm nay</button><button class="btn" id="jAdd" aria-controls="jStaff"></button><button class="btn primary" id="jAll" hidden></button></div>
      <div class="muted" id="thN" style="font-size:13px"></div><div class="status" id="dUs" role="status"></div>
      <div id="jStaff" class="thA" hidden><div class="row"><div class="muted" style="font-size:13px;flex:1">Danh sách lấy từ Xếp lịch tuần này. Đánh dấu người cần thẻ rồi bấm thêm, thẻ và mã PIN được tạo luôn.</div><button class="btn sm" id="dRe">Đọc lại danh sách</button></div>${PICKER}</div>
      <div class="row thL"><input type="search" id="thQ" class="dtin" placeholder="Tìm tên" aria-label="Tìm tên"><div class="dtseg" id="thF">${[["", "Tất cả"], ["nv", "Nhân viên"], ["ql", "Quản lý"], ["no", "Chưa có thẻ"]].map(([k, t]) => `<button class="btn sm" data-f="${k}">${t} <span></span></button>`).join("")}</div></div>
      <div id="dHas"></div><div class="row" id="dQl" style="flex-wrap:wrap"></div></div>`;
  run("jCaP", "jCaS", async () => { const [w, h] = sizeOf(); await T.print(cardPages(Q.cards, w, h)); st("jCaS", "Đã gửi máy in.", "ok"); });
  run("jCaD", "jCaS", async () => { const [w, h] = sizeOf(); st("jCaS", "Đang tạo PDF…"); N.download(await N.makePdf(cardPages(Q.cards, w, h), 12, "The nhan vien"), "The_nhan_vien.pdf"); st("jCaS", "Đã tải PDF thẻ.", "ok"); });
  $("jNewOk").onclick = () => { Q.cards = []; Q.pins = []; st("jCaS", ""); fresh(); };
  run("jRos", "dUs", rosterToday); $("jAdd").onclick = () => { Q.staffOpen = $("jStaff").hidden; showStaff(); };
  fresh(); bindPicker(active);
}

/* ---------- Danh sách đợt, nhân viên ---------- */
async function enter(){   // vào thẳng đợt đang làm mới nhất
  if (!Q.me) Q.me = (await call("me")).me; if (T.R.on && !T.R.token) T.renew(); const j = (await call("jobs")).jobs.find(x => x.status === "mo"); return j ? openJob(j.id) : home();
}
async function home(){
  Q.jobs = (await call("jobs")).jobs; Q.job = null;
  V.innerHTML = `<div class="card"><div class="row"><h2>Đợt xuất kho</h2><span class="spacer"></span><button class="btn sm" id="dOut">Thoát</button></div>
      ${Q.jobs.length ? `<div class="tblwrap"><table><thead><tr><th>Đợt</th><th>Tạo lúc</th><th>Trạng thái</th><th></th></tr></thead><tbody>${Q.jobs.map(j => `<tr><td><b>${esc(j.name)}</b></td><td>${dhm(j.created_at)}</td><td>${j.status === "mo" ? "Đang làm" : "Đã kết thúc"}</td><td class="r"><button class="btn sm" data-j="${esc(j.id)}">Mở</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="muted">Chưa có đợt nào. Chọn file tồn kho ở dưới để tạo.</div>`}</div>
    <div class="card"><h2>Tạo đợt mới từ file</h2><div class="muted" style="font-size:13px">File cần có SKU, mã kệ và số lượng. Nhận cả kiểu một ô nhiều kệ (<b>500-01-02*59, 500-02-01*117</b>) và thùng đã ghi sẵn (<b>k7-50, k8-50</b>).</div>
      <div class="drop" id="dDrop"><div class="txt"><b id="dName">Kéo file vào đây</b><div class="muted" style="font-size:13px">.xlsx, .xls hoặc .csv</div></div><label class="btn primary">⬆ Chọn file<input type="file" id="dFile" accept=".xlsx,.xls,.csv" hidden></label></div><div class="status" id="dSt" role="status"></div><div id="dPv"></div></div>`;
  run("dOut", "dSt", async () => { await call("logout", {}).catch(() => {}); keep(null); Q.me = null; await vLogin(); });
  for (const b of V.querySelectorAll("[data-j]")) b.onclick = () => openJob(b.dataset.j).catch(e => st("dSt", e.message, "err"));
  $("dFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; loadFile(f); }; N.dropZone("dDrop", loadFile);
}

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
        ${nos.length ? `<label class="ck"><input type="checkbox" id="mK" checked> Giữ ${nos.length} thùng đã ghi trong file</label>` : ""}<button class="btn primary" id="mGo">Tạo đợt</button></form><div class="muted" style="font-size:13px">Mã phiếu nằm trong mã vạch tem thùng, mã khách ghi bằng chữ. Gõ sai thì phải in lại tem.</div>`}</div>`;
    if (P.errs.length) return; Q.tmp = uid();
    if ($("mK")) $("mK").onchange = () => { $("mS").min = $("mK").checked ? start : 1; if (!$("mK").checked) $("mS").value = 1; else $("mS").value = start; };
    $("dMk").onsubmit = async e => { e.preventDefault(); $("mGo").disabled = true; st("dSt", "Đang tạo đợt…"); const old = $("mK") && !$("mK").checked ? [] : P.old;
      try { const j = await call("job", { id:Q.tmp, name:$("mN").value, cust:$("mC").value, custN:$("mCN").value, ord:$("mO").value, start:+$("mS").value, lines:P.lines, old }); await openJob(j.id); goSet("sZo"); st("jSt", "Đã tạo đợt. Nhân viên quét SKU là tự nhận mã, không cần chia trước.", "ok"); } catch(x){ st("dSt", "Chưa tạo được: " + x.message, "err"); $("mGo") && ($("mGo").disabled = false); } };
  } catch(e){ st("dSt", "Không đọc được file: " + e.message + ".", "err"); }
}

/* ---------- Theo dõi một đợt ---------- */
async function openJob(id){
  const j = await call("job?id=" + encodeURIComponent(id)); Q.job = j.job; Q.lines = j.lines; Q.users = j.users; Q.evs = []; Q.seq = 0; Q.q = ""; Q.staffOpen = null; Q.view = "td"; Q.open.clear();
  for (;;){ const x = await call(`ev?job=${id}&after=${Q.seq}`); take(x); if (x.ev.length < 20000) break; }
  frame(); paint(); if ($("dRos")){ fresh(); drawStaff(active()); }
}
async function reload(){ if (!Q.job){ await layNguoi(); fresh(); return drawStaff(active()); } const j = await call("job?id=" + encodeURIComponent(Q.job.id)), had = Q.job.rev; Q.job = j.job; Q.lines = j.lines; Q.users = j.users; Q.S = D.fold(Q.lines, Q.evs); if (Q.job.rev < had) asked = 0; paint(); fresh(); drawStaff(active()); }
/* Máy chủ tự báo khi PDA ghi gì (/tin.js), kèm luôn dòng mới. Rớt đường dây thì 8 giây hỏi một lần như cũ, đang nối thì 2 phút hỏi lại một lần cho chắc */
let ticking = false, asked = 0, stale = false, ahead = [], paintT = 0;
const showing = () => !document.hidden && document.getElementById("app").dataset.tab === "dong";
const wire = window.KhoTin ? KhoTin("nx/pack/live", () => Q.token ? KhoTin.code("t", Q.token) : null, news, () => { asked = 0; }) : { on:false, kick(){} };
const soon = () => { stale = true; paintT = paintT || setTimeout(() => { paintT = 0; if (stale && Q.job && showing()){ stale = false; paint(); pNow(); } }, 1200); };
function news(m){
  if (!Q.job || m.job !== Q.job.id) return; if (m.ask || m.again){ asked = 0; if (m.again) Q.job.rev = -1; return; }   // lượt kế tiếp hỏi lại hoặc tải lại đợt
  if (m.ev){ ahead.push(m); for (let n = -1; n !== ahead.length && ahead.length;){ n = ahead.length; ahead = ahead.filter(x => { if (x.from > Q.seq) return true; for (const e of x.ev) if (e.seq > Q.seq){ Q.evs.push(e); Q.seq = e.seq; } return false; }); } if (ahead.length){ asked = 0; if (ahead.length > 50) ahead = []; } }
  if (m.rev > Q.job.rev){ if (m.prev !== Q.job.rev || m.status !== Q.job.status || Object.values(m.data.own || {}).flat().some(u => !Q.users.some(x => x.id === u))) asked = 0; else Object.assign(Q.job, m.data, { rev:m.rev }); }
  Q.S = D.fold(Q.lines, Q.evs); soon();
}
setInterval(async () => { wire.kick(); if (ticking || !Q.job || !showing()) return;
  if (wire.on && Date.now() - asked < 118000){ if (stale) soon(); else { if (waiting().length) paint(); else if ([...Q.S.boxes.values()].some(b => b.status === "open")) pTime(); pNow(); } st("jNet", "Tự cập nhật · " + new Date(wire.at).toLocaleTimeString("vi-VN")); return; }
  ticking = true; asked = Date.now();
  try { const id = Q.job.id, x = await call(`ev?job=${id}&after=${Q.seq}`); if (Q.job?.id === id){ const had = x.ev.length; if (had) take(x); if (x.rev !== Q.job.rev || x.status !== Q.job.status) await reload(); else if (had) paint(); else if (waiting().length) paint(); else if ([...Q.S.boxes.values()].some(b => b.status === "open")) pTime(); pNow(); st("jNet", "Cập nhật " + new Date().toLocaleTimeString("vi-VN")); } } catch(e){ st("jNet", "Mất kết nối, số có thể chưa mới nhất", "err"); } ticking = false; }, 8000);

/* Ba mục: Tiến độ (mở ra là thấy), Các thùng, Cài đặt (những việc chỉ làm một lần) */
const VIEWS = [["td", "Tiến độ"], ["th", "Các thùng"], ["xe", "Chia xe"], ["cd", "Cài đặt"]];
const setRow = (id, title, btns, body) => `<div class="dtset"><div class="row"><div style="flex:1;min-width:0"><b>${title}</b><div class="muted" style="font-size:13px" id="${id}T"></div></div>${btns}</div>${body ? `<div id="${id}" class="dtsetb" hidden>${body}</div>` : ""}</div>`;
const more = (id, t) => `<button class="btn sm" data-set="${id}" data-t="${t}" aria-controls="${id}" aria-expanded="false">${t}</button>`;
function show(){
  for (const [k] of VIEWS){ $("v_" + k).hidden = Q.view !== k; const b = V.querySelector(`[data-v="${k}"]`); b.setAttribute("aria-selected", String(Q.view === k)); }
  for (const b of V.querySelectorAll("[data-set]")){ const on = Q.open.has(b.dataset.set); $(b.dataset.set).hidden = !on; b.textContent = on ? "Đóng" : b.dataset.t; b.setAttribute("aria-expanded", String(on)); }
}
const goSet = id => { Q.view = "cd"; Q.open.add(id); show(); };
function frame(){
  const J = Q.job;
  V.innerHTML = `<div class="card"><div class="row" style="flex-wrap:wrap"><h2>${esc(J.name)}</h2><span class="muted">${esc(J.cust)}${J.custN ? "-" + esc(J.custN) : ""} · ${esc(J.ord)}</span><span class="nxchip" id="jDone" hidden>Đã kết thúc</span><span class="nxchip" id="jOn" hidden></span><span class="spacer"></span><span class="status" id="jNet"></span><button class="btn sm" id="jX">Xem Excel</button><button class="btn sm" id="jXn">Excel nội bộ</button><button class="btn sm" id="jBk">Đổi đợt</button></div>
      <div class="dtseg" role="tablist">${VIEWS.map(([k, t]) => `<button class="btn sm" role="tab" data-v="${k}">${t}</button>`).join("")}</div>
      <div class="status err" id="jInE" role="alert" hidden></div><div class="row" id="jHo" hidden style="flex-wrap:wrap"><b id="jHoT"></b><button class="btn primary" id="jHoG"></button></div><div class="status" id="jSt" role="status"></div></div>
    <div id="v_td"><div class="card"><div class="nxstat" id="jStat"></div><div class="dtbar"><i id="jBar"></i></div>
        <div class="row" id="jNo" hidden style="flex-wrap:wrap"><b>Chưa ai bắt đầu đóng thùng.</b><button class="btn primary" id="jNoG">Thêm nhân viên và in thẻ</button></div>
        <div class="tblwrap" id="jWhoW"><table><thead><tr><th>Người</th><th class="r">Mã xong / được giao</th><th>Đang đóng</th><th class="r">Thùng xong</th><th class="r">Số cái</th><th class="r">TB một thùng</th><th class="r">Cái mỗi giờ</th></tr></thead><tbody id="jWho"></tbody></table></div>
        <div class="muted" style="font-size:12px">Giờ tính từ lúc mở thùng tới lúc đóng xong, đã trừ giờ nghỉ 9:45–10:00, 12:00–13:00, 15:00–15:15. Giờ bắt đầu và giờ chờ giữa các thùng có trong file Excel.</div></div>
      <div class="card" id="jIsC"><h2>Hàng để sai kệ</h2><div class="tblwrap"><table><thead><tr><th>Kệ</th><th>Mã quét được</th><th>Người báo</th><th></th></tr></thead><tbody id="jIs"></tbody></table></div></div>
      <div class="card" id="jOdC"><h2>Kệ lệch hệ thống</h2><div class="tblwrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Lấy ở kệ</th><th>SKU</th><th class="r">Số lấy</th><th>Hệ thống ghi ở</th><th>Người lấy</th></tr></thead><tbody id="jOd"></tbody></table></div><div class="muted" style="font-size:13px">Hệ thống không ghi mã này ở kệ đó. Dựa vào đây để sửa lại vị trí trên hệ thống.</div></div>
      <div class="card" id="jDfC"><h2>SKU thiếu, thừa</h2><div class="tblwrap" id="jDfT" style="max-height:420px;overflow:auto"><table><thead><tr><th>SKU</th><th>Kệ</th><th class="r">Hệ thống</th><th class="r">Đếm được</th><th>Lệch</th><th>Người nhặt</th><th></th></tr></thead><tbody id="jDf"></tbody></table></div><div class="muted" style="font-size:13px">Hàng thừa đang để ở khu riêng, nằm trong danh sách này tới khi bấm “Đã xử lý”. Số đếm bị gõ sai thì bấm “Gõ nhầm”.</div><div id="jXm" style="font-size:14px;margin-top:8px"></div></div></div>
    <div id="v_th"><div class="card"><div class="row" style="flex-wrap:wrap"><input type="search" id="jQ" placeholder="Tìm số thùng, SKU, tên người" aria-label="Tìm thùng" style="border:1px solid var(--line);border-radius:12px;padding:6px 12px;background:var(--paper);color:var(--ink);min-width:0;width:260px"><span class="spacer"></span><button class="btn sm" id="jPO"></button><button class="btn sm" id="jPD"></button></div><div class="muted" id="jGap" style="font-size:13px" hidden></div><div class="tblwrap" style="max-height:640px;overflow:auto"><table><thead><tr><th>Thùng</th><th>Người đóng</th><th>Mở lúc</th><th>Xong lúc</th><th class="r">Mất</th><th>Trong thùng có</th><th class="r">Tổng</th><th>Kích thước (cm)</th><th class="r">Số khối</th><th></th></tr></thead><tbody id="jBox"></tbody></table></div></div>
      <div class="card" id="jLgC"><h2>Đã sửa lại</h2><div class="tblwrap"><table><tbody id="jLg"></tbody></table></div></div></div>
    <div id="v_xe"><div class="card" style="margin-bottom:14px"><div id="xD" style="display:flex;flex-wrap:wrap;gap:10px"></div><div class="muted" style="font-size:13px">Kiện đóng ngày nào nằm ở file ngày đó, qua 0 giờ tự sang file mới. Số kiện và số xe vẫn chạy tiếp, một xe chở được kiện của nhiều ngày. Lúc xếp hàng thì quét tem bằng PDA, mục “Xếp xe”.</div></div>
      <div class="card" id="xC" style="margin-bottom:14px"><div class="row" id="xBar" style="flex-wrap:wrap;background:var(--lav);border-radius:12px;padding:10px 14px"></div><div class="status" id="xS" role="status"></div><div class="dtseg" id="xF" style="flex-wrap:wrap"></div>
        <div class="tblwrap" style="max-height:560px;overflow:auto"><table><thead style="position:sticky;top:0;z-index:1"><tr><th><input type="checkbox" id="xAll" aria-label="Tích hết các kiện đang hiện" style="width:18px;height:18px"></th><th>Kiện</th><th>Trong kiện có</th><th class="r">Số cái</th><th>Kích thước (cm)</th><th class="r">Số khối</th><th>Xe</th><th></th></tr></thead><tbody id="xB"></tbody></table></div></div>
      <div id="xT" style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:14px"></div><div class="card" id="xLg" style="margin-bottom:14px" hidden></div><div class="row" id="xDl" style="flex-wrap:wrap"><button class="btn primary" id="xX"></button><button class="btn" id="xK">File cho khách (tiếng Trung)</button></div></div>
    <div id="v_cd"><div class="card dtsets">
      ${setRow("sNv", "Ai đang làm", more("sNv", "Xem") + `<button class="btn sm" id="jThe">Mở Thẻ nhân viên</button>`, `<div id="dNow"></div>`)}
      ${setRow("sZo", "Ai đang làm mã nào", more("sZo", "Xem"), `<div class="muted" style="font-size:13px">Nhân viên quét SKU là tự nhận mã, mỗi người một mã một lúc, người khác quét vào sẽ bị chặn. Mã nhiều hàng thì bấm “Thêm người” để 2 người trở lên cùng làm.</div>
        <details id="aPre" style="margin-top:8px"><summary style="cursor:pointer;font-size:13px">Muốn chia sẵn mã cho từng người (không bắt buộc)</summary><div class="row" style="flex-wrap:wrap;margin-top:10px"><b style="font-size:13px">Chia cho</b><div class="row" id="aWho" style="flex-wrap:wrap;gap:6px"></div></div><button class="btn" id="aSplit" style="margin-top:10px">Chia đều theo thứ tự SKU</button></details>
        <div class="row" style="flex-wrap:wrap;margin-top:10px"><input type="search" id="aQ" placeholder="Tìm SKU, mã kệ" aria-label="Tìm SKU" class="dtin"><select id="aF" aria-label="Lọc theo người" class="dtin"></select></div>
        <div class="dtbulk" id="aBar" hidden><b id="aN"></b><div class="row" id="aTo" style="flex-wrap:wrap;gap:6px"></div><button class="btn sm dtsee" id="aGo">Giao</button><button class="btn sm" id="aClr">Bỏ tick</button></div><div class="status" id="aS" role="status"></div>
        <div class="dtown"><div class="tblwrap" style="max-height:480px;overflow:auto"><table><thead><tr><th><input type="checkbox" id="aAll" aria-label="Tick hết các mã đang hiện" style="width:18px;height:18px"></th><th>SKU</th><th class="r">Đã nhặt</th><th>Kệ</th><th>Người làm</th></tr></thead><tbody id="aB"></tbody></table></div>
        <div class="tblwrap"><table style="min-width:0;width:100%"><thead><tr><th>Người</th><th class="r">Số mã</th><th class="r">Số cái</th></tr></thead><tbody id="aSum"></tbody></table></div></div>
        <div class="muted" style="font-size:13px;margin-top:8px">Thùng mở ra luôn lấy số trống nhỏ nhất, nên số thùng liền nhau dù nhiều người cùng làm.</div>`)}
      ${setRow("sNo", "Số thùng bắt đầu", more("sNo", "Sửa"), `<div class="nxopts"><label>Thùng mới đánh số từ<input type="number" id="jS" min="1" max="99999" style="width:110px"></label><button class="btn primary" id="jSv">Lưu số</button></div><div class="status" id="jP" role="status"></div>`)}
      ${setRow("sIn", "In tem trên máy này", more("sIn", "Khổ tem") + `<button class="btn sm" id="jInB"></button>`, `<div class="nxopts"><label>Khổ tem<select id="jSize">${T.SIZES.map(x => `<option value="${x[0]}">${x[1]}</option>`).join("")}</select></label><button class="btn" id="jInT">In thử 1 tem</button></div><div class="status" id="jInS" role="status"></div>
        <div class="muted" style="font-size:13px">Bật trên máy tính nối máy in rồi để trang này mở: nhân viên bấm “Đóng thùng” là tem tự ra. Mở trang theo cách thường thì mỗi tem trình duyệt hỏi một lần, bấm Enter là in.</div>
        <details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px">Muốn tem tự ra, không phải bấm Enter</summary><ol style="margin:8px 0 8px 20px;font-size:14px;line-height:1.7"><li>Trong Windows, chọn máy in tem làm <b>máy in mặc định</b> và đặt đúng khổ giấy của tem.</li><li>Tải file dưới đây, để ngoài màn hình chính.</li><li>Tắt “In tem trên máy này”, rồi bấm đúp vào file đó: một cửa sổ riêng mở ra để in. Mỗi ngày mở máy lên bấm lại một lần.</li></ol><button class="btn" id="jBat">⬇ Tải file “Mở trạm in”</button></details>`)}
      ${setRow("sCd", "Mã phụ của SKU", `<label class="btn sm">Tải file<input type="file" id="jCd" accept=".xlsx,.xls,.csv" hidden></label>`, "")}<div class="status" id="jCs" role="status"></div>
      ${setRow("sEn", "Kết thúc đợt", `<button class="btn sm" id="jEnd"></button>`, "")}</div></div>`;
  for (const b of V.querySelectorAll("[data-v]")) b.onclick = () => { Q.view = b.dataset.v; show(); };
  for (const b of V.querySelectorAll("[data-set]")) b.onclick = () => { const k = b.dataset.set; Q.open.has(k) ? Q.open.delete(k) : Q.open.add(k); show(); };
  $("jNoG").onclick = $("jThe").onclick = moThe; show();
  $("aQ").oninput = () => { Q.aq = $("aQ").value; pOwn(); }; $("aF").onchange = () => { Q.af = $("aF").value; pOwn(); }; $("aClr").onclick = () => { Q.tick.clear(); pOwn(); };
  run("aGo", "aS", giveTick); run("aSplit", "aS", splitAll); $("aAll").onchange = () => { for (const k of ownRows()) Q.tick[$("aAll").checked ? "add" : "delete"](k.sku); if ($("aAll").checked) Q.to.clear(); pOwn(); };
  const size = $("jSize"); size.value = T.R.size; size.onchange = () => { T.size(size.value); drawPrint(); };
  $("jHoG").onclick = () => T.go();
  run("jInB", "jSt", async () => { if (T.R.on) T.stop(); else { await T.start(); st("jSt", ""); } });
  run("jInT", "jInS", async () => { await T.test(); st("jInS", "Đã gửi tem thử tới máy in.", "ok"); });
  $("jBat").onclick = () => T.bat();
  $("jBk").onclick = () => home().catch(e => st("jSt", e.message, "err")); $("jQ").oninput = () => { Q.q = $("jQ").value; pBox(); };
  $("jS").value = J.start; drawPrint();
  run("jSv", "jP", async () => { const n = Math.round(+$("jS").value); if (!(n >= 1 && n <= 99999)) return st("jP", "Số thùng chưa hợp lệ.", "err"); await call("jobset", { id:Q.job.id, start:n }); await reload(); $("jS").value = Q.job.start; st("jP", "Đã lưu. Thùng đã mở giữ nguyên số, thùng mới lấy số trống nhỏ nhất từ số này trở lên.", "ok"); });
  run("jEnd", "jSt", async () => { const on = Q.job.status === "mo", op = [...Q.S.boxes.values()].filter(b => b.status === "open"), rest = [...Q.S.lines.values()].filter(l => !D.isDone(l) && Q.S.skus.get(l.sku).left).length;
    if (on && op.length) return st("jSt", `Còn ${op.length} thùng đang mở (${op.map(b => b.no + " · " + name(b.user)).join(", ")}). Đóng xong hết rồi mới kết thúc đợt.`, "err");
    if (!confirm(on ? (rest ? `Còn ${rest} chỗ chưa lấy xong. ` : "") + "Kết thúc đợt? PDA sẽ không ghi thêm được. Mở lại lúc nào cũng được." : "Mở lại đợt này để đóng tiếp?")) return; await call("jobset", { id:Q.job.id, status: on ? "xong" : "mo" }); await reload(); });
  run("jX", "jSt", () => excel()); run("jXn", "jSt", () => excelNb()); run("xX", "xS", () => dayExcel()); run("xK", "xS", () => khachExcel());
  $("xAll").onchange = () => { for (const b of xeRows()) if (canTick(b)) Q.xt[$("xAll").checked ? "add" : "delete"](b.no); pXe(); };
  run("jPO", "jSt", () => printBoxes(oldBoxes().map(b => b.no)));
  run("jPD", "jSt", () => printBoxes(waiting().map(b => b.no)));
  $("jCd").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { st("jCs", "Đang đọc…"); const hd = N.findHeader(await N.readBook(f), { code:[/^(ma vach|barcode|条码|商品条码|ean|upc|ma quet)$/, /vach|barcode|条码/], sku:DEF.sku }, m => m.code != null && m.sku != null ? 1 : 0); if (!hd) throw new Error("không thấy 2 cột mã vạch và SKU");
      const have = new Set(Q.lines.map(l => D.clean(l.sku))), codes = {}, dup = new Set(); let skip = 0; for (const r of hd.sh.rows.slice(hd.r + 1)){ const c = D.clean(r[hd.m.code]), s = D.clean(r[hd.m.sku]); if (!c || !s) continue; if (!have.has(s)){ skip++; continue; } if (codes[c] && codes[c] !== s) dup.add(c); codes[c] = s; }
      if (dup.size) throw new Error(`mã vạch ${[...dup].slice(0, 3).join(", ")} ứng với nhiều SKU`); if (!Object.keys(codes).length) throw new Error("không có SKU nào thuộc đợt này");
      await call("jobset", { id:Q.job.id, codes }); await reload(); st("jCs", `Đã lưu ${nf(Object.keys(codes).length)} mã vạch.` + (skip ? ` Bỏ qua ${nf(skip)} dòng không thuộc đợt này.` : ""), "ok"); } catch(x){ st("jCs", "Chưa lưu được: " + x.message + ".", "err"); } };
}
/* Trạng thái in tem trên máy này. Phần in chạy ở /tramin.js, kể cả khi đang mở tab khác */
function drawPrint(){
  if (!$("jOn")) return; const R = T.R, on = R.on; $("jOn").hidden = !on; $("jOn").textContent = R.other ? "Cửa sổ khác trên máy này đang in tem" : R.err ? "Mất kết nối in" : R.hold ? "Chờ xác nhận in" : "Máy này đang in tem"; $("jOn").setAttribute("aria-pressed", String(on && !R.err && !R.hold && !R.other));
  $("jInE").hidden = !(on && R.err); $("jInE").textContent = `Chưa in được tem: ${R.err}. Đang tự thử lại, tem không mất.`; $("jHo").hidden = !(on && R.hold); $("jHoT").textContent = `Có ${R.hold} tem đang chờ từ trước.`; $("jHoG").textContent = `In ${R.hold} tem`;
  $("jInB").textContent = on ? "Tắt" : "Bật"; $("sInT").textContent = `${on ? "Đang bật" : "Đang tắt"} · khổ ${(T.SIZES.find(x => x[0] === R.size) || ["", R.size])[1]}`;
}
T.onchange = drawPrint; T.renewBy = async () => (await call("tram", {})).token;
/* ---------- Thời gian làm ----------
   Tính từ lúc mở thùng tới lúc đóng xong, trừ giờ nghỉ (giờ Việt Nam). Cộng theo từng đoạn giữa hai lần thao tác trong cùng ngày, nên thùng để qua đêm không bị tính cả đêm. */
const BREAKS = [[585, 600], [720, 780], [900, 915]], MIN = 6e4, DAY = 864e5, VN = 7 * 36e5;   // 9:45–10:00, 12:00–13:00, 15:00–15:15
const span = (a, b) => { const x = a + VN, y = b + VN, d = Math.floor(x / DAY); if (!(y > x) || Math.floor(y / DAY) !== d) return { ms:0, off:0 }; const off = BREAKS.reduce((s, [p, q]) => s + Math.max(0, Math.min(y, d * DAY + q * MIN) - Math.max(x, d * DAY + p * MIN)), 0); return { ms:y - x - off, off }; };
function times(){
  const box = new Map(), cur = new Map(), run = new Map(), own = new Map(), gop = new Map(), add = (o, t) => { const k = span(o.last, t); o.b.ms += k.ms; o.b.off += k.off; o.last = Math.max(o.last, t); };
  for (const e of Q.evs){ const t = Date.parse(e.at);
    if (e.type === "open" || e.type === "reopen"){ if (e.type === "open") own.set(e.box, e.user); const u = own.get(e.box); if (!u) continue; if (!box.has(e.box)) box.set(e.box, { user:u, ms:0, off:0 }); const o = { b:box.get(e.box), user:u, from:t, last:t, to:null }; cur.set(e.box, o); (run.get(u) || run.set(u, []).get(u)).push(o); }
    else if (e.type === "cancel"){ const o = cur.get(e.box); if (o){ o.to = t; cur.delete(e.box); box.delete(e.box); } }
    else if (e.type === "close"){ const o = cur.get(e.box); if (o){ add(o, t); o.to = t; cur.delete(e.box); } }
    else if (e.type === "merge"){ const b = box.get(e.box); if (b){ gop.set(b.user, (gop.get(b.user) || 0) + b.ms); box.delete(e.box); } }   // số thùng có thể được người khác dùng lại
    else if (!["print", "load", "unload", "xong"].includes(e.type)){ const o = e.box != null ? cur.get(e.box) : [...cur.values()].find(x => x.user === e.user); if (o) add(o, t); } }
  for (const o of cur.values()) add(o, Date.now());
  const who = new Map(); for (const [u, l] of run){ let wait = 0; for (let i = 1; i < l.length; i++) if (l[i - 1].to) wait += span(l[i - 1].to, l[i].from).ms; who.set(u, { from:l[0].from, wait }); }
  return { box, who, gop };
}
const dur = ms => { const m = Math.round(ms / MIN); return m < 1 ? "dưới 1 phút" : m < 60 ? m + " phút" : Math.floor(m / 60) + " giờ" + (m % 60 ? " " + m % 60 + " phút" : ""); };
const today = t => new Date(t).toDateString() === new Date().toDateString() ? hm(t) : dhm(t);
/* Một dòng cho mỗi người đã mở thùng trong đợt này */
function people(T){
  return [...T.who].map(([u, w]) => { const bs = [...Q.S.boxes.values()].filter(b => b.user === u), dn = bs.filter(b => b.status === "done"), 
    ms = dn.reduce((a, b) => a + (T.box.get(b.no)?.ms || 0), T.gop.get(u) || 0), pcs = boxesDone().reduce((a, b) => { for (const it of b.items.values()) if (it.user === u) a += it.qty; return a; }, 0), o = bs.find(b => b.status === "open");
    return { user:u, name:name(u), from:w.from, wait:w.wait, n:dn.length, pcs, ms, avg: dn.length ? ms / dn.length : null, rate: ms >= MIN ? Math.round(pcs / ms * 36e5) : null, open:o ? { no:o.no, ms:T.box.get(o.no).ms } : null }; }).sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric:true }));
}
const took = x => !x ? "—" : `<b>${dur(x.ms)}</b>${x.off >= MIN ? `<div class="muted" style="font-size:12px">đã trừ ${dur(x.off)} nghỉ</div>` : ""}`;
/* Ai đang làm trong đợt này, theo lần quét cuối. Trong 10 phút (đã trừ giờ nghỉ) là đang làm */
const LAU = 10 * MIN, NV = { a:"Đang làm", b:"Lâu chưa quét", c:"Chưa vào làm" };
function pNow(){
  const box = $("dNow"); if (!box) return; const giu = box.contains(document.activeElement) ? document.activeElement.dataset.nf : null, now = Date.now(), day = t => Math.floor((t + VN) / DAY), last = new Map(), open = new Map(), us = staff();
  $("sNvT").textContent = us.length ? `${us.length} người. Thêm người, xem và in thẻ ở tab Thẻ nhân viên.` : "Chưa có ai. Thêm người và in thẻ ở tab Thẻ nhân viên."; if (Q.job.status !== "mo") return void (box.innerHTML = `<div class="muted">Đợt đã kết thúc.</div>`);
  for (const e of Q.evs) if (e.user && e.note !== "gop" && e.note !== "sua") last.set(e.user, e); for (const b of Q.S.boxes.values()) if (b.status === "open") open.set(b.user, b);
  const L = us.map(u => { const e = last.get(u.id), t = e && Date.parse(e.at); return { u, e, t, o:open.get(u.id), k: t == null ? "c" : day(t) === day(now) && span(t, now).ms < LAU ? "a" : "b" }; }).sort((a, b) => a.k.localeCompare(b.k) || a.u.name.localeCompare(b.u.name, "vi", { numeric:true })), xem = L.filter(x => !Q.nf || x.k === Q.nf);
  const luc = t => { const m = Math.max(0, Math.floor((now - t) / MIN)); return `<span title="${dhm(t)}">${m < 1 ? "vừa quét" : m < 60 ? m + " phút trước" : today(t)}</span>`; };
  box.innerHTML = `<div class="dtseg" id="dNf" style="margin-bottom:8px">${[["a", "Đang làm"], ["b", "Lâu chưa quét"], ["c", "Chưa vào làm"], ["", "Tất cả"]].map(([k, t]) => `<button class="btn sm" data-nf="${k}" aria-pressed="${k === Q.nf}">${t} <span>${k ? L.filter(x => x.k === k).length : L.length}</span></button>`).join("")}</div>
    ${xem.length ? `<div class="tblwrap" id="dNv"><table><thead><tr><th>Người</th><th>Trạng thái</th><th>Đang đóng</th><th>Quét lần cuối</th></tr></thead><tbody>${xem.map(({ u, e, t, o, k }) => `<tr><td><b>${esc(u.name)}</b></td><td><span class="dtnv ${k}">${NV[k]}</span></td><td style="white-space:nowrap">${["load", "unload"].includes(e?.type) ? `Đang xếp xe ${esc(e.ref)}` : o ? `Thùng ${o.no} · ${nf(o.total)} cái` : "—"}</td><td style="white-space:nowrap">${t == null ? `<span class="muted">chưa quét</span>` : luc(t)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="muted">Không có ai.</div>`}`;
  for (const b of $("dNf").children) b.onclick = () => { Q.nf = b.dataset.nf; pNow(); }; if (giu != null) $("dNf").querySelector(`[data-nf="${giu}"]`).focus();   // vẽ lại vẫn giữ chỗ đang đứng
}
function pTime(){
  if (!$("jBox")) return; const tm = times();
  for (const c of $("jBox").querySelectorAll("[data-tm]")) c.innerHTML = took(tm.box.get(+c.dataset.tm));
}
const oldBoxes = () => [...Q.S.boxes.values()].filter(b => !b.user).sort((a, b) => a.no - b.no);
const sizeText = d => d ? `${D.dimText(d)} cm · ${D.m3(D.cbm(d))} m³` : "";
/* Số bị bỏ trống giữa các thùng đã đóng, để bên nhận không tưởng thiếu thùng */
const gaps = () => { if (Q.job.status === "mo" && allSkus().some(k => !k.done)) return ""; const ns = new Set([...Q.S.boxes.values()].filter(b => b.user).map(b => b.no)), hi = Math.max(0, ...ns), out = []; for (let n = Q.job.start; n < hi; n++) if (!ns.has(n) && !Q.S.boxes.has(n)) out.push(n); return D.ranges([...new Set([...out, ...Q.S.merged.keys()])].sort((a, b) => a - b)); };

/* ---------- Ai đang làm mã nào: nhân viên tự nhận, quản lý giao trước, thêm người hoặc thu lại ---------- */
const staff = () => Q.users.filter(u => (u.role === "nv" || u.role === "ql") && u.active).sort((a, b) => (a.role === "ql") - (b.role === "ql") || a.name.localeCompare(b.name, "vi")), ownOf = sku => D.owners(Q.job, sku).filter(id => Q.users.some(u => u.id === id && u.active));
const shortOf = () => { const act = staff(), words = u => u.name.split(" "); return id => { const u = act.find(x => x.id === id); if (!u) return name(id); const w = words(u), l = w[w.length - 1]; return act.some(x => x !== u && words(x).pop() === l) ? w.slice(-2).join(" ") : l; }; };
const allSkus = () => [...Q.S.skus.values()].filter(k => k.need).sort((a, b) => a.sku < b.sku ? -1 : 1);
const rank = k => k.done ? 2 : ownOf(k.sku).length ? 0 : 1;   // đang làm lên trước, rồi mã chưa ai nhận, mã xong xuống cuối
const ownRows = () => { const q = N.norm(Q.aq); return allSkus().sort((a, b) => rank(a) - rank(b)).filter(k => (!q || N.norm(k.sku).includes(q) || k.ids.some(i => N.norm(Q.S.lines.get(i).loc).includes(q))) && (!Q.af || (Q.af === "-" ? !k.done && !ownOf(k.sku).length : Q.af === "+" ? ownOf(k.sku).length > 1 : ownOf(k.sku).includes(Q.af)))); };
async function saveOwn(own, msg){ await call("jobset", { id:Q.job.id, own }); await reload(); st("aS", msg, "ok"); }
async function giveTick(){
  const us = [...Q.to], ks = [...Q.tick]; if (!us.length) return st("aS", "Chọn người để giao.", "err");
  await saveOwn(Object.fromEntries(ks.map(k => [k, us])), `Đã giao ${ks.length} mã cho ${us.map(name).join(", ")}.`); Q.tick.clear(); Q.to.clear(); pOwn();
}
/* Chia đều số cái, mỗi người một đoạn SKU liền nhau. Mã đã nhặt dở thì giữ nguyên người */
async function splitAll(){
  const us = staff().filter(u => Q.split ? Q.split.has(u.id) : u.role === "nv"), all = allSkus().filter(k => !k.done), ks = all.filter(k => !k.got && !k.extra); if (!us.length) return st("aS", "Chọn ít nhất một người để chia.", "err"); if (!ks.length) return st("aS", "Không còn mã nào chưa nhặt để chia.", "err");
  if (ks.some(k => ownOf(k.sku).length) && !confirm(`Chia lại ${ks.length} mã chưa nhặt cho ${us.length} người? Phân công cũ của các mã này sẽ thay bằng cách chia mới.`)) return;
  const tot = ks.reduce((a, k) => a + k.left, 0), own = {}; let c = 0; for (const k of all) if (!ks.includes(k) && !ownOf(k.sku).length){ const b = [...k.by].filter(id => Q.users.some(u => u.id === id && u.active)); if (b.length) own[k.sku] = b; }   // mã nhặt dở chưa phân thì để người đang nhặt làm tiếp
  for (const k of ks){ own[k.sku] = [us[Math.min(us.length - 1, Math.floor((c + k.left / 2) / tot * us.length))].id]; c += k.left; }
  await saveOwn(own, `Đã chia ${nf(ks.length)} mã cho ${us.length} người. PDA tự cập nhật trong nửa phút.`);
}
function pOwn(){
  if (!$("aB")) return; const J = Q.job, us = staff(), sh = shortOf(), all = allSkus(), un = all.filter(k => !k.done && !ownOf(k.sku).length), chipBtn = (u, on, a) => `<button class="nxchip" data-${a}="${esc(u.id)}" aria-pressed="${on}">${esc(u.name)}</button>`;
  const mine = u => all.filter(k => ownOf(k.sku).includes(u)), one = l => l.filter(k => ownOf(k.sku).length === 1);
  $("sZoT").textContent = !us.length ? "Thêm nhân viên trước đã" : `${nf(all.filter(k => !k.done && ownOf(k.sku).length).length)} mã đang làm, ${nf(un.length)} mã chưa ai nhận, ${nf(all.filter(k => k.done).length)} mã xong`;
  $("aWho").innerHTML = us.map(u => chipBtn(u, Q.split ? Q.split.has(u.id) : u.role === "nv", "sp")).join("") || `<span class="muted">Chưa có nhân viên</span>`;
  for (const b of $("aWho").querySelectorAll("[data-sp]")) b.onclick = () => { Q.split = Q.split || new Set(us.filter(u => u.role === "nv").map(u => u.id)); Q.split.has(b.dataset.sp) ? Q.split.delete(b.dataset.sp) : Q.split.add(b.dataset.sp); pOwn(); };
  const f = $("aF"), o = `<option value="">Tất cả mã</option><option value="-">Chưa ai nhận (${un.length})</option><option value="+">Làm chung</option>` + us.map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join(""); if (f.innerHTML !== o) f.innerHTML = o; f.value = Q.af; if (f.value !== Q.af){ Q.af = ""; f.value = ""; }
  for (const k of [...Q.tick]) if (!Q.S.skus.has(k)) Q.tick.delete(k);
  const rows = ownRows(); $("aAll").checked = rows.length > 0 && rows.every(k => Q.tick.has(k.sku));
  $("aB").innerHTML = rows.map(k => { const ls = k.ids.map(i => Q.S.lines.get(i)).filter(l => l.need || !l.old), ow = ownOf(k.sku); return `<tr${Q.tick.has(k.sku) ? ' style="background:var(--lav)"' : ""}><td><input type="checkbox" data-t="${esc(k.sku)}" aria-label="Chọn ${esc(k.sku)}" ${Q.tick.has(k.sku) ? "checked" : ""} style="width:18px;height:18px"></td><td><b>${esc(k.sku)}</b>${k.done ? ` <span style="color:var(--mint-ink);font-size:12px;font-weight:700">xong</span>` : ""}${k.oldBoxes.length ? `<div class="muted" style="font-size:12px">đã có ${nf(k.old)} cái trong thùng ${D.ranges(k.oldBoxes)}</div>` : ""}</td><td class="r" style="white-space:nowrap">${nf(k.got)} / ${nf(k.need)}</td><td title="${esc(ls.map(l => l.loc + ": " + l.need).join("\n"))}">${ls.length > 1 ? ls.length + " kệ" : esc(ls[0]?.loc)}</td><td><div class="row" style="flex-wrap:wrap;gap:6px">${ow.map(u => `<span class="nxchip">${esc(sh(u))}</span>`).join("") || `<span class="muted">${k.done ? "—" : "Chưa ai nhận"}</span>`}${k.done ? "" : `<button class="btn sm" data-add="${esc(k.sku)}">${ow.length ? "Thêm người" : "Giao trước"}</button>${ow.length ? `<button class="btn sm" data-back="${esc(k.sku)}">Thu lại</button>` : ""}`}</div></td></tr>`; }).join("") || `<tr><td colspan="5" class="muted">Không có mã nào.</td></tr>`;
  for (const b of $("aB").querySelectorAll("[data-t]")) b.onchange = () => { Q.tick[b.checked ? "add" : "delete"](b.dataset.t); pOwn(); };
  for (const b of $("aB").querySelectorAll("[data-add]")) b.onclick = () => { Q.tick = new Set([b.dataset.add]); Q.to = new Set(ownOf(b.dataset.add)); pOwn(); $("aBar").scrollIntoView({ block:"center" }); };
  for (const b of $("aB").querySelectorAll("[data-back]")) b.onclick = async () => { const x = b.dataset.back, k = Q.S.skus.get(x); if (!confirm(`Thu lại ${x} từ ${ownOf(x).map(name).join(", ")}? Người khác quét là nhận được.${k.got ? ` ${nf(k.got)} cái đã nhặt vẫn giữ trong thùng.` : ""}`)) return; b.disabled = true; try { await saveOwn({ [x]:[] }, `Đã thu lại ${x}.`); } catch(e){ b.disabled = false; st("aS", e.message, "err"); } };
  $("aBar").hidden = !Q.tick.size; $("aN").textContent = Q.tick.size === 1 ? `Giao ${[...Q.tick][0]} cho` : `Giao ${Q.tick.size} mã đã tick cho`; $("aTo").innerHTML = us.map(u => chipBtn(u, Q.to.has(u.id), "to")).join("");
  for (const b of $("aTo").querySelectorAll("[data-to]")) b.onclick = () => { Q.to.has(b.dataset.to) ? Q.to.delete(b.dataset.to) : Q.to.add(b.dataset.to); pOwn(); };
  const sum = l => nf(l.reduce((a, k) => a + k.need, 0)), many = all.filter(k => ownOf(k.sku).length > 1);
  $("aSum").innerHTML = us.map(u => { const l = one(mine(u.id)); return l.length ? `<tr><td><b>${esc(sh(u.id))}</b></td><td class="r">${l.length}</td><td class="r">${sum(l)}</td></tr>` : ""; }).join("") + many.map(k => `<tr><td><b>${esc(ownOf(k.sku).map(sh).join(" + "))}</b><div class="muted" style="font-size:12px">chung ${esc(k.sku)}</div></td><td class="r">1</td><td class="r">${nf(k.need)}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">Chưa ai nhận mã nào.</td></tr>`;
}
const waiting = () => [...Q.S.boxes.values()].filter(b => b.status === "done" && (b.user || b.asked) && !b.printed).sort((a, b) => a.no - b.no);
const boxesDone = () => [...Q.S.boxes.values()].filter(b => b.status === "done");

function paint(){
  if (!Q.job || !$("jStat")) return; const S = Q.S, J = Q.job, ls = [...S.lines.values()], ks = allSkus(), bs = [...S.boxes.values()], sys = ks.reduce((a, k) => a + k.need, 0), dn = boxesDone().filter(b => b.user), old = oldBoxes(), opn = bs.filter(b => b.status === "open"), sum = a => a.reduce((x, b) => x + b.total, 0);
  const lack = ks.filter(k => k.lack && k.left), ext = [...S.extras.values()].filter(x => !x.settled), rest = ks.reduce((a, k) => a + (k.done ? 0 : k.left), 0), nT = lack.reduce((a, k) => a + k.left, 0), nE = ext.reduce((a, x) => a + x.qty, 0);
  const wait = waiting(), late = wait.some(b => Date.now() - Date.parse(b.closed) > 6e4), all = boxesDone().reduce((a, b) => a + b.total - b.old, 0), pc = sys ? Math.min(100, all / sys * 100) : 0, vol = dn.reduce((a, b) => a + D.cbm(b.dim), 0), noDim = [...dn, ...old].filter(b => !b.dim).length;
  $("jStat").innerHTML = [[`${nf(all)} / ${nf(sys)}`, "cái đã đóng"], [nf(dn.length), "thùng xong"], [D.m3(vol), "khối"], ...(noDim ? [[nf(noDim), "thùng thiếu kích thước"]] : []), [nf(opn.length), "đang đóng"], [nf(nT), "thiếu", nT], [nf(nE), "thừa chờ xử lý", nE], [nf(wait.length), "tem chờ in", late], ...(old.length ? [[nf(old.length), `thùng cũ, ${nf(bs.reduce((a, b) => a + b.old, 0))} cái`]] : [])].map(x => `<div><b${x[2] ? ' style="color:var(--danger)"' : ""}>${x[0]}</b><span>${x[1]}</span></div>`).join(""); $("jBar").style.width = pc + "%";
  const mo = J.status === "mo"; $("jDone").hidden = mo; $("jEnd").textContent = mo ? "Kết thúc" : "Mở lại đợt"; $("sEnT").textContent = mo ? (rest ? `Còn ${nf(rest)} cái chưa nhặt` : "Đã nhặt hết hàng") : "Đợt đã kết thúc, PDA không ghi thêm được";
  $("jPD").textContent = `⬇ PDF ${wait.length} tem đang chờ`; $("jPD").hidden = !wait.length; $("jPO").textContent = `⬇ PDF tem ${old.length} thùng cũ`; $("jPO").hidden = !old.length; $("sNoT").textContent = `Thùng mới đánh số từ ${J.start}${old.length ? `, thùng cũ tới ${old[old.length - 1].no}` : ""}`; const cn = Object.keys(J.codes || {}).length; $("sCdT").textContent = cn ? `Đã có ${nf(cn)} mã` : "Chỉ cần khi quét sản phẩm ra mã khác SKU. File có 2 cột: mã vạch và SKU";
  const gp = gaps(); $("jGap").hidden = !gp; $("jGap").textContent = `Số thùng không dùng, không phải thiếu thùng: ${gp}.`;
  const last = new Map(); for (const e of Q.evs) if (e.user && e.note !== "gop" && e.note !== "sua") last.set(e.user, e.at);
  const ps = new Map(people(times()).map(p => [p.user, p])), nv = Q.users.filter(u => ps.has(u.id) || bs.some(b => b.user === u.id) || u.active && ks.some(k => D.owners(J, k.sku).includes(u.id)));   // chỉ người đã nhận mã hoặc đã đóng thùng
  $("jNo").hidden = !!nv.length; $("jNoG").hidden = Q.users.some(u => u.active && u.role === "nv"); $("jWhoW").hidden = !nv.length;
  $("jWho").innerHTML = nv.map(u => { const p = ps.get(u.id), o = bs.find(x => x.user === u.id && x.status === "open"), my = ks.filter(k => D.owners(J, k.sku).includes(u.id)); return `<tr${last.has(u.id) ? ` title="Quét lần cuối ${hm(last.get(u.id))}"` : ""}><td><b>${esc(u.name)}</b>${u.active ? "" : ` <span class="muted">đã xóa</span>`}</td><td class="r">${my.length ? `${my.filter(k => k.done).length} / ${my.length}` : "—"}</td><td>${o ? `Thùng ${o.no} · ${nf(o.total)} cái` : "—"}</td><td class="r">${p ? p.n : 0}</td><td class="r"><b>${nf(p?.pcs)}</b></td><td class="r">${p?.avg == null ? "—" : dur(p.avg)}</td><td class="r">${p?.rate == null ? "—" : nf(p.rate)}</td></tr>`; }).join("");
  pOwn(); pNow();
  const iss = [...S.issues.values()].filter(i => !i.settled); $("jIsC").hidden = !iss.length;
  $("jIs").innerHTML = iss.map(i => `<tr><td><b>${esc(i.loc)}</b></td><td>${esc(i.code)}</td><td>${esc(name(i.user))} · ${hm(i.at)}</td><td class="r"><button class="btn sm" data-ok="${i.uid}">Cho lấy ở kệ này</button> <button class="btn sm" data-no="${i.uid}">Đã trả về kệ đúng</button></td></tr>`).join("");
  for (const b of $("jIs").querySelectorAll("button")) b.onclick = async () => { const i = S.issues.get(b.dataset.ok || b.dataset.no); b.disabled = true; try { if (b.dataset.ok){ const near = ls.find(l => D.shelves(l.loc).includes(i.loc)); await call("line", { job:J.id, loc:i.loc, sku:i.code, zone: near ? near.zone : i.loc.split("-")[0] }); } await op({ type:"settle", ref:i.uid, note: b.dataset.ok ? "cho lấy" : "trả kệ" }); await reload(); } catch(e){ st("jSt", e.message, "err"); b.disabled = false; } };
  const od = [...S.lines.values()].filter(l => !l.qty && l.got + l.extra > 0); $("jOdC").hidden = !od.length;
  $("jOd").innerHTML = od.map(l => `<tr><td><b>${esc(l.loc)}</b></td><td>${esc(l.sku)}</td><td class="r">${nf(l.got + l.extra)}</td><td>${S.skus.get(l.sku).ids.map(i => S.lines.get(i)).filter(x => x.qty).map(x => `${esc(x.loc)}: ${nf(x.qty)}`).join("<br>")}</td><td>${esc([...(l.by.size ? l.by : S.skus.get(l.sku).by)].map(name).join(", "))}</td></tr>`).join("");
  const df = ks.filter(k => lack.includes(k) || ext.some(x => x.sku === k.sku)); const ms = [...S.extras.values()].filter(x => x.miss); $("jDfC").hidden = !df.length && !ms.length; $("jDfT").hidden = !df.length;
  $("jXm").innerHTML = ms.length ? `<b>Đã bỏ vì gõ nhầm</b>` + ms.map(x => { const g = S.log.filter(y => y.type === "settle" && y.ref === x.uid).pop(); return `<div class="row dtxm"><span>${esc(x.sku)} · ${esc(x.loc)} · thừa ${nf(x.qty)}</span><span class="muted">${esc(name(g.user))} bỏ lúc ${dhm(g.at)}</span><button class="btn sm" data-xm="${esc(x.uid)}" data-back="1">Lấy lại</button></div>`; }).join("") : "";
  $("jDf").innerHTML = df.map(k => { const e = ext.filter(x => x.sku === k.sku), q = e.reduce((a, x) => a + x.qty, 0), t = lack.includes(k); return `<tr><td><b>${esc(k.sku)}</b></td><td>${k.ids.map(i => S.lines.get(i)).filter(l => l.need || l.got || l.extra).map(l => `${esc(l.loc)}: ${nf(l.got + l.extra)}/${nf(l.need)}`).join("<br>")}</td><td class="r">${nf(k.need)}</td><td class="r">${nf(k.got + k.extra)}</td><td>${t ? `<span class="dttag t">Thiếu ${nf(k.left)}</span> ` : ""}${q ? `<span class="dttag d">Thừa ${nf(q)}</span>` : ""}</td><td>${esc([...new Set([...k.by, ...(t ? [k.lack.user] : [])])].map(name).join(", "))}</td><td class="r"><div class="dtact" style="--w:82px 94px 90px">${t ? `<button class="btn sm" data-re="${k.ids[0]}">Đếm lại</button>` : "<span></span>"}${q ? `<button class="btn sm" data-xg="${esc(k.sku)}" aria-expanded="${Q.xg === k.sku}">Gõ nhầm</button><button class="btn sm" data-xl="${esc(k.sku)}">Đã xử lý</button>` : "<span></span><span></span>"}</div></td></tr>${q && Q.xg === k.sku ? `<tr class="dtxg"><td colspan="7"><b>Chọn lần gõ sai để bỏ</b>${e.map(x => { const w = D.withExtra(S, x); return `<div class="row"><span>${esc(x.loc)} · ${dhm(x.at)} · ${esc(name(x.user))}</span><b>thừa ${nf(x.qty)}</b><button class="btn sm primary" data-xm="${esc(x.uid)}">Bỏ số này</button>${w.length ? `<span class="muted">Lần gõ này còn ghi ${w.map(([n, c]) => `${nf(c)} cái vào thùng ${n}`).join(", ")}, nhớ đếm lại thùng.</span>` : ""}</div>`; }).join("")}</td></tr>` : ""}`; }).join("");
  for (const b of $("jDf").querySelectorAll("[data-re]")) b.onclick = () => op({ type:"unshort", line:+b.dataset.re }).then(() => st("jSt", "Mã này đã quay lại danh sách của người phụ trách để đếm lại.", "ok")).catch(e => st("jSt", e.message, "err"));
  for (const b of $("jDf").querySelectorAll("[data-xl]")) b.onclick = async () => { b.disabled = true; try { for (const x of ext.filter(x => x.sku === b.dataset.xl)) await op({ type:"settle", ref:x.uid, note:"đã xử lý" }); st("jSt", "Đã ghi là xử lý xong hàng thừa.", "ok"); } catch(e){ st("jSt", e.message, "err"); if (b.isConnected) b.disabled = false; } };
  for (const b of $("jDf").querySelectorAll("[data-xg]")) b.onclick = () => { Q.xg = Q.xg === b.dataset.xg ? null : b.dataset.xg; paint(); };
  for (const b of $("jDfC").querySelectorAll("[data-xm]")) b.onclick = () => miss(b);
  $("jLgC").hidden = !S.log.length; $("jLg").innerHTML = S.log.slice().reverse().map(e => `<tr><td>${dhm(e.at)}</td><td><b>${esc(name(e.user))}</b></td><td>${e.type === "fix" ? (f => `sửa sau khi xuất. ${fixText(f)}. Lý do: ${esc(f.why)}`)({ ...JSON.parse(e.note), no:e.box, to:+e.ref }) : e.type === "settle" ? missLog(e) : e.type === "merge" ? `gộp thùng ${e.box} (${nf(e.qty)} cái) vào thùng ${e.ref}` : e.type === "reopen" ? `mở lại thùng ${e.box}${e.note ? ": " + esc(e.note) : ""}` : `bỏ ${nf(-e.qty - (+e.note || 0))} cái ${esc(S.lines.get(e.line)?.sku)} ra khỏi thùng ${e.box}`}</td></tr>`).join("");
  pBox(); pXe();
}
const xeChip = b => { const k = D.truckOf(Q.job, b); return k ? `<div class="muted" style="font-size:13px;white-space:nowrap">Xe ${k}${outOf(k) ? " · đã xuất" : ""}${b.fixed ? " · đã sửa" : ""}</div>` : ""; }, sent = b => !!outOf(D.truckOf(Q.job, b));   // kiện đã xuất thì khóa, không hiện nút sửa
function pBox(){
  const S = Q.S, q = N.norm(Q.q), bs = [...S.boxes.values()].sort((a, b) => a.no - b.no).filter(b => !q || String(b.no) === q || N.norm(b.user ? name(b.user) : "").includes(q) || (/[a-z]/.test(q) && D.boxItems(S, b).some(x => N.norm(x.sku).includes(q))));
  $("jBox").innerHTML = bs.slice(0, 1000).map(b => `<tr><td><b style="font-size:16px">${b.no}</b>${xeChip(b)}</td><td>${esc(name(b.user))}</td><td>${b.user ? today(b.opened) : "—"}</td><td>${b.status === "open" ? "Đang đóng" : b.user ? today(b.closed) : "—"}</td><td class="r" style="white-space:nowrap" ${b.user ? `data-tm="${b.no}"` : ""}>—</td><td>${D.boxItems(S, b).map(x => `<span title="Kệ ${esc(x.locs.join(", "))}">${esc(x.sku)} <b>×${nf(x.qty)}</b></span>`).join(" · ") || "—"}</td><td class="r"><b>${nf(b.total)}</b></td><td style="white-space:nowrap">${b.status !== "done" || (sent(b) && !b.dim) ? "—" : sent(b) ? `<span class="dtflat">${D.dimText(b.dim)}</span>` : `<button class="btn sm" data-dm="${b.no}" title="Sửa kích thước">${b.dim ? D.dimText(b.dim) : "Nhập"}</button>`}</td><td class="r">${b.dim && b.status === "done" ? `<b>${D.m3(D.cbm(b.dim))}</b>` : "—"}</td><td class="r">${b.status === "done" ? `<div class="dtact" style="--w:78px 78px"><button class="btn sm" data-pr="${b.no}">${b.printed ? "In lại" : "In tem"}</button>${sent(b) ? `<button class="btn sm" data-sx="${b.no}" title="Sửa kiện đã xuất">Sửa</button>` : b.user ? `<button class="btn sm" data-ro="${b.no}">Mở lại</button>` : "<span></span>"}</div>` : ""}</td></tr>`).join("") + (bs.length > 1000 ? `<tr><td colspan="10" class="muted">Còn ${bs.length - 1000} thùng, tìm theo số thùng hoặc SKU để xem.</td></tr>` : "") || `<tr><td colspan="10" class="muted">Không có thùng nào.</td></tr>`;
  pTime();
  for (const b of $("jBox").querySelectorAll("[data-pr]")) b.onclick = async () => { const n = +b.dataset.pr; b.disabled = true; try { if (T.R.run){ await op({ type:"reprint", box:n }); T.kick(); st("jSt", `Đang in tem thùng ${n}.`, "ok"); } else await printBoxes([n]); } catch(e){ st("jSt", "Chưa in được: " + e.message, "err"); } if (b.isConnected) b.disabled = false; };   // máy này đang in tem thì ra thẳng máy in, không thì tải PDF
  for (const b of $("jBox").querySelectorAll("[data-dm]")) b.onclick = async () => { const n = +b.dataset.dm, x = Q.S.boxes.get(n), v = prompt(`Kích thước thùng ${n}, theo cm: dài x rộng x cao`, x.dim ? x.dim.join("x") : ""); if (v == null) return; const d = (v.match(/\d+/g) || []).map(Number); if (d.length !== 3 || d.some(k => k < 1 || k > 999)) return st("jSt", "Gõ đủ 3 số nguyên theo cm, ví dụ 60x40x50.", "err"); try { await op({ type:"dim", box:n, d }); st("jSt", `Đã lưu thùng ${n}: ${sizeText(d)}.` + (x.printed ? " Tem đã in còn ghi cỡ cũ, bấm “In lại” nếu cần." : ""), "ok"); } catch(e){ st("jSt", "Chưa lưu được: " + e.message, "err"); } };
  for (const b of $("jBox").querySelectorAll("[data-sx]")) b.onclick = () => fixBox(+b.dataset.sx, "jSt");
  for (const b of $("jBox").querySelectorAll("[data-ro]")) b.onclick = async () => { const n = +b.dataset.ro, why = prompt(`Mở lại thùng ${n} cho ${name(Q.S.boxes.get(n).user)} sửa. Lý do?`); if (why == null) return; try { await op({ type:"reopen", box:n, note:why }); st("jSt", `Đã mở lại thùng ${n}. Sửa xong đóng lại thì tem mới tự in, nhớ bóc tem cũ.`, "ok"); } catch(e){ st("jSt", "Chưa mở lại được: " + e.message, "err"); } };
}
/* ---------- Chia xe ---------- Mỗi ngày một file, trong file xếp thùng lên từng xe. Kế hoạch ở job.xe, kiện đã lên xe là dòng "load" (quét PDA hoặc tích tay), đọc chung bằng D.truckOf */
Q.xt = new Set(); Q.xf = null; Q.day = null; Q.xl = null;
const dm = d => d.slice(8) + "/" + d.slice(5, 7), vol = bs => bs.reduce((a, b) => a + D.cbm(b.dim), 0), pcs = bs => bs.reduce((a, b) => a + b.total, 0), outOf = k => D.outAt(Q.job, k);
const outText = k => !k ? "" : outOf(k) ? "Đã xuất 已出库 " + dhm(outOf(k)) : "Chưa xuất 未出库", xeText = b => { const k = D.truckOf(Q.job, b); return [k ? "Xe " + k : "Chưa xếp 未装车", outText(k).replace(/ [\d:]+ [\d/-]+$/, "")]; };   // xe của một kiện, dùng chung cho các file
const sumText = bs => { const m = bs.filter(b => !b.dim).length; return `${nf(pcs(bs))} cái · ${D.m3(vol(bs))} khối${m ? ` · ${m} kiện thiếu kích thước` : ""}`; };
const xeDays = () => { const g = new Map(); for (const b of Q.S.boxes.values()) if (b.at0){ const d = D.dayOf(b.at0); (g.get(d) || g.set(d, []).get(d)).push(b); } return new Map([...g].sort().map(([d, l]) => [d, l.sort((a, b) => a.no - b.no)])); };
const xeAll = () => [...xeDays().values()].flat().sort((a, b) => a.no - b.no), byDay = l => { const m = new Map(); for (const b of l){ const d = D.dayOf(b.at0); m.set(d, (m.get(d) || 0) + 1); } return [...m].sort(); };
const truckN = () => Math.max(0, ...xeAll().map(b => D.truckOf(Q.job, b)), ...Object.values(Q.job.xe || {}).flatMap(x => Object.keys(x.out).map(Number)));
const canTick = b => b.status === "done", xeRows = () => (xeDays().get(Q.day) || []).filter(b => Q.xf == null || D.truckOf(Q.job, b) === Q.xf);
const put = (id, h) => { const e = $(id); if (e._h === h) return false; e.innerHTML = e._h = h; return true; };   // vẽ lại đúng chỗ thay đổi, để đang bấm không bị mất nút
async function newest(){ const id = Q.job.id, x = await call(`ev?job=${id}&after=${Q.seq}`); if (Q.job.id === id) take(x); await reload(); }   // lấy luôn các lần quét mới của PDA, không chờ tới lượt tự cập nhật
async function sendXe(b, body, msg){ b.disabled = true; try { await call("xe", { job:Q.job.id, day:Q.day, ...body }); if (body.boxes) Q.xt.clear(); await newest(); st("xS", msg, "ok"); } catch(e){ st("xS", "Chưa làm được: " + e.message, "err"); await newest().catch(() => {}); } if (b.isConnected) b.disabled = false; }
/* Xe đã bắt đầu quét mà còn kiện chưa quét, hoặc còn người chưa bấm “Xong xe” (PDA có thể đang giữ lần quét chưa gửi) */
const lateText = t => !t || !t.on.length || outOf(t.k) ? "" : [t.left.length ? `Còn ${t.left.length} kiện chưa quét lên xe ${t.k}: ${D.ranges(t.left.map(b => b.no))}.` : "", t.crew.length ? `${t.crew.map(name).join(", ")} chưa bấm “Xong xe” trên PDA, có thể còn kiện chưa gửi về.` : ""].filter(Boolean).join("\n");
function pXe(){
  if (!$("xB")) return; const G = xeDays(), now = D.dayOf(new Date().toISOString()), J = Q.job; $("xC").hidden = $("xDl").hidden = !G.size; if (!G.size){ put("xD", `<span class="muted">Chưa có kiện nào đóng xong.</span>`); put("xT", ""); $("xLg").hidden = true; return; }
  if (!G.has(Q.day)){ const gone = l => l.every(b => outOf(D.truckOf(J, b))); Q.day = ([...G].find(([, l]) => !gone(l)) || [...G].pop())[0]; Q.xt.clear(); Q.xf = null; }
  const all = G.get(Q.day), n = truckN(), whole = xeAll(), at = k => all.filter(b => D.truckOf(J, b) === k), of = k => whole.filter(b => D.truckOf(J, b) === k), ks = Array.from({ length:n }, (_, i) => i + 1), left = of(0); if (Q.xf > n) Q.xf = null; for (const x of Q.xt) if (!all.some(b => b.no === x && canTick(b))) Q.xt.delete(x);
  if ([...Q.xt].some(x => !sent(Q.S.boxes.get(x)))) for (const x of Q.xt) if (sent(Q.S.boxes.get(x))) Q.xt.delete(x);   // kiện đã xuất và chưa xuất không tích chung, vì cách làm khác nhau
  if (put("xD", [...G].map(([d, l]) => `<button data-d="${d}" aria-pressed="${d === Q.day}" style="flex:1 1 220px;max-width:460px;text-align:left;cursor:pointer;color:var(--ink);font:inherit;border:2px solid ${d === Q.day ? "var(--lav-ink)" : "var(--line)"};border-radius:14px;padding:12px 14px;background:${d === Q.day ? "var(--lav)" : "var(--paper)"}"><b style="font-size:17px">File ngày ${dm(d)}</b><div class="muted" style="font-size:13px;margin-top:3px">${l.length} kiện · ${sumText(l)} · ${d < now ? "đã chốt" : "đang đóng"}</div></button>`).join(""))) for (const b of $("xD").querySelectorAll("[data-d]")) b.onclick = () => { Q.day = b.dataset.d; Q.xt.clear(); Q.xf = null; Q.xl = null; st("xS", ""); pXe(); };
  const tk = all.filter(b => Q.xt.has(b.no)), free = ks.filter(k => !outOf(k)), to = free.length ? free : [n + 1], dis = tk.length ? "" : " disabled";
  const T = D.trucks(J, Q.S);
  const gone = tk.filter(sent), from = [...new Set(gone.map(b => D.truckOf(J, b)))].sort((a, b) => a - b);
  if (gone.length){ if (put("xBar", `<b style="font-size:16px">Đang tích ${gone.length} kiện đã xuất theo xe ${from.join(", ")}</b><span class="spacer"></span><button class="btn primary" data-mv="1">Chuyển xe</button><button class="btn" data-mv="0">Bỏ khỏi xe ${from.join(", ")}</button>`)) for (const b of $("xBar").querySelectorAll("[data-mv]")) b.onclick = () => moveBoxes([...Q.xt].sort((a, b) => a - b), b.dataset.mv === "0"); }
  else if (put("xBar", `<b style="font-size:16px">${tk.length ? `Đang tích ${tk.length} kiện · ${sumText(tk)}` : "Tích kiện muốn cho đi trước"}</b><span class="spacer"></span>${to.map((k, i) => `<button class="btn${i ? "" : " primary"}" data-to="${k}"${dis}>Xếp vào xe ${k}</button>`).join("")}${free.length ? `<button class="btn" data-to="${n + 1}"${dis}>Thêm xe ${n + 1}</button>` : ""}${tk.some(b => D.truckOf(J, b)) ? `<button class="btn" data-to="0">Bỏ khỏi xe</button>` : ""}${tk.length ? `<div class="row" style="flex-wrap:wrap;flex-basis:100%;justify-content:flex-end;gap:8px"><span class="muted" style="font-size:14px">Đã nằm trên xe mà PDA quét sót:</span>${to.map(k => `<button class="btn sm" data-to="${k}" data-ld="1">Đã lên xe ${k}</button>`).join("")}</div>` : ""}`)) for (const b of $("xBar").querySelectorAll("[data-to]")) b.onclick = () => {
    const k = +b.dataset.to, ld = !!b.dataset.ld, x = [...Q.xt].map(n => Q.S.boxes.get(n)), mv = x.filter(y => y.load && y.load.k !== k), ns = x.map(y => y.no);
    if (mv.length && !confirm(k ? `${mv.length} kiện đã lên xe khác: ${mv.slice(0, 12).map(y => `${y.no} (xe ${y.load.k}, ${name(y.load.user)})`).join(", ")}${mv.length > 12 ? "…" : ""}.\n\nChuyển sang xe ${k}?` : `${mv.length} kiện đã được quét lên xe: ${D.ranges(mv.map(y => y.no))}.\n\nVẫn bỏ khỏi xe?`)) return;
    return sendXe(b, { boxes:ns, to:k, ...(ld ? { load:1 } : {}), ...(mv.length ? { move:1 } : {}) }, ld ? `Đã ghi ${ns.length} kiện đã lên xe ${k}.` : k ? `Đã xếp ${ns.length} kiện vào xe ${k}.` : `Đã bỏ ${ns.length} kiện khỏi xe.`); };
  if (put("xF", [[null, "Tất cả", all.length], [0, "Chưa xếp", at(0).length], ...ks.map(k => [k, "Xe " + k, at(k).length])].map(([k, t, c]) => `<button class="btn sm" data-f="${k ?? ""}" aria-selected="${Q.xf === k}">${t} · ${c}</button>`).join(""))) for (const b of $("xF").children) b.onclick = () => { Q.xf = b.dataset.f === "" ? null : +b.dataset.f; Q.xl = null; Q.xt.clear(); pXe(); };
  const rows = xeRows(), canA = rows.filter(canTick), can = canA.some(b => !sent(b)) ? canA.filter(b => !sent(b)) : canA; $("xAll").checked = can.length > 0 && can.every(b => Q.xt.has(b.no)); $("xAll").disabled = !can.length;
  put("xB", rows.map(b => { const k = D.truckOf(J, b); return `<tr data-n="${b.no}" style="cursor:${canTick(b) ? "pointer" : "default"}"><td><input type="checkbox" data-x="${b.no}" aria-label="Tích kiện ${b.no}" ${canTick(b) ? "" : "disabled"} style="width:18px;height:18px"></td><td><b style="font-size:16px">${b.no}</b></td><td>${D.boxItems(Q.S, b).map(x => `${esc(x.sku)} <b>×${nf(x.qty)}</b>`).join(" · ") || "—"}</td><td class="r">${nf(b.total)}</td><td>${b.dim ? D.dimText(b.dim) : `<span style="color:var(--sun-ink,#8a5a00)">chưa có</span>`}</td><td class="r">${b.dim ? D.m3(D.cbm(b.dim)) : "—"}</td><td style="white-space:nowrap">${b.status === "open" ? "đang mở sửa" : k ? `<b>Xe ${k}</b>${outOf(k) ? " · đã xuất" : b.load ? ` · đã lên xe<div class="muted" style="font-size:13px">${esc(name(b.load.user))} ${b.load.hand ? "tích tay" : "quét"}</div>` : T[k - 1].on.length ? `<div style="font-size:13px;color:var(--sun-ink,#8a5a00)">chưa quét</div>` : ""}` : `<span class="muted">chưa xếp</span>`}${b.fixed ? `<div style="font-size:13px;color:var(--sun-ink,#8a5a00)">đã sửa sau khi xuất</div>` : ""}</td><td class="r">${k && outOf(k) && b.status === "done" ? `<button class="btn sm" data-sx="${b.no}">Sửa</button>` : ""}</td></tr>`; }).join("") || `<tr><td colspan="8" class="muted">Không có kiện nào.</td></tr>`);
  for (const c of $("xB").querySelectorAll("[data-x]")) c.checked = Q.xt.has(+c.dataset.x);
  $("xB").onmousedown = e => { if (e.shiftKey) e.preventDefault(); };
  $("xB").onclick = e => { const sx = e.target.closest("[data-sx]"); if (sx) return fixBox(+sx.dataset.sx, "xS"); const tr = e.target.closest("[data-n]"), no = tr && +tr.dataset.n, rs = xeRows(), at = rs.findIndex(b => b.no === no); if (at < 0 || !canTick(rs[at])) return; const on = !Q.xt.has(no); if (on) for (const x of Q.xt) if (sent(Q.S.boxes.get(x)) !== sent(rs[at])) Q.xt.delete(x); const from = e.shiftKey ? rs.findIndex(b => b.no === Q.xl) : -1;   // giữ Shift: cả dãy theo dòng vừa bấm
    for (const b of from < 0 ? [rs[at]] : rs.slice(Math.min(at, from), Math.max(at, from) + 1)) if (canTick(b) && sent(b) === sent(rs[at])) Q.xt[on ? "add" : "delete"](b.no); Q.xl = no; pXe(); };
  const fx = k => outOf(k) ? new Set(Q.S.fixes.filter(f => f.k === k || f.a === "xe" && f.to === k).map(f => f.no)).size : 0;   // số kiện của xe này bị sửa sau khi xe đã đi
  const ofN = k => xeAll().filter(b => D.truckOf(Q.job, b) === k), box = (t, l, x, k) => `<div class="card" style="flex:1 1 240px;margin:0"><div class="row"><h2>${t}</h2><span class="spacer"></span>${x}</div><div style="font-size:23px;font-weight:800">${k && T[k - 1].on.length ? `${T[k - 1].on.length} / ${l.length} kiện đã lên xe` : `${l.length} kiện`}</div>${k && fx(k) ? `<div style="font-size:14px;color:var(--sun-ink,#8a5a00)">Sửa sau khi xuất: ${fx(k)} kiện</div>` : ""}${k && T[k - 1].on.length && !outOf(k) ? `${T[k - 1].left.length ? `<div style="font-size:14px;color:var(--sun-ink,#8a5a00);overflow-wrap:anywhere">Chưa quét ${T[k - 1].left.length} kiện: ${D.ranges(T[k - 1].left.map(b => b.no))}</div>` : ""}${T[k - 1].crew.length ? `<div class="muted" style="font-size:13px">Đang quét: ${T[k - 1].crew.map(u => esc(name(u))).join(", ")}</div>` : ""}` : ""}<div class="muted" style="font-size:14px">${sumText(l)}</div><div class="muted" style="font-size:13px;overflow-wrap:anywhere">${l.length ? `Đóng ngày ${byDay(l).map(([d, c]) => `${dm(d)}: ${c} kiện`).join(", ")}<br>Kiện ${D.ranges(l.map(b => b.no))}` : ""}</div>${bia(k).length ? `<div style="border-top:1px solid var(--line);margin-top:8px;padding-top:8px;font-size:14px"><b>Hàng ngoài file: ${ngTom(bia(k))}</b>${bia(k).map(x => `<div style="margin-top:4px;overflow-wrap:anywhere">${LOAI[x.t][0]}: ${esc(x.n)}, <b>${nf(x.q)} ${esc(x.u)}</b>${x.c ? `<div class="muted" style="font-size:13px">${nf(x.c)} kiện${x.d ? ` × ${x.d.map(nf).join(" × ")} cm = ${m3t(x.v)} khối` : ", chưa có cỡ"}</div>` : ""}</div>`).join("")}${ngK(bia(k)) ? `<div style="margin-top:6px"><b>Cả xe: ${nf(l.length + ngK(bia(k)))} kiện · ${m3t(vol(l) + ngV(bia(k)))} khối</b></div>` : ""}</div>` : ""}${l.length || bia(k).length ? `<div class="row" style="flex-wrap:wrap;margin-top:8px">${l.length ? `<button class="btn sm" data-fx="${k || 0}">File chi tiết</button>` : ""}${k ? `${l.length ? `<button class="btn sm" data-bg="${k}">Phiếu bàn giao${fx(k) ? ", in lại" : ""}</button>` : ""}<button class="btn sm" data-bi="${k}">Hàng ngoài file</button>` : ""}</div>` : ""}</div>`;
  if (put("xT", ks.map(k => box("Xe " + k, of(k), (outOf(k) ? `<span class="nxchip">Đã xuất ${dhm(outOf(k))}</span><button class="btn sm" data-o="${k}" data-v="">Hủy</button>` : `<button class="btn sm" data-o="${k}" data-v="1"${of(k).length ? "" : " disabled"}>Đánh dấu đã xuất</button>`), k)).join("") + box("Chưa xếp", left, ""))) for (const b of $("xT").querySelectorAll("[data-fx]")) b.onclick = () => dayExcel(+b.dataset.fx);
  for (const b of $("xT").querySelectorAll("[data-bi]")) b.onclick = () => biaBox(+b.dataset.bi);
  for (const b of $("xT").querySelectorAll("[data-bg]")) b.onclick = async () => { const k = +b.dataset.bg; await newest().catch(() => {}); const w = lateText(D.trucks(Q.job, Q.S)[k - 1]); if (!w || confirm(`${w}\n\nVẫn mở phiếu bàn giao, ghi đủ ${ofN(k).length} kiện?`)) handover(k); };
  for (const b of $("xT").querySelectorAll("[data-o]")) b.onclick = async () => { const k = +b.dataset.o, on = !!b.dataset.v; if (on) await newest().catch(() => {});
    if (!confirm(on ? `${on ? (w => w && w + "\n\n")(lateText(D.trucks(Q.job, Q.S)[k - 1])) : ""}Xe ${k} chở ${ofN(k).length} kiện, ${sumText(ofN(k))}${bia(k).length ? `, kèm hàng ngoài file: ${ngTom(bia(k))}` : ""}.\n\nĐánh dấu đã xuất? PDA sẽ không sửa hay gộp các kiện này được nữa. Quản lý vẫn sửa và chuyển xe được ở mục này.` : `Hủy dấu đã xuất của xe ${k}? Các kiện trên xe sửa lại được.`)) return; return sendXe(b, { truck:k, out:on }, on ? `Xe ${k} đã xuất.` : `Đã hủy dấu xuất của xe ${k}.`); };
  $("xLg").hidden = !Q.S.fixes.length; put("xLg", `<h2>Đã sửa sau khi xuất</h2><div class="tblwrap" style="max-height:320px;overflow:auto"><table><thead><tr><th>Lúc</th><th>Ai</th><th>Việc</th><th>Lý do</th></tr></thead><tbody>${Q.S.fixes.slice().reverse().map(f => `<tr><td style="white-space:nowrap">${dhm(f.at)}</td><td>${esc(name(f.user))}</td><td>${fixText(f)}</td><td>${esc(f.why)}</td></tr>`).join("")}</tbody></table></div>`);
  $("xX").textContent = `Xem và tải Excel ngày ${dm(Q.day)}`;
}
/* ---------- Sửa kiện đã xuất ---------- Xe vẫn giữ dấu và giờ xuất, chỉ kiện được chọn thay đổi. Bắt buộc ghi lý do */
function sheet(title, body, okT, go, why = true){   // hộp thoại: go() trả lời nhắn khi xong, báo lỗi thì để nguyên cho sửa tiếp
  document.getElementById("dtFix")?.remove(); const back = document.activeElement, o = document.createElement("div"); o.id = "dtFix"; o.className = "dtcard";
  o.innerHTML = `<form class="card" role="dialog" aria-modal="true" aria-labelledby="fT" style="width:580px;max-width:100%;max-height:92vh;overflow:auto;align-items:stretch;text-align:left"><h2 id="fT" style="font-size:20px">${title}</h2>${body}${why ? `<label style="display:grid;gap:5px"><b>Lý do</b><input id="fW" maxlength="200" autocomplete="off" placeholder="Ví dụ: ghi nhầm xe lúc xếp" style="${INP}"></label>` : ""}<div class="status" id="fS" role="status"></div><div class="row" style="justify-content:flex-end"><button class="btn" type="button" id="fX">Thôi</button><button class="btn primary" id="fG">${okT}</button></div></form>`;
  const shut = () => { o.remove(); document.removeEventListener("keydown", k); if (back?.isConnected) back.focus(); }, k = e => { if (e.key === "Escape") shut(); }; let busy = false, id = uid();
  document.body.appendChild(o); document.addEventListener("keydown", k); $("fX").onclick = shut;
  o.querySelector("form").onsubmit = async e => { e.preventDefault(); if (busy) return; const note = why ? $("fW").value.trim() : ""; try { if (why && !note){ $("fW").focus(); throw new Error("ghi lý do rồi mới lưu được"); } busy = true; $("fG").disabled = true; st("fS", "Đang lưu…"); await go(note, id); shut(); } catch(x){ if ($("fS")) st("fS", "Chưa lưu: " + x.message, "err"); } busy = false; if ($("fG")) $("fG").disabled = false; };   // giữ nguyên mã thao tác: mất mạng bấm lại không ghi đôi
  o.addEventListener("input", () => { id = uid(); st("fS", ""); }); o.addEventListener("click", e => { if (e.target.closest("[data-k]")){ id = uid(); st("fS", ""); } });   // đổi nội dung thì là lần lưu khác
  return o;
}
const INP = "border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--paper);color:var(--ink);font:inherit;min-width:0", sheets = ks => `In lại phiếu bàn giao xe ${[...new Set(ks)].filter(Boolean).sort((a, b) => a - b).join(", ")}.`;
async function sendFix(act, body){ const j = await call(act, { job:Q.job.id, after:Q.seq, ...body }); take(j); await reload(); }
function moveBoxes(ns, off){
  const from = [...new Set(ns.map(n => D.truckOf(Q.job, Q.S.boxes.get(n))))], n = truckN(), ks = Array.from({ length:n + 1 }, (_, i) => i + 1).filter(k => !from.includes(k)); let to = off ? 0 : null;
  const say = () => to == null ? "Chọn xe muốn chuyển sang." : !to ? "Kiện coi như còn ở kho, chưa xếp xe nào. Muốn cho đi thì xếp xe và quét PDA lại." : outOf(to) ? `Xe ${to} đã đi: kiện tính là đã xuất theo xe ${to}, lấy giờ của xe ${to}.` : `Xe ${to} chưa đi: kiện coi như còn ở kho, lên xe thì quét PDA lại.`;
  const o = sheet(off ? `Bỏ kiện ${D.ranges(ns)} khỏi xe ${from.join(", ")}` : `Chuyển kiện ${D.ranges(ns)} từ xe ${from.join(", ")} sang`, `${off ? "" : `<div class="row" id="fK" style="flex-wrap:wrap;justify-content:flex-start">${ks.map(k => `<button class="btn" type="button" data-k="${k}" aria-pressed="false">${k > n ? `Thêm xe ${k}` : `Xe ${k} · ${outOf(k) ? "đã xuất " + dhm(outOf(k)) : "chưa đi"}`}</button>`).join("")}</div>`}<div class="muted" id="fN" style="font-size:14px">${say()}</div>`, off ? `Bỏ ${ns.length} kiện` : `Chuyển ${ns.length} kiện`, async (note, id) => {
    if (to == null) throw new Error("chọn xe đã"); await sendFix("chuyen", { uid:id, boxes:ns, to, note }); Q.xt.clear(); pXe(); st("xS", `${to ? `Đã chuyển ${ns.length} kiện sang xe ${to}.` : `Đã bỏ ${ns.length} kiện khỏi xe ${from.join(", ")}.`} ${sheets([...from, outOf(to) ? to : 0])}`, "ok"); });
  for (const b of o.querySelectorAll("[data-k]")) b.onclick = () => { to = +b.dataset.k; for (const x of o.querySelectorAll("[data-k]")){ x.classList.toggle("primary", x === b); x.setAttribute("aria-pressed", x === b); } $("fN").textContent = say(); };
  (o.querySelector("[data-k]") || $("fW")).focus();
}
/* ---------- Hàng ngoài file đi kèm xe ---------- Thùng bìa, phụ kiện, thanh lý… không có mã trong phiếu. Job.bia[số xe] = { i: [dòng], by, at }, dòng = [loại, tên, số lượng, đơn vị, số kiện, cỡ một kiện hoặc null].
   Dòng cũ của hộp bìa là [dài, rộng, cao, số cái]: cỡ hộp lúc dựng lên nên không tính khối. Số kiện và số khối cộng vào cả xe, số lượng không cộng vào số cái của phiếu. Để chung thùng với hàng của phiếu thì 0 kiện, không tính khối lần nữa */
const LOAI = { bia:["Thùng bìa", "纸箱"], pk:["Phụ kiện", "配件"], tl:["Thanh lý", "处理品"], khac:["Khác", "其他"] }, DV = { "cái":"个", "bộ":"套", "cuộn":"卷", "gói":"包", "túi":"袋", "tấm":"张", "đôi":"双", "kg":"公斤", "hộp":"盒" };
const ngMo = x => { const [t, n, q, u, c, d] = x.length === 4 ? ["bia", "", x[3], "cái", 0, null] : x; return { t, n: x.length === 4 ? `Hộp ${biaD(x)}` : n, cn: x.length === 4 ? `纸箱 ${biaD(x)}` : n, q, u, c, d, v: d ? c * D.cbm(d) : 0 }; }, biaD = x => x.slice(0, 3).map(nf).join("×");
const biaRaw = k => k && Q.job.bia?.[k]?.i || [], bia = k => biaRaw(k).map(ngMo), ngK = l => l.reduce((t, x) => t + x.c, 0), ngV = l => l.reduce((t, x) => t + x.v, 0), m3t = v => D.m3(v);
/* "43 kiện, 3,710 khối" và phần không có kiện riêng: "4.000 cái không tính khối". cn: chữ Trung cho file khách */
const ngTom = (l, cn) => { const c = ngK(l), v = ngV(l), n = x => cn ? x.toLocaleString("en-US") : nf(x), M = new Map(), no = l.filter(x => x.c && !x.d).reduce((t, x) => t + x.c, 0); for (const x of l) if (!x.c) M.set(x.u, (M.get(x.u) || 0) + x.q); const r = [...M].map(([u, q]) => n(q) + " " + (cn ? DV[u] || u : u)).join(", ");
  return [c && (cn ? `${n(c)} 箱, ${v.toFixed(3)} m³` : `${n(c)} kiện, ${m3t(v)} khối`), no && (cn ? `${n(no)} 箱未量尺寸` : `${n(no)} kiện thiếu cỡ`), r && (cn ? `${r}（未计体积）` : `${r} không tính khối`)].filter(Boolean).join(cn ? "; " : ", "); };
function biaBox(k){
  const raw = biaRaw(k), was = raw.map(ngMo), so = v => v == null || v === "" ? "" : String(v).replace(".", ","), F = (t, m, v, n, a = "") => `<label><span>${t}</span><input inputmode="${m}" maxlength="${n}" autocomplete="off" value="${esc(v)}" ${a} style="${INP}"></label>`;
  const row = (x, i) => `<div class="fI ngR"${i >= 0 ? ` data-cu="${i}"` : ""}><label><span>Loại</span><select style="${INP}">${Object.entries(LOAI).map(([v, [t]]) => `<option value="${v}"${x?.t === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>${F("Tên hàng", "text", x?.n || "", 80)}${F("Số lượng", "decimal", so(x?.q), 9, 'class="r"')}${F("Đơn vị", "text", x?.u || "cái", 12, 'list="ngDv"')}${F("Số kiện, bó", "numeric", x?.c || "", 5, 'class="r"')}${["Dài cm", "Rộng cm", "Cao cm"].map((t, j) => F(t, "decimal", so(x?.d?.[j]), 6, 'class="r"')).join("")}<div class="ngV"><span>Khối</span><b></b></div><button class="btn sm" type="button" data-k="bo">Bỏ</button></div>`;
  const o = sheet(`Hàng ngoài file đi kèm xe ${k}`, `<div id="fL" class="ngL">${(was.length ? was : [null]).map((x, i) => row(x, was.length ? i : -1)).join("")}</div><datalist id="ngDv">${Object.keys(DV).map(u => `<option>${u}</option>`).join("")}</datalist><div class="row" style="flex-wrap:wrap"><button class="btn sm" type="button" id="fB">Thêm dòng</button><span class="spacer"></span><b id="fN"></b></div>
    <ul class="muted ngH"><li><b>Đóng thùng riêng:</b> đo phủ bì cả thùng.</li><li><b>Thùng bìa gấp phẳng:</b> đo một bó, ghi số bó. Không lấy cỡ hộp dựng lên.</li><li><b>Đồ để trần:</b> đo chỗ dài nhất, rộng nhất, cao nhất.</li><li><b>Để chung thùng với hàng của phiếu:</b> bỏ trống số kiện và cỡ, vì thùng đó đã đo rồi.</li></ul>`, "Lưu", async () => {
    const l = read(); if (JSON.stringify(l) === JSON.stringify(raw)) throw new Error("chưa đổi gì"); await call("bia", { job:Q.job.id, truck:k, i:l, was:raw }); await reload(); pXe(); st("xS", `${l.length ? `Đã ghi hàng ngoài file đi kèm xe ${k}: ${ngTom(l.map(ngMo))}.` : `Đã bỏ hàng ngoài file của xe ${k}.`} ${sheets([k])}`, "ok"); }, false);
  o.querySelector("form").style.width = "1040px";
  const rows = () => [...o.querySelectorAll(".fI")], ins = r => [...r.querySelectorAll("select,input")], size = v => /^\d{1,3}([.,]\d)?$/.test(v) && parseFloat(v.replace(",", ".")) > 0 ? parseFloat(v.replace(",", ".")) : null, count = v => /^(\d{1,7}|\d{1,3}(\.\d{3})+)$/.test(v) && +v.replace(/\./g, "") > 0 ? +v.replace(/\./g, "") : null, sl = v => /^\d{1,6},\d$/.test(v) && parseFloat(v.replace(",", ".")) > 0 ? parseFloat(v.replace(",", ".")) : count(v);   // cỡ: 34,5 hay 34.5; số lượng: 2000 hay 2.000, lẻ thì 12,5
  const read = () => { const l = []; for (const r of rows()){ const I = ins(r), [t, n, q, u, c, ...d] = I.map(i => i.value.trim().replace(/\s+/g, " ")), hong = (i, m) => { I[i].focus(); throw new Error(m); }; if (!n && !q && !c && d.every(x => !x)) continue;
      if (!n) hong(1, "ghi tên hàng"); if (sl(q) == null) hong(2, "số lượng phải là số lớn hơn 0"); if (!u) hong(3, "ghi đơn vị, ví dụ cái, bộ, cuộn"); if (c && count(c) == null) hong(4, "số kiện phải là số nguyên từ 1 trở lên"); const co = d.some(Boolean), z = d.map(size); if (co && z.includes(null)) hong(5 + z.indexOf(null), "cỡ phải đủ dài, rộng, cao, tính bằng cm, lẻ được một số (ví dụ 34,5)"); if (co && !c) hong(4, "có cỡ thì ghi cả số kiện hoặc số bó");
      let x = [t, n, sl(q), u, c ? count(c) : 0, co ? z : null]; const cu = r.dataset.cu != null && was[r.dataset.cu], cr = cu && raw[r.dataset.cu]; if (cr?.length === 4 && JSON.stringify(x) === JSON.stringify([cu.t, cu.n, cu.q, cu.u, 0, null])) x = cr;   // dòng hộp bìa cũ không sửa thì giữ nguyên
      if (l.some(y => JSON.stringify([ngMo(y).t, ngMo(y).n, ngMo(y).u, ngMo(y).d]) === JSON.stringify([t, n, u, co ? z : null]))) hong(1, `${n} ghi hai dòng giống nhau, gộp lại một dòng`); l.push(x); } return l; };
  const draw = () => { let C = 0, V = 0; for (const r of rows()){ const v = ins(r).map(i => i.value.trim()), c = count(v[4]) || 0, d = v.slice(5).map(size), m = c && !d.includes(null) ? c * D.cbm(d) : 0; C += c; V += m; r.querySelector(".ngV b").textContent = m ? m3t(m) : c ? "thiếu cỡ" : "–"; } $("fN").textContent = `Cộng ${nf(C)} kiện, ${m3t(V)} khối`; }; o.oninput = draw; draw();
  $("fL").onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; b.closest(".fI").remove(); if (!rows().length) $("fL").insertAdjacentHTML("beforeend", row()); draw(); };
  $("fB").onclick = () => { $("fL").insertAdjacentHTML("beforeend", row()); draw(); ins(rows().at(-1))[1].focus(); }; o.querySelector(was.length ? "#fB" : ".fI input").focus();
}
/* Bảng hàng ngoài file ở cuối trang của xe trong file Excel: thêm vào rows, trả về phần layout. Số lượng, cỡ, khối nằm thẳng cột với bảng hàng. x = [số kiện, số khối của hàng theo phiếu] để ra dòng cả xe */
function ngRows(A, l, [n0, v0], cn){
  if (!l.length) return {}; const at = A.length, r6 = v => Math.round(v * 1e6) / 1e6, c = ngK(l), v = ngV(l), lo = x => LOAI[x][+!!cn];
  A.push([""], [cn ? "随车附带品（出库单以外，不计入件数）" : "HÀNG NGOÀI FILE ĐI KÈM · 随车附带品"], cn ? ["类别", "名称", "", "数量", "箱/捆数", "长 (cm)", "宽 (cm)", "高 (cm)", "体积 (m³)"] : ["Loại\n类别", "Tên hàng\n名称", "", "Số lượng\n数量", "Số kiện, bó\n箱/捆数", "Dài (cm)\n长", "Rộng (cm)\n宽", "Cao (cm)\n高", "Số khối (m³)\n体积"],
    ...l.map(x => [cn ? lo(x.t) : LOAI[x.t].join("\n"), cn ? x.cn : x.n, "", cn ? `${x.q.toLocaleString("en-US")} ${DV[x.u] || x.u}` : `${nf(x.q)} ${x.u}`, x.c || "", ...(x.d || ["", "", ""]), x.d ? r6(x.v) : ""]),
    [cn ? "附带品合计" : "Cộng hàng ngoài file", "", "", "", c || "", "", "", "", v ? r6(v) : ""], [cn ? "整车合计" : "Cả xe 整车合计", "", "", "", n0 + c, "", "", "", r6(v0 + v)]);
  return { small:{ at, w:9 } };
}
function fixBox(no, at){
  const b = Q.S.boxes.get(no), k = D.truckOf(Q.job, b), was = new Map(D.boxItems(Q.S, b).map(x => [x.sku, x.qty])), n = b.total, d0 = b.dim || ["", "", ""], ks = [...was.keys()];
  const left = s => { const x = Q.S.skus.get(s); return x.ids.reduce((a, i) => a + Q.S.lines.get(i).qty, 0) - x.old - x.got; }, row = s => `<div class="row fI" data-s="${esc(s)}" style="flex-wrap:wrap;gap:2px 10px;justify-content:flex-start"><span style="flex:1 1 170px;min-width:0;overflow-wrap:anywhere;font-weight:600">${esc(s)}</span><input type="number" inputmode="numeric" min="0" step="1" value="${was.get(s) ?? ""}" aria-label="Số cái ${esc(s)}" style="${INP};width:96px"><span class="muted" style="font-size:13px;flex:0 1 150px"></span></div>`;
  const o = sheet(`Sửa kiện ${no}, đã xuất theo xe ${k}`, `<b>Hàng trong kiện (cái)</b><div id="fL" style="display:grid;gap:7px">${ks.map(row).join("")}</div><div class="row" style="flex-wrap:nowrap"><input id="fA" list="fD" placeholder="Thêm SKU khác của phiếu" aria-label="Thêm SKU" autocomplete="off" style="${INP};flex:1"><button class="btn" type="button" id="fB">Thêm</button><datalist id="fD">${[...Q.S.skus.keys()].filter(s => left(s) > 0).slice(0, 2000).map(s => `<option value="${esc(s)}">`).join("")}</datalist></div>
    <b>Kích thước (cm)</b><div class="row" id="fZ" style="justify-content:flex-start">${["Dài", "Rộng", "Cao"].map((t, i) => `<input type="number" inputmode="numeric" min="1" max="999" step="1" value="${d0[i]}" aria-label="${t}" placeholder="${t}" style="${INP};width:86px">`).join("<span>×</span>")}</div><div class="muted" id="fN" style="font-size:14px"></div>`, "Lưu", async (note, id) => {
    const c = diff(), z = size(); if (!c.length && !z) throw new Error("chưa đổi gì"); await sendFix("sua", { uid:id, box:no, n, items:Object.fromEntries(c), ...(z ? { d:z } : {}), note }); st(at, `Đã sửa kiện ${no}. ${sheets([k])}`, "ok"); });
  const num = i => { const v = i.value.trim(); if (!/^\d{1,6}$/.test(v)) throw new Error("số lượng và kích thước phải là số nguyên"); return +v; };
  const diff = () => [...o.querySelectorAll(".fI")].map(r => [r.dataset.s, num(r.querySelector("input"))]).filter(([s, q]) => q !== (was.get(s) || 0)), size = () => { const l = [...$("fZ").querySelectorAll("input")]; if (l.every(i => !i.value.trim()) && !b.dim) return null; const d = l.map(num); return b.dim && d.join() === b.dim.join() ? null : d; };
  const draw = () => { let sum = 0, back = []; for (const r of o.querySelectorAll(".fI")){ const s = r.dataset.s, a = was.get(s) || 0, q = +r.querySelector("input").value || 0; sum += q; r.lastElementChild.textContent = q === a ? "" : a ? `trước là ${nf(a)}` : `còn ${nf(left(s))} chưa đóng`; if (q < a) back.push(`${nf(a - q)} cái ${s}`); }
    $("fN").textContent = `Kiện có ${nf(sum)} cái${sum === n ? "" : `, trước là ${nf(n)}`}.${back.length ? ` ${back.join(", ")} quay về “chưa nhặt”.` : ""}`; };
  $("fB").onclick = () => { const v = D.clean($("fA").value), s = [...Q.S.skus.keys()].find(x => D.clean(x) === v); if (!s) return st("fS", "Phiếu này không có mã đó.", "err"); st("fS", ""); $("fA").value = ""; let r = [...o.querySelectorAll(".fI")].find(x => x.dataset.s === s); if (!r){ $("fL").insertAdjacentHTML("beforeend", row(s)); r = $("fL").lastElementChild; } r.querySelector("input").focus(); draw(); };
  $("fA").onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); $("fB").click(); } }; o.oninput = draw; draw(); o.querySelector(".fI input")?.select();
}
/* Mỗi xe một trang chi tiết theo SKU, dùng chung cho file theo xe, file của một ngày và file tổng. Gửi được cho khách: không có ô tích (tích trên web) và chữ ký (ở phiếu bàn giao). d: ngày của file một ngày, không có là đọc hết các ngày */
const xePart = all => { const J = Q.job, of = k => all.filter(b => D.truckOf(J, b) === k); return Array.from({ length:truckN() }, (_, i) => [i + 1, of(i + 1)]).concat([[0, all.filter(b => !D.truckOf(J, b))]]).filter(x => x[1].length); }, xeName = k => k ? "Xe " + k : "Chưa xếp";
function xeSheets(part, d, tong){   // tong: trang xe trong file tổng, tên trang theo mẫu của khách, cột giống trang đầu
  const go = !d, ng = go && !tong, nm = k => tong ? k ? `${k}号车` : "已封箱未装车清单" : xeName(k), hb = k => go ? bia(k) : [];
  const J = Q.job, r6 = v => Math.round(v * 1e6) / 1e6; return part.map(([k, l]) => { const A = [[(k ? `DANH SÁCH KIỆN XE ${k} · ${k}号车装箱清单` : "KIỆN CHƯA XẾP XE · " + (tong ? "已封箱未装车清单" : "未装车")) + (go ? "" : ` · ${dm(d)}`)], ["Số kiện\n箱号", "Mã kiện\n箱唛", "SKU", "Số lượng\n件数", "Tổng cả kiện\n整箱件数", "Dài (cm)\n长", "Rộng (cm)\n宽", "Cao (cm)\n高", "Số khối (m³)\n体积", ...(ng ? ["Ngày đóng\n封箱日期"] : [])]];
    for (const b of l) D.boxItems(Q.S, b).forEach((x, i) => A.push([b.no, D.boxCode(J, b.no), x.sku, x.qty, i ? "" : b.total, ...(!i && b.dim ? [...b.dim, r6(D.cbm(b.dim))] : ["", "", "", ""]), ...(ng ? [i ? "" : dm(D.dayOf(b.at0))] : [])])); A.push(["Cộng 合计", `${l.length} kiện 箱`, "", pcs(l), "", "", "", "", r6(vol(l)), ...(ng ? [""] : [])]);
    const end = A.length - 1, mg = joinRows(A, [0, 1, 4, 5, 6, 7, 8, ...(ng ? [9] : [])], 2), sm = ngRows(A, hb(k), [l.length, vol(l)]);
    return { name:nm(k), ...(go ? { one:{ name:xeName(k), file:k ? `Chi_tiet_xe_${k}_${J.ord}.xlsx` : `Chua_xep_xe_${J.ord}.xlsx` } } : {}), rows:A, print:true, merges:mg, cols:[11, 16, 20, 11, 16, 11, 12, 11, 15, ...(ng ? [12] : [])], foot:"tờ 页 &amp;P/&amp;N", layout:{ title:[0], head:[1], headH:36, total:[end], group:true, filter:true, rowH:21, dec3:8, ...sm } }; });
}
function dayExcel(xe){   // xe: file theo xe, đọc hết các ngày và mở thẳng trang của xe đó; xe = 0: các kiện chưa xếp. Không có xe: file của ngày đang chọn
  const J = Q.job, go = xe != null, d = go ? null : Q.day, all = go ? xeAll().filter(b => xe ? D.truckOf(Q.job, b) : !D.truckOf(Q.job, b)) : xeDays().get(d), r6 = v => Math.round(v * 1e6) / 1e6, L = c => ({ title:[0], head:[1], total:[c] });
  const part = xePart(all), nm = xeName, hb = k => go ? bia(k) : [], tl = part.flatMap(([k]) => hb(k)), tb = tl.length, tk = ngK(tl), fd = d && `${dm(d).replace("/", "-")}-${d.slice(0, 4)}`;
  const T0 = [["TỔNG HỢP THEO XE · 车辆汇总" + (go ? "" : ` · ${dm(d)}`)], ["Xe\n车辆", "Số kiện\n箱数", "Số cái\n件数", "Số khối (m³)\n体积", ...(tb ? ["Hàng ngoài file\n随车附带品"] : []), ...(tk ? ["Khối cả xe (m³)\n整车体积"] : []), "Trạng thái\n状态", "Các kiện\n箱号"], ...part.map(([k, l]) => [nm(k), l.length, pcs(l), r6(vol(l)), ...(tb ? [ngTom(hb(k))] : []), ...(tk ? [r6(vol(l) + ngV(hb(k)))] : []), outText(k), D.ranges(l.map(b => b.no))]), ["Cộng 合计", all.length, pcs(all), r6(vol(all)), ...(tb ? [ngTom(tl)] : []), ...(tk ? [r6(vol(all) + ngV(tl))] : []), "", ""]];   // hàng ngoài file đi theo xe, không theo ngày: file của một ngày không có
  window.XEM(go ? (xe ? `Chi_tiet_cac_xe_${J.ord}.xlsx` : `Chua_xep_xe_${J.ord}.xlsx`) : `Xuat_kho_${fd}_${J.ord}.xlsx`, [{ name:"Tổng hợp", rows:T0, print:true, foot:"tờ 页 &amp;P/&amp;N", cols:[14, 11, 11, 14, ...(tb ? [30] : []), ...(tk ? [15] : []), 28, 50], layout:{ ...L(T0.length - 1), headH:36, dec3:[3, 5], rowH:tb ? 32 : 24, wrap:tb ? [4, tk ? 7 : 6] : [5] } }, ...xeSheets(part, d)], $("xS"), 1 + part.findIndex(([k]) => go && k === xe));
}
/* Phiếu bàn giao của một xe: chỉ có tổng số kiện (cả hàng ngoài file), hàng ngoài file nếu có, người bàn giao và lái xe ký. In một tờ A4 ngang, hai bản giống nhau cạnh nhau, cắt đôi mỗi bên giữ một bản */
function handover(k){
  const J = Q.job, n = xeAll().filter(b => D.truckOf(J, b) === k).length, hb = bia(k), nk = ngK(hb), ds = hb.map(x => `${LOAI[x.t][0]}: ${x.n}, ${nf(x.q)} ${x.u}${x.c ? `, ${nf(x.c)} kiện` : ""}`), hd = nk ? `Gồm ${nf(n)} kiện theo phiếu và ${nf(nk)} kiện hàng ngoài file 附带品:` : "Hàng ngoài file kèm theo 附带品:", gon = ds.length > 6, dong = gon ? Math.ceil(ds.join("; ").length / 55) + 1 : ds.reduce((t, x) => t + Math.ceil(x.length / 55), 1), sg = "\n(Ký, ghi rõ họ tên 签字)";
  const one = keep => [["PHIẾU BÀN GIAO HÀNG · 货物交接单"], [keep], ["Xe\n车辆", "Khách\n客户", "Mã phiếu\n单号", "Tổng số kiện\n总箱数"], [`Xe ${k} · ${k}号车`, J.cust + (J.custN ? "-" + J.custN : ""), J.ord, n + nk], ...(hb.length ? [[`${hd}\n${ds.join(gon ? "; " : "\n")}`]] : []),
    ["Thực tế đã lên xe 实际装车: .................... kiện 箱\n\nBiển số xe 车牌号: ....................................\n\nNgày 日期: ........ / ........ / ................"], ["Người bàn giao 交货人" + sg, "", "Lái xe 司机" + sg]];
  const a = one("Bản kho giữ 仓库留存"), b = one("Bản lái xe giữ 司机留存"), A = a.map((r, y) => [...Array.from({ length:4 }, (_, x) => r[x] ?? ""), "", "", ...Array.from({ length:4 }, (_, x) => b[y][x] ?? "")]);
  window.XEM(`Ban_giao_xe_${k}_${J.ord}.xlsx`, [{ name:"Bàn giao xe " + k, rows:A, print:true, wide:true, foot:"", cols:[16, 15, 14, 17, 2.5, 2.5, 16, 15, 14, 17], layout:{ slip:{ at:[0, 6], cut:5, bia:hb.length && dong } } }], $("xS"));
}
/* File tiếng Trung cho chủ hàng đối chiếu: một trang tổng, mỗi xe một trang, và trang các kiện đã đóng mà chưa xếp xe. Tên file để chữ thường: tên chữ Trung có trình duyệt đổi thành "download". Không đưa tên nhân viên, mã kệ, hàng thiếu thừa, thùng đang đóng dở */
function khachExcel(){
  const J = Q.job, S = Q.S, r6 = v => Math.round(v * 1e6) / 1e6, vn = t => new Date(Date.parse(t) + 252e5).toISOString().slice(0, 16).replace("T", " "), now = vn(new Date().toISOString()), md = d => d.slice(5), n0 = v => v.toLocaleString("en-US");
  const sub = `客户 ${J.cust}${J.custN ? "-" + J.custN : ""} · 出库单 ${J.ord} · 数据截至 ${now}（越南时间）`, l = xeAll(), dong = [...S.boxes.values()].filter(b => !b.at0 && b.total), need = [...S.lines.values()].reduce((t, x) => t + x.qty, 0), got = pcs(l), dg = pcs(dong), on = new Set(l.map(b => D.truckOf(J, b))), tl = [...on].flatMap(bia), tb = tl.length, tk = ngK(tl);
  const V = [["装箱与装车总表"], [sub], [`已封箱 ${n0(got)} / ${n0(need)} 件（${need ? Math.floor(got / need * 1000) / 10 : 0}%）${dong.length ? ` · 装箱中 ${dong.length} 箱 ${n0(dg)} 件` : ""} · 未装箱 ${n0(Math.max(0, need - got - dg))} 件`], ["车辆", "封箱日期", "箱数", "件数", "体积 (m³)", ...(tb ? ["随车附带品"] : []), ...(tk ? ["整车体积 (m³)"] : []), "状态", "箱号"]], P = [];
  for (const k of [...Array.from({ length:truckN() }, (_, i) => i + 1), 0]){ const x = l.filter(b => D.truckOf(J, b) === k); if (!x.length) continue; const out = k && outOf(k), t = k ? `${k}号车` : "未装车", d = byDay(x).map(([y]) => md(y)).join(", "), v = r6(vol(x)), no = x.filter(b => !b.dim).length;
    const hb = bia(k); V.push([t, d, x.length, pcs(x), v, ...(tb ? [ngTom(hb, 1)] : []), ...(tk ? [r6(vol(x) + ngV(hb))] : []), !k ? "待装车" : out ? "已出库 " + vn(out).slice(5) : "未出库", D.ranges(x.map(b => b.no))]);
    const A = [[k ? `${t} 装箱清单` : "已封箱未装车清单"], [`${sub} · 封箱日期 ${d}`], [`${x.length} 箱 · ${n0(pcs(x))} 件 · ${vol(x).toFixed(3)} m³${no ? `（${no} 箱未量尺寸）` : ""}${hb.length ? ` · 附带品 ${ngTom(hb, 1)}` : ""}${out ? " · 已出库 " + vn(out) : ""}`], ["箱号", "箱唛", "SKU", "件数", "整箱件数", "长 (cm)", "宽 (cm)", "高 (cm)", "体积 (m³)", "封箱日期", ...(k ? ["实收件数"] : []), "备注"]];
    for (const b of x) D.boxItems(S, b).forEach((y, i) => A.push([b.no, D.boxCode(J, b.no), y.sku, y.qty, i ? "" : b.total, ...(!i && b.dim ? [...b.dim, r6(D.cbm(b.dim))] : ["", "", "", ""]), i ? "" : md(D.dayOf(b.at0)), ...(k ? [""] : []), !i && b.status !== "done" ? "修改中" : ""])); A.push([`合计 ${x.length} 箱`, "", "", pcs(x), "", "", "", "", v, "", "", ...(k ? [""] : [])]);
    const end = A.length - 1, mg = joinRows(A, [0, 1, 4, 5, 6, 7, 8, 9], 4), sm = ngRows(A, hb, [x.length, vol(x)], 1);
    P.push({ name:t, one:{ name:t, file:`CK_${J.cust}_${J.ord}_${k ? "xe" + k : "chua_xep"}.xlsx` }, rows:A, print:true, merges:mg, cols:[12, 14, 20, 9, 10, 9, 9, 9, 11, 11, ...(k ? [11] : []), 14], layout:{ title:[0], sub:[1, 2], head:[3], total:[end], group:true, filter:true, rowH:21, dec3:8, ...sm } }); }
  if (!l.length) V.push(["暂无", "", "", "", "", "", ""]); V.push(["合计", "", l.length, got, r6(vol(l)), ...(tb ? [ngTom(tl, 1)] : []), ...(tk ? [r6(vol(l) + ngV(tl))] : []), "", ""]);
  window.XEM(`CK_${J.cust}_${J.ord}_${now.slice(0, 10)}.xlsx`, [{ name:"总表", rows:V, print:true, cols:[11, 18, 9, 10, 12, ...(tb ? [30] : []), ...(tk ? [14] : []), 20, 50], layout:{ title:[0], sub:[1, 2], head:[3], total:[V.length - 1], dec3:[4, 6], rowH:tb ? 32 : 24, wrap:tb ? [1, 5, tk ? 8 : 7] : [1, 6] } }, ...P].map(s => ({ ...s, foot:"第 &amp;P / &amp;N 页" })), $("xS"));
}
async function printBoxes(nos){
  if (!nos.length) return; const [w, h] = sizeOf(), J = Q.job, O = { cust:J.cust, custN:J.custN, total:null, code:n => D.boxCode(J, n) };
  st("jSt", "Đang tạo PDF…"); const pages = nos.flatMap(n => { const b = Q.S.boxes.get(n); return N.labelPages(O, { n, pcs:b.total, items:D.boxItems(Q.S, b).map(x => ({ sku:x.sku, qty:x.qty })), size:sizeText(b.dim), who: b.user ? `${name(b.user)} · ${hm(b.closed)}` : "" }, w, h, true); });
  const blob = await N.makePdf(pages, 16, "Tem thung " + J.ord, (i, n) => st("jSt", `Đang tạo PDF… ${i}/${n}`)); N.download(blob, `Tem_${J.ord}_${nos.length === 1 ? "thung_" + nos[0] : nos.length + "_thung"}.pdf`);
  await op({ type:"print", boxes:nos }); st("jSt", `Đã tải tem của ${nos.length} thùng (${pages.length} trang).`, "ok");
}
/* Thùng nhiều mã: gộp ô những cột chung của cả thùng để nhìn ra từng kiện */
const joinRows = (rows, cs, at = 3) => { const m = []; for (let i = at; i < rows.length - 1; i++){ let j = i; while (j + 1 < rows.length - 1 && rows[j + 1][0] === rows[i][0]) j++; if (j > i) for (const c of cs) m.push({ s:{ r:i, c }, e:{ r:j, c } }); i = j; } return m; };
/* File tổng, gửi được cho khách: trang đầu là mọi kiện, sau đó mỗi xe một trang và trang kiện chưa xếp. Ô bị gộp vẫn ghi xe và trạng thái để bấm lọc thì hiện đủ các mã của kiện */
function excel(){
  const S = Q.S, J = Q.job, bs = [...S.boxes.values()].sort((a, b) => a.no - b.no), r6 = v => Math.round(v * 1e6) / 1e6, n = truckN();
  const A = [["DANH SÁCH KIỆN · 装箱清单"], ["Số kiện\n箱号", "Mã kiện\n箱唛", "SKU", "Số lượng\n件数", "Tổng cả kiện\n整箱件数", "Xe\n车辆", "Trạng thái\n状态", "Dài (cm)\n长", "Rộng (cm)\n宽", "Cao (cm)\n高", "Số khối (m³)\n体积"]];
  for (const b of bs){ const [xe, tt] = xeText(b), t = b.status === "open" ? "Đang đóng 装箱中" : tt; D.boxItems(S, b).forEach((x, i) => A.push([b.no, D.boxCode(J, b.no), x.sku, x.qty, i ? "" : b.total, xe, t, ...(!i && b.dim ? [...b.dim, r6(D.cbm(b.dim))] : ["", "", "", ""])])); }
  A.push(["Cộng 合计", `${bs.length} kiện 箱`, "", pcs(bs), "", "", "", "", "", "", r6(vol(bs))]);
  window.XEM(`Dong_thung_${J.ord}.xlsx`, [{ name:"装箱清单", rows:A, print:true, merges:joinRows(A, [0, 1, 4, 5, 6, 7, 8, 9, 10], 2), cols:[12, 16, 20, 11, 16, 17, 20, 11, 12, 11, 15], foot:"tờ 页 &amp;P/&amp;N", layout:{ title:[0], head:[1], headH:36, total:[A.length - 1], group:true, filter:true, dec3:10 } }, ...(n ? xeSheets(xePart(xeAll()), null, true) : [])], $("jSt"));
}
/* File nội bộ: thêm mã kệ, người đóng, giờ xong, hàng chưa nhặt, thiếu thừa và thời gian làm */
async function excelNb(){
  const S = Q.S, J = Q.job, bs = [...S.boxes.values()].sort((a, b) => a.no - b.no), t = (rows, c) => { const h = rows[1].length === 1 ? 2 : 1; return { title:[0], ...(h > 1 ? { sub:[1] } : {}), head:[h], headH:36, total:[rows.length - 1], ...c }; };
  const note = [], gp = gaps(); if (gp) note.push(`Số kiện không dùng 未使用箱号: ${gp}`); if (S.merged.size) note.push(`Đã gộp 已合并: ${[...S.merged].map(([no, x]) => `${no} → ${x.to}`).join(", ")}`);
  const A = [["DANH SÁCH KIỆN · 装箱清单"], ...(note.length ? [[note.join(" · ")]] : []), ["Số kiện\n箱号", "Mã kiện\n箱唛", "SKU", "Số lượng\n件数", "Tổng cả kiện\n整箱件数", "Xe\n车辆", "Trạng thái\n状态", "Mã kệ\n库位", "Người đóng\n装箱人", "Xong lúc\n封箱时间", "Dài (cm)\n长", "Rộng (cm)\n宽", "Cao (cm)\n高", "Số khối (m³)\n体积"]]; let sum = 0, vol = 0;
  for (const b of bs) D.boxItems(S, b).forEach((x, i) => { A.push([b.no, D.boxCode(J, b.no), x.sku, x.qty, i ? "" : b.total, ...xeText(b), x.locs.join("; "), b.user ? name(b.user) : "File cũ 旧文件", b.status === "open" ? "Đang đóng 装箱中" : b.user ? dhm(b.closed) : "", ...(!i && b.dim ? [...b.dim, D.cbm(b.dim)] : ["", "", "", ""])]); sum += x.qty; if (!i) vol += D.cbm(b.dim); }); A.push(["Cộng 合计", `${bs.length} kiện 箱`, "", sum, "", "", "", "", "", "", "", "", "", Math.round(vol * 1e6) / 1e6]);
  const ks = allSkus(), who = k => D.owners(J, k.sku).map(name).join(", "), B = [["HÀNG CHƯA NHẶT · 未拣货"], ["SKU", "Mã kệ\n库位", "Hệ thống\n系统数", "Đã nhặt\n已拣", "Còn lại\n剩余", "Người phụ trách\n负责人"]]; let r = 0; for (const k of ks) if (!k.done){ B.push([k.sku, k.ids.map(i => S.lines.get(i)).filter(l => l.need).map(l => l.loc).join("; "), k.need, k.got, k.left, who(k)]); r += k.left; } B.push(["Cộng 合计", "", "", "", r, ""]);
  const C = [["SKU THIẾU, THỪA SO VỚI HỆ THỐNG · 与系统数差异"], ["SKU", "Mã kệ\n库位", "Hệ thống\n系统数", "Vào kiện\n已装箱", "Thiếu\n短少", "Thừa (để khu riêng)\n多出 (另放)", "Xử lý hàng thừa\n多货处理", "Người nhặt\n拣货人"]]; let d = 0, e = 0; for (const k of ks){ const t = k.lack ? k.left : 0; if (!t && !k.extra) continue; const x = [...S.extras.values()].filter(x => x.sku === k.sku && !x.miss); C.push([k.sku, k.ids.map(i => S.lines.get(i).loc).join("; "), k.need, k.got, t || "", k.extra || "", x.length ? x.every(y => y.settled) ? "Đã xử lý 已处理" : "Chờ xử lý 待处理" : "", [...k.by].map(name).join(", ")]); d += t; e += k.extra; } C.push(["Cộng 合计", "", "", "", d, e, "", ""]);
  const G = [["THỜI GIAN LÀM CỦA TỪNG NGƯỜI · 个人作业时间"], ["Đã trừ giờ nghỉ 已扣除休息时间: 9:45–10:00, 12:00–13:00, 15:00–15:15"], ["Người\n姓名", "Bắt đầu\n开始时间", "Kiện xong\n完成箱数", "Số cái\n件数", "Thời gian đóng (phút)\n装箱用时 (分钟)", "TB một kiện (phút)\n平均每箱 (分钟)", "Cái mỗi giờ\n每小时件数", "Chờ giữa các kiện (phút)\n箱间等待 (分钟)", "Đang đóng\n装箱中"]], ps = people(times()), m = x => x == null ? "" : Math.round(x / MIN * 10) / 10;
  for (const p of ps) G.push([p.name, dhm(p.from), p.n, p.pcs, m(p.ms), m(p.avg), p.rate ?? "", m(p.wait), p.open ? "Kiện 箱 " + p.open.no : ""]); const gm = ps.reduce((a, p) => a + p.ms, 0); G.push(["Cộng 合计", "", ps.reduce((a, p) => a + p.n, 0), ps.reduce((a, p) => a + p.pcs, 0), m(gm), "", "", "", ""]);
  window.XEM(`Noi_bo_${J.ord}.xlsx`, [{ name:"Theo kiện", rows:A, merges:joinRows(A, [0, 1, 4, 5, 6, 8, 9, 10, 11, 12, 13], note.length ? 3 : 2), cols:[12, 16, 20, 11, 16, 17, 18, 30, 26, 17, 11, 12, 11, 15], layout:t(A, { group:true, filter:true, dec3:13 }) }, { name:"Chưa nhặt", rows:B, cols:[20, 32, 12, 12, 12, 26], layout:t(B) }, { name:"Thiếu thừa", rows:C, cols:[20, 32, 12, 13, 11, 21, 21, 26], layout:t(C) }, { name:"Thời gian", rows:G, cols:[26, 15, 12, 10, 22, 20, 12, 26, 14], layout:t(G) }], $("jSt"));
}

/* Mở tab Thẻ nhân viên: lần đầu thì vẽ, lần sau lấy lại danh sách mới nhất */
let theOn = false; async function beginThe(){
  try { Q.token = Q.token || localStorage.getItem("dt-ql"); } catch(_){} if (!Q.token) return $("tnF") ? undefined : vThe(); if (theOn) return; theOn = true;
  try { if ($("dHas")){ await layNguoi(); drawStaff(active()); } else { TV.innerHTML = `<div class="card"><div class="status">Đang tải…</div></div>`; await vaoThe(); } } catch(e){ if (e.status !== 401 && !$("dHas")) TV.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; } theOn = false;
}
let begun = false; const begin = async () => { const tab = document.getElementById("app").dataset.tab; if (tab === "the") return beginThe(); if (tab !== "dong" || begun && !$("dlF")) return; begun = true; try { Q.token = Q.token || localStorage.getItem("dt-ql"); } catch(_){} if (!Q.token) return vLogin(); wire.kick(); try { await enter(); } catch(e){ if (e.status !== 401){ V.innerHTML = `<div class="card"><div class="status err">Không tải được: ${esc(e.message)}. Bấm lại tab để thử.</div></div>`; begun = false; } } };
new MutationObserver(begin).observe(document.getElementById("app"), { attributes:true, attributeFilter:["data-tab"] }); begin();
})();
