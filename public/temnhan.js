/* Tab "Tem thùng" của trang Nhập xuất: thêm ba loại tem nhỏ, nhập theo bảng từng dòng (mã số + số tem) như màn hình in nhãn của BEST.
   - Tem SKU: mã QR bên trái, chữ SKU bên phải (theo tem mẫu của kho). Mã QR chỉ chứa đúng SKU.
   - Tem vị trí kệ: mã QR ở trên, số ở dưới, to hết cỡ tem.
   - Tem LPN: cùng kiểu tem kệ.
   Dòng trong bảng: gõ, bắn mã, dán danh sách hoặc đọc từ file Excel. Chỉ xử lý trên máy này, không gửi lên máy chủ. */
(() => {
const N = window.NX, V = document.getElementById("temView"); if (!N || !V) return;
const $ = id => document.getElementById(id), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const nf = n => (Number(n) || 0).toLocaleString("vi-VN"), st = (id, t, c) => { const e = $(id); e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); };
const MAX = 5000, F_SKU = '"Times New Roman","Liberation Serif",SimSun,"Noto Serif CJK SC",serif', F_KE = 'Arial,"Liberation Sans","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
const MG = document.createElement("canvas").getContext("2d");

/* ================= Vẽ tem ================= */
function qr(text){   // SKU có chữ Trung, chữ có dấu vẫn đúng: ghi theo UTF-8, xong trả lại cách ghi cũ cho chỗ khác dùng
  const old = qrcode.stringToBytes; qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  try { const q = qrcode(0, "M"); q.addData(text); q.make(); return q; } finally { qrcode.stringToBytes = old; }
}
const snap = x => Math.round(x * 8) / 8;   // bội số 0,125 mm = 1 điểm của máy in 203 dpi, cho nét
function qrBars(q, x, y, s){ const n = q.getModuleCount(), out = []; x = snap(x); y = snap(y);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++){ if (!q.isDark(r, c)) continue; let e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++; out.push([x + c * s, y + r * s, (e - c + 1) * s, s + .02]); c = e; }
  return out; }
const cell = (room, n) => { const s = room / n; return s >= .25 ? Math.floor(s * 8) / 8 : s; };
function skuPage(sku, W, H){
  const q = qr(sku), n = q.getModuleCount(), m = Math.max(1.5, W * .05), s = cell(Math.min(W * .44, H - 2 * m), n), z = n * s, y0 = (H - z) / 2, x = m + z + W * .04, tw = W - x - W * .03;
  let fs = Math.min(W * .088, z * .22), ls;
  for (;; fs *= .95){ MG.font = N.font(fs, false, F_SKU); ls = []; let l = "";
    for (const ch of sku){ if (l && MG.measureText(l + ch).width > tw){ ls.push(l); l = ""; } l += ch; } ls.push(l);
    if ((ls.length * fs * 1.35 <= z && !(ls.length > 1 && [...ls[ls.length-1]].length < 3 && fs > W * .07)) || fs < 1.2) break; }
  const lh = fs * 1.35, t = H / 2 - ls.length * lh / 2 + fs * .98;
  return { w:W, h:H, bars:qrBars(q, m, y0, s), cell:s, fs, draw: g => { g.font = N.font(fs, false, F_SKU); g.textAlign = "left"; g.textBaseline = "alphabetic"; ls.forEach((l, i) => g.fillText(l, x, t + i * lh)); } };
}
function kePage(ke, W, H){
  const q = qr(ke), n = q.getModuleCount(), m = Math.max(2, Math.min(W, H) * .045); MG.font = N.font(20, true, F_KE);
  const fs = Math.min(H * .27, 20 * (W - 2 * m) / MG.measureText(ke).width), cap = fs * .73, gap = Math.max(1.8, H * .045), s = cell(Math.min(W - 2.4 * m, H - 2 * m - cap - gap), n), z = n * s, y0 = (H - z - gap - cap) / 2;
  return { w:W, h:H, bars:qrBars(q, (W - z) / 2, y0, s), cell:s, fs, draw: g => { g.font = N.font(fs, true, F_KE); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(ke, W / 2, y0 + z + gap + cap); } };
}

