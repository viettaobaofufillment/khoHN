import { describe, expect, it } from "vitest";
import { getPolicies } from "@/lib/data";
import { EMPTY_QUERY, dayOf, filterPolicies } from "@/lib/search";

const all = getPolicies({ includeInactive: true });

describe("Tra cứu", () => {
  it("không lọc gì thì trả về tất cả bài đã duyệt", () => {
    expect(filterPolicies(all, EMPTY_QUERY)).toHaveLength(all.length);
  });

  it("lọc theo nền tảng và trạng thái", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, platform: "tiktok", status: "expired" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => p.platform === "tiktok" && p.status === "expired")).toBe(true);
  });

  it("lọc theo ngày hiệu lực bỏ qua bài có ngày 'Chưa xác minh'", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, dateKind: "effective_from", from: "2000-01-01" });
    expect(r.every((p) => p.effective_from !== null)).toBe(true);
    expect(r.length).toBe(all.filter((p) => p.effective_from !== null).length);
  });

  it("lọc theo ngày phát hiện dùng giờ Việt Nam", () => {
    expect(dayOf("2026-12-18T20:30:00Z")).toBe("2026-12-19");
    const r = filterPolicies(all, { ...EMPTY_QUERY, dateKind: "discovered_at", from: "2026-12-17", to: "2026-12-18" });
    expect(r.map((p) => p.id).sort()).toEqual(["pol-s3", "pol-t1"]);
  });

  it("từ khóa không dấu", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, keyword: "ban giao" });
    expect(r.map((p) => p.id)).toContain("pol-t1");
  });
});
