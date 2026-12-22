# Kho HN

Trang lịch công, xếp lịch tuần, vị trí, lỗi nhân viên và đóng góp của Kho HN. Trang chạy trên **Cloudflare Pages**, dữ liệu lưu ở **Cloudflare D1**.

Hai tầng **dùng chung một trang** (`public/app/index.html`) và cùng cách ghi dữ liệu; **dữ liệu vẫn tách riêng theo tầng**. Đổi tầng bằng ô chọn ở góc trên bên phải trang.

| Tab | BEST - Tầng 1 (`hn1`) | MABANG - Tầng 2 (`hn2`) |
|---|---|---|
| Lịch công (quét ảnh, tổng hợp tháng) | có | có |
| Xếp lịch tuần | — | có |
| Vị trí Tầng 1 (bàn, máy, nhặt, quấn bỉm + thống kê) | có | — |
| Lỗi nhân viên | có | có |
| Đóng góp (hỗ trợ bộ phận khác, góp ý cải tiến, nhập file hiệu suất của công ty) | có | có |

Trang Nhập xuất (`/nx/`) có thêm hai tab, mã nguồn ở `public/nhapxuat.js`: **Tem thùng** (chọn file Excel nhập/xuất → PDF tem dán thùng và bảng kê A4; file không gửi lên máy chủ) và **Kiểm tồn** (lịch kiểm theo vị trí kệ, đếm trên web hoặc phiếu in; lưu ở bảng `kiemton`; **đang tạm ẩn**, chưa đăng functions).

Tab chỉ của một tầng được đánh dấu `data-floor="hn1"` / `data-floor="hn2"` trong trang. So sánh hai tầng trước khi gộp: `docs/bao-cao-so-sanh-tang1-tang2.md`.

| Thư mục / file | Nội dung |
|---|---|
| `public/index.html` | Trang gốc: tự mở tầng đã chọn lần trước (hoặc tầng mặc định) |
| `public/tang.json` | Danh sách tầng hiện trong ô chọn và tầng mặc định |
| `public/app/index.html` | Trang chung mọi tầng; `/hn1/`, `/hn2/` đều mở trang này, trang tự biết tầng qua đường dẫn |
| `public/kho-runtime.js` | Dùng chung mọi tầng: lưu dữ liệu theo tầng, đọc ảnh, tải Excel, ô chọn tầng |
| `functions/api/[[path]].js` | Máy chủ nhỏ (API) chạy trên Cloudflare, dữ liệu tách theo tầng |
| `functions/[[path]].js` | Phục vụ file trong `public/` (có nhánh riêng cho `/soc/`) |
| `schema.sql` | Cấu trúc bảng dữ liệu D1 (cột `site` = tầng) |
| `data/hn1/*.json` | Dữ liệu tầng 1: lỗi (`loi`), vị trí theo ngày (`posdays`), danh sách loại lỗi (`cauhinh`) |
| `data/hn2/*.json` | Dữ liệu tầng 2 xuất từ claude.ai |
| `scripts/make-seed.py` | Tạo `seed.sql` từ `data/<tầng>/` để nạp vào D1 |
| `soc/` | Mã nguồn **Seller Operation Center** (Next.js), xem `soc/README.md` |
| `public/soc/` | Bản xuất tĩnh của Seller Operation Center, phục vụ ở `/soc/`. Không sửa tay: tạo bằng `npm run export:khohn` trong `soc/` |

## Seller Operation Center (`/soc/`)

Khu vực theo dõi thông báo, chính sách nhà bán và lịch nghỉ lễ của Shopee và TikTok Shop: **https://khohn.pages.dev/soc/**. Trên trang Kho HN có nút **📣 Seller Operation Center** cạnh ô chọn tầng. SOC dùng dữ liệu thật đã được người dùng duyệt trong chat (`soc/lib/live-data.ts`), không đọc hay ghi dữ liệu D1 của Kho HN.

Sửa SOC: làm trong `soc/`, chạy `npm run check` (lệnh này chép bản mới sang `public/soc/`), commit rồi đẩy lên GitHub. Tiến độ: `soc/PROJECT_STATUS.md`.

## Thêm một tầng (ví dụ tầng 3)

1. Thêm tầng vào `public/tang.json`, ví dụ `{ "id": "hn3", "name": "Tầng 3" }`, và thêm `"hn3"` vào `SITES` trong `functions/api/[[path]].js`.
2. Nếu tầng cần tab riêng: thêm nút tab và phần trang với `data-floor="hn3"` trong `public/app/index.html`.
3. Nếu có dữ liệu cũ: đặt vào `data/hn3/<bảng>.json` rồi chạy `python3 scripts/make-seed.py hn3 > seed-hn3.sql` và nạp vào D1.
4. Đẩy lên GitHub và đăng lại máy chủ.

## Đang chạy ở đâu

- Trang: **https://khohn.pages.dev** (Cloudflare Pages, project `khohn`, tải lên trực tiếp, không nối GitHub)
- Dữ liệu: Cloudflare D1, cơ sở dữ liệu `kho-hn`
- Mật khẩu nhóm: **đang tắt**, ai có link cũng xem và sửa được dữ liệu. Muốn bật lại thì thêm biến bí mật `TEAM_PASSWORD` cho project (Cloudflare: Workers & Pages → khohn → Settings → Variables and Secrets) rồi đăng lại. Không ghi mật khẩu vào repo.
- Đọc ảnh: **đang bật, miễn phí** qua Workers AI của Cloudflare (binding `AI` của project, mô hình `@cf/google/gemma-4-26b-a4b-it`). Mỗi ảnh tốn khoảng 22 Neurons trong hạn mức miễn phí 10.000 Neurons/ngày (tính lại lúc 7 giờ sáng giờ Việt Nam), tức khoảng 400 ảnh/ngày. Hết hạn mức thì nút "Đọc ảnh" báo lỗi đến sáng hôm sau; gói Workers Free không bị tính tiền.
- Muốn đọc ảnh chính xác hơn bằng Claude (tính phí theo tài khoản Anthropic): thêm biến bí mật `ANTHROPIC_API_KEY` ở cùng chỗ rồi tải lại bản đăng. Có key thì trang dùng Claude, không có thì dùng Workers AI.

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
- Đọc ảnh: mặc định Workers AI (Gemma 4, miễn phí). Thử trên ảnh bảng phân ca mẫu: đọc đúng hết tên và ngày đầu tuần, đúng khoảng 31–32/35 ô ngày (đôi khi lệch một ô hoặc bỏ sót ô), nên luôn xem lại bảng trước khi bấm lưu. Có `ANTHROPIC_API_KEY` thì dùng `claude-opus-5-5`. Biến tuỳ chọn: `AI_MODEL` (đổi mô hình Workers AI; đã thử Mistral Small 3.1, kém hơn hẳn), `AI_THINKING=1` (cho Gemma suy nghĩ trước: đúng hơn khoảng 1 ô nhưng mất khoảng 60 giây/ảnh và tốn gấp 4 hạn mức). Không bật cả hai cách thì ô quét ảnh tự ẩn, nhập tay vẫn dùng bình thường.
- Sao lưu dữ liệu: `npx wrangler d1 export kho-hn --remote --output=backup.sql`.