/* ================= Đọc danh sách ================= */
const whole = v => { const n = N.num(v); return n != null && Number.isInteger(n) && n >= 0 ? n : null; };
function readSku(text){   // mỗi dòng: SKU, rồi số tem (cách nhau bằng dấu cách, phẩy hoặc cột Excel); không ghi số thì 1 tem
  const by = new Map(), notes = []; let dup = 0, zero = 0;
  for (const raw of text.split(/\r?\n/)){ const line = raw.trim(); if (!line) continue; let sku = line, n = 1;
    if (raw.includes("\t")){ const p = raw.split("\t").map(x => x.trim()).filter(Boolean); sku = p[0]; const k = p.slice(1).map(whole).find(x => x != null); if (k != null) n = k; }
    else { const m = /^(.+?)(?:\s*[,;]\s*|\s+[x×*]?\s*)(\d{1,5})$/i.exec(line); if (m){ sku = m[1].trim(); n = +m[2]; } }
    if (!n){ zero++; continue; }
    if (by.has(sku)){ dup++; by.set(sku, by.get(sku) + n); } else by.set(sku, n); }
  if (dup) notes.push(`${nf(dup)} dòng trùng SKU: đã cộng dồn số tem.`); if (zero) notes.push(`${nf(zero)} dòng ghi 0 tem: bỏ qua.`);
  return { rows:[...by].map(([t, n]) => ({ t, n })), notes };
}
const splitKe = s => String(s ?? "").split(/[\r\n\t,;、，；]+/).flatMap(x => { x = x.trim(); const p = x.split(/\s+/); return p.length > 1 && p.every(y => /^[A-Za-z0-9]+(-[A-Za-z0-9]+)+$/.test(y)) ? p : [x]; }).filter(Boolean);
function readKe(text){ const all = splitKe(text), set = [...new Set(all)]; return { rows:set.map(t => ({ t, n:1 })), notes: all.length > set.length ? [`${nf(all.length - set.length)} mã ghi trùng: chỉ lấy một lần.`] : [] }; }
const DEF_NAME = [/^(中文名称|中文名|品名|产品名称|商品名称|货品名称|名称|sku名称|ten (hang|san pham|sp|sku)|ten|name|product name|description|mo ta)$/, /名称|品名|中文名|ten (hang|san pham|sp)|name|description/];
const DEF = {
  sku: { tem:[/^(so tem|sl tem|so luong tem|so ban in|labels?|标签数量?)$/, /so tem|sl tem|标签数/], name:DEF_NAME, sku:[/^(sku|库存sku|商品sku|产品sku|平台sku|商品编码|货品编码|产品编码|ma sku|ma (hang|san pham|sp))$/, /sku|编码|ma (hang|san pham|sp)|货号|型号/],
    qty:[/^(数量|件数|pcs|qty|quantity|so luong|sl|sl \(pcs\)|so luong \(pcs\))$/, /数量|pcs|qty|quantity|so luong|\bsl\b/] },
  ke: { ke:[/^(location|locations|vi tri|vi tri ke|vi tri kho|ma vi tri|ma ke|so ke|ke|库位|库位号|库位编码|货位|货位号|bin|shelf)$/, /库位|货位|location|vi tri|\bke\b/] },
  lpn: { lpn:[/^(lpn|lpn no\.?|ma lpn|so lpn|ma pallet|pallet|容器号|托盘号|箱码|license plate)$/, /lpn|托盘|容器|pallet/] } };
