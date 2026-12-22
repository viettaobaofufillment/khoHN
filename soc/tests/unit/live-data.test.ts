// Quy tắc cho dữ liệu thật: có nguồn, có người duyệt, không đoán ngày.
import { describe, expect, it } from "vitest";
import { getDashboardStats, getPolicies, getUpcomingHolidays } from "@/lib/data";
import { CHANGES, HOLIDAYS, POLICIES, SOURCES } from "@/lib/live-data";

const realUrl = (u: string) => /^https:\/\/(banhang\.shopee\.vn|seller-vn\.tiktok\.com)\//.test(u);

describe("Dữ liệu thật", () => {
  it("không còn dữ liệu minh họa", () => {
    const titles = [...POLICIES.map((p) => p.title), ...HOLIDAYS.map((h) => h.title), ...CHANGES.map((c) => c.title)];
    for (const t of titles) expect(t).not.toMatch(/Minh họa|Demo/i);
    const urls = [...POLICIES, ...HOLIDAYS, ...CHANGES].map((x) => x.source_url);
    for (const u of urls) expect(realUrl(u), u).toBe(true);
  });

  it("mọi bài công khai có người duyệt, thời điểm duyệt, link nguồn và thời điểm đọc nguồn", () => {
    for (const p of POLICIES) {
      expect(p.approved_by, p.id).toBeTruthy();
      expect(p.approved_at, p.id).toBeTruthy();
      expect(p.fetched_at, p.id).toBeTruthy();
      expect(p.approved_at >= p.fetched_at, p.id).toBe(true);
    }
  });

  it("mã bài không trùng", () => {
    for (const list of [POLICIES, HOLIDAYS, SOURCES]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("ngày hợp lệ: kết thúc không trước bắt đầu", () => {
    for (const h of HOLIDAYS) if (h.end_date) expect(h.end_date >= h.start_date, h.id).toBe(true);
    for (const p of POLICIES)
      if (p.effective_from && p.effective_until) expect(p.effective_until >= p.effective_from, p.id).toBe(true);
  });

  it("lịch nghỉ luôn ghi phạm vi áp dụng; lịch chưa xác minh phải có ghi chú", () => {
    for (const h of HOLIDAYS) {
      expect(h.affected_party.trim().length, h.id).toBeGreaterThan(0);
      if (h.verification_status !== "verified") expect(h.uncertainty_notes.length, h.id).toBeGreaterThan(0);
    }
  });

  it("không công khai link nguồn cấp Google Alerts", () => {
    expect(JSON.stringify(SOURCES)).not.toContain("google.com/alerts/feeds");
  });

  it("trang công khai mặc định không hiện bài đã bị thay thế hoặc gỡ", () => {
    expect(getPolicies().every((p) => p.status === "published")).toBe(true);
  });

  it("lịch sắp tới và thống kê tính theo ngày tham chiếu", () => {
    expect(getUpcomingHolidays(10, "2026-12-21").length).toBe(HOLIDAYS.length);
    expect(getUpcomingHolidays(10, "2027-02-01").length).toBe(0);
    expect(getDashboardStats("2026-12-21").upcomingHolidays).toBe(HOLIDAYS.length);
  });
});
