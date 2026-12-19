import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Đặt PW_BASE_URL để kiểm thử website thật đã triển khai (không chạy máy chủ trong máy).
const LIVE_URL = process.env.PW_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    // Trang SOC nằm ở /soc/; trong bài kiểm thử dùng hàm at() (tests/e2e/at.ts) để thêm tiền tố.
    baseURL: LIVE_URL ?? `http://127.0.0.1:${PORT}`,
    trace: "off",
  },
  projects: [
    { name: "may-tinh", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "dien-thoai", use: { ...devices["Pixel 7"] } },
  ],
  // Chạy ../public/soc qua đúng bộ định tuyến ../functions/[[path]].js của Kho HN (sau npm run export:khohn).
  webServer: LIVE_URL ? undefined : {
    command: `node scripts/serve-khohn.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/soc/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