function fromBook(kind, sheets){   // → { text, note }
  const def = DEF[kind], main = kind, hd = N.findHeader(sheets, def, m => m[main] == null ? 0 : 5 + Object.keys(m).length); let sh, r0, c, cq = null, note;
  if (hd){ sh = hd.sh; r0 = hd.r + 1; c = hd.m[main]; if (kind === "sku") cq = hd.m.tem ?? hd.m.qty ?? null;
    const h = i => `“${N.str(sh.rows[hd.r][i])}”`; note = `Lấy cột ${h(c)}${kind === "sku" ? cq != null ? `, số tem theo cột ${h(cq)}` : ", không có cột số lượng nên mỗi SKU 1 tem" : ""} (sheet “${sh.name}”).`; }
  else { sh = sheets.find(s => !s.hidden && s.rows.some(r => r.some(x => N.str(x)))); if (!sh) throw new Error("file trống"); r0 = 0; c = Math.min(...sh.rows.map(r => r.findIndex(x => N.str(x))).filter(i => i >= 0));
    if (kind === "sku" && sh.rows.some(r => N.str(r[c]) && whole(r[c + 1]) != null)) cq = c + 1; note = `Không thấy dòng tiêu đề, lấy cột đầu tiên của sheet “${sh.name}”. Hãy xem lại danh sách.`; }
  const out = [];
  for (const row of sh.rows.slice(r0)){ const v = N.str(row[c]); if (!v || N.RE_TOTAL.test(N.norm(v))) continue; if (hd && N.norm(v) === N.norm(sh.rows[hd.r][c])) continue;
    if (kind !== "sku") out.push(...splitKe(v)); else { const q = cq == null ? 1 : N.num(row[cq]); out.push(`${v}\t${q == null ? 1 : Math.max(0, Math.ceil(q))}`); } }
  if (!out.length) throw new Error("không thấy " + KIND[kind].unit + " nào"); return { text:out.join("\n"), note };
}

/* ================= Giao diện ================= */
const BIG = [["100x150", "10 × 15 cm (đứng)"], ["150x100", "10 × 15 cm (ngang)"], ["100x100", "10 × 10 cm"], ["100x80", "10 × 8 cm"], ["80x80", "8 × 8 cm"], ["50x70", "5 × 7 cm (đứng)"], ["70x50", "5 × 7 cm (ngang)"], ["40x30", "4 × 3 cm"]];
const tpl = (f, sheet, rows) => [f, [{ name:sheet, cols:[30, 12], rows, layout:{ head:[0], plain:true, headFill:"D9E1F2" } }]];
const KIND = {
  sku: { tab:"Tem SKU", unit:"SKU", page:skuPage, read:readSku, file:"Tem_SKU", sizes:[["70x50", "5 × 7 cm"], ["40x30", "4 × 3 cm"]], paste:"Mỗi dòng một SKU và số tem, dán thẳng hai cột từ Excel cũng được. Không ghi số thì 1 tem.", ph:"QFKRT018ALM4   20\nQFKRT011AMM5   10",
    tpl:() => tpl("Mau_in_tem_SKU.xlsx", "Tem SKU", [["SKU", "Số tem"], ["JM-320-XiaoYingTao-Zong", 5], ["QFKRT018ALM4", 20]]) },
  ke: { tab:"Tem vị trí kệ", unit:"vị trí", page:kePage, read:readKe, file:"Tem_vi_tri_ke", sizes:BIG, paste:"Mỗi dòng một vị trí. Vị trí trùng chỉ lấy một lần.", ph:"506-18-01\n506-18-02", tpl:() => tpl("Mau_in_tem_vi_tri_ke.xlsx", "Tem ke", [["Vị trí kệ"], ["506-18-01"], ["506-18-02"]]) },
  lpn: { tab:"Tem LPN", unit:"LPN", page:kePage, read:readKe, file:"Tem_LPN", sizes:BIG, paste:"Mỗi dòng một mã LPN. Mã trùng chỉ lấy một lần.", ph:"LPN000123\nLPN000124", tpl:() => tpl("Mau_in_tem_LPN.xlsx", "Tem LPN", [["LPN"], ["LPN000123"], ["LPN000124"]]) } };
