// Máy chủ kiểm thử trong máy, chạy giống website Kho HN thật cho phần /soc/:
// - Một máy chủ file tĩnh phục vụ ../public (thay cho GitHub raw).
// - Chạy đúng bộ định tuyến ../functions/[[path]].js, chỉ đổi địa chỉ nguồn SRC sang máy chủ file tĩnh ở trên.
// Không chạy phần API (/api) của Kho HN và không đụng đến dữ liệu thật.
// Dùng: node scripts/serve-khohn.mjs [cổng]   (mặc định 3100)
import { createServer } from "node:http";
import { readFile, writeFile, mkdtemp, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, normalize, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const PUBLIC = join(ROOT, "public");
const PORT = Number(process.argv[2] ?? 3100);
const STATIC_PORT = PORT + 1;

// 1) Máy chủ file tĩnh cho ../public
createServer(async (req, res) => {
  const rel = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  const file = join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + sep)) return res.writeHead(403).end();
  try {
    if (!(await stat(file)).isFile()) throw new Error("not file");
    res.writeHead(200).end(await readFile(file));
  } catch {
    res.writeHead(404).end("404");
  }
}).listen(STATIC_PORT, "127.0.0.1");

// 2) Bộ định tuyến thật, đổi SRC
const src = await readFile(join(ROOT, "functions", "[[path]].js"), "utf8");
const SRC_LINE = /^const SRC = ".*";$/m;
if (!SRC_LINE.test(src)) throw new Error("Không tìm thấy dòng SRC trong functions/[[path]].js");
const dir = await mkdtemp(join(tmpdir(), "khohn-router-"));
const routerFile = join(dir, "router.mjs");
await writeFile(routerFile, src.replace(SRC_LINE, `const SRC = "http://127.0.0.1:${STATIC_PORT}/";`));
const { onRequest } = await import(pathToFileURL(routerFile).href);

createServer(async (req, res) => {
  try {
    const url = `http://127.0.0.1:${PORT}${req.url}`;
    const request = new Request(url, { method: req.method, headers: req.headers });
    const out = await onRequest({ request, env: {} });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    if (out.body && req.method !== "HEAD") Readable.fromWeb(out.body).pipe(res);
    else res.end();
  } catch (e) {
    console.error(e);
    res.writeHead(500).end(String(e));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Kho HN (bản thử trong máy): http://127.0.0.1:${PORT}/soc/`));
