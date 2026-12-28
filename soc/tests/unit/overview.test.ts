import { describe, expect, it } from "vitest";
import { addDays, labelOn, rangeCells } from "@/lib/calendar";
import { CARRIER_SCHEDULES, DEADLINE_TABLES, HOLIDAYS } from "@/lib/live-data";
import { countdownEvents, countdownText, newPolicyCount, upcomingEvents } from "@/lib/overview";

const event = (id: string) => HOLIDAYS.find((h) => h.id === id)!;
const cards = (day: string) => countdownEvents(HOLIDAYS, day).map((e) => `${e.id.replace("tet27-", "")}: ${countdownText(e, day)}`);

describe("Tổng quan", () => {
  it("lịch 14 ngày đủ tuần, bắt đầu Thứ 2", () => {
    const c = rangeCells("2026-12-22", 14); // Thứ 3
    expect([c[0], c.at(-1), c.length]).toEqual(["2026-12-21", "2027-01-10", 21]);
    expect(rangeCells("2026-12-28", 14)).toHaveLength(14); // Thứ 2: vừa khít 2 tuần
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("đếm ngược theo từng ngày xem", () => {
    expect(cards("2026-12-22")).toEqual([
      "spx-nghi: còn 10 ngày",
      "han-ban-giao: còn 6 ngày",
      "tt27-han-gui-don: còn 9 ngày",
      "trong-ngay: còn 9 ngày",
    ]);
    expect(cards("2027-01-01")).toEqual([
      "spx-nghi: hôm nay",
      "khieu-nai-hoan: còn 1 ngày", // hạn sắp tới phải đứng trước việc đang diễn ra
      "han-ban-giao: đang diễn ra",
      "tt27-han-gui-don: đang diễn ra",
    ]);
    expect(cards("2027-01-03")).toEqual(["han-ban-giao: đang diễn ra", "tt27-han-gui-don: đang diễn ra"]);
    expect(cards("2027-01-09")).toEqual([]);
    expect(upcomingEvents(HOLIDAYS, "2026-12-22")).toHaveLength(HOLIDAYS.length);
  });

  it("bài mới chỉ tính trong 7 ngày", () => {
    const p = [{ discovered_at: "2026-12-21T00:30:00+07:00" }]; // giờ quốc tế vẫn là ngày 20
    expect(["2026-12-20", "2026-12-21", "2026-12-28", "2026-12-29"].map((d) => newPolicyCount(p, d))).toEqual([0, 1, 1, 0]);
  });

  it("nhãn hạn bàn giao trong ô lịch khớp bảng hạn của bản tin", () => {
    const CHANNEL: Record<string, string> = {
      "tet27-han-nhanh": "Nhanh",
      "tet27-han-cong-kenh": "cồng kềnh",
      "tet27-han-tu-van-chuyen": "tự VC",
    };
    const tables = DEADLINE_TABLES.filter((t) => CHANNEL[t.id]);
    const on = (day: string, col: number) =>
      tables.filter((t) => t.rows.some((r) => r.deadlines[col] === day)).map((t) => CHANNEL[t.id]);
    const e = event("tet27-han-ban-giao");
    for (let d = e.start_date; d <= e.end_date!; d = addDays(d, 1)) {
      const late = on(d, 0); // hạn không trễ
      const cancel = on(d, 2).filter((c) => !late.includes(c)); // hạn không bị hủy, kênh chưa nêu ở trên
      const list = (c: string[]) => (c.length === 3 ? "cả 3 kênh" : c.join(", "));
      const want = [late.length && `Hạn bàn giao: ${list(late)}`, cancel.length && `Hạn cuối tránh hủy: ${list(cancel)}`];
      const expected = want.filter(Boolean).join(". ") || (d === e.start_date ? "Bắt đầu hạn bàn giao Tết" : null);
      expect(labelOn(e, d)?.replace("Bàn giao dồn", "Hạn bàn giao") ?? null, d).toBe(expected);
    }
  });

  it("TikTok Shop: ngày có nhãn trong lịch là đúng các ngày có hạn trong bảng", () => {
    const e = event("tt27-han-gui-don");
    const days = DEADLINE_TABLES.find((t) => t.id === "tt27-han-gui-don")!.rows.map((r) => r.deadlines[0]);
    expect(Object.keys(e.day_labels!).sort()).toEqual([...new Set(days)].sort());
    expect([e.start_date, e.end_date]).toEqual([days[0], days.at(-1)]);
  });

  it("nhãn bưu cục nghỉ khớp bảng bưu cục", () => {
    const s = CARRIER_SCHEDULES.find((x) => x.kind === "post_office")!;
    const off = s.dates.map((_, i) => s.rows.filter((r) => r.cells[i] === "off").map((r) => r.carrier));
    expect(off.map((x) => x.length)).toEqual([5, 1, 1]);
    expect([off[1], off[2]]).toEqual([["Be Delivery"], ["Be Delivery"]]);
  });

  it("nhãn theo ngày phải nằm trong khoảng của sự kiện", () => {
    for (const h of HOLIDAYS)
      for (const d of Object.keys(h.day_labels ?? {}))
        expect(d >= h.start_date && d <= (h.end_date ?? h.start_date), `${h.id} ${d}`).toBe(true);
  });
});
