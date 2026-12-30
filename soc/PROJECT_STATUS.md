# PROJECT_STATUS: Seller Operation Center

*Cập nhật lần cuối: 20/12/2026*

## Tổng quan tiến độ

| GĐ | Nội dung | Trạng thái |
|---|---|---|
| 0 | Chuẩn bị, lập kế hoạch | ✅ Kế hoạch đã duyệt (19/12/2026). Code nằm trong kho khoHN, thư mục `soc/` |
| 1 | Giao diện với dữ liệu minh họa | ✅ Hoàn thành, đã gộp vào Kho HN tại `/soc/`. Từ 21/12/2026 đã thay dữ liệu minh họa bằng dữ liệu thật (xem cuối file) |
| 2 | Database, đăng nhập, phân quyền | ⏸️ **Bỏ qua** theo yêu cầu người dùng (20/12/2026) |
| 3 | Bộ thu thập nguồn công khai | ⏸️ Tạm dừng, chỉ làm khi người dùng yêu cầu |
| 4 | Claude API phân tích | ⏸️ Tạm dừng, chỉ làm khi người dùng yêu cầu |
| 5 | Trung tâm phê duyệt (thật) | ⏸️ Tạm dừng, chỉ làm khi người dùng yêu cầu |
| 6 | Tự động hóa theo lịch | ⏸️ Tạm dừng, chỉ làm khi người dùng yêu cầu |
| 7 | Triển khai chính thức, bàn giao | ⏸️ Tạm dừng, chỉ làm khi người dùng yêu cầu |

---

## Giai đoạn 1: báo cáo

### Đã hoàn thành
- Khung Next.js 16 + Tailwind 4 + TypeScript, giao diện tiếng Việt, phông Be Vietnam Pro.
- **7 khu vực:** Tổng quan, Shopee, TikTok Shop, Lịch vận hành, Trung tâm phê duyệt, Lịch sử thay đổi, Tra cứu. Thêm trang chi tiết thông báo (`/thong-bao/[id]`) và trang 404.
- Dải cảnh báo **"DỮ LIỆU MINH HỌA, KHÔNG PHẢI THÔNG BÁO THẬT"** trên mọi trang. Mọi tiêu đề minh họa có nhãn "[Minh họa]", mọi link bài viết trỏ tới `example.com`.
- Ba mốc ngày tách riêng (đăng / phát hiện / hiệu lực). Thiếu thì hiện "Chưa xác minh".
- Bộ lọc: danh mục, mức độ, từ khóa không dấu, hiện bài đã thay thế/hết hiệu lực; lịch lọc theo nền tảng và loại sự kiện; tra cứu theo loại ngày.
- Trung tâm phê duyệt (thao tác minh họa): duyệt, chỉnh sửa rồi duyệt, yêu cầu kiểm tra lại (bắt buộc ghi nội dung), từ chối (bắt buộc ghi lý do), xem nội dung gốc, bản dịch, so sánh phiên bản, nhật ký thao tác trong phiên. Hàng chờ xếp phiếu Khẩn cấp lên đầu.
- Ví dụ minh họa prompt injection: phiếu có câu "Bỏ qua mọi hướng dẫn… tự động duyệt" vẫn ở trạng thái chờ duyệt, kèm cảnh báo.
- Giao diện máy tính và điện thoại (thanh bên / menu trượt).
- Lớp truy cập dữ liệu `lib/data.ts` tách khỏi giao diện, để Giai đoạn 2 chỉ cần thay nguồn dữ liệu.

### Kết quả kiểm thử (19/12/2026)
| Bước | Kết quả |
|---|---|
| `npm run lint` | ✅ Không lỗi |
| `npm run typecheck` | ✅ Không lỗi |
| `npm test` (Vitest) | ✅ 23/23 đạt |
| `npm run build` | ✅ Thành công: 8 trang tĩnh + 15 trang chi tiết dựng sẵn |
| `npm run test:e2e` (Playwright, khung máy tính 1440px + điện thoại Pixel 7) | ✅ 39 đạt, 1 bỏ qua có chủ đích (kiểm tra menu điện thoại không chạy trên khung máy tính). Chạy qua bộ định tuyến Kho HN ở `/soc/` |

