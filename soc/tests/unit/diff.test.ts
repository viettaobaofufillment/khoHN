import { describe, expect, it } from "vitest";
import { diffWords } from "@/lib/diff";

const rebuild = (parts: ReturnType<typeof diffWords>, side: "old" | "new") =>
  parts.filter((p) => (side === "old" ? !p.added : !p.removed)).map((p) => p.value).join("");

describe("So sánh phiên bản", () => {
  const oldText = "Bàn giao trong vòng 36 giờ.\n\nÁp dụng toàn quốc.";
  const newText = "Bàn giao trong vòng 24 giờ.\n\nÁp dụng toàn quốc.\n\nĐơn quá hạn bị tính trễ.";

  it("ghép lại đúng nguyên văn hai phiên bản", () => {
    const parts = diffWords(oldText, newText);
    expect(rebuild(parts, "old")).toBe(oldText);
    expect(rebuild(parts, "new")).toBe(newText);
  });

  it("chỉ ra đúng phần bị xóa và phần thêm mới", () => {
    const parts = diffWords(oldText, newText);
    expect(parts.filter((p) => p.removed).map((p) => p.value.trim())).toContain("36");
    expect(parts.filter((p) => p.added).map((p) => p.value).join("")).toContain("24");
    expect(parts.filter((p) => p.added).map((p) => p.value).join("")).toContain("Đơn quá hạn bị tính trễ.");
  });

  it("hai văn bản giống nhau thì không có thay đổi", () => {
    expect(diffWords("abc def", "abc def").every((p) => !p.added && !p.removed)).toBe(true);
  });
});
