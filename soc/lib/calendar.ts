// Tính ngày cho lịch tháng. Ngày là chuỗi YYYY-MM-DD (ngày theo giờ Việt Nam), tính bằng UTC để không lệch múi giờ.
import type { HolidayEvent } from "./types";

const WEEKDAY = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/** "Thứ 6", "Chủ nhật" */
export function weekday(day: string): string {
  return WEEKDAY[utc(day).getUTCDay()];
}

/** Dời tháng: ("2026-12", 1) → "2027-01" */
export function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Các ô của lịch tháng, tuần bắt đầu từ Thứ 2; ô ngoài tháng là null. */
export function monthCells(ym: string): (string | null)[] {
  const [y, m] = ym.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= count; d++) cells.push(`${ym}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** Sự kiện diễn ra trong ngày, tính cả sự kiện kéo dài nhiều ngày. */
export function eventsOn<T extends Pick<HolidayEvent, "start_date" | "end_date">>(events: T[], day: string): T[] {
  return events.filter((e) => e.start_date <= day && day <= (e.end_date ?? e.start_date));
}

/** Cộng (hoặc trừ) số ngày. */
export function addDays(day: string, n: number): string {
  return new Date(utc(day).getTime() + n * 86_400_000).toISOString().slice(0, 10);
}

/** Số ngày từ a đến b. */
export function daysBetween(a: string, b: string): number {
  return Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);
}

/** Các ô của lịch n ngày tính từ `from`, thêm ngày hai đầu cho đủ tuần (Thứ 2 → Chủ nhật). */
export function rangeCells(from: string, n: number): string[] {
  const start = addDays(from, -((utc(from).getUTCDay() + 6) % 7));
  const weeks = Math.ceil((daysBetween(start, from) + n) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

/** Nhãn của sự kiện trong ô ngày; null nếu ngày đó không có gì cần ghi. */
export function labelOn(e: Pick<HolidayEvent, "short_title" | "day_labels">, day: string): string | null {
  return e.day_labels ? (e.day_labels[day] ?? null) : e.short_title;
}
