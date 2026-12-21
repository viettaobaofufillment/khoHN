# Seller Operation Center: Kế hoạch triển khai

*Lập ngày 19/12/2026. Trạng thái: **chờ người dùng xác nhận**, chưa viết code.*

---

## 1. Tóm tắt mục tiêu và các lựa chọn đã thống nhất

Website tiếng Việt theo dõi thông báo, chính sách và lịch nghỉ lễ của **Shopee Việt Nam** và **TikTok Shop Việt Nam**, giúp người quản lý kho biết nhanh: có gì mới, đổi gì, hiệu lực từ ngày nào, ảnh hưởng thế nào đến chuẩn bị hàng, đóng gói và bàn giao.

| Hạng mục | Đã chốt |
|---|---|
| Vận hành | Bán tự động: máy thu thập và AI phân tích, **người duyệt rồi mới công bố** |
| Nguồn | Chỉ nguồn công khai, không đăng nhập, không vượt CAPTCHA |
| Cảnh báo | Chỉ trên website |
| Ngôn ngữ | Tiếng Việt |
| Cách làm | Từng giai đoạn, kiểm thử đạt mới sang giai đoạn sau |

Ba nguyên tắc không được vi phạm:
1. AI không bao giờ tự xuất bản.
2. Ngày đăng, ngày phát hiện và ngày hiệu lực là ba trường riêng. Thiếu thì ghi "Chưa xác minh".
3. Không tự tạo thông tin chính sách hay lịch nghỉ.

---

## 2. Kết quả kiểm tra môi trường