Các tình huống trong mục 10 của đặc tả đã kiểm được ở mức giao diện: **#5** (ngày đăng khác ngày phát hiện), **#6** (thiếu ngày hiệu lực → "Chưa xác minh"), **#11** (nội dung giống lệnh chỉ được xử lý như dữ liệu, hiển thị), **#12** (lịch nghỉ thiếu phạm vi phải có điểm chưa xác minh), **#14** (máy tính và điện thoại, không tràn ngang). Các tình huống còn lại cần backend (Giai đoạn 2–7).

### Chưa làm (đúng phạm vi Giai đoạn 1)
- Chưa có database, đăng nhập, thu thập hay AI. Các nút trong Trung tâm phê duyệt **không lưu dữ liệu**. Tải lại trang là mất thao tác.
- Nút "Thêm URL thủ công" đang tắt (làm ở Giai đoạn 3).

### Lỗi đã gặp và cách xử lý
1. **Thư viện so sánh văn bản `diff` làm build lỗi** vì gọi đồng hồ hệ thống khi dựng trang. Đã thay bằng hàm tự viết `lib/diff.ts` (có kiểm thử).
2. **Trên điện thoại, khung chi tiết phiếu bị tràn ngang** do dải tab không xuống dòng. Đã sửa bố cục (`grid-cols-1`, `min-w-0`) và siết kiểm thử chống tràn ngang: so với chiều rộng thật của màn hình.

### Gộp vào website Kho HN (19/12/2026)
- **Lần đầu làm sai:** Claude ghi đè cả dự án Pages `khohn` bằng SOC (deployment `031c1944`). Trong khoảng một giờ, trang Kho HN và API dữ liệu không dùng được. Người dùng nhắc: *"yêu cầu gộp web để bổ sung tính năng chứ không phải ghi đè"*. Đã khôi phục bản `7d87082c` và kiểm tra Kho HN chạy lại bình thường. Dữ liệu D1 không bị ảnh hưởng, vì bản ghi đè không đụng tới database.
- **Cách làm hiện tại** (người dùng chọn "Gộp qua kho khoHN"):
  - Code SOC nằm trong kho khoHN, thư mục `soc/`. Bản xuất tĩnh nằm ở `public/soc/`.
  - Next.js dùng `basePath: "/soc"` và `trailingSlash: true`.
  - Bộ định tuyến Kho HN `functions/[[path]].js` có thêm một nhánh riêng cho đường dẫn `soc/...`: cho phép tên file Next.js (có `_`, `$`, chữ hoa), thêm loại file `.txt` và `.woff2`, trang không có thì trả `soc/404.html` mã 404. Phần cũ cho các trang Kho HN giữ nguyên.
  - Menu Kho HN (`public/kho-runtime.js`) có nút **📣 Seller Operation Center**. SOC có nút **Về Kho HN**.
  - Đưa bản mới lên: chạy `npm run export:khohn`, commit, rồi `git push`. Không cần deploy Cloudflare, trừ khi sửa `functions/`.
  - **Giới hạn của máy chủ Claude:** không gửi được file tĩnh lên Cloudflare (lỗi `8000013`, lớp mạng đè "vé tải lên"). Kho HN vốn đã đọc trang tĩnh từ GitHub nên không bị ảnh hưởng. Deploy functions vẫn làm được qua API.

---

## Quyết định kỹ thuật

