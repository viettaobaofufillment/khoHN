/* Kiểm kê: đọc file tồn, chia lịch theo dãy kệ, cộng số đếm, tìm chỗ bất thường. Chỉ tính toán, không đụng trang hay máy chủ (thử được bằng Node).
   dot { id, start, per: số kệ mỗi ngày, thu: [dãy làm theo thứ tự], bo: [dãy không kiểm], ng: ngưỡng, lan, file, at }
   ton [[khách, kệ, SKU, tên hàng, tình trạng, số hệ thống, mã vạch]]
   khu [{ id, day, who, ke: [kệ], lines: [[kệ, SKU, số hệ thống, mã vạch, tên hàng, khách, vì sao]], hong: { kệ: số cái hàng hỏng }, lai: kiểm lại, at }]
   dem [{ khu, loc, who, day, at, lai, lines: [[SKU, số hệ thống, số đếm, [các lần gõ]]], them: [[mã, số đếm]] }] = một kệ đã bấm "Xong kệ"
   Lịch không lưu lại mà tính mỗi lần mở: có lô hàng lớn mới báo là phần chưa giao tự dời. */
(() => {
const cmp = new Intl.Collator("en", { numeric:true }).compare, S = "\u0001", cong = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10), NG = { c:10, p:20, m:3 };
const up = s => String(s ?? "").trim().toUpperCase(), chu = s => String(s ?? "").trim().replace(/\s+/g, " "), flat = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().trim();

/* ---------- Tên cột trong file tồn. k0: đúng cả tên, k1: gần giống ---------- */
const TON = {
  kh: [/^(owner|chu hang|货主|客户|khach( hang)?|customer)$/, /owner|chu hang|货主|客户|khach hang|customer/],
  loc: [/^(location|vi tri( kho| ke)?|ma ke|仓位|库位|货位|储位|bin)$/, /^(location|vi tri).*(code|kho|ke)|库位(编码|号)|货位(编码|号)/],
  sku: [/^(sku|库存sku|商品编码|货品编码|ma sku|ma hang)$/, /sku(?! category)|商品编码|货品编码|ma hang/],
  ten: [/^(description|ten (hang|san pham|sku)|mo ta|商品名称|货品名称|品名|sku名称|名称)$/, /description|ten hang|ten san pham|商品名|品名/],
  tt: [/^(status|tinh trang|trang thai|库存状态|货品状态|商品状态|状态)$/, /tinh trang|库存状态/],
  q: [/^(qty|sl he thong|so luong he thong|库存数量|库存量|系统数量|数量|so luong|ton( kho)?|quantity)$/, null],
  loai: [/^(location type|loai (vi tri|ke)( kho)?|库位类型)$/, null], bar: [/^(barcode|ma vach|条码|商品条码)$/, /barcode|ma vach|条码/],
};
const TENCOT = { kh:"Khách", loc:"Mã kệ", sku:"SKU", q:"Số hệ thống", ten:"Tên hàng", tt:"Tình trạng", bar:"Mã vạch" }, duTon = m => m.loc != null && m.sku != null && m.q != null;
/* Chỉ kiểm hàng tốt. File không có cột tình trạng thì coi như hàng tốt hết */
const tot = tt => !tt || /^(hang tot|tot|good|normal|sellable|正品|良品|合格|正常)$/.test(flat(tt));

/* File tồn: rows là các dòng dưới tiêu đề. Cùng khách, kệ, SKU, tình trạng thì cộng lại */
function docTon(rows, m, num, first = 2){
  const M = new Map(), bad = [], loai = new Map(), tts = new Map(); let khong = 0;
  rows.forEach((r, i) => { const kh = m.kh == null ? "" : chu(r[m.kh]), loc = up(r[m.loc]), sku = up(r[m.sku]), q = num(r[m.q]); if (!loc && !sku) return; if (/^(tong|cong|total|合计|总计)/.test(flat(kh || sku))) return;
    if (!loc || !sku || q == null){ bad.push(first + i); return; } if (!(q > 0)){ khong++; return; }
    const tt = m.tt == null ? "" : chu(r[m.tt]), k = [kh, loc, sku, tt].join(S), o = M.get(k), l = m.loai == null ? "" : chu(r[m.loai]); if (l) loai.set(l, (loai.get(l) || 0) + 1); if (!tot(tt)) tts.set(tt, (tts.get(tt) || 0) + 1);
    if (o) o[5] += q; else { const x = [kh, loc, sku, m.ten == null ? "" : chu(r[m.ten]).slice(0, 200), tt, q, m.bar == null ? "" : chu(r[m.bar])]; x.loai = l; M.set(k, x); } });
  return { rows:[...M.values()].sort((a, b) => cmp(a[1], b[1]) || cmp(a[2], b[2]) || cmp(a[0], b[0])), bad, khong, loai:[...loai], bo:[...tts] };
}

/* ---------- Kệ: 103-28-04 = dãy 103, ô 28 ---------- */
const phan = l => l.split(",")[0].trim().split(/[-_. ]/), day = l => { const p = phan(l); return p.length > 1 ? p[0] : "Khác"; }, o = l => phan(l).slice(0, 2).join("-");
const tenKhu = ke => { if (!ke.length) return "Trống"; const a = ke[0], z = ke[ke.length - 1], d = day(a); if (d !== day(z)) return d === "Khác" || day(z) === "Khác" ? `Kệ ${a} đến ${z}` : `Dãy ${d}, ô ${phan(a)[1]} đến dãy ${day(z)}, ô ${phan(z)[1]}`; if (d === "Khác") return a === z ? "Kệ " + a : `Kệ ${a} đến ${z}`; const x = phan(a)[1], y = phan(z)[1]; return `Dãy ${d}, ô ${x}${x === y ? "" : " đến " + y}`; };
/* Chia danh sách kệ thành n phần gần bằng nhau theo số dòng: không cắt đôi một ô kệ, gần chỗ đổi dãy thì cắt đúng chỗ đó */
function chiaKhu(ke, n, nang){
  const g = []; let tong = 0; for (const l of ke){ const w = nang(l), b = o(l), c = g[g.length - 1]; tong += w; if (c && c.b === b) c.r.push(l); else g.push({ b, r:[l], tu:tong - w }); }
  n = Math.min(n, g.length); const cat = [0]; for (let k = 1; k < n; k++){ let t = 0, best = Infinity; for (let i = cat[k - 1] + 1; i <= g.length - (n - k); i++){ const c = Math.abs(g[i].tu - tong * k / n) - (day(g[i].r[0]) !== day(g[i - 1].r[0]) ? tong / n * .35 : 0); if (c < best){ best = c; t = i; } } cat.push(t); } cat.push(g.length);
  return Array.from({ length:n }, (_, k) => g.slice(cat[k], cat[k + 1]).flatMap(x => x.r));
}

/* ---------- Lệch: "" khớp, "it" báo rồi cho lưu, "nhieu" bắt đếm lại ---------- */
const muc = (n, sys, ng = NG) => { const d = Math.abs(n - sys); return !d ? "" : d >= ng.c || (d >= ng.m && d * 100 >= ng.p * sys) ? "nhieu" : "it"; };

/* Tồn hàng tốt theo kệ, gộp cùng SKU của nhiều khách */
function theoKe(ton){
  const KE = new Map(), hong = new Map(), sku = new Map(), bar = new Map();
  for (const [kh, loc, s, ten, tt, q, b] of ton){ if (b) bar.set(up(b), s); if (!sku.has(s)) sku.set(s, { ten, kh }); if (!tot(tt)){ hong.set(loc, (hong.get(loc) || 0) + q); continue; }
    const L = KE.get(loc) || KE.set(loc, []).get(loc), x = L.find(y => y.sku === s); if (x){ x.q += q; if (kh && !x.kh.split(", ").includes(kh)) x.kh += ", " + kh; } else L.push({ sku:s, q, bar:b, ten, kh }); }
  return { KE, hong, sku, bar };
}
const goiKhu = (T, ke) => ({ ke, lines:ke.flatMap(l => (T.KE.get(l) || []).map(x => [l, x.sku, x.q, x.bar, x.ten, x.kh])), hong:Object.fromEntries(ke.filter(l => T.hong.has(l)).map(l => [l, T.hong.get(l)])) });

/* ---------- Cộng số đếm: lần sau thay lần trước ---------- */
function gopDem(dem, T){
  const D = new Map(), xong = new Map(), add = (loc, s, sys, n, go, f, la) => { const k = loc + S + s, i = T.sku.get(s) || {}, x = D.get(k) || D.set(k, { k, loc, sku:s, ten:i.ten || "", kh:i.kh || "", sys, lan:[] }).get(k); if (!la) x.sys = sys; x.lan.push({ n, go, who:f.who, day:f.day, lai:!!f.lai }); };
  for (const f of [...dem].sort((a, b) => (!!a.lai - !!b.lai) || (a.at < b.at ? -1 : 1))){ if (!f.lai) xong.set(f.loc, f); for (const [s, sys, n, go] of f.lines) add(f.loc, s, sys, n, go || [n], f); for (const [c, n] of f.them) add(f.loc, T.bar.get(up(c)) || up(c), 0, n, [n], f, true); }
  for (const x of D.values()){ const c = x.lan[x.lan.length - 1], h = (T.KE.get(x.loc) || []).find(y => y.sku === x.sku); if (h) x.kh = h.kh; x.n = c.n; x.lech = c.n - x.sys; x.day = c.day; x.who = x.lan[0].who; }
  return { dong:[...D.values()].sort((a, b) => cmp(a.loc, b.loc) || cmp(a.sku, b.sku)), xong };
}
/* Vì sao cần kiểm lại. Hai người đếm ra cùng số là chốt */
function batThuong(dong, ng, dangLai){
  const by = new Map(); for (const x of dong) if (x.lech) (by.get(x.sku) || by.set(x.sku, []).get(x.sku)).push(x);
  for (const x of dong){ x.vi = ""; x.dang = dangLai.get(x.k) || null; const l = x.lan, a = l[l.length - 1], b = l[l.length - 2]; x.chot = l.length > 1 && a.lai && (!x.lech || a.n === b.n); if (x.chot || !x.lech) continue;
    const kia = by.get(x.sku).find(y => y !== x && y.lech * x.lech < 0); x.vi = a.lai ? `Hai lần đếm khác nhau: ${b.n} và ${a.n}` : kia ? x.lech < 0 ? `Thiếu ở đây, thừa ở ${kia.loc}` : `Thừa ở đây, thiếu ở ${kia.loc}` : !x.sys ? "Có hàng, hệ thống không ghi" : !x.n ? "Hệ thống có, kệ không có" : muc(x.n, x.sys, ng) === "nhieu" ? "Lệch quá ngưỡng" : ""; }
  return dong.filter(x => x.vi);
}

/* ---------- Chia phần chưa giao vào các ngày kiểm được ---------- */
function chia(pool, per, from, used, ne){
  const days = new Map(); let d = from, i = 0; for (let n = 0; i < pool.length && n < 800; n++, d = cong(d, 1)){ if (ne(d)) continue; const c = Math.max(0, per - (used.get(d) || 0)); if (!c) continue; days.set(d, pool.slice(i, i + c)); i += c; }
  return days;
}
/* today, tre: đã muộn, phần chưa giao của hôm nay để sang ngày sau. ne(ngày) → lý do né hoặc null */
function tinh({ dot, ton, khu, dem }, today, ne, tre = false){
  const T = theoKe(ton), { dong, xong } = gopDem(dem, T), ng = dot.ng || NG, demOf = new Map(dem.map(f => [f.khu + S + f.loc, f])), giu = new Map(), used = new Map(), N = new Map(), ngay = d => N.get(d) || N.set(d, { khu:[], du:[] }).get(d), dangLai = new Map();
  const G = khu.filter(g => g.ke.length).map(g => { const da = g.ke.filter(l => g.lai ? demOf.has(g.id + S + l) : xong.has(l)), D = new Set(da); let sys = 0, n = 0, lech = 0; for (const l of g.lines) sys += l[2];
    for (const l of da){ const f = g.lai ? demOf.get(g.id + S + l) : xong.get(l); for (const x of f.lines){ n += x[2]; if (x[2] !== x[1]) lech++; } for (const x of f.them){ n += x[1]; lech++; } }
    if (g.lai){ for (const l of g.lines) if (!D.has(l[0])) dangLai.set(l[0] + S + l[1], g.who); } else { used.set(g.day, (used.get(g.day) || 0) + g.ke.length); for (const l of g.ke) if (!D.has(l)) giu.set(l, g); }
    return { ...g, ten:g.lai ? `Kiểm lại ${g.lines.length} dòng` : tenKhu(g.ke), da:da.length, con:g.ke.filter(l => !D.has(l)), sys, n, lech, xong:da.length === g.ke.length }; });
  G.sort((a, b) => !!a.lai - !!b.lai || cmp(a.ke[0], b.ke[0])); for (const g of G) ngay(g.day).khu.push(g);
  const DAY = new Map(), ofD = d => DAY.get(d) || DAY.set(d, { day:d, ke:new Set(), xong:0, dong:0, lech:0, ngay:null, bo:dot.bo.includes(d) }).get(d); for (const [l, x] of T.KE){ const d = ofD(day(l)); d.ke.add(l); d.dong += x.length; } for (const l of xong.keys()){ const d = ofD(day(l)); d.ke.add(l); d.xong++; } for (const [l, g] of giu){ const d = ofD(day(l)); d.ke.add(l); if (!d.ngay || g.day > d.ngay) d.ngay = g.day; } for (const x of dong) if (x.lech) ofD(day(x.loc)).lech++;
  const vt = new Map(dot.thu.map((k, i) => [k, i])), dayKe = [...DAY.values()].sort((a, b) => (vt.get(a.day) ?? 1e6) - (vt.get(b.day) ?? 1e6) || (a.day === "Khác") - (b.day === "Khác") || cmp(a.day, b.day));
  const pool = []; for (const d of dayKe) if (!d.bo) for (const l of [...d.ke].sort(cmp)) if (T.KE.has(l) && !xong.has(l) && !giu.has(l)) pool.push(l);
  let from = dot.start > today ? dot.start : today; if (tre && from === today) from = cong(today, 1);
  const L = chia(pool, dot.per, from, used, ne); let cuoi = null; for (const g of G) if (!g.lai && !g.xong && (!cuoi || g.day > cuoi)) cuoi = g.day; for (const [d, ls] of L){ ngay(d).du = ls; for (const l of ls){ const x = DAY.get(day(l)); if (!x.ngay || d > x.ngay) x.ngay = d; } if (!cuoi || d > cuoi) cuoi = d; }
  /* Ngày nhiều hàng: nếu không né thì hôm đó có bao nhiêu kệ, giờ dời sang ngày nào */
  const doi = new Map(); if (cuoi) for (let d = from; d <= cuoi; d = cong(d, 1)) if (ne(d) === "nhiều hàng"){ const n = chia(pool, dot.per, from, used, x => x === d ? null : ne(x)).get(d)?.length; if (n){ let z = cong(d, 1); while (ne(z)) z = cong(z, 1); doi.set(d, { n, sang:z }); } }
  let tong = 0; for (const d of dayKe) tong += d.bo ? d.xong : d.ke.size;
  return { T, day:dayKe, ngay:N, khu:G, dong, xong, doi, tong, xongKe:xong.size, dangGiao:giu.size, cuoi:pool.length || giu.size ? cuoi : null, lech:dong.filter(x => x.lech), lai:batThuong(dong, ng, dangLai), conLai:pool.length };
}
globalThis.KTL = { TON, TENCOT, NG, duTon, tot, docTon, day, o, tenKhu, chiaKhu, muc, theoKe, goiKhu, gopDem, tinh, cong, cmp, up };
})();
