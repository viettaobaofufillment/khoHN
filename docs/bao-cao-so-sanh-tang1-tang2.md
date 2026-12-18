# So sánh tầng 1 và tầng 2, kế hoạch thống nhất

Ngày lập: 18/12/2026

Nguồn dữ liệu:
- **Tầng 1:** file `Thong_ke_cong_viec_tuan_offline.html` (bản offline, xuất ngày 18/12/2026).
- **Tầng 2:** trang ZYVN-HN2 đang chạy tại khohn.pages.dev/hn2/ (dữ liệu trong `data/hn2/`).

## 1. Tóm tắt

- **Hai tầng là hai ứng dụng khác nhau.** Chúng chỉ trùng ở 2 việc: **ghi lỗi nhân viên** và **ghi hỗ trợ**.
- **Tầng 1 có thêm:** bảng **vị trí đứng theo ngày** (bàn, máy, nhặt hàng, quấn bỉm) và thống kê luân chuyển vị trí.
- **Tầng 2 có thêm:** **chấm công/giờ làm**, **tự xếp lịch tuần**, **quét ảnh bằng AI** và **góp ý**.
- **Nhân viên dùng chung nhiều.** 14 trong 28 người có tên trên bảng vị trí tầng 1 cũng có trong danh sách tầng 2. Tầng 2 còn có bộ phận "Vận Đơn Tầng 1" trong phần hỗ trợ.
  - Vì vậy hai tầng **phải dùng chung một cách viết tên** thì mới cộng giờ và lỗi chéo tầng được.
- **Tên đang viết theo 3 kiểu khác nhau:**
  - Tên đầy đủ: "Đinh Bích Ngọc".
  - Tên rút gọn trên bảng vị trí tầng 1: "Bích Ngọc".
  - Tên kèm hậu tố " TV" ở tầng 2: "Vũ Đức Mạnh TV".
  - Đây là việc cần xử lý đầu tiên.

## 2. Dữ liệu hiện có

| | Tầng 1 | Tầng 2 |
|---|---|---|
| Lỗi nhân viên | 32 lỗi, 01–17/12/2026, 11 người | 39 lỗi, 01/10–14/12/2026, 16 tên |
| Hỗ trợ | 0 lượt (chưa dùng) | 38 lượt (17 lượt sang "Vận Đơn Tầng 1") |
| Vị trí theo ngày | 17 ngày, 309 lượt phân công | Không có bảng riêng; ghi chữ tự do trong chấm công (`posAM`/`posPM`) |
| Chấm công / giờ làm | Không có | 181 dòng, 16/10–13/12/2026 |
| Lịch tuần tự động | Không có | 4 tuần |
| Cấu hình | Viết cố định trong mã | 3 bản ghi (loại lỗi, bộ phận, quy tắc xếp lịch và danh sách 10 nhân viên) |
| Góp ý | Không có | 0 |

## 3. Giống và khác theo từng phần

### 3.1 Ghi lỗi nhân viên (cả hai tầng đều có)

**Giống nhau:**
- Ghi theo ngày, mỗi dòng gồm tên, loại lỗi và số lần.
- Có thêm loại lỗi mới bằng tay.
- Lỗi nhặt hoặc đóng gói sai thì ghi kèm mã vận đơn.

**Khác nhau:**

| Trường | Tầng 1 | Tầng 2 |
|---|---|---|
| Loại lỗi | `type` | `error` |
| Mã vận đơn | `order`: **1 mã** trên mỗi dòng | `orders`: **danh sách mã** trên một dòng |
| ID khách | `cid` (ví dụ 8030, 8027) | Không có |
| Ghi chú | `note` | Không có |
| Thời điểm tạo/sửa | Không có | `createdAt`, `updatedAt` |

**Danh sách loại lỗi:**
- Có ở cả hai tầng: đi muộn, đổi lịch, nghỉ đột xuất.
- Chỉ tầng 1: nhặt hàng sai, đóng gói sai, nghỉ ốm, không chấm vân tay.
- Chỉ tầng 2: nghỉ ốm không có ảnh xác nhận, hàng có trên kệ nhưng không nhặt được, Nghỉ không theo lịch.

**Cần làm sạch ở tầng 1:** có 1 lỗi ghi mã vận đơn vào ô loại lỗi ("dồn nhầm hàng của 2 lệnh khác nhau 587640456636237809").

**Báo cáo:** tầng 1 tổng hợp theo nhân viên, theo loại lỗi và chi tiết, chọn được khoảng ngày bất kỳ và xuất Excel. Tầng 2 tổng hợp theo tuần.

