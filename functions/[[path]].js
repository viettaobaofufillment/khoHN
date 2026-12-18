// Phục vụ trang web. Nếu bản tải lên Cloudflare có sẵn file tĩnh thì dùng luôn;
// không thì lấy file từ repo GitHub (công khai) và lưu đệm 5 phút.
// Nhờ vậy sửa trang chỉ cần đẩy lên GitHub, không phải tải lại lên Cloudflare.
const SRC = "https://raw.githubusercontent.com/viettaobaofufillment/khoHN/refs/heads/claude/adoring-pascal-k6jx2b/public/";
const FILES = {
  "": ["index.html", "text/html; charset=utf-8"],
  "index.html": ["index.html", "text/html; charset=utf-8"],
  "kho-runtime.js": ["kho-runtime.js", "text/javascript; charset=utf-8"],
};

export async function onRequest({ request, env, params }) {
  if (env.ASSETS) {
    const res = await env.ASSETS.fetch(request);
    if (res.ok) return res;
  }
  const key = [].concat(params.path || []).join("/");
  const f = FILES[key];
  if (!f || request.method !== "GET") return new Response("Không tìm thấy trang", { status: 404 });
  const up = await fetch(SRC + f[0], { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!up.ok) return new Response("Không tải được trang, thử lại sau ít phút", { status: 502 });
  return new Response(up.body, { headers: { "content-type": f[1], "cache-control": "public, max-age=60" } });
}
