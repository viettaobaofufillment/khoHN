// Phục vụ trang web. Nếu bản tải lên Cloudflare có sẵn file tĩnh thì dùng luôn;
// không thì lấy file trong thư mục public/ của repo GitHub (công khai) và lưu đệm 5 phút.
// Nhờ vậy sửa trang hoặc thêm tầng chỉ cần đẩy lên GitHub, không phải tải lại lên Cloudflare.
//   /              → public/index.html (chuyển tới tầng đã chọn)
//   /hn1/, /hn2/, /nx/ → public/app/index.html (một trang chung cho mọi tầng; trang tự biết tầng qua đường dẫn)
//   /tang.json, /kho-runtime.js … → file tương ứng
const SRC = "https://raw.githubusercontent.com/viettaobaofufillment/khoHN/refs/heads/claude/adoring-pascal-k6jx2b/public/";
const TYPES = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8",
  css: "text/css; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", ico: "image/x-icon",
};

const FLOOR_PAGE = /^\/(hn\d+|nx)\/(index\.html)?$/;   // nx = trang Nhập xuất

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const floorPage = FLOOR_PAGE.test(url.pathname);
  if (/^\/pda\/?$/i.test(url.pathname)) return Response.redirect(url.origin + "/dong-thung/", 302);   // địa chỉ ngắn để gõ tay hoặc quét trên PDA
  if (env.ASSETS) {
    const res = await env.ASSETS.fetch(floorPage ? new Request(new URL("/app/", url), request) : request);
    if (res.ok || res.status === 304) return res;   // 304: trình duyệt đã có bản mới nhất
  }
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Không hỗ trợ", { status: 405 });
  let path = floorPage ? "app/index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
  // /hn2 → /hn2/ để đường dẫn tương đối trong trang đúng
  if (/^[a-z0-9-]+$/.test(path)) return Response.redirect(url.origin + "/" + path + "/" + url.search, 302);
  if (path.startsWith("soc/")) return soc(path, url);
  if (path === "" || path.endsWith("/")) path += "index.html";
  if (!/^([a-z0-9-]+\/)*[A-Za-z0-9._-]+\.[a-z0-9]+$/.test(path) || path.includes("..")) return new Response("Không tìm thấy trang", { status: 404 });
  const ext = path.split(".").pop();
  if (!TYPES[ext]) return new Response("Không tìm thấy trang", { status: 404 });
  const up = await fetch(SRC + path, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (up.status === 404) return new Response("Không tìm thấy trang", { status: 404 });
  if (!up.ok) return new Response("Không tải được trang, thử lại sau ít phút", { status: 502 });
  return new Response(up.body, { headers: { "content-type": TYPES[ext], "cache-control": "public, max-age=60" } });
}

/* Seller Operation Center ở /soc/ (mã nguồn: thư mục soc/, bản xuất: public/soc/).
   Tên file Next.js có dấu _ $ và chữ hoa nên cần luật đường dẫn riêng; phần trên giữ nguyên cho các trang Kho HN. */
const SOC_TYPES = { ...TYPES, txt: "text/plain; charset=utf-8", woff2: "font/woff2" };
const SOC_PATH = /^soc\/([A-Za-z0-9_$-][A-Za-z0-9._$-]*\/)*([A-Za-z0-9_$-][A-Za-z0-9._$-]*)?$/;
const SOC_HEADERS = { "x-robots-tag": "noindex", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
const socFetch = path => fetch(SRC + path.split("/").map(encodeURIComponent).join("/"), { cf: { cacheTtl: 300, cacheEverything: true } });
async function socNotFound() {
  const up = await socFetch("soc/404.html").catch(() => null);
  if (!up || !up.ok) return new Response("Không tìm thấy trang", { status: 404, headers: SOC_HEADERS });
  return new Response(up.body, { status: 404, headers: { ...SOC_HEADERS, "content-type": TYPES.html, "cache-control": "no-store" } });
}
async function soc(path, url) {
  if (!SOC_PATH.test(path) || path.includes("..")) return socNotFound();
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last && !last.includes(".")) return Response.redirect(url.origin + "/" + path + "/" + url.search, 302);
  if (!last) path += "index.html";
  const type = SOC_TYPES[path.slice(path.lastIndexOf(".") + 1)];
  if (!type) return socNotFound();
  const up = await socFetch(path);
  if (up.status === 404) return socNotFound();
  if (!up.ok) return new Response("Không tải được trang, thử lại sau ít phút", { status: 502 });
  const cache = path.startsWith("soc/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=60";
  return new Response(up.body, { headers: { ...SOC_HEADERS, "content-type": type, "cache-control": cache } });
}
