// Chia lịch kiểm kho: phần tính toán thuần, không đụng tới cơ sở dữ liệu. Ngày viết dạng "2026-12-28".
export const cong = (day, n) => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);   // giờ Việt Nam
const doi = day => day.slice(5, 7) === day.slice(8, 10);   // sale đơn đôi: 01/01, 02/02, … 12/12

/* Vì sao ngày này không kiểm: "cont" | "le" (quản lý đánh dấu) | "doi" | "sau" (hôm sau sale) | "cn"; null = kiểm được.
   marks: {ngày: "cont" | "le" | "mo"}; "mo" là quản lý mở lại ngày web tự né. */
export function ne(day, marks) {
  const m = marks[day]; if (m === "mo") return null; if (m) return m;
  if (doi(day)) return "doi"; if (doi(cong(day, -1))) return "sau";
  return new Date(day + "T00:00:00Z").getUTCDay() === 0 ? "cn" : null;
}
/* Ngày kiểm được đầu tiên kể từ day */
export function ke(day, marks) { let i = 0; while (ne(day, marks) && i++ < 400) day = cong(day, 1); return day; }
export function chonNgay(from, n, marks) { const out = []; let d = from; while (out.length < n) { d = ke(d, marks); out.push(d); d = cong(d, 1); } return out; }

const cmp = new Intl.Collator("en", { numeric: true }).compare;
export const xep = (a, b) => cmp(a.loc, b.loc) || cmp(a.sku, b.sku);
const o = loc => loc.split(",")[0].trim().split("-").slice(0, 2).join("-");   // ô kệ: 200-01-03 → 200-01
/* Chia danh sách đã xếp theo kệ thành n phần gần bằng nhau, không cắt đôi một ô kệ */
export function chia(list, n) {
  const g = []; for (const x of list) { const b = o(x.loc), l = g[g.length - 1]; if (l && l.b === b) l.r.push(x); else g.push({ b, r: [x] }); }
  const out = Array.from({ length: n }, () => []); let k = 0, seen = 0;
  g.forEach((x, i) => { const goal = list.length * (k + 1) / n; if (k < n - 1 && out[k].length && (seen + x.r.length / 2 > goal || g.length - i <= n - 1 - k)) k++; out[k].push(...x.r); seen += x.r.length; });
  return out;
}
/* Chọn per người ít lượt nhất trong số người đi làm. count: Map id → số lượt, được cộng thêm luôn */
export function chonNguoi(on, per, count, skip = new Set()) {
  if (!on) return [];
  const l = [...on].filter(u => !skip.has(u)).sort((a, b) => (count.get(a) || 0) - (count.get(b) || 0) || (a < b ? -1 : 1)).slice(0, per);
  for (const u of l) count.set(u, (count.get(u) || 0) + 1);
  return l;
}
/* Dời lịch: nhóm việc của từng ngày (chỉ dòng chưa đếm) giữ đúng thứ tự, mỗi nhóm lấy ngày kiểm được kế tiếp.
   groups: các ngày đang có việc từ hôm nay trở đi. busy: hôm nay đang kiểm dở hoặc đã kiểm xong, không dồn việc ngày sau vào. → Map ngày cũ → ngày mới */
export function doi_lich(groups, start, today, marks, busy) {
  const out = new Map(); let next = start > today ? start : today;
  for (const g of [...groups].sort()) { if (busy && g > today && next <= today) next = cong(today, 1); const d = ke(next, marks); out.set(g, d); next = cong(d, 1); }
  return out;
}
