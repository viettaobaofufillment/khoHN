# Ghi chú giữa các phiên

Đọc file này trước khi làm. Đẩy commit xong thì thêm một mục vào phần **Nhật ký**, mục mới nhất ở dưới cùng.

## Hệ thống
- Web: https://khohn.pages.dev/hn1/ (tầng 1, ZYVN-HN1) và /hn2/ (tầng 2, ZYVN-HN2). Repo công khai, người dùng đã đồng ý đẩy dữ liệu nhân viên lên công khai.
- Cloudflare Pages project `khohn` (deploy dạng direct upload, không gắn Git) + D1 `kho-hn` (id 506d7933-f4a3-4005-90ae-beca3b65e45b), binding `AI` (Workers AI).
- Trang tĩnh lấy từ GitHub raw, nhánh `claude/adoring-pascal-k6jx2b`, thư mục `public/`, cache khoảng 5 phút. **Sửa `public/` thì chỉ cần git push.** Sửa `functions/` thì phải deploy lại Cloudflare: build `npx wrangler pages functions build --outfile=… --minify`, rồi POST deployment kèm `_worker.bundle` và `_routes.json`. Direct upload không bấm retry được.
- API: `/api/<tầng>/db/<bảng>[/<id>]` (GET/PUT/PATCH/DELETE), không cần mật khẩu. Các bảng được phép nằm trong `COLS` của `functions/api/[[path]].js`: chamcong, lichtuan, loi, hotro, gopy, cauhinh, posdays, suco, vattu. Thêm bảng mới thì phải thêm vào `COLS` và deploy lại.
- Một trang chung cho cả 2 tầng: `public/app/index.html`. Phần chỉ có ở một tầng thì đánh dấu `data-floor="hn1|hn2"`. Mỗi tab là một khối `<script>` IIFE riêng.
- Đọc ảnh: dùng Claude nếu có `ANTHROPIC_API_KEY`, không thì Workers AI `@cf/google/gemma-4-26b-a4b-it` (miễn phí 10.000 Neurons/ngày).

## Quy ước dữ liệu
- chamcong (Lịch công): id `<slug tên ≤48>-<hash tên base36>_<yyyymmdd>`, các trường {date, name, hours, posAM, posPM}. Cả ngày 8 giờ; sáng ca HC 4,25 (Ca 1 4,75 · Ca 2 3,25); chiều 5,25. **Ngày công: từ 5,25 giờ trở xuống là 0,5 công, 0 giờ là 0.**
- Tầng 1 dùng tên đầy đủ trong Lịch công. Lịch vị trí (posdays) dùng tên ngắn ("Thùy Trang").
- loi: id `<yyyymmdd>_<slug tên>-<hash>_<slug lỗi>-<hash>`. Lỗi nhặt hàng sai / đóng gói sai kèm mã đơn thì tự thêm dòng vào `suco`, gộp theo mã đơn.
- hotro (Đóng góp), vattu (phiếu vật tư: tầng 1 hệ thống BEST, tầng 2 MABANG).

## Quy tắc người dùng đã dặn
- Nửa ngày tính 0,5 công.
- Nguyễn Thị Tố Như làm chiều thì tính 14h–19h, tức 4,75 giờ (người dùng sẽ báo nếu đổi).
- Ghi lỗi **nghỉ đột xuất** thì ngày đó không tính giờ (Lịch công về 0, lưu giờ cũ ở `hoursBefore`; xóa lỗi thì trả lại).
- File hiệu suất công ty: người có bộ phận hồ sơ khác bộ phận công việc thì tính là đi hỗ trợ. Không tính Văn phòng và Tạp vụ.
  - **Hàng hoàn thuộc Nhập xuất.** "Nhận hàng hoàn" (thường trên hệ thống APP) là việc được giao, không tính hỗ trợ.
  - Hệ thống BEST = tầng 1, MABANG = tầng 2, APP tính theo tầng của người đó.
  - Ngưỡng dưới 20 đơn (đơn xuất kho của khách) chỉ áp cho việc Vận đơn. Vận đơn sang Nhập xuất / hàng hoàn thì lượt nào cũng tính, kể cả rất ngắn.
  - Nguyễn Quang Thắng là người hàng hoàn, chuyển sang Vận đơn từ 13/12 (quy tắc trong `HS_MOVES`).