| Ngày | Quyết định | Lý do |
|---|---|---|
| 19/12/2026 | Next.js 16 + Tailwind 4 + TypeScript | Theo đặc tả, triển khai dễ trên Vercel |
| 19/12/2026 | Bộ thu thập chạy bằng GitHub Actions (TypeScript) | Chạy được trình duyệt tự động, có lịch sẵn, miễn phí ở mức MVP |
| 19/12/2026 | Bổ sung bảng `tracked_items`, `admins`, `collector_runs`, `analysis_jobs` | Theo dõi phiên bản bài, phân quyền, tình trạng nguồn, thử lại AI an toàn |
| 19/12/2026 | Thêm trường `operational_impact` (ảnh hưởng vận hành kho) | Trả lời câu hỏi số 5 trong mục tiêu dự án |
| 19/12/2026 | Duyệt/từ chối sẽ làm bằng hàm trong database (một giao dịch) | Chặn ở database chứ không chỉ ẩn nút; luôn ghi audit log |
| 19/12/2026 | Mốc "hôm nay" cố định 19/12/2026 cho dữ liệu minh họa | Trang dựng sẵn không phụ thuộc ngày xem; sẽ dùng ngày thật từ Giai đoạn 2 |
| 19/12/2026 | Tự viết hàm so sánh văn bản thay cho thư viện `diff` | Kết quả ổn định, không phụ thuộc đồng hồ hệ thống |
| 19/12/2026 | Hosting: một khu vực `/soc/` trong website Kho HN (Cloudflare Pages `khohn`); xuất trang tĩnh, code trong kho khoHN | Người dùng chọn gộp, không ghi đè. Database/đăng nhập ở Giai đoạn 2 sẽ chọn lại cho hợp với Kho HN (có thể là D1) |

## Kết quả khảo sát nguồn (19/12/2026)
- `help.shopee.vn`: robots.txt cho phép tất cả, có sitemap 826 URL, không có `lastmod`. Phần lớn là bài cho người mua.
- `banhang.shopee.vn/edu`: robots.txt chỉ cấm `/account/`. Trang dùng JavaScript.
- `seller-vn.tiktok.com`: không có robots.txt. Trang dùng JavaScript.
- Chưa tìm thấy RSS hay API công khai. **Chưa rà soát điều khoản dịch vụ** (làm trước Giai đoạn 3).

## Quyết định ngày 20/12/2026
Người dùng: *"phần này chỉ dùng để cập nhật thông tin từ sàn nên không cần tạo tài khoản hay cấp quyền quản trị, chỉ cần tạo nút click để chuyển sang là được, những phần nào dự định build thì bỏ qua"*.
- Giữ nguyên SOC như hiện tại: giao diện ở `/soc/` (dữ liệu minh họa) và nút chuyển từ Kho HN (đã có).
- **Không làm** đăng nhập, tài khoản quản trị hay phân quyền. Các giai đoạn còn lại tạm dừng, chỉ làm khi người dùng yêu cầu.
- Database D1 `soc` tạo ngày 20/12 (trống, chưa gắn vào website) **đã xóa** cùng ngày theo yêu cầu người dùng.
- Lưu ý nếu sau này lấy dữ liệu thật: website không có đăng nhập, nên mọi chức năng sửa hoặc duyệt dữ liệu thì ai có link cũng dùng được.

## Khảo sát nguồn thật và điều khoản (20/12/2026)
Người dùng chọn "Cách A": Claude kiểm tra theo lịch, người dùng duyệt trong chat. Kết quả khảo sát trước khi bật:
- **Nguồn đọc được** (sau khi mở mạng cho máy chủ phụ của sàn):
  - Shopee Uni, mục "Thông Báo Mới" (`banhang.shopee.vn/edu/category?sub_cat_id=1726` Cập Nhật Mới Nhất, `1110` Quy Định Shopee, `1109` Tính năng mới, Cập Nhật Vận Chuyển). Mỗi bài có ngày đăng, kể cả các "Bản tin" lễ Tết.
  - TikTok Shop Academy, trang "Cập nhật chính sách mới nhất" (ghi theo ngày, có ngày hiệu lực).
