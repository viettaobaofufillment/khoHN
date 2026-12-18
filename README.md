# Lịch công Kho HN

Trang lịch công, xếp lịch tuần, lỗi nhân viên và thành tích của Kho HN. Trang chạy trên **Cloudflare Pages**, dữ liệu lưu ở **Cloudflare D1**.

| Thư mục / file | Nội dung |
|---|---|
| `public/index.html` | Trang web (chép từ artifact trên claude.ai) |
| `public/kho-runtime.js` | Lớp chuyển đổi để trang chạy ngoài claude.ai: lưu dữ liệu, đọc ảnh, tải Excel |
| `functions/api/[[path]].js` | Máy chủ nhỏ (API) chạy trên Cloudflare |
| `schema.sql` | Cấu trúc bảng dữ liệu D1 |
| `data/*.json` | Dữ liệu cũ xuất từ claude.ai |
| `scripts/make-seed.py` | Tạo `seed.sql` từ `data/` để nạp vào D1 |

## Đưa lên Cloudflare (làm một lần)

Cần cài Node.js 20 trở lên và có tài khoản Cloudflare (miễn phí).

1. Cài thư viện và đăng nhập Cloudflare:

```bash
npm install
```

```bash
npx wrangler login
```

2. Tạo cơ sở dữ liệu, rồi dán `database_id` in ra vào file `wrangler.toml` (thay `THAY_BANG_DATABASE_ID`):

```bash
npx wrangler d1 create kho-hn
```

3. Tạo bảng và nạp dữ liệu cũ:

```bash
npx wrangler d1 execute kho-hn --remote --file=schema.sql
```

```bash
python3 scripts/make-seed.py > seed.sql
```

```bash
npx wrangler d1 execute kho-hn --remote --file=seed.sql
```

4. Đăng trang lên (lần đầu sẽ hỏi tạo project, chọn tên `kho-hn`):

```bash
npx wrangler pages deploy
```

5. Đặt mật khẩu nhóm (mọi người nhập một lần trên mỗi máy). **Nên đặt**, vì không có mật khẩu thì ai có link cũng sửa được dữ liệu:

```bash
npx wrangler pages secret put TEAM_PASSWORD
```

6. (Tuỳ chọn) Bật đọc ảnh bằng Claude: tạo API key ở console.anthropic.com rồi:

```bash
npx wrangler pages secret put ANTHROPIC_API_KEY
```

Sau bước 5 và 6, chạy lại `npx wrangler pages deploy` để áp dụng. Trang có địa chỉ dạng `https://kho-hn.pages.dev`.

Có thể thay bước 4 bằng cách nối repo GitHub trong bảng điều khiển Cloudflare (Workers & Pages → Create → Pages → Connect to Git; Build output directory: `public`). Khi đó mỗi lần đẩy code lên GitHub, trang tự cập nhật. Nhớ vào Settings → Bindings thêm D1 tên biến `DB` trỏ tới `kho-hn`, và đặt `TEAM_PASSWORD`, `ANTHROPIC_API_KEY` ở Settings → Variables and Secrets.

## Chạy thử trên máy

```bash
npx wrangler d1 execute kho-hn --local --file=schema.sql
```

```bash
npx wrangler d1 execute kho-hn --local --file=seed.sql
```

```bash
npx wrangler pages dev
```

Mật khẩu và API key khi chạy thử đặt trong file `.dev.vars` (không đưa lên GitHub), ví dụ `TEAM_PASSWORD=abc123`.

## Ghi chú

- Dữ liệu tự đồng bộ giữa các máy khoảng 4 giây một lần.
- Đọc ảnh dùng model `claude-opus-5-5`, tính phí theo API key của bạn; không cài key thì ô quét ảnh tự ẩn, nhập tay vẫn dùng bình thường.
- Sao lưu dữ liệu: `npx wrangler d1 export kho-hn --remote --output=backup.sql`.
