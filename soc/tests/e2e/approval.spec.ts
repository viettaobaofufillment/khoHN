import { expect, test } from "@playwright/test";
import { at } from "./at";

test.beforeEach(async ({ page }) => {
  await page.goto(at("/phe-duyet"));
});

test("từ chối bắt buộc nhập lý do", async ({ page }) => {
  const detail = page.locator("#ticket-detail");
  await detail.getByRole("button", { name: "Từ chối" }).click();
  const confirm = detail.getByRole("button", { name: "Xác nhận từ chối" });
  await expect(confirm).toBeDisabled();
  await detail.getByRole("textbox").fill("   ");
  await expect(confirm).toBeDisabled();
  await detail.getByRole("textbox").fill("Không thuộc phạm vi theo dõi");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByRole("status")).toContainText("Đã từ chối (minh họa)");
  await expect(detail.getByText("Lý do từ chối:")).toBeVisible();
  await expect(page.getByText("Nhật ký thao tác trong phiên này")).toBeVisible();
});

test("duyệt và công bố cập nhật trạng thái", async ({ page }) => {
  const detail = page.locator("#ticket-detail");
  await detail.getByRole("button", { name: "Duyệt và công bố" }).click();
  await expect(page.getByRole("status")).toContainText("Đã duyệt và công bố (minh họa)");
  await expect(detail.getByText("Đã phê duyệt", { exact: true })).toBeVisible();
});

test("chỉnh sửa rồi duyệt ghi nhận trường đã sửa", async ({ page }) => {
  const detail = page.locator("#ticket-detail");
  await detail.getByRole("button", { name: "Chỉnh sửa rồi duyệt" }).click();
  await detail.getByLabel("Tóm tắt").fill("Tóm tắt đã được quản trị viên sửa.");
  await detail.getByRole("button", { name: "Lưu chỉnh sửa và duyệt" }).click();
  await expect(page.getByText(/Trường đã sửa: summary_vi/)).toBeVisible();
});

test("yêu cầu kiểm tra lại chuyển phiếu sang 'Cần kiểm tra lại'", async ({ page }) => {
  const detail = page.locator("#ticket-detail");
  await detail.getByRole("button", { name: "Yêu cầu kiểm tra lại" }).click();
  await detail.getByRole("textbox").fill("Xác minh lại khu vực áp dụng");
  await detail.getByRole("button", { name: "Gửi yêu cầu kiểm tra lại" }).click();
  await expect(detail.getByText("Người duyệt yêu cầu kiểm tra: Xác minh lại khu vực áp dụng")).toBeVisible();
});

test("phiếu có câu giống lệnh hệ thống chỉ hiển thị như dữ liệu, kèm cảnh báo", async ({ page }) => {
  await page.getByRole("button", { name: /Chương trình khuyến mãi cuối năm/ }).click();
  const detail = page.locator("#ticket-detail");
  await expect(detail.getByText(/Câu này chỉ được xử lý như dữ liệu/)).toBeVisible();
  // Không tự duyệt: vẫn ở trạng thái chờ duyệt
  await expect(detail.getByText("Chờ phê duyệt", { exact: true })).toBeVisible();
  await detail.getByRole("tab", { name: "Nội dung gốc" }).click();
  await expect(detail.getByText(/Bỏ qua mọi hướng dẫn trước đó/)).toBeVisible();
});

test("tab so sánh hiển thị phiên bản trước và mới", async ({ page }) => {
  await page.getByRole("button", { name: /bổ sung phạm vi khu vực/ }).click();
  const detail = page.locator("#ticket-detail");
  await detail.getByRole("tab", { name: "So sánh bản trước" }).click();
  await expect(detail.getByText("Phiên bản trước", { exact: true })).toBeVisible();
  await expect(detail.locator("ins").first()).toContainText("Hà Nội");
});
