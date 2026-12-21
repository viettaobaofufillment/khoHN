import { expect, test } from "@playwright/test";
import { at } from "./at";

test("menu trên điện thoại mở và điều hướng được", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Chỉ kiểm tra trên khung điện thoại");
  await page.goto(at("/"));
  await page.getByRole("button", { name: "Mở menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Menu" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: /Lịch vận hành/ }).click();
  await expect(page).toHaveURL(/\/soc\/lich-van-hanh\/$/);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Lịch vận hành và nghỉ lễ" })).toBeVisible();
});
