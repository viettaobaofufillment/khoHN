// Phục vụ trang web. Nếu bản tải lên Cloudflare có sẵn file tĩnh thì dùng luôn;
// không thì lấy file trong thư mục public/ của repo GitHub (công khai) và lưu đệm 5 phút.
// Nhờ vậy sửa trang hoặc thêm tầng chỉ cần đẩy lên GitHub, không phải tải lại lên Cloudflare.
//   /              → public/index.html (chuyển tới tầng đã chọn)
//   /hn2/          → public/hn2/index.html (trang của tầng 2)
//   /tang.json, /kho-runtime.js, /hn2/xxx.js … → file tương ứng
const SRC = "https://raw.githubusercontent.com/viettaobaofufillment/khoHN/refs/heads/claude/adoring-pascal-k6jx2b/public/";
const TYPES = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8",
  css: "text/css; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", ico: "image/x-icon",
};

export async function onRequest({ request, env }) {
  if (env.ASSETS) {
    const res = await env.ASSETS.fetch(request);
    if (res.ok) return res;
  }
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Không hỗ trợ", { status: 405 });
  const url = new URL(request.url);
  let path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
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