- Văn phòng (Bùi Thu Giang, Nguyễn Thị Hường, Đào Bá Dương…) chỉ trực hoặc xử lý ngoài, không tính là nhân viên vận đơn.
- **"TV" sau tên = thời vụ** (loại hợp đồng), không phải một phần của tên.
- Ảnh lịch tuần tầng 1: vạch màu = làm cả ngày theo ca thường; "sáng"/"chiều" = nửa ngày; xám = nghỉ (không ghi); "—" = chưa có lịch (không ghi). Hàng Trực không nhập vào Lịch công.

## Nhật ký
- **18/12 06:38–07:48** (39ad299 → fe10a7f): chuyển artifact sang repo; Cloudflare Pages + D1; bỏ mật khẩu nhóm; tách 2 tầng, gộp thành một trang chung (theme pastel của tầng 1, tab của tầng 2, "Thành tích" đổi thành "Đóng góp"); thêm chế độ tối.
- **18/12 08:22** (6653f80): đọc ảnh miễn phí bằng Workers AI. Đã deploy functions.
- **18/12 08:37** (18c73b7): Đóng góp có thêm "Nhập file hiệu suất". Chưa nhập dữ liệu thật; người dùng tự chọn file rồi lưu.
- **18/12 08:33** (5a87acf, phiên khác): tầng 2, tổng hợp số buổi đóng đơn đôi / đơn nhiều trong tab Lịch công.
- **18/12 08:44** (11bb4e9): bảng sự cố nhặt/đóng sai (tab Lỗi) và tab Vật tư tiêu hao. Đã deploy functions (thêm suco, vattu).
- **18/12 08:50–08:52** (0af1726, 9703770, merge 3b86ced): nửa ngày tính 0,5 công; bảng sự cố gộp theo mã đơn; nghỉ đột xuất thì không tính giờ.
  - Dữ liệu sửa trực tiếp trên web (tầng 1):
    - Lịch công 07–20/12 theo ảnh (167 ngày); Tố Như chiều 4,75 giờ.
    - Nghỉ đột xuất 07/12 (Phương, Tố Như) và 10/12 (Thái Anh) về 0 giờ.
    - suco: 11 dòng từ ảnh đóng sai; xóa 4 dòng trùng ngày 09/12 và dòng "KH 8030".
  - Còn dở: dòng ảnh không có ngày/mã (14000, SPXVN06340160584C) chưa nhập. Chưa chắc Hiếu ("Sáng") và Quý ("Chiều") làm cả ngày hay nửa ngày; đang tính vạch màu là cả ngày.
- **18/12 ~09:10** (commit thêm CLAUDE.md và file ghi chú này): thêm quy tắc ghi chú sau mỗi lần đẩy commit.
  - Dữ liệu sửa trên web (tầng 1): Lịch công tuần 30/11–06/12 theo ảnh. Ghi 79 ngày, xóa 2 ngày mà ảnh ghi nghỉ (Lê Huyền Trang 05/12, Nguyễn Thị Thanh Tâm 04/12).
  - Thanh Tâm CN 06/12 có cả T1 và T2: tính cả ngày 8 giờ.
  - Không đụng đến Đào Bá Dương (văn phòng; Lịch công đang có 8 giờ cả 7 ngày, không rõ nguồn).
  - Khiêm chưa có lịch nên chưa ghi.
- **18/12 ~09:30** (1f3fb56): nghỉ đột xuất áp dụng cho cả 2 tầng, tính ngay khi hiển thị.
  - Lịch công (tổng hợp tháng, xem ngày, xuất Excel) và Đóng góp (giờ làm trong ngày) tự đọc tab Lỗi của khoảng ngày đang xem. Ai có lỗi "nghỉ đột xuất" ngày nào thì ngày đó tính 0 giờ, 0 công, có nhãn "nghỉ đột xuất".
  - Không phụ thuộc thứ tự nhập (quét ảnh sau khi ghi lỗi vẫn tính 0). Khớp tên bỏ qua hoa/thường và chữ "TV" ở cuối.
  - Giờ gốc vẫn giữ trong chamcong; xóa lỗi thì công tự quay lại.
  - Không sửa dữ liệu trên web.
- **18/12 ~09:45** (3df9fc0): bỏ chữ "TV" (thời vụ) khỏi tên.
  - Tab Lỗi, Đóng góp, Lịch công gộp "X TV" với "X" khi hiển thị và tổng hợp. Ghi mới tự bỏ "TV".
  - Không sửa dữ liệu cũ: tầng 2 vẫn còn 26 lượt lỗi và 1 dòng Lịch công (Ngô Thị Dung) lưu tên có "TV".
  - Việc dở: gộp hẳn dữ liệu cũ (đổi tên, cộng dồn lượt trùng). Script mẫu ở phiên này, chưa chạy vì cần người dùng đồng ý.
