import { describe, expect, it } from "vitest";
import { eventsOn, monthCells, shiftMonth, weekday } from "@/lib/calendar";
import { CARRIER_SCHEDULES, HOLIDAYS } from "@/lib/live-data";

describe("Lịch tháng", () => {
  it("thứ trong tuần khớp bản tin (01/01/2027 là Thứ 6, 03/01 là Chủ nhật)", () => {
    expect(["2027-01-01", "2027-01-02", "2027-01-03"].map(weekday)).toEqual(["Thứ 6", "Thứ 7", "Chủ nhật"]);
  });

  it("ô lịch bắt đầu từ Thứ 2, đủ tuần", () => {
    const dec = monthCells("2026-12"); // 01/12/2026 là Thứ 3
    expect(dec.indexOf("2026-12-01")).toBe(1);
    expect(dec).toHaveLength(35);
    expect(dec.filter(Boolean)).toHaveLength(31);
    expect(monthCells("2027-02")).toHaveLength(28); // 01/02/2027 là Thứ 2, 28 ngày
  });

  it("chuyển tháng qua năm", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("sự kiện nhiều ngày hiện ở mọi ngày trong khoảng", () => {
    const ids = (d: string) => eventsOn(HOLIDAYS, d).map((e) => e.id);
    expect(ids("2026-12-27")).toEqual([]);
    expect(ids("2027-01-01").sort()).toEqual(
      ["tet27-buu-cuc", "tet27-giao-nhanh", "tet27-han-ban-giao", "tet27-spx-nghi", "tet27-trong-ngay", "tt27-han-gui-don"].sort(),
    );
    expect(ids("2027-01-08")).toEqual(["tet27-han-ban-giao"]);
    expect(ids("2027-01-09")).toEqual([]);
  });

  it("ghi chú của ô phải nằm trong các ngày của bảng", () => {
    for (const s of CARRIER_SCHEDULES)
      for (const r of s.rows) for (const d of Object.keys(r.cell_notes ?? {})) expect(s.dates).toContain(d);
  });
});
