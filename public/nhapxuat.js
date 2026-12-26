/* Trang Nhập xuất (/nx/): hai tab "Tem thùng" và "Kiểm tồn".
   - Tem thùng: chọn file Excel nhập/xuất → tải ngay PDF tem dán thùng (theo tem mẫu của kho) và bảng kê A4.
     File chỉ xử lý trong trình duyệt, không gửi lên máy chủ.
   - Kiểm tồn: chia file tồn theo vị trí thành lịch kiểm từng ngày, đếm trên web hoặc trên phiếu in, xuất kết quả theo mẫu Excel của kho.
     Lưu ở bảng "kiemton": 1 bản ghi đợt (type "ky") + mỗi ngày 1 bản ghi (type "ngay").
       ngày: rows = [[sku, vị trí, tồn hệ thống, nhóm]], số đếm của dòng i nằm ở trường riêng "c<i>" để nhiều người đếm cùng lúc không đè nhau;
       hàng ghi thêm lúc đếm nằm ở trường "x<mã>". rows chỉ được thêm vào cuối, không đổi thứ tự. */
(() => {
if (location.pathname.split("/")[1] !== "nx") return;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const nf = n => (Number(n) || 0).toLocaleString("vi-VN");
const pad = n => String(n).padStart(2, "0");
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fromIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const dmy = s => { const [y, m, d] = s.split("-"); return `${d}/${m}/${y}`; };
const DOW = ["CN","T2","T3","T4","T5","T6","T7"];
const st = (id, t, c) => { const e = $(id); e.textContent = t || ""; e.className = "status" + (c ? " " + c : ""); };
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();
const str = v => String(v ?? "").trim();
const num = v => { if (typeof v === "number") return v; const s = str(v).replace(/[\s,]/g, ""); return s !== "" && /^-?\d+(\.\d+)?/.test(s) ? parseFloat(s) : null; };
const MAX_FILE = 30e6;

/* ================= Đọc file Excel / CSV ================= */
async function readBook(file){
  if (file.size > MAX_FILE) throw new Error("file quá lớn (trên 30 MB)");
  const X = await KhoExport.loadX(), buf = await file.arrayBuffer();
  let wb;
  if (/\.(csv|txt)$/i.test(file.name)){
    let t; try { t = new TextDecoder("utf-8", { fatal:true }).decode(buf); } catch(_){ t = new TextDecoder("gb18030").decode(buf); }
    wb = X.read(t, { type:"string", raw:true });
  } else wb = X.read(buf, { type:"array" });
  return wb.SheetNames.map((name, i) => { const ws = wb.Sheets[name];
    return { name, hidden: !!wb.Workbook?.Sheets?.[i]?.Hidden, rows: ws["!ref"] ? X.utils.sheet_to_json(ws, { header:1, raw:true, defval:"", blankrows:true }) : [],
      r0: ws["!ref"] ? X.utils.decode_range(ws["!ref"]).s.r : 0, merges: ws["!merges"] || [], c0: ws["!ref"] ? X.utils.decode_range(ws["!ref"]).s.c : 0 }; });
}
/* defs: { trường: [regex khớp hẳn, regex chứa] } → {trường: cột}. Khớp hẳn xét trước, mỗi cột chỉ dùng một lần. */
function mapCols(row, defs){
  const cells = row.map(norm), out = {}, used = new Set();
  for (const k of [0, 1]) for (const f in defs){ if (out[f] != null || !defs[f][k]) continue;
    const c = cells.findIndex((t, i) => t && !used.has(i) && defs[f][k].test(t)); if (c >= 0){ out[f] = c; used.add(c); } }
  return out;
}
function findHeader(sheets, defs, score){
  let best = null;
  for (const sh of sheets) if (!sh.hidden) for (let r = 0; r < Math.min(sh.rows.length, 25); r++){
    const m = mapCols(sh.rows[r], defs), s = score(m); if (s > 0 && (!best || s > best.s)) best = { s, sh, r, m }; }
  return best;
}

/* ================= Tạo PDF (chữ vẽ thành ảnh đen trắng nên không cần nhúng font; mã vạch là nét vẽ, in luôn sắc) ================= */
const F_LABEL = '"Times New Roman","Liberation Serif",SimSun,"Songti SC","Noto Serif CJK SC","Noto Sans CJK SC","Microsoft YaHei",serif';
const F_A4 = 'Arial,"Liberation Sans","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",SimSun,sans-serif';
function paint(cv, pg, ppm){
  cv.width = Math.round(pg.w * ppm); cv.height = Math.round(pg.h * ppm);
  const g = cv.getContext("2d", { willReadFrequently:true });
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(ppm, 0, 0, ppm, 0, 0); g.fillStyle = "#000"; g.strokeStyle = "#000"; pg.draw(g); return g;
}
const deflate = async u8 => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
const yieldUi = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });   // nhường máy sau mỗi trang để trang web không khựng
async function makePdf(pages, ppm, title, onStep){   // onStep ném lỗi thì dừng
  if (!window.CompressionStream) throw new Error("trình duyệt quá cũ, hãy cập nhật Chrome / Cốc Cốc / Edge");
  const te = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = b => { const u = typeof b === "string" ? te.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (n, head, data) => { offs[n] = len; add(`${n} 0 obj\n`); if (data){ add(head.replace("@LEN", data.length) + "\nstream\n"); add(data); add("\nendstream"); } else add(head); add("\nendobj\n"); };
  add("%PDF-1.4\n"); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const cv = document.createElement("canvas"), PT = 72 / 25.4, f = x => (x * PT).toFixed(3), kids = [], seen = new Map(); let no = 4;   // tem in nhiều bản: cùng một trang thì dùng chung ảnh, file không phình
  for (let i = 0; i < pages.length; i++){
    const pg = pages[i], old = seen.get(pg), n = no; kids.push(`${n} 0 R`);
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(pg.w)} ${f(pg.h)}]/Resources<</XObject<</I ${old || n + 1} 0 R>>>>/Contents ${(old || n + 1) + 1} 0 R>>`);
    if (old){ no++; if (onStep && (i % 200 === 199 || i === pages.length - 1)){ onStep(i + 1, pages.length); await yieldUi(); } continue; }
    seen.set(pg, n + 1); no += 3; const g = paint(cv, pg, ppm), W = cv.width, H = cv.height, px = g.getImageData(0, 0, W, H).data, bw = (W + 7) >> 3, bits = new Uint8Array(bw * H).fill(255);
    for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p += 4) if (px[p] < 150) bits[y * bw + (x >> 3)] &= ~(128 >> (x & 7));
    const c = `q ${f(pg.w)} 0 0 ${f(pg.h)} 0 0 cm /I Do Q 0 g ` + (pg.bars || []).map(b => `${f(b[0])} ${f(pg.h - b[1] - b[3])} ${f(b[2])} ${f(b[3])} re`).join(" ") + ((pg.bars || []).length ? " f" : "");
    obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode/Length @LEN>>`, await deflate(bits));
    obj(n + 2, `<</Length @LEN>>`, te.encode(c));
    if (onStep){ onStep(i + 1, pages.length); await yieldUi(); }
  }
  obj(1, "<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>");   // in đúng cỡ tem, không tự co
  obj(2, `<</Type/Pages/Count ${kids.length}/Kids[${kids.join(" ")}]>>`);
  obj(3, `<</Title<FEFF${[...String(title)].map(c => c.codePointAt(0) < 65536 ? c.charCodeAt(0).toString(16).padStart(4, "0") : "").join("")}>>>`);
  const x = len, N = offs.length;
  add(`xref\n0 ${N}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<</Size ${N}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type:"application/pdf" });
}
function download(blob, name){ const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
/* Cắt chữ theo độ rộng (mm): ưu tiên ngắt ở dấu cách, chữ Trung hoặc mã dài thì ngắt ở ký tự */
function wrapText(g, text, w, max = 9){
  const out = []; let rest = str(text).replace(/\s+/g, " ");
  while (rest && out.length < max){
    if (g.measureText(rest).width <= w){ out.push(rest); return out; }
    let lo = 1, hi = rest.length; while (lo < hi){ const m = (lo + hi + 1) >> 1; g.measureText(rest.slice(0, m)).width <= w ? lo = m : hi = m - 1; }
    const sp = rest.lastIndexOf(" ", lo); const k = sp > lo * .5 ? sp : lo;
    out.push(rest.slice(0, k).trim()); rest = rest.slice(k).trim();
  }
  if (rest && out.length){ let l = out[out.length-1]; while (l && g.measureText(l + "…").width > w) l = l.slice(0, -1); out[out.length-1] = l + "…"; }
  return out.length ? out : [""];
}
const MG = document.createElement("canvas").getContext("2d");   // chỉ để đo chữ
const font = (px, bold, fam) => `${bold ? "bold " : ""}${px}px ${fam}`;

/* Bảng A4: blocks = [{h2} | {cols:[{t,w,a}], rows:[[...]], total:[...]} | {sign:[...]}]; dòng có thể kèm .group (kẻ đậm phía trên) */
function a4Pages(o){
  const W = 210, H = 297, M = 10, fs = o.fs || 3.5, lh = fs * 1.25, pages = []; let ops, y;
  const T = (t, x, yy, px, b, a = "left") => ops.push(g => { g.font = font(px, b, F_A4); g.textAlign = a; g.textBaseline = "alphabetic"; g.fillText(t, x, yy); });
  const L = (x1, y1, x2, y2, w = .15) => ops.push(g => { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); });
  const newPage = () => { ops = []; pages.push(ops); y = M; };
  newPage();
  MG.font = font(6, true, F_A4); for (const l of wrapText(MG, o.title, W - 2*M)){ y += 6; T(l, W/2, y, 6, true, "center"); } y += 3;
  for (const s of o.sub || []){ MG.font = font(3.8, false, F_A4); for (const l of wrapText(MG, s, W - 2*M)){ y += 4.8; T(l, M, y, 3.8); } }
  y += 3;
  for (const b of o.blocks){
    if (b.h2){ if (y > H - 45) newPage(); y += 6; T(b.h2, M, y, 4.4, true); y += 2.5; continue; }
    if (b.sign){ if (y > H - 45) newPage(); y += 8; b.sign.forEach((s, i) => { const x = M + (W - 2*M) * (i + .5) / b.sign.length; T(s, x, y, 3.8, true, "center"); T("(Ký, ghi rõ họ tên 签字)", x, y + 4.5, 3, false, "center"); }); y += 30; continue; }
    const sum = b.cols.reduce((a, c) => a + c.w, 0), k = (W - 2*M) / sum, xs = [M]; for (const c of b.cols) xs.push(xs[xs.length-1] + c.w * k);
    const layout = (cells, bold) => { MG.font = font(fs, bold, F_A4); const ls = b.cols.map((c, i) => wrapText(MG, cells[i] ?? "", c.w * k - 2)); return { ls, h: Math.max(b.minH || 0, Math.max(...ls.map(l => l.length)) * lh + 1.6) }; };
    const row = (cells, bold, thick) => { const { ls, h } = layout(cells, bold);
      ls.forEach((l, i) => { const a = b.cols[i].a || "left", x = a === "right" ? xs[i+1] - 1 : a === "center" ? (xs[i] + xs[i+1]) / 2 : xs[i] + 1;
        const y0 = y + (h - l.length * lh) / 2 + fs * .95; l.forEach((t, j) => T(t, x, y0 + j * lh, fs, bold || b.cols[i].b, a)); });
      L(xs[0], y, xs[xs.length-1], y, thick ? .4 : .15); L(xs[0], y + h, xs[xs.length-1], y + h, .15); for (const x of xs) L(x, y, x, y + h); y += h; };
    const head = () => row(b.cols.map(c => c.t), true, true);
    if (y > H - 35) newPage(); head();
    for (const r of [...b.rows, ...(b.total ? [Object.assign(b.total, { bold:true, group:true })] : [])]){ const h = layout(r, r.bold).h; if (y + h > H - M - 6){ newPage(); head(); if (r.cont && !r[0]) r[0] = r.cont; } row(r, r.bold, r.group); }
    y += 2;
  }
  return pages.map((p, i) => ({ w:W, h:H, draw: g => { for (const f of p) f(g); g.font = font(3, false, F_A4); g.textAlign = "right"; g.fillText(`Trang ${i+1}/${pages.length}`, W - M, H - 6); g.textAlign = "left"; g.fillText(o.foot || "", M, H - 6); } }));
}

/* ================= Mã vạch Code 128 ================= */
const C128 = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");
function code128(text){
  if (!/^[\x20-\x7e]+$/.test(text)) return null;   // mã vạch không chứa được chữ có dấu / chữ Trung
  const v = []; let set = "", i = 0;
  while (i < text.length){
    const run = /^\d*/.exec(text.slice(i))[0].length, end = i + run === text.length, need = !i || end ? 4 : 6;
    if (set !== "C" && run >= need && run % 2 === 0){ v.push(set ? 99 : 105); set = "C"; }
    if (set === "C" && run >= 2){ v.push(+text.slice(i, i+2)); i += 2; continue; }
    if (set !== "B"){ v.push(set ? 100 : 104); set = "B"; }
    v.push(text.charCodeAt(i) - 32); i++;
  }
  v.push(v.reduce((a, x, k) => a + x * (k || 1), 0) % 103, 106);
  return v.map(x => C128[x]).join("");
}

/* ================= TEM THÙNG ================= */
$("temView").innerHTML = `
  <div class="card">
    <div class="row"><h2>In tem thùng từ file Excel</h2><span class="spacer"></span><button class="btn sm" id="tmTpl">⬇ File Excel mẫu</button></div>
    <div class="muted" style="font-size:13px">Chọn file nhập hoặc xuất kho. File cần có số thùng, SKU và số lượng; web tự nhận tên cột tiếng Việt, tiếng Trung, tiếng Anh. Không có lỗi thì <b>PDF tem tự tải về</b>. File chỉ xử lý trên máy này, không lưu lên web.</div>
    <div class="drop" id="tmDrop"><div class="txt"><b id="tmName">Kéo file vào đây</b><div class="muted" style="font-size:13px">.xlsx, .xls hoặc .csv</div></div>
      <label class="btn primary">⬆ Chọn file<input type="file" id="tmFile" accept=".xlsx,.xls,.csv" hidden></label></div>
    <div class="nxopts">
      <label>Loại phiếu<select id="tmKind"><option value="xuat">Xuất kho</option><option value="nhap">Nhập kho</option></select></label>
      <label>Khổ tem<select id="tmSize"><option value="100x150">100 × 150 mm</option><option value="150x100">150 × 100 mm (ngang)</option><option value="100x100">100 × 100 mm</option><option value="100x80">100 × 80 mm</option><option value="80x80">80 × 80 mm</option></select></label>
      <label class="ck"><input type="checkbox" id="tmSum" checked> In dòng tổng SKU / PCS cuối tem</label>
      <label class="ck"><input type="checkbox" id="tmAuto" checked> Tự tải PDF khi chọn file</label>
    </div>
    <div class="status" id="tmSt" role="status"></div>
  </div>
  <div class="card" id="tmRes" hidden>
    <div class="nxopts" id="tmMeta">
      <label>Mã khách<input type="text" id="tmCust" placeholder="vd: QY123456"></label>
      <label>Tên khách<input type="text" id="tmCustN"></label>
      <label>Mã phiếu<input type="text" id="tmOrd" placeholder="vd: A2612220000001"></label>
    </div>
    <div class="muted" id="tmMetaN" style="font-size:13px"></div>
    <details id="tmMapBox"><summary>Cột đang dùng trong file</summary><div class="nxopts" id="tmMap" style="margin-top:8px"></div></details>
    <div id="tmWarn"></div>
    <div class="nxstat" id="tmStat"></div>
    <div class="row"><button class="btn primary" id="tmPdf">⬇ PDF tem thùng</button><button class="btn" id="tmPrint">🖨 Mở tem để in</button><button class="btn" id="tmList">⬇ PDF bảng kê A4</button><button class="btn" id="tmBg">⬇ PDF phiếu bàn giao</button><span class="status" id="tmSt2" role="status"></span></div>
    <div class="tmgrid"><div class="tmprev"><canvas id="tmCv"></canvas><div class="row" style="justify-content:center"><button class="btn sm" id="tmPrev" aria-label="Tem trước">‹</button><span id="tmPos" class="num"></span><button class="btn sm" id="tmNext" aria-label="Tem sau">›</button></div></div>
      <div class="tblwrap" style="max-height:520px;overflow:auto"><table><thead><tr><th>Thùng</th><th class="r">Số SKU</th><th class="r">PCS</th><th>SKU trong thùng</th></tr></thead><tbody id="tmBody"></tbody></table></div></div>
  </div>`;

const TM_DEF = {   // thứ tự quan trọng: cột cụ thể xét trước cột chung chung
  per:    [/^(单箱数量|单箱数|每箱数量|每箱数|装箱数量|装箱数|箱规|sl\/ ?thung|so luong\/ ?thung|sl moi thung|pcs\/ctn|pcs\/carton|qty\/ctn)$/, /单箱|每箱|箱规|装箱数|moi thung|\/ ?thung|\/ ?(ctn|carton|box)|per (ctn|carton|box)/],
  total:  [/^(总数量|总数|合计|总件数|tong so luong|tong sl|tong pcs|total qty|total)$/, /总数|合计|tong (so luong|sl|pcs)|total (qty|quantity|pcs)/],
  cartons:[/^(箱数|总箱数|sl thung|so luong thung|tong (so )?thung|so kien|cartons|ctns|ctn qty)$/, /箱数|(sl|so luong|tong)( so)? (thung|kien)|no\.? of (ctn|carton|box)/],
  box:    [/^(箱号|箱序号|箱子编号|箱唛号|箱唛|外箱编号|箱码|箱编号|第几箱|so thung|thung so|thung|ma thung|stt thung|box|box no\.?|carton|carton no\.?|ctn no\.?|c\/no\.?)$/, /箱号|箱唛|箱码|箱序|箱.*编号|第.*箱|(so|ma|stt) thung|thung so|(box|carton|ctn) ?(no|num|#|id)/],
  order:  [/^(入库单号|出库单号|入库单|出库单|单号|订单号|ma phieu|ma don|so phieu|ma phieu (nhap|xuat)|order no\.?|order)$/, /单号|订单|(ma|so) (phieu|don|lo)|order ?(no|num|id|code)|inbound|outbound/],
  cust:   [/^(客户代码|客户编码|客户编号|客户id|客户代号|ma khach( hang)?|customer (code|id))$/, /客户(代|编|id)|ma (khach|kh)\b|customer ?(code|id|no)/],
  custN:  [/^(客户名称|客户名|客户|ten khach( hang)?|khach( hang)?|customer( name)?)$/, /客户名|ten khach|customer name/],
  name:   [/^(中文名称|中文名|品名|产品名称|商品名称|货品名称|名称|sku名称|ten (hang|san pham|sp|sku)|ten|name|product name|description|mo ta)$/, /名称|品名|中文名|ten (hang|san pham|sp)|name|description/],
  sku:    [/^(sku|库存sku|商品sku|产品sku|平台sku|商品编码|货品编码|产品编码|ma sku|ma (hang|san pham|sp))$/, /sku|编码|ma (hang|san pham|sp)|货号|型号/],
  qty:    [/^(数量|件数|发货数量|入库数量|出库数量|预报数量|pcs|qty|quantity|so luong|sl|sl \(pcs\)|so luong \(pcs\)|数量\(pcs\)|数量（pcs）)$/, /数量|pcs|qty|quantity|so luong|\bsl\b/],
};
const TM_LBL = { box:"Số thùng", sku:"SKU", name:"Tên hàng", qty:"Số lượng", per:"SL mỗi thùng", cartons:"Số lượng thùng", total:"Tổng số lượng", cust:"Mã khách", custN:"Tên khách", order:"Mã phiếu" };
const RE_TOTAL = /^(合计|总计|共计|小计|总数|tong( cong)?|cong|total|sum)\b|^(合计|总计|共计|小计|总数)/;
const T = { sheets:null, head:null, map:null, orders:[], errs:[], warns:[], pages:[], i:0, file:"" };
const custBook = () => { try { return JSON.parse(localStorage.getItem("kho-khach") || "{}"); } catch(_){ return {}; } };

/* Ô số thùng → {ns:[số], total, cust, order, label}; nhận 3 · 1-5 · 3,4 · 3/12 · 第3箱 · QY386129-A2609…-3 */
function parseBox(v){
  let s = str(v).normalize("NFKC"); if (!s) return null;
  const full = /^([A-Za-z]{1,5}\d+)-([A-Za-z]{0,4}\d{6,}[A-Za-z0-9]*)-(\d{1,5})$/.exec(s); if (full) return { ns:[+full[3]], cust:full[1], order:full[2] };
  const code = /^([A-Za-z]{1,3}\d{9,})-(\d{1,5})$/.exec(s); if (code) return { ns:[+code[2]], order:code[1] };   // mã trên tem: mã phiếu-số thùng
  let total = null; const t = /^(.*\d)\s*\/\s*(\d+)$/.exec(s); if (t){ s = t[1]; total = +t[2]; }
  const core = s.replace(/第|箱|号|thùng|thung|số|so|carton|box|ctn|c\/no\.?|no\.?|#/gi, "").trim();
  if (/^\d+(\.0+)?$/.test(core)) return { ns:[parseInt(core)], total };
  if (/^\d+\s*([-~–—至到]|->)\s*\d+$/.test(core) || /^[\d\s,;、+&~–—至到-]+$/.test(core)){
    const ns = []; for (const p of core.split(/[,;、+&]|\s+(?=\d+(?!\s*[-~–—]))/).map(x => x.trim()).filter(Boolean)){ const m = /^(\d+)\s*(?:[-~–—至到]|->)\s*(\d+)$/.exec(p);
      if (m){ const a = +m[1], b = +m[2]; if (b < a || b - a > 4999) return { label:str(v), total }; for (let n = a; n <= b; n++) ns.push(n); } else if (/^\d+$/.test(p)) ns.push(+p); else return { label:str(v), total }; }
    if (ns.length) return { ns:[...new Set(ns)], total };
  }
  return { label:str(v), total };
}
/* Thông tin chung ghi phía trên bảng, vd "客户代码: QY…" hoặc ô bên cạnh */
function findMeta(sh, r0, file){
  const m = {}, D = { cust:TM_DEF.cust, order:TM_DEF.order, custN:TM_DEF.custN };
  for (let r = 0; r < r0; r++) sh.rows[r].forEach((c, i) => { const s = str(c); if (!s) return; const k = /^([^:：]+)[:：]\s*(.*)$/.exec(s), key = norm(k ? k[1] : s);
    for (const f in D) if (!m[f] && D[f][0].test(key)){ const v = k && k[2] ? k[2] : str(sh.rows[r].slice(i + 1).find(x => str(x))); if (v && !/[:：]$/.test(v)) m[f] = v; } });
  const n = file.replace(/\.[^.]+$/, "");
  m.order ||= /(?:^|[^A-Za-z0-9])([A-Za-z]{1,3}\d{9,})(?![A-Za-z0-9])/.exec(n)?.[1]; m.cust ||= /(?:^|[^A-Za-z0-9])([A-Za-z]{2}\d{5,7})(?![A-Za-z0-9])/.exec(n)?.[1];
  return m;
}
function tmBuild(){
  const { sh, r } = T.head, m = T.map, errs = [], warns = [], rowNo = i => i + 1 + sh.r0;
  const gc = $("tmCust").value.trim(), gn = $("tmCustN").value.trim(), go = $("tmOrd").value.trim(), book = custBook();
  T.errs = errs; T.warns = warns; T.orders = [];
  if (m.sku == null) errs.push("Chưa biết cột nào là SKU. Mở “Cột đang dùng trong file” để chọn.");
  if (m.qty == null && m.per == null && m.total == null) errs.push("Chưa biết cột nào là số lượng. Mở “Cột đang dùng trong file” để chọn.");
  if (m.box == null && m.cartons == null) errs.push("Chưa biết cột nào là số thùng. Mở “Cột đang dùng trong file” để chọn.");
  if (errs.length) return;
  // ô gộp: số thùng, khách, mã phiếu lấy theo ô trên cùng
  const rows = sh.rows.map(x => x.slice()), fillC = [m.box, m.cust, m.custN, m.order].filter(c => c != null);
  for (const g of sh.merges) for (const c of fillC) if (c + sh.c0 >= g.s.c && c + sh.c0 <= g.e.c && g.e.r > g.s.r) for (let i = g.s.r + 1 - sh.r0; i <= g.e.r - sh.r0; i++) if (rows[i]) rows[i][c] = rows[g.s.r - sh.r0]?.[c] ?? "";
  const get = (row, f) => m[f] == null ? "" : row[m[f]];
  const orders = new Map(); let prev = null, run = 0, amb = false;
  for (let i = r + 1; i < rows.length; i++){
    const row = rows[i], sku = str(get(row, "sku")), q0 = m.per != null ? num(get(row, "per")) : m.qty != null ? num(get(row, "qty")) : null, tot = num(get(row, "total")), at = `Dòng ${rowNo(i)}`;
    if (row.every(c => str(c) === "")) continue;
    if (RE_TOTAL.test(norm(sku)) || (!sku && row.some(c => RE_TOTAL.test(norm(c))))) continue;
    if (sku && norm(sku) === norm(sh.rows[r][m.sku])) continue;   // tiêu đề lặp lại giữa bảng
    if (!sku){ const v = q0 ?? tot; if (v != null && v !== run) errs.push(`${at}: có số lượng ${nf(v)} nhưng thiếu SKU.`); continue; }
    let b = m.box != null ? parseBox(get(row, "box")) : null;
    const order = str(get(row, "order")) || b?.order || (prev && m.order != null ? prev.order : "") || go, cust = str(get(row, "cust")) || b?.cust || (prev && m.cust != null ? prev.cust : "") || gc, okey = cust + "\u0001" + order;
    let O = orders.get(okey); if (!O) orders.set(okey, O = { cust, order, custN:"", boxes:new Map(), total:0, next:1, labels:new Map() });
    O.custN ||= str(get(row, "custN")) || (cust === gc || !cust ? gn : "") || book[cust] || "";
    const cn = num(get(row, "cartons"));
    if (m.box == null){   // không có số thùng: đánh số liên tiếp theo số lượng thùng; dòng để trống là cùng thùng với dòng trên
      if (cn > 0 && cn <= 5000){ b = { ns:Array.from({ length:Math.round(cn) }, (_, k) => O.next + k) }; O.next += Math.round(cn); }
      else if (prev?.okey === okey) b = prev.b; else { errs.push(`${at}: thiếu số lượng thùng (SKU ${sku}).`); continue; }
    } else if (!b){ if (prev?.okey === okey) b = prev.b; else { errs.push(`${at}: thiếu số thùng (SKU ${sku}).`); continue; } }
    if (b.label && !b.ns){ if (!O.labels.has(b.label)) O.labels.set(b.label, null); }
    if (b.total) O.total = Math.max(O.total, b.total);
    const nb = b.ns ? b.ns.length : 1; let q = q0;
    if (q == null && tot != null){ q = tot / nb; if (!Number.isInteger(q)) errs.push(`${at}: tổng ${nf(tot)} không chia đều cho ${nb} thùng (SKU ${sku}).`); }
    if (q == null || q <= 0 || !Number.isFinite(q)){ errs.push(`${at}: thiếu hoặc sai số lượng (SKU ${sku}).`); prev = { okey, order, cust, b }; continue; }
    if (nb > 1 && m.per == null && m.total == null && q0 != null) amb = true;
    if (tot != null && q0 != null && q * nb !== tot) warns.push(`${at}: SKU ${sku}: ${nf(q)} × ${nb} thùng = ${nf(q*nb)}, nhưng cột tổng ghi ${nf(tot)}.`);
    if (m.box != null && cn != null && cn !== nb && nb > 1) warns.push(`${at}: số thùng ghi ${nb} thùng nhưng cột số lượng thùng ghi ${nf(cn)}.`);
    run += q * nb;
    for (const n of b.ns || ["\u0002" + b.label]){ let B = O.boxes.get(n); if (!B) O.boxes.set(n, B = []); const e = B.find(x => x.sku === sku);
      if (e){ e.qty += q; warns.push(`${at}: SKU ${sku} ghi 2 lần trong thùng ${b.label || n}, đã cộng dồn thành ${nf(e.qty)}.`); } else B.push({ sku, name:str(get(row, "name")), qty:q }); }
    prev = { okey, order, cust, b };
  }
  if (amb) warns.push("Có dòng gộp nhiều thùng (vd 1-5): số lượng đang hiểu là của MỖI thùng.");
  for (const O of orders.values()){
    if (O.labels.size){   // ký hiệu thùng không phải số → đánh số theo thứ tự xuất hiện
      let n = Math.max(0, ...[...O.boxes.keys()].filter(k => typeof k === "number")); const nb = new Map();
      for (const [k, v] of O.boxes) nb.set(typeof k === "number" ? k : ++n, v);
      warns.push(`Ký hiệu thùng không phải số (${[...O.labels.keys()].slice(0, 5).join(", ")}${O.labels.size > 5 ? "…" : ""}): đã đánh số theo thứ tự trong file.`); O.boxes = nb; }
    const ns = [...O.boxes.keys()].sort((a, b) => a - b), max = ns[ns.length-1] || 0, miss = [];
    O.total = Math.max(O.total, max); for (let n = 1; n <= O.total && miss.length < 21; n++) if (!O.boxes.has(n)) miss.push(n);
    if (miss.length) warns.push(`${O.order || "Phiếu"}: thiếu thùng số ${miss.slice(0, 20).join(", ")}${miss.length > 20 ? "…" : ""} (tổng ${O.total} thùng).`);
    O.list = ns.map(n => ({ n, items:O.boxes.get(n), pcs:O.boxes.get(n).reduce((a, x) => a + x.qty, 0) }));
    O.pcs = O.list.reduce((a, b) => a + b.pcs, 0); O.skus = new Set(O.list.flatMap(b => b.items.map(x => x.sku))).size;
    O.code = n => `${O.order}-${n}`;   // mã vạch không có mã khách, mã khách in bằng chữ ở dòng dưới
    if (!O.order) errs.push("Chưa có mã phiếu: nhập vào ô Mã phiếu ở trên."); else if (!code128(O.code(1))) errs.push(`Mã “${O.code(1)}” có ký tự không in được thành mã vạch (chữ có dấu, chữ Trung).`);
    if (!O.cust) warns.push("Chưa có mã khách: tem sẽ không ghi hàng của ID nào.");
    if (O.order && [...orders.values()].some(x => x !== O && x.order === O.order && x.cust < O.cust)) warns.push(`Mã phiếu ${O.order} dùng cho nhiều khách: mã vạch tem của các khách này sẽ trùng nhau.`);
    if (O.cust && O.custN){ book[O.cust] = O.custN; try { localStorage.setItem("kho-khach", JSON.stringify(book)); } catch(_){} }
  }
  T.orders = [...orders.values()].filter(o => o.list.length);
  if (!T.orders.length && !errs.length) errs.push("Không đọc được dòng hàng nào trong file.");
}
/* Tem theo mẫu của kho: mã vạch, số thùng/tổng, mã khách-tên khách, bảng SKU + PCS. Thùng nhiều SKU: thu nhỏ chữ, vẫn không đủ thì sang tem tiếp. */
function labelPages(O, B, W, H, sum){
  const M = 2, k0 = W / 100, code = O.code(B.n), mods = code128(code), nm = [...mods].reduce((a, c) => a + +c, 0), avail = W - 5*k0 - 15*k0;
  let mw = Math.floor(avail / nm * 8) / 8; if (mw < .25) mw = avail / nm;   // bề rộng vạch là bội số 0,125 mm (1 điểm của máy in 203 dpi) cho nét
  const bh = 11.5, bw = nm * mw, bx = 5*k0 + (avail - bw) / 2, bars = []; let x = bx; [...mods].forEach((c, i) => { if (i % 2 === 0) bars.push([x, 3, +c * mw, bh]); x += +c * mw; });
  const layout = s => { const fs = 4.3 * s, lh = fs * 1.08, inner = W - 2*M - 1.6;
    return { fs, lh, items: B.items.map(it => { MG.font = font(fs, false, F_LABEL); const a = wrapText(MG, it.sku, inner), nameL = it.name ? wrapText(MG, it.name, inner - 15*k0*s, 2) : [], ls = [...a, ...nameL];
      if (!nameL.length && MG.measureText(a[a.length-1]).width > inner - 15*k0*s) ls.push(""); return { ls, qty:it.qty, h: ls.length * lh + .8 * s }; }) }; };
  MG.font = font(4.3, true, F_LABEL); const who = wrapText(MG, O.cust ? "ID khách: " + [O.cust, O.custN].filter(Boolean).join(" - ") : O.custN ? "Khách: " + O.custN : "", W - 2*M, 2), top = 3 + bh + 5 + who.length * 4.6 + 1, bot = H - 2 - (sum ? 6 : 0) - (B.who ? 5.5 : 0) - (B.size ? 5.5 : 0);
  let L, room; for (const s of [1, .9, .8, .72]){ L = layout(s); room = bot - top - L.lh * 1.15; if (L.items.reduce((a, x) => a + x.h, 0) <= room) break; }
  const chunks = [[]]; let used = 0; for (const it of L.items){ if (used + it.h > room && chunks[chunks.length-1].length){ chunks.push([]); used = 0; } chunks[chunks.length-1].push(it); used += it.h; }
  return chunks.map((ch, ci) => ({ w:W, h:H, bars, mw, draw: g => {
    const t = (s, x, y, px, b, a = "left") => { g.font = font(px, b, F_LABEL); g.textAlign = a; g.textBaseline = "alphabetic"; g.fillText(s, x, y); };
    const cx = W - 8.5*k0, big = Math.max(String(B.n).length, String(O.total).length) > 3 ? 4 : 5;
    if (O.total){ t(String(B.n), cx, 6.5, big, true, "center"); t("--", cx, 10.2, 4.3, true, "center"); t(String(O.total), cx, 14.6, big, true, "center"); }
    else t(String(B.n), cx, 11.5, String(B.n).length > 3 ? 6 : 8, true, "center");   // đợt đóng dở: chưa biết tổng nên chỉ in số thùng
    let y = 3 + bh + 4.2; g.font = font(4.3, true, F_LABEL); const fw = Math.min(4.3, 4.3 * (W - 2*M) / g.measureText(code).width); t(code, bx, y, fw, true);
    y += .6; for (const l of who){ y += 4.6; t(l, M, y, 4.3, true); } y = top;
    const x0 = M, x1 = W - M, line = (yy, w = .12) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); }, y0 = y;
    line(y); t("SKU", x0 + .6, y + L.lh * .88, L.fs, true); t("PCS", x1 - .8, y + L.lh * .88, L.fs, true, "right"); if (chunks.length > 1) t(`(tem ${ci+1}/${chunks.length})`, W/2, y + L.lh * .88, L.fs * .85, false, "center");
    y += L.lh * 1.15; line(y);
    for (const it of ch){ it.ls.forEach((l, i) => t(l, x0 + .6, y + L.lh * (i + .85), L.fs, false)); t(String(it.qty), x1 - .8, y + L.lh * (it.ls.length - .15), L.fs, true, "right"); y += it.h; line(y); }
    g.lineWidth = .12; for (const x of [x0, x1]){ g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y); g.stroke(); }
    if (B.who){ g.font = font(4, false, F_LABEL); const s = "Người đóng: " + B.who; t(s, x0 + .6, H - (sum ? 8.6 : 3), Math.min(4, 4 * (W - 2*M - 1.4) / g.measureText(s).width), false); }   // tem trạm in: biết của ai khi nhiều tem ra liền nhau
    if (B.size) t(B.size, x0 + .6, H - (sum ? 8.6 : 3) - (B.who ? 5.3 : 0), 4.2, true);   // kích thước và số khối
    if (sum) { t(`Tổng: ${B.items.length} SKU`, x0 + .6, H - 3, 4.3, true); t(String(B.pcs), x1 - .8, H - 3, 4.8, true, "right"); }
  } }));
}
const ranges = ns => { const o = []; for (let i = 0; i < ns.length; i++){ let j = i; while (ns[j+1] === ns[j] + 1) j++; o.push(j > i ? `${ns[i]}–${ns[j]}` : `${ns[i]}`); i = j; } return o.join(", "); };
function listPages(){
  const kind = $("tmKind").value === "nhap" ? ["NHẬP KHO", "入库"] : ["XUẤT KHO", "出库"], all = [];
  for (const O of T.orders){
    const by = new Map(); for (const b of O.list) for (const it of b.items){ const e = by.get(it.sku) || by.set(it.sku, { name:"", qty:0, ns:[] }).get(it.sku); e.name ||= it.name; e.qty += it.qty; e.ns.push(b.n); }
    const rows = []; for (const b of O.list) b.items.forEach((it, i) => rows.push(Object.assign([i ? "" : String(b.n), it.sku, it.name, nf(it.qty), i ? "" : String(b.items.length), i ? "" : nf(b.pcs)], { group: !i, cont: `${b.n} (tiếp)` })));
    all.push(...a4Pages({ title:`BẢNG KÊ KIỆN ${kind[0]} · ${kind[1]}装箱清单`, foot:[O.cust, O.order].filter(Boolean).join("-"),
      sub:[`Mã phiếu 单号: ${O.order}`, `Khách 客户: ${[O.cust, O.custN].filter(Boolean).join(" - ")}`, `Tổng 合计: ${nf(O.list.length)} kiện 箱 · ${nf(O.skus)} SKU · ${nf(O.pcs)} PCS · Ngày in 打印日期: ${dmy(isoOf(new Date()))}`],
      blocks:[ { h2:"1. Trong từng kiện · 按箱明细" }, { cols:[{ t:"Kiện 箱号", w:15, a:"center", b:true }, { t:"SKU", w:52 }, { t:"Tên hàng 品名", w:66 }, { t:"PCS 件数", w:17, a:"right", b:true }, { t:"Số SKU 款数", w:16, a:"center" }, { t:"PCS cả kiện 整箱件数", w:24, a:"right" }], rows, total:["Cộng 合计", `${nf(O.skus)} SKU`, "", nf(O.pcs), "", nf(O.pcs)] },
        { h2:"2. Theo SKU · 按 SKU 汇总" }, { cols:[{ t:"SKU", w:52 }, { t:"Tên hàng 品名", w:60 }, { t:"Tổng PCS 总件数", w:20, a:"right", b:true }, { t:"Số kiện 箱数", w:21, a:"center" }, { t:"Nằm ở kiện số 所在箱号", w:37 }], rows:[...by].sort((a, b) => a[0].localeCompare(b[0], "en", { numeric:true })).map(([s, e]) => [s, e.name, nf(e.qty), String(e.ns.length), ranges(e.ns)]) },
        ...(kind[0] === "NHẬP KHO" ? [{ sign:["Người giao 交货人", "Người kiểm 核对人", "Người nhận 收货人"] }] : []) ] })); }
  return all;
}
/* Phiếu bàn giao cho lái xe: chỉ tổng số kiện và chỗ ký. Mỗi phiếu một tờ A4 ngang, hai bản cạnh nhau cắt đôi, giống phiếu ở tab Đóng thùng */
const handPages = () => T.orders.map(O => ({ w:297, h:210, draw: g => {
  const t = (s, x, y, px, b, a = "left", max = 0) => { g.font = font(px, b, F_A4); const w = max && g.measureText(s).width; if (w > max) g.font = font(px * max / w, b, F_A4); g.textAlign = a; g.textBaseline = "alphabetic"; g.fillText(s, x, y); };
  const box = (x, y, w, h) => { g.lineWidth = .2; g.strokeRect(x, y, w, h); }, C = [32, 34, 32, 31.5];
  g.lineWidth = .2; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(148.5, 6); g.lineTo(148.5, 204); g.stroke(); g.setLineDash([]);
  [[9.5, "Bản kho giữ 仓库留存"], [158, "Bản lái xe giữ 司机留存"]].forEach(([x0, keep]) => { const W = 129.5, cx = x0 + W / 2; let x = x0;
    t("PHIẾU BÀN GIAO HÀNG · 货物交接单", cx, 22, 6, true, "center", W); t(keep, cx, 30, 4, false, "center");
    [["Xe", "车辆", ""], ["Khách", "客户", O.cust || O.custN, O.cust && O.custN], ["Mã phiếu", "单号", O.order], ["Tổng số kiện", "总箱数", nf(O.list.length)]].forEach(([a, b, v, v2], i) => { const w = C[i], m = x + w / 2; box(x, 35, w, 14); box(x, 49, w, 19); t(a, m, 41, 4, true, "center"); t(b, m, 46.3, 4, true, "center"); t(v, m, i === 3 ? 61.5 : v2 ? 57.5 : 60, i === 3 ? 8.5 : 4.4, i === 3, "center", w - 3); if (v2) t(v2, m, 63.5, 3.8, false, "center", w - 3); x += w; });
    box(x0, 68, W, 42); t("Thực tế đã lên xe 实际装车: .............................. kiện 箱", x0 + 3, 79, 4.4); t("Biển số xe 车牌号: ..........................................", x0 + 3, 91, 4.4); t("Ngày 日期: .......... / .......... / ....................", x0 + 3, 103, 4.4);
    [["Người bàn giao 交货人", 0], ["Lái xe 司机", 1]].forEach(([s, i]) => { box(x0 + i * W / 2, 110, W / 2, 72); const m = x0 + (i + .5) * W / 2; t(s, m, 117, 4.3, true, "center"); t("(Ký, ghi rõ họ tên 签字)", m, 123, 3.8, false, "center"); }); });
} }));
const tmFileName = p => { const o = T.orders[0]; return `${p}_${[o.cust, o.order].filter(Boolean).join("-")}${T.orders.length > 1 ? `_va_${T.orders.length-1}_phieu` : ""}.pdf`.replace(/[\\/:*?"<>|\s]+/g, "_"); };
function tmRender(){
  tmBuild();
  const [W, H] = $("tmSize").value.split("x").map(Number), sum = $("tmSum").checked, ok = !T.errs.length;
  T.pages = ok ? T.orders.flatMap(O => O.list.flatMap(B => labelPages(O, B, W, H, sum))) : [];
  if (T.pages.some(p => p.mw < .19)) T.warns.push("Mã vạch quá dài so với khổ tem, máy quét có thể khó đọc. Nên dùng tem rộng hơn.");
  const box = (l, t) => l.length ? `<div class="warn" ${t ? "" : 'style="border-left-color:var(--ok);background:var(--card-2)"'}><b>${t ? "Cần sửa trước khi in" : "Nên xem lại"} (${l.length})</b><ul>${l.slice(0, 15).map(x => `<li>${esc(x)}</li>`).join("")}${l.length > 15 ? `<li>… và ${l.length-15} dòng nữa</li>` : ""}</ul></div>` : "";
  $("tmWarn").innerHTML = box(T.errs, 1) + box(T.warns, 0);
  const s = k => T.orders.reduce((a, o) => a + (k === "b" ? o.list.length : o[k]), 0);
  $("tmStat").innerHTML = [[T.orders.length, "phiếu"], [s("b"), "thùng"], [new Set(T.orders.flatMap(o => o.list.flatMap(b => b.items.map(x => x.sku)))).size, "SKU"], [s("pcs"), "PCS"], [T.pages.length, "tem in ra"]].map(([v, l]) => `<div><b class="num">${nf(v)}</b><span>${l}</span></div>`).join("");
  $("tmBody").innerHTML = T.orders.map(O => (T.orders.length > 1 ? `<tr><td colspan="4"><b>${esc([O.cust, O.order].filter(Boolean).join("-"))}</b> ${esc(O.custN)}</td></tr>` : "") + O.list.map(b => `<tr><td class="num"><b>${b.n}</b>/${O.total}</td><td class="r num">${b.items.length}</td><td class="r num"><b>${nf(b.pcs)}</b></td><td>${b.items.map(x => `${esc(x.sku)} <b class="num">×${nf(x.qty)}</b>`).join("<br>")}</td></tr>`).join("")).join("");
  for (const b of ["tmPdf", "tmPrint", "tmList", "tmBg"]) $(b).disabled = !ok; $("tmBg").hidden = $("tmKind").value === "nhap";
  T.i = 0; tmPreview(); T.blob = null; clearTimeout(tmPre); if (ok) tmPre = setTimeout(() => tmMake().catch(() => {}), 500); return ok;   // dựng sẵn PDF để bấm in là mở ngay
}
function tmPreview(){
  const p = T.pages[T.i], cv = $("tmCv"); $("tmPos").textContent = p ? `${T.i+1} / ${T.pages.length}` : ""; cv.hidden = !p; if (!p) return;
  const g = paint(cv, p, 8); for (const b of p.bars) g.fillRect(...b);
}
/* Dựng PDF tem: mỗi bộ tem chỉ dựng một lần, ai bấm giữa chừng thì chờ chung; số liệu đổi thì bỏ bản đang dựng */
let tmPre = 0, tmJob = null;
async function tmMake(onStep){
  while (!T.blob){
    if (!T.pages?.length) throw new Error("chưa có tem nào để in");
    if (tmJob?.pages !== T.pages){
      const j = tmJob = { pages:T.pages, i:0, see:new Set() };
      j.run = makePdf(j.pages, 16, tmFileName("Tem"), (i, n) => { if (j.pages !== T.pages) throw new Error("số liệu vừa đổi"); j.i = i; for (const f of j.see) f(i, n); })
        .then(b => { if (j.pages === T.pages) T.blob = b; }).finally(() => { if (tmJob === j) tmJob = null; });
    }
    const j = tmJob; if (onStep){ j.see.add(onStep); onStep(j.i, j.pages.length); }
    try { await j.run; } catch(e){ if (j.pages === T.pages) throw e; }
  }
  return T.blob;
}
const tmStep = (i, n) => st("tmSt2", `Đang tạo PDF… ${i}/${n}`);
let tmT = 0;
const tmFlush = () => { if (!tmT) return; clearTimeout(tmT); tmT = 0; tmRender(); };   // vừa gõ xong đã bấm nút: dùng số mới nhất
async function tmGo(btn, fn){ tmFlush(); if (T.errs.length){ st("tmSt2", "Còn lỗi cần sửa trước khi in.", "err"); return; } btn.disabled = true; try { st("tmSt2", "Đang tạo PDF…"); st("tmSt2", await fn(), "ok"); } catch(e){ st("tmSt2", "Không tạo được PDF: " + (e?.message || "lỗi không rõ"), "err"); } btn.disabled = !!T.errs.length; }
const tmDown = () => tmGo($("tmPdf"), async () => { const n = tmFileName("Tem"); download(await tmMake(tmStep), n); return "Đã tải " + n; });
$("tmPdf").onclick = tmDown;
const tmWait = w => { const d = w.document; d.title = "Tem thùng"; d.body.innerHTML = '<div style="font:700 24px system-ui,sans-serif;color:#33296f;text-align:center;margin-top:30vh"><span>Đang tạo tem…</span><div style="width:300px;height:12px;border-radius:9px;background:#e9e4f8;margin:16px auto;overflow:hidden"><i style="display:block;height:100%;width:0;background:#5b4aa8"></i></div></div>';
  return (i, n) => { tmStep(i, n); if (w.closed) return; d.querySelector("span").textContent = `Đang tạo tem ${i}/${n}`; d.querySelector("i").style.width = i / n * 100 + "%"; }; };
$("tmPrint").onclick = () => { const w = window.open("", "_blank"); tmGo($("tmPrint"), async () => { const u = URL.createObjectURL(await tmMake(w && !T.blob ? tmWait(w) : tmStep)); if (w) w.location.replace(u); else throw new Error("trình duyệt chặn mở tab mới, hãy bấm nút tải PDF"); return "Đã mở tem ở tab mới, bấm Ctrl+P để in."; }).then(() => { if (w && !T.blob) w.close(); }); };
$("tmList").onclick = () => tmGo($("tmList"), async () => { const n = tmFileName("Bang_ke"); download(await makePdf(listPages(), 12, n), n); return "Đã tải " + n; });
$("tmKind").addEventListener("change", () => { $("tmBg").hidden = $("tmKind").value === "nhap"; });
$("tmBg").onclick = () => tmGo($("tmBg"), async () => { const n = tmFileName("Ban_giao"); download(await makePdf(handPages(), 12, n), n); return "Đã tải " + n; });
$("tmPrev").onclick = () => { if (T.i > 0){ T.i--; tmPreview(); } }; $("tmNext").onclick = () => { if (T.i < T.pages.length-1){ T.i++; tmPreview(); } };
function tmMapUI(){
  const { sh, r } = T.head, opts = c => `<option value="">(không có)</option>` + sh.rows[r].map((h, i) => `<option value="${i}" ${i === c ? "selected" : ""}>${esc(str(h) || "Cột " + (i+1))}</option>`).join("");
  $("tmMap").innerHTML = Object.keys(TM_LBL).map(f => `<label>${TM_LBL[f]}<select data-f="${f}">${opts(T.map[f])}</select></label>`).join("");
  $("tmMetaN").textContent = `Sheet “${sh.name}”, tiêu đề ở dòng ${r + 1 + sh.r0}. ` + (T.map.order != null || T.map.cust != null ? "Khách / mã phiếu có trong file thì lấy theo file; ba ô trên chỉ dùng cho dòng còn thiếu." : "");
}
async function tmLoad(file){
  if (!file) return; $("tmRes").hidden = true; $("tmName").textContent = file.name; st("tmSt", "Đang đọc file…"); st("tmSt2", "");
  try {
    T.sheets = await readBook(file); T.file = file.name;
    T.head = findHeader(T.sheets, TM_DEF, m => m.sku == null ? 0 : 4 + (m.qty != null || m.per != null || m.total != null ? 4 : 0) + (m.box != null ? 4 : m.cartons != null ? 2 : 0) + Object.keys(m).length * .1);
    if (!T.head) throw new Error("không thấy dòng tiêu đề có cột SKU");
    T.map = { ...T.head.m };
    const meta = findMeta(T.head.sh, T.head.r, file.name); $("tmCust").value = meta.cust || ""; $("tmOrd").value = meta.order || ""; $("tmCustN").value = meta.custN || custBook()[meta.cust] || "";
    // SKU chưa có cột tên: không sao, tem chỉ in mã SKU
    tmMapUI(); $("tmMapBox").open = false; $("tmRes").hidden = false; const ok = tmRender(); $("tmMapBox").open = T.errs.some(e => e.includes("cột nào"));
    st("tmSt", ok ? "Đã đọc xong file." : "File còn lỗi, chưa tạo PDF. Xem phần “Cần sửa trước khi in”.", ok ? "ok" : "err");
    if (ok && $("tmAuto").checked) await tmDown();
  } catch(e){ st("tmSt", "Không đọc được file: " + (e?.message || "lỗi không rõ"), "err"); }
}
$("tmFile").onchange = e => { tmLoad(e.target.files[0]); e.target.value = ""; };
function dropZone(id, fn){ const d = $(id); d.ondragover = e => { e.preventDefault(); d.classList.add("over"); }; d.ondragleave = () => d.classList.remove("over"); d.ondrop = e => { e.preventDefault(); d.classList.remove("over"); fn(e.dataTransfer.files[0]); }; }
dropZone("tmDrop", tmLoad);
window.NX = { a4Pages, paint, readBook, mapCols, findHeader, makePdf, download, labelPages, code128, font, F_LABEL, norm, str, num, RE_TOTAL, dropZone };   // dùng lại ở /dongthung.js
try { const v = localStorage.getItem("kho-kho-tem"); if ([...$("tmSize").options].some(o => o.value === v)) $("tmSize").value = v; } catch(_){}   // khổ tem nhớ theo từng máy
$("tmSize").addEventListener("change", () => { try { localStorage.setItem("kho-kho-tem", $("tmSize").value); } catch(_){} });
// vẽ lại ngay khi gõ (không đợi rời ô), để trang không xê dịch đúng lúc bấm nút
for (const id of ["tmCust", "tmCustN", "tmOrd", "tmSize", "tmSum"]) $(id).addEventListener("input", () => { clearTimeout(tmT); tmT = setTimeout(() => { tmT = 0; if (T.head) tmRender(); }, 250); });
$("tmMap").addEventListener("change", e => { const f = e.target.dataset.f; if (!f) return; if (e.target.value === "") delete T.map[f]; else T.map[f] = +e.target.value; tmRender(); });
$("tmTpl").onclick = () => KhoExport.save("Mau_nhap_xuat_theo_thung.xlsx", [{ name:"Theo thung", cols:[14, 24, 20, 10, 24, 30, 12],
  rows:[["Mã khách", "Tên khách", "Mã phiếu", "Số thùng", "SKU", "Tên hàng", "Số lượng"], ["QY000001", "Khách mẫu", "A2612220000001", 1, "SKU-MAU-DEN", "Hàng mẫu - đen", 100], ["QY000001", "Khách mẫu", "A2612220000001", 1, "SKU-MAU-XAM", "Hàng mẫu - xám", 100], ["QY000001", "Khách mẫu", "A2612220000001", "2-5", "SKU-MAU-DEN", "Hàng mẫu - đen", 200]],
  layout:{ head:[0], plain:true, headFill:"D9E1F2" } }], $("tmSt"), $("tmTpl"));

/* ================= KIỂM TỒN ================= */
if (!$("ktView")) return;   // tab đang tạm ẩn trong app/index.html
$("ktView").innerHTML = `
  <div class="card">
    <div class="row"><h2>Lịch kiểm tồn</h2><span class="spacer"></span><label class="efl">Đợt <select id="ktCy" class="sel" aria-label="Đợt kiểm"></select></label><button class="btn primary" id="ktNew">+ Tạo lịch mới</button></div>
    <div class="status" id="ktSt" role="status"></div>
    <div id="ktForm" hidden class="nxform">
      <div class="muted" style="font-size:13px">Chọn file tồn kho có SKU, vị trí và số lượng hệ thống. Web chia theo vị trí kệ, đều số dòng mỗi ngày, không cắt đôi một ô kệ. Đặt số ngày là 1 nếu muốn kiểm tổng trong một ngày.</div>
      <div class="drop" id="ktDrop"><div class="txt"><b id="ktName">Kéo file tồn kho vào đây</b><div class="muted" id="ktInfo" style="font-size:13px">.xlsx, .xls hoặc .csv</div></div><label class="btn primary">⬆ Chọn file<input type="file" id="ktFile" accept=".xlsx,.xls,.csv" hidden></label></div>
      <div class="nxopts"><label>Bắt đầu<input type="date" id="ktFrom"></label><label>Số ngày kiểm<input type="number" id="ktN" min="1" max="60" value="6"></label><label>Người kiểm / ngày<input type="number" id="ktP" min="1" max="13" value="2"></label><label class="ck"><input type="checkbox" id="ktSun" checked> Bỏ Chủ nhật</label></div>
      <div><div class="muted" style="font-size:13px;margin-bottom:4px">Ai tham gia kiểm (bấm để bỏ hoặc chọn). Web chỉ xếp người có đi làm theo tab Xếp lịch tuần:</div><div class="chips" id="ktPool"></div></div>
      <div id="ktPv"></div>
      <div class="row"><button class="btn primary" id="ktSave" disabled>Lưu lịch kiểm</button><button class="btn" id="ktCancel">Đóng</button></div>
    </div>
    <div class="tblwrap" id="ktDaysW"><table><thead><tr><th>Ngày</th><th>Khu vực</th><th class="r">Số dòng</th><th>Người kiểm</th><th>Đã đếm</th><th class="r">Dòng lệch</th><th></th></tr></thead><tbody id="ktDays"></tbody></table></div>
    <div class="row" id="ktTools"><label class="btn sm">⟳ Cập nhật tồn hệ thống<input type="file" id="ktRef" accept=".xlsx,.xls,.csv" hidden></label><label class="btn sm">⬆ Nhập số đếm từ Excel<input type="file" id="ktCnt" accept=".xlsx,.xls,.csv" hidden></label><button class="btn sm" id="ktFill">Xếp người cho ngày còn trống</button><span class="spacer"></span><button class="btn sm danger" id="ktDel">Xóa đợt này</button></div>
    <div class="muted" id="ktHint" style="font-size:12px">Mỗi sáng nên bấm <b>Cập nhật tồn hệ thống</b> với file tồn mới xuất: chỉ các dòng chưa đếm được đổi số, dòng đã đếm giữ nguyên.</div>
  </div>
  <div class="card" id="ktDay" hidden>
    <div class="row"><h2 id="ktDT"></h2><span class="spacer"></span><button class="btn" id="ktPr">🖨 PDF phiếu kiểm</button><label class="efl"><input type="checkbox" id="ktBlind"> Giấu tồn hệ thống trên phiếu</label><button class="btn ghost" id="ktClose">Đóng</button></div>
    <div><div class="muted" style="font-size:13px;margin-bottom:4px">Người kiểm (bấm để đổi):</div><div class="chips" id="ktWho"></div></div>
    <div id="ktSplit" class="muted" style="font-size:13px"></div>
    <div class="row"><input type="text" id="ktQ" placeholder="Tìm SKU hoặc vị trí" style="max-width:240px" aria-label="Tìm SKU hoặc vị trí"><select id="ktFl" class="sel" aria-label="Lọc"><option value="all">Tất cả</option><option value="todo">Chưa đếm</option><option value="diff">Bị lệch</option></select><span class="status" id="ktDSt" role="status"></span></div>
    <div class="tblwrap" style="max-height:620px;overflow:auto"><table class="kttbl"><thead><tr><th>Vị trí</th><th>SKU</th><th class="r">Hệ thống</th><th>Thực tế</th><th class="r">Lệch</th><th></th></tr></thead><tbody id="ktRows"></tbody></table></div>
    <form class="nxopts" id="ktXf"><label>Ghi thêm hàng<select id="ktXk"><option value="nosys">Có hàng, hệ thống không có (系统无库存)</option><option value="frozen">Tồn đóng băng (库存冻结)</option></select></label><label>SKU<input type="text" id="ktXs" required></label><label>Số lượng<input type="number" id="ktXq" min="1" required></label><button class="btn">+ Thêm</button></form>
    <div class="chips" id="ktXs2"></div>
  </div>
  <div class="card" id="ktRes" hidden>
    <div class="row"><h2>Kết quả</h2><span class="spacer"></span><button class="btn" id="ktX">⬇ Xuất Excel kết quả</button></div>
    <div class="nxstat" id="ktStat"></div>
    <div class="muted" style="font-size:13px">“Còn lệch” = chênh lệch của SKU sau khi bù số đang đóng băng (库存冻结), chỉ để tham khảo khi đi tìm nguyên nhân.</div>
    <div class="tblwrap" style="max-height:480px;overflow:auto"><table><thead><tr><th>SKU</th><th>Vị trí lệch</th><th class="r">Chênh lệch</th><th class="r">Đóng băng</th><th class="r">Còn lệch</th></tr></thead><tbody id="ktDiff"></tbody></table></div>
    <div class="status" id="ktXSt" role="status"></div>
  </div>`;

const KT_DEF = {
  diff:[/^(chenh lech|lech|差异|盈亏|diff(erence)?)$/, /chenh lech|差异|盈亏/],
  act: [/^(sl thuc te|sltt|so luong thuc te|thuc te|实盘(数量)?|实际(数量|库存)?|actual)$/, /thuc te|sltt|实盘|实际|actual|counted/],
  loc: [/^(location|vi tri|仓位|库位|货位|储位|bin)$/, /location|vi tri|仓位|库位|货位|储位/],
  sku: [/^(sku|库存sku|商品编码|ma sku|ma hang)$/, /sku|编码|ma hang/],
  grp: [/^(nhom|分组|group)$/, null],
  sys: [/^(qty|sl he thong|so luong he thong|he thong|库存量|库存数量|数量|so luong|ton( kho)?|stock|quantity)$/, /he thong|系统|库存|数量|qty|so luong|ton kho/],
};
const K = { db:null, cys:[], days:[], cy:null, open:null, staff:[], weeks:new Map(), off:new Set(), src:null, pv:null, unsub:null };
const natCmp = (a, b) => a.localeCompare(b, "en", { numeric:true });
const bay = l => l.split("-").slice(0, 2).join("-");
const key = (s, l) => s + "\u0001" + l;
async function readStock(file){
  const sheets = await readBook(file), h = findHeader(sheets, KT_DEF, m => m.sku != null && m.loc != null && m.sys != null ? 5 + (m.act != null) : 0);
  if (!h) throw new Error("không thấy đủ 3 cột SKU, vị trí và số lượng hệ thống");
  const rows = [], bad = []; let nAct = 0;
  h.sh.rows.slice(h.r + 1).forEach((r, i) => { const s = str(r[h.m.sku]), l = str(r[h.m.loc]), q = num(r[h.m.sys]); if (!s || RE_TOTAL.test(norm(s))) return;
    if (!l || q == null){ bad.push(h.r + 2 + i + h.sh.r0); return; } const a = h.m.act != null ? num(r[h.m.act]) : null; if (a != null) nAct++; rows.push({ s, l, q, a, g: h.m.grp != null ? str(r[h.m.grp]) : "" }); });
  if (!rows.length) throw new Error("file không có dòng hàng nào");
  const side = re => { const sh = sheets.find(x => re.test(norm(x.name))); if (!sh) return null; const f = findHeader([sh], { sku:KT_DEF.sku, sys:KT_DEF.sys }, m => m.sku != null && m.sys != null ? 1 : 0); if (!f) return null;
    return sh.rows.slice(f.r + 1).map(r => [str(r[f.m.sku]), num(r[f.m.sys])]).filter(x => x[0] && x[1] != null && !RE_TOTAL.test(norm(x[0]))); };
  rows.sort((a, b) => natCmp(a.l, b.l) || natCmp(a.s, b.s));
  return { rows, bad, nAct, sheet:h.sh.name, frozen:side(/冻结|dong bang/), nosys:side(/无库存|khong co ton/) };
}
/* Chia danh sách đã xếp theo vị trí thành n phần gần bằng nhau, giữ nguyên từng ô kệ (200-01) */
function splitBays(list, n, loc){
  const g = []; for (const x of list){ const b = bay(loc(x)), L = g[g.length-1]; if (L && L.b === b) L.r.push(x); else g.push({ b, r:[x] }); }
  const out = Array.from({ length:n }, () => []); let k = 0, seen = 0;
  g.forEach((x, i) => { const goal = list.length * (k + 1) / n; if (k < n-1 && out[k].length && (seen + x.r.length / 2 > goal || g.length - i <= n - 1 - k)) k++; out[k].push(...x.r); seen += x.r.length; });
  return out;
}
const mondayOf = iso => { const d = fromIso(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoOf(d); };
const workers = iso => { const w = K.weeks.get(mondayOf(iso)); return w ? (w.staff || []).filter(p => p.name && (p.offs || {})[iso] !== "full").map(p => p.name) : null; };
/* Chọn người ít lượt nhất trong số người đi làm hôm đó; tuần chưa có lịch thì để trống */
function assign(days, per, pool){
  const n = {}; for (const d of days) for (const p of d.people || []) n[p] = (n[p] || 0) + 1;
  for (const d of days){ if (d.people?.length) continue; const w = workers(d.date); if (!w) { d.people = []; continue; }
    d.people = w.filter(p => pool(p)).sort((a, b) => (n[a] || 0) - (n[b] || 0) || a.localeCompare(b, "vi")).slice(0, per); for (const p of d.people) n[p] = (n[p] || 0) + 1; }
}
function ktPlan(){
  K.pv = null; $("ktSave").disabled = true; $("ktPv").innerHTML = ""; const from = $("ktFrom").value, n = Math.min(60, Math.max(1, Math.round(+$("ktN").value || 1))), per = Math.max(1, Math.round(+$("ktP").value || 1)); if (!K.src || !from) return;
  const dates = [], d = fromIso(from); while (dates.length < n){ if (!($("ktSun").checked && d.getDay() === 0)) dates.push(isoOf(d)); d.setDate(d.getDate() + 1); }
  const parts = splitBays(K.src.rows, n, x => x.l), days = dates.map((date, i) => ({ date, src:parts[i], people:[] })).filter(x => x.src.length);
  assign(days, per, p => !K.off.has(p)); K.pv = { days, per };
  $("ktPv").innerHTML = `<div class="tblwrap"><table><thead><tr><th>Ngày</th><th>Khu vực</th><th class="r">Số dòng</th><th>Người kiểm</th></tr></thead><tbody>${days.map(x => `<tr><td>${DOW[fromIso(x.date).getDay()]} ${dmy(x.date)}</td><td>${esc(x.src[0].l)} → ${esc(x.src[x.src.length-1].l)}</td><td class="r num">${nf(x.src.length)}</td><td>${x.people.length ? esc(x.people.join(", ")) : '<span class="muted">tuần này chưa có lịch làm</span>'}</td></tr>`).join("")}</tbody></table></div>`;
  $("ktSave").disabled = !K.db;
}
function poolUI(){ $("ktPool").innerHTML = K.staff.length ? K.staff.map(n => `<button type="button" class="nxchip" data-n="${esc(n)}" aria-pressed="${!K.off.has(n)}">${esc(n)}</button>`).join("") : '<span class="muted">Chưa có danh sách ở tab Xếp lịch tuần.</span>'; }
$("ktPool").onclick = e => { const b = e.target.closest("button"); if (!b) return; const n = b.dataset.n; K.off.has(n) ? K.off.delete(n) : K.off.add(n); poolUI(); ktPlan(); };
$("ktNew").onclick = () => { $("ktForm").hidden = false; const t = new Date(); t.setDate(t.getDate() + 1); $("ktFrom").value ||= isoOf(t); poolUI(); };
$("ktCancel").onclick = () => { $("ktForm").hidden = true; };
for (const id of ["ktFrom", "ktN", "ktP", "ktSun"]) $(id).addEventListener("input", ktPlan);
async function ktLoad(f){ if (!f) return; $("ktName").textContent = f.name; $("ktInfo").textContent = "Đang đọc…"; K.src = null;
  try { const s = K.src = await readStock(f); $("ktInfo").textContent = `Sheet “${s.sheet}”: ${nf(s.rows.length)} dòng · ${nf(new Set(s.rows.map(x => x.s)).size)} SKU · ${nf(new Set(s.rows.map(x => x.l)).size)} vị trí · tồn ${nf(s.rows.reduce((a, x) => a + x.q, 0))}` + (s.frozen ? ` · ${s.frozen.length} dòng đóng băng` : "") + (s.nAct ? ". Cột thực tế trong file không lấy, vì đây là đợt kiểm mới (muốn đưa vào: lưu lịch rồi bấm “Nhập số đếm từ Excel”)" : "") + (s.bad.length ? `. Bỏ qua ${s.bad.length} dòng thiếu vị trí hoặc số lượng: ${s.bad.slice(0, 10).join(", ")}${s.bad.length > 10 ? "…" : ""}` : ""); }
  catch(e){ $("ktInfo").textContent = "Không đọc được file: " + (e?.message || "lỗi"); } ktPlan(); }
$("ktFile").onchange = e => { ktLoad(e.target.files[0]); e.target.value = ""; }; dropZone("ktDrop", ktLoad);
const col = () => K.db.collection("kiemton");
const ktErr = e => /Không có bảng/.test(e?.message || "") ? "Máy chủ chưa bật bảng kiểm tồn (cần đăng lại functions)." : (e?.message || e?.code || "lỗi không rõ");
$("ktSave").onclick = async () => { const p = K.pv; if (!p) return; $("ktSave").disabled = true; st("ktSt", "Đang lưu…");
  try { const id = "ky_" + Date.now().toString(36), at = new Date().toISOString(), a = p.days[0].date, z = p.days[p.days.length-1].date;
    for (const [i, d] of p.days.entries()) await col().doc(`${id}_${pad(i+1)}`).set({ type:"ngay", cycle:id, date:d.date, people:d.people, rows:d.src.map(x => [x.s, x.l, x.q, x.g]) });
    await col().doc(id).set({ type:"ky", name:`${dmy(a)} – ${dmy(z)}`, start:a, end:z, per:p.per, off:[...K.off], frozen:[], nosys:[], createdAt:at });   // ghi sau cùng: đợt chỉ hiện khi đã lưu đủ ngày
    $("ktForm").hidden = true; K.src = K.pv = null; $("ktPv").innerHTML = ""; $("ktName").textContent = "Kéo file tồn kho vào đây"; $("ktInfo").textContent = ".xlsx, .xls hoặc .csv"; st("ktSt", "Đã lưu lịch kiểm.", "ok"); pickCy(id);
  } catch(e){ st("ktSt", "Không lưu được: " + ktErr(e), "err"); $("ktSave").disabled = false; } };

/* ---------- Hiển thị đợt ---------- */
const cnt = (d, i) => typeof d["c" + i] === "number" ? d["c" + i] : null;
const dayStat = d => { let done = 0, diff = 0; d.rows.forEach((r, i) => { const c = cnt(d, i); if (c != null){ done++; if (c !== r[2]) diff++; } }); return { done, diff, n:d.rows.length }; };
const order = d => d.rows.map((_, i) => i).sort((a, b) => natCmp(d.rows[a][1], d.rows[b][1]) || natCmp(d.rows[a][0], d.rows[b][0]) || a - b);
const extras = (d, kind) => Object.keys(d).filter(k => k[0] === "x" && d[k] && d[k].kind === kind).map(k => ({ k, ...d[k] }));
const today = () => isoOf(new Date());
function pickCy(id){ if (K.cy === id) return; K.cy = id; K.days = []; K.open = null; if (K.unsub){ K.unsub(); K.unsub = null; } renderKt(); if (!id) return;
  K.unsub = col().where("cycle", "==", id).onSnapshot(s => { K.days = s.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)); renderKt(); }, e => st("ktSt", "Không tải được lịch kiểm: " + ktErr(e), "err")); }
function renderKt(){
  const cy = K.cys.find(c => c.id === K.cy);
  $("ktCy").innerHTML = K.cys.length ? K.cys.map(c => `<option value="${esc(c.id)}" ${c.id === K.cy ? "selected" : ""}>${esc(c.name)}</option>`).join("") : "<option>Chưa có</option>";
  $("ktTools").hidden = $("ktHint").hidden = $("ktDaysW").hidden = !cy; $("ktRes").hidden = !cy || !K.days.length;
  const t = today();
  $("ktDays").innerHTML = K.days.map(d => { const s = dayStat(d), o = order(d), w = workers(d.date), late = d.date < t && s.done < s.n;
    return `<tr${d.date === t ? ' style="background:var(--lav)"' : ""}><td style="white-space:nowrap">${DOW[fromIso(d.date).getDay()]} ${dmy(d.date).slice(0, 5)}${d.date === t ? " <b>hôm nay</b>" : ""}</td><td style="white-space:nowrap">${esc(d.rows[o[0]]?.[1])} → ${esc(d.rows[o[o.length-1]]?.[1])}</td><td class="r num">${nf(s.n)}</td>
      <td>${(d.people || []).map(p => esc(p) + (w && !w.includes(p) ? ' <b style="color:var(--danger)">(nghỉ)</b>' : "")).join(", ") || '<span class="muted">chưa xếp</span>'}</td>
      <td class="num" style="white-space:nowrap">${s.done === s.n ? '<b style="color:var(--ok)">Xong</b>' : `${nf(s.done)}/${nf(s.n)}`}${late ? ' <b style="color:var(--danger)">trễ</b>' : ""}</td><td class="r num">${s.diff || ""}</td><td><button class="btn sm" data-o="${esc(d.id)}">Mở</button></td></tr>`; }).join("");
  renderDay(); renderRes(cy);
}
$("ktCy").onchange = e => pickCy(e.target.value);
$("ktDays").onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; K.open = b.dataset.o; K.sig = ""; $("ktQ").value = ""; $("ktFl").value = "all"; st("ktDSt", ""); renderDay(); $("ktDay").scrollIntoView({ behavior:"smooth", block:"start" }); };
$("ktClose").onclick = () => { K.open = null; renderDay(); };
const cur = () => K.days.find(d => d.id === K.open);
function shares(d){ const o = order(d), p = d.people?.length ? d.people : [""]; return splitBays(o, p.length, i => d.rows[i][1]).map((idx, k) => ({ name:p[k], idx })); }
function renderDay(){
  const d = cur(); $("ktDay").hidden = !d; if (!d) return;
  $("ktDT").textContent = `${DOW[fromIso(d.date).getDay()]} ${dmy(d.date)}`;
  const w = workers(d.date), names = [...new Set([...(d.people || []), ...(w || K.staff)])];
  $("ktWho").innerHTML = names.map(n => `<button type="button" class="nxchip" data-n="${esc(n)}" aria-pressed="${(d.people || []).includes(n)}">${esc(n)}${w && !w.includes(n) ? " (nghỉ)" : ""}</button>`).join("") || '<span class="muted">Chưa có danh sách người ở tab Xếp lịch tuần.</span>';
  $("ktSplit").innerHTML = (d.people || []).length > 1 ? shares(d).filter(s => s.idx.length).map(s => `<b>${esc(s.name)}</b>: ${esc(d.rows[s.idx[0]][1])} → ${esc(d.rows[s.idx[s.idx.length-1]][1])} (${s.idx.length} dòng)`).join(" · ") : "";
  const q = norm($("ktQ").value), fl = $("ktFl").value, sig = [d.id, d.rows.length, q, fl].join("|");
  if (sig !== K.sig){ K.sig = sig;   // chỉ dựng lại bảng khi đổi ngày / bộ lọc, để không mất ô đang gõ
    K.list = order(d).filter(i => { const r = d.rows[i], c = cnt(d, i); return (!q || norm(r[0]).includes(q) || norm(r[1]).includes(q)) && (fl === "all" || (fl === "todo" ? c == null : c != null && c !== r[2])); });
    $("ktRows").innerHTML = K.list.map(i => `<tr data-i="${i}"><td style="white-space:nowrap">${esc(d.rows[i][1])}</td><td>${esc(d.rows[i][0])}</td><td class="r num"></td><td><input type="number" min="0" inputmode="numeric" aria-label="Thực tế ${esc(d.rows[i][0])} ở ${esc(d.rows[i][1])}"></td><td class="r num"></td><td><button type="button" class="btn sm">Đúng</button></td></tr>`).join("") || '<tr><td colspan="6" class="muted">Không có dòng nào.</td></tr>'; }
  for (const tr of $("ktRows").querySelectorAll("tr[data-i]")) paintRow(tr, d);
  $("ktXs2").innerHTML = ["nosys", "frozen"].flatMap(k => extras(d, k)).map(x => `<span class="nxchip">${x.kind === "frozen" ? "Đóng băng" : "Hệ thống không có"}: ${esc(x.sku)} ×${nf(x.qty)} <button type="button" data-x="${esc(x.k)}" aria-label="Xóa ${esc(x.sku)}">×</button></span>`).join("");
}
function paintRow(tr, d){ const i = +tr.dataset.i, r = d.rows[i], c = cnt(d, i), td = tr.children, inp = td[3].firstChild, df = c == null ? null : c - r[2];
  td[2].textContent = nf(r[2]); if (document.activeElement !== inp) inp.value = c ?? ""; td[4].textContent = df == null ? "" : df > 0 ? "+" + nf(df) : nf(df); td[4].style.color = !df ? "" : df < 0 ? "var(--danger)" : "var(--ok)"; td[4].style.fontWeight = df ? 700 : 400; }
async function setCount(i, v){ const d = cur(); if (!d || cnt(d, i) === v) return; const old = d["c" + i]; d["c" + i] = v; const tr = $("ktRows").querySelector(`tr[data-i="${i}"]`); if (tr) paintRow(tr, d);
  try { st("ktDSt", "Đang lưu…"); await col().doc(d.id).update({ ["c" + i]: v }); st("ktDSt", "Đã lưu.", "ok"); }
  catch(e){ d["c" + i] = old; if (tr) paintRow(tr, d); st("ktDSt", `Chưa lưu được dòng ${d.rows[i][0]} (${d.rows[i][1]}): ${ktErr(e)}`, "err"); } }
$("ktRows").addEventListener("change", e => { const tr = e.target.closest("tr[data-i]"); if (!tr) return; const s = e.target.value.trim(), v = s === "" ? null : Math.round(+s); if (v != null && !(v >= 0)){ st("ktDSt", "Số đếm phải từ 0 trở lên.", "err"); return; } setCount(+tr.dataset.i, v); });
$("ktRows").addEventListener("click", e => { const b = e.target.closest("button"); if (b){ const i = +b.closest("tr").dataset.i; setCount(i, cur().rows[i][2]); } });
$("ktRows").addEventListener("keydown", e => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); const n = e.target.closest("tr").nextElementSibling?.querySelector("input"); if (n){ n.focus(); n.select(); } else e.target.blur(); });
$("ktQ").oninput = $("ktFl").onchange = renderDay;
const upd = async (d, patch, id = "ktDSt") => { try { await col().doc(d.id).update(patch); st(id, "Đã lưu.", "ok"); return true; } catch(e){ st(id, "Không lưu được: " + ktErr(e), "err"); return false; } };
$("ktWho").onclick = e => { const b = e.target.closest("button"), d = cur(); if (!b || !d) return; const n = b.dataset.n, p = (d.people || []).includes(n) ? d.people.filter(x => x !== n) : [...(d.people || []), n]; d.people = p; renderDay(); upd(d, { people:p }); };
$("ktXf").onsubmit = async e => { e.preventDefault(); const d = cur(), q = Math.round(+$("ktXq").value), s = $("ktXs").value.trim(); if (!d || !s || !(q > 0)) return; if (await upd(d, { ["x" + Date.now().toString(36)]:{ kind:$("ktXk").value, sku:s, qty:q } })){ $("ktXs").value = $("ktXq").value = ""; $("ktXs").focus(); } };
$("ktXs2").onclick = e => { const b = e.target.closest("[data-x]"); if (b) upd(cur(), { [b.dataset.x]:null }); };
$("ktPr").onclick = async () => { const d = cur(), blind = $("ktBlind").checked; $("ktPr").disabled = true; st("ktDSt", "Đang tạo PDF…");
  try { const cols = [{ t:"STT", w:12, a:"center" }, { t:"Vị trí", w:32, a:"center", b:true }, { t:"SKU", w:55 }, ...(blind ? [] : [{ t:"SL hệ thống", w:22, a:"center" }]), { t:"SL thực tế", w:26 }, { t:"Chênh lệch", w:22 }, { t:"Ghi chú", w:30 }];
    const pages = shares(d).filter(s => s.idx.length).flatMap(s => a4Pages({ title:"PHIẾU KIỂM TỒN KHO", fs:3.8, foot:`Kiểm tồn ${dmy(d.date)}${s.name ? " · " + s.name : ""}`, sub:[`Ngày kiểm: ${dmy(d.date)}  ·  Người kiểm: ${s.name || "................................"}`, `Khu vực: ${d.rows[s.idx[0]][1]} → ${d.rows[s.idx[s.idx.length-1]][1]}  ·  Số dòng: ${s.idx.length}`],
      blocks:[{ minH:6.6, cols, rows:s.idx.map((i, k) => [String(k+1), d.rows[i][1], d.rows[i][0], ...(blind ? [] : [nf(d.rows[i][2])]), "", "", ""]) }, { h2:"Hàng có thực tế nhưng hệ thống không có" }, { minH:7, cols:[{ t:"Vị trí", w:40 }, { t:"SKU", w:90 }, { t:"Số lượng", w:30 }, { t:"Ghi chú", w:39 }], rows:Array.from({ length:5 }, () => ["", "", "", ""]) }, { sign:["Người kiểm", "Người kiểm tra lại"] }] }));
    const n = `Phieu_kiem_ton_${d.date}.pdf`; download(await makePdf(pages, 12, n), n); st("ktDSt", "Đã tải " + n, "ok");
  } catch(e){ st("ktDSt", "Không tạo được PDF: " + (e?.message || "lỗi"), "err"); } $("ktPr").disabled = false; };

/* ---------- Cập nhật tồn / nhập số đếm / kết quả ---------- */
async function withFile(inp, fn){ const f = inp.files[0]; inp.value = ""; if (!f || !K.cy) return; st("ktSt", "Đang đọc file…"); try { st("ktSt", await fn(await readStock(f)), "ok"); K.sig = ""; } catch(e){ st("ktSt", "Không làm được: " + ktErr(e), "err"); } }
/* Khớp dòng file với dòng trong lịch theo SKU + vị trí (trùng nhiều dòng thì theo thứ tự) */
function matcher(src){ const m = new Map(); for (const x of src.rows){ const k = key(x.s, x.l); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return { take:(s, l) => m.get(key(s, l))?.shift(), rest:() => [...m.values()].flat() }; }
const sideOf = s => ({ ...(s.frozen ? { frozen:s.frozen } : {}), ...(s.nosys ? { nosys:s.nosys } : {}) });
$("ktRef").onchange = e => withFile(e.target, async src => { const m = matcher(src), cy = K.cy, ds = (await col().where("cycle", "==", cy).get()).docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date)); let ch = 0, gone = 0;
  for (const d of ds) d.rows.forEach((r, i) => { const x = m.take(r[0], r[1]); if (cnt(d, i) != null) return; const q = x ? x.q : 0; if (!x && r[2]) gone++; if (q !== r[2]){ r[2] = q; ch++; d.dirty = 1; } });
  const rest = m.rest().filter(x => x.q !== 0), openD = ds.filter(d => d.date >= today() && dayStat(d).done < d.rows.length), tgt = openD.length ? openD : ds.slice(-1);
  for (const x of rest){ const d = tgt.find(d => { const o = d.last ??= d.rows.reduce((a, r) => natCmp(r[1], a) > 0 ? r[1] : a, ""); return natCmp(x.l, o) <= 0; }) || tgt[tgt.length-1]; d.rows.push([x.s, x.l, x.q, x.g]); d.dirty = 1; }
  for (const d of ds) if (d.dirty) await col().doc(d.id).update({ rows:d.rows }); if (src.frozen) await col().doc(cy).update({ frozen:src.frozen });
  return `Đã cập nhật tồn: ${nf(ch)} dòng đổi số (${nf(gone)} dòng không còn trong file, đặt về 0), thêm ${nf(rest.length)} dòng mới. Dòng đã đếm giữ nguyên.`; });
$("ktCnt").onchange = e => withFile(e.target, async src => { if (!src.nAct) throw new Error("file chưa có số nào ở cột thực tế"); const m = matcher({ rows:src.rows.filter(x => x.a != null) }), cy = K.cy; let n = 0;
  for (const d of (await col().where("cycle", "==", cy).get()).docs.map(d => ({ id:d.id, ...d.data() }))){ const patch = {}; let rows = false; d.rows.forEach((r, i) => { const x = m.take(r[0], r[1]); if (!x) return; n++; patch["c" + i] = x.a; if (x.q !== r[2]){ r[2] = x.q; rows = true; } }); if (rows) patch.rows = d.rows; if (Object.keys(patch).length) await col().doc(d.id).update(patch); }
  if (Object.keys(sideOf(src)).length) await col().doc(cy).update(sideOf(src)); const r = m.rest();
  return `Đã nhập ${nf(n)} số đếm.` + (r.length ? ` ${nf(r.length)} dòng không có trong lịch nên bỏ qua: ${r.slice(0, 5).map(x => `${x.s} (${x.l})`).join(", ")}${r.length > 5 ? "…" : ""}` : ""); });
$("ktFill").onclick = async () => { const cy = K.cys.find(c => c.id === K.cy), empty = K.days.filter(d => !d.people?.length); if (!empty.length){ st("ktSt", "Ngày nào cũng đã có người kiểm."); return; }
  assign(K.days, cy.per || 2, p => !(cy.off || []).includes(p)); const got = empty.filter(d => d.people.length); try { for (const d of got) await col().doc(d.id).update({ people:d.people }); st("ktSt", got.length ? `Đã xếp người cho ${got.length} ngày.` : "Tuần đó chưa có lịch ở tab Xếp lịch tuần.", got.length ? "ok" : "err"); } catch(e){ st("ktSt", "Không lưu được: " + ktErr(e), "err"); } renderKt(); };
let delT = 0; $("ktDel").onclick = async () => { const b = $("ktDel"), id = K.cy; if (Date.now() - delT > 4000){ delT = Date.now(); b.textContent = "Bấm lần nữa để xóa hẳn"; setTimeout(() => b.textContent = "Xóa đợt này", 4000); return; } delT = 0;
  try { const ds = K.days.map(d => d.id); await col().doc(id).delete(); for (const x of ds) await col().doc(x).delete(); st("ktSt", "Đã xóa đợt kiểm.", "ok"); } catch(e){ st("ktSt", "Không xóa được: " + ktErr(e), "err"); } b.textContent = "Xóa đợt này"; };
function results(cy){
  const froz = new Map(); for (const [s, q] of [...(cy.frozen || []), ...K.days.flatMap(d => extras(d, "frozen").map(x => [x.sku, x.qty]))]) froz.set(s, (froz.get(s) || 0) + q);
  const nosys = [...(cy.nosys || []), ...K.days.flatMap(d => extras(d, "nosys").map(x => [x.sku, x.qty]))], all = [], by = new Map();
  for (const d of K.days) for (const i of order(d)){ const [s, l, q, g] = d.rows[i], c = cnt(d, i); all.push({ s, l, q, g, c, d:d.date }); if (c != null && c !== q){ const e = by.get(s) || by.set(s, { locs:[], diff:0 }).get(s); e.locs.push(`${l} (${c - q > 0 ? "+" : ""}${c - q})`); e.diff += c - q; } }
  const diff = [...by].map(([s, e]) => { const f = froz.get(s) || 0; return { s, ...e, f, left: e.diff < 0 ? Math.min(0, e.diff + f) : e.diff }; }).sort((a, b) => a.left - b.left || natCmp(a.s, b.s));
  all.sort((a, b) => natCmp(a.l, b.l) || natCmp(a.s, b.s)); const done = all.filter(x => x.c != null), lost = done.reduce((a, x) => a + Math.max(0, x.q - x.c), 0), more = done.reduce((a, x) => a + Math.max(0, x.c - x.q), 0);
  return { all, done, diff, lost, more, ok:done.filter(x => x.c === x.q).length, froz, nosys };
}
function renderRes(cy){ if (!cy || !K.days.length) return; const R = K.res = results(cy), pc = R.done.length ? (R.ok / R.done.length * 100).toLocaleString("vi-VN", { maximumFractionDigits:1 }) + "%" : "–";
  $("ktStat").innerHTML = [[`${nf(R.done.length)}/${nf(R.all.length)}`, "dòng đã đếm"], [pc, "dòng khớp"], [nf(R.done.length - R.ok), "dòng lệch"], [nf(R.lost), "sản phẩm thiếu"], [nf(R.more), "sản phẩm thừa"], [nf(R.nosys.reduce((a, x) => a + x[1], 0)), "có hàng, hệ thống không có"]].map(([v, l]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("");
  $("ktDiff").innerHTML = R.diff.map(x => `<tr><td>${esc(x.s)}</td><td>${esc(x.locs.join(", "))}</td><td class="r num">${nf(x.diff)}</td><td class="r num">${x.f || ""}</td><td class="r num" style="font-weight:700;color:var(--${x.left < 0 ? "danger" : "ok"})">${nf(x.left)}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">Chưa có dòng nào lệch.</td></tr>'; }
$("ktX").onclick = () => { const cy = K.cys.find(c => c.id === K.cy), R = K.res, H = { plain:true, headFill:"D9E1F2" }, hasG = R.all.some(x => x.g);
  KhoExport.save(`Kiem_ton_${cy.start}_${cy.end}.xlsx`, [
    { name:"Tổng hợp", cols:[24, 34, 14, 14, 14], layout:{ ...H, title:[0], head:[9], wrap:[1] }, rows:[["KẾT QUẢ KIỂM TỒN KHO"], ["Đợt kiểm", cy.name], ["Dòng đã đếm / tổng", `${R.done.length} / ${R.all.length}`], ["Dòng khớp", R.ok], ["Dòng lệch", R.done.length - R.ok], ["Sản phẩm thiếu", R.lost], ["Sản phẩm thừa", R.more], ["Có hàng, hệ thống không có", R.nosys.reduce((a, x) => a + x[1], 0)], [], ["SKU lệch", "Vị trí lệch", "Chênh lệch", "Đóng băng", "Còn lệch"], ...R.diff.map(x => [x.s, x.locs.join(", "), x.diff, x.f, x.left])] },
    { name:"Dữ liệu gốc", cols:[8, 24, 14, 16, 16, 12, ...(hasG ? [12] : [])], layout:{ ...H, head:[0] }, rows:[["STT", "SKU", "Location", "Qty (hệ thống)", "SLTT (thực tế)", "Chênh lệch", ...(hasG ? ["Nhóm"] : [])], ...R.all.map((x, i) => [i+1, x.s, x.l, x.q, x.c ?? "", x.c == null ? "" : x.c - x.q, ...(hasG ? [x.g] : [])])] },
    { name:"库存冻结", cols:[24, 12], layout:{ ...H, head:[0] }, rows:[["SKU", "数量"], ...R.froz] },
    { name:"系统无库存", cols:[24, 12], layout:{ ...H, head:[0] }, rows:[["SKU", "数量"], ...R.nosys] } ], $("ktXSt"), $("ktX")); };

if (window.claude?.use) claude.use("db").then(db => { if (!db) return; K.db = db;
  db.collection("lichtuan").onSnapshot(s => { K.weeks = new Map(s.docs.map(d => [d.data().weekStart, d.data()])); const last = [...K.weeks.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart)).pop(); K.staff = (last?.staff || []).map(p => p.name).filter(Boolean); if (!$("ktForm").hidden){ poolUI(); ktPlan(); } renderKt(); }, () => {});
  col().where("type", "==", "ky").onSnapshot(s => { K.cys = s.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => b.start.localeCompare(a.start) || b.id.localeCompare(a.id)); if (!K.cys.some(c => c.id === K.cy)) pickCy(K.cys[0]?.id || null); renderKt(); }, e => st("ktSt", ktErr(e), "err")); });
})();