- **18/12 ~10:10** (afd7bb4): sửa phần nhập file hiệu suất theo file đầy đủ hieu-suat-2026-12-01-2026-12-17.xlsx (có BEST, MABANG, APP; có Vận đơn, Nhập xuất, Hàng hoàn).
  - Thử với file đó: tầng 1 ra 24 lượt / 15 người; tầng 2 ra 33 lượt / 18 người (nhiều lượt tầng 2 đã ghi tay nên tự bỏ tick).
  - Chưa lưu gì lên web; người dùng tự chọn file và lưu.
  - Lưu ý: người tầng 2 (Lê Thị Thương, Lê Thị Bảo Thy) làm Nhập xuất trên BEST sẽ hiện ở trang tầng 1. Việc Vận đơn khác tầng (người tầng 2 làm Vận đơn BEST) chưa được tính là hỗ trợ vì cùng bộ phận.
- **18/12 ~10:30** (chỉ ghi chú): lưu thẳng lên web tầng 1, bảng hotro, 9 lượt từ file hiệu suất đầy đủ, theo danh sách người dùng chọn. id dạng `hs_<ngày>_<tên>-<hash>_<bộ phận>`, src "hieu-suat".
  - Hỗ trợ "Nhập Xuất": Ngô Tiến Anh 05/12 1,94h; Thùy Dương 04/12 1,06h; Minh Phương 04/12 0,73h; Tố Như 04/12 0,25h.
  - Hỗ trợ "Nhập Xuất- Trả hàng hoàn": Duy Hiếu 12/12 2,05h; Ngọc Huyền 12/12 1,77h; Huyền Trang 12/12 1,5h; Tố Như 03/12 0,73h và 04/12 0,34h.
  - Tạo cauhinh/hotro của tầng 1 với 2 bộ phận trên.
  - Chưa lưu (người dùng không chọn): 6 người Nhập Xuất → Vận Đơn Tầng 1 (Trang, Kiên, Thắng, Khiêm, Chính, Hoài Nam); Lê Thị Thương, Lê Thị Bảo Thy (người tầng 2); Tiến Anh 04/12 (0 giờ).
- **19/12** — commit 4e8abcb: thêm **giờ tăng ca**.
  - chamcong có thêm trường `ot` (giờ) và `otNote`. Tăng ca tính riêng, không cộng vào ngày công hay tổng giờ.
  - Lịch công: cột "Tăng ca" ở trang ngày và tổng hợp tháng, ô nhập "Tăng ca (giờ)". Excel thêm cột Giờ tăng ca và Ghi chú tăng ca. saveRow giữ nguyên ot đã có nếu không nhập.
  - Đóng góp: hotro có `ot:true` thì hiện nhãn "tăng ca" và không trừ vào giờ ở bộ phận gốc.
  - Dữ liệu sửa trên web (tầng 1, 12/12): 3 lượt hotro "Nhập Xuất- Trả hàng hoàn" của Duy Hiếu 2,05, Ngọc Huyền 1,77, Huyền Trang 1,5 được đánh `ot:true`; chamcong cùng ngày ghi ot tương ứng.
  - Lưu ý: chamcong 12/12 của Duy Hiếu chỉ có 4,25 giờ (nửa ngày) mà vẫn có tăng ca. Chưa hỏi lại người dùng.
