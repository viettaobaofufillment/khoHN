import { expect, test } from "@playwright/test";
import { at } from "./at";

const PAGES = [
  { path: "/", heading: "Tổng quan" },
  { path: "/shopee", heading: "Shopee" },
  { path: "/tiktok-shop", heading: "TikTok Shop" },
  { path: "/lich-van-hanh", heading: "Lịch vận hành và nghỉ lễ" },
  { path: "/phe-duyet", heading: "Duyệt thông báo" },
  { path: "/lich-su", heading: "Lịch sử thay đổi" },
  { path: "/tra-cuu", heading: "Tra cứu" },
];

for (const p of PAGES) {
  test(`trang ${p.path} mở được, không còn nhãn minh họa, không lỗi`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

    const res = await page.goto(at(p.path));
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible();
    await expect(page.getByTestId("demo-banner")).toHaveCount(0);
    await expect(page.getByText(/Minh họa/i)).toHaveCount(0);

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

const TET = "/thong-bao/shopee-tet-duong-lich-2027";

test("trang chi tiết hiển thị đủ ba mốc ngày, điểm chưa xác minh và link nguồn thật", async ({ page }) => {
  await page.goto(at(TET));
  await expect(page.getByRole("heading", { level: 1, name: "Bản tin Tết Dương lịch 2027" })).toBeVisible();
  const dates = page.locator("dl").first();
  await expect(dates).toContainText("Ngày đăng");
  await expect(dates).toContainText("14/12/2026");
  await expect(dates).toContainText("Phát hiện và thu thập");
  await expect(dates).toContainText("21/12/2026");
  await expect(dates).toContainText("Hiệu lực");
  await expect(dates).toContainText("28/12/2026");
  await expect(page.getByText("Điểm chưa xác minh (3)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở nguồn gốc" })).toHaveAttribute(
    "href",
    "https://banhang.shopee.vn/edu/article/29014",
  );
});

test("trang chi tiết: bảng thật, mục lục mở đúng mục, thu gọn được, vừa màn hình", async ({ page, isMobile }) => {
  await page.goto(at(TET));
  const open = page.locator("details[id^=muc-][open]");
  await expect(page.locator("details[id^=muc-]")).toHaveCount(9);
  await expect(open).toHaveCount(3);
  await expect(page.locator("#muc-1").getByRole("row", { name: /^SPX (Nghỉ|✕)/ })).toBeVisible();
  const nhanh = page.locator("#muc-3").getByRole("row", { name: /^01\/01/ });
  await expect(nhanh).toContainText("02/01");
  await expect(nhanh).toContainText("06/01");

  if (isMobile) await page.getByText("Trong bài này (9 mục)").click();
  await page.getByRole("navigation", { name: "Trong bài này" }).getByRole("link", { name: "5. Tự vận chuyển" }).click();
  await expect(page.locator("#muc-5").getByRole("row", { name: /^28\/12/ })).toBeInViewport();
  await expect(open).toHaveCount(4);

  await page.getByRole("button", { name: "Mở tất cả" }).click();
  await expect(open).toHaveCount(9);
  for (const t of await page.getByRole("table").all())
    expect(await t.evaluate((x) => x.parentElement!.scrollWidth - x.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Thu gọn tất cả" }).click();
  await expect(open).toHaveCount(0);

  // Mở thẳng link có #muc-8
  await page.goto("about:blank");
  await page.goto(at(TET) + "#muc-8");
  await expect(page.locator("#muc-8")).toContainText("trước 23h ngày 02/01/2027");
  await expect(page.locator("#muc-8 li").first()).toBeVisible();
});

test("bộ lọc danh mục trên trang Shopee hoạt động", async ({ page }) => {
  await page.goto(at("/shopee"));
  await page.getByRole("group", { name: "Lọc theo danh mục" }).getByRole("button", { name: /Lịch nghỉ lễ/ }).click();
  await expect(page.getByText("Hiển thị 1 thông báo")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tết Dương lịch 2027/ })).toBeVisible();
});

test("nhãn hiệu lực tự đổi theo ngày xem (giờ Việt Nam)", async ({ page }) => {
  for (const [now, label] of [
    ["2026-12-27T23:59:00+07:00", "Sắp hiệu lực"],
    ["2026-12-28T00:01:00+07:00", "Đang hiệu lực"],
    ["2027-01-12T23:59:00+07:00", "Đang hiệu lực"],
    ["2027-01-13T00:01:00+07:00", "Hết hiệu lực"],
  ]) {
    await page.clock.setFixedTime(new Date(now));
    await page.goto(at("/thong-bao/shopee-tet-duong-lich-2027"));
    await expect(page.locator("article header").getByText(label, { exact: true }), now).toBeVisible();
  }
});

test("danh mục chưa có bài được ẩn; không còn chữ cũ \"quản trị viên\"", async ({ page }) => {
  await page.goto(at("/shopee"));
  await expect(page.getByRole("group", { name: "Lọc theo danh mục" }).getByRole("button")).toHaveCount(2);
  for (const path of ["/shopee", "/tiktok-shop", "/tra-cuu", "/lich-su"]) {
    await page.goto(at(path));
    await expect(page.locator("body")).not.toContainText("quản trị viên");
  }
});

test("ô chọn ngày ghi lại ngày theo thứ tự ngày/tháng/năm", async ({ page }) => {
  await page.goto(at("/tra-cuu"));
  await page.getByLabel("Từ ngày").fill("2027-01-02");
  await expect(page.getByText("Đã chọn: 02/01/2027 (ngày/tháng/năm)")).toBeVisible();
});

test("TikTok Shop: có bảng hạn gửi đơn Tết, ghi rõ là bài đăng lại", async ({ page }) => {
  await page.goto(at("/tiktok-shop"));
  await page.getByRole("link", { name: /Gia hạn thời gian xử lý đơn hàng Tết Dương lịch 2027/ }).click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(7);
  await expect(page.getByText("Lịch làm việc của từng hãng vận chuyển trên TikTok Shop chưa có")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở bài đăng lại" }).last()).toBeVisible();
  await expect(page.getByRole("link", { name: /bài gốc|nguồn gốc/ })).toHaveCount(0);
});

test("tổng quan: lịch 14 ngày và đếm ngược đổi theo ngày xem", async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date("2026-12-22T09:00:00+07:00"));
  await page.goto(at("/"));
  const todo = page.getByRole("region", { name: "Việc sắp tới" }).getByRole("listitem");
  await expect(todo).toHaveCount(4);
  await expect(todo.first()).toContainText("còn 10 ngày");
  await expect(todo.first()).toContainText("SPX nghỉ");
  const calendar = page.getByRole("heading", { name: /14 ngày tới/i });
  if (isMobile) {
    await expect(calendar).toBeHidden();
  } else {
    await expect(calendar).toContainText("22/12 – 04/01");
    await page.getByRole("button", { name: /^Thứ 6 01\/01\/2027/ }).click();
    await expect(page.getByRole("heading", { name: "SPX nghỉ lấy/giao/trả hàng" })).toBeVisible();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.clock.setFixedTime(new Date("2027-01-01T00:05:00+07:00"));
  await page.reload();
  await expect(todo.first()).toContainText("hôm nay");
  await page.clock.setFixedTime(new Date("2027-01-20T09:00:00+07:00"));
  await page.reload();
  await expect(page.getByRole("link", { name: "Xem lịch đầy đủ" })).toBeVisible();
  await expect(todo).toHaveCount(0);
});

test("lịch vận hành: bảng hãng vận chuyển, đổi sang bưu cục, vừa màn hình", async ({ page }) => {
  await page.goto(at("/lich-van-hanh"));
  const row = (name: string) => page.getByRole("row", { name: new RegExp(`^${name}`) });
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await expect(row("SPX Nghỉ|SPX ✕").getByRole("cell").first()).toContainText("Nghỉ");
  await expect(row("Viettel Post").getByRole("cell").first()).toContainText("không trả hàng");
  await expect(row("Be Delivery").getByRole("cell").first()).toContainText("Bình thường");
  await expect(page.getByRole("heading", { name: "Cần nhớ cho kho" })).toBeVisible();
  await page.getByRole("button", { name: "Bưu cục", exact: true }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(4);
  await expect(row("Be Delivery").getByRole("cell", { name: /Nghỉ/ })).toHaveCount(3);
  // Bảng không phải kéo ngang, kể cả trên điện thoại
  const table = page.getByRole("table");
  expect(await table.evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
});

test("bản in A4: đúng 2 trang, không dính menu, không bị cắt chữ", async ({ page, isMobile }) => {
  await page.goto(at("/lich-van-hanh"));
  await page.getByRole("link", { name: "Bản in A4" }).click();
  await expect(page).toHaveURL(/\/lich-van-hanh\/in\/shopee-tet-duong-lich-2027\/$/);
  await expect(page.getByRole("button", { name: "In hoặc lưu PDF" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  if (isMobile) return;

  const one = page.getByRole("region", { name: "Trang 1" });
  const be = one.getByRole("row", { name: /^Be Delivery/ }).getByRole("cell");
  await expect(be).toHaveText(["✓", "✓", "✕ NGHỈ", "✕ NGHỈ", "✕ NGHỈ"]);
  await expect(page.getByRole("region", { name: "Trang 2" }).getByRole("table")).toHaveCount(2);

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Điều hướng chính" })).toBeHidden();
  await expect(page.getByRole("button", { name: "In hoặc lưu PDF" })).toBeHidden();
  for (const sheet of await page.locator(".a4").all())
    expect(await sheet.evaluate((x) => x.scrollHeight - x.clientHeight)).toBeLessThanOrEqual(0);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
});

test("lịch vận hành: xem theo tháng, bấm vào ngày ra chi tiết", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-22T09:00:00+07:00"));
  await page.goto(at("/lich-van-hanh"));
  await page.getByRole("button", { name: "Tháng", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tháng 12 2026" })).toBeVisible();
  await page.getByRole("button", { name: "Tháng sau" }).click();
  await expect(page.getByRole("heading", { name: "Tháng 1 2027" })).toBeVisible();
  await page.getByRole("button", { name: /^Thứ 6 01\/01\/2027/ }).click();
  await expect(page.getByRole("heading", { name: "SPX nghỉ lấy/giao/trả hàng" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "SPX lấy/giao hàng trở lại" })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("lịch vận hành có ngày SPX nghỉ 01/01/2027", async ({ page }) => {
  await page.goto(at("/lich-van-hanh"));
  await page.getByRole("button", { name: "Danh sách", exact: true }).click();
  await expect(page.getByRole("heading", { name: "SPX nghỉ lấy/giao/trả hàng" })).toBeVisible();
});

test("tra cứu không dấu tìm được bài có dấu", async ({ page }) => {
  await page.goto(at("/tra-cuu"));
  await page.getByRole("searchbox", { name: "Từ khóa" }).fill("tet duong lich");
  await expect(page.getByRole("heading", { name: "Bản tin Tết Dương lịch 2027" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gia hạn thời gian xử lý đơn hàng Tết Dương lịch 2027" })).toBeVisible();
});

test("có nút quay về Kho HN; /soc tự chuyển sang /soc/", async ({ page }) => {
  const res = await page.goto("/soc");
  expect(res?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe("/soc/");
  await expect(page.getByRole("link", { name: "Về Kho HN" }).last()).toHaveAttribute("href", "/");
});

test("file của Next.js (chữ hoa, dấu _ và $) tải được qua bộ định tuyến Kho HN", async ({ page }) => {
  // Gửi bằng trình duyệt (đi qua cùng đường mạng với người dùng)
  for (const p of ["/soc/thong-bao/shopee-tet-duong-lich-2027/__next.thong-bao.$d$id.__PAGE__.txt", "/soc/favicon.ico"]) {
    expect((await page.goto(p))?.status(), p).toBe(200);
  }
  expect(await page.evaluate(async () => (await fetch("/soc/", { method: "POST" })).status)).toBe(405);
});
