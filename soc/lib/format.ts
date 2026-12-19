// Định dạng ngày giờ theo giờ Việt Nam và hàm tìm kiếm tiếng Việt.

export const TIME_ZONE = "Asia/Ho_Chi_Minh";
export const UNVERIFIED = "Chưa xác minh";

const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const monthFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TIME_ZONE,
  month: "long",
  year: "numeric",
});

function parse(value: string): Date | null {
  // Ngày thuần (YYYY-MM-DD) được hiểu là ngày theo giờ Việt Nam.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00+07:00`)
    : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "19/12/2026". Giá trị trống → "Chưa xác minh" (không bao giờ tự suy đoán). */
export function formatDate(value: string | null | undefined, empty = UNVERIFIED): string {
  if (!value) return empty;
  const d = parse(value);
  return d ? dateFmt.format(d) : empty;
}

/** "08:05 19/12/2026" */
export function formatDateTime(value: string | null | undefined, empty = UNVERIFIED): string {
  if (!value) return empty;
  const d = parse(value);
  if (!d) return empty;
  const parts = Object.fromEntries(dateTimeFmt.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.hour}:${parts.minute} ${parts.day}/${parts.month}/${parts.year}`;
}

/** "tháng 1 năm 2027" → viết hoa chữ đầu: "Tháng 1 năm 2027" */
export function formatMonth(value: string): string {
  const d = parse(value);
  if (!d) return value;
  const s = monthFmt.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Khoảng ngày: "06/02/2027 – 10/02/2027" hoặc một ngày. */
export function formatDateRange(start: string, end: string | null): string {
  if (!end || end === start) return formatDate(start);
  return `${formatDate(start)} – ${formatDate(end)}`;
}

/** Khóa "YYYY-MM" theo giờ Việt Nam, dùng để nhóm theo tháng. */
export function monthKey(value: string): string {
  const d = parse(value);
  if (!d) return "unknown";
  const parts = Object.fromEntries(dateFmt.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}`;
}

/** Bỏ dấu tiếng Việt và viết thường để tìm "giao hang" vẫn ra "Giao hàng". */
export function normalizeVi(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim();
}

/** Tất cả từ khóa (cách nhau bởi khoảng trắng) đều phải xuất hiện. */
export function matchesKeyword(haystack: string, keyword: string): boolean {
  const terms = normalizeVi(keyword).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const target = normalizeVi(haystack);
  return terms.every((t) => target.includes(t));
}