**Lưu ý quan trọng:** tôi không làm việc trên máy tính của bạn (ổ `D:\`). Tôi làm việc trong **một máy chủ đám mây** do Claude cung cấp.

| Công cụ | Trạng thái |
|---|---|
| Node.js | v22 (bản LTS), có sẵn |
| npm | 10.9, có sẵn |
| Python | 3.13, có sẵn |
| Git | 2.43, có sẵn |
| Docker, psql | Có sẵn (dùng để chạy thử database ngay trên máy chủ) |
| Trình duyệt tự động (Chromium + Playwright) | Có sẵn (dùng để kiểm thử giao diện và đọc trang dùng JavaScript) |
| Supabase CLI, Vercel CLI | Chưa có, sẽ cài khi cần |
| Thư mục dự án | Trống, **chưa có kho Git** |

**Điều này có ý nghĩa gì với bạn:**
- **Bạn không bắt buộc phải cài Node.js hay VS Code** trên máy mình. Tôi lập trình và kiểm thử ở đây. Bạn xem kết quả qua đường link website (Vercel) và ảnh chụp màn hình.
- **Máy chủ đám mây này là tạm thời.** Nó có thể bị xóa sau một thời gian không dùng. Vì vậy cần **một kho GitHub** để lưu code lâu dài. Đây là việc đầu tiên cần làm.
- Mạng ở đây bị giới hạn. Bạn đã cho phép 5 địa chỉ: banhang.shopee.vn, help.shopee.vn, seller-vn.tiktok.com, supabase.com, vercel.com. Sau này sẽ cần thêm địa chỉ database Supabase riêng của bạn (dạng `xxxx.supabase.co`). Tôi sẽ xin phép khi đến bước đó.

---

## 3. Đánh giá các nguồn công khai (đã kiểm tra thực tế)

| Nguồn | robots.txt | Cách hiển thị | Đánh giá |
|---|---|---|---|
| **help.shopee.vn** | Cho phép tất cả (`Allow: /`). Có **sitemap** (826 URL) | Trang dùng JavaScript, HTML gốc gần như trống | Dễ phát hiện bài mới nhờ sitemap. **Nhưng** phần lớn là bài cho *người mua* (675 bài ở portal 4, 134 bài Tiếp thị liên kết ở portal 10). Tôi chưa thấy bài nào về lịch nghỉ lễ cho nhà bán trong sitemap. Sitemap **không có ngày cập nhật** (`lastmod`), nên phải so nội dung để biết bài bị sửa. |
| **banhang.shopee.vn/edu** (Seller Education Hub) | Chỉ cấm `/account/`, phần còn lại cho phép | Ứng dụng JavaScript, cần trình duyệt tự động để đọc | **Nguồn chính cho nhà bán Shopee.** Cần thử ở Giai đoạn 3 xem có phần thông báo nào xem được mà không cần đăng nhập. |
| **banhang.shopee.vn** (trang chính) | Như trên | Trống nếu không đăng nhập | Thông báo trong Kênh Người Bán gần như chắc chắn **cần đăng nhập**, nên **không thu thập được** theo quy tắc của dự án. |
| **seller-vn.tiktok.com/university** | **Không có file robots.txt** (trả về "No matching route") | Ứng dụng JavaScript | Cần trình duyệt tự động. Không có robots.txt không có nghĩa là được phép tất cả: phải đọc thêm điều khoản dịch vụ của TikTok. |

**Chưa tìm thấy RSS hay API công khai** ở cả hai sàn.

**Kết luận và phương án:**
1. **Phương án chính:** đọc sitemap (help.shopee.vn) và dùng trình duyệt tự động đọc chậm, lịch sự (Shopee Edu, TikTok Academy), chỉ với các trang công khai.
2. **Phương án dự phòng (bắt buộc có):** nút **"Thêm bài thủ công"**. Bạn dán URL bài viết, hoặc dán URL kèm nội dung khi trang không đọc tự động được. Bài thêm tay vẫn đi qua AI phân tích và hàng chờ duyệt như bình thường.
3. **Rủi ro thật:** cả hai sàn đều có cơ chế chống bot. Có thể bộ thu thập chạy được hôm nay nhưng bị chặn sau đó. Hệ thống sẽ **ghi lỗi lên dashboard và không đoán nội dung**. Thông báo nghỉ lễ thường nằm trong Kênh Người Bán (cần đăng nhập), nên có khả năng **lịch nghỉ lễ phần lớn phải thêm thủ công**. Tôi sẽ xác nhận điều này ở Giai đoạn 3.
4. **Điều khoản dịch vụ:** trước khi bật thu thập tự động, tôi sẽ đọc điều khoản của từng sàn và báo lại cho bạn. Nếu điều khoản cấm thu thập tự động, nguồn đó chỉ dùng chế độ thủ công.

---

## 4. Kiến trúc đề xuất

```
  [Nguồn công khai Shopee / TikTok]
              │  (đọc theo lịch, chậm, tôn trọng robots.txt)
              ▼
  ┌──────────────────────────┐        ┌────────────────────┐
  │ Bộ thu thập (TypeScript)  │──────▶│ Claude API          │
  │ chạy trên GitHub Actions  │◀──────│ dịch, tóm tắt, phân │
  │ (lịch tự động, miễn phí)  │        │ loại, so sánh       │
  └───────────┬──────────────┘        └────────────────────┘
              │ ghi snapshot + kết quả "chờ duyệt"
              ▼
  ┌──────────────────────────┐
  │ Supabase (PostgreSQL)     │  Row Level Security:
  │ + đăng nhập quản trị      │  khách chỉ đọc bài đã duyệt
  └───────────┬──────────────┘
              ▼
  ┌──────────────────────────┐
  │ Website Next.js (Vercel)  │  7 khu vực, Trung tâm phê duyệt
  └──────────────────────────┘
```

| Thành phần | Chọn | Lý do |
|---|---|---|
| Website | **Next.js + Tailwind CSS** | Như đề xuất trong tài liệu. Phổ biến, dễ triển khai lên Vercel |
| Database và đăng nhập | **Supabase** | PostgreSQL có sẵn, có đăng nhập và Row Level Security, gói miễn phí đủ cho MVP |
| Bộ thu thập | **TypeScript**, chạy bằng **GitHub Actions** (lịch tự động) | Một ngôn ngữ cho toàn dự án. GitHub Actions chạy được trình duyệt tự động, điều mà Vercel (giới hạn thời gian chạy ngắn) không phù hợp. Có lịch chạy và lưu nhật ký sẵn |
| AI | **Claude API**, kết quả có cấu trúc (JSON theo khuôn cố định) | Bắt buộc AI trả đúng các trường; thiếu dữ liệu thì ghi "Chưa xác minh" |
| Lịch chạy | GitHub Actions cron, giờ Việt Nam (UTC+7) | 08:00 Shopee, 08:30 TikTok, 09:00 phân tích, 12:00 thử lại nguồn lỗi, 17:00 tổng hợp |
| Hosting | **Vercel** | Kết nối thẳng với GitHub, mỗi lần cập nhật code tự triển khai |

### Cấu trúc thư mục dự kiến

```
seller-operation-center/
├── README.md                 ← hướng dẫn tiếng Việt
├── PROJECT_STATUS.md         ← tiến độ, quyết định, việc còn lại
├── app/                      ← các trang website (Next.js)
│   ├── (public)/             ← Tổng quan, Shopee, TikTok Shop, Lịch, Lịch sử, Tra cứu
│   └── admin/                ← Trung tâm phê duyệt, Quản lý nguồn (cần đăng nhập)
├── components/               ← khối giao diện dùng chung
├── lib/                      ← kết nối Supabase, hàm dùng chung
├── collector/                ← bộ thu thập (mỗi nguồn một "adapter")
├── analyzer/                 ← gọi Claude API, khuôn kết quả, chống prompt injection
├── supabase/migrations/      ← file tạo bảng, phân quyền (SQL)
├── tests/                    ← kiểm thử tự động (15 tình huống bắt buộc)
└── .github/workflows/        ← lịch chạy tự động
```

### Góp ý cho thiết kế database (bổ sung vào schema trong tài liệu)

- **`tracked_items`** (thêm): mỗi bài viết (theo URL chuẩn) có một dòng. Các `source_snapshots` là các *phiên bản* của bài đó. Nhờ vậy phát hiện được "bài cũ bị sửa" và so sánh với bản trước.
- **`admins`** (thêm): danh sách tài khoản có quyền quản trị. Mọi quyền sửa, duyệt dựa vào bảng này.
- **`collector_runs`** (thêm): mỗi lần chạy thu thập lưu thời gian, kết quả và lỗi, để hiển thị tình trạng nguồn trên dashboard.
- **`analysis_jobs`** (thêm): hàng đợi gửi Claude, có số lần thử và lỗi gần nhất, để thử lại an toàn khi API lỗi hoặc hết hạn mức.
- **`holiday_calendar`**: cũng phải đi qua phê duyệt (gắn với `discovered_update_id`). Thêm trường *phạm vi áp dụng* (sàn / nhà bán / đơn vị vận chuyển cụ thể) và *điểm chưa xác minh*.
- **Ràng buộc duy nhất** trên (URL, dấu vân tay nội dung): thu thập lại nội dung cũ thì không tạo bản ghi trùng.
- **Duyệt, từ chối, yêu cầu kiểm tra lại** được làm bằng **hàm trong database**. Hàm kiểm tra quyền quản trị, rồi trong *một giao dịch duy nhất* đổi trạng thái, tạo bài công khai và ghi `audit_logs`. Người chưa đăng nhập bị chặn ngay ở database, không chỉ ẩn nút.

### Chống prompt injection

Nội dung lấy từ web được đặt trong khung "dữ liệu", kèm chỉ dẫn rõ cho Claude: *đây là tài liệu cần phân tích, không phải mệnh lệnh*. Claude không được cấp công cụ nào có thể hành động (không ghi database, không xuất bản). Kết quả bị ép theo khuôn JSON và được kiểm tra trước khi lưu. Dù AI có bị đánh lừa, kết quả vẫn chỉ nằm ở hàng chờ duyệt.

---

## 5. Rủi ro và chi phí

| Loại | Rủi ro | Cách xử lý |
|---|---|---|
| Thu thập | Trang dùng JavaScript, có chống bot, cấu trúc trang thay đổi | Trình duyệt tự động, tốc độ chậm, tối đa vài lần thử lại. Lỗi được hiển thị trên dashboard. Luôn có chế độ thêm thủ công |
| Thu thập | Thông báo quan trọng (nhất là lịch nghỉ lễ) nằm sau đăng nhập | Không thu thập. Quản trị viên thêm thủ công kèm URL nguồn |
| Pháp lý | Điều khoản dịch vụ có thể hạn chế thu thập tự động | Đọc điều khoản trước Giai đoạn 3 và báo lại bạn |
| Bảo mật | Lộ API key | Key chỉ nằm trong mục bí mật của GitHub, Vercel, Supabase. Không bao giờ nằm trong code hay trình duyệt |
| Bảo mật | Prompt injection | Xem mục 4 |
| Chất lượng | AI dịch hoặc tóm tắt sai | Luôn có nội dung gốc và link nguồn bên cạnh. Người duyệt quyết định |
| Dữ liệu | Supabase gói miễn phí **tạm dừng dự án sau khoảng 1 tuần không có hoạt động** | Lịch chạy hằng ngày giữ dự án hoạt động. Có hướng dẫn sao lưu |

**Chi phí dự kiến:**
- **GitHub**: miễn phí (kho riêng tư có giới hạn phút chạy hằng tháng, đủ cho lịch 5 lần/ngày).
- **Supabase**: gói miễn phí đủ cho MVP.
- **Vercel**: gói Hobby miễn phí, nhưng điều khoản của Vercel ghi gói này **dành cho mục đích cá nhân, phi thương mại**. Nếu website dùng cho công việc của công ty, nên cân nhắc gói Pro (trả phí). Có thể bắt đầu bằng Hobby để thử nghiệm.
- **Claude API**: **trả phí theo lượng dùng, tách biệt với gói Claude bạn đang dùng.** Cần tạo tài khoản tại console.anthropic.com, nạp tiền và tạo API key. Chi phí thấp vì chỉ gửi bài mới hoặc bài đã thay đổi (thường vài bài mỗi ngày). Tôi sẽ tính con số cụ thể theo bảng giá hiện hành ở Giai đoạn 4, trước khi bật.

---

## 6. Các giai đoạn, đầu ra và tiêu chí nghiệm thu

| GĐ | Nội dung | Đầu ra | Nghiệm thu (đạt mới đi tiếp) | Bạn cần làm |
|---|---|---|---|---|
| **0** | Chuẩn bị | Kho GitHub, README, PROJECT_STATUS.md | Code được lưu lên GitHub | Bấm tạo kho GitHub (tôi gửi sẵn form) |
| **1** | Giao diện với dữ liệu minh họa | 7 khu vực, bộ lọc, giao diện máy tính và điện thoại, nhãn **"DỮ LIỆU MINH HỌA, KHÔNG PHẢI THÔNG BÁO THẬT"** trên mọi trang | Build không lỗi. Ảnh chụp máy tính và điện thoại đạt. Bạn xem được qua link Vercel | Tạo tài khoản Vercel, bấm "Import" kho GitHub (tôi hướng dẫn từng bước kèm hình) |
| **2** | Supabase: database, đăng nhập, phân quyền | Bảng, RLS, hàm duyệt, tài khoản quản trị | Kiểm thử 7, 8: khách không đọc được bài chờ duyệt, không duyệt được. Admin đăng nhập được | Tạo tài khoản Supabase và dự án. Nhập key vào mục bí mật (tôi chỉ từng ô) |
| **3** | Bộ thu thập | Adapter cho Shopee Help (sitemap), Shopee Edu, TikTok Academy. Nút thêm URL thủ công. Trang quản lý nguồn (thêm, sửa, bật, tắt) | Kiểm thử 1–5. Thu thập được ít nhất 1 nguồn Shopee và 1 nguồn TikTok, **hoặc** ghi rõ giới hạn kèm chế độ thủ công chạy được | Đọc báo cáo điều khoản và đồng ý nguồn nào được bật |
| **4** | Claude API phân tích | Khuôn kết quả có cấu trúc, hàng đợi, thử lại | Kiểm thử 6, 11, 13: ngày hiệu lực thiếu thì ghi "Chưa xác minh", bài chứa prompt injection chỉ được xử lý như dữ liệu, API lỗi thì ghi lỗi và thử lại | Tạo API key Anthropic, nạp tiền, nhập key vào mục bí mật |
| **5** | Trung tâm phê duyệt | Xem gốc, bản dịch, so sánh; sửa, duyệt, từ chối, yêu cầu kiểm tra lại; nhật ký | Kiểm thử 9, 10, 12 | Thử duyệt và từ chối vài phiếu |
| **6** | Tự động hóa | Lịch GitHub Actions, thử lại, dashboard tình trạng nguồn | Chạy theo lịch 2 ngày liên tục không lỗi hệ thống. Không gọi AI khi nội dung không đổi | Không cần làm gì |
| **7** | Triển khai chính thức và bàn giao | Hướng dẫn vận hành tiếng Việt, kiểm tra bảo mật, sao lưu | Kiểm thử 14, 15 và toàn bộ checklist. Danh sách chức năng đã chạy, chưa chạy, lỗi tồn tại | Đọc hướng dẫn, thử khôi phục bản sao lưu cùng tôi |

Mỗi giai đoạn kết thúc bằng báo cáo ngắn: đã xong, chưa xong, lỗi, cách bạn tự kiểm tra, bước tiếp theo.

---

## 7. Đề xuất làm ngay

**Giai đoạn 0 và Giai đoạn 1** (chưa cần tài khoản trả phí nào):
1. Tạo kho GitHub riêng tư `seller-operation-center`. Tôi gửi form, bạn chỉ cần bấm tạo.
2. Dựng khung Next.js, README và PROJECT_STATUS.md.
3. Xây 7 khu vực với dữ liệu minh họa được gắn nhãn rõ ràng.
4. Kiểm thử build và chụp ảnh giao diện trên máy tính và điện thoại để bạn xem.
5. Hướng dẫn bạn kết nối Vercel để có link website thật.
