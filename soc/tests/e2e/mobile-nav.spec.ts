import { expect, test } from "@playwright/test";
import { at } from "./at";

test("menu nút tròn: hiện đủ trên điện thoại, không tràn ngang, điều hướng được", async ({ page }) => {
  await page.goto(at("/"));
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  for (const name of ["Tổng quan", "Shopee", "TikTok Shop", "Lịch vận hành", "Lịch sử", "Tra cứu"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await nav.getByRole("link", { name: "Lịch vận hành" }).click();
  await expect(page).toHaveURL(/\/soc\/lich-van-hanh\/$/);
  await expect(nav.getByRole("link", { name: "Lịch vận hành" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Lịch vận hành và nghỉ lễ" })).toBeVisible();
});

test("nút Giao diện dùng chung lựa chọn sáng/tối với Kho HN (khóa kho-theme)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kho-theme", "dark"));
  await page.goto(at("/"));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const btn = page.getByRole("button", { name: "Đổi giao diện sáng hoặc tối" });
  await expect(btn).toHaveText("Giao diện: tối ☾");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(22, 19, 30)"); // --bg tối của Kho HN
  await btn.click(); // tối → theo máy
  await expect(btn).toHaveText("Giao diện: theo máy");
  expect(await page.evaluate(() => localStorage.getItem("kho-theme"))).toBeNull();
});