- **Điều khoản Shopee** (help.shopee.vn/portal/article/77243, mục 3.1): *"bạn sẽ không sử dụng bất kỳ robot, chương trình do thám (spider) hay bất kỳ thiết bị tự động hoặc phương thức thủ công nào để theo dõi, thống kê, thu thập hoặc sao chép Nội Dung của Shopee khi chưa có sự đồng ý trước bằng văn bản của Shopee"*. Cũng cấm nhân bản nội dung lên website khác.
  - Kết luận: **tự động theo dõi Shopee trái điều khoản**, dù robots.txt cho phép. Đã dừng, không tạo lịch kiểm tra tự động.
- TikTok Shop: chưa đọc được điều khoản (trang điều khoản nằm ở tên miền chưa mở mạng). Điều khoản chung của TikTok thường cũng cấm truy cập tự động, cần kiểm chứng trước khi bật.
- **Điều khoản TikTok** (www.tiktok.com/legal/page/row/terms-of-service/vi-VN): cấm *"trích xuất hoặc thu thập tự động dữ liệu hoặc nội dung từ nền tảng — dù thực hiện thủ công hay bằng các công cụ tự động như bot — trừ khi chúng tôi đã cung cấp hoặc chấp thuận phương thức đó bằng văn bản"*. Điều khoản này loại trừ "Sản phẩm thương mại" (TikTok Shop có điều khoản riêng, chưa đọc được).
- **Kênh chính thức của Shopee:** Shopee Open Platform có API `v2.shop.get_shop_notification`, trả về thông báo trong Kênh Người Bán của shop (tiêu đề, nội dung, link, thời gian tạo; tối đa 50 tin mỗi lần). Muốn dùng phải có tài khoản nhà phát triển, tạo ứng dụng được Shopee duyệt, rồi chủ shop cấp quyền cho ứng dụng. Khóa ký yêu cầu phải nằm ở máy chủ (Cloudflare secret), không để ở trình duyệt.
- **Điều kiện Shopee Open Platform** (developer-guide/12, cập nhật 10/09/2026):
  - Loại "Shopee Seller" (Individual / Registered Business, chỉ phục vụ shop của mình) ở **VN chỉ dành cho Shop Yêu Thích hoặc Shopee Mall**, nên shop mới lập không đủ điều kiện.
  - Loại "Third-party Partner Platform (ISV)": doanh nghiệp có giấy phép, cung cấp dịch vụ cho người bán Shopee. App loại ERP System được gọi mọi API trừ Chat và Ads.
  - App mới chạy ở sandbox; bấm Go Live thì Shopee duyệt trong khoảng 24 giờ. Email đăng ký không đổi được.
- 20/12: người dùng chọn "Dùng API với shop mới". Shop mới không đủ điều kiện loại Seller, nên đã hỏi người dùng đi theo ISV (công ty fulfillment) hay dùng shop Yêu Thích/Mall sẵn có. Trước đó: người dùng muốn TikTok tự động và hỏi cách khác cho Shopee. Đã đề xuất: Shopee qua API chính thức; TikTok cần tìm kênh chính thức (TikTok Shop Partner API) hoặc xin chấp thuận bằng văn bản. Chờ người dùng quyết định.
- 20/12: người dùng chưa có công ty, giấy phép hay shop Yêu Thích/Mall, nên **chưa dùng được Open Platform**. Shopee không gửi thông báo chính sách qua email.
- **Đang thử Google Alerts (20/12 → 27/12/2026).** Google được điều khoản Shopee miễn trừ (công cụ tìm kiếm). Claude chỉ đọc nguồn cấp RSS của Google, không truy cập trang sàn. Người dùng đã tạo 3 cảnh báo, gửi về dạng nguồn cấp RSS:
  1. `site:banhang.shopee.vn/edu`
  2. `site:seller-vn.tiktok.com`
  3. `Shopee OR "TikTok Shop" chính sách người bán` (tin báo chí)
  - Link nguồn cấp **không ghi vào repo**. Chỉ người dùng và phiên Claude giữ.
  - 20/12: cả 3 nguồn cấp trả HTTP 200, đúng tên cảnh báo, chưa có mục nào. Điều này là bình thường vì cảnh báo chỉ báo kết quả mới sau khi tạo.
  - Hẹn kiểm tra giữa kỳ 23/12 và đánh giá 27/12. Khi đánh giá, nhờ người dùng tự xem các bài đã đăng trên Shopee Uni và TikTok Shop Academy để biết Google bỏ sót bài nào.
  - Đủ tốt thì bật phiên kiểm tra hằng ngày: Claude tóm tắt, người dùng duyệt trong chat, rồi mới đưa lên SOC. Chỉ đưa tóm tắt kèm link, không chép nguyên bài. Lúc đó phải thay dữ liệu minh họa bằng tệp dữ liệu thật.