### 3.2 Hỗ trợ bộ phận khác (cả hai tầng đều có)

| Trường | Tầng 1 | Tầng 2 |
|---|---|---|
| Nội dung | Ngày, tên, bộ phận, số giờ, ghi chú | Ngày, tên, bộ phận, **giờ bắt đầu/kết thúc**, ca, số giờ |
| Dữ liệu | 0 lượt | 38 lượt |

- **Liên quan chéo tầng:** khi người tầng 2 sang tầng 1, tầng 2 ghi một lượt hỗ trợ "Vận Đơn Tầng 1". Còn tầng 1 đánh dấu **HT** (hỗ trợ) cho người đó trên bảng vị trí.
- **Hai nơi ghi lệch nhau.** Tầng 1 có 29 lượt HT nhưng chỉ 10 lượt khớp ngày và tên với tầng 2.
  - Ví dụ ngày 07/12: tầng 1 đánh dấu 5 người HT, tầng 2 chỉ ghi Hữu Nguyên.
- **Tầng 2 có lỗi giờ.** Một số lượt có giờ kết thúc "00:00" hoặc để trống, nhưng số giờ vẫn được tính.

### 3.3 Chỉ tầng 1 có: bảng vị trí theo ngày

- **16 vị trí cố định:**
  - Quấn bỉm đầu giờ, Cửa phát 1, Hành lang – Quấn bỉm.
  - Bàn B1, B3, B5, B7, B8, B9, B11, B13.
  - Máy M2, M4, M6.
  - Đơn bộ, Nhặt hàng.
- **Mỗi lượt ghi:** tên, buổi (S = sáng, C = chiều, để trống = cả ngày), dấu HT, ghi chú.
- **Cách đếm:** cả ngày = 1 lần, nửa buổi = 0,5 lần.
  - Thống kê gộp theo Đứng bàn, Đứng máy, Đi nhặt, Phát hàng, Đơn bộ.
  - Ô tô hồng khi một việc chiếm từ 60% trở lên, tức là người đó ít được luân chuyển.
- **Dữ liệu lỗi:** có 4 lượt ghi vị trí "(chưa rõ)".
- **So với tầng 2:** tầng 2 có thông tin gần giống trong chấm công (`posAM`/`posPM`) và lịch tuần. Nhưng đó là chữ tự do ("Bàn 12, 5 · Đóng gói", "Bàn 5, Bàn 9 - Đóng gói"), không thống kê được.

### 3.4 Chỉ tầng 2 có

- **Lịch công:** giờ làm từng người từng ngày, tổng hợp tháng, quét ảnh chấm công bằng AI.
- **Xếp lịch tuần:** tự sắp bàn theo quy tắc. Ví dụ: bàn 4 và 5 đi kèm bàn khác; sáng đóng gói thì chiều nhặt hàng.
- **Góp ý cải tiến.**

### 3.5 Kỹ thuật

| | Tầng 1 | Tầng 2 |
|---|---|---|
| Nơi lưu dữ liệu | Bảng `errors`, `support`, `posdays`. Mất kết nối thì lưu trên trình duyệt | Bảng `chamcong`, `lichtuan`, `loi`, `hotro`, `gopy`, `cauhinh` |
| Xuất Excel | Thư viện ExcelJS (nhiều sheet, có định dạng) | Thư viện xlsx |
| Giao diện | Tông pastel, font Nunito | Kiểu riêng của tầng 2 |
| Sao lưu | Nút tải file .json, nhập lại từ Excel | Không có nút sao lưu |

**Có chạy được trên web hiện tại không:** mã tầng 1 dùng cùng cách lưu với tầng 2, nên chạy được mà gần như không phải sửa. Chỉ cần thêm 3 tên bảng `errors`, `support`, `posdays` vào danh sách cho phép trên máy chủ.

## 4. Kế hoạch thống nhất

### Bước 1 — Đưa tầng 1 lên web như hiện tại (làm ngay, ít rủi ro)
1. Đặt mã tầng 1 vào `public/hn1/index.html`.
   - Thêm dòng nạp `kho-runtime.js` (giống tầng 2) để có ô chọn tầng.
   - Bỏ khối dữ liệu mẫu nhúng trong file, vì dữ liệu sẽ nằm trên máy chủ.
2. Máy chủ: cho phép thêm 3 bảng `errors`, `support`, `posdays`.
3. Nạp dữ liệu: 32 lỗi và 17 ngày vị trí vào `data/hn1/`, rồi đẩy vào D1 với nhãn `hn1`.
4. Thêm "ZYVN-HN1" vào ô chọn tầng (`tang.json`).
5. Kiểm tra: số lỗi, số ngày vị trí và báo cáo vị trí khớp với bản offline; ghi thử trên tầng 1 không ảnh hưởng tầng 2.

