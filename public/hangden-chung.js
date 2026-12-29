/* Lịch hàng đến: đọc bảng chép từ KDocs và cộng theo ngày. Chỉ tính toán, không đụng trang hay máy chủ (thử được bằng Node).
   Một lô: { b ngày đặt, e ngày dự kiến, h ngày hẹn xe, t giờ hẹn, x hãng xe, kh khách, k kiện, v khối, lo mã lô, ma mã nhập kho,
             r [{ d ngày nhận, k số kiện }], bs các ngày đã báo, w [điều cần xem lại], s số dòng trong bảng, raw chữ gốc để hiện khi xem trước }
   Web giữ thêm: m [{ d, k }] = bấm "Đánh dấu đã về" trên web, bo = không về nữa. Sheet đã ghi ngày nhận thì lấy theo sheet.
   Cột lịch hẹn có CCCD, số điện thoại lái xe: chỉ lấy hãng xe, ngày, giờ, không giữ phần còn lại. */
(() => {
const NHIEU = 30, THUE = 6;   // trên 30 khối một ngày là nhiều hàng; một xe trên 6 khối thì thuê bốc dỡ
const p2 = n => String(n).padStart(2, "0"), ms = d => Date.parse(d + "T00:00:00Z"), cong = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10), lech = (a, b) => Math.round((ms(a) - ms(b)) / 864e5);
const ngay = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return m >= 1 && m <= 12 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null; };
const flat = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();
const r3 = x => Math.round(x * 1000) / 1000, serial = s => /^4\d{4}$/.test(s) ? new Date(Date.UTC(1899, 11, 30) + s * 864e5).toISOString().slice(0, 10) : null;
/* Năm nào làm ngày/tháng này gần ngày mốc nhất */
const gan = (m, d, ref) => { const y = +ref.slice(0, 4); return [y - 1, y, y + 1].map(z => ngay(z, m, d)).filter(Boolean).sort((a, b) => Math.abs(lech(a, ref)) - Math.abs(lech(b, ref)))[0] || null; };

/* ---------- Tách ô của bảng dán: ô có xuống dòng nằm trong dấu nháy kép ---------- */
function tach(text){
  if (Array.isArray(text)) return text.filter(Array.isArray).map(r => r.map(c => c == null ? "" : String(c)));   // KDocs trả sẵn từng ô
  const s = String(text || "").replace(/\r\n?/g, "\n"), rows = []; let row = [], i = 0;
  while (i <= s.length){
    let c = "";
    if (s[i] === '"'){ let j = i + 1, ok = false; for (; j < s.length; j++) if (s[j] === '"'){ if (s[j + 1] === '"'){ c += '"'; j++; } else if (j + 1 >= s.length || s[j + 1] === "\t" || s[j + 1] === "\n"){ ok = true; break; } else c += '"'; } else c += s[j];
      if (ok) i = j + 1; else { c = ""; while (i < s.length && s[i] !== "\t" && s[i] !== "\n") c += s[i++]; } }
    else while (i < s.length && s[i] !== "\t" && s[i] !== "\n") c += s[i++];
    row.push(c); if (s[i] === "\t"){ i++; continue; }
    rows.push(row); row = []; i++;
  }
  while (rows.length && !rows[rows.length - 1].some(c => c.trim())) rows.pop();
  return rows;
}
const COT = [["b", /ngay dat|预约日期/], ["e", /du kien|预约入仓/], ["h", /lich hen|预约送货/], ["g", /ngay nhan|收货日期/], ["ma", /ma nhap kho|入库单号/], ["lo", /ma lo|货批编号|物流单号/], ["v", /so khoi|方数/], ["kh", /khach|客户/]];
function cot(rows){
  for (let r = 0; r < Math.min(rows.length, 15); r++){ const t = rows[r].map(flat), m = {}; for (const [k, re] of COT){ const c = t.findIndex((x, i) => re.test(x) && !Object.values(m).includes(i)); if (c >= 0) m[k] = c; }
    const q = t.map((x, i) => /so kien|货物件数/.test(x) ? i : -1).filter(i => i >= 0); if (q.length) m.k = q[0]; if (q.length > 1) m.a = q[1];
    if (m.kh != null && m.k != null && (m.e != null || m.g != null)) return { r, m }; }
  return rows.some(r => r.length >= 9 && /^20\d\d[.\/-]/.test(r[0].trim()) || r.length >= 7 && /^\d{1,2}月\d{1,2}日?$/.test(r[0].trim())) ? { r:-1, m:{ b:0, e:1, kh:2, k:3, v:4, lo:5, ma:6, h:7, g:8, a:9 } } : null;   // quên chép dòng tiêu đề: theo đúng thứ tự cột của sheet
}

