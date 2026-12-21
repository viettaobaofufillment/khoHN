// Các quy tắc an toàn cho dữ liệu minh họa: không để người dùng nhầm là thông báo thật.
import { describe, expect, it } from "vitest";
import { getDashboardStats, getPolicies, getReviewQueue, IS_DEMO_DATA } from "@/lib/data";
import { MOCK_CHANGES, MOCK_HOLIDAYS, MOCK_POLICIES, MOCK_REVIEW_QUEUE } from "@/lib/mock-data";

const isDemoTitle = (t: string) => t.startsWith("[Minh họa]") || t.startsWith("[Demo]");

describe("Dữ liệu minh họa được gắn nhãn rõ ràng", () => {
  it("website đang ở chế độ dữ liệu minh họa", () => {
    expect(IS_DEMO_DATA).toBe(true);
  });

  it("mọi tiêu đề đều có nhãn [Minh họa]", () => {
    for (const p of MOCK_POLICIES) expect(isDemoTitle(p.title), p.id).toBe(true);
    for (const q of MOCK_REVIEW_QUEUE) {
      expect(isDemoTitle(q.title_vi), q.id).toBe(true);
      expect(isDemoTitle(q.title_original), q.id).toBe(true);
    }
    for (const h of MOCK_HOLIDAYS) expect(isDemoTitle(h.title), h.id).toBe(true);
    for (const c of MOCK_CHANGES) expect(isDemoTitle(c.title), c.id).toBe(true);
  });

  it("mọi đường dẫn bài viết đều trỏ tới example.com, không giả mạo URL thật", () => {
    const urls = [
      ...MOCK_POLICIES.map((p) => p.source_url),
      ...MOCK_REVIEW_QUEUE.map((q) => q.source_url),
      ...MOCK_HOLIDAYS.map((h) => h.source_url),
      ...MOCK_CHANGES.map((c) => c.source_url),
    ];
    for (const u of urls) expect(u.startsWith("https://example.com/")).toBe(true);
  });
});

describe("Quy tắc nghiệp vụ trong dữ liệu mẫu", () => {
  it("hàng chờ duyệt không chứa bài đã duyệt (AI không tự xuất bản)", () => {
    expect(MOCK_REVIEW_QUEUE.some((q) => q.review_status === "approved")).toBe(false);
  });

  it("mọi bài công khai đều có người phê duyệt và URL nguồn", () => {
    for (const p of MOCK_POLICIES) {
      expect(p.approved_by, p.id).toBeTruthy();
      expect(p.approved_at, p.id).toBeTruthy();
      expect(p.source_url, p.id).toBeTruthy();
      expect(p.fetched_at, p.id).toBeTruthy();
    }
  });

  it("có ví dụ ngày đăng khác ngày phát hiện, và ví dụ thiếu ngày đăng / ngày hiệu lực", () => {
    expect(MOCK_POLICIES.some((p) => p.published_at && !p.discovered_at.startsWith(p.published_at))).toBe(true);
    expect(MOCK_POLICIES.some((p) => p.published_at === null)).toBe(true);
    expect(MOCK_POLICIES.some((p) => p.effective_from === null)).toBe(true);
  });

  it("trang công khai mặc định chỉ hiện bài đang hiệu lực", () => {
    expect(getPolicies().every((p) => p.status === "published")).toBe(true);
  });

  it("số phiếu chờ duyệt trên dashboard khớp hàng chờ", () => {
    const open = getReviewQueue().filter((q) => ["pending_review", "needs_verification"].includes(q.review_status));
    expect(getDashboardStats().pendingReview).toBe(open.length);
  });

  it("lịch nghỉ luôn ghi phạm vi áp dụng; lịch chưa rõ phạm vi phải có điểm chưa xác minh", () => {
    for (const h of MOCK_HOLIDAYS) {
      expect(h.affected_party.trim().length, h.id).toBeGreaterThan(0);
      if (h.verification_status !== "verified") expect(h.uncertainty_notes.length, h.id).toBeGreaterThan(0);
    }
  });
});
