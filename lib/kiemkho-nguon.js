// NGUỒN DỮ LIỆU của phần kiểm kho. Khi gộp vào web chính chỉ cần viết lại file này (và phần đăng nhập whoami trong lib/dongthung.js),
// còn chia lịch, đếm, kiểm lại, danh sách lệch ở lib/kiemkho.js giữ nguyên.
//   nhanVien(env)          → [{id, name}] người có thể xếp đi kiểm
//   diLam(env, days)       → Map ngày → Set id người đi làm hôm đó, hoặc null khi chưa có lịch làm
//   chuaCo(env, day)       → tên người có lịch làm mà chưa xếp đi kiểm được
//   tonHeThong(env, dong)  → số tồn của một dòng {loc, sku, sys} đúng lúc đếm.
//                            Hiện tồn lấy từ file Excel quản lý đưa lên (đã nằm ở sys); web chính thì hỏi thẳng hệ thống ở đây.
const ten = s => String(s || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

export async function nhanVien(env) {
  return (await env.DB.prepare("SELECT id, name FROM pack_user WHERE active = 1 AND role = 'nv' ORDER BY name").all()).results;
}

const thuHai = day => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
export async function diLam(env, days) {
  const weeks = [...new Set(days.map(thuHai))], byName = new Map((await nhanVien(env)).map(u => [ten(u.name), u.id])), out = new Map();
  // người của khu Nhập xuất trước; người Tầng 1, Tầng 2 chỉ tính khi quản lý đã thêm vào danh sách nhân viên
  const docs = weeks.length ? (await env.DB.prepare("SELECT site, id, data FROM docs WHERE col = 'lichtuan' AND id IN (SELECT 'w' || REPLACE(value, '-', '') FROM json_each(?))").bind(JSON.stringify(weeks)).all()).results : [];
  const staff = new Map(weeks.map(w => [w, []]));
  for (const d of docs) { const x = JSON.parse(d.data), w = staff.get(d.id.slice(1, 5) + "-" + d.id.slice(5, 7) + "-" + d.id.slice(7, 9)); if (w && Array.isArray(x.staff)) w.push(...x.staff); }
  for (const day of days) {
    const l = staff.get(thuHai(day)); if (!l.length) { out.set(day, null); continue; }
    const on = new Set(), off = new Set();
    for (const p of l) { const id = byName.get(ten(p && p.name)); if (id) (p.offs && p.offs[day] === "full" ? off : on).add(id); }
    for (const id of off) on.delete(id);
    out.set(day, on);
  }
  return out;
}

/* Tên có trong lịch làm khu Nhập xuất tuần này nhưng chưa có trong danh sách nhân viên, nên chưa xếp đi kiểm được */
export async function chuaCo(env, day) {
  const d = await env.DB.prepare("SELECT data FROM docs WHERE site = 'nx' AND col = 'lichtuan' AND id = ?").bind("w" + thuHai(day).replace(/-/g, "")).first(), have = new Set((await nhanVien(env)).map(u => ten(u.name)));
  return d ? (JSON.parse(d.data).staff || []).map(p => p && p.name).filter(n => n && !have.has(ten(n))) : [];
}

export async function tonHeThong(env, dong) { return dong.sys; }