const box = document.createElement("div"); box.id = "tnThung"; box.style.cssText = "display:flex;flex-direction:column;gap:18px;min-width:0"; box.append(...V.children);
const seg = document.createElement("div"); seg.className = "dtseg"; seg.innerHTML = [["thung", "Tem thùng"], ["sku", KIND.sku.tab], ["ke", KIND.ke.tab], ["lpn", KIND.lpn.tab]].map(([k, t]) => `<button class="btn sm" data-tn="${k}" aria-pressed="${k === "thung"}">${t}</button>`).join("");
V.append(seg, box);
const card = k => { const K = KIND[k], d = document.createElement("div"); d.className = "card"; d.id = k + "Card"; d.hidden = true;
  d.innerHTML = `<div class="row"><h2>In ${K.tab[0].toLowerCase() + K.tab.slice(1)}</h2><span class="spacer"></span><span class="nxchip" id="${k}Stat" role="status"></span></div>
    <div class="tngrid"><div style="min-width:0">
      <div class="tblwrap tntb"><table><thead><tr><th class="tn1">STT</th><th>Mã số</th><th class="tn2">Số tem</th><th class="tn3">Thao tác</th></tr></thead><tbody id="${k}B"></tbody></table></div>
      <div class="row" style="margin-top:12px"><label class="btn">⬆ Nhập từ Excel<input type="file" id="${k}File" accept=".xlsx,.xls,.csv" hidden></label><button class="btn" id="${k}Paste" aria-expanded="false">Dán danh sách</button><button class="btn" id="${k}Clr">Xóa trống</button><button class="btn sm" id="${k}Tpl">⬇ File Excel mẫu</button></div>
      <div id="${k}PBox" hidden style="margin-top:12px"><label class="tnl" for="${k}T">${K.paste}<textarea id="${k}T" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="${esc(K.ph)}"></textarea></label><button class="btn primary" id="${k}Put" style="margin-top:8px">Đưa vào bảng</button></div>
      <div class="status" id="${k}St" role="status" style="margin-top:10px"></div><div id="${k}Warn"></div></div>
    <div class="tnside"><div class="nxopts"><label style="flex:1 1 140px">Khổ tem<select id="${k}Size">${K.sizes.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}<option value="x">Khổ khác…</option></select></label>
        <label id="${k}WL" hidden>Rộng (cm)<input type="number" id="${k}W" min="2" max="30" step="0.1" style="width:70px"></label><label id="${k}HL" hidden>Cao (cm)<input type="number" id="${k}H" min="2" max="30" step="0.1" style="width:70px"></label></div>
      <div class="nxopts"><label>Số tem cho cả bảng<input type="number" id="${k}N" min="1" max="999" step="1" value="1" style="width:130px"></label><button class="btn sm" id="${k}All" style="height:36px">Đặt tất cả</button></div>
      <canvas id="${k}Cv"></canvas><div class="tnno muted" id="${k}No">Gõ mã để xem trước tem.</div>
      <div class="row"><button class="btn primary" id="${k}Print">🖨 In</button><button class="btn" id="${k}Pdf">⬇ Tải PDF</button></div></div></div>`; return d; };