/* ---------- Đọc từng ô ---------- */
/* Ngày ghi "12月22日" không có năm: sheet xếp theo thời gian nên lấy lần gần nhất sau dòng trên, không quá hôm nay 14 ngày. Dòng đầu chưa có mốc thì lấy lần gần hôm nay nhất trong quá khứ */
const khongNam = (m, d, ref, today) => { if (!today) return ref && gan(m, d, ref); const y = +today.slice(0, 4), c = [y - 2, y - 1, y, y + 1].map(z => ngay(z, m, d)).filter(x => x && lech(x, today) <= 14); return ref ? c.find(x => lech(x, ref) >= -20) || gan(m, d, ref) : c.pop() || null; };
const trong = (d, ref, lo, hi) => d && lech(d, ref) >= lo && lech(d, ref) <= hi;
/* "14/7/2026", "21/7-2026", "28-31/7-2026", "28/29-/7-2026", "21/7-22/7/2026": ngày trước, tháng sau; ghi một khoảng thì lấy ngày đầu */
const NTN = /^(\d{1,2})(?:[\/-]\d{1,2}-?(?=\/\d{1,2}[\/-]20))?\/(\d{1,2})(?:-\d{1,2}\/\d{1,2})?[\/-](20\d\d)/;
/* Sheet tự đổi "1/8" thành 2026-01-08 (ngày với tháng bị đảo). ds = các cách hiểu, lấy cách đầu tiên nằm trong khoảng lo..hi ngày quanh mốc */
const hop = (ds, ref, lo, hi) => ds.findIndex(d => trong(d, ref, lo, hi));
const docDat = (s, ref, today) => { s = s.trim(); let m = serial(s); if (m) return m; if ((m = NTN.exec(s))) return ngay(+m[3], +m[2], +m[1]); if ((m = /^(20\d\d)[.\/-](\d{1,2})[.\/-](\d{1,2})/.exec(s))) return ngay(+m[1], +m[2], +m[3]); if ((m = /^(\d{1,2})月(\d{1,2})/.exec(s))) return khongNam(+m[1], +m[2], ref, today); return null; };
function docDuKien(s, ref){   // → [ngày, điều cần xem]
  s = s.trim().replace(/^预计?\s*/, "").replace(/^(20\d\d)(\d\d)(\d\d)(?!\d)/, "$1-$2-$3").replace(/^20(\d\d)-(\d\d)-\d\d$/, (x, m, n) => +m <= 12 ? +m + "." + +n : x); if (!s) return [null];   // "12.8-10" bị sheet đổi thành 2012-08-10
  const n = NTN.exec(s), nd = n && gan(+n[2], +n[1], ref); if (trong(nd, ref, -7, 30)) return [nd];
  let d = serial(s), m = /^(?:20\d\d[.\/-])?(\d{1,2})[.\/月-](\d{1,2})/.exec(s); if (!d && !m) return [null, "ngày dự kiến không đọc được"];
  d = d || gan(+m[1], +m[2], ref); const dao = m && gan(+m[2], +m[1], ref); if (trong(d, ref, -7, 30) && !(lech(d, ref) > 14 && trong(dao, ref, -3, 10))) return [d]; if (m && trong(gan(+m[2], +m[1], ref), ref, -7, 30)) return [gan(+m[2], +m[1], ref), +m[1] > 12 ? undefined : "ngày dự kiến có thể đảo ngày với tháng"];
  return [null, "ngày dự kiến quá xa ngày đặt"];
}
function docNhan(s, ref, today){
  s = s.trim().split("\n")[0].replace(/[`'’]/g, ""); if (!s) return [null]; let d = serial(s), m, dao = false, nam = null; if (d) return [d];
  const th = x => +x > 12 && x.length > 1 ? (+x.slice(-2) <= 12 ? +x.slice(-2) : +x.slice(-1)) : +x;   // gõ dính: 7/77 là 7/7, 1/110 là 1/10
  if ((m = /^(20\d\d)[.\/-](\d{1,2})[.\/-](\d{1,2})/.exec(s))) { d = [+m[2], +m[3]]; nam = +m[1]; dao = true; } else if ((m = /^(\d{1,2})[\/.-](\d{1,3})[\/.-](20\d\d)/.exec(s))) { d = [th(m[2]), +m[1]]; nam = +m[3]; }
  else if ((m = /(?<![\d\/])(\d{1,2})\/(\d{1,2})(?![\d\/])/.exec(s))) d = [+m[2], +m[1]]; else return [null, "ngày nhận không đọc được"];   // "bảo hán 4/3"
  const n = gan(d[0], d[1], ref), xa = x => today && x && lech(x, today) > 1; if (n && !xa(n) && trong(n, ref, -5, 10)) return [n, nam && +n.slice(0, 4) !== nam ? "ngày nhận sai năm" : null];
  const c = [dao && gan(d[1], d[0], ref), gan(+ref.slice(5, 7), d[1], ref)], i = hop(c, ref, -5, 10); if (i >= 0 && !xa(c[i])) return [c[i], i ? "ngày nhận có thể gõ nhầm tháng" : n && Math.abs(lech(n, ref)) <= 45 ? "ngày nhận có thể đảo ngày với tháng" : null];
  if (!n) return [null, "ngày nhận không đọc được"]; if (Math.abs(lech(n, ref)) > 45) return [n, "ngày nhận quá xa ngày đặt"]; return [n, nam && +n.slice(0, 4) !== nam ? "ngày nhận sai năm" : null];
}
const so = s => { s = String(s).replace(/,/g, ".").replace(/^0(\d\d)m/, "0.$1"); if (/\d\s*\*\s*\d/.test(s)) return r3(s.split("+").reduce((t, x) => t + (x.match(/\d+(?:\.\d+)?/g) || [0]).reduce((p, y) => p * y, 1), 0)); const a = s.match(/\d+(?:\.\d+)?/g); if (!a) return null; return /\+/.test(s) || /^\s*[\d.]+\s*\n\s*[\d.]+\s*$/.test(s) ? r3(a.reduce((x, y) => x + +y, 0)) : +a[0]; };
const HANG = [["Bảo Hán", /\bbao ?han\b|\bhao han\b|\bbh\b/], ["BEST", /\bbest(?=\d|\b)|\bbets\b/], ["Thủy Hiếu", /thuy hieu/], ["Vĩnh Lập", /vinh lap/], ["An Phát", /an phat/], ["VHG", /\bvhg\b/], ["Thành Kỳ", /thanh ky/], ["Sơn Duy", /son duy/], ["Trung Việt", /trung viet/], ["AQH", /\baqh\b/], ["VTB", /\bvtb\b/], ["NCC Bát Tràng", /bat trang/]];
function docXe(s, ref, e){   // → { h, t, x, w }
  const o = { h:null, t:null, x:null, w:null }, f = flat(s); if (!f) return o;
  for (const [n, re] of HANG) if (re.test(f)){ o.x = n; break; }
  if (!o.x){ const m = /^\s*([A-Za-zÀ-ỹ][A-Za-zÀ-ỹ ]{2,24}?)\s*-?\s*\d{1,2}(?:-\d{1,2})?\/\d{1,2}/.exec(s); if (m && !/khong|司机/.test(flat(m[1]))) o.x = m[1].trim().toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()); }
  const z = serial(s.trim()); if (z){ o.h = [z, gan(+z.slice(8), +z.slice(5, 7), ref)].find(x => trong(x, ref, -3, 21)) || null; return o; }   // sheet đổi "2/2" thành số 46055
  let m = /(?<![\d:])(\d{1,2})(?::(\d{2})|h(\d{2})?)(?!\d)/.exec(f); if (m && +m[1] < 24) o.t = p2(+m[1]) + ":" + (m[2] || m[3] || "00");
  const ds = [...s.matchAll(/(?<![\d\/])(\d{1,2})(?:-\d{1,2})?\/(\d{1,2})(?!\d)/g)].map(x => +x[2] > 12 ? [+x[1], +x[2]] : [+x[2], +x[1]]), cn = /(?:改)?(\d{1,2})[.月](\d{1,2})\s*(?:日|送|号)/.exec(s); if (cn) ds.push([+cn[1], +cn[2]]);
  for (const [mo, d] of ds.reverse()){ const x = gan(mo, d, ref); if (trong(x, ref, -3, 21)){ o.h = x; return o; } }
  if (ds.length){ const y = gan(+(e || ref).slice(5, 7), ds[0][1], e || ref); if (trong(y, ref, -3, 21)){ o.h = y; o.w = "ngày hẹn xe có thể gõ nhầm tháng"; } }
  return o;
}
const maOf = s => [...new Set((String(s).match(/[A-Za-z0-9][A-Za-z0-9-]{7,}/g) || []).map(x => x.toUpperCase().replace(/-+$/, "")).filter(x => /\d{4}/.test(x) && !/^N?R\d{5}(-|$)|^[A-Z]{2}\d{4}-[A-Z0-9]{4}$/.test(x)))].sort();   // NR81026-p là mã riêng của khách, lô nào cũng có SY1223-0267 (bốn ký tự sau có thể là chữ) là mã chuyến xe: không dùng để nhận lô
/* Mã để nhận ra cùng một lô: mã nhập kho, không có thì mã lô */
const khoa = l => { const a = maOf(l.ma); return (a.length ? a : maOf(l.lo)).join(" "); };
const cungMa = (a, b) => { const x = new Set(khoa(a).split(" ").filter(Boolean)); return khoa(b).split(" ").some(y => x.has(y)); };
const chungMa = (a, b) => { const x = new Set([...maOf(a.ma), ...maOf(a.lo)]); return [...maOf(b.ma), ...maOf(b.lo)].some(y => x.has(y)); };   // lô nhập tay: so cả mã lô lẫn mã nhập kho
const oMa = (s, w) => { s = String(s).replace(/=?DISPIMG\([^)]*\)/g, () => { w.push("mã trong sheet là ảnh, web không đọc được"); return ""; }); return s.replace(/(?<![\dA-Za-z])0[35789]\d{8}(?!\d)/g, "").replace(/[ \t]+/g, " ").replace(/\n\s*/g, "\n").trim().slice(0, 600); };

/* ---------- Bảng → danh sách lô ---------- */
function doc(text, today){
  const rows = tach(text), C = cot(rows); if (!C) throw new Error("không thấy dòng tiêu đề, hãy chép cả bảng từ dòng “ngày đặt chỗ”");
  const out = []; let ref = null, cur = null, tre = null;
  for (let i = C.r + 1; i < rows.length; i++){
    const g = k => C.m[k] == null ? "" : String(rows[i][C.m[k]] ?? "").trim(), T = Object.fromEntries(["b","e","kh","k","v","lo","ma","h","g","a"].map(k => [k, g(k)])); if (!Object.values(T).some(Boolean)) continue;
    const w = []; let b = T.b ? docDat(T.b, ref, today) : null; if (T.b && !b) w.push("ngày đặt không đọc được"); if (!b && !ref){ const d = /(\d{1,2})[\/.](\d{1,2})[\/.](20\d\d)/.exec(T.g || T.e); ref = d ? ngay(+d[3], +d[2], +d[1]) : null; } if (b) ref = b; if (!ref){ out.skip = (out.skip || 0) + 1; continue; }
    const [e, we] = docDuKien(T.e, ref), X = docXe(T.h, ref, e), [n, wn] = docNhan(T.g, ref, today); if (we && !X.h) w.push(we); if (X.w) w.push(X.w); if (wn && !(/^ngày nhận có thể/.test(wn) && [X.h, e].some(d => d && Math.abs(lech(n, d)) <= 2))) w.push(wn);
    let k = so(T.k), v = /kg/i.test(T.v) ? null : so(T.v), a = so(T.a); const ks = (T.k.match(/\d+/g) || []).map(Number);
    if (ks.length > 1 && /[^\d.\s]/.test(T.k) && !/\+/.test(T.k)) k = ks.includes(a) ? a : /件/.test(T.k) ? ks.reduce((x, y) => x + y, 0) : k;   // "4000个200捆" nhận 200 bó; "窗帘126，纸箱17件" là 143
    if (k % 1 && k === v) k = a; if (v >= 1e3 && k && k < 100 && !(v % 1) && k < v / 3 && !(a > v / 3)){ const x = v >= 45000 && v <= 47999 && serial(T.v); v = x ? +(+x.slice(8) + "." + +x.slice(5, 7)) : r3(v / 1e3); w.push("số khối trong sheet bị đổi định dạng, web đoán lại"); }   // 4.673 thành 4673; 1.5 thành ngày 1/5
    if (a != null && /^\d{4,}$/.test(T.a) && T.a.length % 2 === 0){ const z = T.a.slice(0, T.a.length / 2); if (z === T.a.slice(z.length) && k && Math.abs(z - k) <= k * .1){ a = +z; w.push("số kiện nhận gõ lặp hai lần"); } }
    if (k != null && v != null && ((k % 1 && !(v % 1)) || (v > k && !(v % 1) && (a != null ? Math.abs(a - v) < Math.abs(a - k) : v >= 3 * k)))){ [k, v] = [v, k]; w.push("số kiện và số khối bị đảo cột"); } else if (v != null && k != null && v > k * 2) w.push("số khối lớn hơn số kiện");
    if (k != null) k = Math.round(k); if (a != null) a = Math.round(a);
    let dn = n; if (!n && a && (T.b || T.kh)){ dn = X.h || e || (tre >= ref ? tre : ref); if (dn){ w.push("có số kiện nhận mà thiếu ngày nhận"); const j = w.indexOf(wn); if (j >= 0) w.splice(j, 1); } }
    const lo = oMa(T.lo, w), ma = oMa(T.ma, w), kh = T.kh.replace(/\s+/g, " ").slice(0, 60), rec = dn ? [{ d:dn, k:a }] : [];
    /* Dòng không có ngày đặt, không có khách: phần còn lại của lô ngay trên (về làm nhiều lần, hoặc ghi thêm mã) */
    if (!T.b && !kh && k == null && cur){ const had = cur.r.reduce((s, x) => s + (x.k || 0), 0), fit = cur.k != null && had + (a || 0) <= cur.k, same = ma && cungMa(cur, { ma, lo });
      if ((lo || ma) && (fit || same || !n || a == null) || (!lo && !ma && fit && n)){ if (n && (a != null || !cur.r.length)) cur.r.push(rec[0]); if (ma && !cur.ma.includes(ma)) cur.ma += (cur.ma ? "\n" : "") + ma; if (lo && !cur.lo.includes(lo)) cur.lo += (cur.lo ? "\n" : "") + lo; for (const x of w) if (!cur.w.includes(x)) cur.w.push(x); continue; } }
    const l = { b, e, h:X.h, t:X.t, x:X.x, kh, k, v, lo, ma, r:rec, bs:b ? [b] : [], w:[...new Set(w)], s:i + 1, raw:{ e:T.e.slice(0, 40), h:X.x || X.h ? (X.x || "") + (/\d{1,2}(?:-\d{1,2})?\/\d{1,2}/.exec(T.h) ? " " + /\d{1,2}(?:-\d{1,2})?\/\d{1,2}/.exec(T.h)[0] : "") : "", k:T.k.slice(0, 20), v:T.v.slice(0, 20), g:T.g.slice(0, 24), a:T.a.slice(0, 20) } };
    if (e) tre = e; if (!b || !T.e) l.tren = { b:ref, e:T.e ? null : tre }; if (!kh) l.w.push("không ghi khách"); out.push(l); cur = l;
  }
  return gop(out);
}
/* Cùng một lô ghi nhiều dòng: báo lại nhiều lần, hoặc hàng về rồi mới ghi thêm dòng không có ngày đặt */
function gop(ls){
  const by = new Map(), out = []; let bao = 0, trung = 0;
  for (const l of ls){ const key = khoa(l), p = key && by.get(key); let o = p;
    if (!o && !l.b && key) o = out.find(x => !x.r.length && cungMa(x, l) && lech(l.r[0]?.d || x.b || l.e || "2000-01-01", x.b || "2000-01-01") <= 45);
    if (o && !o.r.length && (l.b || l.r.length)){   // lô trước chưa về: dòng sau là báo lại, lấy theo dòng sau
      const bs = [...new Set([...o.bs, ...l.bs])]; Object.assign(o, { b:l.b || o.b, e:l.e || (l.b ? null : o.e), h:l.h || (l.b ? null : o.h), t:l.t || (l.b ? null : o.t), x:l.x || o.x, kh:l.kh || o.kh, k:l.k ?? o.k, v:l.v ?? o.v, r:l.r, w:[...new Set([...(l.b ? [] : o.w), ...l.w.filter(x => l.b || !/^không/.test(x))])], s:l.s, raw:l.raw, bs }); bao++; continue; }
    if (o && l.k === o.k && (!l.r.length || l.r[0].d === o.r[0].d && l.r[0].k === o.r[0].k)){ trung++; o.bs = [...new Set([...o.bs, ...l.bs])]; if (!o.w.includes("ghi lại sau khi đã nhận")) o.w.push("ghi lại sau khi đã nhận"); continue; }
    out.push(l); if (key) by.set(key, l); }
  for (const l of out) if (l.tren){ const t = l.tren, rd = l.r[0]?.d; delete l.tren; if (!l.b && !(rd && t.b > rd)){ l.b = t.b; l.bs = [t.b]; } if (!l.e && !l.h && t.e && t.e >= (l.b || t.b)) l.e = t.e; }
  for (const l of out) if (l.bs.length > 1 && !l.r.length) l.w.push(`đã báo ${l.bs.length} lần, chưa về`);
  return { lots:out, bao, trung, skip:ls.skip || 0 };
}

/* ---------- Tin nhắn khách hoặc bên vận chuyển gửi, dán nguyên văn ---------- */
/* Khách quen: tên hay ghi trong sheet, và mã riêng (NR81026, VNL-BYGGO) thuộc khách nào */
const rieng = s => [...new Set([...String(s).toUpperCase().matchAll(/(?<![A-Z\d])N?R(\d{5})(?!\d)|\bVNL-([A-Z]{3,})/g)].map(m => m[1] ? "NR" + m[1] : "VNL-" + m[2]))];
function quen(lots){
  const ten = new Map(), ma = {}; for (const l of [...lots].sort((a, b) => (a.b || a.first || "") < (b.b || b.first || "") ? 1 : -1)) if (l.kh){ ten.set(l.kh, (ten.get(l.kh) || 0) + 1); for (const c of rieng(l.lo + " " + l.ma)){ const o = ma[c] = ma[c] || {}; o[l.kh] = (o[l.kh] || 0) + 1; } }
  return { ten:[...ten.keys()], ma:Object.fromEntries(Object.entries(ma).map(([c, o]) => [c, Object.entries(o).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 4)])) };
}
const idKh = s => String(s).match(/\d{4,6}/g) || [];
function doiKhach(l, Q){   // → tên quen nếu nhận ra, kèm điều cần xem khi mã riêng thuộc khách khác
  const cung = (a, b) => idKh(a).some(x => idKh(b).includes(x)), cs = rieng(l.lo + " " + l.ma), cu = [...new Set(cs.flatMap(c => Q.ma[c] || []))], ids = idKh(l.kh), chuDau = s => (/([A-Z]+)-?\d{4,6}/.exec(String(s).toUpperCase()) || [])[1], khac = n => { const a = chuDau(n), b = chuDau(l.kh); return a && b && a !== b; }, gio = ids.length ? [...cu, ...Q.ten].filter(n => cung(n, l.kh)) : [], t = gio.find(n => !khac(n));
  if (!l.kh && cu.length){ l.kh = cu[0]; l.w.push(`khách đoán theo mã ${cs.find(c => Q.ma[c])}, xem lại`); return l; }
  if (l.kh && cu.length && ids.length && !cu.some(n => cung(n, t || l.kh))) l.w.push(`mã ${cs.find(c => Q.ma[c])} trước đây của khách ${cu[0]}`);
  if (t) l.kh = t; else if (gio.length) l.w.push(`gần giống khách ${gio[0]}, xem lại`); return l;
}
const NHAN = [["kh", /^(?:客户|ID ?khách(?: hàng)?|khách(?: hàng)?)\s*(?:ID|编号|代码)?\s*:?/i], ["v", /^(?:货物)?(?:方数|体积|立方)\s*:?|^số khối\s*:?/i], ["k", /^(?:货物)?件数\s*:?|^số kiện\s*:?/i], ["ma", /^入库单号?\s*:?|^mã nhập kho\s*:?/i], ["e", /^(?:预约)?(?:入仓|到仓|送货)(?:时间|日期)\s*:?|^(?:ngày )?dự kiến(?: đến| về)?\s*:?/i], ["kho", /^预约\s*(?=\d+\s*号仓)/], ["lo", /^(?:物流单号|货批编号|运单号|mã lô)\s*:?/i]];
const MA = /[A-Za-z]{0,6}\d{5,}/, CHUYEN = /^[A-Z]{2}\d{4}-[A-Z0-9]{4}$/, laMa = d => d.length < 80 && MA.test(d) && /^[A-Za-z0-9\s*+/,，、;:()._#-]+(?:件|kiện)?$/i.test(d) && !/^\d{1,2}:\d{2}/.test(d) && !/^(?:\+?84|0)\d{9}$/.test(d.replace(/[\s.-]/g, "")), moi = (today, ng) => ({ b:today, e:null, h:null, t:null, x:null, kh:"", k:null, v:null, lo:"", ma:"", r:[], bs:[today], w:[], ng });
function tin(text, today, Q = { ten:[], ma:{} }){
  if (Array.isArray(text)) return tinBang(text, today, Q); const T = String(text || ""), chu = T.normalize("NFKC"), out = []; if (/\t/.test(T) && !/客户\s*ID\s*:/i.test(chu)) return tinBang(T, today, Q);
  let c = null, o = null, dau = null; const dong = () => { if (c && (c.n >= 2 || (c.kh && c.lo))) out.push(c); else if (c && c.co.lo && c.lo && out.length) out[out.length - 1].du = c.lo.split("\n")[0].slice(0, 30); c = null; o = null; }, them = (k, v) => { if (v) c[k] = c[k] ? c[k] + "\n" + v : v; };
  /* Mã vận đơn ghi sau số kiện, số khối: của lô đang đọc hay mở đầu lô sau? Mục kế tiếp là mục lô này chưa có thì còn trong lô. Mục đó đã có rồi thì nhìn mã cuối tin: sau nó còn "khách" nghĩa là tin này ghi mã ở đầu mỗi lô. */
  const D = chu.replace(/\r\n?/g, "\n").split("\n"), tron = d => d.trim().replace(/^\[[^\]]*\]\s*(?:[^:]{1,40}:)?\s*/, ""), nh = D.map(d => { const x = tron(d).replace(/^\d{1,2}\s*[,.、)]\s*(?=\D)/, ""), f = NHAN.find(([, re]) => re.test(x)); return f ? f[0] : laMa(x) ? "lo" : null; }), cuoi = nh.lastIndexOf("lo"), dauLo = nh.indexOf("kh", cuoi + 1) >= 0;
  const cua = i => { if (c.lo) return false; const so = /^(\d{1,2})\s*[,.、)]\s*\D/.exec(tron(D[i])); if (so) return +so[1] > 1; const sau = nh.slice(i + 1).find(x => x && x !== "lo"); return !sau || !c.co[sau] || !dauLo; };
  for (let [i, d] of D.entries()){
    d = d.trim(); const g = /^\[([^\]]*)\]\s*(?:[^:]{1,40}:)?\s*/.exec(d); if (g){ const n = /(\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?/.exec(g[1]); dau = n ? gan(+n[2], +n[1], today) : dau; d = d.slice(g[0].length); }
    const x = d.replace(/^\d{1,2}\s*[,.、)]\s*(?=\D)/, ""), f = NHAN.find(([, re]) => re.test(x));
    if (f){ const v = x.replace(f[1], "").trim(); if (c && c.co[f[0]] || (c && f[0] === "lo" && c.n >= 2 && !cua(i))) dong(); c = c || { n:0, co:{}, b:dau }; c.co[f[0]] = 1; if (f[0] !== "lo") c.n++; o = f[0]; them(o, v); continue; }
    if (!d || /^@/.test(d) || !MA.test(d) || /^\d{1,2}:\d{2}/.test(d)){ if (!d && o !== "lo" && o !== "ma") o = null; continue; }
    if (c && o !== "ma" && o !== "lo" && c.n >= 2){ if (laMa(d) && cua(i)) o = "lo"; else dong(); } c = c || { n:0, co:{}, b:dau }; them(o === "ma" && c.n ? "ma" : "lo", d.replace(/\s*@.*$/, "")); }
  dong();
  return out.map(c => { const l = moi(today, c.co.lo ? "kh" : "vc"), w = l.w; if (c.b && lech(c.b, today) <= 0 && lech(c.b, today) >= -30){ l.b = c.b; l.bs = [c.b]; }
    l.kh = (c.kh || "").replace(/[·.\s]+$/, "").replace(/\s+/g, " ").slice(0, 60); l.lo = oMa((c.lo || "").replace(/, */g, "，"), w); l.ma = oMa(c.ma || "", w); l.k = c.k ? so(c.k) : null; l.v = c.v ? so(c.v.replace(/m\s*3/gi, "")) : null; if (l.k != null) l.k = Math.round(l.k);
    if (c.e){ const [e, x] = docDuKien(c.e, l.b); l.e = e; if (x) w.push(x); }
    const ks = [...(c.lo || "").matchAll(/(?<![\w-])(\d{1,4})\s*(?:k|件|kiện)(?![\w])/gi)].map(m => +m[1]), t = ks.reduce((a, b) => a + b, 0); if (ks.length && l.k != null && t !== l.k) w.push(`cộng từng mã được ${t} kiện, tin ghi ${l.k}`);
    if (c.du) w.push(`còn mã ${c.du} chưa rõ của lô nào`);
    const kho = /^(\d+)/.exec(c.kho || ""); if (kho && kho[1] !== "2") w.push(`tin ghi kho số ${kho[1]}, không phải kho 2`); return xem(doiKhach(l, Q), today); });
}
/* Dòng Excel của bên vận chuyển, không có tiêu đề: mã vận đơn, mã hàng;số kiện, số kiện, số khối, số kg, mã chuyến, địa chỉ nhận. Ô người nhận chỉ lấy mã khách, địa chỉ và số điện thoại không giữ. */
const nguoi = r => { for (const c of r){ const s = String(c).replace(/\s+/g, ""), g = /收件人[:：]?(.*?)(?:联系|电话|地址|$)/.exec(s), m = /(?:[A-Z]{2,}-)*[A-Z]{2,}\d{4,6}(?!\d)/.exec(g ? g[1] : c.length >= 40 ? s : ""); if (m) return m[0]; } return ""; };
function tinBang(T, today, Q){
  const out = []; for (const r of tach(T)){ const o = r.map(c => c.trim()).filter(c => c && !/收件人|联系方式|电话|地址/.test(c) && c.length < 80), i = o.findIndex(c => /^\d{1,4}$/.test(c)); if (i < 1 || !MA.test(o.slice(0, i).join(" "))) continue;
    const l = moi(today, "vc"); l.kh = nguoi(r); const ph = o.slice(0, i).map(c => /[;；:]\s*(\d+)$/.exec(c)).find(Boolean), sau = o.slice(i + 1).filter(c => /^\d+(\.\d+)?$/.test(c)); l.k = +o[i]; l.v = sau.length ? +sau[0] : null; l.lo = o.filter((c, j) => j !== i && (MA.test(c.replace(/-/g, "")) || CHUYEN.test(c)) && !/^\d+(\.\d+)?$/.test(c)).map(c => c.replace(/[;；:]\s*\d+$/, "")).join("\n").slice(0, 600);
    if (ph && +ph[1] !== l.k) l.w.push(`mã hàng ghi ${ph[1]} kiện, cột số kiện ghi ${l.k}`); out.push(xem(doiKhach(l, Q), today)); }
  return out;
}
/* Phiếu của bên vận chuyển đọc từ ảnh: "Order No: … Pcs: … CBM: …". ro = từng chữ kèm độ chắc. Không phải phiếu thì trả null */
function phieu(text, today, Q = { ten:[], ma:{} }, ro = []){
  const s = String(text || "").normalize("NFKC").replace(/(\d)\s*\.\s+(?=\d)|(\d)\s+\.\s*(?=\d)/g, "$1$2."), lay = (...re) => { for (const x of re){ const m = x.exec(s); if (m) return m[1]; } return null; };
  const don = lay(/Order\s*N[o0][.:\s]*([A-Z0-9-]{8,})/i, /(?:运单|物流单|单)号[:\s]*([A-Z0-9-]{8,})/i), k = lay(/\bP[ce]s\b[.:\s]*(\d{1,5})(?![.\d])/i, /\bCTNS?\b[.:\s]*(\d{1,5})(?![.\d])/i, /件数[:\s]*(\d{1,5})(?![.\d])/), v1 = lay(/C[B8]M[.:\s]*(\d+(?:\.\d+)?)/i), v2 = lay(/[VY][O0]L[.:\s]*(\d+(?:\.\d+)?)/i, /(?:方数|体积)[:\s]*(\d+(?:\.\d+)?)/);
  if (!don || (k == null && v1 == null && v2 == null)) return null;
  const l = moi(today, "vc"), kh = lay(/\(\s*(?:ID)?\s*([A-Z]{0,5}\d{4,6})\s*\)\s*0\d{8,}/i, /ID\s*:?\s*([A-Z]{0,5}\d{4,6})(?!\d)/), mk = lay(/marks?[:\s]*([A-Z]{1,4}\d{4,6}(?:-[A-Z0-9]{1,4})?)/i), ma = [...s.matchAll(/(?<![\w-])\d{10,14}(?![\w-])/g)].map(m => m[0]).filter(x => x !== don && !/^0\d{9}$/.test(x)), nghi = (t, n) => { const x = ro.filter(r => r.t.replace(/\s/g, "").includes(String(n))); if (x.length && Math.max(...x.map(r => r.c)) < 70) l.w.push(`${t} đọc không chắc, so lại với ảnh`); };
  l.kh = kh ? kh.toUpperCase() : ""; l.lo = [don, mk].filter(Boolean).join("\n"); l.k = k == null ? null : +k; l.v = v1 ?? v2; if (l.v != null) l.v = +l.v; if (/\bBH ?Tel/i.test(s)) l.x = "Bảo Hán";
  if (ma.some(x => x.length === don.length && x !== don)) l.w.push("mã vận đơn và số dưới mã vạch đọc khác nhau, so lại với ảnh"); else nghi("mã vận đơn", don);
  if (k != null) nghi("số kiện", k); if (v1 != null && v2 != null && +v1 !== +v2) l.w.push(`số khối đọc hai chỗ khác nhau: ${v2} và ${v1}`);
  return xem(doiKhach(l, Q), today);
}
function xem(l, today){ if (!l.kh) l.w.push("không ghi khách"); if (!l.e) l.w.push("không ghi ngày về"); else if (l.e < today) l.w.push("ngày về đã qua"); if (l.k == null) l.w.push("thiếu số kiện"); if (l.v == null) l.w.push("thiếu số khối"); return l; }

/* Bảng mới dán chồng lên dữ liệu cũ. old, neu: danh sách lô; → { moi, doi, y (không đổi), ghi: các lô cần lưu }. Lô có trên web mà bảng mới không có thì giữ nguyên. */
function ghep(old, neu, id){
  const used = new Set(), key = new Map(old.map(o => [o.id, khoa(o)])), pair = new Map(), free = o => !used.has(o.id), take = (l, o) => { used.add(o.id); pair.set(l, o); };
  const out = { moi:0, doi:0, y:0, ghi:[] }, sig = l => JSON.stringify(CT.map(k => l[k] ?? null)), luu = (o, n) => { used.add(o.id); if (sig(n) === sig(o)) out.y++; else { out.doi++; out.ghi.push(n); } };
  /* Khách báo gộp nhiều vận đơn trong một tin, web lại có từng phiếu riêng: điền mã nhập kho, ngày về cho từng phiếu, giữ số kiện và số khối của phiếu */
  neu = neu.filter(l => {
    const cs = maOf(l.lo), con = cs.length < 2 || l.k == null ? [] : old.filter(o => free(o) && o.ng && o.k != null && maOf(o.lo).some(c => cs.includes(c)) && Math.abs(lech(o.b || l.b || o.e, l.b || o.b || o.e)) <= 45);
    if (con.length > 1){ const t = con.reduce((a, o) => a + o.k, 0), co = con.flatMap(o => maOf(o.lo)), thieu = cs.filter(c => !co.includes(c)), nh = l.r.reduce((a, x) => a + (x.k || 0), 0), w = [t !== l.k && `khách báo gộp ${l.k} kiện, các phiếu cộng ${t}`, thieu.length && `chưa có phiếu của mã ${thieu.join(", ")}`, l.r.length && nh !== t && `cả nhóm nhận ${nh}/${t} kiện`].filter(Boolean);
      for (const o of con) luu(o, { ...o, kh:o.kh || l.kh, e:l.e || o.e, h:l.h || o.h, t:l.t || o.t, x:l.x || o.x, ng:l.ng !== "vc" && o.ng === "vc" ? "ca" : o.ng, ma:!l.ma || o.ma.includes(l.ma) ? o.ma : [o.ma, l.ma].filter(Boolean).join("\n"), r:!l.r.length ? o.r : l.r.map(x => ({ d:x.d, k:nh === t && l.r.length === 1 ? o.k : null })), bs:[...new Set([...(o.bs || []), ...l.bs])].sort(), w:[...o.w.filter(x => !/^(không ghi ngày về|khách báo gộp|chưa có phiếu|cả nhóm nhận)/.test(x)), ...w] }); return false; }
    /* Ngược lại: lịch đã có lô gộp, giờ thêm từng phiếu con: chỉ bù ô trống, không đổi số của lô gộp */
    const me = l.ng && cs.length && l.k != null && old.find(o => !o.r.length && o.k > l.k && maOf(o.lo).length > cs.length && cs.every(c => maOf(o.lo).includes(c)));
    if (me){ if (free(me)) luu(me, { ...me, x:me.x || l.x, e:me.e || l.e, h:me.h || l.h, w:me.w }); else out.y++; return false; }
    return true; });
  const pass = f => { for (const l of neu) if (!pair.has(l)){ const o = old.find(o => free(o) && f(l, o, khoa(l), key.get(o.id))); if (o) take(l, o); } };
  pass((l, o, a, b) => a && a === b && l.b === o.b && l.k === o.k); pass((l, o, a, b) => a && a === b && (!o.r.length || l.b === o.b));
  pass((l, o, a, b) => !l.b && !o.b && l.kh === o.kh && a === b && l.r[0]?.d === o.r[0]?.d && l.r[0]?.k === o.r[0]?.k);
  pass((l, o, a, b) => l.b && l.b === o.b && l.kh === o.kh && a && b && cungMa(l, o)); pass((l, o, a, b) => l.b && l.b === o.b && l.kh === o.kh && l.k === o.k && l.v === o.v);
  pass((l, o, a, b) => l.b && l.b === o.b && l.kh === o.kh && l.kh && (!a || !b));
  pass((l, o) => (l.ng || o.ng) && !o.r.length && chungMa(l, o));
  for (const l of neu){ const o = pair.get(l), a = khoa(l);
    if (!o){ if (a && !l.r.length && old.some(x => x.r.length && (x.k === l.k && key.get(x.id) === a || l.ng && chungMa(x, l)))){ out.y++; continue; }   // đã nhận rồi, bảng còn sót dòng báo cũ
      out.moi++; out.ghi.push({ ...l, id:id() }); continue; }
    if (o.b && l.b && o.b > l.b && !l.r.length){ out.y++; continue; }   // dán lại đoạn cũ: giữ lần báo mới hơn
    if (o.ng === "ca" && l.ng !== "ca"){ const n = { ...o, b:l.b || o.b, ...(l.e || l.h ? { e:l.e, h:l.h, t:l.t || o.t } : {}), x:o.x || l.x, lo:noi(o.lo, l.lo), ma:noi(o.ma, l.ma), r:l.r.length ? l.r : o.r, bs:[...new Set([...(o.bs || []), ...l.bs])].sort(), w:[...o.w.filter(x => !/báo lại/.test(x)), l.k != null && o.k != null && l.k !== o.k && !o.w.some(x => x.startsWith(`${AI[l.ng === "vc" ? "vc" : "kh"]} báo ${l.k} kiện`)) && `${AI[l.ng === "vc" ? "vc" : "kh"]} báo lại ${l.k} kiện`].filter(Boolean) }; if (sig(n) === sig(o)) out.y++; else { out.doi++; out.ghi.push(n); } continue; }   // đã khớp hai bên: báo lại chỉ đổi ngày, không đổi số đã chọn
    if (o.ng && l.ng !== o.ng && (l.ng || o.ng === "vc")) l.ng = "ca";
    if (l.ng || o.ng) for (const k of CT) if (l[k] == null || l[k] === "" || (k === "r" && !l.r.length)) l[k] = o[k] ?? l[k];   // nhập tay và sheet bù cho nhau, ô trống không xóa ô đã có
    const bs = [...new Set([...(o.bs || []), ...l.bs])].sort(), w = l.w.filter(x => !/^đã báo/.test(x)); if (bs.length > 1 && !l.r.length) w.push(`đã báo ${bs.length} lần, chưa về`);
    const n = { ...l, bs, w, id:o.id }; if (sig(n) === sig(o)) out.y++; else { out.doi++; out.ghi.push(n); } }
  return out;
}
const CT = ["b","e","h","t","x","kh","k","v","lo","ma","r","bs","w","ng"];

/* ---------- Khớp hai bên: khách báo và bên vận chuyển báo ---------- */
const AI = { kh:"khách", vc:"bên vận chuyển" };
/* Bên nào đã báo lô này: kh, vc, hay ca (cả hai). Mã nhập kho chỉ khách mới có nên lô cũ ghi "vc" mà có mã nhập kho thì khách đã báo */
const phia = l => l.ng === "ca" ? "ca" : l.ng === "vc" ? (!l.ma ? "vc" : l.lo ? "ca" : "kh") : "kh";
const noi = (a, b) => { const co = new Set(maOf(a)), ds = String(a || "").split("\n").filter(Boolean); for (const d of String(b || "").split("\n")){ const m = maOf(d); if (d.trim() && !ds.includes(d) && !(m.length && m.every(x => co.has(x)))) ds.push(d); } return ds.join("\n"); };
const gan3 = (a, b) => a != null && b != null && Math.abs(a - b) <= Math.max(0.02, 0.03 * Math.max(a, b)) + 1e-9, ngayVe = l => l.h || l.e;
/* true cùng khách, false khác khách, null là có bên không ghi */
const cungKh = (a, b) => { if (!a.kh || !b.kh) return null; if (flat(a.kh) === flat(b.kh)) return true; const chu = s => (/([A-Z]+)-?\d{4,6}/.exec(s.toUpperCase()) || [])[1], x = idKh(a.kh), y = idKh(b.kh), p = chu(a.kh), q = chu(b.kh); return x.some(i => y.includes(i)) && (!p || !q || p === q); };
/* neu: lô vừa nhập (ng là kh hoặc vc); old: lô trên lịch. → nhóm { kh:[], vc:[], ma: có mã chung, tt, lap: lô trên lịch mà bên đó đã báo rồi, trung: dán lặp }.
   tt: "khop" số giống nhau, "lech" cần người chọn, "le" mới có một bên */
function khop(neu, old){
  const cho = old.filter(o => !o.r.length && !(o.m || []).length && !o.bo), out = [], xong = new Set(), con = (ng, moi) => [...neu, ...(moi ? [] : cho)].filter(l => !xong.has(l) && (l.id ? phia(l) : l.ng) === ng), gan45 = (a, b, n) => !a.b || !b.b || Math.abs(lech(a.b, b.b)) <= n;
  for (const [i, l] of neu.entries()){ if (!khoa(l)) continue; const o = neu.slice(0, i).find(o => o.ng === l.ng && o.k === l.k && khoa(o) === khoa(l) && !xong.has(o)); if (o){ xong.add(l); out.push({ kh:l.ng === "kh" ? [l] : [], vc:l.ng === "vc" ? [l] : [], ma:false, tt:"le", trung:true }); } }
  for (const l of neu) if (!xong.has(l)){ const o = old.find(o => (phia(o) === "ca" || phia(o) === l.ng) && gan45(l, o, 45) && chungMa(l, o)); if (o){ xong.add(l); out.push({ kh:l.ng === "kh" ? [l] : [], vc:l.ng === "vc" ? [l] : [], ma:false, tt:"le", lap:o }); } }
  const them = (k, v, ma) => { const g = { kh:[k], vc:v, ma }; g.tt = so2(g).some(x => x.lech) || !ma && !gan3(k.v, sumV(v)) ? "lech" : "khop"; for (const x of [k, ...v]) xong.add(x); out.push(g); };
  for (const k of con("kh")){ const v = con("vc", !!k.id).filter(v => chungMa(k, v) && gan45(k, v, 45)); if (v.length) them(k, v, true); }
  /* Không có mã chung: cùng khách, lấy cặp có số gần nhau nhất trước */
  const cap = []; for (const k of con("kh")) for (const v of con("vc", !!k.id)){ const c = cungKh(k, v), cu = k.id || v.id; if (c === false || (c == null && cu) || !gan45(k, v, 21)) continue; const d = k.k == null || v.k == null ? null : Math.abs(k.k - v.k) / Math.max(k.k, v.k, 1); if (cu && (d == null || d > .3) || c == null && !(d === 0 && gan3(k.v, v.v))) continue; cap.push({ k, v, s:(d ?? 1) * 100 + (k.v == null || v.v == null ? 1 : Math.abs(k.v - v.v) / Math.max(k.v, v.v, .001)) + (cu ? .001 : 0) }); }
  for (const { k, v } of cap.sort((a, b) => a.s - b.s)) if (!xong.has(k) && !xong.has(v)) them(k, [v], false);
  for (const l of neu) if (!xong.has(l)) out.push({ kh:l.ng === "kh" ? [l] : [], vc:l.ng === "vc" ? [l] : [], ma:false, tt:"le" });
  const vt = new Map(neu.map((l, i) => [l, i])), dau = g => Math.min(...[...g.kh, ...g.vc].map(l => vt.get(l) ?? 1e9)); return out.sort((a, b) => dau(a) - dau(b));
}
const cong1 = (a, k) => a.some(x => x[k] == null) ? null : r3(a.reduce((s, x) => s + x[k], 0)), sumV = a => cong1(a, "v");
/* So từng mục của một nhóm. chon: mục này có hai số khác nhau để người dùng chọn */
function so2(g){
  const K = g.kh[0], V = g.vc, n = V.length > 1 && !K.id, d = [...new Set(V.map(ngayVe).filter(Boolean))], ma = [...new Set(V.flatMap(v => maOf(v.lo)))], mk = maOf(K.lo), thieu = mk.length && g.ma ? mk.filter(x => !ma.includes(x)) : [], kk = cong1(V, "k"), vv = sumV(V), a = ngayVe(K), kh = V.find(v => v.kh)?.kh || "";
  return [{ m:"kh", a:K.kh, b:kh, lech:cungKh(K, { kh }) === false, chon:true }, { m:"k", a:K.k, b:kk, lech:K.k != null && kk != null && K.k !== kk, chon:!n }, { m:"v", a:K.v, b:vv, lech:K.v != null && vv != null && !gan3(K.v, vv), chon:!n }, { m:"e", a, b:d[0] || null, lech:!!a && d.some(x => x !== a), chon:true }, { m:"lo", a:K.lo, b:V.map(v => v.lo).filter(Boolean).join("\n"), lech:thieu.length > 0, thieu }, { m:"ma", a:K.ma, b:V.map(v => v.ma).filter(Boolean).join("\n"), lech:false }];
}
/* Gộp một nhóm thành các lô để lưu. chon: { kh, k, v, e } = "kh" hay "vc" cho mục lệch. Khách báo gộp nhiều phiếu thì mỗi phiếu một lô, giữ số của phiếu */
function gop2(g, chon = {}){
  const K = g.kh[0], V = g.vc, S = Object.fromEntries(so2(g).map(x => [x.m, x])), lay = (m, a, b) => S[m].lech ? (chon[m] === "kh" ? a : b) : b ?? a, ten = v => S.kh.lech ? (chon.kh === "vc" ? v.kh || K.kh : K.kh) : [K.kh, v.kh].sort((a, b) => (b || "").length - (a || "").length)[0] || "", dN = v => { const s = S.e.lech && chon.e === "vc" && ngayVe(v) ? v : ngayVe(K) ? K : v; return { e:s.e, h:s.h, t:s.t || v.t || K.t }; }, bs = v => [...new Set([...(v.bs || []), ...(K.bs || [])])].sort();
  if (V.length > 1 && !K.id){ const w = [S.k.lech && `khách báo gộp ${K.k} kiện, các phiếu cộng ${S.k.b}`, S.lo.thieu.length && `chưa có phiếu của mã ${S.lo.thieu.join(", ")}`.slice(0, 80)].filter(Boolean); return V.map(v => ({ ...v, b:v.id ? v.b : K.b, kh:ten(v), ...dN(v), x:v.x || K.x, ma:noi(v.ma, K.ma), bs:bs(v), w, ng:"ca" })); }
  const v = V.length > 1 ? { ...V[0], k:S.k.b, v:S.v.b, lo:S.lo.b } : V[0], k = lay("k", K.k, v.k), kh = lay("v", K.v, v.v), cu = K.id ? K : v, w = ["kh", "vc"].map(p => { const o = p === "kh" ? "a" : "b", t = [S.k.lech && k !== S.k[o] && `${S.k[o]} kiện`, S.v.lech && kh !== S.v[o] && `${S.v[o]} khối`.replace(".", ",")].filter(Boolean); return t.length ? `${AI[p]} báo ${t.join(", ")}` : ""; }).filter(Boolean);
  const { ng, ...ra } = { ...(K.id ? v : K), ...cu }; if (S.lo.thieu.length) w.push(`chưa có phiếu của mã ${S.lo.thieu.join(", ")}`.slice(0, 80));
  return [{ ...ra, b:cu.id ? cu.b : K.b, kh:ten(v), ...dN(v), x:v.x || K.x, k, v:kh, lo:noi(v.lo, K.lo), ma:noi(K.ma, v.ma), bs:bs(v), w, ng:"ca" }];
}

/* ---------- Cộng theo ngày ---------- */
const ve = l => l.r.length ? l.r : l.m || [];
/* Ngày sắp đến: theo lịch hẹn xe, hẹn xe đã qua mà chưa về thì theo ngày dự kiến */
const hen = (l, today) => l.h && l.h >= today ? l.h : l.e && l.e >= today && l.h ? l.e : l.h || l.e;
function xep(lots, today){
  const D = new Map(), qua = [], chua = [], add = (d, x) => { D.has(d) ? D.get(d).push(x) : D.set(d, [x]); };
  for (const l of lots){ const r = ve(l);
    if (r.length){ const n = r.some(x => x.k == null) ? null : r.reduce((s, x) => s + x.k, 0); for (const x of r) add(x.d, { l, k:x.k ?? (r.length === 1 ? l.k : null), v:l.v == null ? null : r.length === 1 ? l.v : n ? r3(l.v * x.k / Math.max(n, l.k || 0)) : r3(l.v / r.length), ve:true }); continue; }
    if (l.bo) continue; const d = hen(l, today); if (!d) chua.push(l); else if (d < today) qua.push(l); else add(d, { l, k:l.k, v:l.v, ve:false }); }
  const days = new Map(); for (const [d, ls] of D) days.set(d, tong(ls)); return { days, qua:qua.sort((a, b) => hen(a, today) < hen(b, today) ? -1 : 1), chua };
}
function tong(ls){
  const X = new Map(); ls.forEach((x, i) => { const k = x.l.x || "?" + i; X.has(k) ? X.get(k).ls.push(x) : X.set(k, { ten:x.l.x, ls:[x] }); });
  const xe = [...X.values()].map(x => ({ ...x, k:sum(x.ls, "k"), v:r3(sum(x.ls, "v")), t:x.ls.map(y => !y.ve && y.l.t).filter(Boolean).sort()[0] || null, thieu:x.ls.filter(y => y.v == null).length })).map(x => ({ ...x, viec: x.v > THUE ? "thue" : x.thieu ? "?" : "tu" })).sort((a, b) => !a.ten - !b.ten || b.v - a.v);
  const v = r3(sum(ls, "v")); return { ls, xe, lo:ls.length, k:sum(ls, "k"), v, thieuV:ls.filter(x => x.v == null).length, thieuK:ls.filter(x => x.k == null).length, thue:xe.filter(x => x.viec === "thue").length, tu:xe.filter(x => x.viec === "tu").length, chua:ls.filter(x => !x.ve).length, nhieu:v > NHIEU };
}
const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0), doi = d => d.slice(5, 7) === d.slice(8), cn = d => new Date(ms(d)).getUTCDay() === 0;
/* Vì sao ngày này né kiểm tồn kho */
const ne = (d, T) => doi(d) ? "sale đơn đôi" : doi(cong(d, -1)) ? "sau sale" : T && T.nhieu ? "nhiều hàng" : cn(d) ? "Chủ nhật" : null;

globalThis.HD = { tach, doc, gop, ghep, tin, phieu, quen, moi, khoa, cungMa, khop, so2, gop2, phia, xep, ne, hen, ve, cong, lech, flat, r3, NHIEU, THUE };
})();
