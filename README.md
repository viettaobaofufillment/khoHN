# Lịch công Kho HN

Trang lịch công, xếp lịch tuần, lỗi nhân viên và thành tích của Kho HN. Trang chạy trên **Cloudflare Pages**, dữ liệu lưu ở **Cloudflare D1**.

Mỗi tầng kho có **code và dữ liệu riêng**. Hiện có tầng 1 (`hn1`, ZYVN-HN1) và tầng 2 (`hn2`, ZYVN-HN2). So sánh hai tầng và kế hoạch thống nhất: `docs/bao-cao-so-sanh-tang1-tang2.md`. Đổi tầng bằng ô chọn ở góc trên bên phải trang.

| Thư mục / file | Nội dung |
|---|---|
| `public/index.html` | Trang gốc: tự mở tầng đã chọn lần trước (hoặc tầng mặc định) |
| `public/tang.json` | Danh sách tầng hiện trong ô chọn và tầng mặc định |
| `public/hn1/index.html` | Trang của tầng 1 (từ bản offline "Thống kê công việc tuần"; bảng `errors`, `support`, `posdays`) |
| `public/hn2/index.html` | Trang của tầng 2 (chép từ artifact trên claude.ai) |
| `public/kho-runtime.js` | Dùng chung mọi tầng: lưu dữ liệu theo tầng, đọc ảnh, tải Excel, ô chọn tầng |
| `functions/api/[[path]].js` | Máy chủ nhỏ (API) chạy trên Cloudflare, dữ liệu tách theo tầng |
| `functions/[[path]].js` | Phục vụ file trong `public/` |
| `schema.sql` | Cấu trúc bảng dữ liệu D1 (cột `site` = tầng) |
| `data/hn1/*.json` | Dữ liệu tầng 1 (32 lỗi, 17 ngày vị trí) |
| `data/hn2/*.json` | Dữ liệu tầng 2 xuất từ claude.ai |
| `scripts/make-seed.py` | Tạo `seed.sql` từ `data/<tầng>/` để nạp vào D1 |

## Thêm một tầng (ví dụ tầng 3)

1. Đặt trang của tầng vào `public/hn3/index.html`, dòng đầu trong `<head>` phải có `<script src="/kho-runtime.js"></script>`.
2. Thêm tầng vào `public/tang.json`, ví dụ `{ "id": "hn3", "name": "ZYVN-HN3" }`.
3. Nếu có dữ liệu cũ: đặt vào `data/hn3/<bảng>.json` rồi chạy `python3 scripts/make-seed.py hn3 > seed-hn3.sql` và nạp vào D1.
4. Đẩy lên GitHub. Thêm tên tầng vào `SITES` (và tên bảng mới, nếu có, vào `COLS`) trong `functions/api/[[path]].js` và đăng lại.

## Đang chạy ở đâu

- Trang: **https://khohn.pages.dev** (Cloudflare Pages, project `khohn`, tải lên trực tiếp, không nối GitHub)
- Dữ liệu: Cloudflare D1, cơ sở dữ liệu `kho-hn`
- Mật khẩu nhóm: **đang tắt**, ai có link cũng xem và sửa được dữ liệu. Muốn bật lại thì thêm biến bí mật `TEAM_PASSWORD` cho project (Cloudflare: Workers & Pages → khohn → Settings → Variables and Secrets) rồi đăng lại. Không ghi mật khẩu vào repo.
- Đọc ảnh bằng Claude: thêm biến bí mật `ANTHROPIC_API_KEY` ở cùng chỗ, rồi tải lại bản đăng (deployment).

### Sửa trang thế nào

Phần máy chủ trên Cloudflare (`functions/`) lấy các file trong `public/` thẳng từ repo này (nhánh `claude/adoring-pascal-k6jx2b`), lưu đệm 5 phút. Vì vậy:

- Sửa giao diện (`public/`): đẩy lên GitHub là xong, khoảng 5 phút sau trang tự cập nhật.
- Sửa máy chủ (`functions/`): phải đăng lại lên Cloudflare, ví dụ `npx wrangler pages deploy` (cần `npx wrangler login`).

Nếu đổi tên nhánh hoặc chuyển repo sang riêng tư, sửa đường dẫn `SRC` trong `functions/[[path]].js` rồi đăng lại.

### Dựng lại từ đầu (khi cần)

```bash
npm install
```

```bash
npx wrangler d1 create kho-hn
```

Dán `database_id` mới vào `wrangler.toml`, rồi:

```bash
npx wrangler d1 execute kho-hn --remote --file=schema.sql
```

```bash
python3 scripts/make-seed.py > seed.sql
```

```bash
npx wrangler d1 execute kho-hn --remote --file=seed.sql
```

```bash
npx wrangler pages deploy
```

```bash
npx wrangler pages secret put TEAM_PASSWORD
```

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
- Đọc ảnh dùng model `claude-opus-5-5` (gọi thẳng Messages API), tính phí theo API key của bạn; không cài key thì ô quét ảnh tự ẩn, nhập tay vẫn dùng bình thường.
- Sao lưu dữ liệu: `npx wrangler d1 export kho-hn --remote --output=backup.sql`.
