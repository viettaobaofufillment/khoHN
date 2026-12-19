import type { NextConfig } from "next";

// Seller Operation Center là một khu vực của website Kho HN, ở địa chỉ /soc/.
// Xuất thành trang tĩnh (thư mục `out/`), rồi `npm run export:khohn` chép sang ../public/soc/.
// Bộ định tuyến ../functions/[[path]].js phục vụ các file đó (đọc từ GitHub raw, như các trang Kho HN khác).
// - basePath "/soc": mọi đường dẫn trang và file đều bắt đầu bằng /soc.
// - trailingSlash: trang nằm ở thư mục/index.html (vd /soc/shopee/), giống cách Kho HN đang dùng.
// Cache Components chưa hỗ trợ chế độ xuất tĩnh nên không bật.
const nextConfig: NextConfig = {
  output: "export",
  basePath: "/soc",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
