// Chép bản xuất tĩnh (out/) sang ../public/soc/ để website Kho HN phục vụ ở /soc/.
// Chạy sau `next build` (lệnh gộp: npm run export:khohn). Thư mục public/soc/ cũ bị thay hoàn toàn,
// không đụng đến file nào khác trong public/.
import { cp, rm, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = resolve(fileURLToPath(import.meta.url), "../..");
const OUT = resolve(HERE, "out");
const DEST = resolve(HERE, "../public/soc");

await stat(resolve(OUT, "index.html")).catch(() => {
  throw new Error("Chưa có out/index.html. Chạy `npm run build` trước.");
});
await rm(DEST, { recursive: true, force: true });
await cp(OUT, DEST, { recursive: true });
console.log(`Đã chép ${OUT} → ${DEST}`);
