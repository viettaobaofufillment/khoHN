// Quy tắc cho dữ liệu thật: có nguồn, có người duyệt, không đoán ngày.
import { describe, expect, it } from "vitest";
import { getPolicies } from "@/lib/data";
import { isOfficialUrl } from "@/lib/source-url";
import { CHANGES, HOLIDAYS, POLICIES, SOURCES } from "@/lib/live-data";

// Trang đăng lại thông báo của sàn mà người dùng đã duyệt làm nguồn (28/12/2026). Bài lấy từ đây phải ghi rõ chưa có link bài gốc.
const reposted = (u: string) => u.startsWith("https://www.bigseller.com/blog/");
const realUrl = (u: string) => isOfficialUrl(u) || reposted(u);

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

  it("bài lấy từ trang đăng lại phải ghi rõ chưa có link bài gốc", () => {
    for (const p of POLICIES.filter((x) => reposted(x.source_url)))
      expect(p.uncertainty_notes.join(" "), p.id).toContain("Chưa có link bài gốc");
    expect(isOfficialUrl("https://seller-vn.tiktok.com.example.com/")).toBe(false);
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
});
