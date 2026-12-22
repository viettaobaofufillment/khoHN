import { describe, expect, it } from "vitest";
import { EMPTY_QUERY, dayOf, filterPolicies } from "@/lib/search";
import type { PublishedPolicy } from "@/lib/types";

// Bộ dữ liệu cố định chỉ dùng cho kiểm thử logic lọc (không hiển thị trên web).
const base: PublishedPolicy = {
  id: "",
  discovered_update_id: "x",
  platform: "shopee",
  title: "",
  summary: "",
  content: "",
  operational_impact: "",
  category: "general",
  impact_level: "info",
  uncertainty_notes: [],
  published_at: null,
  discovered_at: "2026-12-01T08:00:00+07:00",
  effective_from: null,
  effective_until: null,
  source_url: "https://banhang.shopee.vn/edu/",
  fetched_at: "2026-12-01T08:00:00+07:00",
  status: "published",
  approved_by: "test",
  approved_at: "2026-12-01T09:00:00+07:00",
};
const all: PublishedPolicy[] = [
  { ...base, id: "a", title: "Hạn bàn giao đơn dịp lễ", effective_from: "2027-01-01", discovered_at: "2026-12-18T20:30:00Z" },
  { ...base, id: "b", platform: "tiktok", status: "expired", title: "Phí cố định", discovered_at: "2026-12-17T10:00:00+07:00" },
  { ...base, id: "c", platform: "tiktok", title: "Tính năng mới" },
];

describe("Tra cứu", () => {
  it("không lọc gì thì trả về tất cả bài", () => {
    expect(filterPolicies(all, EMPTY_QUERY)).toHaveLength(all.length);
  });

  it("lọc theo nền tảng và trạng thái", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, platform: "tiktok", status: "ended" });
    expect(r.map((p) => p.id)).toEqual(["b"]);
  });

  it("trạng thái hiệu lực tính theo ngày xem", () => {
    const ids = (status: "upcoming" | "active" | "unverified", t: string) =>
      filterPolicies(all, { ...EMPTY_QUERY, status }, t).map((p) => p.id);
    expect(ids("upcoming", "2026-12-31")).toEqual(["a"]);
    expect(ids("active", "2026-12-31")).toEqual([]);
    expect(ids("active", "2027-01-01")).toEqual(["a"]);
    expect(ids("unverified", "2027-01-01")).toEqual(["c"]);
  });

  it("lọc theo ngày hiệu lực bỏ qua bài có ngày 'Chưa xác minh'", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, dateKind: "effective_from", from: "2000-01-01" });
    expect(r.map((p) => p.id)).toEqual(["a"]);
  });

  it("lọc theo ngày phát hiện dùng giờ Việt Nam", () => {
    expect(dayOf("2026-12-18T20:30:00Z")).toBe("2026-12-19");
    const r = filterPolicies(all, { ...EMPTY_QUERY, dateKind: "discovered_at", from: "2026-12-17", to: "2026-12-19" });
    expect(r.map((p) => p.id).sort()).toEqual(["a", "b"]);
  });

  it("từ khóa không dấu", () => {
    const r = filterPolicies(all, { ...EMPTY_QUERY, keyword: "ban giao" });
    expect(r.map((p) => p.id)).toEqual(["a"]);
  });
});