→ Kết quả: cả hai tầng dùng chung một địa chỉ, chuyển qua lại bằng ô chọn. Dữ liệu vẫn tách riêng, mỗi tầng giữ giao diện quen thuộc.

### Bước 2 — Thống nhất tên nhân viên (cần bạn duyệt danh sách)
1. Lập **một danh sách nhân viên chung** gồm tên đầy đủ, tầng chính, tên rút gọn và nhãn TV (thời vụ). Lưu thành một bản ghi cấu hình dùng chung cho cả hai tầng.
2. Tôi gửi bảng ghép tên để bạn xác nhận. Ví dụ:
   - "Bích Ngọc" → Đinh Bích Ngọc.
   - "Vũ Đức Mạnh TV" → Vũ Đức Mạnh (thời vụ).
   - "Nguyên Phúc Trường" → Nguyễn Phúc Trường (lỗi chính tả).
3. Sửa dữ liệu cũ theo bảng đã duyệt. Từ đó ô nhập tên ở cả hai tầng chỉ gợi ý tên trong danh sách.

### Bước 3 — Thống nhất lỗi và hỗ trợ theo một khuôn chung
- **Lỗi:** dùng một khuôn cho cả hai tầng:
  - Trường: `date, name, error, count, orders[], cid, note, createdAt`.
  - Tầng 1: đổi `type` → `error`, `order` → `orders`.
  - Tầng 2: thêm ID khách và ghi chú.
  - Danh sách loại lỗi: gộp lại thành một danh sách chung để bạn duyệt. Gộp các loại trùng nghĩa, ví dụ "nghỉ ốm" và "nghỉ ốm không có ảnh xác nhận".
- **Hỗ trợ:** dùng khuôn tầng 2 (có giờ bắt đầu/kết thúc). Thêm trường **"sang tầng"** để:
  - Một lượt người tầng 2 sang tầng 1 tự hiện dấu HT trên bảng vị trí tầng 1.
  - Hết cảnh ghi hai nơi rồi lệch nhau như 10/29 hiện nay.
- Sửa các lượt hỗ trợ có giờ kết thúc "00:00" hoặc để trống.

### Bước 4 — Gộp thành một ứng dụng chung (làm dần)
- Một bộ mã cho cả hai tầng. Mỗi tầng chỉ khác nhau ở cấu hình: danh sách vị trí, loại lỗi, bộ phận, và những phần được bật.
  - Tầng 1 bật: Lỗi, Hỗ trợ, Vị trí.
  - Tầng 2 bật: Lịch công, Xếp lịch, Lỗi, Thành tích.
- Bảng vị trí của tầng 1 có thể dùng cho tầng 2, thay cho chữ tự do trong `posAM`/`posPM`. Như vậy tầng 2 cũng thống kê được luân chuyển bàn.
- Báo cáo khoảng ngày và Excel nhiều sheet của tầng 1 có thể dùng cho cả hai tầng.
- Có thể thêm trang **tổng hợp cả kho**: lỗi và giờ hỗ trợ của mọi người trên cả hai tầng.

## 5. Cần bạn quyết định

1. **Tầng 1 có cần chấm công/giờ làm và xếp lịch tuần như tầng 2 không?** Hay chỉ cần lỗi, hỗ trợ và vị trí?
2. **Giao diện chung theo kiểu tầng nào?** Pastel của tầng 1 hay kiểu của tầng 2?
3. **Dữ liệu tầng 1 có đẩy công khai lên GitHub như tầng 2 không?** Repo đang công khai, dữ liệu có tên nhân viên, mã vận đơn và ID khách.
4. **Nhãn "TV" sau tên ở tầng 2 nghĩa là gì?** Tôi đang đoán là "thời vụ".

## 6. Rủi ro và cách tránh

- **Sửa tên trên dữ liệu cũ có thể ghép nhầm người.** Chỉ sửa theo bảng ghép tên bạn đã duyệt. Trước mỗi lần sửa đều sao lưu D1 (`wrangler d1 export`).
- **Đổi khuôn dữ liệu khi mọi người đang ghi.** Làm ngoài giờ, đổi máy chủ và trang cùng lúc. Bộ nhớ đệm có thể làm trang cũ còn hiện tối đa 5 phút.
- **Bản offline của tầng 1 vẫn lưu được trên trình duyệt từng máy.** Sau khi lên web, cần báo mọi người chỉ dùng địa chỉ web. Nếu không, dữ liệu sẽ bị tách giữa các máy.