## Dữ liệu thật (21/12/2026)
- Người dùng gửi link bài Shopee Uni 29014 "Bản tin Tết Dương lịch 2027" và đồng ý cho phiên mở máy chủ ảnh `down-vn.img.susercontent.com`. Claude đọc bài **một lần theo yêu cầu**, không đặt lịch đọc tự động.
- Người dùng duyệt ("có") đưa bài lên SOC.
- `lib/mock-data.ts` đã bị thay bằng `lib/live-data.ts`, gồm:
  - 1 thông báo.
  - 7 sự kiện lịch vận hành.
  - 3 nguồn: Shopee Uni nhập thủ công, Google Alerts, TikTok nhập thủ công.
- Bỏ dải "DỮ LIỆU MINH HỌA". Bỏ trung tâm phê duyệt minh họa, vì việc duyệt diễn ra trong chat; trang `/soc/phe-duyet/` chỉ còn lời giải thích và không có trong menu. Bỏ ô "Chờ duyệt" ở trang Tổng quan.
- Ngày "hôm nay" giờ lấy theo lúc đóng gói (giờ VN), nên mỗi lần cập nhật dữ liệu thì số "sắp tới" mới đổi.
- Ngày hiệu lực 28/12/2026 – 12/01/2027 là Claude tổng hợp từ các bảng của bản tin. Điều này đã ghi trong "Điểm chưa xác minh" của bài.
- 21/12: Google Alerts lúc sáng có 2 tin báo chí không liên quan (Dân trí: gian hàng bán hàng giả; 1thegioi: thuế hàng nhập giá rẻ). Đến 13h57 nguồn cấp lại trống, vì Google chỉ giữ tin mới gần đây.
- 23/12 09:07 (kiểm tra giữa kỳ): cả 3 nguồn cấp đọc được nhưng đều trống (0 mục). Vì nguồn cấp không giữ tin cũ lâu, trống lúc kiểm tra không chứng minh là không có tin giữa hai lần. Đánh giá cuối ngày 27/12.
- 27/12 09:07 (đánh giá sau 7 ngày): Shopee Uni 0 mục, tin báo chí 0 mục, TikTok 1 mục: "Liên kết Lark với Trung tâm nhà bán hàng" (https://seller-vn.tiktok.com/university/essay?knowledge_id=3902470204753671, Google không ghi ngày). Đây là bài hướng dẫn, không phải thông báo chính sách; chưa đọc nội dung, chưa đưa lên SOC.
  - Kết quả qua 4 lần đọc (sáng và chiều 21/12, 23/12, 27/12): chưa có thông báo chính sách nào của sàn. Chưa biết Google bỏ sót bao nhiêu bài, chờ người dùng xem bài đăng 20–27/12 trên hai trang.
  - Đề xuất, chờ người dùng quyết định: không bật phiên kiểm tra RSS hằng ngày; chuyển cảnh báo sang email và người dùng xem hai trang mỗi tuần rồi gửi link hoặc ảnh. Quyết xong thì sửa ghi chú nguồn Google Alerts trong `live-data.ts` (đang ghi "thử nghiệm 20/12 – 27/12", lần kiểm tra 21/12).

## Giao diện đồng bộ Kho HN (22/12/2026) – bước 0 của kế hoạch cải tiến giao diện

- Người dùng duyệt kế hoạch có hình minh họa, yêu cầu "cần đồng bộ với giao diện kho".
- Đã làm: dùng đúng biến màu của Kho HN (sáng + tối), phông Nunito, menu nút tròn thay thanh bên trái, thẻ bo 20 px, nút "Giao diện" sáng/tối dùng chung khóa `kho-theme` với Kho HN. Nút "← Về Kho HN" ở góc phải trên.
- Cách làm: `soc/app/globals.css` ánh xạ tên màu Tailwind cũ (slate, teal, amber, red, emerald…) sang biến Kho HN, nên các trang tự đổi màu mà không phải sửa từng thành phần.
- Không sửa web Kho HN. Kiểm thử: 34/34 trong máy và trên web thật.
- Bước 1 đã xong (63459cb): bỏ chữ "quản trị viên", ẩn danh mục 0 bài, ghi lại ngày đã chọn theo ngày/tháng/năm, gộp ô "Phát hiện" và "Thu thập" khi trùng giờ. Kiểm thử 38/38 trên web thật.
- Nhãn hiệu lực (b31f3bf): tự đổi theo ngày xem, giờ Việt Nam: Sắp hiệu lực, Đang hiệu lực, Hết hiệu lực; không có ngày thì "Hiệu lực: chưa xác minh". Tính ở `soc/lib/effect.ts`, chạy trên trình duyệt. Bộ lọc Trạng thái ở Tra cứu dùng cùng cách tính.
- Bước 2 đã xong (b31f3bf): `CARRIER_SCHEDULES` (2 bảng, 10 hãng) và `DEADLINE_TABLES` (4 bảng) trong `soc/lib/live-data.ts`. Kiểm thử đối chiếu từng ô: `soc/tests/unit/tables.test.ts`. Chưa hiển thị trên web, dùng ở bước 3, 5, 6.
- Bước 3 đã xong (2fdf395): trang Lịch vận hành có 3 cách xem: bảng hãng vận chuyển × ngày (mặc định), danh sách, lịch tháng. Có khung "Cần nhớ cho kho" (`REMINDERS` trong `live-data.ts`). Điện thoại dùng ký hiệu ✕ △ ✓. Mỗi sự kiện cần thêm `short_title` để hiện trong ô lịch.
- Bước 4 đã xong (628f3fc): Tổng quan có lịch 14 ngày tới (người dùng chọn 14), thẻ đếm ngược, thông báo mới và nguồn dữ liệu dạng gọn. Điện thoại hiện danh sách việc sắp tới thay cho lịch. Khi thêm sự kiện mới: `day_labels` là nhãn riêng từng ngày trong ô lịch, `countdown` là thẻ đếm ngược; không có `countdown` thì sự kiện không có thẻ. Số liệu tính theo ngày xem trong `lib/overview.ts`.
- Bước 5 đã xong (a187bcb): trang chi tiết có bảng thật thay cho gạch đầu dòng, mục lục, mục thu gọn được (3 mục đầu mở sẵn), mở thẳng được link `#muc-5`. Khi thêm bài mới: chia `content` thành các mục "1. …", "2. …" cách nhau một dòng trống, ghi `toc` (tên gọn từng mục), gắn bảng vào mục bằng `section`. Mục có bảng thì bảng thay phần chữ, nên phải có kiểm thử đối chiếu bảng với phần chữ. `effective_is_derived` là khoảng hiệu lực do tổng hợp, hiện dấu *.
- Bước 6 đã xong (6e8bb3c): bản in A4 2 trang (người dùng chọn 2) ở `/soc/lich-van-hanh/in/<mã bài>/`, có nút "Bản in A4" ở trang Lịch vận hành. Chỉ bài có lịch hãng vận chuyển mới có bản in. Khi thêm bài mới: ghi `print_notes` cho phần "Mốc khác" (có kiểm thử đối chiếu giờ, ngày với nội dung bài). Kiểm thử báo lỗi nếu bản in quá 2 trang hoặc bị cắt chữ.
- **Kế hoạch làm lại giao diện (bước 0–6) đã xong hết.** Không tự làm thêm khi người dùng chưa yêu cầu.

## Lệnh chạy dự án
```bash
npm install          # cài thư viện (lần đầu)
npm run dev          # chạy thử tại http://localhost:3000/soc/
npm run check        # kiểm tra, đóng gói, chép sang ../public/soc/, kiểm thử
npm start            # chạy bản ../public/soc/ qua bộ định tuyến Kho HN tại http://localhost:3000/soc/
```

## Agent tìm mỗi sáng (bật 28/12/2026)
- Người dùng dặn: agent tự tìm và cập nhật thông tin **vận chuyển** của 2 sàn, không làm email; chỉ lấy thông báo của Shopee và TikTok Shop. Người dùng chọn "Đưa lên và bật agent".
- Lịch chạy: 8h41 mỗi sáng (giờ VN), mã `trig_012QNN7M8L7a1jn1BQZjC5i5`, chạy trong phiên Claude đang phụ trách SOC. Muốn dừng thì tắt lịch này.
- Cách tìm: công cụ tìm kiếm và trang đăng lại (`www.bigseller.com`). Không mở trang Shopee/TikTok. Có tin mới thì làm nháp, người dùng duyệt trong chat rồi mới đưa lên.
- Mỗi sáng xem thêm `https://www.bigseller.com/sitemap.xml` (bài blog có số lớn hơn lần trước; đến 30/12/2026 là 5264), vì công cụ tìm kiếm chậm hơn: bài 5259 đăng 29/12 mà sáng 30/12 tìm kiếm chưa thấy.
- Bài tổng hợp lịch do từng hãng vận chuyển tự công bố: không đưa lên web, không hỏi lại (người dùng quyết định 30/12/2026). Chỉ lấy lịch hãng nằm trong thông báo của chính Shopee hoặc TikTok Shop.
- Bài lấy từ trang đăng lại phải ghi "Chưa có link bài gốc" trong điểm chưa xác minh (có kiểm thử). Nút nguồn tự đổi thành "Mở bài đăng lại".
- Google Alerts: đã thôi dùng, thay bằng agent. Ba cảnh báo trong tài khoản Google của người dùng vẫn còn, xóa được.
- Thẻ đếm ngược ở Tổng quan: việc sắp tới đứng trước việc đang diễn ra, để hạn khiếu nại hàng hoàn 02/01 không bị đẩy khỏi 4 thẻ.

Đã báo người dùng:
| Ngày báo | Sàn | Thông báo | Kết quả |
|---|---|---|---|
| 28/12/2026 | TikTok Shop | Gia hạn thời gian xử lý đơn hàng Tết Dương lịch 2027 | Đã đưa lên web (f0b18d8) |
| 28/12/2026 | Shopee | Kênh Hỏa Tốc: hạn bàn giao 3 tiếng từ 30/11/2026 (theo kết quả tìm kiếm, chưa đọc bài) | Mới nhắc, chưa đưa lên |
| 28/12/2026 | TikTok Shop | Phí vận chuyển trả hàng thay đổi từ 07/12/2026 (theo kết quả tìm kiếm, chưa đọc bài) | Mới nhắc, chưa đưa lên |
| 30/12/2026 | TikTok Shop | Bài BigSeller 5259 "Lịch vận chuyển TikTok Shop Tết Dương lịch 2027" (29/12): tổng hợp lịch do từng hãng tự công bố, **không phải thông báo của TikTok Shop** | Người dùng chọn "Không thêm" |