- **19/12** (chỉ sửa dữ liệu trên web): người dùng xác nhận Phùng Duy Hiếu làm cả ngày 12/12. Đã sửa chamcong tầng 1 từ 4,25 lên 8 giờ (giữ tăng ca 2,05) và hotro base thành 8. Ảnh lịch "Sáng" của Hiếu trước đây có thể bị đọc nhầm, nên kiểm tra các ngày khác nếu có nghi ngờ.
- **19/12** (không sửa gì): người dùng xác nhận các ngày khác của Duy Hiếu ghi nửa ngày (4,25 giờ) là đúng, giữ nguyên: 30/11, 01, 04, 05, 06, 07, 08, 11 và 13/12. Chỉ ngày 12/12 là cả ngày.
- **19/12** — commit 50ba7ec: tính cả **tăng ca ở chính Vận đơn**, theo người dùng: "tăng ca cho vận đơn thì cũng nên tính".
  - Nhập file hiệu suất (tab Đóng góp) có thêm bảng **Tăng ca**:
    - Lấy các dòng cột "Trong ca / tăng ca" = Tăng ca, ở mọi bộ phận, theo tầng như phần hỗ trợ, bỏ Văn phòng và Tạp vụ.
    - Cộng theo người và ngày, lưu vào `chamcong.ot`; `otNote` ghi "Tăng ca <bộ phận> Xh, …".
    - Người chưa có trên Lịch công ngày đó mặc định không chọn; nếu chọn thì sẽ tạo mới với giờ làm lấy từ baseHours.
  - Lượt hỗ trợ có phần tăng ca: lưu `otHours`, và `ot:true` nếu toàn bộ là tăng ca. Phần tăng ca không trừ vào giờ ở bộ phận gốc.
  - Dữ liệu sửa trên web (tầng 1): lưu tăng ca 69 lượt từ file 01–17/12 (tổng file 89 lượt / 99,15 giờ).
    - Hiếu 12/12 thành 2,5 giờ tăng ca (2,05 hàng hoàn + 0,45 vận đơn). Ngọc Huyền 12/12 thành 2 giờ.
    - 20 lượt không lưu vì người đó không có trên Lịch công tầng 1 ngày đó: người Nhập Xuất (Kiên, Thùy Trang, Thắng trước 13/12, Văn Nam, Chính, Khiêm), Vinh Quý 01/12, Phúc Trường 10/12, Thái Anh 13/12, Thắng 12–13/12, Bích Ngọc 06/12, Lê Thị Thương 06/12.
- **19/12** (chỉ sửa dữ liệu trên web): theo người dùng, lưu thêm tăng ca cho 3 người chưa có trên Lịch công. Tạo mới chamcong tầng 1, 8 giờ cộng tăng ca, src "hieu-suat"; lịch vị trí (posdays) cho thấy cả 3 làm cả ngày.
  - Phúc Trường 10/12: tăng ca 1 giờ.
  - Trần Thái Anh 13/12: tăng ca 0,5 giờ.
  - Đinh Bích Ngọc 06/12: tăng ca 1 giờ. Bích Ngọc (thời vụ) trước đó không có ngày nào trên Lịch công tầng 1. Theo file hiệu suất, chị ấy còn làm BEST các ngày 03, 04, 05, 08, 15, 17/12 nhưng chưa có trên Lịch công; chưa nhập.
  - 17 lượt còn lại không lưu, theo người dùng.
- **19/12** (chỉ sửa dữ liệu trên web): thêm 6 ngày Lịch công tầng 1 cho Đinh Bích Ngọc (thời vụ), theo file hiệu suất. Vị trí lấy từ posdays nếu có; src "hieu-suat".
  - 03/12: 4,25 giờ (posdays không có).
  - 04/12: 4,25 giờ, sáng M4.
  - 05/12: 8 giờ, Nhặt hàng.
  - 08/12, 15/12, 17/12: 4,25 giờ, sáng Nhặt hàng (posdays đánh dấu HT).
- **19/12** — commit 6304706, và nhập dữ liệu vào Đóng góp tầng 1.
  - Đã lưu 14 lượt hỗ trợ còn lại từ file 01–17/12:
    - Nhập Xuất → Vận Đơn Tầng 1: Đức Kiên 02, 12/12; Thùy Trang 07, 09, 10/12; Minh Chính 11, 13, 16/12; Quang Thắng 12/12; Hoài Nam 14/12; Mạnh Khiêm 17/12.
    - Vận Đơn → Nhập Xuất trên BEST: Lê Thị Thương 04, 05/12; Bảo Thy 05/12.
  - Quy tắc mới (người dùng: "tăng ca cho vận đơn thì ai tăng ca vẫn ghi nhận vào đóng góp"):
    - Người Vận đơn tăng ca ngay ở Vận đơn cũng được ghi vào hotro, bộ phận "Vận Đơn Tầng N", `ot:true`, giờ = giờ tăng ca, không áp ngưỡng số đơn.
    - Importer hiện "Tăng ca tại …" cho các dòng này.
  - Đã lưu 72 lượt tăng ca Vận đơn. Bỏ Vinh Quý 01/12, Lê Thị Thương 06/12, Quang Thắng 13/12 (người dùng không lưu tăng ca của 3 lượt này).
  - Tổng hotro src hieu-suat tầng 1: 95 lượt / 148 giờ, trong đó 76 lượt tăng ca / 85,57 giờ.
