// Số liệu trang Tổng quan, tính theo ngày xem (web là trang tĩnh nên tính trên trình duyệt).
import { daysBetween } from "./calendar";
import { todayVN } from "./effect";
import type { HolidayEvent, PublishedPolicy } from "./types";

const lastDay = (e: HolidayEvent) => e.end_date ?? e.start_date;

/** Sự kiện chưa kết thúc. */
export function upcomingEvents(events: HolidayEvent[], today: string): HolidayEvent[] {
  return events.filter((e) => lastDay(e) >= today);
}

/** Số bài phát hiện trong 7 ngày qua. */
export function newPolicyCount(policies: Pick<PublishedPolicy, "discovered_at">[], today: string): number {
  return policies.filter((p) => {
    const ago = daysBetween(todayVN(new Date(p.discovered_at)), today);
    return ago >= 0 && ago <= 7;
  }).length;
}

/** "còn 10 ngày", "hôm nay", "đang diễn ra" */
export function countdownText(e: HolidayEvent, today: string): string {
  const left = daysBetween(today, e.start_date);
  if (left > 0) return `còn ${left} ngày`;
  return left === 0 ? "hôm nay" : "đang diễn ra";
}

/** Thẻ đếm ngược: ngày nghỉ gần nhất đứng đầu, rồi việc sắp tới theo ngày, việc đang diễn ra xếp cuối. Sự kiện đã qua tự biến mất. */
export function countdownEvents(events: HolidayEvent[], today: string, limit = 4): HolidayEvent[] {
  const rows = upcomingEvents(events, today)
    .filter((e) => e.countdown)
    .sort(
      (a, b) =>
        Number(a.start_date < today) - Number(b.start_date < today) || a.start_date.localeCompare(b.start_date),
    );
  const off = rows.find((e) => e.event_type === "day_off");
  return (off ? [off, ...rows.filter((e) => e !== off)] : rows).slice(0, limit);
}
