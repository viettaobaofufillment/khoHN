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
  if (env.ASSETS) {
    const res = await env.ASSETS.fetch(floorPage ? new Request(new URL("/app/", url), request) : request);
    if (res.ok || res.status === 304) return res;   // 304: trình duyệt đã có bản mới nhất
  }
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Không hỗ trợ", { status: 405 });
  let path = floorPage ? "app/index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
  // /hn2 → /hn2/ để đường dẫn tương đối trong trang đúng
  if (/^[a-z0-9-]+$/.test(path)) return Response.redirect(url.origin + "/" + path + "/" + url.search, 302);
  if (path === "" || path.endsWith("/")) path += "index.html";
  if (!/^([a-z0-9-]+\/)*[A-Za-z0-9._-]+\.[a-z0-9]+$/.test(path) || path.includes("..")) return new Response("Không tìm thấy trang", { status: 404 });
  const ext = path.split(".").pop();
  if (!TYPES[ext]) return new Response("Không tìm thấy trang", { status: 404 });
  const up = await fetch(SRC + path, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (up.status === 404) return new Response("Không tìm thấy trang", { status: 404 });
  if (!up.ok) return new Response("Không tải được trang, thử lại sau ít phút", { status: 502 });
  return new Response(up.body, { headers: { "content-type": TYPES[ext], "cache-control": "public, max-age=60" } });
}
