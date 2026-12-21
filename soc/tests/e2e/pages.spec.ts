import { expect, test } from "@playwright/test";
import { at } from "./at";

const PAGES = [
  { path: "/", heading: "Tổng quan" },
  { path: "/shopee", heading: "Shopee" },
  { path: "/tiktok-shop", heading: "TikTok Shop" },
  { path: "/lich-van-hanh", heading: "Lịch vận hành và nghỉ lễ" },
  { path: "/phe-duyet", heading: "Trung tâm phê duyệt" },
  { path: "/lich-su", heading: "Lịch sử thay đổi" },
  { path: "/tra-cuu", heading: "Tra cứu" },
];

for (const p of PAGES) {
  test(`trang ${p.path} mở được, có nhãn dữ liệu minh họa, không lỗi`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

    const res = await page.goto(at(p.path));
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible();
    await expect(page.getByTestId("demo-banner")).toContainText("DỮ LIỆU MINH HỌA, KHÔNG PHẢI THÔNG BÁO THẬT");

    // Không bị tràn ngang (quan trọng trên điện thoại)
    // So với chiều rộng thật của màn hình (trình duyệt điện thoại có thể tự thu nhỏ trang bị tràn)
    const width = page.viewportSize()!.width;
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);
    expect(errors).toEqual([]);
  });
}

test("trang không tồn tại trả về 404", async ({ page }) => {
  const res = await page.goto(at("/thong-bao/khong-co"));
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
});

test("trang chi tiết hiển thị đủ ba mốc ngày; thiếu ngày hiệu lực thì ghi 'Chưa xác minh'", async ({ page }) => {
  await page.goto(at("/thong-bao/pol-s2"));
  const dates = page.locator("dl").first();
  await expect(dates).toContainText("Ngày đăng");
  await expect(dates).toContainText("10/12/2026");
  await expect(dates).toContainText("Phát hiện");
  await expect(dates).toContainText("12/12/2026");
  await expect(dates).toContainText("Hiệu lực");
  await expect(dates).toContainText("Chưa xác minh");
  await expect(page.getByText("Điểm chưa xác minh (2)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở nguồn gốc" })).toHaveAttribute("href", /example\.com/);
});

test("bộ lọc danh mục trên trang Shopee hoạt động", async ({ page }) => {
  await page.goto(at("/shopee"));
  await page.getByRole("group", { name: "Lọc theo danh mục" }).getByRole("button", { name: /Lịch nghỉ lễ/ }).click();
  await expect(page.getByText("Hiển thị 1 thông báo")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tết Nguyên Đán 2027/ })).toBeVisible();
});

test("tra cứu không dấu tìm được bài có dấu", async ({ page }) => {
  await page.goto(at("/tra-cuu"));
  await page.getByRole("searchbox", { name: "Từ khóa" }).fill("ban giao");
  await expect(page.getByRole("heading", { name: /hạn bàn giao đơn/i })).toBeVisible();
});

test("có nút quay về Kho HN; /soc tự chuyển sang /soc/", async ({ page, isMobile }) => {
  const res = await page.goto("/soc");
  expect(res?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe("/soc/");
  if (isMobile) await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("link", { name: "Về Kho HN" }).last()).toHaveAttribute("href", "/");
});

test("file của Next.js (chữ hoa, dấu _ và $) tải được qua bộ định tuyến Kho HN", async ({ page }) => {
  // Gửi bằng trình duyệt (đi qua cùng đường mạng với người dùng)
  for (const p of ["/soc/thong-bao/pol-s2/__next.thong-bao.$d$id.__PAGE__.txt", "/soc/favicon.ico"]) {
    expect((await page.goto(p))?.status(), p).toBe(200);
  }
  expect(await page.evaluate(async () => (await fetch("/soc/", { method: "POST" })).status)).toBe(405);
});
