import { describe, expect, it } from "vitest";
import { formatDate, formatDateRange, formatDateTime, matchesKeyword, normalizeVi, UNVERIFIED } from "@/lib/format";

describe("Định dạng ngày (giờ Việt Nam)", () => {
  it("ngày trống hiển thị 'Chưa xác minh', không tự suy đoán", () => {
    expect(formatDate(null)).toBe(UNVERIFIED);
    expect(formatDate(undefined)).toBe(UNVERIFIED);
    expect(formatDate("")).toBe(UNVERIFIED);
    expect(formatDate("không-phải-ngày")).toBe(UNVERIFIED);
    expect(formatDateTime(null)).toBe(UNVERIFIED);
  });

  it("định dạng dd/mm/yyyy", () => {
    expect(formatDate("2027-01-05")).toBe("05/01/2027");
  });

  it("thời điểm UTC được đổi sang giờ Việt Nam", () => {
    // 20:30 UTC ngày 18/12 = 03:30 ngày 19/12 tại Việt Nam
    expect(formatDateTime("2026-12-18T20:30:00Z")).toBe("03:30 19/12/2026");
    expect(formatDateTime("2026-12-19T08:00:40+07:00")).toBe("08:00 19/12/2026");
  });

  it("khoảng ngày", () => {
    expect(formatDateRange("2027-02-05", "2027-02-10")).toBe("05/02/2027 – 10/02/2027");
    expect(formatDateRange("2027-02-03", null)).toBe("03/02/2027");
  });
});

describe("Tìm kiếm tiếng Việt", () => {
  it("bỏ dấu và chữ đ", () => {
    expect(normalizeVi("Đơn Giao Hàng")).toBe("don giao hang");
  });
  it("gõ không dấu vẫn tìm được", () => {
    expect(matchesKeyword("Hạn bàn giao đơn", "ban giao")).toBe(true);
    expect(matchesKeyword("Hạn bàn giao đơn", "BÀN GIAO")).toBe(true);
    expect(matchesKeyword("Hạn bàn giao đơn", "kích thước")).toBe(false);
    expect(matchesKeyword("bất kỳ", "")).toBe(true);
  });
});