function setup(k){
  const K = KIND[k], $k = s => $(k + s), SHOW = 300, S = { L:[{ t:"", n:1 }], i:0, bad:true, blob:null, rev:0, note:[] }; V.append(card(k));
  try { const v = JSON.parse(localStorage.getItem("kho-tem-" + k) || "null"); if (v && [...$k("Size").options].some(o => o.value === v.s)) $k("Size").value = v.s; if (v?.w) $k("W").value = v.w; if (v?.h) $k("H").value = v.h; } catch(_){}
  const size = () => { const v = $k("Size").value; if (v !== "x") return v.split("x").map(Number); const w = +$k("W").value * 10, h = +$k("H").value * 10; return w >= 20 && w <= 300 && h >= 20 && h <= 300 ? [w, h] : null; };
  const used = () => S.L.filter(r => r.t.trim()), okN = r => Number.isInteger(+r.n) && +r.n >= 1 && +r.n <= MAX && String(r.n).trim() !== "";
  const table = () => { if (!S.L.length) S.L.push({ t:"", n:1 });
    $k("B").innerHTML = S.L.slice(0, SHOW).map((r, i) => `<tr data-i="${i}"><td class="num">${i + 1}</td><td><input type="text" data-f="t" value="${esc(r.t)}" placeholder="Gõ hoặc bắn mã" aria-label="Mã số dòng ${i + 1}" spellcheck="false" autocomplete="off" autocapitalize="off"></td><td><input type="number" data-f="n" value="${esc(r.n)}" min="1" max="${MAX}" step="1" aria-label="Số tem dòng ${i + 1}"></td><td><div class="dtact" style="--w:36px 58px"><button class="btn sm" data-a="add" aria-label="Thêm dòng dưới dòng ${i + 1}">+</button><button class="btn sm danger" data-a="del" aria-label="Xóa dòng ${i + 1}">Xóa</button></div></td></tr>`).join("") + (S.L.length > SHOW ? `<tr><td colspan="4" class="muted">… và ${nf(S.L.length - SHOW)} dòng nữa, vẫn in đủ</td></tr>` : ""); };
  const focus = (i, f = "t") => { const e = $k("B").querySelector(`tr[data-i="${i}"] [data-f="${f}"]`); if (e){ e.focus(); e.select(); } };
  function calc(){   // tính lại số tem, lỗi và hình xem trước; không vẽ lại bảng để con trỏ đứng yên
    const rows = used(), sz = size(), errs = [], notes = [...S.note], key = sz ? sz.join("x") : ""; S.rev++; if (S.key !== key){ S.key = key; S.cache = new Map(); } S.blob = null; $k("WL").hidden = $k("HL").hidden = $k("Size").value !== "x";
    if (!sz) errs.push("Khổ khác: gõ chiều rộng và chiều cao, từ 2 đến 30 cm.");
    const badN = S.L.map((r, i) => r.t.trim() && !okN(r) ? i + 1 : 0).filter(Boolean); if (badN.length) errs.push(`Số tem phải là số nguyên từ 1 trở lên: dòng ${badN.slice(0, 8).join(", ")}${badN.length > 8 ? "…" : ""}.`);
    const tot = rows.reduce((a, r) => a + (okN(r) ? +r.n : 0), 0); if (tot > MAX) errs.push(`Tổng ${nf(tot)} tem, mỗi lần in tối đa ${nf(MAX)} tem. Hãy chia làm nhiều lần, hoặc giảm số tem.`);
    S.page = t => { t = t.trim(); const c = S.cache; if (!c.has(t)) c.set(t, K.page(t, ...sz)); return c.get(t); };
    if (sz){ const long = [], tiny = []; for (const r of [...rows].sort((a, b) => b.t.length - a.t.length).slice(0, 12)){ try { const p = S.page(r.t); if (p.cell < .3 || p.fs < 1.7) tiny.push(r.t.trim()); } catch(_){ long.push(r.t); } }
      if (long.length) errs.push(`Quá dài, không tạo được mã QR: ${long.slice(0, 3).map(x => x.slice(0, 30) + "…").join(", ")}`);
      if (tiny.length) notes.push(`Mã dài so với khổ tem, chữ hoặc mã QR sẽ nhỏ khó đọc: ${tiny.slice(0, 5).join(", ")}${tiny.length > 5 ? "…" : ""}. Nên dùng tem to hơn.`); }
    S.bad = !!errs.length || !rows.length; const ul = (l, t) => l.length ? `<div class="warn" ${t ? "" : 'style="border-left-color:var(--ok);background:var(--card-2)"'}><b>${t ? "Cần sửa trước khi in" : "Nên xem lại"}</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
    $k("Warn").innerHTML = ul(errs, 1) + ul(notes, 0); $k("Stat").textContent = `${nf(new Set(rows.map(r => r.t.trim())).size)} ${K.unit} · ${nf(tot)} tem`; if (!busy) $k("Pdf").disabled = $k("Print").disabled = S.bad; show();
  }
  function show(){ const r = S.L[S.i]?.t.trim() ? S.L[S.i] : used()[0], cv = $k("Cv"); let p = null; try { p = r && size() && S.page(r.t); } catch(_){} cv.hidden = !p; $k("No").hidden = !!p; if (!p) return;
    const g = N.paint(cv, p, Math.min(16, 1400 / p.w)); for (const b of p.bars) g.fillRect(...b); }
  let tm = 0, busy = false; const later = () => { clearTimeout(tm); tm = setTimeout(() => { tm = 0; calc(); }, 200); }, flush = () => { if (tm){ clearTimeout(tm); tm = 0; calc(); } }, redraw = () => { clearTimeout(tm); tm = 0; table(); calc(); };
  const put = (text, at, replace) => { const { rows, notes } = K.read(text); if (!rows.length) return 0; S.note = notes; const keep = replace ? [] : S.L.filter((r, i) => i === at ? false : r.t.trim());
    if (replace) S.L = rows; else { const have = k === "sku" ? null : new Set(keep.map(r => r.t.trim())); S.L = [...keep, ...rows.filter(r => !have?.has(r.t))]; } S.i = 0; redraw(); return rows.length; };
  const next = i => { let j = S.L.findIndex((r, x) => x > i && !r.t.trim()); if (j < 0){ j = i + 1; S.L.splice(j, 0, { t:"", n:1 }); redraw(); } focus(j); };
  const save = () => { try { localStorage.setItem("kho-tem-" + k, JSON.stringify({ s:$k("Size").value, w:$k("W").value, h:$k("H").value })); } catch(_){} };   // khổ tem nhớ theo từng máy
  async function make(){ if (S.blob) return S.blob; const v = S.rev, rows = used(), pages = [], stop = () => { if (v !== S.rev) throw new Error("số liệu vừa đổi, hãy bấm lại"); };
    for (let i = 0; i < rows.length; i++){ const p = S.page(rows[i].t); for (let j = +rows[i].n; j > 0; j--) pages.push(p); if (i % 40 === 39){ st(k + "St", `Đang tạo mã QR… ${nf(i + 1)}/${nf(rows.length)}`); await new Promise(ok => setTimeout(ok)); stop(); } }
    const b = await N.makePdf(pages, 16, K.tab, (i, n) => { stop(); st(k + "St", `Đang tạo PDF… ${nf(i)}/${nf(n)}`); }); S.blob = b; return b; }
  async function go(fn){ flush(); if (S.bad || busy) return; busy = true; $k("Pdf").disabled = $k("Print").disabled = true; try { st(k + "St", await fn(), "ok"); } catch(e){ st(k + "St", "Không tạo được PDF: " + (e?.message || "lỗi không rõ"), "err"); } busy = false; $k("Pdf").disabled = $k("Print").disabled = S.bad; }
  $k("Pdf").onclick = () => go(async () => { const u = used(), n = `${K.file}_${u.length === 1 ? u[0].t.trim() : u.length + "_ma"}.pdf`.replace(/[\\/:*?"<>|\s]+/g, "_"); N.download(await make(), n); return "Đã tải " + n; });
  $k("Print").onclick = () => { flush(); if (S.bad || busy) return; const w = window.open("", "_blank"); if (w){ w.document.title = K.tab; w.document.body.innerHTML = '<div style="font:700 24px system-ui,sans-serif;color:#33296f;text-align:center;margin-top:30vh">Đang tạo tem…</div>'; }
    go(async () => { try { if (!w) throw new Error("trình duyệt chặn mở tab mới, hãy bấm nút tải PDF"); w.location.replace(URL.createObjectURL(await make())); return "Đã mở tem ở tab mới, bấm Ctrl+P để in."; } catch(e){ if (w) w.close(); throw e; } }); };
  const B = $k("B"), at = e => +e.target.closest("tr[data-i]")?.dataset.i;
  B.oninput = e => { const f = e.target.dataset.f; if (!f) return; S.i = at(e); S.L[S.i][f] = e.target.value; S.note = []; later(); };
  B.addEventListener("focusin", e => { const i = at(e); if (e.target.dataset.f && i !== S.i){ S.i = i; if (!tm) show(); } });
  B.onkeydown = e => { if (e.key !== "Enter" || !e.target.dataset.f || e.isComposing) return; e.preventDefault(); const i = at(e); if (S.L[i].t.trim()) next(i); };   // súng bắn mã gửi Enter: xuống dòng mới
  B.onpaste = e => { const t = e.clipboardData?.getData("text") || ""; if (e.target.dataset.f !== "t" || !/[\n\t]/.test(t.trim())) return; e.preventDefault(); const n = put(t, S.L[at(e)].t.trim() ? -1 : at(e)); if (n) st(k + "St", `Đã đưa ${nf(n)} mã vào bảng.`, "ok"); };
  B.onclick = e => { const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return; const i = at(e); S.note = []; if (a === "add"){ S.L.splice(i + 1, 0, { t:"", n:1 }); redraw(); focus(i + 1); } else { S.L.splice(i, 1); S.i = 0; redraw(); focus(Math.min(i, S.L.length - 1)); } };
  for (const s of ["W", "H"]) $k(s).oninput = () => { save(); later(); }; $k("Size").onchange = () => { save(); calc(); };
  $k("All").onclick = () => { const n = +$k("N").value; if (!(Number.isInteger(n) && n >= 1 && n <= 999)){ st(k + "St", "Số tem cho cả bảng phải từ 1 đến 999.", "err"); return; } for (const r of S.L) r.n = n; st(k + "St", ""); redraw(); };
  $k("Clr").onclick = () => { S.L = []; S.note = []; S.i = 0; st(k + "St", ""); redraw(); focus(0); };
  $k("Paste").onclick = () => { const o = $k("PBox").hidden; $k("PBox").hidden = !o; $k("Paste").setAttribute("aria-expanded", String(o)); if (o) $k("T").focus(); };
  $k("Put").onclick = () => { const n = put($k("T").value, -1); if (!n){ st(k + "St", "Chưa có mã nào trong ô dán.", "err"); return; } $k("T").value = ""; $k("PBox").hidden = true; $k("Paste").setAttribute("aria-expanded", "false"); st(k + "St", `Đã đưa ${nf(n)} mã vào bảng.`, "ok"); };
  const load = async f => { if (!f) return; st(k + "St", "Đang đọc file…"); try { const r = fromBook(k, await N.readBook(f)); if (!put(r.text, -1, true)) throw new Error("số lượng trong file đều bằng 0"); st(k + "St", `${f.name}: ${r.note}`, "ok"); } catch(e){ st(k + "St", "Không đọc được file: " + (e?.message || "lỗi không rõ"), "err"); } };
  $k("File").onchange = e => { load(e.target.files[0]); e.target.value = ""; }; N.dropZone(k + "Card", load);
  $k("Tpl").onclick = () => KhoExport.save(...K.tpl(), $k("St"), $k("Tpl")); redraw();
}
for (const k in KIND) setup(k);
seg.onclick = e => { const b = e.target.closest("[data-tn]"); if (!b) return; const k = b.dataset.tn; for (const x of seg.children) x.setAttribute("aria-pressed", String(x === b)); $("tnThung").hidden = k !== "thung"; for (const x in KIND) $(x + "Card").hidden = x !== k; };
})();
