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
- **Cho đẩy cái gì thì mới được đẩy cái đó lên web.** Làm xong để nháp, hỏi rồi chờ trả lời (chi tiết ở CLAUDE.md).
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
- **19/12** — commit 745d076, deploy Cloudflare 7d87082c (functions đổi): thêm **trang Nhập xuất** `/nx/`, làm như một tầng.
  - Người dùng (bực): "đều của nhập xuất đừng có đẩy vào vận đơn nói bao lần rồi?", "làm như cái tầng 1 tầng 2 ấy".
  - **QUY TẮC:** người hồ sơ Nhập xuất (kể cả Hàng hoàn) KHÔNG BAO GIỜ ghi vào trang tầng 1 / tầng 2. Mọi đóng góp, tăng ca của họ ghi ở trang `/nx/`.
  - Thay đổi code:
    - SITES có thêm "nx"; FLOOR_PAGE nhận /nx/; tang.json thêm { id:"nx", name:"Nhập xuất" } để chọn trong danh sách tầng.
    - Trang nx không có tab Vị trí Tầng 1 và Xếp lịch tuần, vì các tab đó gắn data-floor.
  - Importer:
    - Trang tầng bỏ dòng của người Nhập xuất. Trang nx chỉ lấy người Nhập xuất, lấy cả BEST lẫn MABANG; bộ phận Vận Đơn Tầng 1/2 theo hệ thống.
    - Tăng ca ngay ở bộ phận mình: trang tầng tính cho Vận đơn, trang nx tính cho Nhập xuất/Hàng hoàn (kể cả bước "Nhận hàng hoàn" khi là tăng ca).
  - Dữ liệu đã sửa trên web:
    - Xóa 11 lượt hotro của người Nhập xuất ở hn1 (Kiên, Thùy Trang, Minh Chính, Quang Thắng 12/12, Hoài Nam, Mạnh Khiêm). Bản sao lưu ở scratchpad nx_moved_backup.json; không có trong repo.
    - Nhập file 01–17/12 vào nx: 30 lượt / 104,98 giờ (12 lượt là tăng ca), gồm cả việc Vận đơn tầng 2 (MABANG).
    - hn1 và hn2 không còn lượt nào của người Nhập xuất.
- **19/12** — Lịch công trang Nhập xuất, và commit d3e2f54.
  - **Lịch công nx:** nhập từ 3 ảnh lịch Nhập xuất (30/11–20/12), tổng 201 ngày công, src "lich-nx". Số người mỗi ngày khớp số trên đầu cột ảnh.
    - Quy đổi giờ: vạch đầy = 8 giờ (đúng lịch thường = cả ngày, file hiệu suất xác nhận); "sáng" = 4,25; "chiều" và "Ca 2 chiều" = 4,75 (file: ca 13:00–18:00 = 4,75); Hoài Nam tuần 30/11 đổi "Ca HC" = 8.
    - posAM/posPM ghi "Ca · Tầng". Nguyễn Hữu Hoàng Hiếu chưa có lịch nên không nhập. Hàng "Trực" (người văn phòng) không nhập.
    - Ngày 19 và 20/12 là lịch dự kiến, đã nhập luôn.
  - **Đóng góp nx:** cập nhật base của các lượt hotro theo Lịch công (Kiên 02/12 4,75; Thùy Trang 10/12 4,25; Chính 11/12, 16/12 4,75). Lưu tăng ca nx: 16 lượt / 15,5 giờ vào chamcong.ot.
  - **Lệch giữa lịch và file hiệu suất (chưa sửa):**
    - Văn Nam 05/12 lịch nghỉ, file có 3,41 giờ.
    - Hoài Nam 06/12 lịch nghỉ, file có 6,23 giờ.
    - Thanh Dung 13/12 lịch nghỉ, file có 19 giờ (lạ).
    - Thắng 14–17/12 có giờ trong file nhưng không có trong lịch nx, vì đã chuyển sang Vận đơn.
  - **Người dùng:** "lê thương với bảo thy là của tầng 2, nếu ghi hỗ trợ thì theo tầng 2 kh cần chèn vào t1".
    - Đã chuyển 3 lượt hotro (Thương 04/12 và 05/12, Bảo Thy 05/12) từ hn1 sang hn2.
    - **QUY TẮC:** người Vận đơn sang Nhập xuất / hàng hoàn thì ghi theo tầng của người đó (hệ thống họ làm Vận đơn nhiều nhất), không theo hệ thống của dòng đó. Việc Vận đơn vẫn theo hệ thống.
    - Hệ quả trên hn1 khi nhập lại: thêm Tiến Anh 12/12 hàng hoàn MABANG, Phúc Trường 12/12, Hữu Nguyên 13/12. Chưa lưu.
- **19/12** — commit c5e596f: đổi tên hiển thị theo người dùng. tang.json và tiêu đề tab trình duyệt: hn1 = "BEST - Tầng 1", hn2 = "MABANG - Tầng 2", nx = "Nhập xuất"; bỏ tên ZYVN-HN1/2. Đường dẫn /hn1/, /hn2/ và dữ liệu giữ nguyên.
- **19/12** — commit 52782ef.
  - **QUY TẮC** (người dùng: "lịch hôm đó work bộ phận nào thì ghi theo bộ phận đó"): người Vận đơn sang Nhập xuất / hàng hoàn ghi theo tầng có lịch công (chamcong > 0) hôm đó. Importer gọi `/api/hn1` và `/api/hn2` để đọc chamcong. Không có lịch thì theo tầng của người đó.
  - Dữ liệu sửa trên web (tầng 1):
    - Thêm hotro Tiến Anh 12/12 "Nhập Xuất- Trả hàng hoàn" 2,5 giờ, toàn bộ tăng ca; chamcong Tiến Anh 12/12 ghi ot 2,5.
    - Thêm hotro Phúc Trường 12/12 "Nhập Xuất" 1,25 giờ.
    - Hữu Nguyên 13/12 có lịch tầng 2 và đã có lượt ghi tay ở hn2 (1 giờ), nên không thêm.
  - Dữ liệu sửa trên web (nx): người dùng bảo "5-6/12 cứ ghi như tính công". Đã thêm chamcong Văn Nam 05/12 (8 giờ) và Hoài Nam 06/12 (8 giờ), có ghi note. Thanh Dung 13/12 chưa ghi: file 19,01 giờ, không có ca, nghi là lỗi dữ liệu.
  - **QUY TẮC MỚI, CHƯA ÁP DỤNG:** "ai có lịch đi làm mà kh có dấu hiệu suất tức là hôm đó nghỉ đột xuất, tính vào lỗi", "vận đơn cũng vậy". Đã lập danh sách 01–17/12 (absent_list.txt trong scratchpad) và chờ người dùng xác nhận vì danh sách có điểm lạ:
    - nx: 24 lượt, trong đó Tiến Sĩ 9 ngày.
    - hn1: 16 lượt, trong đó Đào Bá Dương (Văn phòng) 6 ngày.
    - hn2: 9 lượt, nhưng Lịch công hn2 thiếu nhiều ngày (lịch tầng 2 nằm ở Xếp lịch tuần), cần đối chiếu lichtuan.
- **19/12** (chỉ sửa dữ liệu trên web): người dùng gửi 3 ảnh lịch tầng 1 bản chốt (tuần 14–20, 07–13, 30/11–06/12).
  - Cách đọc ảnh:
    - Ô có "đã sửa · NV: X" thì X là điều nhân viên đăng ký; nội dung hiển thị là lịch chốt.
    - Người có nhãn T2 là người tầng 2; ô "⇄T1" hoặc "T1" là ngày được cử sang tầng 1.
  - Lịch công hn1 cũ (nhập từ ảnh trước) lệch so với bản chốt. Đã sửa (bản sao lưu ở scratchpad hn1_cc_fix_backup.json):
    - Xóa: Xuân 05/12; Thu Hà 06/12, 17/12; Thùy Dương 09/12; Tố Như 10/12; Vinh Quý 13/12 (lịch chốt ghi Nghỉ).
    - Xuân 16/12, 17/12: Ốm, hours 0, hoursBefore 8.
    - Thêm: Thùy Dương 11/12 (8 giờ), Thu Hà 15/12 (Ca 2, 8 giờ).
  - Nghỉ đột xuất theo quy tắc (có lịch đi làm mà không có hiệu suất), chờ xác nhận: Thái Anh 03/12, Thùy Dương 05/12, Bích Ngọc 02/12 (sáng, cử sang T1).
  - Tầng 2 (chưa sửa):
    - Thảo Anh 09–13/12: lịch tầng 1 ghi Nghỉ, nhưng Lịch công hn2 lại có giờ.
    - Bích Ngọc 09/12: lịch tầng 1 ghi sáng ⇄T1, nhưng hn2 đã có lỗi "nghỉ ốm không có ảnh xác nhận".
    - Hữu Nguyên 08/12, Vũ Đức Mạnh 09/12, Thảo Linh 11/12, Ngô Thị Dung 13/12: không có trong ảnh tầng 1 tuần 07–13, chưa đối chiếu được.
- **19/12** (chỉ sửa dữ liệu trên web, người dùng đồng ý): ghi lỗi "nghỉ đột xuất" vào loi hn1 cho Trần Thái Anh 03/12, Hoàng Thị Thùy Dương 05/12 và Đinh Bích Ngọc 02/12.
  - Lịch công các ngày đó: hours 0, absent true.
    - Thái Anh, Thùy Dương: hoursBefore 8.
    - Bích Ngọc: hoursBefore 4,25; tạo mới vì trước đó chưa có, src "lich-t1".
  - Còn dở:
    - Chưa hỏi lại có ghi lỗi "nghỉ ốm" cho Xuân 16, 17/12 không.
    - Danh sách nghỉ đột xuất của nx (24 lượt, đề xuất bỏ Tiến Sĩ) và hn2 chưa được xác nhận.
- **19/12** (chỉ sửa dữ liệu trên web): Nguyễn Thị Xuân nghỉ ốm 16, 17, 18/12.
  - Lỗi: ghi "nghỉ ốm" vào loi hn1, id dạng `202612dd_nguyen-thi-xuan-1sekaoc_nghi-om-z2trk2`.
  - Lịch công 3 ngày: hours 0, hoursBefore 8, ghi chú "Nghỉ ốm". Ngày 18/12 trước đó còn 8 giờ.
- **19/12** (chỉ sửa dữ liệu trên web): người dùng gửi 3 ảnh lịch Nhập xuất bản chốt (tuần 30/11–06/12, 07–13/12, 14–20/12; số người mỗi ngày khớp tiêu đề ảnh). Lịch công nx đã sửa 18 ngày cho khớp (bản sao: scratchpad nx_cc_fix_backup.json; script nxfinal.py chứa lịch đã mã hóa):
  - Xóa 10 ngày lịch ghi Nghỉ: Hoài Nam 01, 16; Thùy Trang 01, 08, 19; Văn Nam 06, 09; Kiên 11, 15; Tiến Sĩ 20.
  - Tiến Sĩ 13/12: Phép → hours 0, hoursBefore 8.
  - Kiên 04/12 → chiều Ca 2, 4,75 giờ (base của hotro ngày này cũng đổi 8 → 4,75); Kiên 14/12 → sáng, 4,25 giờ.
  - Thêm: Kiên 01/12 sáng, Kiên 19/12, Văn Nam 12/12 (Ca HC · T2), Tiến Sĩ 17/12, Hoài Nam 19/12.
  - Phạm Như Quỳnh, Nguyễn Quang Thắng, Nguyễn Văn Hùng không có trong ảnh mới nhưng vẫn có công trên nx (từ ảnh cũ). Chưa động vào, cần hỏi người dùng.
  - Chưa ghi nghỉ đột xuất nx. Ứng viên còn lại (01–17/12):
    - Kiên 01 (sáng), 14 (sáng)
    - Văn Nam 07, 12, 16 (12 và 16 lịch có tăng ca đã duyệt)
    - Oanh 14, 17
    - Chính 17 (chiều)
    - Tiến Sĩ: lịch có tăng ca đã duyệt dù không có hiệu suất, đề xuất không ghi lỗi.
- **19/12** (không sửa dữ liệu): người dùng xác nhận Phạm Như Quỳnh và Nguyễn Quang Thắng là Hàng hoàn, Nguyễn Văn Hùng là Nhập xuất. Cả ba thuộc nhóm Nhập xuất nên giữ nguyên Lịch công trên trang nx.
  - Quang Thắng: lịch nx đến 13/12; từ 14/12 sang Vận đơn tầng 1 (có Lịch công hn1), khớp với HS_MOVES.
  - Ứng viên nghỉ đột xuất thêm: Quỳnh 03/12 và 14/12, Thắng 10/12. Chưa đối chiếu được với lịch chốt vì 3 ảnh không có người Hàng hoàn.
- **19/12** (chỉ sửa dữ liệu trên web, người dùng đồng ý): ghi 11 lỗi "nghỉ đột xuất" vào loi nx. Lịch công các ngày này: hours 0, absent true, hoursBefore = giờ cũ.
  - Kiên 01/12 (sáng 4,25), 14/12 (sáng 4,25)
  - Văn Nam 07/12, 12/12, 16/12
  - Oanh 14/12, 17/12
  - Chính 17/12 (chiều 4,75)
  - Quỳnh 03/12, 14/12
  - Quang Thắng 10/12
  - Không ghi lỗi cho Tiến Sĩ: có tăng ca đã duyệt dù không có hiệu suất.
  - Còn dở:
    - Thắng 13/12 đã làm Vận đơn (8,5 giờ) nhưng ngày công đang nằm ở trang nx. Đã hỏi có chuyển sang hn1 không.
    - Danh sách nghỉ đột xuất hn2 chưa xử lý.
  - Thêm cauhinh/loi cho nx (danh sách loại lỗi giống hn1, trước đó trống). Đã kiểm tra trên khohn.pages.dev/nx: tab Lỗi hiện các lỗi nghỉ đột xuất, không có lỗi trang.
- **19/12 QUY TẮC** (người dùng dặn): **ai đổi lịch nghỉ thì không tính nghỉ đột xuất**. Trước khi ghi nghỉ đột xuất cho một ngày có lịch mà không có hiệu suất, phải loại những trường hợp có dấu hiệu đổi lịch:
  - có lỗi "đổi lịch" trong tab Lỗi;
  - lịch có dấu "xin đổi" hoặc "đã sửa";
  - hiệu suất cho thấy người đó đi làm bù vào một ngày lịch ghi nghỉ (trong khoảng ±7 ngày).
  - Ứng dụng vốn chỉ trừ công với lỗi "nghỉ đột xuất"; lỗi "đổi lịch" không trừ công.
  - Đã rà 17 lỗi nghỉ đột xuất từ 01/12 trên hn1 và nx: không có lỗi "đổi lịch" nào trùng, không có ngày làm bù nào trong file hiệu suất (file chỉ đến 17/12, nên các ngày 14–17/12 chưa kiểm tra được việc làm bù vào 18–20/12).
  - Cách nhận biết đổi lịch nghỉ trên ảnh lịch (người dùng chỉ, ví dụ Tiến Sĩ tuần 14/12):
    - Ngày ghi "đã sửa · NV: Nghỉ" mà vẫn đi làm (17/12, có tăng ca 2 giờ), và ngày khác trong tuần ghi "Nghỉ · đã sửa · NV: Cả ngày" (20/12), là đổi ngày nghỉ.
    - Ngày làm tính công bình thường; ngày nghỉ không có công và không ghi lỗi.
  - Các ô "đã sửa" khác trong ảnh NX: Tiến Sĩ 05/12 (Nghỉ, NV cả ngày), 13/12 (Phép, NV cả ngày); Văn Nam 13/12 (làm, NV Nghỉ); Nhật Minh 14/12 (làm, NV Nghỉ). Lịch công nx đã khớp các ô này; không ngày nào bị ghi lỗi.
- **19/12 QUY TẮC** (người dùng dặn): **ngày lịch ghi Phép không tính công**. Lịch công để hours 0 (hoursBefore = giờ cũ, posAM/posPM "Phép") và không ghi lỗi. Tiến Sĩ 13/12 (nx) đã đúng như vậy.
- **19/12** (không sửa dữ liệu): người dùng chọn giữ ngày công 13/12 của Quang Thắng ở trang nx, không chuyển sang hn1.
  - Còn dở: 9 lượt hn2 có lịch mà không có hiệu suất (Thảo Anh 09, 10, 12, 13; Hữu Nguyên 08; Vũ Đức Mạnh 09; Bích Ngọc 09, đã có lỗi nghỉ ốm; Thảo Linh 11; Ngô Thị Dung 13). Cần lịch tầng 2 bản chốt để đối chiếu.
- **19/12** (chỉ sửa dữ liệu trên web, người dùng đồng ý): người dùng gửi file "Phân vị trí Nhập xuất kho HN 01-17.12.2026.xlsx". File có sheet theo tuần và sheet "Chi tiết": ngày, người, ca, vị trí, từ giờ, đến giờ, tăng ca đến.
  - File cho thấy 8 lượt đã ghi nghỉ đột xuất trên nx thực ra có đi làm (đứng ở các vị trí như lên kệ, kiểm hàng đến, bàn hoàn; những việc này không có hiệu suất). Đã xóa 8 lỗi và trả lại công (hours = hoursBefore, note "Có đi làm (theo file phân vị trí NX)"):
    - Văn Nam 07/12, 12/12, 16/12
    - Thắng 10/12
    - Oanh 14/12, 17/12
    - Kiên 14/12 (sáng)
    - Chính 17/12 (chiều)
  - Còn 3 lỗi trên nx: Kiên 01/12, Quỳnh 03/12 và 14/12. Không có trong file vị trí; file không đầy đủ và Quỳnh không có trong file ngày nào.
  - **BÀI HỌC:** không có hiệu suất chưa chắc là nghỉ. Trước khi ghi nghỉ đột xuất, hỏi hoặc đối chiếu thêm file phân vị trí (người làm lên kệ, kiểm hàng, bàn hoàn thường không có hiệu suất).
  - Hỗ trợ NX từ file vị trí:
    - Chưa ghi: Phúc Trường 06/12, lên kệ hàng đến 13:00–17:00, tăng ca đến 18:00.
    - Đã có trong Đóng góp hn1/hn2: Hậu 03/12, 08/12, 17/12; Tố Như 03/12; Bảo Thy 08/12; Hữu Nguyên 08/12; Ngô Thị Dung 08/12.
    - Hữu Nguyên 08/12 có đi làm (hỗ trợ NX buổi chiều), nên bỏ khỏi danh sách nghỉ đột xuất của hn2.
- **19/12** (chỉ sửa dữ liệu trên web): ghi hotro hn1 cho Phúc Trường 06/12.
  - id `pv_20261206_nguyen-phuc-truong-6vq2sp_nhap-xuat`; bộ phận Nhập Xuất, 13:00–18:00, 5 giờ (trong đó 1 giờ tăng ca), src "phan-vi-tri"; không đặt base (lấy theo Lịch công).
  - Còn dở: Lịch công hn1 chưa có ngày 06/12 của Phúc Trường, dù file hiệu suất ghi anh ấy làm Vận đơn 8 giờ hôm đó (nhặt 2,16 giờ, phát 5,84 giờ). Đã hỏi người dùng có thêm không.
- **19/12** (chỉ sửa dữ liệu trên web): thêm Lịch công hn1 cho Phúc Trường 06/12: 8 giờ, tăng ca 1 giờ (otNote "Tăng ca Nhập xuất 1h"), src "hieu-suat".
- **19/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad pvt/nhom_backup.json): người dùng dán bảng tóm tắt tin xin nghỉ, đổi lịch từ nhóm "Thời vụ VIETTAOBAO" (01–19/12). Đã làm:
  - Nghỉ ốm: Xuân 19/12 (hn1) và Kiên 19/12 (nx). Ghi lỗi "nghỉ ốm", Lịch công về 0 (hoursBefore 8).
  - Thảo Anh 09, 10, 12, 13/12 (hn2): Lịch công về 0, ghi chú "xin nghỉ cả tuần ôn thi, có minh chứng". Không ghi lỗi.
  - Về sớm (trừ giờ):
    - Chính 06/12 (nx): 8 → 6 giờ, về lúc 15h.
    - Kiên 04/12, 17/12 (nx): 4,75 → 3,75 giờ, về lúc 17h. Base hotro ngày 04/12 → 3,75.
    - Thu Hà 04/12 (hn1): 8 → 7,5 giờ.
  - Đi muộn: Quỳnh 16/12 (nx).
  - **QUY TẮC** (người dùng chọn):
    - Ai xin nghỉ trước, có minh chứng hoặc đã đổi lịch trên web: ngày nghỉ 0 công, không ghi lỗi.
    - Xin về sớm: trừ giờ về sớm. Ca HC 7:30–17:00 = 8 giờ (nghỉ trưa 1,5 giờ); Ca 2 chiều 13:00–18:00 = 4,75 giờ.
    - "Thanh Nhộng" trong nhóm Zalo là Ngô Thị Thanh Dung.
  - Đã có sẵn, không đổi: Thái Anh 03/12, 10/12; Tố Như 07/12; Ngọc Anh 14/12 (nghỉ đột xuất); Thảo Anh 07/12; Bích Ngọc 09/12 (nghỉ ốm hn2); Thu Hà 03/12 (đi muộn); Thùy Trang 08/12, 19/12; Hoài Nam 16/12 (lịch đã ghi nghỉ); Thanh Dung 13/12 (lịch đã ghi nghỉ).
  - Tin nhắn mâu thuẫn với hiệu suất, chưa sửa:
    - Bảo Thy xin nghỉ 04/12 nhưng hiệu suất ghi 8 giờ Vận đơn.
    - Phúc Trường xin nghỉ chiều 08/12 nhưng hiệu suất ghi 9 giờ.
    - Thanh Dung xin nghỉ sáng 01/12 nhưng hiệu suất ghi 7,75 giờ.
    - Thanh Dung xin nghỉ 14, 15/12 nhưng hiệu suất và file vị trí đều ghi có đi làm.
    - Quỳnh xin nghỉ 15/12 không được duyệt; hiệu suất ghi 8 giờ.
    - Hoài Nam 16/12 hiệu suất ghi 9,58 giờ, không có ca (giống trường hợp Thanh Dung 13/12, nghi dữ liệu lỗi).
  - Bích Ngọc 09/12: hn2 có lỗi nghỉ ốm nhưng Lịch công hn2 vẫn 4 giờ; hn1 lại có lỗi "không chấm vân tay" cùng ngày. Chưa sửa.
- **19/12** (không sửa dữ liệu): người dùng xác nhận Bích Ngọc 09/12 có 4 giờ trên hn2 tức là chỉ nghỉ nửa ngày, nên giữ nguyên 4 giờ và lỗi nghỉ ốm. Trên hn2, 4 giờ = nửa ngày.
- **19/12** (chỉ sửa dữ liệu trên web): người dùng dán bảng đi muộn từ báo cáo ngày nhóm "Quản Lý Kho Fulfillment AMACAO" (30/11–18/12, 29 lượt, 14 người; muộn 1–2 phút cũng tính).
  - 20 lượt đã có sẵn trên tab Lỗi.
  - Ghi thêm 9 lượt "đi muộn" (có thêm trường minutes và note):
    - hn1: Bích Ngọc 05/12, Phúc Trường 06/12.
    - hn2: Bích Ngọc 11/12, Vinh Quý 02/12 (hôm đó làm MABANG).
    - nx: Quỳnh 01/12; Oanh 16/12, 17/12; Văn Nam 12/12, 14/12.
  - Lỗi đi muộn ghi ở trang mà người đó làm hôm đó (theo Lịch công hoặc hệ thống trong hiệu suất).
  - Chưa sửa:
    - Bích Ngọc 08/12: lỗi đi muộn có trên cả hn1 và hn2 (báo cáo chỉ 1 lần).
    - Bích Ngọc 16/12: lỗi ghi ở hn1, nhưng Lịch công hôm đó ở hn2.
    - Thảo Anh 02/12: hn2 Lịch công 0 giờ, nhưng hiệu suất ghi 4,75 giờ buổi chiều và báo cáo ghi đi muộn 3 phút.
- **19/12** (chỉ sửa dữ liệu trên web, người dùng đồng ý; bản sao: scratchpad pvt/fix3_backup.json):
  - Xóa lỗi đi muộn trùng của Bích Ngọc 08/12 trên hn2 (giữ bản ở hn1, sáng hôm đó làm tầng 1).
  - Chuyển lỗi đi muộn Bích Ngọc 16/12 từ hn1 sang hn2.
  - Thảo Anh 02/12 (hn2): Lịch công 0 → 4 giờ, làm chiều.
- **19/12 VIỆC SẮP LÀM** (chưa code): đổi tab "Vị trí Tầng 1" (hn1, collection posdays, khối `posView`) thành **"Xếp lịch tuần"**.
  - Bố cục giống tab Xếp lịch tuần hn2 (`weekView`, collection lichtuan), nhưng dùng dữ liệu tầng 1.
  - **Không** có đơn đôi / đơn nhiều (và không có thẻ `dbCard`).
  - Người dùng đã trả lời:
    - Danh sách nhân viên ở bước 1 làm như tầng 2 (danh sách đã lưu, quét ảnh, gõ tay).
    - "Quấn bỉm đầu giờ" là nhãn nhỏ "QB" trong ô, ngoài vị trí chính.
    - Logic tự xếp cho tầng 1: người dùng sẽ gửi file logic, chờ file rồi mới làm.
  - Còn hỏi: dữ liệu posdays 01–19/12 và bảng "Thống kê vị trí" xử lý ra sao.
  - Người dùng dặn: chỗ nào chưa hiểu thì hỏi trước khi làm.
  - Người dùng chọn: **giữ hết** dữ liệu vị trí 01–19/12 (chép posdays sang lịch tuần mới) và **giữ bảng "Thống kê vị trí"** ở cuối tab mới. Vẫn chờ file logic tự xếp rồi mới code.
- **19/12** commit 6696abd: bảng "Thống kê vị trí" tầng 1 **không đếm lượt HT** (người khu khác sang hỗ trợ).
  - Quang Thắng chỉ được đếm từ 13/12, qua bảng `JOINED` trong code.
  - Người dùng chọn: Bích Ngọc, Hữu Nguyên, Vinh Quý, Đức Mạnh chỉ bỏ lượt HT, lượt không HT vẫn đếm.
  - Kiểm tra trên trang (Playwright, chạy bản HTML trong máy với dữ liệu thật): danh sách từ 28 người còn 19, không có lỗi trang.
  - **QUY TẮC:** thống kê tầng 1 không đếm người hỗ trợ. Lịch tuần mới của tầng 1 cũng phải giữ đúng như vậy.
- **19/12** commit effd237: tab "Vị trí Tầng 1" của hn1 đổi tên thành **"Xếp lịch tuần"** (chỉ đổi tên, bên trong vẫn là bảng vị trí cũ). Bố cục giống tầng 2 và phần tự xếp vẫn chờ file logic của người dùng.
- **19/12** commit dc4c4f7: làm xong tab **"Xếp lịch tuần" tầng 1** theo file quy tắc "Quy tắc phân công vị trí – Vận đơn Tầng 1 (bản chốt 23/11)".
  - Dùng chung khối `weekView` và collection `lichtuan` với tầng 2; bật phần tầng 1 bằng `T1` (đường dẫn `/hn1`). Phần tử `.only-t1` / `.only-t2` ẩn theo tầng. Khối `posView` cũ và phần JS của nó đã bỏ.
  - Người dùng chọn:
    - Gộp "Đơn bộ" và "Hành lang – Quấn bỉm" thành một vị trí: **Đơn bộ & quấn bỉm** (mã ô `Đơn bộ`).
    - Bước 2 là **luật cố định theo file**, không gõ quy tắc bằng lời: tối thiểu bàn 8 = 1, máy = 3, bàn thường = 1, nhặt = 3; một đợt CT 3 ngày, TV 2 ngày. Lưu ở `cauhinh/lichtuan.t1`.
    - Tôi điền sẵn Loại / Việc chính / Cố định, người dùng sửa trên trang.
    - Bỏ phần chuông báo phát hàng 85%.
  - Ô lịch tầng 1: `{pos, qb?, ht?, manual?, note?}`. `pos` là B1…B13, M2/M4/M6, "Nhặt hàng", "Phát hàng", "Đơn bộ" hoặc việc khác.
  - Nhân viên có thêm `type` (CT/TV/TP/HT), `main` (việc chính), `fix` ("db" hoặc "ban" kèm `fixT`).
    - Tạp vụ và HT không được tự xếp.
    - HT không lưu vào danh sách nhân viên đã lưu.
  - Thuật toán `generateT1`, theo thứ tự:
    1. Ô sửa tay.
    2. Người cố định; người thay đơn bộ khi chị Quyết nghỉ.
    3. Phát hàng: ưu tiên người hôm qua có việc chính Phát hàng → việc chính → người hôm qua → nam.
    4. Bàn 8 (ưu tiên nam).
    5. 3 máy, rồi bàn thường, rồi nhặt.
    6. Người còn lại theo đợt nhặt / máy / bàn: hết đợt nhặt thì sang đóng gói, đổi máy ↔ bàn so với lần trước; hết đợt đóng gói thì sang nhóm thiếu nhất. Lịch sử lấy 4 tuần trong `lichtuan`.
    7. Quấn bỉm đầu giờ.
  - Bảng "Thống kê vị trí" chuyển vào cuối tab, đọc từ `lichtuan` (hàm `itemsOf`, có ở `window.KhoT1`). Vẫn bỏ lượt HT; Quang Thắng chỉ đếm từ 13/12.
  - Cột "Lịch vị trí" ở phần nhập hiệu suất tầng 1 giờ đọc `lichtuan` thay vì `posdays`.
  - **Dữ liệu sửa trực tiếp trên web (hn1):**
    - Ghi `lichtuan/w20261130`, `w20261207`, `w20261214`, chép từ `posdays` 01–19/12. Mọi ô là ô sửa tay (✎).
    - Ngày nghỉ lấy theo Lịch công (0 giờ = nghỉ, 4,25 = làm sáng, 5,25/4,75 = làm chiều).
    - Nếu một buổi có 2 vị trí thì giữ vị trí ghi riêng buổi, vị trí còn lại ghi vào ghi chú ô.
    - Ghi `cauhinh/lichtuan` với danh sách 15 người tầng 1. Xuân cố định bàn 7; Quyết là tạp vụ, cố định đơn bộ; Phúc Trường có việc chính Phát hàng.
    - `posdays` giữ nguyên làm bản sao. Script và dữ liệu: scratchpad `t1/migrate.py`, `t1/migrated.json`.
  - Đã kiểm tra bằng Playwright (bản HTML trong máy; chặn mọi lệnh ghi): không lỗi trang. Đã thử tuần 21/12 với các trường hợp chị Quyết nghỉ, người làm nửa ngày, Phúc Trường nghỉ, Xuân nghỉ.
  - Còn dở: **giới tính** của phần lớn người tầng 1 đang trống, nên bàn 8 và phát hàng chưa ưu tiên nam được. Cần người dùng điền ở bước 1.
- **19/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad `t1/w14_backup_before_1819.json`): ghi vị trí tầng 1 ngày 18/12 và 19/12 vào `lichtuan/w20261214`, theo 3 ảnh người dùng gửi (ảnh "hôm nay" = 19/12; 2 ảnh "hôm qua" = sáng và chiều 18/12). Mọi ô là ô sửa tay.
  - 18/12:
    - Cả ngày: Đức Mạnh phát hàng, Tiến Anh bàn 8, Ngọc Huyền máy 6, Thanh Tâm máy 4, Minh Phương máy 2.
    - Thu Hà và Thái Anh nhặt cả ngày.
    - Phương Thảo: sáng nhặt, chiều bàn 7.
    - Quang Thắng: sáng hành lang – quấn bỉm (ghi chú "lịch ghi thêm Bàn 13"), chiều bàn 13.
    - Chị Quyết: sáng đơn bộ, chiều để nghỉ (ảnh chiều ô Đơn bộ trống).
    - Phúc Trường chiều nhặt; Tố Như chiều bàn 5.
    - Bích Ngọc sáng nhặt (HT). Vinh Quý chiều nhặt (HT), thêm vào tuần với loại HT.
  - 19/12:
    - Đức Mạnh phát hàng, Phúc Trường bàn 8, Thái Anh máy 6, Tố Như máy 4, Ngọc Huyền máy 2.
    - Chị Quyết đơn bộ cả ngày.
    - Minh Phương, Huyền Trang, Tiến Anh, Duy Hiếu nhặt.
    - Thu Hà: sáng hành lang – quấn bỉm kèm QB, chiều nhặt.
    - Thùy Dương bàn 5.
  - Chưa ghi, đã hỏi người dùng:
    - Ảnh 19/12 có chị Xuân ở bàn 9, nhưng Lịch công ghi nghỉ ốm (nằm viện).
    - Phương Thảo có 8 giờ Lịch công ngày 19/12 nhưng không có trong ảnh.
- **19/12** commit a444e1e: người dùng dặn **lịch tuần tầng 1 chỉ gồm người làm chính, không đưa người hỗ trợ vào**, và muốn đổi màu nền ô.
  - Bỏ loại "Hỗ trợ (HT)" ở bước 1 và ô chọn HT khi sửa ô. Chú thích ghi rõ lịch không gồm người khu khác sang hỗ trợ.
  - Ô lịch tầng 1 tô màu nền cả ô theo vị trí (bàn tím nhạt, bàn 8 tím đậm hơn, máy xanh dương, nhặt xanh lá, phát hàng vàng, đơn bộ hồng). Màu qua biến CSS `--k-*`, có bản cho chế độ tối.
  - **Dữ liệu sửa trực tiếp trên web (hn1)**, bản sao: scratchpad `t1/lichtuan_backup_before_noHT.json`. Trong 3 tuần `lichtuan` đã bỏ:
    - 40 ô HT.
    - Người loại HT, và người ngoài danh sách tầng 1 không còn ô nào trong tuần: Thị Dung, Đức Kiên, Thảo Anh, Thị Hành, Vinh Quý, Hữu Nguyên, Thùy Trang, Quang Hậu, Hoài Thương, Bích Ngọc, Minh Chính, Mạnh Khiêm.
    - Người tầng 2 có lượt làm chính ở tầng 1 vẫn giữ (vd Đức Mạnh phát hàng).
  - Hệ quả: cột "Lịch vị trí" khi nhập hiệu suất không còn thấy lượt HT trên lịch tầng 1.
- **19/12 ~15:13 giờ VN — SỰ CỐ**: dự án Cloudflare `khohn` bị một lần triển khai khác đè lên (031c1944, ghi chú "Triển khai trực tiếp lên Cloudflare Pages bằng một Worker chứa toàn bộ website", commit 7d2944c không thuộc repo này). Khi đó khohn.pages.dev hiện ứng dụng "Seller Operation Center", mọi trang kho và API báo 404. D1 `kho-hn` không bị ảnh hưởng.
  - Bản chính thức đã được đưa về 7d87082c (bản 09:52 giờ VN). Lúc tôi kiểm tra thì Cloudflare đã đưa về rồi, có thể do người dùng làm. Web và API chạy lại bình thường.
  - **QUY TẮC**: dự án Cloudflare Pages `khohn` chỉ dành cho web kho. Dự án khác phải dùng dự án Cloudflare riêng.
    - Ngoại lệ do người dùng yêu cầu: Seller Operation Center được **gộp vào web kho** như một tính năng, ở `/soc/` (code trong repo này). Xem mục 6ddafff bên dưới. Cấm ghi đè cả dự án bằng một web khác.
- **19/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad `t1/xuan1912_backup.json`): người dùng xác nhận **chị Xuân có đi làm 19/12** (ảnh vị trí: bàn 9).
  - Lịch công hn1: 0 → 8 giờ, vị trí bàn 9, ghi chú "Có đi làm".
  - Xóa lỗi "nghỉ ốm" ngày 19/12 của chị Xuân. Nghỉ ốm 16–18/12 giữ nguyên.
  - Lịch tuần `w20261214`: bàn 9 cả ngày, bỏ nghỉ.
  - Còn hỏi: Phương Thảo 19/12 có 8 giờ ở Lịch công nhưng không có trong ảnh vị trí.

## 2026-12-19 — 75581fb: T1 chỉ ghi người tầng 1
- Người dùng dặn: "ở xếp lịch tuần, ảnh tuần có tên ai tầng 1 thì ghi tên người đấy thôi; ai tầng 2 mà ghi hỗ trợ hay có icon đổi tầng 1 thì không ghi".
- Code: ở hn1, nút quét ảnh bước 1 dặn AI bỏ người có chữ "hỗ trợ"/HT, có ghi chú cạnh tên hoặc có icon đổi/chuyển tầng. Tên bị bỏ hiện ở dòng ghi chú xem trước ("Không lấy N người tầng 2 sang hỗ trợ: …"). Câu giải thích bước 1 cũng được sửa theo.
- Dữ liệu sửa trực tiếp (hn1 lichtuan), bỏ người không thuộc danh sách tầng 1:
  - w20261130: Quang Thắng, Hữu Nguyên, Đức Mạnh, Bích Ngọc.
  - w20261207: Quang Thắng (13/12 của Thắng vẫn ở nx), Vinh Quý.
  - w20261214: Đức Mạnh.
  - Bản sao trước khi sửa: scratchpad t1/lichtuan_backup_before_t2out.json.
- Hệ quả: những ngày Đức Mạnh đứng Phát hàng (có 18–19/12) giờ ô Phát hàng tầng 1 bị trống.
- Còn dở:
  - Chưa biết 19/12 Phương Thảo đứng vị trí nào.
  - Giới tính phần lớn nhân viên T1 còn trống.

## 2026-12-19 — chỉ sửa dữ liệu: danh sách lịch tuần T2 cũ, Đức Mạnh theo lịch công
- Nguyên nhân:
  - Danh sách nhân viên của "Xếp lịch tuần" tầng 2 (cauhinh/lichtuan) là bản từ tháng 10, khi Phương Thảo và Thanh Tâm còn ở T2 (nay đã ở T1).
  - Lê Thị Thương vào T2 từ tháng 12 nên chưa có trong danh sách.
  - Tuần 14/12 được tạo ngày 18/12 từ danh sách cũ đó.
- Người dùng chọn "cập nhật theo lịch công".
- Quy tắc mới (người dùng dặn): nhân sự luân chuyển, "có lịch (công) tầng nào thì ở tầng đấy".
- hn2, tuần w20261214 và danh sách cauhinh/lichtuan:
  - Bỏ Phương Thảo, Thanh Tâm, Như Thông, Đức Mạnh (bỏ cả ô của họ).
  - Thêm Lê Thị Thương, Ngô Thị Dung, Nguyễn Hữu Nguyên, Đinh Bích Ngọc, Trần Vinh Quý. Ô của 5 người này còn trống. Ngày không có lịch công T2 được đánh dấu nghỉ cả ngày.
  - Giới tính của Lê Thương và Bích Ngọc để trống.
  - Bản sao trước khi sửa: scratchpad t2/hn2_w14_backup_before_roster.json, t2/hn2_cfg_backup_before_roster.json.
- hn1: đưa Vũ Đức Mạnh trở lại tuần w20261130 và w20261214 (lấy từ bản sao, Phát hàng 14–19/12). Thêm anh vào danh sách T1: TV, việc chính Phát hàng.
- Còn dở:
  - Có nên áp quy tắc "theo lịch công" cho Hữu Nguyên, Bích Ngọc, Vinh Quý ở T1 không? (họ có lịch công T1 một số ngày).
  - Ô T2 của người mới tuần 14/12 cần xếp.

## 2026-12-19 ~15:40 giờ VN — a32d72b, merge 6ddafff; deploy Cloudflare 2e1ec369 (functions đổi): gộp Seller Operation Center vào web kho tại `/soc/`
- Sự cố đè khohn lúc 15:13 (031c1944) là do phiên SOC này làm, đã rollback về 7d87082c. Người dùng nói rõ: *"yêu cầu gộp web để bổ sung tính năng chứ kh phải ghi đè"*, rồi chọn **"Gộp qua kho khoHN"**.
- Thay đổi code:
  - `soc/`: mã nguồn SOC (Next.js 16, xuất tĩnh, `basePath: "/soc"`, `trailingSlash: true`). Có README/PROJECT_STATUS riêng.
  - `public/soc/`: bản xuất tĩnh. **Không sửa tay**: trong `soc/` chạy `npm run check` (hoặc `npm run export:khohn`), rồi commit và push. Không cần deploy Cloudflare.
  - `functions/[[path]].js`: thêm nhánh `soc(path)` cho đường dẫn bắt đầu bằng `soc/`. Luật riêng cho tên file Next.js (có `_`, `$`, chữ hoa), thêm `.txt`/`.woff2`, không có file thì trả `soc/404.html` mã 404, cache dài cho `soc/_next/static/`. **Phần cũ cho trang kho giữ nguyên**: đã so sánh bản cũ và mới trên 15 đường dẫn kho, kết quả y hệt.
  - `public/kho-runtime.js`: nút **📣 Seller Operation Center** cạnh ô chọn tầng (ô `.kho-fl` thêm `flex-wrap`/`gap`). SOC có nút "Về Kho HN".
- Deploy: `_worker.bundle` và `_routes.json` (build bằng `wrangler pages functions build --outfile=…/_worker.bundle --output-routes-path=…/_routes.json --minify`), POST với `manifest={}`, branch main.
  - Trước đó thử bản preview `fee1aaca` (nhánh soc-thu), cùng code.
  - Nếu cần quay lại: 7d87082c (bản trước, không có /soc).
  - **Phiên nào deploy functions sau này phải pull trước**, nếu không thì /soc/ hỏng.
- Kiểm tra sau deploy: `/`, `/hn1/`, `/hn2/`, `/nx/`, `/kho-runtime.js`, `/tang.json`, `/api/config`, `/api/hn1/version` trả như trước. Bản trang tầng khác chỉ vì đã lấy commit 75581fb của phiên kia. Kiểm thử Playwright trên web thật (`npm run test:live` trong `soc/`): 39 đạt.
- Không sửa dữ liệu trên web. SOC không đọc hay ghi D1, hiện chỉ có dữ liệu minh họa (Giai đoạn 1).
- Còn dở: chờ người dùng xem /soc/ và góp ý. Giai đoạn 2 (database, đăng nhập cho phần duyệt; web kho đang không có mật khẩu) chưa làm, cần người dùng đồng ý.

## 2026-12-19 — chỉ sửa dữ liệu: giới tính
- hn2: điền giới tính Nữ cho Lê Thị Thương và Đinh Bích Ngọc, cả trong tuần w20261214 lẫn danh sách cauhinh/lichtuan.

## 2026-12-19 — chỉ sửa dữ liệu: Hữu Nguyên, Bích Ngọc, Vinh Quý vào lịch tuần T1 theo lịch công
- Người dùng chọn "Đưa theo lịch công", tức là có lịch công tầng 1 ngày nào thì ghi ở tầng 1 ngày đó.
- Lấy lại ô vị trí từ bản sao (t1/lichtuan_backup_before_noHT.json), chỉ giữ những ngày có lịch công hn1. Đổi loại thành TV, bỏ dấu ht nên các lượt này giờ được tính vào thống kê T1. Ngày không có lịch công T1 được đánh dấu nghỉ.
  - w20261130:
    - Hữu Nguyên: Phát hàng 1, 3, 4, 6/12; B8 ngày 5/12.
    - Bích Ngọc: M4 sáng 4/12; Nhặt 5/12; B5 sáng 6/12, chiều Nhặt.
  - w20261207:
    - Vinh Quý: Phát hàng 8, 10, 11, 12/12; B8 sáng 9/12.
    - Bích Ngọc: Nhặt sáng 8/12.
  - w20261214: Bích Ngọc Nhặt sáng 15/12 và 17/12.
- Không thêm 3 người vào danh sách T1 vì họ đang ở T2. Bản sao trước khi sửa: t1/lichtuan_backup_before_rotate3.json.

## 2026-12-20 — Seller Operation Center: bỏ Giai đoạn 2 (không sửa code web, không deploy)
- Người dùng: SOC "chỉ dùng để cập nhật thông tin từ sàn nên không cần tạo tài khoản hay cấp quyền quản trị, chỉ cần tạo nút click để chuyển sang là được, những phần nào dự định build thì bỏ qua".
- **QUY TẮC:** không thêm đăng nhập, tài khoản hay phân quyền cho SOC. Không tự làm tiếp các giai đoạn của SOC khi người dùng chưa yêu cầu.
- Đã tạo D1 `soc` (bfa75998-58c6-4763-9ac1-1927810aa14f), trống, **chưa gắn binding** vào project Pages. Giữ lại phòng khi cần; xóa được.
- Không sửa dữ liệu trên web. Cập nhật `soc/PROJECT_STATUS.md`.
- **20/12** (không sửa code web, không deploy): người dùng chọn xóa D1 `soc` (bfa75998…). Trước khi xóa đã kiểm tra: 0 bảng, không gắn binding. Đã xóa; tài khoản Cloudflare chỉ còn D1 `kho-hn`. Kiểm tra lại /hn2/, /api/config, /soc/ đều 200.
- **20/12** (không sửa code web): khảo sát nguồn thật cho SOC (người dùng chọn cách A: Claude kiểm tra theo lịch, duyệt trong chat).
  - Phiên chuyển sang môi trường "khoHN" và thêm mạng cho trang người bán của Shopee/TikTok cùng các máy chủ phụ. Môi trường này không có khóa Cloudflare: deploy `functions/` phải làm từ môi trường Default.
  - **Điều khoản Shopee 3.1 cấm robot hoặc thiết bị tự động theo dõi, thu thập nội dung khi chưa có văn bản đồng ý.** Đã dừng, chưa tạo lịch tự động, chờ người dùng quyết định. Chi tiết trong `soc/PROJECT_STATUS.md`.
- **20/12** (không sửa code web): đọc điều khoản TikTok (cũng cấm thu thập tự động khi chưa có văn bản chấp thuận). Tìm thấy API chính thức Shopee `v2.shop.get_shop_notification`. Môi trường khoHN được thêm www.tiktok.com và open.shopee.com. Chưa tạo lịch tự động. Chi tiết trong `soc/PROJECT_STATUS.md`.
- **20/12, commit cf8235f** (không sửa code web, không deploy, không sửa dữ liệu trên web): Shopee Open Platform chưa dùng được vì người dùng chưa có công ty, giấy phép hay shop Yêu Thích/Mall. Đang thử Google Alerts từ 20/12 đến 27/12 với 3 cảnh báo: Shopee Uni, TikTok seller, tin báo chí. Claude chỉ đọc RSS của Google, không truy cập trang sàn. Link RSS không ghi vào repo. Đã hẹn phiên tự kiểm tra lúc 9h07 sáng ngày 23/12 và 27/12. Chi tiết trong `soc/PROJECT_STATUS.md`.

## 2026-12-21 — e504d98: nút sửa ở Đóng góp và Lỗi; hỗ trợ ngoài ca tính là tăng ca
- Người dùng yêu cầu: "bật sửa ở mục đóng góp và lỗi", và hỏi vì sao Tiến Anh đi hỗ trợ 18h thứ 7 (ca HC đến 17h) mà web tính ở bộ phận mình 7h.
- Code:
  - Mỗi lượt trong ô ngày (Đóng góp → hỗ trợ; Lỗi nhân viên) có thêm nút ✎. Bấm thì nạp lượt đó vào form của ngày, nút + đổi thành "Lưu", kèm nút "Hủy sửa".
  - Lỗi: đổi người hoặc lỗi thì chuyển sang bản ghi mới; trùng bản có sẵn thì gộp. Bảng sự cố (mã đơn nhặt/đóng sai) và nghỉ đột xuất trên Lịch công được cập nhật theo. Khi sửa, mỗi ô mã đơn giữ nguyên là một mã.
  - Đóng góp: sửa thì ghi đè cả bản ghi, giữ các trường cũ (src, home, createdAt…). Có giờ đi – về thì tính lại tăng ca; không có thì giữ tăng ca cũ.
  - Hàm mới `otFields`: phần giờ hỗ trợ nằm ngoài ca (Ca 1 7:00–16:30, HC 7:30–17:00, Ca 2 8:30–18:00) lưu thành `otHours` (đủ cả lượt thì thêm `ot:true`) và không trừ vào giờ ở bộ phận mình. Nghỉ sáng thì khung là 13:00–18:30; nghỉ chiều thì hết ca lúc 12:00.
- Dữ liệu sửa trực tiếp (hotro): ghi `otHours` cho 18 lượt ghi tay có giờ ngoài ca:
  - hn1: Tiến Anh 19/12 (18–19h).
  - hn2: 17 lượt, phần lớn 17:00–18:00 của người ca HC, từ 6/12 đến 20/12.
  - Ca lấy từ lịch tuần, không có thì lấy danh sách nhân viên đã lưu.
  - Bỏ qua, vì không đủ căn cứ: hn2 3/12 (Quang Hậu, Thảo Anh đi cả ngày) và 9/12 (Thảo Anh, lịch công ghi 0 giờ).
  - Bản sao trước khi sửa: scratchpad ot/{hn1,hn2,nx}_hotro_backup.json.

## 2026-12-21 — chỉ sửa dữ liệu: lịch tuần 21–27/12 từ 3 ảnh (T1, T2, NX)
- Người dùng gửi 3 ảnh "Lịch làm việc 21–27/12" (Vận đơn tầng 1 13 người, tầng 2 10 người, Nhập xuất 13 người). Số người mỗi ngày trong bản chép khớp số trên đầu cột của cả 3 ảnh.
- Quy đổi như các lần trước: vạch đầy = 8 giờ; "sáng" = 4,25; "chiều" và "Ca 2 chiều" = 4,75. posAM/posPM ghi "Ca · Tầng". Hàng "Trực" không nhập.
- hn1:
  - chamcong 76 ngày (src lich-t1).
  - Tạo lichtuan w20261221 gồm 13 người trong ảnh. Ca và ngày nghỉ theo ảnh: sáng thì "nghỉ chiều", chiều thì "nghỉ sáng". Loại, việc chính, cố định lấy từ danh sách T1. Chưa xếp ô.
  - Người mới trên T1: Mạnh Khiêm (trước ở NX), Hữu Nguyên.
  - Không có trong ảnh: Tố Như, Duy Hiếu, Phúc Trường (sang T2), Quyết, Đức Mạnh (sang NX).
- nx:
  - chamcong 56 ngày (src lich-nx).
  - Hoàng Ngọc Anh, Nguyễn Thảo Anh, Vũ Đức Mạnh nay nằm trong lịch Nhập xuất.
  - Không nhập Nguyễn Hữu Hoàng Hiếu và Phạm Xuân Tiến vì ảnh ghi "—" (chưa có lịch).
- hn2:
  - Người dùng đã tự nhập Lịch công 21–27/12 lúc khoảng 10h sáng. Mình không ghi đè.
  - Đối chiếu với ảnh:
    - Chỉ lệch Bảo Thy 23/12: ảnh ghi "Ca HC sáng" (4,25), web đang 3,25.
    - Web có thêm Ngô Anh Tú và Trần Duy Nhất, ảnh không có.
    - Trần Vinh Quý "chờ xếp ca" cả tuần, chưa có lịch công.
  - lichtuan w20261221 trước đó lấy danh sách cũ (có Ngọc Anh, Thảo Anh, Hữu Nguyên; thiếu Phúc Trường), chưa có ô nào. Đã sửa danh sách và ngày nghỉ theo ảnh: 9 người, bỏ Thùy Trang (nghỉ cả tuần). Vinh Quý vẫn để theo lịch chờ duyệt.
- Bản sao trước khi sửa: scratchpad w21/ (hn1/hn2/nx_cc_backup.json, hn2_w21_backup.json); bản chép ảnh nằm ở w21/sched.py.

## 2026-12-21 — chỉ sửa dữ liệu: vị trí ngày 21/12 từ 3 sơ đồ (T1, T2, NX, đã duyệt)
- Bảo Thy 23/12: người dùng chọn giữ 3,25 giờ.
- hn1 lichtuan w20261221, ngày 21/12, 12 người, ô manual:
  - Khiêm Phát hàng.
  - Bàn 8: Thái Anh sáng, Minh Phương chiều (sáng Phương ở Nhặt).
  - Máy: M6 Huyền Trang, M4 Thu Hà, M2 Ngọc Huyền.
  - Quyết Đơn bộ: đã thêm Quyết vào danh sách tuần. Quyết không có trong ảnh lịch Vận đơn và không có Lịch công T1.
  - Nhặt: Phương Thảo, Thanh Tâm, Thùy Dương.
  - Quang Thắng: B13 cả ngày, kèm quấn bỉm (QB) buổi sáng.
  - Xuân B9.
- hn2 lichtuan w20261221, ngày 21/12, 7 người:
  - Phúc Trường Phát hàng.
  - Nhặt: Quang Hậu, Thị Dung, Thị Thương.
  - Đóng gói: Hoài Thương bàn [2, 4] (B2 + máy M4); Bảo Thy bàn [3, 5] (B3 + M5).
  - Trần Thị Hành (Ca 1): "Tập kết lô (bàn tạp vụ)". Đã thêm vào danh sách tuần, không có Lịch công.
- nx: ghi vị trí vào posAM/posPM của Lịch công 21/12 cho 9 người, dạng "Vị trí · Ca":
  - Tiến Sĩ: Cửa nhận - Giao hàng.
  - Oanh: Khu kiểm hàng đến + Bàn hàng hoàn BEST 2.
  - Lên kệ hàng đến: Đức Mạnh; Minh Chính (sáng).
  - Bàn hàng hoàn: Thảo Anh MB 1, Ngọc Anh BEST 1, Thanh Dung MB 2.
  - Lên kệ hàng hoàn: Đức Kiên (chiều), Văn Nam.
- Đã kiểm tra tab Xếp lịch tuần trên hn1 và hn2: hiển thị đúng, không có lỗi trang. Bản sao trước khi sửa: scratchpad w21/hn1_w21_before_pos.json, hn2_w21_before_pos.json.

## 2026-12-21 — 89315e4: tab Xếp lịch tuần cho Nhập xuất
- Người dùng yêu cầu: "cứ xếp lịch tuần cho nhập xuất đi".
- Code (weekView):
  - Thêm `NX` (site nx) và `FLOOR1` (hn1); `T1 = FLOOR1 || NX`, nên nx dùng chung kiểu ô {pos, manual, note} của tầng 1.
  - Phần riêng tầng 1 gắn data-floor="hn1": bước 2 (quy tắc, nút Sắp xếp), chú thích, thống kê, initT1, phần quét ảnh bỏ người T2.
  - Phần của nx:
    - Bước 1 không có cột Loại / Việc chính / Cố định.
    - Bước 2 "Xếp vị trí", nút "Điền ô trống theo vị trí gần nhất" (`fillNx`): lấy vị trí gần nhất trong tuần này hoặc 4 tuần trước; mỗi bàn hàng hoàn một người mỗi buổi (`nxOne`).
    - Ô chọn trong 14 vị trí `NX_POS` theo sơ đồ. Màu (`grpNx`): nhận/giao vàng, kiểm xanh, lên kệ/sắp xếp xanh lá, bàn hàng hoàn hồng, xe nâng tím.
    - Dòng cuối đếm người theo khu (`footNx`).
    - Quét ảnh: bỏ hàng Trực và người ghi "—".
- Dữ liệu sửa trực tiếp (nx):
  - Tạo lichtuan w20261221 gồm 11 người theo ảnh lịch 21–27/12; không đưa Hoàng Hiếu và Xuân Tiến (ảnh ghi "—"). Tạo cauhinh/lichtuan với danh sách này.
  - Ô 21/12 theo sơ đồ đã duyệt (ô sửa tay ✎). Oanh: Khu kiểm hàng đến, ghi chú "+ Bàn hàng hoàn BEST 2".
  - 22–27/12: điền theo vị trí gần nhất (88 ô, không có ✎).
    - Hoài Nam: Lên kệ hàng đến (vị trí đứng nhiều nhất trong file phân vị trí 01–17/12).
    - Nhật Minh: Nhận hàng hoàn, để không trùng MB 1 với Thảo Anh.
  - Bản sao: scratchpad w21/nx_w21_before_fill.json.
- Đã kiểm tra trên trang thật (chặn ghi): nx, hn1, hn2 đều hiển thị đúng, không có lỗi trang; hn1 vẫn có bước Quy tắc và Thống kê.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad ot2/nx_cc_backup.json, ot2/nx_hotro_backup.json): ghi tăng ca Nhập xuất còn thiếu, lấy từ file phân vị trí NX 01–17/12 (giờ tăng ca = "tăng ca đến" trừ giờ hết ca). Người dùng chọn ghi cả Lịch công lẫn Đóng góp, và chỗ nào hai nguồn lệch thì lấy số lớn hơn.
  - Lịch công nx: 25 ngày được thêm `ot` (otNote "Tăng ca <vị trí> Xh (file phân vị trí)"); 3 ngày được nâng lên: Quang Thắng 03/12 từ 1h lên 4h (nhận hàng hoàn 18:00–22:00), Quang Thắng 09/12 từ 0,5h lên 1h, Thùy Trang 05/12 từ 1h lên 1,5h.
  - Đóng góp nx: thêm 25 lượt tăng ca, id `pv_<ngày>_<tên>_nhap-xuat-tra-ha`, bộ phận "Nhập Xuất- Trả hàng hoàn", có giờ từ–đến, ot true, src "phan-vi-tri". Sửa 3 lượt hs_ ở trên lên số lớn hơn.
  - Người được thêm: Thanh Dung (03, 06, 07, 08, 11, 12, 15/12), Oanh (05, 06, 08, 11, 12, 15, 16/12), Tiến Sĩ (06, 10, 11, 12, 14, 15, 16/12), Văn Nam (11, 12, 16/12), Hoài Nam 05/12.
  - Phúc Trường 06/12 đã ghi ở hn1 từ trước nên bỏ qua.
  - Sau khi ghi: Lịch công nx có 41 ngày có tăng ca; Đóng góp nx có 37 lượt tăng ca.
  - Còn dở: từ 18/12 chưa có file phân vị trí nên chưa đối chiếu tăng ca.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad ot2/hn1_w21_before_pm.json, nx_w21_before_pm.json, nx_cc_ngocanh_21.json): cập nhật vị trí chiều 21/12 theo sơ đồ T1 người dùng gửi.
  - hn1 lichtuan w20261221: Thùy Dương chiều chuyển từ Nhặt hàng sang B8; Minh Phương chiều chuyển từ B8 về Nhặt hàng. Các ô khác giữ nguyên: Khiêm phát hàng; M6 Huyền Trang; M4 Thu Hà; M2 Ngọc Huyền; Quyết đơn bộ; Phương Thảo và Thanh Tâm nhặt hàng; Quang Thắng B13; Xuân B9. Chiều không ai quấn bỉm.
  - Hoàng Ngọc Anh (người Nhập xuất, sáng ở Bàn hàng hoàn BEST 1) chiều sang T1 nhặt hàng. Theo quy tắc, không thêm Ngọc Anh vào lịch T1; chỉ ghi bên nx:
    - nx lichtuan: ô chiều đổi thành "Hỗ trợ T1 – Nhặt hàng".
    - Lịch công nx: posPM đổi thành "Hỗ trợ T1 - Nhặt hàng · Ca HC".
    - Chưa ghi lượt Đóng góp (chưa biết giờ cụ thể; file hiệu suất sẽ tự ghi khi nhập).
- **21/12** commit 462dc13: sửa tab Xếp lịch tuần. Trước đây, tuần nào chưa lưu lịch thì hiện danh sách nhân viên đã lưu gần nhất, nên tuần 14/12 của Nhập xuất hiện cả Đức Mạnh, dù tuần đó Đức Mạnh làm ở Tầng 1.
  - Nay tuần chưa lưu chỉ hiện người có Lịch công ở trang đó trong đúng tuần đó. Ca, giới tính, loại lấy theo danh sách đã lưu.
  - Ngày không có công: tính là nghỉ. Ngày nửa công: nghỉ buổi còn lại, dựa vào posAM/posPM; nếu không có thì ≤4,5 giờ là làm sáng, còn lại là làm chiều.
  - Tuần không có Lịch công nào thì vẫn dùng danh sách đã lưu.
  - Chỉ lưu khi người dùng sửa, không tự ghi.
  - Tuần đã lưu không đổi.
  - Đã thử trên bản trong máy (chặn ghi):
    - nx: tuần 14/12 và 07/12 không còn Đức Mạnh.
    - hn2: tuần 07/12 có Đức Mạnh, đúng vì tuần đó Đức Mạnh có Lịch công ở hn2.
    - Không có lệnh ghi, không lỗi trang.

## 2026-12-21 — d2443ad (code 751f959 + merge f3a67c9): Xếp lịch tuần có nút "⟳ Cập nhật từ Lịch công" (mọi trang: hn1, hn2, nx)
- Người dùng yêu cầu thêm nút cập nhật danh sách nhân viên đi làm của tuần, lấy từ Lịch công sang Xếp lịch tuần. Người dùng đã chọn "Đưa lên trang thật".
- Nút này dùng cho **cả tuần đã lưu**. Nó bổ sung cho 462dc13 (tuần chưa lưu thì tự lấy theo Lịch công), không thay thế.
- Code (`public/app/index.html`):
  - Đọc `chamcong` của 7 ngày trong tuần đang xem. Ai có giờ > 0 (hoặc giờ trống) ít nhất một ngày thì tính là đi làm.
  - Ngày nghỉ tính giống `autoStaff`:
    - 0 giờ, hoặc không có ngày đó: nghỉ cả ngày.
    - Nửa công (đến 5,25h): theo posAM/posPM; nếu không có thì ≤4,5h là làm sáng, còn lại là làm chiều.
    - Nửa ngày mà lịch tuần đã chọn sẵn sáng/chiều thì giữ nguyên.
  - Trước khi ghi có bản xem trước: thêm ai, sửa ngày nghỉ của ai, ai không có trong Lịch công. Chỉ ghi khi bấm "Áp dụng"; người không có trong Lịch công chỉ bị bỏ khi tích ô.
  - Người mới lấy giới tính, ca, bàn cố định, loại từ danh sách đã lưu.
  - Không tự xếp lại lịch: sau khi áp dụng phải bấm "Sắp xếp lại".
- 18/12, 5a87acf: tab Lịch công tầng 2 có bảng "Tổng hợp đóng đơn đôi / đơn nhiều". Bảng đếm buổi có `sub` đôi/nhiều trong `lichtuan`, theo khoảng ngày; mặc định là tháng đang xem.
- Không sửa dữ liệu trên web. Lúc thử, mọi lệnh ghi đều bị chặn.

## 2026-12-21 — SOC: dữ liệu thật, đăng Bản tin Tết Dương lịch 2027 (commit 3b262cb, không deploy functions)
- Người dùng gửi link Shopee Uni bài 29014 và cho phép mở máy chủ ảnh `down-vn.img.susercontent.com` trong môi trường khoHN. Claude đọc bài một lần theo yêu cầu; bản tin là ảnh.
- Người dùng duyệt ("có") đưa lên SOC.
- `soc/lib/mock-data.ts` được thay bằng `soc/lib/live-data.ts`: 1 thông báo, 7 sự kiện lịch vận hành, 3 nguồn.
- Bỏ dải "DỮ LIỆU MINH HỌA" và trung tâm phê duyệt minh họa. Trang /soc/phe-duyet/ chỉ còn lời giải thích, không có trong menu.
- Chỉ đổi `public/soc/` (qua GitHub), không deploy functions. Không sửa dữ liệu Kho HN trên web.
- **Thêm bài mới:** sửa `soc/lib/live-data.ts`, chạy `npm run check` trong `soc/`, rồi commit và đẩy lên. Chỉ thêm bài người dùng đã duyệt trong chat.
- Còn dở: theo dõi Google Alerts, kiểm tra lại ngày 23/12 và đánh giá ngày 27/12.
- **21/12** commit 872b74e: đã gộp nút "⟳ Cập nhật từ Lịch công" của phiên khác (751f959); không có xung đột với phần tự lấy danh sách theo Lịch công.
  - Thêm: bấm "+ Thêm nhân viên" ở tuần chưa lưu thì tắt chế độ tự lấy, để dòng mới không bị ghi đè.
  - Đã thử nx tuần 14/12: danh sách 12 người; bấm Cập nhật từ Lịch công thì báo "đã khớp"; không có lệnh ghi, không lỗi trang.
  - Nút sắp xếp ở mỗi tầng: T2 là "Sắp xếp lại" (thẻ Quy tắc); T1 là "Sắp xếp" (thẻ 2, t1Card); NX là "Điền ô trống theo vị trí gần nhất".
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/bk/*_lichtuan_backup.json): người dùng bảo "đồng bộ lại". Đã đồng bộ các tuần đã lưu (từ 30/11) với Lịch công, theo cùng luật của nút "Cập nhật từ Lịch công".
  - Cách làm: so tên kiểu bỏ dấu (nên "Đình Bích Ngọc" khớp với "Đinh Bích Ngọc", "Nguyên Phúc Trường" khớp với "Nguyễn Phúc Trường"); bỏ qua tạp vụ (Quyết) và người hỗ trợ; không xóa ai.
  - hn1:
    - w20261130: thêm Đào Bá Dương, sửa 10 ngày nghỉ.
    - w20261207: Vinh Quý 12/12 làm chiều.
    - w20261214: Phương Thảo nghỉ 17/12.
  - hn2:
    - w20261214: sửa 21 ngày nghỉ.
    - w20261221: thêm Ngô Anh Tú, Trần Duy Nhất. Giữ nguyên Trần Vinh Quý (chờ xếp ca, chưa có công) và Trần Thị Hành (đã có vị trí 21/12).
  - Không đụng: hn2 w20261019 (Lịch công tháng 10 lệch nhiều so với lịch tuần cũ); hn2 w20261109 và w20261123 (không có Lịch công); nx w20261221 đã khớp.
  - Còn dở: Lịch công hn2 có tên viết sai "Đình Bích Ngọc", "Nguyên Phúc Trường" (sẽ thành hai người khác nhau trong thống kê). Chưa sửa, chờ người dùng đồng ý.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn2_cc_before_rename.json, hn2_w21_before_qh.json, hn2_cfg_before_qh.json): làm theo lời người dùng.
  - Lịch công hn2: sửa tên sai thành tên đúng.
    - "Đình Bích Ngọc" → "Đinh Bích Ngọc": 12 ngày, 15–27/12.
    - "Nguyên Phúc Trường" → "Nguyễn Phúc Trường": 9 ngày, 02, 03 và 21–27/12.
    - Cách sửa: tạo bản ghi mới theo id của tên đúng, xóa bản ghi cũ. Không trùng ngày nào. Các bảng khác không có tên sai.
  - hn2 w20261221: Trần Vinh Quý nghỉ cả tuần (LN 21–27/12).
  - Trần Thị Hành là tạp vụ hỗ trợ vận đơn, không có Lịch công là đúng:
    - Trong tuần: type TP; ô 21/12 khóa sửa tay "Tập kết lô (bàn tạp vụ)".
    - Quy tắc T2 (cauhinh config.people): "chỉ làm" Tạp vụ (hỗ trợ vận đơn) cả ngày.
    - Thêm vào danh sách đã lưu hn2 với type TP, Ca 1.
  - Chị Quyết (hn1) đã là tạp vụ (TP) từ trước, không đổi.
  - Đã thử "Sắp xếp lại" ở hn2 trên bản trong máy (chặn ghi): Hành được xếp Tạp vụ 22–27/12, giữ ô 21/12; Quý không có ô nào; không lỗi trang.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn2_cfg_before_pack.json): người dùng nói "Hành chỉ đóng gói thôi".
  - Quy tắc T2 của Trần Thị Hành đổi thành "chỉ làm" Đóng gói cả ngày (thay cho Tạp vụ).
  - Ô 21/12 vẫn giữ "Tập kết lô (bàn tạp vụ)" theo sơ đồ đã duyệt.
  - Thử "Sắp xếp lại" trên bản trong máy (chặn ghi): Hành được xếp đóng gói ở các bàn 22–27/12.
  - Lịch tuần trên web chưa xếp lại; chờ người dùng bấm.
- **21/12** commit b58c825: người dùng yêu cầu "đồng bộ lại theo giao diện tầng 2, màu nền trắng, các mục đã được nhấn màu thì giữ nguyên".
  - Tab Xếp lịch tuần của hn1 và nx giờ giống hn2: ô nền trắng, vị trí hiện thành thẻ màu (.tg), ô sửa tay có "✎ " trong thẻ.
  - Việc có ở tầng 2 dùng màu của tầng 2: Bàn (tím nhạt, tb), Nhặt hàng (xanh đậm, t-pick), Phát hàng (xanh, t-ship).
  - Việc riêng giữ màu cũ, dùng biến --k-*:
    - Tầng 1: Bàn 8, Máy, Đơn bộ & quấn bỉm, QB.
    - Nhập xuất: cả 6 nhóm.
  - Chú thích màu cũng đổi thành dạng thẻ.
  - hn2 không đổi; vẫn giữ nền vàng / cam cho ô đóng đơn đôi / nhiều.
  - Đã xem bằng ảnh chụp, cả chế độ sáng và tối; không lỗi trang, không có lệnh ghi.
- **21/12** commit eea8ba3: sửa thuật toán xếp tuần Tầng 1 (generateT1).
  - Quấn bỉm đầu giờ: người dùng chọn "nhặt hoặc bàn, ai ít lần hơn" và "chị Quyết đi làm thì chị quấn".
    - Tạp vụ đi làm sáng đó được chọn trước, kể cả người cố định (bỏ điều kiện !p.fix).
    - Không có tạp vụ thì chọn trong người đang nhặt hàng hoặc ở bàn thường (không bàn 8, không người cố định): không trùng hôm qua, ai ít lần nhất trong 4 tuần.
    - Đã sửa chữ quy tắc trong thẻ 2 cho khớp.
  - Người dùng thấy "Dương đóng gói cả tuần" là sai luật. Nguyên nhân: hết đợt đóng gói, code chọn giữa nhặt và kiểu đóng gói còn lại theo tỉ lệ, nên có thể đi máy → bàn liền.
    - Nay hết đợt đóng gói thì sang nhặt, đúng luật "mỗi đợt một nhóm, hết đợt đổi nhóm".
    - Người vẫn có thể ở quá đợt khi buổi đó thiếu người: web ưu tiên đủ máy / bàn trước rồi báo "thiếu người nhặt hàng".
  - Đã thử tuần 21/12 trên bản trong máy (chặn ghi), có cả trường hợp chị Quyết nghỉ T4–T6:
    - Dương: M2 ba ngày rồi sang nhặt.
    - Quấn bỉm: chị Quyết các ngày chị đi làm; Thanh Tâm (nhặt) 23/12, Thái Anh (nhặt) 24/12.
    - Không lỗi trang.
  - Còn dở: lịch tuần 21/12 trên web được xếp lúc 08:27 bằng luật cũ, chưa xếp lại; chờ người dùng.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn1_w21_before_regen.json, hn1_w21_before_anh.json, nx_w21_before_revert.json): người dùng bảo "Xếp lại tuần này".
  - Đã xếp lại hn1 w20261221 bằng luật mới (eea8ba3), giữ các ô sửa tay ✎. Chạy bằng bản HTML trong máy trên dữ liệu thật; chỉ cho ghi tài liệu tuần, chặn ghi cauhinh.
    - Kết quả: chị Quyết quấn bỉm 22–27/12; Dương M2 22–24/12 rồi nhặt 25–26/12.
    - Còn cảnh báo thiếu 1 người nhặt hàng ngày CN 27/12.
  - Sửa lại vị trí chiều 21/12: "Ngọc Ánh TV" trong sơ đồ T1 là Đào Thị Ngọc Ánh (thời vụ T1, người dùng mới thêm vào lịch tuần), không phải Hoàng Ngọc Anh bên NX.
    - hn1: Ngọc Ánh 21/12 nghỉ sáng, chiều Nhặt hàng ✎. Sơ đồ sáng không có Ngọc Ánh nên mình suy ra chị bắt đầu từ buổi chiều.
    - nx: trả Hoàng Ngọc Anh chiều 21/12 về "Bàn hàng hoàn BEST 1", cả ô lịch tuần và posPM trong Lịch công.
  - Còn dở: Đào Thị Ngọc Ánh chưa có Lịch công hn1.
- **21/12** commit ded58c3: người dùng báo "quấn đầu giờ là người khác hỗ trợ, đọc sai rule rồi xếp sai luôn". Đã đọc lại file quy tắc chốt 23/11, mục 3 và mục 8.
  - Luật đúng:
    - Chị Quyết làm "hỗ trợ đơn bộ & quấn bỉm" cả ngày; chị không phải người quấn bỉm đầu giờ.
    - Ngày chị Quyết nghỉ: người làm thay chị quấn luôn, không chọn thêm.
    - Ngày thường: tạp vụ không cố định đi làm sáng; không có thì người đang nhặt hàng hoặc bàn thường (người dùng muốn có cả người nhặt hàng), không trùng hôm qua, ít lần nhất.
  - Đã bỏ phần "chị Quyết quấn" thêm ở eea8ba3. Đã sửa chữ quy tắc trong thẻ 2.
  - Đã xếp lại hn1 w20261221 trên web (bản sao: scratchpad sync/hn1_w21_before_regen2.json). Người quấn bỉm:
    - 22/12 Ngọc Ánh (nhặt); 23/12 Thanh Tâm (nhặt); 24/12 Huyền Trang (B1).
    - 25/12 Ngọc Ánh (nhặt); 26/12 Khiêm (nhặt); 27/12 Huyền Trang (B1).
    - Ô sửa tay 21/12 giữ nguyên: Quang Thắng.
  - Bài học: hỏi người dùng về luật thì trích đúng câu trong file quy tắc, tránh hỏi mơ hồ.
- **21/12** commit 670fbd9: người dùng muốn "luân phiên cho Thắng nhặt hàng nửa ngày, chủ yếu là sáng". Người dùng đã chọn: sang nhặt khi thiếu người nhặt; buổi đó để trống B13.
  - Cột Cố định của T1 thêm lựa chọn "Bàn N · nhặt khi thiếu" (lưu fix ban, fixT, fixPick true). Danh sách đã lưu (roster) cũng giữ fixPick.
  - generateT1: sau khi đã kéo người bàn thường dư sang nhặt mà vẫn thiếu người nhặt, người fixPick sang nhặt, bàn của họ để trống, có cảnh báo. Tối đa nửa ngày: sáng đã nhặt thì chiều không kéo nữa. Buổi sáng xếp trước nên thường là sáng.
  - Dữ liệu web (bản sao: scratchpad sync/hn1_w21_before_fixpick.json, hn1_cfg_before_fixpick.json): bật fixPick cho Quang Thắng trong tuần w20261221 và trong roster hn1. Đã xếp lại tuần: sáng CN 27/12 Thắng nhặt hàng, B13 để trống.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn1_w21_before_regen3.json): lúc 08:43 trình duyệt của người dùng vẫn chạy trang cũ (bản eea8ba3, chị Quyết quấn bỉm, do trang được lưu đệm khoảng 5 phút) và bấm Sắp xếp. Lịch bị xếp lại thành chị Quyết quấn bỉm 22–27/12.
  - Không có ô sửa tay mới. Mình đã xếp lại lúc 08:44 bằng code mới. Người quấn bỉm: Ngọc Ánh, Thanh Tâm, Huyền Trang, Ngọc Ánh, Khiêm, Huyền Trang.
  - Đã dặn người dùng tải lại trang (F5) trước khi bấm Sắp xếp.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn1_w21_before_22.json): người dùng gửi sơ đồ vị trí T1 ngày mai (22/12). Đã ghi vào hn1 w20261221 dạng ô sửa tay ✎.
  - Phát hàng: Hữu Nguyên.
  - B8: Thắng sáng, Khiêm chiều (Khiêm nghỉ sáng). Thắng chiều về B13.
  - Máy: M6 Thanh Tâm, M4 Ngọc Huyền, M2 Huyền Trang.
  - Đơn bộ: Quyết.
  - Nhặt hàng: Minh Phương, Phương Thảo, Thu Hà, Ngọc Ánh.
  - Bàn: B9 Xuân, B5 Thái Anh, B3 Thùy Dương. B11, B7, B1 trống.
  - Quấn bỉm đầu giờ: Đào Thị Ngọc Ánh (sơ đồ ghi ở "Hành lang - Quấn bỉm" buổi sáng). Ghi là sáng Nhặt hàng kèm QB.
  - Tiến Anh nghỉ.
  - Sau đó xếp lại 23–27/12 bằng code mới, giữ các ô ✎, để luân chuyển tính tiếp từ ngày 22. Còn cảnh báo thiếu người nhặt CN 27/12.
- **21/12** commit 2adb691: người dùng báo tăng ca ở chính bộ phận mình mà web lại trừ giờ ("ở bộ phận mình 7h / 8h"). Nguyên nhân: lượt nhập tay không có giờ đi – về nên không tính được phần tăng ca.
  - Code: thêm ownDept(dept): hn1 = Vận Đơn Tầng 1; hn2 = Vận Đơn Tầng 2; nx = Nhập xuất / Hàng hoàn / Trả hàng hoàn.
    - Lượt vào chính bộ phận đó luôn là tăng ca: lưu ot true, otHours = số giờ; khi hiển thị cũng tính như vậy.
    - Sửa lượt từ bộ phận mình sang bộ phận khác thì bỏ cờ tăng ca.
  - Dữ liệu (bản sao: scratchpad sync/hn1_hotro_before_ownot.json): hn1 hotro 21/12, đặt ot true cho Huyền Trang, Mạnh Khiêm, Quang Thắng (mỗi người 1 giờ ở Vận Đơn Tầng 1). Các bộ phận mình khác (hn1 có 74 lượt, nx 36 lượt) đã đúng từ trước.
  - Còn hỏi: Trần Ngọc Huyền 21/12 hỗ trợ Vận Đơn Tầng 2 1 giờ, không có giờ đi – về nên chưa biết có phải tăng ca không.
- **21/12** (chỉ sửa dữ liệu trên web; bản sao: scratchpad sync/hn1_hotro_huyen_before.json): người dùng xác nhận Trần Ngọc Huyền 21/12 hỗ trợ Vận Đơn Tầng 2 là tăng ca 17:00–18:00. Đã ghi from 17:00, to 18:00, ot true, otHours 1.

## 21/12/2026 — Tăng ca T1 tuần 14–20/12 theo lịch duyệt (ảnh)
- Không đổi code. Sửa dữ liệu trực tiếp trên web theo ảnh lịch T1 có dấu "TC xh ✓". Người dùng chọn "Theo ảnh (đã duyệt)": thêm lượt còn thiếu, sửa lượt khác số theo ảnh, giữ lượt chỉ có trên web.
- Lịch công: cột `ot` + otNote "Tăng ca Vận đơn Xh (lịch duyệt)" ghi ở site có công ngày đó. Hữu Nguyên và Vinh Quý ở hn2, Mạnh Khiêm ở nx, còn lại ở hn1.
- Đóng góp (hotro): dept "Vận Đơn Tầng 1", ot true.
  - Sửa hours/otHours các lượt hs_ từ hiệu suất cho khớp ảnh.
  - Lượt mới có id `lc_<yyyymmdd>_<ccbase>_van-don-tang-1`, src "lich-duyet".
  - Tổng 30 lượt × (cc + hotro) = 60 thay đổi. Kiểm tra lại: 0 lệch.
- Bản sao lưu nằm ở scratchpad tc/*_backup.json.
- Còn dở:
  - Tiến Anh 19/12 và Hữu Nguyên 16/12 vẫn giữ thêm lượt hỗ trợ NX 1h tăng ca (nhập tay trước đó), cần hỏi xem có trùng không.
  - Ảnh có thể còn dòng bên dưới Phùng Duy Hiếu.

## 21/12/2026 — Hoàn tác tăng ca theo ảnh
- **QUY TẮC** (người dùng dặn): giờ trong lịch duyệt (ảnh "TC xh ✓") chỉ là **giờ đề xuất**. **Giờ tăng ca thực tế căn cứ theo file hiệu suất.** Không nhập tăng ca từ ảnh lịch.
- Đã hoàn tác cả 60 thay đổi của mục trước:
  - chamcong trả về bản sao lưu;
  - hotro hs_ trả về số từ hiệu suất;
  - xóa các lượt `lc_`.
- Đối chiếu 14–17/12 sau khi hoàn tác: hn1 và nx khớp file hiệu suất.
- Còn dở:
  - Tăng ca MABANG (hn2) trong file hiệu suất chưa từng nhập lên hn2, ví dụ Hữu Nguyên 14/12 1h và 16/12 1,5h, Vinh Quý 15/12 1h. Chờ người dùng quyết.
  - 18–20/12 chưa có file hiệu suất (file hiện có chỉ đến 17/12).

## 22/12/2026 — Đóng góp 21/12: Minh Phương vẫn bị trừ giờ
- Người dùng báo "vẫn sai?": Minh Phương 21/12 ghi 1h ở Vận Đơn Tầng 1 nhưng không có nhãn tăng ca, "ở bộ phận mình 7h / 8h".
- Nguyên nhân: lượt được lưu 21/12 17:01 từ trang còn mở bản cũ (trước 2adb691) nên thiếu ot/otHours. Lần sửa dữ liệu hôm đó chưa có lượt này.
- Dữ liệu sửa trực tiếp: hn1 hotro `20261221_hoang-minh-phuong-b1wi8u_mxx3urfh`, đặt ot true, otHours 1. Bản sao: scratchpad p21/phuong_before.json. Không đổi code.
- Còn dở: tab mở lâu vẫn chạy bản cũ, có thể ghi thiếu hoặc đè dữ liệu (đã gặp 2 lần). Đã đề xuất cho web tự báo khi có bản mới, chờ người dùng.

## 22/12/2026 — Quy tắc cộng / trừ giờ khi ghi Đóng góp (commit c974ea2)
- **QUY TẮC** (người dùng dặn): lượt ghi tay ở tab Đóng góp:
  - bỏ trống giờ đi – về (bộ phận mình hay bộ phận khác) → tăng ca, cộng thêm, không trừ giờ làm bình thường;
  - có giờ đi – về → phần ngoài giờ làm chính thức cộng, phần trong giờ làm trừ. Áp dụng cả khi ghi vào chính bộ phận mình.
- Code: hàm otRule() trong public/app/index.html. Chỉ gõ một đầu giờ thì suy đầu kia từ số giờ. Ngày có giờ làm 0 thì cộng hết. Dòng tóm tắt mỗi ngày thêm "tăng ca +Xh".
- Lượt nhập từ file (có src) mà không có giờ đi – về: giữ cách tính cũ, vì số giờ trong ca của file là số thật.
- Không sửa dữ liệu trên web. Đã đối chiếu mọi lượt đang có ở hn1, hn2, nx: không lượt nào đổi cách tính.
- Còn dở: tăng ca ghi ở Đóng góp chưa tự ghi sang cột tăng ca của Lịch công, đang hỏi người dùng.

## 22/12/2026 — Tăng ca ở Đóng góp tự ghi sang Lịch công (commit bfef369)
- Người dùng chọn "Tự ghi sang Lịch công". Code: syncOT() / savedOT() trong public/app/index.html.
  - Ghi, sửa hoặc xóa lượt ở Đóng góp → tính lại tổng tăng ca của người đó trong ngày, ghi vào chamcong `ot` cùng site; otNote kết thúc bằng "(ghi ở Đóng góp)".
  - Ô đã có số mà không có dấu này (từ file hiệu suất, hoặc sửa tay trên Lịch công) → giữ nguyên, web báo ra.
  - Nhập file hiệu suất: dòng tăng ca đang mang dấu này được chọn sẵn để thay bằng số của file.
  - Người chưa có công ngày đó trên Lịch công → không tạo công, chỉ báo.
- Dữ liệu sửa trực tiếp (9 lượt từ 18/12, chưa có file hiệu suất; bản sao: scratchpad p21/*_cc_backup.json):
  - hn1: Tiến Anh 19/12; Minh Phương, Huyền Trang, Mạnh Khiêm, Quang Thắng, Thanh Tâm, Ngọc Huyền 21/12 (mỗi người 1h).
  - hn2: Ngô Thị Dung 19/12 1h, Thảo Anh 20/12 0,5h.
- Còn dở:
  - hn2 trước 18/12: 11 lượt tăng ca ghi tay ở Đóng góp chưa có trên Lịch công, và 4 lượt 06/12 không có công trên Lịch công. Chờ người dùng quyết việc nhập tăng ca tầng 2 từ file hiệu suất 01–17/12.
  - Người có tăng ca ghi tay nhưng file hiệu suất không có tăng ca: số ghi tay không tự mất, phải xóa tay.

## 22/12/2026 11:07 — Nhập xuất: tab Tem thùng và Kiểm tồn (commit 79b2af5, nhánh claude/clever-franklin-2gbnpc)
- **CHƯA LÊN WEB THẬT.** Muốn lên: merge vào nhánh `claude/adoring-pascal-k6jx2b` và đăng lại functions (COLS có thêm `kiemton`). Đang chờ người dùng đồng ý.
- Người dùng cần: (1) lịch kiểm tồn kho; (2) import file nhập/xuất là có PDF để in, ghi rõ từng thùng có SKU nào, bao nhiêu.
- Code: `public/nhapxuat.js` (chỉ trang nx), khung và CSS trong `public/app/index.html`.
- Tem thùng: theo tem mẫu người dùng gửi: mã vạch Code 128 `<mã khách>-<mã phiếu>-<số thùng>`, số thùng/tổng thùng, mã khách-tên khách, bảng SKU + tên + PCS.
  - Khổ mặc định 100×100 mm là ước lượng từ ảnh. Dòng tổng SKU/PCS cuối tem là phần thêm so với mẫu, tắt được.
  - Tự nhận tên cột Việt/Trung/Anh, dải thùng "1-5", ô gộp, nhiều phiếu trong một file. Có lỗi thì không tạo PDF. Không lưu gì lên web; tên khách nhớ trên từng máy (localStorage `kho-khach`).
  - Chưa có file Excel nhập/xuất thật của người dùng để thử, mới thử với file tự dựng.
- Kiểm tồn: đọc file theo mẫu Excel của kho (STT, SKU, Location, Qty hệ thống, SLTT, Chênh lệch, Nhóm; sheet 库存冻结, 系统无库存). Chia đều theo vị trí kệ, xếp người có đi làm theo Xếp lịch tuần.
  - Bảng `kiemton`: đợt (type "ky") + từng ngày (type "ngay"); số đếm dòng i ở trường `c<i>`. rows chỉ thêm vào cuối, không đổi thứ tự.
  - "Còn lệch" = chênh lệch SKU bù số đóng băng: là suy đoán (3 SKU trong ảnh lệch -1 đều nằm trong 库存冻结), chưa hỏi người dùng.
- Dữ liệu trên web: không sửa gì.

## 22/12/2026 11:48 — Tem thùng: khổ tem (commit f4cedef, nhánh claude/clever-franklin-2gbnpc)
- Người dùng: tem sẵn ở kho là **100×150 mm**, nhưng để sẵn vài khổ để chọn. Mặc định 100×150; có thêm 150×100 (ngang), 100×100, 100×80, 80×80. Khổ đã chọn nhớ theo từng máy (localStorage `kho-kho-tem`).
- Đã thử cả 5 khổ: đúng cỡ trang, mã vạch đọc được bằng phần mềm. Chưa in thử trên máy in của kho.
- Không sửa dữ liệu trên web. Vẫn **chưa lên web thật**, chờ người dùng đồng ý.

## 2026-12-22 — SOC: kế hoạch cải tiến giao diện (chưa sửa code, không deploy)
- **QUY TẮC ƯU TIÊN SỐ 1 (người dùng dặn):** kiểm tra kỹ và lên kế hoạch trước khi sửa. Kế hoạch phải có **hình minh họa**. Chờ người dùng đồng ý rồi mới làm.
- Đã khảo sát dự án mở làm tham khảo: shadcn/ui, shadcn-admin, big-calendar, full-calendar (MIT); upptime (MIT), gatus, miniflux (Apache); Open Terms Archive (EUPL) và openstatus, FreshRSS (AGPL) chỉ lấy ý tưởng, không chép mã.
- Đã kiểm tra 6 trang SOC trên máy tính và điện thoại. Lập kế hoạch 6 bước kèm 5 hình mẫu: Tổng quan 14 ngày tới + đếm ngược, bảng ĐVVC × ngày, bảng trong bài + mục lục, bản in A4, giao diện điện thoại.
- Kế hoạch và hình chỉ nằm trong phiên (thư mục `/home/user/soc-mau/`), chưa đưa vào repo. Đang chờ người dùng duyệt.
- Không sửa dữ liệu trên web.

## 22/12/2026 11:55 — ĐÃ LÊN WEB: tab Tem thùng ở /nx/ (commit 7e731e2, đã đẩy vào claude/adoring-pascal-k6jx2b)
- Người dùng xem hình giao diện rồi dặn: "làm phần tem xuất kho trước". Chỉ đưa Tem thùng lên; không đăng lại functions vì tab này không lưu gì lên máy chủ.
- **Kiểm tồn đang ẩn**, chờ người dùng duyệt. Bật lại: bỏ dấu ghi chú HTML ở nút tab và ở #ktView trong `public/app/index.html`, rồi đăng lại functions (bảng `kiemton`).
- Đã thử trên trang thật (chặn ghi): chọn file là tải PDF 100×150, mã vạch đọc được; hn1, hn2 không đổi.
- Không sửa dữ liệu trên web.
- Còn dở: chưa thử với file Excel xuất kho thật, chưa in thử trên máy in của kho.

## 22/12/2026 — SOC bước 0: đồng bộ giao diện với Kho HN (commit 576dbdc, ĐÃ LÊN WEB)
- Người dùng duyệt kế hoạch có hình mẫu (k0–k6) và nói "Duyệt, làm bước 0".
- Đã đổi: biến màu Kho HN (sáng/tối), phông Nunito, menu nút tròn (bỏ thanh bên trái và menu trượt điện thoại), thẻ bo 20 px, nút "Giao diện" dùng chung khóa `kho-theme` với Kho HN (chọn tối ở Kho thì SOC cũng tối). Mục menu "Lịch sử thay đổi" rút thành "Lịch sử".
- Chỉ sửa `soc/` và `public/soc/`. Không sửa web Kho HN, không đăng lại functions.
- Kiểm thử 34/34 trong máy và trên khohn.pages.dev; /, /hn1/, /hn2/ vẫn 200.
- Không sửa dữ liệu trên web.
- Còn dở: bước 1–6 của kế hoạch SOC, chờ người dùng bảo làm tiếp. 3 câu hỏi chưa trả lời: lịch 14 hay 7 ngày, bản in 1 hay 2 trang, thứ tự bước.

## 22/12/2026 — SOC bước 1: sửa nhỏ (commit 63459cb, ĐÃ LÊN WEB)
- Người dùng nói "Làm bước 1". Đã sửa: chữ "quản trị viên" thành "người dùng duyệt"; ẩn nút danh mục có 0 bài; dưới ô chọn ngày ở Tra cứu ghi lại ngày đã chọn theo ngày/tháng/năm; gộp ô "Phát hiện" và "Thu thập" khi cùng giờ (dữ liệu vẫn giữ hai mốc riêng).
- Chỉ sửa `soc/` và `public/soc/`. Không đăng lại functions, không sửa dữ liệu trên web. Kiểm thử 38/38 trong máy và trên web thật.
- Còn dở: nhãn "Đang hiệu lực" hiện cả khi bài chưa tới ngày hiệu lực (bản tin Tết từ 28/12), chờ người dùng đồng ý sửa. Bước 2–6 chờ người dùng bảo làm.

## 22/12/2026 — Nguồn giờ tăng ca (chỉ ghi chú)
- **QUY TẮC** (người dùng xác nhận): giờ tăng ca trên Lịch công lấy theo **file hiệu suất**, kể cả khi khác "giờ chốt (HC-NS)" của báo cáo Tăng ca trên app.vtbfulfillment.com.
- app.vtbfulfillment.com phải đăng nhập, chưa xem được số liệu. Theo mã giao diện công khai: báo cáo Tăng ca và báo cáo Hiệu suất đều có nút tải Excel. Đã thêm trang này vào danh sách mạng được phép của môi trường khoHN.
- Người dùng chọn **chưa nhập** tăng ca tầng 2 ngày 01–17/12.
- Còn dở: chờ file hiệu suất từ 18/12.

## 22/12/2026 — SOC: nhãn hiệu lực theo ngày + bước 2 (commit b31f3bf, ĐÃ LÊN WEB)
- Người dùng nói "Sửa nhãn và làm bước 2".
- Nhãn hiệu lực tự đổi theo ngày xem (giờ Việt Nam): bản tin Tết hiện "Sắp hiệu lực", từ 28/12 thành "Đang hiệu lực", sau 12/01 thành "Hết hiệu lực". Bộ lọc Trạng thái ở Tra cứu theo cùng cách tính.
- Bước 2: thêm lịch 10 hãng vận chuyển (lấy/giao/trả và bưu cục) và 4 bảng hạn bàn giao vào `soc/lib/live-data.ts`, đọc lại từng ô từ ảnh bản tin gốc. Chưa hiển thị trên web, dùng cho bước 3, 5, 6.
- Khi thêm bài mới có bảng: thêm dữ liệu vào hai danh sách trên và thêm phần đối chiếu trong `soc/tests/unit/tables.test.ts`.
- Kiểm thử: 36 kiểm thử dữ liệu, 40 kiểm thử giao diện, đạt cả trên web thật. Không đăng lại functions, không sửa dữ liệu trên web Kho HN.
- Còn dở: bước 3–6 chờ người dùng bảo làm.

## 22/12/2026 — SOC bước 3: Lịch vận hành (commit 2fdf395, ĐÃ LÊN WEB)
- Người dùng nói "Làm bước 3" (theo hình mẫu k2). Trang /soc/lich-van-hanh/ có 3 cách xem: bảng hãng vận chuyển × ngày (mặc định), danh sách (như cũ), lịch tháng kiểu lịch giấy của Kho HN.
- Có khung "Cần nhớ cho kho" và phần nguồn. Nút "Bản in A4" trong hình mẫu để dành cho bước 6.
- Kiểm thử: 41 kiểm thử dữ liệu, 44 kiểm thử giao diện, đạt cả trên web thật. Chỉ sửa `soc/` và `public/soc/`, không đăng lại functions, không sửa dữ liệu trên web Kho HN.
- Còn dở: bước 4–6 chờ người dùng bảo làm. Trước bước 4 cần biết Tổng quan hiện 14 hay 7 ngày.

## 22/12/2026 — SOC bước 4: Tổng quan 14 ngày tới (commit 628f3fc, ĐÃ LÊN WEB)
- Người dùng chọn lịch 14 ngày (theo hình mẫu k1, điện thoại theo k5). Trang /soc/ có lịch giấy 14 ngày tới, 4 thẻ đếm ngược, thông báo mới và nguồn dữ liệu dạng gọn (bấm vào nguồn để xem ghi chú).
- Nhãn trong ô lịch giờ ghi riêng cho từng ngày, lấy từ bảng hạn của bản tin và có kiểm thử đối chiếu. Lịch tháng ở trang Lịch vận hành dùng chung nên cũng đổi theo.
- Kiểm thử: 46 kiểm thử dữ liệu, 46 kiểm thử giao diện, đạt cả trên web thật; có thử giả lập ngày xem 01/01, 03/01, 09/01, 20/01. Chỉ sửa `soc/` và `public/soc/`, không đăng lại functions, không sửa dữ liệu trên web Kho HN.
- Còn dở: bước 5–6 chờ người dùng bảo làm. Trước bước 6 cần biết bản in 1 hay 2 trang.

## 22/12/2026 — SOC bước 5: trang chi tiết bài (commit a187bcb, ĐÃ LÊN WEB)
- Người dùng nói "Làm bước 5" (theo hình mẫu k3). Trang chi tiết có bảng thật, ô hồng cho hạn rơi vào sau ngày lễ, mục lục bên phải (điện thoại: thu gọn ở trên), từng mục mở/thu gọn được. Không đổi nội dung đã duyệt.
- Kiểm thử: 51 kiểm thử dữ liệu, 48 kiểm thử giao diện, đạt cả trên web thật. Chỉ sửa `soc/` và `public/soc/`, không đăng lại functions, không sửa dữ liệu trên web Kho HN.
- Lưu ý: không chạy lint cùng lúc với `test:e2e` (tranh thư mục `test-results`). Nếu mở web ngay trước khi đẩy thì bản cũ có thể còn trong bộ nhớ đệm khoảng 5 phút.
- Còn dở: bước 6 (bản in A4) chờ người dùng bảo làm và chọn 1 hay 2 trang.

## 22/12/2026 — SOC bước 6: bản in A4 (commit 6e8bb3c, ĐÃ LÊN WEB)
- Người dùng chọn bản in 2 trang (theo hình mẫu k6). Trang 1: hãng vận chuyển, bưu cục, hạn kênh Nhanh, mốc khác. Trang 2: Hàng cồng kềnh, Tự vận chuyển, cần nhớ cho kho, điểm chưa xác minh. Nút "Bản in A4" ở /soc/lich-van-hanh/.
- Kiểm thử: 52 kiểm thử dữ liệu, 50 kiểm thử giao diện, đạt cả trên web thật; xuất thử PDF từ web thật ra đúng 2 trang A4. Chỉ sửa `soc/` và `public/soc/`, không đăng lại functions, không sửa dữ liệu trên web Kho HN.
- Kế hoạch làm lại giao diện SOC (bước 0–6) đã xong. Còn dở: xem lại thử nghiệm Google Alerts ngày 23/12 và 27/12.

## 23/12/2026 — Vị trí tầng 1 ngày 23/12 theo sơ đồ (chỉ sửa dữ liệu trên web)
- hn1 lichtuan w20261221: nhập ô ngày 23/12 theo ảnh sơ đồ (manual). Ảnh không ghi ngày; khớp 23/12 theo người đi làm (Thái Anh sáng, Mạnh Khiêm chiều, Phương Thảo và Tiến Anh nghỉ).
  - B8 Thái Anh sáng / Mạnh Khiêm chiều; M6 Thanh Tâm; M4 Ngọc Huyền; M2 Huyền Trang; B9 Xuân; B7 Ngọc Ánh; Đơn bộ Quyết; Phát Hữu Nguyên; Nhặt: Minh Phương, Thùy Dương, Quang Thắng, Thu Hà.
- Quang Thắng: lịch tuần và Lịch công đang ghi nghỉ 23/12 nhưng sơ đồ có tên. Đã bỏ nghỉ trong lịch tuần. **Lịch công chưa sửa**, đang hỏi người dùng (đi làm thật không, đổi nghỉ sang ngày nào).
- Quấn bỉm đầu giờ 23/12: sơ đồ chỉ có chị Quyết ở Hành Lang, không có người hỗ trợ → không gán ai (trước đó máy xếp Thái Anh, nay ở B8).
- Giữ nguyên 24–27/12: thử xếp lại thì Ngọc Huyền đóng gói 6 ngày liền nên không dùng. Bản sao: scratchpad p21/hn1_w21_before_23.json.
- **23/12, bổ sung** (người dùng xác nhận): Quang Thắng **đổi lịch nghỉ 23/12 sang 24/12**. Đã sửa hn1: Lịch công 23/12 làm 8h, 24/12 nghỉ; lịch tuần 24/12 nghỉ (B13 để trống). Không tính nghỉ đột xuất. Bản sao: scratchpad p21/thang_before.json.

## 23/12/2026 — SOC: kiểm tra giữa kỳ Google Alerts (không sửa code, không deploy)
- 09:07: cả 3 nguồn cấp đọc được, đều trống (0 mục). Nguồn cấp không giữ tin cũ lâu nên có thể đã sót tin giữa hai lần kiểm tra. Không truy cập trang Shopee/TikTok.
- Còn dở: đánh giá cuối ngày 27/12.

## 23/12/2026 — Ô chọn từ danh sách (commit 2cd66c5)
- Người dùng báo: ô nhân viên đã có tên thì phải xóa mới chọn được người khác (trình duyệt chỉ gợi ý mục khớp chữ đang có).
- Code: khối "Ô chọn từ danh sách" ở đầu phần script của public/app/index.html, áp dụng cho mọi ô có danh sách (Lỗi, Đóng góp, Lịch công, Vật tư…).
  - Bấm vào ô đang có một mục trong danh sách → tạm để trống, chữ cũ hiện mờ, danh sách hiện đủ. Không chọn mà rời ô → trả lại chữ cũ. Phím ← → Esc lấy lại chữ để sửa; Backspace xóa hẳn.
  - Đọc giá trị các ô này trong lúc đang bấm thì dùng pickVal(el).
- Không sửa dữ liệu trên web.

## 23/12/2026 — Đóng góp tầng 1: hai lượt lên kệ hàng hoàn (chỉ sửa dữ liệu trên web)
- Theo ảnh người dùng gửi (ảnh không ghi ngày, ghi theo ngày gửi 23/12): Thanh Tâm và Ngọc Huyền 14:30–17:00 sang Nhập xuất, lên kệ hàng hoàn.
- hn1 hotro: mỗi người 2,25h (trừ nghỉ 15:00–15:15), bộ phận "Nhập Xuất- Trả hàng hoàn", trong giờ làm nên trừ giờ ở bộ phận mình, không có tăng ca.

## 24/12/2026 — Nhập xuất: đóng thùng bằng PDA, BẢN CHẠY THỬ (commit a533d7f, chỉ ở nhánh claude/clever-franklin-2gbnpc, CHƯA LÊN WEB)
- Người dùng cần: xuất toàn bộ kho, nhiều người đi lấy hàng, biết ai đóng thùng nào, báo xong là web tự thống kê SKU và số lượng. Chọn dùng PDA; kệ và sản phẩm đều có mã vạch. Duyệt làm bản thử, **chưa duyệt đưa lên web thật**.
- Code:
  - `/dong-thung/` (public/dong-thung/): màn hình PDA. Quét tem thùng → kệ → SKU → gõ số hoặc quét từng cái → quét lại tem thùng là đóng xong. Viết JavaScript cũ, không dùng `?.` và `??`, vì trình duyệt PDA có thể cũ.
  - Tab "Đóng thùng" ở /nx/ (public/dongthung.js): tạo đợt từ file, chia dãy, theo dõi, in tem, Excel. Dùng lại hàm của nhapxuat.js qua `window.NX`.
  - public/dongthung-chung.js: cộng dồn nhật ký, nhận mã quét. Dùng chung cho cả hai trang.
  - lib/dongthung.js: máy chủ, `/api/nx/pack/*`. Mỗi thao tác là một dòng trong pack_ev, chỉ thêm, có uid nên gửi lại không tính hai lần. Bảng pack_* nằm trong schema.sql.
- Quy tắc: mỗi người một PIN, phiên 16 giờ; mỗi người mở một thùng một lúc; mở thùng phải có mạng, còn lại mất mạng vẫn làm được; thùng đã đóng chỉ quản lý mở lại; tem chỉ in số thùng, không in tổng. Quên PIN thì quản lý đổi; nên có 2 quản lý.
- Đã thử trên máy (dữ liệu giả lập và file xuất thật của người dùng): 56 kiểm tra máy chủ, 41 kiểm tra giao diện, tải 30 máy cùng lúc, đều đạt. Chưa thử trên PDA thật và chưa biết mã quét ra có trùng SKU / mã kệ trong file không.
- Muốn đưa lên web thật (khi người dùng đồng ý): chạy schema.sql trên D1 kho-hn, đăng lại functions, rồi merge vào nhánh claude/adoring-pascal-k6jx2b. Đăng lại functions sẽ bật luôn bảng kiemton (tab Kiểm tồn vẫn ẩn).
- Không sửa dữ liệu nào trên web.
- Bổ sung (commit abfcf98): cảnh báo trên PDA không bị dòng báo xanh che; chạy lại 41 kiểm tra giao diện đều đạt. Vẫn chưa lên web.

## 24/12/2026 16:43 — Đóng thùng bằng PDA ĐÃ LÊN WEB THẬT (commit aefe1b1)
- Người dùng bảo đẩy luôn vào Nhập xuất, không làm link thử riêng.
- D1 kho-hn: thêm các bảng pack_user, pack_sess, pack_job, pack_line, pack_box, pack_ev (trống). Không đụng bảng docs, meta.
- Đăng lại functions: deployment 2851125d (bản trước là 2e1ec369, cần thì quay lại bản này). Bảng kiemton cũng được phép dùng từ bản này, nhưng tab Kiểm tồn vẫn ẩn.
- /nx/ có tab "Đóng thùng" cho quản lý; nhân viên dùng /dong-thung/. Lần đầu mở tab phải đặt tên và mã PIN quản lý, ai mở trước thì đặt được.
- Còn dở: chưa thử trên PDA thật; chưa biết mã quét ra có trùng SKU / mã kệ trong file không (khác thì dùng "Bảng mã vạch và SKU" trong tab). Chưa in và quét thử tem ở kho.

## 24/12/2026 16:54 — Đóng thùng: tự đọc danh sách nhân viên (commit d776632, đã lên web)
- Người dùng duyệt hình minh họa rồi mới làm. Chỉ sửa public/dongthung.js, không đăng lại functions.
- Tab Đóng thùng đọc lichtuan tuần này của nx, hn1, hn2 (chỉ đọc). Tuần chưa có lịch thì lấy cauhinh/lichtuan. Một tên ở nhiều khu chỉ hiện một lần, ưu tiên Nhập xuất.
- Nhập xuất đánh dấu sẵn người đi làm hôm nay; Tầng 1 và Tầng 2 để trống. Bấm một nút để cấp mã PIN cho người đã chọn; ai có mã rồi thì giữ mã cũ.
- Người có mã PIN mà không còn trong lịch tuần: chỉ báo, không tự khóa.
- Sửa lỗi có từ bản trước: cột mã PIN bị cắt, chỉ thấy 2 số.
- Không sửa dữ liệu trên web.

## 24/12/2026 17:19 — Đóng thùng: thời gian làm của từng người (commit 70e1a36, đã lên web)
- Người dùng hỏi xem được thời gian xử lý của từng người không, dặn trừ giờ nghỉ 9:45–10:00 và 15:00–15:15; duyệt hình minh họa rồi mới làm. Trừ thêm nghỉ trưa 12:00–13:00 theo Lịch công.
- Chỉ sửa public/dongthung.js, không đăng lại functions. Tính từ pack_ev: mở thùng tới đóng xong, cộng từng đoạn giữa hai thao tác trong cùng ngày (thùng để qua đêm không tính cả đêm). Có bảng từng người, cột "Mở lúc" và "Mất" ở bảng thùng, trang "Thời gian" trong Excel.
- Giới hạn: PDA mất mạng thì giờ là lúc có mạng lại. Máy PDA có gửi giờ thao tác (cat) nhưng máy chủ chưa lưu.
- Trước đó người dùng nhờ giả lập một phiếu: chạy trên máy thử rồi gửi ảnh, tem, Excel; không ghi phiếu mẫu vào web.
- Không sửa dữ liệu trên web. Tới lúc này web chưa có quản lý nào, người dùng cần vào đặt mã PIN.

## 24/12/2026 17:33 — Đóng thùng: chọn nhân viên ngay trong đợt (commit ffe7a69, đã lên web)
- Người dùng mở đợt xuất và không tìm thấy danh sách nhân viên (nằm ở màn hình "Các đợt"). Duyệt hình rồi mới làm.
- Chưa có ai thì phần chọn nhân viên mở sẵn trong đợt; cấp mã xong thì thu lại, còn nút "Thêm người". Bảng "Ai đang làm gì" có nút "Đổi PIN". Màn hình ngoài giữ nguyên. Chỉ sửa public/dongthung.js.
- Người dùng đã tự đặt quản lý và tạo đợt "Xuất kho 24/12/2026" (2216 · 1224, 16.044 cái, bắt đầu từ thùng 1). Đã nhắc: kho có 108 thùng cũ đánh số tới 157 nên in tem từ 158; đợt này không gồm thùng cũ, muốn gộp thì tạo lại từ file cốc gốc.
- Đã giải thích: thiếu thùng thì in thêm tem số tiếp theo, không phải chia lại dãy; thùng không vừa thì gõ đúng số vừa bỏ, đóng rồi mở thùng khác; số thùng đi theo tem.
- Không sửa dữ liệu trên web.

## 24/12/2026 17:54 — Đóng thùng: bấm "Đóng thùng" là tem tự in, không cần in sẵn tem số (commit 01c1fd3, đã lên web)
- Người dùng yêu cầu, duyệt hình minh họa, trả lời máy in nối máy tính Windows ("Nối máy tính, làm đi").
- PDA: bấm "Mở thùng mới", máy chủ tự cấp số (nối tiếp số lớn nhất, không thấp hơn "Thùng mới đánh số từ" và tem số đã in sẵn). Đóng xong hiện số thùng thật to; quét thử tem vừa dán không bắt buộc, nhầm thùng thì báo. Quét tem số in sẵn vẫn dùng được.
- Trạm in tem: /nx/?tram=1 (file public/tramin.js), quản lý nhập PIN một lần, máy đó chỉ giữ quyền in (vai trò "in", 180 ngày). Hỏi máy chủ 3 giây một lần (rảnh quá 10 phút thì 8 giây). Muốn không hiện hộp hỏi in thì mở bằng file .bat tải trong trang (Chrome/Edge --kiosk-printing, hồ sơ riêng), máy in tem phải là máy in mặc định của Windows và khổ 100x150.
- Tem có thêm dòng "Người đóng". Máy in không báo lại được là giấy đã ra chưa, nên trang chỉ ghi "Đã gửi máy in"; tem không ra thì bấm In lại.
- D1 kho-hn: thêm bảng pack_prt (hàng chờ in, trống). Đăng lại functions: deployment 86ead3f5 (bản trước 2851125d; quay lại bản đó thì phải trả cả public/ về 2946518).
- Đã thử: bộ kiểm tra luồng mới 40, luồng cũ 41, nhân viên 30 + 27, thời gian 13 đều đạt; Chrome --kiosk-printing in qua máy in ảo trên Linux ra đủ 4 tem không hỏi.
- Còn dở: chưa thử file .bat trên Windows, chưa thử máy in tem và PDA thật của kho. Đợt "Xuất kho 24/12/2026" vẫn đang đánh số từ 1, người dùng cần sửa thành 158 ở mục In tem trong đợt.

## 25/12/2026 — Nhập file hiệu suất 18–24/12 cho Tầng 1 và Nhập xuất (commit 66f60e0)
- Code (public/app/index.html, phần đọc file hiệu suất): xét Lịch công cả 3 trang nx, hn1, hn2. Có công ở trang nào thì hôm đó tính là người trang đó, kể cả khi hồ sơ trong file ghi bộ phận khác (Đức Mạnh, Mạnh Khiêm, Ngọc Anh, Thảo Anh). Thử lại file 01–17/12: chỉ khác Quang Thắng 13/12, nay về nx, đúng lựa chọn cũ của người dùng.
- Dữ liệu sửa trực tiếp (bản sao: scratchpad hs2/*_backup.json):
  - Lịch công, cột tăng ca: hn1 18 lượt / 22,52h; nx 10 lượt / 10,51h. Số ghi tay được thay bằng số của file: Tiến Anh 19/12 1→2h; Huyền Trang, Mạnh Khiêm, Ngọc Huyền 21/12 1→1,5h.
  - Đóng góp: hn1 thêm 15 lượt, nx thêm 12 lượt (src hieu-suat). Base Phúc Trường 18/12 = 5,25 theo Lịch công. nx cauhinh/hotro có thêm bộ phận "Nhập Xuất- Trả hàng hoàn".
- Chưa nhập, chờ người dùng quyết:
  - hn2 18–24/12: 11 lượt tăng ca / 13,01h và các lượt hỗ trợ (người dùng từng dặn "Chưa nhập" cho hn2 01–17/12).
  - hn1, lượt ghi tay khác file, giữ nguyên bản ghi tay: Tiến Anh 19/12 (tay 1h, file 2h); Huyền Trang, Mạnh Khiêm 21/12 (1h, 1,5h); Ngọc Huyền 21/12 (tay 1h Vận Đơn Tầng 2, file 1,5h Vận Đơn Tầng 1); 23/12 Thanh Tâm (tay 2,25h, file 0,6h + 1h tăng ca), Ngọc Huyền (tay 2,25h, file 0,65h + 1h tăng ca).
  - Ghi tay có tăng ca mà file không có: Quang Thắng, Thanh Tâm 21/12, mỗi người 1h (vẫn còn trên Lịch công và Đóng góp).
  - nx Đức Kiên 22/12: file có làm chiều (phát hàng 1,99h, lên kệ hoàn 1,77h) nhưng lịch ghi nghỉ, chưa có công, nên chưa ghi.

## 25/12/2026 — Tầng 1: sửa 6 lượt ghi tay theo file hiệu suất (chỉ sửa dữ liệu trên web)
- **QUYẾT ĐỊNH** (người dùng): Tầng 2 **không ghi** từ file hiệu suất 18–24/12. hn2 không thay đổi gì.
- hn1 hotro, sửa tại chỗ (giữ id, bỏ giờ Đi–Về, src "hieu-suat"; bản sao: scratchpad hs2/fix6_before.json): Tiến Anh 19/12 2h; Huyền Trang, Mạnh Khiêm 21/12 1,5h; Ngọc Huyền 21/12 1,5h, đổi sang Vận Đơn Tầng 1; 23/12 hàng hoàn: Thanh Tâm 1,6h, Ngọc Huyền 1,65h (mỗi người gồm 1h tăng ca).
- Từ 18/12, tăng ca hn1 ở Đóng góp và Lịch công khớp nhau.
- Còn chờ người dùng: tăng ca ghi tay 21/12 của Quang Thắng và Thanh Tâm (file không có, chưa xóa); nx Đức Kiên 22/12 lịch nghỉ nhưng file có làm chiều.

## 25/12/2026 — Tầng 1: bỏ tăng ca 21/12 không có trong file (chỉ sửa dữ liệu trên web)
- Người dùng đồng ý bỏ. hn1: xóa 2 lượt Đóng góp ghi tay 21/12 (Quang Thắng, Thanh Tâm, mỗi người 1h) và đưa tăng ca trên Lịch công về 0; công 8h giữ nguyên. Bản sao: scratchpad hs2/bo2112_before.json.
- Tăng ca hn1 18–24/12 trên Lịch công nay khớp hoàn toàn file hiệu suất (22,52h).
- Còn chờ người dùng: nx Đức Kiên 22/12, lịch nghỉ nhưng file có làm chiều.

## 25/12/2026 — Nhập xuất: thêm công chiều 22/12 cho Đức Kiên (chỉ sửa dữ liệu trên web)
- Người dùng xác nhận Kiên có đi làm, dù lịch ghi nghỉ. Theo file hiệu suất: ca 13:00–17:00, trừ nghỉ 15 phút = 3,75h.
- nx: Lịch công 22/12 3,75h; lịch tuần w20261221 đổi nghỉ cả ngày thành làm chiều (Lên kệ hàng hoàn, ô ✎); Đóng góp thêm 1,99h phát hàng Vận Đơn Tầng 2. Bản sao lịch tuần: scratchpad hs2/nx_w21_before.json. hn2 không ghi gì.
- File hiệu suất 18–24/12: đã xử lý xong cho hn1 và nx.

## 25/12/2026 08:15 — Đóng thùng: thẻ QR cho từng nhân viên, gộp trang quản lý (commit 0ca1b6f, đã lên web)
- Người dùng thấy phần quản lý tách ra lằng nhằng, muốn quét QR để vào web và đăng nhập; chọn mỗi nhân viên một mã cố định, duyệt hình ("Làm như hình").
- Thẻ QR: địa chỉ /dong-thung/#THE-<20 chữ số>. Camera quét thì mở trang và vào luôn; máy quét trong trang thì đăng nhập, quét thẻ khác là đổi người (còn thao tác chưa gửi của người trước thì chặn). Máy chủ chỉ giữ bản băm (bảng pack_card), tạo thẻ mới thì thẻ cũ hết dùng. Chỉ nhân viên có thẻ, quản lý dùng PIN. PIN cũ vẫn dùng được khi quên thẻ.
- Trang quản lý: mở ra vào thẳng đợt đang làm, 3 mục Tiến độ / Các thùng / Cài đặt. Hai bảng người và thời gian gộp làm một; giờ bắt đầu và giờ chờ chỉ còn trong Excel. Phần nhân viên chuyển vào Cài đặt của đợt.
- In tem: bật "In tem trên máy này" ngay trong Cài đặt (phần in dùng chung ở public/tramin.js, window.TRAMIN). Cửa sổ riêng /nx/?tram=1 và file .bat vẫn giữ cho máy muốn in không hỏi.
- Thêm public/qr.js (qrcode-generator, MIT). D1: thêm bảng pack_card (trống). Đăng lại functions: deployment 47014113 (bản trước 86ead3f5; quay lại bản đó thì phải trả cả public/ về 7830a98).
- Đã thử: thẻ + mất mạng/nghẽn mạng 42, trạm in 40, luồng cũ 41, nhân viên 31 + 26, thời gian 12 đều đạt; đọc lại được mã từ thẻ đã dựng.
- Còn dở: chưa thử PDA thật có đọc QR không (chỉ đọc mã sọc thì phải in thẻ mã vạch), chưa thử .bat và máy in thật; đợt "Xuất kho 24/12/2026" vẫn bắt đầu từ 1, người dùng cần sửa 158 ở Cài đặt. Đã vẽ hình thu gọn hàng tab trên điện thoại, chờ duyệt.

## 25/12/2026 — Tầng 1: Quang Thắng nghỉ ốm 20/12 (chỉ sửa dữ liệu trên web)
- Người dùng xác nhận. hn1: Lịch công 20/12 từ 8h về 0 (Ốm, hoursBefore 8), lịch tuần w20261214 ghi nghỉ cả ngày. Lỗi "nghỉ ốm" đã có sẵn. Bản sao: scratchpad hs2/thang20_before.json.
- Nguyên nhân công còn 8h: ghi lỗi "nghỉ ốm" trên web không tự trừ công, chỉ "nghỉ đột xuất" mới trừ. Chưa sửa code.
- Đã đánh giá hiệu suất Tầng 1 18–24/12 trong chat (cùng định mức 900): 97%, Bàn 8 chỉ 61%. Người dùng sẽ xuất file đơn từ hệ thống để xem kỹ hơn.
- Còn chờ người dùng: Phương Thảo 19/12 có công 8h nhưng file không có sản lượng.

## 25/12/2026 — Tầng 1: Phương Thảo đổi lịch nghỉ 17/12 sang 19/12 (chỉ sửa dữ liệu trên web)
- Người dùng nhớ là Thảo đổi lịch nghỉ; file hiệu suất khớp: 17/12 làm đủ 8h, 19/12 không có sản lượng.
- hn1: chuyển 8h công từ 19/12 sang 17/12; lịch tuần w20261214 nghỉ 19/12 thay cho 17/12. Đổi lịch nên không ghi lỗi nghỉ. Bản sao: scratchpad hs2/thao_before.json.

## 25/12/2026 08:22 — Điện thoại: đầu trang còn 1 hàng, cả 3 khu (commit 6c7e939, đã lên web)
- Người dùng thấy các tab trên điện thoại chiếm nhiều chỗ; không muốn vuốt ngang. Đã duyệt hình ("Thu gọn như hình").
- Màn hình từ 640px trở xuống: nút trái là tab đang mở, bấm vào hiện bảng đủ các tab, Seller Operation Center và nút Giao diện; nút phải là chọn khu. Máy tính giữ nguyên (đã so vị trí, màu, cỡ chữ với bản trước: giống hệt).
- Chỉ sửa public/app/index.html, không đăng lại functions, không sửa dữ liệu trên web. Thêm tab mới thì chỉ cần thêm nút .tab trong #tabNav như trước.
- Đã thử màn 390, 360, 320 ở cả 3 khu, sáng và tối: 65 mục đạt; thẻ QR 42, trạm in 40 vẫn đạt.
- Còn dở như mục trước: chưa thử PDA/máy in/.bat thật; đợt "Xuất kho 24/12/2026" cần sửa số thùng tiếp theo thành 158.

## 25/12/2026 — Mọi loại nghỉ đều trừ công (commit "Lỗi nghỉ: mọi loại nghỉ đều trừ công", gộp ở f0c94d5)
- **QUY TẮC** (người dùng dặn): "nghỉ là trừ công hết". Trước đây chỉ "nghỉ đột xuất" mới trừ.
- Code (public/app/index.html): `absKind`, `absCut`, `absHours`, `absMap` ở khối script đầu, dùng chung cho Lịch công, Lỗi, Đóng góp, cả 3 trang.
  - Tên lỗi bắt đầu bằng "nghỉ…" (nghỉ ốm, nghỉ phép, nghỉ không theo lịch…) → công 0. Có "nửa ngày" → còn 4h.
  - "đổi lịch", nghỉ trưa quá giờ, đi muộn: không trừ. Xóa lỗi thì trả lại công (hoursBefore).
  - Lịch công ghi nửa ngày (≤ 5,25h) sau khi đã có lỗi nghỉ (không phải đột xuất) thì giữ, vì hôm đó có làm một buổi.
- Hiển thị đổi theo: hn2 Ngô Thị Dung 14/12 8→0h, Đinh Bích Ngọc 20/12 8→4h. hn1 và nx không đổi.
- Dữ liệu sửa trực tiếp: hn2 Đinh Bích Ngọc 09/12 4→0h (nghỉ ốm, không có sản lượng; bản sao: scratchpad hs2/bichngoc09_before.json).
- Chờ người dùng: hn2 Nguyễn Thảo Anh 07/12 ghi nghỉ ốm nhưng file có nhặt 133 đơn buổi sáng, đang giữ 4h.
- Người dùng gửi nhật ký vận hành đơn BEST 18–24/12 (33.251 đơn), chỉ phân tích trong chat. File không có số SKU; số lần "Lấy hàng" của một đơn gần bằng số dòng hàng.

## 25/12/2026 — Tầng 2: Nguyễn Thảo Anh nghỉ ốm 07/12 (chỉ sửa dữ liệu trên web)
- Người dùng quyết trừ hết: hn2 Lịch công 07/12 từ 4h về 0 (hoursBefore 4). Bản sao: scratchpad hs2/thaoanh07_before.json.

## 25/12/2026 — Nghỉ nhưng có đi hỗ trợ thì vẫn tính công (chỉ sửa dữ liệu trên web)
- **QUY TẮC** (người dùng dặn, bổ sung cho "nghỉ là trừ công hết"): làm buổi sáng mà được cử đi hỗ trợ bộ phận khác thì vẫn tính công. Trước khi trừ công phải xem lượt Đóng góp (hotro) và sơ đồ Tầng 1 (posdays) hôm đó.
- **Sửa lỗi của phiên này**: hn2 Đinh Bích Ngọc 09/12 trả lại 4h, vì có lượt hỗ trợ Vận Đơn Tầng 1 3,5h. Trước đó đã trừ về 0 mà chưa xem Đóng góp.
- hn2 Nguyễn Thảo Anh 07/12: không có lượt Đóng góp, sơ đồ T1 (posdays, bản lịch tuần cũ t1/lichtuan_backup_before_noHT.json) cũng không có tên; hỗ trợ T1 là chiều 08/12. Giữ 0h.
- Đã rà các lỗi nghỉ từ 01/12 trên cả 3 trang: ngoài Bích Ngọc 09/12 không có ai nghỉ mà có lượt hỗ trợ.
- Code chưa tự xét lượt hỗ trợ: ghi lỗi "nghỉ…" vẫn trừ về 0; trường hợp có hỗ trợ thì ghi "nghỉ … nửa ngày" để còn 4h.

## 25/12/2026 — Hỗ trợ phải có hiệu suất mới giữ công ngày nghỉ (chỉ sửa dữ liệu trên web)
- **QUY TẮC** (người dùng dặn, bản chốt): ngày có lỗi "nghỉ…" chỉ giữ công khi có lượt hỗ trợ **và** file hiệu suất có sản lượng của người đó. Có lượt ghi tay mà không có sản lượng thì vẫn trừ hết.
- hn2 Đinh Bích Ngọc 09/12: có lượt ghi tay nhưng file không có sản lượng → Lịch công 4h về 0, xóa lượt Đóng góp Vận Đơn Tầng 1 3,5h. Bản sao: scratchpad hs2/bichngoc09_before2.json (mục trước ghi trả lại 4h là không còn đúng).
  - Bản ghi đã xóa: 20261209_dinh-bich-ngoc-1d7exci_mxe2ac23, 08:30, 3,5h, base 4.
- Code không đổi: ghi lỗi nghỉ là trừ về 0. Khi nhập file hiệu suất, rà lại người có lỗi nghỉ mà có sản lượng hỗ trợ để trả công.

## 25/12/2026 — Phạm vi của phiên hiệu suất / Đóng góp / Lịch công
- **QUY TẮC** (người dùng dặn): phiên này chỉ làm **Tầng 1 (hn1) và Nhập xuất (nx)**. Không sửa dữ liệu hn2.
- Những gì phiên này đã đổi ở hn2 trong ngày 25/12, chờ người dùng quyết giữ hay trả lại (bản sao trong scratchpad hs2/):
  - Lịch công: Nguyễn Thảo Anh 07/12 4h → 0 (người dùng yêu cầu); Đinh Bích Ngọc 09/12 4h → 0.
  - Đóng góp: xóa lượt Đinh Bích Ngọc 09/12, Vận Đơn Tầng 1, 3,5h.
  - Code trừ công khi có lỗi "nghỉ…" dùng chung 3 trang, nên hn2 cũng hiện khác: Ngô Thị Dung 14/12 8h → 0, Đinh Bích Ngọc 20/12 8h → 4h (dữ liệu gốc không đổi).

## 25/12/2026 — Trả Tầng 2 như cũ (người dùng quyết)
- hn2 dữ liệu: khôi phục Lịch công Thảo Anh 07/12 4h, Bích Ngọc 09/12 4h, và lượt Đóng góp Bích Ngọc 09/12 3,5h. Đã so toàn bộ chamcong và hotro hn2 với bản sao lưu sáng 25/12: không khác.
- Code: `absKind` ở hn2 chỉ nhận "nghỉ đột xuất" như trước. Quy tắc "nghỉ là trừ công hết" chỉ chạy ở hn1 và nx. Lịch công hn2 hiển thị giống bản trước thay đổi.

## 25/12/2026 — Báo cáo đánh giá Tầng 1 tuần 18–24/12 (không đổi code, không đổi dữ liệu)
- Tài liệu riêng của người dùng trên claude.ai: "Đánh giá Tầng 1 tuần 18–24/12/2026". Người dùng chỉ cần Tầng 1, không làm phần Nhập xuất.
- Cách tính: "Đạt định mức" dùng 900 đơn (nhặt, đóng) và 5.000 đơn (phát) cho cả hai tuần, có tăng ca; "So với cùng vị trí" = so với trung bình của nhặt hàng / máy / bàn / phát hàng, bỏ đơn đóng ngày 20/12 vì lịch chưa ghi vị trí. Script: scratchpad hs2/rep4.py.
- Lưu ý file hiệu suất 24/12 có hai dòng giờ sai ở Nhập xuất: Nguyễn Văn Nam 46,82h và Vũ Đức Mạnh 49,51h (lên kệ hàng nhập). Loại ra khi đánh giá Nhập xuất.

## 25/12/2026 08:43 — Tem thùng: mã vạch bỏ mã khách, mở tem để in không còn trang trống (commit 7c67f19, đã lên web)
- Người dùng: tên/mã khách không cho vào mã vạch, chỉ ghi để biết hàng của ID nào; bấm "Mở tem để in" thì trang trống 5–7 giây. Đã duyệt hình ("Sửa cả hai như hình").
- Mã vạch tem giờ là `<mã phiếu>-<số thùng>` ở cả Tem thùng, Đóng thùng và trạm in; dòng dưới ghi "ID khách: <mã> - <tên>". Thay cho quy ước cũ có mã khách ở đầu. PDA vẫn nhận tem cũ. Một mã phiếu dùng cho nhiều khách thì tab Tem thùng cảnh báo trùng mã.
- Mở tem chậm vì bấm nút mới vẽ từng tem. Giờ dựng sẵn ở nền sau khi chọn file hoặc sửa thông tin; bấm quá sớm thì tab mới hiện "Đang tạo tem x/n".
- Chỉ sửa public/, không đăng lại functions, không sửa dữ liệu trên web.
- Đã thử: 108 tem mở sau 0,02 giây khi đã dựng sẵn, đọc lại đúng 108/108 mã vạch từ PDF; mục mới 10, đóng thùng 41, trạm in 40, nhân viên 26, thẻ 42 đều đạt.
- Còn dở: chưa quét tem in thật; nếu bên nhận quét tem vào hệ thống của họ thì người dùng cần hỏi lại định dạng mã. Đợt "Xuất kho 24/12/2026" đang bắt đầu từ thùng 53 (thùng cũ đánh tới 157), đã nhắc người dùng.

## 25/12/2026 — Báo cáo Tầng 1: xếp hạng riêng từng việc (không đổi code, không đổi dữ liệu)
- **QUY TẮC** (người dùng dặn): đánh giá đóng máy và đóng bàn tay **riêng**, nhặt hàng cũng xếp riêng. Không gộp một điểm chung.
- Báo cáo tuần 18–24/12 đã bỏ bảng gộp, thay bằng 4 bảng nhặt / đóng máy / đóng bàn / phát, theo đơn trên giờ công. Script: scratchpad hs2/rep5.py.

## 25/12/2026 — Nhà hàng to, hàng nặng (không đổi code, không đổi dữ liệu)
- Người dùng cho biết các nhà hàng to: WE (bỉm), 8063 (tủ, tạ), 8020 (bàn ghế, kệ đỡ màn hình), 8037 (giấy ăn); thêm BS-ZYHN1013, hàng nặng, nhặt và đóng đều lâu. Khi đánh giá phải tính đến phần này.
- Nhật ký vận hành đơn không có cột mã khách. Đuôi mã ERP Order# (sau dấu "-") tách được nhóm khách: 9829 = BS-ZYHN1013. Các đuôi còn lại (9385, 9798, 12331, 6960, 3252, 15409, 5769, 16236, không đuôi) chưa biết là nhà nào.
- Báo cáo Tầng 1 tuần 18–24/12 đã thêm mục "Nhà hàng nặng" cho 1013. Các bảng xếp hạng chưa trừ hàng to. Script: scratchpad hs2/kh2.py, hs2/k1013.py.
- Chờ người dùng: mã ứng với WE, 8063, 8020, 8037, hoặc file đơn có cột mã khách.

## 25/12/2026 — Mã khách theo đuôi ERP, đơn khó đóng bàn (không đổi code, không đổi dữ liệu web)
- Đuôi ERP Order# → chủ hàng (người dùng tra): 6960 = 8028-DNLH, 16236 = 8064, 15409 = 8027-HWB, 3252 = 8067-DHD, 5769 = BS-ZYHN1004, 12331 = 8063-RUISHI, 9798 = 8042-MW, 9829 = BS-ZYHN1013, không đuôi = BS-ZYHN1011 (mới tra một đơn). 9385 chưa rõ nhà.
- Người dùng: 8064, 1011, 8027, 8067, 1004, 8042 không phải hàng nặng; 8042 nhiều đơn bọc chống sốc nên lâu. 8030 (đèn) có SKU 30w phải bọc. **Đơn nào phải bọc đều đóng bàn; đơn WE trên 2 sản phẩm cũng đóng bàn.** Không so bàn với máy.
- Hệ số đóng bàn so cùng một người với hàng thường: 1013 3,6; 9385 2,9; 8042 1,6; 8063 1,05. Nhặt: 1013 2,1; 8063 1,3. Không lấy trung bình thô theo nhà, vì người ngồi Bàn 8 chậm hơn làm 8063 trông lâu hơn thật.
- Báo cáo Tầng 1 tuần 18–24/12 đã thêm cột Quy đổi ở bảng nhặt hàng và đóng bàn, xếp hạng lại. Script: scratchpad hs2/kh8.py.
- Chờ người dùng: đuôi 9385 là nhà nào; mã của WE, 8020, 8037, 8030 trong nhật ký.

## 25/12/2026 — Xác định WE, 1010, 1020 (không đổi code, không đổi dữ liệu web)
- Người dùng tra: đuôi 9385 = **WE**. Đơn không đuôi có ba dạng: `S` + 12 số = BS-ZYHN1011, `S` + 13 số = BS-ZYHN1010, `BPM…` = BS-ZYHN1020 (mỗi dạng mới tra một đơn).
- Hệ số so cùng một người với hàng thường. Đóng bàn: 1013 3,6; WE 3,0; 8042 1,6; 8063 1,04. Nhặt: 1013 2,2; WE 1,5; 8063 1,3. Đóng máy không quy đổi (WE đóng máy chỉ lâu hơn 6%). 1010 chậm hơn 1,4 (bàn) và 1,6 (nhặt), chưa rõ lý do nên chưa quy đổi.
- Báo cáo Tầng 1 đã cập nhật: nhặt hàng Huyền Trang và Duy Hiếu ngang nhau (157 và 160 quy đổi), đóng bàn Thùy Dương tốt nhất (130). Trong nhật ký Tầng 1 không thấy nhóm nào là 8020, 8037, 8030.
- Chờ người dùng: 1010 có phải hàng khó không. Script: scratchpad hs2/kh9.py, hs2/kh10.py.

## 25/12/2026 — 1010 là hàng thường (không đổi code, không đổi dữ liệu web)
- Người dùng xác nhận BS-ZYHN1010 là hàng thường: không quy đổi khi đánh giá. Đã sửa câu này trong báo cáo Tầng 1, bảng xếp hạng giữ nguyên.
- Nhà cần quy đổi: 1013, WE, 8042 (đóng bàn), 8063. Còn dở: 8020, 8037, 8030 chưa thấy trong nhật ký Tầng 1 tuần 18–24/12.

## 25/12/2026 — Mã không vừa máy (không đổi code, không đổi dữ liệu web)
- Người dùng: **một số mã đóng bàn là do không vừa máy** (chưa nói rõ mã nào, của nhà nào). Vậy đơn về bàn gồm: đơn phải bọc, đơn WE trên 2 sản phẩm, mã không vừa máy. Không so bàn với máy.
- Nhật ký đơn không có cột SKU nên chưa tách được các mã này; báo cáo Tầng 1 đã ghi rõ. Muốn tách cần danh sách mã không vừa máy và file đơn có cột SKU.

## 25/12/2026 10:08 — Đóng thùng: nút “Xem thẻ” (commit 9578001, đã lên web)
- Người dùng báo không mở lại được thẻ QR để quét (thẻ chỉ hiện lúc vừa tạo). Đã duyệt hình ("Thêm nút Xem thẻ").
- Cài đặt → Nhân viên và thẻ QR: mỗi người có nút “Xem thẻ”, hiện QR to để quét trên màn hình, có In thẻ, PDF, Đổi thẻ mới; thêm nút “In n thẻ” in cả loạt. Khung “Thẻ và mã PIN vừa tạo” giờ chỉ mã PIN là hiện một lần.
- Máy chủ lưu thêm mã thẻ (cột pack_card.raw), chỉ quản lý đăng nhập mới lấy được (GET /pack/cards). Mã PIN vẫn chỉ lưu bản băm.
- Sửa trực tiếp trên D1 thật: ALTER TABLE pack_card ADD COLUMN raw TEXT. Đăng lại functions: deployment 93958c20 (bản trước 47014113; quay lại bản đó thì phải trả cả public/dongthung.js).
- 7 thẻ tạo trước đó chưa có raw nên hiện “Thẻ cũ”: bấm “Tạo lại 7 thẻ cũ”, hoặc ai đã có thẻ in thì quét một lần là xem lại được.
- Đã thử: xem thẻ 20, thẻ QR 42, nhân viên 31 + 26, trạm in 40, luồng đóng thùng 41 đều đạt; đọc lại đúng mã từ QR trên màn hình.
- Còn dở: chưa thử PDA thật quét QR trên màn hình.

## 25/12/2026 — Đối chiếu tổng đơn đóng Tầng 1 (không đổi code, không đổi dữ liệu web)
- Đơn đóng theo ngày đóng gói trong báo cáo khớp nhật ký đơn cả 7 ngày (33.251). Bảng đóng máy (19.129) + đóng bàn (7.712) = 26.841, thiếu 6.410: 4.347 của 20/12 (lịch chưa ghi vị trí), 1.760 đóng khi đang xếp lịch nhặt (24/12: Thùy Dương 655, Tiến Anh 237), 45 lúc phát hàng, 40 của Phương Thảo (0,3 giờ), 218 đơn bộ hoặc không có vị trí.
- Đã thêm mục "Đối chiếu với tổng đơn đóng" vào báo cáo.
- Chờ người dùng: sơ đồ vị trí 20/12, vị trí thật ngày 24/12 của Thùy Dương và Tiến Anh. Có rồi thì tính lại hai bảng.

## 25/12/2026 11:15 — Đóng thùng luồng mới: quét SKU trước, phân công SKU, kích thước → số khối, QR mở PDA (commit c351868, đã lên web)
- Người dùng duyệt 2 bộ hình ("Làm cả hai như hình"). Quy tắc người dùng dặn: 1 SKU 1 người, muốn nhiều người thì quản lý phân thêm; hàng thừa để khu riêng, không bỏ vào thùng; kiện đã đánh dấu thì bỏ qua; số thùng không dùng thì để người khác dùng; SKU liền nhau có số thùng liền nhau.
- PDA (public/dong-thung/pda.js): quét SKU → danh sách kệ → quét kệ, đếm → thùng đầy thì đóng, nhập dài × rộng × cao (cm) → in tem → mở thùng kế. Hết kệ mà thiếu thì báo thiếu; đếm quá số hệ thống thì báo thừa. Bỏ hẳn "Gõ số thùng" và tem in sẵn số.
- Quản lý (public/dongthung.js): Phân công SKU (chia đều theo thứ tự SKU, giao từng mã hoặc nhiều mã, nhiều người), bảng SKU thiếu/thừa, kích thước và số khối từng thùng, "PDF tem n thùng cũ", Excel thêm các cột này. Tem thùng có dòng kích thước.
- Khung QR "Mở trang trên PDA" + in tem mở trang; địa chỉ ngắn khohn.pages.dev/pda.
- Máy chủ (lib/dongthung.js): data.own (phân công) và data.bands (dải số thùng); hết dải thì lấy số người khác trả lại trước, rồi mới đánh tiếp ở cuối. Lệnh close bắt buộc có kích thước. Không đổi cấu trúc D1.
- Đăng lại functions: deployment 3ee41584 (bản trước 93958c20; quay lại bản đó thì phải trả cả các file public/ của commit này).
- Đã thử trên máy chủ thử với file thật: luồng chính 57, chia số 32, mất mạng/đổi PIN/sai kệ 22, trạm in 40, thẻ 41 + 20, nhân viên 31, tab điện thoại 65 đều đạt.
- LƯU Ý: lúc đưa lên thì đợt "Xuất kho 24/12/2026" đang có người đóng (thùng 53–58, mã QFKRT029ALM6, 300 cái; thùng 58 còn mở). PDA đang mở trang cũ phải tải lại trang mới đóng được.
- Đợt đó tạo từ file không có thùng cũ và bắt đầu từ 53. File gốc có 108 thùng cũ số 1–52 (trừ 3) và 101–157, nên đánh tiếp tới 101 là trùng số.
- Còn dở: chờ người dùng cho phép tạo đợt mới từ file gốc (giữ thùng 53–58, thùng mới từ 158), kết thúc đợt 24/12. Chưa thử PDA thật quét QR và máy in thật với tem có kích thước.

## 25/12/2026 11:35 — Đóng thùng: nạp 108 thùng cũ vào đợt đang chạy, giữ nguyên dữ liệu đã có (commit f7885e8, đã lên web)
- Người dùng dặn: dữ liệu đã có thì giữ nguyên, kích thước thiếu bổ sung sau, đóng thùng xong thì trang tự tải lại để theo luồng mới. Vì vậy KHÔNG tạo đợt mới, không kết thúc đợt 24/12.
- Sửa trực tiếp trên D1 thật, đợt "Xuất kho 24/12/2026" (5fd5370e…): thêm 47 dòng hàng (id 1000–1046), 108 thùng cũ (1, 2, 4–52, 101–157; 3.651 cái, 109 dòng) và nhật ký của chúng (uid bắt đầu bằng mã đợt + .o/.p/.c), rev 2 → 3. Không sửa hay xóa dòng nào có sẵn. Tổng đợt giờ 19.695 = file gốc. Thùng 53–58 của Nguyễn Quang Thắng (300 cái) còn nguyên tên và giờ.
- Máy chủ: lệnh close không có kích thước vẫn nhận (PDA đang mở trang cũ); lệnh open kiểu cũ không có SKU thì báo tải lại trang; GET ev trả thêm ui (số bản). PDA thấy ui lớn hơn thì tự tải lại lúc rảnh. Khi đổi luồng PDA nhớ tăng UI ở cả lib/dongthung.js và public/dong-thung/pda.js.
- Dải số: khoảng trống từ 20 số trở lên được dùng trước (đợt này là 59–100), rồi mới tới 158 trở đi.
- "Chia đều" giữ mã đang nhặt dở cho người đang nhặt. Tiến độ có thêm số "thùng thiếu kích thước"; bổ sung ở Các thùng, cột Kích thước.
- Đăng lại functions: deployment 64e93c1e (bản trước 3ee41584).
- Đã thử: dựng lại đúng đợt đang chạy trên máy chủ thử rồi nạp thùng cũ, đóng thùng bằng lệnh của trang cũ, tự tải lại: đạt; chạy lại luồng chính 57, chia số 32, mất mạng 22, trạm in 40 đều đạt.
- Còn dở: quản lý chưa phân công SKU; 113 thùng chưa có kích thước (53–57 và 108 thùng cũ; thùng 58 Thắng đã đóng trên trang mới, 45×45×51); chưa thử PDA thật quét QR.

## 25/12/2026 11:45 — Đóng thùng: nhân viên tự nhận mã, xóa nhân viên, xếp thùng theo số (commit 329ff63, 4b563f4, đã lên web)
- Người dùng duyệt hình ("Làm cả hai như hình"). Quản lý không phải chia SKU nữa: nhân viên quét SKU chưa ai làm là nhận luôn (POST claim). Mỗi người một mã một lúc; đủ, báo thiếu hoặc "Trả lại mã này" rồi mới nhận mã khác. Mã có người làm thì PDA báo tên. Mã quản lý giao trước vẫn giữ cho đúng người. Làm xong thì gợi ý mã liền kề.
- Quản lý: mục "Phân công SKU" thành "Ai đang làm mã nào" (Thêm người, Thu lại, Giao trước); "Chia đều" còn trong phần mở thêm, không bắt buộc.
- Xóa nhân viên: nút "Khóa" đổi thành "Xóa", tick xóa nhiều người, có cả ở danh sách tick. Người đang mở thùng thì chưa xóa được; mã đang giữ trả về chưa ai nhận; thùng đã đóng vẫn giữ tên.
- Bảng "Các thùng" xếp theo số thùng tăng dần (người dùng báo thùng cũ chen lên trên), hiện tới 1.000 thùng.
- Bỏ khung QR "Mở trang trên PDA" và tem mở trang theo yêu cầu người dùng; địa chỉ khohn.pages.dev/pda vẫn chạy, quét thẻ QR nhân viên cũng mở được trang.
- Sửa trực tiếp trên D1, đợt 24/12: gán mã QFKRT029ALM6 cho Nguyễn Quang Thắng (người dùng đồng ý), rev 6 → 7. Không đụng thùng nào. Lúc đưa lên: thùng 60 (Mạnh) và 63 (Thắng) đang mở.
- Số bản PDA (UI) = 3. Đăng lại functions: deployment bdb8f597 (bản trước 64e93c1e).
- Đã thử: tự nhận mã 33, máy chủ 31 (8 người quét một mã thì đúng 1 người được), luồng chính 55, mất mạng 22, chia số 32, trạm in 40, thẻ 41 + 20, nhân viên 31 đều đạt; dựng lại đợt đang chạy 15 đạt, 1 dòng sai do câu kiểm viết theo chữ cũ.
- BẢN NHÁP, CHƯA LÀM (người dùng dặn "phần xin để nháp"): nhân viên xin làm cùng mã, không cần quản lý. Chỉ làm khi người dùng bảo. Ý đã vẽ hình: quét mã có người làm thì có nút "Xin làm cùng mã này"; PDA người đang làm kêu và hiện "Đồng ý, làm cùng" / "Không, tôi tự làm" (đang gõ số dở thì chờ xong mới hiện); đồng ý thì hai người cùng nhặt, mỗi người một thùng riêng, máy chủ giữ số chung. Chưa chốt: quá 2 phút không trả lời thì có cho vào làm luôn không.

## 25/12/2026 11:55 — PDA: tự mở lại thùng đã đóng (commit 1aff0c0, đã lên web)
- Người dùng: "có thể mở thùng bằng PDA thì sẽ kh mất thời gian chờ duyệt". Người đã đóng thùng quét tem thùng đó (hoặc bấm "Mở lại thùng" ở màn hình vừa đóng xong), bấm "Mở lại, bỏ thêm hàng", không cần quản lý. Hàng cũ và số thùng giữ nguyên, kích thước cũ điền sẵn, đóng xong in tem mới và nhắc bóc tem cũ.
- Đang mở thùng có hàng thì phải đóng trước; thùng đang mở mà trống thì tự bỏ. Thùng người khác: PDA báo tên, không mở được. Thùng cũ nạp từ file: không mở lại được. Quản lý vẫn thấy ai mở lại, lúc nào ở nhật ký.
- Số bản PDA (UI) = 4. Đăng lại functions: deployment b35a347f (bản trước bdb8f597). Không sửa dữ liệu trên web.
- Đã thử: mở lại thùng 24, tự nhận mã 33, luồng chính 55, mất mạng 22, chia số 32, trạm in 40 đều đạt; máy chủ 30 đạt, 1 dòng sai chỉ do bài thử ghi số bản cũ.
- Phần lấy hàng ở kệ lệch: đã làm ở mục 12:05 bên dưới.

## 25/12/2026 12:05 — PDA: lấy hàng ở kệ hệ thống không ghi (commit 3908828, đã lên web)
- Người dùng: "Làm kệ lệch" (đã duyệt hình). Đang nhặt một mã mà quét kệ hệ thống không ghi có mã đó: bấm "Hàng ở đây thật, lấy ở đây", quét thử 1 cái cho đúng mã, đếm, bỏ vào thùng. Không cần quản lý. Tổng cả mã vẫn chặn, dư thì ra khu hàng thừa. Kệ không có trong cả đợt cũng nhận được, miễn viết cùng kiểu mã kệ của đợt (vd 500-13-01).
- Hàng không quét được mã thì có nút "Hàng không có mã, báo quản lý", quản lý bấm "Cho lấy ở kệ này" như cũ.
- Máy chủ thêm một dòng kệ với số hệ thống 0 (POST line, nhân viên chỉ thêm được cho mã mình đang giữ). Quản lý xem ở Tiến độ, bảng "Kệ lệch hệ thống": lấy ở kệ nào, bao nhiêu, hệ thống ghi ở đâu, ai lấy.
- Số bản PDA (UI) = 5. Đăng lại functions: deployment b8ebb994 (bản trước b35a347f). Không sửa dữ liệu trên web.
- Đã thử: kệ lệch 26, luồng chính 55, tự nhận mã 33, mở lại thùng 24, mất mạng 22, chia số 32, máy chủ 31, trạm in 40, thẻ 41, nhân viên 31 đều đạt. Chưa thử trên PDA thật.
- Vẫn để nháp: nhân viên xin làm cùng mã (mục 11:45).

## 25/12/2026 — Vị trí thật ngày 24/12 (không đổi code, không đổi dữ liệu web)
- Người dùng: 24/12 Tiến Anh vừa nhặt vừa đóng; Dương đóng **Máy 4**. Nhật ký: Dương sáng nhặt 617 đơn, chiều đóng 655 đơn; Tiến Anh chiều đóng 237 đơn, chủ yếu 8063 nên tính Bàn 8 (suy ra, người dùng chưa xác nhận số bàn).
- Báo cáo Tầng 1 đã tính lại: Dương thêm dòng ở bảng đóng máy (159 đơn/giờ), Tiến Anh đóng bàn 896 đơn, 68 đơn/giờ, quy đổi 75. Đơn chưa vào bảng còn 5.518 (4.347 là của 20/12). Đã sửa biểu đồ Máy 4, Bàn 8.
- Lịch tuần trên web ngày 24/12 vẫn ghi hai người Nhặt hàng, chưa sửa vì chưa được yêu cầu.
- Chờ người dùng: sơ đồ 20/12; chiều 24/12 Phương Thảo đóng ở đâu (lịch ghi Máy 4, trùng với Dương).

## 25/12/2026 14:18 — KẾ HOẠCH kiểm kho (chưa sửa code, chưa lên web, chờ người dùng đồng ý)
- Người dùng dặn:
  - Lịch có ngày cần kiểm, nhưng phải **né ngày sale đơn đôi, hôm sau sale 1 ngày, và ngày có nhiều cont hàng về**.
  - Sau này code sẽ **gộp vào web chính**, tồn kho lấy **trực tiếp từ hệ thống** (không đưa file nữa).
- Đề xuất đã vẽ hình gửi người dùng: lịch tháng tự khóa đơn đôi và hôm sau, Chủ nhật; ngày lễ và ngày nhiều cont do quản lý bấm; cont về đột xuất thì phần chưa đếm và các ngày sau tự dời, số đã đếm giữ nguyên.
- Đếm trên PDA bằng thẻ nhân viên sẵn có: quét kệ, quét SKU, gõ số. Không hiện số hệ thống; khác thì nhắc đếm lại một lần; không thấy hàng thì ghi 0; hàng hệ thống không ghi vẫn ghi được. Dòng lệch giao người khác kiểm lại.
- Khi viết: để riêng phần lấy dữ liệu (tồn, người đi làm, ngày phải né, đăng nhập) để lúc gộp chỉ thay chỗ đó.
- Tab Kiểm tồn cũ (22/12) vẫn đang ẩn, dùng lại phần chia lịch và xuất Excel. Không sửa dữ liệu trên web.

## 25/12/2026 — Kiểm kho: đã làm và đã lên web (commit 564533e, a51f501)
- Người dùng: "Làm, tạm dùng Excel" (đồng ý kế hoạch 14:18 và cho đưa lên web). Tab **Kiểm kho** ở /nx/ thay tab Kiểm tồn cũ.
- Quản lý: đưa file tồn, chọn ngày bắt đầu, số ngày, số người mỗi ngày; xem trước lịch rồi mới tạo. Lịch né đơn đôi, hôm sau sale, Chủ nhật, ngày nhiều cont và ngày nghỉ do quản lý bấm; ngày né vẫn mở lại được. Ngày 15 và 25 không né. Cont về đột xuất thì phần chưa đếm tự dời, số đã đếm giữ nguyên. Có cập nhật tồn, bảng dòng lệch, giao người khác kiểm lại, phiếu giấy PDF, Excel 4 sheet.
- Nhân viên đếm trên PDA bằng thẻ sẵn có, không thấy số hệ thống. Web không sửa tồn trong WMS.
- Người dùng: "muốn xem excel file onl trước khi tải về": nút "Xem kết quả Excel" mở bản xem trước rồi mới tải (public/xem-excel.js). Mới dùng ở Kiểm kho, các nút Excel khác chưa đổi, chờ người dùng quyết.
- Nguồn dữ liệu để riêng ở lib/kiemkho-nguon.js, khi gộp vào web chính chỉ thay file này. Repo mở công khai nên không đưa file tồn lên repo.
- Trên web: thêm 4 bảng trống kk_ky, kk_dong, kk_ev, kk_ngay vào D1; đăng lại functions: deployment 210287b5 (bản trước b8ebb994). Số bản PDA (UI) = 6. Không sửa dữ liệu đóng thùng.
- Đã thử ở máy: luồng kiểm kho 46, tải 8 người cùng đếm 35, các bài đóng thùng, trạm in, thẻ, nhân viên đều đạt. Chưa thử với PDA thật và file tồn thật.
- Người trong lịch tuần mà chưa có tài khoản thì chưa xếp được: thêm ở Đóng thùng › Nhân viên.
- **Chưa làm, chờ người dùng:** "dưới 6 khối tự dỡ, trên 6 khối sẽ thuê bốc dỡ" (kèm ảnh Biên bản bốc dỡ hàng). Cần hỏi quy tắc này đổi cách né ngày nhiều cont thế nào, có đưa biên bản lên web không, đúng 6 khối tính bên nào. Phải có kế hoạch và hình trước khi làm.

## 25/12/2026 — Gỡ kiểm kho khỏi web, để NHÁP (người dùng chưa cho đẩy)
- Người dùng: "phần lịch kiểm để nháp nhé chưa đẩy vội, ghi rule vào cái gì t cho đẩy mới được đẩy". Quy tắc đã ghi vào CLAUDE.md.
- Đã trả web về đúng bản trước kiểm kho: public/, lib/, functions/, schema.sql giống hệt f3c0ec4; Cloudflare quay về deployment b8ebb994. Số bản PDA (UI) lại là 5. Mục "đã lên web" ngay trên không còn đúng.
- Code nháp giữ trong lịch sử git: commit 564533e và a51f501. Khi người dùng cho đẩy: revert commit gỡ này, thử lại, đăng functions trước rồi đẩy public/ ngay sau.
- Còn 4 bảng trống kk_ky, kk_dong, kk_ev, kk_ngay trong D1, chưa ai tạo lịch hay đếm, không trang nào dùng. Để nguyên. Không sửa dữ liệu đóng thùng.
- Nút xem Excel trước khi tải cũng nằm trong phần nháp này. Quy tắc 6 khối vẫn chờ người dùng trả lời.

## 25/12/2026 — Sửa lịch chiều 24/12 Tầng 1 (sửa trực tiếp trên web, không đổi code)
- Người dùng yêu cầu. hn1 `lichtuan/w20261221`, ngày 24/12 buổi chiều: Hoàng Thị Thùy Dương Nhặt hàng → **M4**; Ngô Tiến Anh Nhặt hàng → **B8**. Chỉ hai ô này đổi, đã đọc lại để kiểm tra.
- Đang trùng vị trí chiều 24/12, chờ người dùng quyết: B8 còn Hoàng Minh Phương (nhật ký: chiều chỉ nhặt hàng, không đóng đơn nào); M4 còn Nguyễn Phương Thảo (nhật ký: chiều phân bổ 1.882 đơn, đóng 277 đơn, chưa rõ đóng ở đâu).
- Ngọc Ánh chiều 24/12 lịch ghi B1, nhật ký thấy chủ yếu nhặt hàng. Chưa sửa.

## 25/12/2026 16:03 — Đóng thùng: xem Excel trên web trước khi tải (commit 368f29a, đã lên web, người dùng cho đẩy đúng phần này)
- Tab Đóng thùng: nút "⬇ Excel" đổi thành "Xem Excel", mở khung xem 4 bảng (Theo thùng, Chưa nhặt, Thiếu thừa, Thời gian), bấm "Tải file Excel" trong khung mới tải. File mới public/xem-excel.js (window.XEM). Không đăng lại functions, không sửa dữ liệu.
- Đã thử trên máy chủ thử 13/13: bảng trên web giống hệt file tải về, điện thoại không tràn.
- Kiểm kho vẫn là nháp. Khi khôi phục từ 564533e + a51f501: xem-excel.js, CSS .xemx và dòng nạp script đã có trên web rồi, đừng thêm hai lần.
- Thùng 100: web bỏ qua vì mã kế tiếp (CCRRB105DSM1, 103 cái) ước lượng cần 2 thùng liền số mà sau 99 chỉ trống mỗi 100. Số lẻ chưa giữ cho ai lúc 16:00: 100, 173, 174, 186. Đề xuất (chưa làm, chờ người dùng): mã chỉ cần 1 thùng thì lấy số lẻ trước.
- BEST (千易) trả lời: chia nhiệm vụ kiểm kê chỉ theo số vị trí kệ (配置 › 流程配置 › 盘点规则, quy tắc COUNT, ô 每任务最大库位数), không theo số SKU. Người dùng sẽ thử rồi mới thêm vào file hướng dẫn. Chưa rõ nhiều người có nhận cùng lúc các nhiệm vụ của một đơn không.

## 25/12/2026 16:13 — Sửa tiếp lịch chiều 24/12 Tầng 1 (sửa trực tiếp trên web, người dùng cho sửa đúng ba ô này)
- Người dùng: "Đổi cả ba người". hn1 `lichtuan/w20261221`, 24/12 buổi chiều: Hoàng Minh Phương B8 → Nhặt hàng; Đào Thị Ngọc Ánh B1 → Nhặt hàng; Nguyễn Phương Thảo M4 → Phân bổ đơn. Chỉ ba ô này đổi, buổi chiều không còn vị trí trùng, trang mở không lỗi.
- Báo cáo Tầng 1 không đổi số. Chiều 24/12 Thảo đóng 277 đơn, chưa rõ đóng ở đâu.
- Chờ người dùng: sơ đồ vị trí Tầng 1 ngày 20/12 (4.347 đơn chưa vào bảng đóng máy, đóng bàn).

## 25/12/2026 16:21 — Đóng thùng: trạng thái nhân viên trong danh sách (commit 57f120f, đã lên web, người dùng cho đẩy đúng phần này)
- Cài đặt › Nhân viên và thẻ QR, khi đang mở một đợt: cột Trạng thái, Đang đóng, Quét lần cuối thay cột Thẻ QR; nút lọc Đang làm / Lâu chưa quét / Chưa vào làm / Tất cả (hàm pNow, public/dongthung.js). Mốc 10 phút (LAU), đã trừ giờ nghỉ. Đợt kết thúc thì về cột Thẻ QR như cũ.
- Đang để chuột trong danh sách thì không xếp lại dòng; ô chọn hết chỉ chọn người đang hiện, đổi lọc thì người bị ẩn tự bỏ chọn.
- Không đăng lại functions, không sửa dữ liệu, không đổi trang PDA. Đã thử trên máy chủ thử: trạng thái và lọc, luồng quản lý cũ (n1), xem Excel đều đạt.
- Người dùng chọn để nguyên cách đánh số thùng, không dùng lại số lẻ (100, 173, 174, 186).

## 25/12/2026 — Báo cáo Tầng 1: thêm vị trí ngày 20/12 (không đổi code, không đổi dữ liệu web)
- Người dùng gửi sơ đồ 20/12: M6 Tố Như; M4 Thanh Tâm, Phương Thảo; M2 Phương Thảo; B8 Tiến Anh; B9 Xuân; B7 Thùy Dương; B13 Quang Thắng; Đơn bộ Quyết; nhặt Huyền Trang, Khiêm, Duy Hiếu, Thu Hà; Cửa phát Phúc Trường.
- Cách tính (suy ra từ nhật ký, người dùng chưa xác nhận): Phương Thảo tính cả ngày ở M2; Huyền Trang nhặt đến 14h rồi đóng 635 đơn, tính ở M4 vì Thanh Tâm đóng đơn cuối lúc 13:56. Quang Thắng nghỉ ốm 20/12, nhật ký không có đơn nào.
- Báo cáo và biểu đồ đã tính lại. Đóng máy: Tố Như 192 đơn/giờ (nhất), Thu Hà 165; mức chung 142. Đóng bàn: Thùy Dương 106, quy đổi 132 (nhất); mức chung 75, quy đổi 88. Đơn chưa vào bảng còn 1.181 (trước 5.518).
- Lịch tuần `w20261214` trên web ngày 20/12 vẫn trống vị trí. Chưa điền, chờ người dùng cho phép. Lịch web ghi Quyết nghỉ 20/12 nhưng sơ đồ có Quyết ở Đơn bộ.

## 25/12/2026 17:06 — PDA: quét mã thùng đã đóng (commit 5212c79, đã lên web, người dùng cho đẩy đúng phần này)
- Quét tem thùng đã đóng thì hiện hàng trong thùng và 2 nút: Thêm / bớt hàng (mở lại thùng, chỉ thùng mình đóng), Nhập kích thước (thùng vẫn đóng, lưu xong quét thùng tiếp). Bớt hàng gõ được số cái lấy ra. Nút không dùng được thì ẩn và ghi lý do.
- Kích thước: thùng chưa có (kể cả thùng cũ) thì nhân viên nào cũng nhập được; có rồi thì chỉ người đóng hoặc quản lý sửa. "Lưu và in tem" in được cả thùng cũ.
- Người dùng dặn: chọn thùng bằng QUÉT MÃ, không làm nút gõ số thùng (đã bỏ). Thùng cũ không quét được thì quản lý in tem ở Các thùng › PDF tem thùng cũ.
- Máy chủ: op void thêm keep (số để lại, ghi thêm dòng put uid.1 trong cùng giao dịch), op dim cho nhân viên và thêm print (ghi reprint uid.1 + pack_prt). Số bản PDA (UI) = 6. Đăng lại functions: deployment e187d668 (bản trước b8ebb994; quay lại bản đó thì phải trả cả public/dong-thung/ về bản trước, vì trang mới bớt hàng cần keep).
- Đã thử trên máy chủ thử (gồm mất mạng, hai người nhập cùng thùng). Chưa thử trên PDA thật. Không sửa dữ liệu trên web. Bản nháp kiểm kho khi khôi phục phải tăng UI lên 7.
- Đang chờ người dùng: gộp thùng ít hàng (mới có hình vẽ, chưa làm). Lúc 16:55 có 19 thùng dưới 20 cái: 15 thùng cũ, 4 thùng mới.

## 25/12/2026 17:52 — Gộp thùng: mới lên web 1 file cộng số (commit bf6c10e), phần còn lại dừng để sửa theo ý người dùng
- Người dùng cho "Đẩy phần gộp thùng". Đang đẩy thì người dùng dặn thêm: **số thùng vẫn phải điền cho liền nhau, trừ thùng số 3**. Bản nháp lúc đó bỏ hẳn số của thùng đã gộp nên đã dừng đẩy.
- Đã lên web: chỉ public/dongthung-chung.js (cách cộng số hiểu thêm dòng "merge"). Chưa có gì tạo ra dòng đó nên web chạy như cũ. Functions vẫn là e187d668. Không sửa dữ liệu.
- Bản nháp mới (chưa lên web, chờ người dùng cho đẩy): gộp thùng bằng quét mã (op merge, thùng cũ status 'gop'); thùng mở ra luôn lấy số trống nhỏ nhất (số của thùng đã gộp, rồi số khuyết từ số bắt đầu 53), bỏ cách giữ sẵn dải số cho từng người (data.bands không dùng nữa, dữ liệu cũ để nguyên). Số 3 nhỏ hơn số bắt đầu nên không bị lấy. UI = 7.
- Khi đẩy: file cộng số trước, chờ web nhận (cache 5 phút), rồi functions, rồi các trang còn lại.
- Gộp thùng chỉ quét mã, không có ô gõ số thùng. Quản lý chưa gộp được vì PDA chỉ cho nhân viên đăng nhập.

## 26/12/2026 07:38 — Đã đẩy gộp thùng + số thùng liền nhau (commit fd5b6be, 9c7ba28; functions d5dfe71b)
- Người dùng trả lời rõ "Đẩy gộp thùng và số liền". Đã đẩy theo thứ tự: file cộng số, functions d5dfe71b-a6dd-43b5-a269-daac40ee019d (UI 7), rồi trang PDA và tab Đóng thùng. Web khớp commit, hai trang mở không lỗi, lúc đẩy không ai mở thùng. Không sửa dữ liệu D1.
- Quay lại bản trước: functions e187d668 kèm trả public/ về commit bf6c10e.
- Chưa thử trên PDA và máy in thật.
- Người dùng nhắn thêm 3 việc, mới lên kế hoạch có hình, CHƯA làm: (1) thùng 3 đã có thông tin, cho nhân viên nhập và in tem; (2) màn quét đầu của PDA thêm nút "Quét mã thùng"; (3) danh sách nhân viên cập nhật theo lịch công, ai vẫn đi làm thì giữ thẻ.

## 26/12/2026 08:03 — Đã đẩy: nút Quét mã thùng, nhập thùng 3, cập nhật nhân viên theo lịch, quản lý làm trên PDA (commit ce212ce, 9889758; functions d1469641)
- Người dùng trả lời rõ "Đẩy cả ba và đổi quản lý". Đẩy theo thứ tự: dongthung-chung.js, functions d1469641-b276-4413-84ec-21f9ab13f1d3 (UI 8), rồi trang PDA và tab Đóng thùng. Web khớp commit, các trang mở không lỗi.
- PDA: màn đầu có nút "Quét mã thùng", quét tem là ra việc của thùng (thêm/bớt, kích thước, gộp). Trong màn đó có "Nhập thùng N" cho thùng cũ thiếu thông tin (số khuyết nhỏ hơn số bắt đầu; đợt đang chạy chỉ có thùng 3). Op open có thêm no, ghi note 'cu'; op put có nk (không rõ kệ), ghi note 'nk'. Hàng trong thùng cũ không cần nhận mã, không cho vượt số hệ thống còn lại.
- Web: Cài đặt › Nhân viên và thẻ QR › "Cập nhật theo lịch hôm nay", có bảng xem trước. POST users với tên đã xóa thì mở lại đúng người cũ (giữ thẻ và PIN). Quản lý không bị xóa theo lịch. Khu nào chưa đọc được lịch thì không cho cập nhật.
- Quản lý quét thẻ hoặc gõ PIN trên PDA thì có quyền nhân viên (phiên có đầu "nv."). Vào trang quản lý phải gõ PIN trên web.
- Dữ liệu sửa trực tiếp trên D1: Bùi Thu Giang (u0b7827b1b9) và Lê Thu Hà (ua868cd14e1) đổi role nv thành ql, xóa phiên đăng nhập cũ của hai người (quét lại thẻ một lần). Thẻ và PIN giữ nguyên.
- Quay lại bản trước: functions d5dfe71b kèm trả public/ về commit 5958c7a.
- Việc còn dở: danh sách nhân viên CHƯA cập nhật theo lịch, để người dùng tự bấm (PIN người mới chỉ hiện một lần). Chưa thử trên PDA và máy in thật. Bản nháp kiểm kho khi khôi phục phải tăng UI lên trên 8.

## 26/12/2026 08:52 — Đã đẩy: tách file theo ngày, chia thùng lên xe, Excel gộp ô và có ô tích (commit faa73d7, a3e841d; functions 1a0c4ea5)
- Người dùng duyệt hình rồi dặn "xong đẩy luôn", giữa chừng thêm: Excel thùng nhiều mã phải gộp ô mã thùng và tổng; file in của xe phải có ô tích để đếm kiện lên xe. Đẩy theo thứ tự: functions 1a0c4ea5-21e9-4b5d-9fee-bb557ed9a2b2 (UI vẫn 8, trang PDA không đổi), dongthung-chung.js, rồi các trang. Web khớp commit, các trang mở không lỗi.
- Đóng thùng có mục "Chia xe". Ngày của thùng là ngày đóng LẦN ĐẦU theo giờ Việt Nam (mở ra sửa hôm sau vẫn thuộc ngày cũ), tính từ nhật ký, không có bước chốt nào phải chạy.
- Xe lưu trong pack_job.data.xe[ngày] = { b: { số thùng: [xe, seq lần đóng đầu] }, out: { xe: giờ xuất } }. Kèm seq vì số của thùng đã gộp được dùng lại. Không thêm bảng. Đường dẫn mới: POST xe (chỉ quản lý).
- Xe đánh dấu đã xuất thì thùng trên xe bị khóa: không mở lại, gộp, đổi kích thước (mã lỗi shipped). Hủy dấu thì sửa lại được.
- Excel theo ngày: trang Tổng hợp, mỗi xe một trang, trang Chưa xếp. Trang xe có cột "Đã lên xe" ☐, dòng ghi tay (số thực tế, biển số, người kiểm), in vừa A4 dọc. KhoExport.save có thêm print, layout.group, tick, write, rowH, dec3. Excel chung của đợt cũng gộp ô theo thùng.
- Không sửa dữ liệu D1. Quay lại bản trước: functions d1469641 kèm trả public/ về commit fad49b9.
- Số liệu lúc 08:50: file 25/12 có 235 thùng, 11.000 cái; file 26/12 có 3 thùng, 227 cái. Còn 8.468 cái chưa vào thùng nào dù người dùng nói danh sách hôm qua đã xong, đã hỏi lại, chưa có trả lời.
- Việc còn dở: PDA sau khi bấm "Đổi người" quét thẻ và quét SKU không ăn, màn hình không hiện gì (chưa sửa, máy thử không lặp lại được). Chưa mở file bằng Excel thật, mới in thử bằng LibreOffice.

## 26/12/2026 10:12 — Đã đẩy: PDA có ô nhập SKU và mã thùng thật, bỏ quét kệ (commit 71eeda0; functions 1bee39ec)
- Người dùng báo: bấm nút quét trên PDA thì ô "Quét SKU" không có động tĩnh, cả ở màn đầu lẫn lúc mở lại thùng. Dặn: thay bằng ô nhập thật, SKU ở trên, mã thùng ở dưới, "đã ấn quét là trang phải đọc được", mở lại thùng thì SKU nào cũng quét được. Sau đó trả lời rõ "Bỏ quét kệ, đẩy luôn".
- Nguyên nhân tìm được trong code: chạm nút nào là ô quét ẩn mất con trỏ, và mã quét lúc đang gửi / đang mở thùng bị bỏ đi không báo. Đây cũng là chỗ sửa cho lỗi "Đổi người xong quét không ăn" của mục trước.
- Trang PDA: hai ô nhập luôn hiện, ô nào cũng nhận mọi loại mã; mã quét lúc máy đang gửi thì xếp hàng chờ; nút ⌨ bật bàn phím để gõ tay. Thùng mở lại: quét SKU nào cũng thêm được, chỉ chặn khi người khác đang làm mã đó; mã đã đủ thì tính là hàng thừa.
- Bỏ quét kệ: trang tự chọn kệ và tự chia số gõ vào các kệ của mã. Lấy ở kệ khác thì bấm "Đổi kệ" hoặc quét kệ. Không đổi thì số từng kệ có thể lệch, tổng theo SKU vẫn đúng. Riêng thùng 3 (thùng cũ) vẫn hỏi kệ hoặc "Không rõ kệ".
- Functions 1bee39ec-e8ab-44e5-8e43-96f64d3fe3fc chỉ đổi số bản PDA (UI) 8 thành 9 để PDA đang mở tự tải trang mới. Web khớp commit, trang PDA và /nx/ mở không lỗi.
- Không sửa dữ liệu D1. Quay lại bản trước: functions 1a0c4ea5 kèm trả public/ về commit e3957af.
- Việc còn dở: CHƯA thử trên PDA thật. Nếu quét mà ô vẫn trống: bấm ⌨ rồi quét lại; vẫn trống thì xem cài đặt đầu quét của PDA (phải ở kiểu gõ phím). Bản nháp kiểm kho khi khôi phục phải tăng UI lên trên 9.

## 26/12/2026 10:39 — Đã đẩy: file theo xe gộp mọi ngày, file tiếng Trung cho khách (commit 0aec601; functions 2a777ce4)
- Người dùng dặn "xuất file theo xe xuất kho", "bổ sung luôn vào file online", "file theo xe là đọc hết các ngày", rồi trả lời rõ "Đẩy cả hai file".
- Số xe dùng chung cho CẢ ĐỢT (trước đây mỗi ngày đánh lại từ 1). Lưu vẫn theo pack_job.data.xe[ngày], nhưng Xe 1 của mọi ngày là một xe. Đánh dấu đã xuất / hủy thì ghi cho mọi ngày có thùng trên xe đó. Xe đã xuất thì không xếp thêm được, kể cả thùng đóng ngày sau: chuyến mới phải là số xe mới.
- Chia xe: thẻ xe cộng cả đợt, có nút "Xem file" (Xe_1_<phiếu>.xlsx, thêm cột Ngày đóng, tải riêng từng xe hoặc cả file). Nút Excel theo ngày vẫn chỉ có thùng của ngày đó.
- Nút "File cho khách (tiếng Trung)": trang 装箱进度, 车辆汇总, mỗi xe một trang (có cột trống 实收件数 để đối chiếu), SKU明细. Cố ý KHÔNG có tên nhân viên, mã kệ, hàng thiếu thừa, thùng chưa xếp xe. File Excel chung của đợt có tên nhân viên và mã kệ, không gửi khách.
- window.XEM nhận thêm tab mở đầu tiên và sheet.one (tải riêng một trang). KhoExport: sheet.foot đổi chữ chân trang khi in.
- Functions 2a777ce4-b9b1-41ad-9123-1cb522df2df5, UI vẫn 9, trang PDA không đổi. Không sửa dữ liệu D1. Lúc đẩy: Xe 1 có 108 thùng ngày 25 và 2 thùng ngày 26, chưa xe nào đánh dấu xuất.
- Quay lại bản trước: functions 1bee39ec kèm trả public/ về commit 71eeda0.
- Việc còn dở: chưa mở file bằng Excel / WPS thật. Link cho khách bên Trung Quốc mới là ý tưởng, người dùng dặn để nháp (pages.dev có thể không vào được từ Trung Quốc, và web chưa có mật khẩu nên đừng đưa địa chỉ này cho khách). Số gõ nhầm 451 thay vì 51 (QFKRT018ALM4, kệ 502-28-01): cần đếm lại thùng 214; nút "Gõ nhầm" đã gửi hình, chờ duyệt.

## 26/12/2026 11:01 — Đã đẩy: file theo xe hai thứ tiếng, chỗ ký lái xe và người kiểm (commit fa0f8d1, gộp ở 9526de9)
- Người dùng dặn: "tải file kèm sẵn tiếng trung", bỏ dòng "2216 · 1224 · xuất lúc…" ở đầu trang xe, dòng "Thực tế đã lên xe" chuyển xuống cuối trang kèm chữ ký lái xe và người kiểm. Trả lời rõ: "đẩy file xe lên trước". Chỉ đẩy đúng phần này.
- Trang xe (cả file theo xe và file theo ngày): tên trang, tên cột, dòng cộng ghi Việt + Trung; cuối trang có số thực tế, biển số xe, ô ký Lái xe 司机 / Người kiểm 核对人. File theo ngày ghi ngày ở tên trang. KhoExport có thêm layout.sign = { line, sig, mid } và headH; xem-excel.js vẽ được phần ký.
- Chỉ đổi public/, functions vẫn 2a777ce4, không sửa D1. Quay lại bản trước: trả dongthung.js, xem-excel.js, app/index.html về commit 948de33 (giữ phần Lịch tuần của phiên khác ở bad283a).
- Lúc đẩy có phiên khác vừa đẩy bad283a (Lịch tuần, tạp vụ) nên đã merge, giữ cả hai phần.
- Bản nháp CHƯA đẩy, đang chờ người dùng cho đẩy: nút "Gõ nhầm" (settle với ghi chú "gõ nhầm" / "lấy lại", cộng dồn ở dongthung-chung.js) và PDA cảnh báo đếm lại khi thừa quá 10 cái (UI 9 thành 10, cần đăng lại functions).
- Việc còn dở: chưa in bằng Excel thật; đếm lại thùng 214.

## 26/12/2026 — Lịch tuần: nút "Cập nhật từ Lịch công" giữ ngày nghỉ của tạp vụ (commit bad283a, đã lên web, người dùng cho đẩy đúng phần này)
- Người dùng báo: sửa cô Quyết đi làm, nghỉ T7 và CN, cập nhật xong vẫn như cũ. Nguyên nhân: tạp vụ không có Lịch công, nút coi ngày không có dòng là nghỉ cả ngày. Nay nút bỏ qua người loại Tạp vụ (cả ở mục "Bỏ khỏi lịch tuần"). Dùng chung trang nên Tầng 2 cũng áp dụng, dữ liệu Tầng 2 không đổi.
- Sửa trực tiếp trên web (người dùng cho phép): hn1 `lichtuan/w20261221`, Nguyễn Thị Quyết đi làm T2–T6, nghỉ 26/12 và 27/12. Chỉ ngày nghỉ của một người này đổi.
- **NHÁP, chưa đẩy:** người dùng dặn "khi sửa ở lịch công thì các trang khác tự đồng bộ luôn nhé". Bản nháp: sửa giờ, xóa, thêm người, quét ảnh ở Lịch công hoặc ghi lỗi nghỉ ở tab Lỗi thì ngày nghỉ ở Xếp lịch tuần tự đổi (Tầng 1, Nhập xuất); buổi nghỉ thì bỏ vị trí buổi đó. Đang chờ người dùng cho đẩy.
- Chưa sửa, chờ người dùng: Thu Hà 26/12 có lỗi nghỉ (Lịch công 0 giờ) nhưng lịch tuần vẫn xếp Bàn 1; 26/12 Ngọc Ánh nghỉ nên Máy 2 trống; Đơn bộ 26–27/12 chưa có người thay cô Quyết.

## 26/12/2026 — Lịch công tự đồng bộ sang Xếp lịch tuần (commit 7153a59, đã lên web, người dùng cho đẩy đúng phần này)
- Mục "NHÁP, chưa đẩy" ngay trên nay đã lên web. Áp dụng Tầng 1 và Nhập xuất, không áp dụng Tầng 2. Code: window.KhoLichTuan.fromCong trong public/app/index.html.
- Sửa giờ, thêm, xóa, đổi tên, quét ảnh ở Lịch công, hoặc ghi / xóa lỗi nghỉ ở tab Lỗi: đổi ngày nghỉ đúng người, đúng ngày trong lịch tuần đã lưu, bỏ vị trí buổi nghỉ và báo vị trí nào trống. Tạp vụ và chữ ở ô vị trí của Lịch công không đồng bộ. Người chưa có Lịch công thì ghi lỗi nghỉ không tự đổi lịch tuần (vd Ngọc Ánh).
- Đã thử trên bản sao dữ liệu (không ghi web): sửa giờ 0 / 8 / 4, chỉ tăng ca, xóa, thêm người, tạp vụ, ghi và xóa lỗi nghỉ. Chưa thử quét ảnh.
- Sửa trực tiếp trên web (người dùng cho phép): hn1 `lichtuan/w20261221`, Trần Thu Hà nghỉ 26/12, bỏ Bàn 1. Chỉ một người này đổi.
- Chờ người dùng: ai thay Máy 2 ngày 26/12 (Ngọc Ánh nghỉ đột xuất), ai làm Đơn bộ & quấn bỉm 26–27/12; Ngọc Ánh chưa có Lịch công Tầng 1.

## 26/12/2026 11:12 — Đã đẩy: nút "Gõ nhầm" và PDA cảnh báo đếm lại khi thừa quá 10 cái (commit 2809e06, gộp ở 248d320; functions 27b31a51)
- Người dùng dặn "nếu mà thừa quá 10 sp thì cảnh báo luôn cho NV để đếm lại", "Làm nút Gõ nhầm", rồi trả lời rõ "Đẩy cả hai phần".
- PDA: gõ thừa TRÊN 10 cái (MANY trong pda.js) thì màn đỏ "Thừa N cái, đếm lại!", chưa ghi gì; gõ lại đúng số đó lần nữa mới hiện nút báo thừa. Thừa từ 10 cái trở xuống như cũ. Thùng mở lại cũng áp dụng.
- Quản lý: hàng thừa có nút "Gõ nhầm", bỏ từng lần báo thừa, lấy lại được ở mục "Đã bỏ vì gõ nhầm". Lưu bằng op settle với ghi chú "gõ nhầm" / "lấy lại", dòng thừa gốc không bị xóa. Nút KHÔNG đổi số trong thùng: thùng đóng cùng lần gõ phải đếm lại rồi sửa bằng PDA.
- Functions 27b31a51-a495-476c-b62a-78e43fd4a405 chỉ đổi UI 9 thành 10. Không sửa dữ liệu D1. Quay lại bản trước: functions 2a777ce4 kèm trả dongthung.js, dongthung-chung.js, dong-thung/, và CSS .dtxg/.dtxm trong app/index.html về commit e25367f.
- Việc còn dở: người dùng tự bấm "Gõ nhầm" cho dòng thừa 361 của QFKRT018ALM4 và đếm lại thùng 214; chưa thử trên PDA thật. Bản nháp kiểm kho khi khôi phục phải tăng UI lên trên 10.

## 26/12/2026 11:56 — Thêm quy tắc: sửa một chỗ thì tự sửa luôn các mục liên quan (chỉ đổi CLAUDE.md và ghi chú, web không đổi)
- Người dùng dặn: "khi t đã prompt sửa là các mục liên quan cũng tự động chạy logic sửa theo để đồng bộ nhé", "ghi vào rule". Đã ghi vào CLAUDE.md. Đẩy lên web vẫn phải hỏi như cũ.
- **NHÁP, chưa đẩy, đang chờ người dùng cho đẩy:** đồng bộ hai thứ tiếng cho file Excel chung (Theo thùng, Chưa nhặt, Thiếu thừa, Thời gian), trang Tổng hợp của file theo xe / theo ngày, PDF bảng kê A4 ở tab Tem thùng; bỏ dòng "2216 · 1224 · xuất lúc…". Chỉ đổi dongthung.js, nhapxuat.js và một dòng CSS .xemw, không đổi functions, không đổi dữ liệu. Cố ý để nguyên: file cho khách (đã là tiếng Trung), tem dán thùng (mẫu đã duyệt).

## 26/12/2026 13:16 — Đã đẩy: file xuất kho tách hai loại, hai thứ tiếng, "thùng" thành "kiện" (commit 380707e, chỉ đổi public/)
- Người dùng trả lời rõ "Đẩy file, làm quét xe". Đây là phần nháp ghi ở mục 11:56, cộng thêm các dặn dò sau: "thùng thay bằng kiện", hai file riêng cho mỗi xe, "file đã xuất chi tiết thì bỏ mục tích đi".
- Thẻ xe có hai nút: "File chi tiết" (theo SKU, gửi khách, không ô tích, không chữ ký) và "Phiếu bàn giao" (chỉ tổng số kiện, người bàn giao và lái xe ký). Tab Tem thùng có nút "PDF phiếu bàn giao". File ngày cũng bỏ ô tích và chữ ký.
- Không đổi functions, không sửa dữ liệu D1. Quay lại bản trước: trả app/index.html, dongthung.js, nhapxuat.js về commit d45914f.
- Chưa mở, in thử bằng Excel hoặc WPS thật.
- **NHÁP, chưa đẩy:** quét PDA để xếp xe (người dùng mới cho làm nháp). Sẽ phải đăng lại functions và tăng UI lên 11.

## 26/12/2026 13:37 — Đã đẩy: quét PDA xếp xe và màn chọn việc Đóng thùng / Xếp xe (commit 40f99e3; functions 0ef057b8)
- Người dùng dặn: xếp xe thì quét bằng PDA, quét sót vẫn tích tay, xe đã xuất không hiện, quét thẻ xong phải chọn Đóng thùng hoặc Xếp xe và "2 cái cần tách ra". Trả lời rõ "Đẩy cả hai lên web".
- PDA: màn chọn việc (`work` = chon / dong / xe, nhớ trong máy), "Đổi việc" hoặc quét lại thẻ mình để về màn chọn. Xếp xe: chọn xe, quét tem liên tục, kiện ở xe khác thì hỏi rồi mới chuyển, ✕ bỏ kiện mình quét, "Quét sót? Tích tay", "Xong xe" (còn lần quét chưa gửi thì chưa cho).
- Dữ liệu: ba loại dòng mới trong pack_ev, chỉ thêm: `load` (ref = số xe, note "tay" = tích trên PDA, "web" = tích trên web), `unload`, `xong`. data.xe là kế hoạch xếp trước; kiện đã `load` thì xe quét được mới là xe thật (D.truckOf). Kiện đã lên xe phải bỏ khỏi xe rồi mới mở lại, gộp được.
- Web Chia xe: "18 / 20 kiện đã lên xe", danh sách chưa quét, ai đang quét; nút "Đã lên xe N"; nhắc trước khi đánh dấu đã xuất hoặc mở phiếu bàn giao. Mục này đổi "thùng" thành "kiện"; phần đóng thùng cố ý giữ "thùng".
- Functions 0ef057b8-9897-4c8f-8195-d12553c04825, UI 11. Không sửa dữ liệu D1. Quay lại bản trước: functions 27b31a51 kèm trả dong-thung/, dongthung-chung.js, dongthung.js về commit 97fca3a (nếu đã có dòng load thì bản cũ bỏ qua các dòng đó).
- Việc còn dở: chưa thử trên PDA thật; Xe 1 (110 kiện) xếp từ trước nên hiện chưa quét, người dùng tự bấm "Đánh dấu đã xuất" nếu xe đã đi. Bản nháp kiểm kho khi khôi phục phải tăng UI lên trên 11.

## 26/12/2026 13:57 — Đánh dấu Xe 1 đã xuất (sửa dữ liệu D1, không đổi code)
- Người dùng xác nhận "Xe 1 đã đi rồi" và "Đánh dấu đủ 110 kiện" (gồm kiện 200 và 224 đóng xong sáng 26/12).
- Đã sửa pack_job của đợt ORD 1224: `data.xe["2026-12-25"].out["1"]` và `data.xe["2026-12-26"].out["1"]` = 2026-12-26T06:56:51.295Z, rev 234 → 235. Phần dữ liệu còn lại giữ nguyên. Giờ này là lúc đánh dấu, không phải lúc xe chạy.
- Hủy: trên web, mục Chia xe, bấm hủy dấu đã xuất của xe 1.
- Việc còn dở: chưa thử quét xếp xe trên PDA thật.

## 26/12/2026 14:04 — Đã đẩy: phiếu bàn giao A4 ngang hai bản, file Excel chung có Xe và Trạng thái (commit a9a97b0)
- Người dùng dặn: phiếu bàn giao "đổi thành bản a4 xoay ngang, nhân 2 lên mỗi bên giữ 1 bản"; file Dong_thung_1224 "vẫn chưa đồng bộ". Trả lời rõ "Đẩy cả hai lên web".
- Phiếu bàn giao: layout.slip trong KhoExport (app/index.html) và xem-excel.js, thay cho layout.sign / tick cũ. Sheet có wide:true thì in A4 ngang vừa một tờ, foot:"" thì không có chân trang.
- File Excel chung: cột Xe và Trạng thái (xeText / outText dùng chung với file theo xe). Bản xem hiện số khối đủ 3 số lẻ ở mọi file, file có đặt khổ in thì ghi "Khổ in: A4 dọc / ngang".
- Bảng từng thùng trên web: ghi xe dưới số thùng; thùng đã xuất ẩn nút sửa kích thước và "Mở lại".
- Cố ý để nguyên: file chi tiết theo xe, file cho khách, PDF bảng kê xuất kho ở tab Tem thùng. Không đổi functions, không sửa D1.
- Việc còn dở: người dùng muốn "file onl thêm ô tìm kiếm" (NHÁP, chưa đẩy); chưa in thử bằng Excel / WPS thật; chưa thử quét xếp xe trên PDA thật.

## 26/12/2026 14:07 — Đã đẩy: ô tìm kiếm trong file online (commit fc43d1c)
- Người dùng dặn: "file onl thêm ô tìm kiếm, t cần mã nào t gõ vào là được", trả lời rõ "Đẩy ô tìm kiếm".
- Chỉ đổi public/xem-excel.js nên mọi file xem trên web đều có (file chung, theo ngày, theo xe, cho khách). Phiếu bàn giao cố ý không có. File tải về vẫn đủ.
- Cách tìm: không phân biệt hoa thường, dấu; số trần là số kiện, từ 3 chữ số thì tìm cả trong SKU, mã kệ; mã kiện phải gõ đúng cả mã. Kiện nhiều mã hiện cả kiện.
- Không đổi functions, không sửa D1. Việc còn dở: chưa in thử phiếu bàn giao bằng Excel / WPS thật, chưa thử quét xếp xe trên PDA thật.

## 26/12/2026 14:18 — Đã đẩy: căn lề nút và bảng tiến độ (commit a059a95)
- Người dùng dặn: "căn lề lệch, tiến độ ai làm thì mới hiện", trả lời rõ "Đẩy căn lề, tiến độ".
- Nút trong danh sách nhân viên, bảng từng thùng, bảng SKU thiếu thừa xếp thành cột cố định (class .dtact, độ rộng ở --w).
- Bảng tiến độ chỉ hiện người đã nhận mã hoặc đã mở thùng trong đợt; người đã xóa mà có đóng thùng vẫn hiện.
- Không đổi functions, không sửa D1.
- Việc còn dở: người dùng hỏi một quản lý đăng nhập hai máy đều cần in. Hiện hàng tem chờ là chung, hai máy cùng bật in thì tem ra máy nào là ngẫu nhiên (không trùng, không mất). Đang chờ người dùng trả lời hai máy in riêng hay chung một máy in rồi mới vẽ hình. Chưa in thử phiếu bàn giao bằng Excel / WPS thật, chưa thử quét xếp xe trên PDA thật.

## 26/12/2026 14:41 — Đã đẩy: in tem SKU, tem vị trí kệ, tem LPN (commit 94ab79d)
- Người dùng: "bổ sung thêm phần in tem SKU", gửi ảnh mẫu, "size giấy thường in: 5x7 hoặc 4x3", "tem kệ: mã QR ở trên số ở dưới, làm to nhé", "tem SKU kh cần vị trí kệ", tem kệ giấy to hơn nhưng form không đổi, "theo setup này xem" (màn hình in nhãn BEST), "thêm LPN là 4 cái, còn lại bỏ qua kh cần làm / đẩy". Vậy KHÔNG làm nhãn mã vạch SKU (EA, CS, INP, PLT).
- File mới public/temnhan.js (nạp sau nhapxuat.js). Tab Tem thùng có 4 mục: Tem thùng, Tem SKU, Tem vị trí kệ, Tem LPN. Danh sách chỉ xử lý trên máy, không lưu D1.
- Mã QR chứa đúng nguyên mã (đã đọc thử từ ảnh tem mẫu: QR = SKU, mức M). Excel thay cả bảng, dán danh sách thì thêm vào bảng. Tối đa 5.000 tem một lần.
- Phiếu bàn giao PDF ở mục Tem thùng đổi sang A4 ngang hai bản, giống phiếu ở tab Đóng thùng. Tem thùng giữ nguyên (so từng byte PDF).
- Không đổi functions, không sửa D1.
- Việc còn dở: chưa in và quét thử tem ở kho; tem LPN chưa có mẫu thật, đang dùng kiểu tem kệ; câu hỏi hai máy in riêng hay chung một máy vẫn chờ trả lời.

## 26/12/2026 — Lịch chiều 26/12 Tầng 1 theo sơ đồ, Thắng làm bảo vệ (sửa trực tiếp trên web, người dùng cho sửa đúng phần này)
- Người dùng: "Sửa lịch và Thắng"; "thắng làm bảo vệ hôm nay ngày mai". hn1 `lichtuan/w20261221`:
  - 26/12 chiều: Tiến Anh → B8, Minh Phương → M6, Thùy Dương → M2, Ngọc Huyền → Nhặt hàng. Buổi sáng giữ nguyên.
  - Quang Thắng: 26/12 cả ngày và 27/12 sáng → "Bảo vệ" (27/12 chiều vẫn nghỉ). Lịch công không đổi.
  - Ngọc Ánh nghỉ 26/12: bỏ ô M2 cũ.
- Người Tầng 2 sang hỗ trợ (Hành, Bảo Thy, Anh Tú, Bích Ngọc) không ghi vào lịch Tầng 1. Đóng góp Tầng 2 chưa có giờ hỗ trợ của Hành và Bích Ngọc, không sửa vì thuộc Tầng 2.
- Chờ người dùng: sáng 27/12 chỉ còn Thanh Tâm, Tiến Anh nhặt; Đơn bộ & quấn bỉm 27/12 chưa có người thay cô Quyết; vị trí 20/12 trên lịch web chưa điền; Ngọc Ánh chưa có Lịch công.

## 26/12/2026 15:13 — Đã đẩy: PDA nối lại đầu quét ở màn quét thẻ, bản 12 (commit 42dc3c2)
- Người dùng: "quét thẻ NV vào giao diện cũ 1 lúc sao mới load lại", "ấn đổi người rồi quét thẻ nv kh được", gửi video: máy bíp mà ô Thẻ trống, đã tải lại trang rồi mới quét. Trả lời rõ "Đẩy sửa quét thẻ PDA" (kèm đăng lại máy chủ).
- Nguyên nhân nghi: con trỏ vào ô lúc ô còn giấu 1px và không nối lại khi ô hiện ra; relink() nhả rồi vào lại trong 1 ms. Nay relink() nhả 160 ms rồi mới vào, và chạy mỗi khi ô từ giấu chuyển sang hiện; chạm thẳng vào ô thì nhả từ touchstart.
- Màn quét thẻ có dòng nhắc chạm vào ô, số bản và tín hiệu quét đã nhận (chụp dòng này là biết trang có nhận được gì không).
- loadJob kiểm số bản ngay khi vào, không hiện giao diện cũ rồi mới tải lại. Thử bỏ cách "đổi người thì tải lại trang" vì người dùng tải lại vẫn không quét được.
- Đăng lại functions: 6e0fef7a-aa21-4efb-90cc-dd7a554c701f (UI 12), bản trước 0ef057b8-9897-4c8f-8195-d12553c04825. Không sửa D1.
- Việc còn dở: CHƯA thử trên PDA thật. Nếu vẫn trống: xem dòng "Bản 12 · …", thử chạm ô rồi quét, bấm ⌨ rồi quét, xem kiểu xuất mã của đầu quét. Chờ người dùng trả lời: gộp tài khoản "Hường" vào "Nguyễn Thị Hường" (chưa làm); thùng 5 / thùng 3 (thùng 5 thật ra chỉ có mã nào, đi xe nào); hai máy in riêng hay chung. Bản nháp kiểm kho khi khôi phục phải tăng UI lên trên 12.

## 26/12/2026 — Sửa trực tiếp D1: tách thùng 3 ra khỏi thùng 5 (đợt 5fd5370e…, mã phiếu 1224)
- Người dùng: thùng 5 chỉ có 1 mã, phần còn lại là của thùng 3; "thùng 3 GGKRT001AMB2 10 cái"; trả lời rõ "Chỉ tách thùng 3".
- Thêm pack_box số 3 (user '', done, luid sua2612.thung3) và 4 sự kiện uid sua2612.thung3.o/.p/.v/.c (seq 1861–1864): mở 3, bỏ 10 cái GGKRT001AMB2 vào 3, lấy 10 cái ra khỏi 5 (ref 5fd5370e21a45f26dff3c4dfdba66f1e.p11), đóng 3. Thùng 5 còn QFKRT011AMM5 × 24. Tổng cả đợt không đổi 15.951 cái.
- KHÔNG ghi thùng 5 vào xe nào: người dùng nói thùng 5 đã xuất, nhưng danh sách 110 kiện của Xe 1 (6.144 cái) không có thùng 5. Chờ đối chiếu phiếu lái xe đã ký.
- Còn dở: thùng 3 chưa có kích thước và tem. NHÁP chưa đẩy: PDA không cần bấm ⌨ (người dùng báo "phải ấn vào ký hiệu bàn phím thì mới chạy"; nguyên nhân nghi là inputmode="none" chặn đường bộ gõ của đầu quét; nháp dùng inputmode="url" + virtualkeyboardpolicy="manual").

## 26/12/2026 15:52 — Đã đẩy: PDA quét được không phải bấm ⌨, bản 12.1 (commit 6f64027)
- Người dùng: "phải ấn vào ký hiệu bàn phím thì mới chạy", trả lời rõ "Đẩy sửa bàn phím PDA".
- Ô nhận mã dùng inputmode="url" + virtualkeyboardpolicy="manual" thay cho inputmode="none". Chrome không có virtualKeyboard thì "text" ở màn quét thẻ, "none" ở các màn khác. Máy đã bật ⌨ (dt-kb) giữ "text" như cũ.
- Chỉ đổi public/dong-thung/pda.js. UI vẫn 12, không đăng lại functions, không sửa D1: PDA đang mở phải tải lại trang một lần mới có bản 12.1.
- Việc còn dở: CHƯA thử trên PDA thật (cần tắt ⌨ rồi quét thử). Nếu vẫn trống thì cân nhắc bật "text" mặc định và xử lý việc bàn phím che nút. Thùng 5 chưa ghi xe; thùng 3 chưa có kích thước, tem; gộp tài khoản Hường, câu hỏi máy in vẫn chờ.

## 26/12/2026 — NHÁP, CHƯA đẩy lên web: tab Hàng đến (nháp cất ở commit 5e7bc49, gỡ ở b5be8c8)
- Lấy lại nháp: `git checkout 5e7bc49 -- functions lib public/hangden.js public/hangden-chung.js`, riêng public/app/index.html, public/dongthung.js, public/nhapxuat.js thì cherry-pick 5e7bc49 để không đè bản mới. Có đổi lib/ và functions/ nên khi được phép phải đăng lại functions; không thêm bảng D1 (dùng bảng docs, mục hangden, hangve, hangviec, hangkd).
- Người dùng: nói "bốc dỡ", không nói "dỡ"; lịch và danh sách tách riêng; có ô nhập tay; dán nguyên văn tin nhắn khách hoặc bên vận chuyển thì web tự điền.
- Trên 30 khối/ngày = nhiều hàng (số tạm chọn); xe trên 6 khối thuê bốc dỡ. Web không giữ CCCD, số điện thoại, địa chỉ.
- KDocs tự lấy: đã viết phía máy chủ (KDOCS_URL, KDOCS_TOKEN là biến bí mật Cloudflare), mới thử với KDocs giả, chưa nối sheet thật.
- Định mức 26/12: nhận hàng 26,67 khối, kiểm đếm nhập kho 9 khối, lên kệ 9 khối /người/ngày 8h; kiểm kê chưa có định mức. Đã vẽ hình phần nhắc tăng tốc kiểm, lô gấp, khách giục, thiếu mấy người; CHỜ người dùng duyệt và chọn hạn kiểm.
- Không sửa D1, không đăng lại functions.

## 26/12/2026 — NHÁP, CHƯA đẩy lên web: máy chủ tự báo + đóng thùng đọc nhẹ (nháp cất ở commit 467f045, gỡ ở e278cac)
- Lý do: gói free Cloudflare. Lúc 16:58 ngày 26/12 đã dùng 42.488/100.000 lượt gọi và 4,08/5 triệu dòng đọc D1. Người dùng: "vì sao cần tự hỏi nhiều như vậy? nếu đổi sang cách khác free lần gọi thì có được không", rồi "Làm nháp cả hai".
- Phần 1: Worker mới "kho-tin" (tin/worker.js, một Durable Object, WebSocket ngủ được) + lib/tin.js + public/tin.js. Ghi xong thì gửi luôn dòng mới xuống các máy. Đang nối vẫn hỏi lại 2 phút một lần, trạm in 30 giây. Rớt đường dây hoặc chưa có kho-tin thì tự hỏi như cũ.
- Phần 2: 3 chỉ mục mới pack_line_sku, pack_ev_line, pack_ev_load (schema.sql); stock(), put, trucks() chỉ đọc dòng của SKU hoặc kiện cần hỏi. Không đổi dữ liệu đã có.
- Đo cùng lượng việc trên máy thử: 244 → 46 lượt gọi, 103.115 → 1.863 dòng đọc. Bài thử cũ đạt hết, trừ nx1.js, foc.js cũng hỏng y vậy với bản đang chạy. Trang mới + máy chủ cũ và ngược lại đều chạy.
- Khi được phép đẩy, làm đúng thứ tự: (1) tạo 3 chỉ mục trên D1; (2) tạo Worker kho-tin có Durable Object Tin; (3) thêm binding TIN vào Pages production; (4) đăng lại functions (UI 13); (5) đẩy public/. Kiểm pack_ev_box đã có trên D1 trước bước 4 (câu lệnh dùng INDEXED BY).
- Nháp Hàng đến và nháp này cùng sửa functions/api, lib/dongthung.js, public/dongthung.js, app/index.html: đẩy cái nào trước thì cái sau phải ghép lại.
- Không sửa D1, không đăng gì lên Cloudflare. Tránh truy vấn D1 quét cả bảng khi gần hết hạn mức ngày.

## 26/12/2026 17:31 (giờ VN) – Đẩy phần đóng thùng đọc nhẹ + máy chủ tự báo (PDA bản 13)
- Người dùng trả lời "Đẩy cả hai phần". Commit web `08f6f10`. Functions đăng lại: `75cc5911-cef2-4bb1-a59c-5e87aa8d56a3` (bản trước để quay lại: `6e0fef7a-aa21-4efb-90cc-dd7a554c701f`).
- D1: thêm 3 mục lục `pack_line_sku`, `pack_ev_line`, `pack_ev_load`. Không sửa dữ liệu nào.
- **CHƯA xong phần tự báo:** Worker `kho-tin` chưa tạo được, Cloudflare báo lỗi 10063 (tài khoản chưa có địa chỉ workers.dev). Đây là thiết lập chung của tài khoản nên chưa tự tạo, đang hỏi người dùng. Vì thế Pages chưa có binding `TIN`, `/api/.../live` trả 501, trang tự quay về hỏi định kỳ như cũ.
- Khi có địa chỉ workers.dev: PUT `tin/worker.js` thành Worker `kho-tin` (migration v1, class `Tin`), tắt workers.dev của Worker đó, thêm `durable_object_namespaces.TIN` vào Pages production, rồi đăng lại functions để binding có hiệu lực.
- Chưa thử trên PDA thật. Nháp Hàng đến KHÔNG đẩy; khi đẩy phải ghép lên bản 13.

## 26/12/2026 17:39 (giờ VN) – Bật phần máy chủ tự báo
- Người dùng trả lời "Tạo và bật tự báo". Đã tạo địa chỉ workers.dev của tài khoản: `khohn` (chỉ để Cloudflare cho tạo Worker, không ai mở; web vẫn là khohn.pages.dev).
- Tạo Worker `kho-tin` (class `Tin`, migration v1), đã tắt workers.dev và preview của Worker này. Namespace `0feebdfb687147189598a2b72bc8aebb`, gắn vào Pages production tên `TIN`.
- Functions đăng lại cùng mã, sha256 `fb208978…`: `ed87f177-4367-49e2-9a9a-a9d552534485`. Quay lại: `75cc5911…` (bản 13, không tự báo) hoặc `6e0fef7a…` (bản 12).
- Lưu ý khi đăng lại functions: gắn binding xong phải đăng lại mới có hiệu lực; bản đăng thẳng không dùng được lệnh retry.
- Đã thử từ trình duyệt trên web thật: hn1 và nx nối được, giữ được 30 giây; nx/pack chặn khi chưa đăng nhập. Chưa thử trên PDA thật. Không sửa dữ liệu D1.

## 27/12/2026 — SOC: đánh giá Google Alerts sau 7 ngày (không sửa code, không deploy)
- 09:07: Shopee Uni 0 mục, báo chí 0 mục, TikTok 1 mục (bài hướng dẫn liên kết Lark, không phải thông báo chính sách). Không truy cập trang Shopee/TikTok, không đưa gì lên SOC.
- Đề xuất không bật kiểm tra RSS hằng ngày. Chi tiết ở `soc/PROJECT_STATUS.md`.
- Còn dở: chờ người dùng cho biết các bài sàn đăng 20–27/12 và chọn cách theo dõi tiếp.

## 28/12/2026 — Lịch 27/12 Tầng 1: Huyền Trang chuyển sang nhặt (sửa trực tiếp trên web, người dùng cho sửa đúng phần này)
- Người dùng: "Chuyển Huyền Trang". hn1 `lichtuan/w20261221`, 27/12 cả ngày: Lê Huyền Trang Bàn 1 → Nhặt hàng. Chỉ một người này đổi, Lịch công không đổi.
- Lúc sửa đã là 28/12, nên đây là lịch của ngày đã qua. Chưa rõ thực tế 27/12 Trang có nhặt không và ai làm Đơn bộ & quấn bỉm, đang hỏi người dùng.
- Tuần 28/12–03/01 của Tầng 1 chưa có lịch tuần đã lưu.

## 28/12/2026 — Lịch 27/12 Tầng 1: trả Huyền Trang về Bàn 1 (sửa trực tiếp trên web, người dùng cho sửa đúng phần này)
- Người dùng: "Trang vẫn ở Bàn 1", "Trả Trang về Bàn 1". hn1 `lichtuan/w20261221`, 27/12 cả ngày: Lê Huyền Trang Nhặt hàng → Bàn 1. Mục ngay trên không còn hiệu lực; lịch giống hệt trước khi chuyển.
- Chờ người dùng: ai làm Đơn bộ & quấn bỉm 27/12; Lịch công và lịch tuần 28/12–03/01 của Tầng 1; vị trí 20/12 trên lịch web; Lịch công của Ngọc Ánh.

## 28/12/2026 — SOC: đổi cách tìm thông tin, có nháp lịch TikTok Shop (CHƯA lên web, không sửa code)
- **Người dùng dặn:** SOC cần agent tự tìm và cập nhật thông tin **vận chuyển** của 2 sàn, không làm email. Chỉ lấy thông báo lịch của **Shopee và TikTok Shop**, không đọc trang riêng của từng hãng vận chuyển.
- Thử công cụ tìm kiếm thay Google Alerts: tìm được thông báo "Gia hạn thời gian xử lý đơn hàng Tết Dương Lịch 2027" của TikTok Shop (ảnh chụp đăng lại ở https://www.bigseller.com/blog/articleDetails/lich-xu-ly-don-hang-tet-duong-lich-2027.5228.htm). Không truy cập trang Shopee/TikTok.
- Bảng hạn Shopee đang có trên SOC khớp từng dòng với bài tổng hợp của BigSeller (bài 5226).
- Môi trường khoHN: thêm `www.bigseller.com`, `res.bigseller.pro` (người dùng duyệt).
- Còn dở: chờ người dùng duyệt nháp TikTok và việc bật agent chạy theo lịch. Chưa có lịch hãng vận chuyển của TikTok Shop trong nguồn đọc được.

## 28/12/2026 — Lịch 27/12 Tầng 1: Thu Hà, Hữu Nguyên sang nhặt (sửa trực tiếp trên web, người dùng cho sửa đúng phần này)
- Người dùng gửi bảng hiệu suất BEST 27/12, rồi "Đổi Hà và Nguyên". hn1 `lichtuan/w20261221`, 27/12 cả ngày: Trần Thu Hà M4 → Nhặt hàng (nhặt 714, không đóng); Nguyễn Hữu Nguyên M2 → Nhặt hàng (nhặt 919, không đóng). Chỉ hai người này đổi.
- Chưa sửa, chờ người dùng xác nhận hoặc gửi sơ đồ 27/12: Huyền Trang (lịch Bàn 1, đóng 1.893 đơn, nhiều khả năng đóng máy); Minh Phương (lịch Bàn 8, đóng 918, nhặt 586); Tiến Anh (nhặt 315, đóng 309); Thanh Tâm (nhặt 485, đóng 355).
- Đức Kiên (Nhập xuất) nhặt 410 đơn cho Tầng 1 ngày 27/12, Đóng góp chưa ghi hỗ trợ, chưa biết giờ. Đơn bộ & quấn bỉm 27/12 chưa biết ai làm.

## 28/12/2026 ~09:05 — Nhập xuất: đẩy lên web tab "Hàng đến" (người dùng cho đẩy: "Đẩy lịch Hàng đến")
- Commit `8f49548`, functions deployment `568f63b2-f9e0-4e42-a898-154435526ef5` (sha256 w.js `0ba813c8…`). Quay lại bản trước: deployment `ed87f177-4367-49e2-9a9a-a9d552534485`.
- `/nx/` có tab Hàng đến cho quản lý, dùng chung mã PIN với Đóng thùng: Lịch / Danh sách / Nhập lịch (dán tin khách, tin vận chuyển, dòng Excel, bảng KDocs, hoặc nhập tay). Trên 6 khối một xe thì ghi thuê bốc dỡ, trên 30 khối một ngày là ngày nhiều hàng.
- Dữ liệu nằm trong bảng `docs` có sẵn (site `nx`, col `hangden`, `hangve`, `hangviec`, `hangkd`), không thêm bảng, không qua `/api/nx/db`. Các máy đang mở không tự thấy lô mới của nhau, bấm lại hoặc F5 mới thấy.
- **Không sửa dữ liệu D1.** Lịch trên web đang trống, người dùng tự dán bảng KDocs và tin nhắn vào. Tin nhắn mẫu của khách không đưa vào repo.
- UI của PDA vẫn là 13, luồng đóng thùng không đổi. Đã chạy lại bài thử đóng thùng, xếp xe, gộp thùng, nhập kích thước, in tem: đạt hết.
- Còn dở: nhắc hạn kiểm / lô gấp / thiếu người (chờ người dùng chốt hạn kiểm mấy ngày); tự lấy KDocs (chưa bật, thiếu mã `KDOCS_URL`, `KDOCS_TOKEN`).

## 28/12/2026 — Lịch 27/12 Tầng 1: Huyền Trang đóng Máy 4 (sửa trực tiếp trên web, người dùng cho sửa đúng phần này)
- Người dùng: "Trang đóng Máy 4", "Đổi Trang sang Máy 4". hn1 `lichtuan/w20261221`, 27/12 cả ngày: Lê Huyền Trang B1 → M4 (đóng 1.893 đơn). Chỉ một người này đổi. Thay cho mục "trả Huyền Trang về Bàn 1" ở trên.
- Vẫn chờ người dùng: chỗ đóng 27/12 của Minh Phương, Tiến Anh, Thanh Tâm; giờ Đức Kiên sang nhặt cho Tầng 1; ai làm Đơn bộ & quấn bỉm 27/12; Lịch công và lịch tuần 28/12–03/01.

## 28/12/2026 — SOC: đưa lịch TikTok Shop lên web và bật agent tìm mỗi sáng (commit f0b18d8, ĐÃ LÊN WEB)
- Người dùng: "Đưa lên và bật agent". Thêm bài TikTok Shop "Gia hạn thời gian xử lý đơn hàng Tết Dương lịch 2027", bảng hạn và nhãn trong lịch. Còn thiếu lịch hãng vận chuyển của TikTok Shop và link bài gốc của sàn (đã ghi là chưa xác minh).
- Agent chạy 8h41 mỗi sáng, chỉ báo và làm nháp, người dùng duyệt rồi mới đưa lên. Chi tiết: mục "Agent tìm mỗi sáng" trong `soc/PROJECT_STATUS.md`. Thôi dùng Google Alerts.
- Chỉ sửa `soc/` và `public/soc/`. Không đăng lại functions, không sửa dữ liệu trên web Kho HN.

## 28/12/2026 — Nhập xuất: Lịch công và lịch tuần 28/12–03/01 (ghi trực tiếp trên web, người dùng cho ghi: "Ghi lịch Nhập xuất")
- Nguồn: ảnh "Lịch làm việc 28/12–03/01 · Nhập Xuất" và sơ đồ vị trí NX 28/12 (đã duyệt). Số người mỗi ngày khớp đầu cột ảnh (8, 7, 8, 9, 5, 7, 8).
- nx `chamcong`: thêm 52 dòng (src lich-nx; cả ngày 8, sáng 4,25, chiều 4,75; nghỉ/phép không có công). Dòng cũ không đổi.
- nx `lichtuan/w20261228`: tạo mới, 11 người. Ngày 28/12 theo sơ đồ (ô manual). Từ 29/12 là em tự xếp (chưa có sơ đồ): giữ chỗ của 28/12; Hoài Nam, Thảo Anh, Thanh Dung theo tuần trước; Oanh 02/01 sang Khu kiểm hàng đến vì Thanh Dung ở MB 2. Có sơ đồ ngày nào thì sửa ngày đó.
- Không đưa vào: Hoàng Hiếu, Văn Hồng (ảnh có 2 dòng), Xuân Tiến (ảnh chưa có lịch); Thùy Trang, Quang Hậu (người khu khác sang hỗ trợ).
- Chỗ trống: Cửa nhận - Giao hàng 01–02/01; Nhận hàng hoàn 01–03/01; Lên kệ hàng đến chiều 29/12; Lên kệ hàng hoàn cả tuần (chiều 28/12 có Quang Hậu hỗ trợ).
- Chờ người dùng: Minh Chính 28/12 làm cả ngày hay sáng (ảnh lịch ghi "sáng", sơ đồ không ghi (S); đang để sáng); ảnh lịch Vận đơn Tầng 1 tuần 28/12–03/01.

## 28/12/2026 — Minh Chính 28/12: giữ buổi sáng theo ảnh lịch (không sửa dữ liệu)
- Người dùng: "theo lịch mà làm". Ảnh lịch ghi Minh Chính 28/12 "sáng", nên web giữ 4,25 giờ và chỉ có ô buổi sáng.
- Quy tắc: khi ảnh lịch làm việc và sơ đồ vị trí lệch nhau về buổi làm thì theo ảnh lịch; sơ đồ dùng để lấy vị trí.

## 28/12/2026 13:08 — Nhập xuất: đưa dữ liệu vào lịch "Hàng đến" (sửa trực tiếp D1, người dùng cho: "thông tin t đã nhập về hàng đến đẩy hết vào lịch")
- Thêm 326 lô vào bảng `docs` (site `nx`, col `hangden`), trước đó mục này trống. Gồm 321 lô từ bảng KDocs người dùng dán (11/2025–02/2026), 4 lô đọc từ 3 ảnh tin nhắn, 1 lô từ tin ngày 28/12. Không sửa dòng nào đã có, không đổi code, không deploy.
- Xử lý bằng đúng mã của web (`HD.doc`, `HD.tin`, `sach`, `HD.ghep`), nạp bằng D1 import, đối chiếu sha256 dữ liệu trên web với bản gốc: khớp.
- Quay lại: xóa các dòng `site='nx' AND col='hangden'` có `updated_at` của lần nạp này (cả 326 dòng cùng một giờ). Bookmark D1 trước khi nạp: `00000154-00000000-0000514f-91a3fd88360c8e6ce2647f440e73d7f8` (khôi phục theo bookmark sẽ mất cả dữ liệu khác nhập sau đó, chỉ dùng khi bất đắc dĩ).
- Còn dở: 1 lô hẹn 26/12 chưa rõ đã về chưa; 1 lô 22 kiện chưa có khách và ngày về; lô mã NR82324 đang ghi khách 8027 nhưng trước đây là 8059. Các tháng 3–11/2026 chưa có dữ liệu.
- Dữ liệu khách, mã lô không đưa vào repo.

## 28/12/2026 13:14 — Hàng đến: sửa khách của lô 16 kiện (sửa trực tiếp D1, người dùng: "16 kiện của 8059")
- Lô `h75e8fe20670d88b981a6` (hẹn 28/12, 16 kiện, 1,1 khối): khách 8027 → 8059, bỏ dòng cảnh báo mã NR82324. Chỉ đổi lô này.
- Người dùng tự kiểm tra và tự bấm "Đã về" cho các lô, không cần hỏi lại. Còn lô 22 kiện chưa có khách và ngày về.

## 28/12/2026 14:09 — Nhập xuất: đẩy lịch Hàng đến kiểu mới và sửa lỗi dán (người dùng cho: "Đẩy lịch và sửa lỗi")
- Commit `6ccae61`. Chỉ đổi phần tĩnh, **không đăng lại functions, không sửa D1**. `lib/hangden.js` có đổi một chỗ (truyền ngày hôm nay khi tự lấy KDocs) nhưng chưa có trên Cloudflare; phần tự lấy KDocs đang tắt nên không ảnh hưởng, lần đăng functions sau sẽ có.
- Lịch mở ra là 5 tuần từ thứ Hai tuần trước; bấm ‹ › xem cả tháng, "Hôm nay" quay lại 5 tuần. Lô quá hẹn chưa về hiện đỏ ở đúng ngày hẹn; có nút "Quá hẹn chưa về" và "Chưa rõ ngày" trên lịch. Excel cả tháng thêm cột "Quá hẹn chưa về".
- Sửa lỗi: dán riêng phần mới của sheet, cột ngày ghi "12月22日" không có năm thì trước đây web không đọc được hoặc hiểu nhầm năm. Giờ đọc được, có hay không có dòng tiêu đề đều được. Bảng cũ đọc lại không đổi dòng nào.
- Còn dở: sheet KDocs có hàng tháng 12 (và có thể từ tháng 3) mà bản người dùng dán trước đó dừng ở 27/2/2026. Chờ người dùng chép phần đó, đủ tới cột số kiện nhận. 5 dòng trong ảnh người dùng gửi chưa đưa lên vì ảnh thiếu cột ngày nhận.

## 28/12/2026 15:40 — Hàng đến: đưa cả sheet KDocs vào lịch và sửa cách đọc (người dùng cho: "Đẩy dữ liệu và cách đọc")
- Commit `e742986`, chỉ đổi `public/hangden-chung.js`, không đăng lại functions.
- **Dữ liệu D1 (bảng `docs`, site `nx`, cột `hangden`):** thêm 951 lô, cập nhật 59 lô cũ (chủ yếu điền ngày trống), không xóa lô nào, tổng 1.277 lô từ 11/2025 đến 28/12/2026. Điểm quay lại trước khi nạp: bookmark `00000156-00000000-0000514f-0eb3251f420c3bf6996456cbb074696f`.
- Quy tắc người dùng dặn: ô ngày trống thì lấy theo dòng trên. Áp dụng cho ngày đặt và ngày dự kiến (không lấy nếu làm ngày dự kiến sớm hơn ngày đặt, hoặc ngày đặt muộn hơn ngày nhận). Ngày nhận trống nghĩa là chưa về; có số kiện nhận mà trống ngày thì tính đã về theo ngày hẹn xe hoặc ngày dự kiến.
- Cách đọc mới: "1/8" bị Excel đổi thành 2026-01-08; các kiểu 21/7-2026, 28-31/7-2026, 预计5/23-25, 7/77/2026; ngày hẹn xe và số khối bị đổi thành số ngày (46055); 4,673 mất dấu phẩy thành 4673; 0.163*3; số khối và số kiện ghi nhầm cột. Số điện thoại lọt trong cột mã lô không lưu.
- File KDocs 1,3 GB vì có ảnh: dùng trang `Lay_chu_hang_den.html` (gửi người dùng, không ở trong repo) lấy riêng phần chữ ngay trên máy.
- Còn chờ người dùng xem: 5 lô quá hẹn từ tháng 11, lô 6/11 ghi 16132 khối (đang hiểu là 16,132), 79 lô cũ hơn không ghi ngày nhận.

## 28/12/2026 15:35 — Chia xe: file cho các kiện chưa xếp (người dùng cho: "Đẩy file Chưa xếp")
- Commit `1594a4e`, chỉ đổi `public/dongthung.js`, không đăng lại functions, không sửa D1.
- Thẻ "Chưa xếp" có nút "File chi tiết": mọi kiện chưa xếp của tất cả các ngày, cùng cột với file từng xe, tên `Chua_xep_xe_<phiếu>.xlsx`. Không có phiếu bàn giao. File từng xe và file cho khách cố ý không có kiện chưa xếp.

## 28/12/2026 15:44 — File cho khách kiểu mới (người dùng cho: "Đẩy file cho khách")
- Commit `44b2604`, chỉ đổi `public/dongthung.js`, không đăng lại functions, không sửa D1.
- File cho khách (tiếng Trung) giờ gồm: 总表 (trang tổng, mỗi xe một dòng, dòng chưa xếp xe, dòng cộng), mỗi xe một trang, và 未装车 (kiện đã đóng chưa xếp xe, tất cả các ngày). Thay ghi chú trước: kiện chưa xếp nay **có** trong file cho khách, theo yêu cầu người dùng.
- Tiến độ đóng hàng gộp thành một dòng ở đầu 总表. Bỏ trang SKU明细 vì người dùng không liệt kê; muốn lại thì xem bản trước commit này.
- Vẫn không có tên nhân viên, mã kệ, thùng đang đóng dở.

## 28/12/2026 17:08 — Kiểm kê tồn kho bằng PDA và tab Kiểm tồn (người dùng cho: "Đẩy phần kiểm kê")
- Commit `7626975`, functions deployment `2923d13f-7f3c-4b58-829b-67c340a51c77` (sha256 w.js `803dd722…`). Quay lại bản trước: deployment `568f63b2-f9e0-4e42-a898-154435526ef5`. Bản functions này gồm luôn chỗ sửa nhỏ của `lib/hangden.js` đã ghi ở mục 14:09.
- **Không thêm bảng D1, không sửa dữ liệu.** Phần này dùng bảng `docs` (site `nx`), các cột mới `tondot` (đợt), `tonke` (file tồn), `tonkhu` (khu đã giao), `tondem` (số đếm từng kệ), chỉ có dữ liệu khi người dùng bắt đầu dùng.
- Quản lý (tab "Kiểm tồn"): đưa file tồn lên bằng tay vì chưa nối API, chia khu kệ cho từng người, xem tiến độ, mục Kiểm lại, đặt ngưỡng lệch, tải Excel. Nhân viên (PDA, việc "Kiểm kê"): quét thẻ, quét kệ, quét SKU, nhập số, thấy "đã quét/hệ thống". Lệch nhiều thì bắt đếm lại. Chỉ kiểm hàng tình trạng tốt.
- Quét kệ và quét SKU không gọi web. Mỗi kệ gọi 1 lần khi bấm xong kệ; mất mạng thì giữ trên máy và tự gửi lại.
- Chưa thử trên PDA thật.
- Còn dở: 8 người có trong lịch công nhưng chưa có trong danh sách và chưa có thẻ, phải hỏi người dùng trước khi thêm.
- Đã kiểm tra trên web lúc 17:12: 7 file khớp bản đẩy, trang Nhập xuất và trang PDA mở không lỗi.
- Lưu ý khi đẩy: từ 17:07 đến 17:12 trang PDA bị lỗi (`window.KIEM is not a function`) vì bộ nhớ đệm trả `index.html` cũ kèm `pda.js` mới. Lúc đó không có ai đóng thùng. Lần sau, nếu thêm file JS mới mà file cũ phụ thuộc vào, đẩy file mới và `index.html` trước, chờ hơn 5 phút rồi mới đẩy file dùng tới nó, hoặc đẩy ngoài giờ làm.

## 28/12/2026 17:42 — Thêm 8 người trong lịch công vào danh sách nhân viên (sửa trực tiếp D1, người dùng: "Thêm 8 người, tạo thẻ")
- `pack_user`: bật lại 7 người đã bị xóa khỏi danh sách trước đó (Bùi Thị Oanh, Hoàng Ngọc Anh, Nguyễn Thảo Anh, Nguyễn Thị Nhật Minh, Nguyễn Đức Kiên, Ngô Thị Thanh Dung, Vũ Đức Mạnh), giữ nguyên mã và thẻ cũ. Thêm mới Nguyễn Văn Nam (`u51be2e20cb`) và tạo thẻ trong `pack_card`. Tất cả vai trò nhân viên.
- Đã đối chiếu mã thẻ của cả 8 người với máy chủ: khớp. PIN của Nguyễn Văn Nam là số ngẫu nhiên không ai biết, cần dùng PIN thì quản lý bấm đặt lại.
- Muốn quay lại: xóa trong danh sách nhân viên trên web (đặt `active = 0`).
- Không đổi code, không đăng lại functions.

## 29/12/2026 09:30 — Hàng đến: bỏ một dấu "Đã về" bấm nhầm (sửa trực tiếp D1, người dùng: "Bỏ dấu Đã về")
- Xóa đúng một dòng ở bảng `docs`, site `nx`, cột `hangve`, id `hba5027dddaa643562d5e` (đánh dấu lúc 09:18 hôm nay, 32 kiện). Lô vẫn giữ nguyên trong cột `hangden`, quay về ngày dự kiến 30/12, chưa về. Muốn đánh dấu lại thì bấm "Đã về" trên web.
- Không đổi code, không đăng lại functions.
- NHÁP, mới có hình, chưa sửa code: thu nhỏ bàn phím PDA. Người dùng chốt giữ đủ 12 phím 3 cột như cũ, chỉ nhỏ lại (cao 36 thay vì 46). Bỏ nút ⌨, thay bằng "Gõ tay" với phím nằm trong trang. Chờ người dùng duyệt hình, và thử PDA thật xem quét được khi ⌨ tắt.
- Đã gửi video giả lập kiểm kê (bản sao trên máy, dữ liệu bịa). 4 chỗ dễ hiểu nhầm trên PDA chưa sửa: câu "Đủ rồi, bấm Xong kệ" hiện cả khi thiếu; tổng kệ cộng lẫn hàng thừa và thiếu; có mạng lại hoặc xong phần Kiểm lại thì không báo; người kiểm lại thấy lý do lệch của lần trước.

## 29/12/2026 09:31 — Hàng đến: tách mã lô và từng mã nhập kho kèm số kiện (người dùng cho: "Đẩy phần tách mã")
- Commit `c46c5ec`, chỉ đổi `public/hangden.js` và một dòng CSS trong `public/app/index.html`. Không đăng lại functions, không sửa D1.
- Chuỗi kiểu "mã lô-mã nhập kho*số件+mã*số件" nay hiện mã lô riêng, mỗi mã một dòng kèm số kiện: danh sách ngày, danh sách tháng/quá hẹn (gập lại, bấm mới mở), thẻ dán tin và Sửa, phiếu việc in (mỗi mã một ô Thực nhận), Excel (cột "Kiện mỗi mã").
- **Dữ liệu lưu vẫn là chữ gốc**, chỉ tách lúc hiện và in (`maDs`). Thẻ nhập tách ra hai ô, lúc lưu ghép lại đúng kiểu cũ (`roi`, `lay`), vì máy chủ và sheet nhận ra lô bằng chuỗi gốc. Đừng đổi cách lưu mà không sửa `khoa`, `chungMa` trong `hangden-chung.js` và đăng lại functions.
- Đã chạy trên cả 1.278 lô thật: 73 lô có số kiện từng mã, không lô nào mất chữ. 5 lô có tổng các mã khác số kiện của lô, web hiện cảnh báo, chờ người dùng xem.
- Còn dở: hình bàn phím PDA 12 phím nhỏ chờ duyệt.

## 29/12/2026 09:37 — Hàng đến: thêm 2 lô từ ảnh người dùng gửi (sửa trực tiếp D1, người dùng: "Thêm 2 lô")
- Bảng `docs`, site `nx`, cột `hangden`: thêm 2 dòng mới id `h8c39054d09a4064830a6` (1 kiện, 2,38 khối) và `h8057ac6e876b2d7bc71e` (4 kiện, 0,395 khối). Hãng xe "NCC Bát Tràng", người báo là bên vận chuyển, ngày đặt 29/12. Sau đó người dùng báo "về hôm nay" nên ghi thêm ngày dự kiến 29/12 cho cả hai, chưa bấm "Đã về". Không sửa lô nào khác, tổng 1.280 lô. Muốn bỏ thì bấm Sửa rồi "Xóa lô này" trên web.
- Không đổi code, không đăng lại functions.
- Người dùng báo web không nhập được ảnh. Chưa làm, phải vẽ hình trước: (1) dán hoặc chọn ảnh, web đọc ra thẻ để xem lại; (2) dòng Excel của bên vận chuyển đang bị bỏ cả cột người nhận nên thiếu khách, nên lấy mã khách trong cột đó (vẫn không giữ số điện thoại, địa chỉ); (3) thêm NCC Bát Tràng vào danh sách hãng xe.
- Người dùng đã dừng lệnh cài thử công cụ đọc ảnh (tesseract.js) trong phiên, không tự cài lại khi chưa hỏi.

## 29/12/2026 09:39 — Hàng đến: thêm 2 lô Bảo Hán từ ảnh phiếu (sửa trực tiếp D1, người dùng: "Thêm 2 lô Bảo Hán")
- Bảng `docs`, site `nx`, cột `hangden`: thêm 2 dòng mới id `h9436a8a3c3a7920845c8` (245 kiện, 35,2 khối) và `h45647b20f2d2c423dc26` (36 kiện, 5,32 khối), ngày đặt 29/12, dự kiến về 30/12, bên vận chuyển báo. Không sửa lô khác, tổng 1.282 lô.
- Ngày 30/12 thành ngày nhiều hàng (44,92 khối): thuê bốc dỡ xe Bảo Hán, né kiểm tồn.
- Đã gợi ý "gửi ảnh kèm ngày về thì thêm luôn, khỏi hỏi"; người dùng chỉ đồng ý cho 2 lô này, nên các lần sau vẫn phải hỏi trước khi thêm.

## 29/12/2026 — Mục Báo cơm cho Tầng 1, Tầng 2, Nhập xuất (người dùng cho: "Đẩy mục Báo cơm")
- Commit `595e74f`, chỉ đổi `public/app/index.html`, không đăng lại functions, không thêm bảng, chưa ghi dữ liệu nào.
- **Quy tắc người dùng dặn:** làm cả ngày tự +1; Nguyễn Quang Thắng và Phạm Xuân Tiến +2; làm buổi sáng thì có tên kèm ô tích, tích mới tính. Mẫu là bảng "Báo cơm Nhập Xuất" nền tiêu đề vàng, cột STT / ngày / SL, dòng Tổng, thời vụ có chữ TV sau tên.
- Tên lấy từ Lịch công (`chamcong`) của ngày đó. Hơn 5,25 giờ là cả ngày. Nửa ngày: theo posAM/posPM, không có thì 5 giờ trở lên là chiều, dưới 5 là sáng. Làm chiều không tính, ghi tên dưới bảng. Tạp vụ (loại TP) không có Lịch công nên lấy theo lịch tuần đã lưu.
- Em làm thêm: nút "Không ăn", sửa số suất, thêm người (chỉ ngày này / mọi ngày), nhắc khi một người có lịch ở hai bộ phận cùng ngày, "Chép ảnh để gửi", xuất Excel.
- Lưu ở bảng `cauhinh` từng trang: `baocom_<yyyymmdd>` (`e:<tên>` ăn hay không, `s:<tên>` số suất, `a:<mã>` người thêm tay) và `baocom` (danh sách ăn mọi ngày). Chưa có `baocom` thì dùng `FIX0` trong code: Nhập xuất có Nguyễn Văn Hồng (2 người), Bùi Thu Giang, Phạm Xuân Tiến.
- `KhoExport` có thêm hai tùy chọn cho mẫu plain: `titleFill`, `bold`. File Excel khác không đổi.
- Chưa biết thời vụ của Tầng 2 nên tên ở đó chưa có chữ TV. Người dùng chưa trả lời: Nhật Minh 29/12 có lịch cả ngày nhưng mẫu không có tên.
- Còn chờ: Lịch công Tầng 2 tuần này; lịch tuần Tầng 1 28/12–03/01 (chưa lưu nên cô Quyết chưa tự hiện ở Báo cơm).

## 29/12/2026 (10:05) — Đẩy phần nhập ảnh Hàng đến (người dùng cho: "Điền mã và đẩy lên web")
- Commit `fdffd3c` (gộp với mục Báo cơm). Đăng lại functions: bản đang chạy `f135da9b-16b0-481a-afef-a29d97d1d068`, bản trước để quay lại `2923d13f-7f3c-4b58-829b-67c340a51c77`.
- Hàng đến › Nhập lịch nhận ảnh (dán, kéo thả, chọn file, chụp). Máy người dùng tự đọc chữ bằng tesseract.js tải từ cdn.jsdelivr.net (khoảng 8 MB lần đầu), ảnh không gửi lên máy chủ. File mới `public/doc-anh.js`.
- Sửa hai lỗi có sẵn: (1) hai lô đi chung xe có chung mã xe bị coi là một lô và ghi đè nhau; (2) khách báo gộp một tin cho nhiều phiếu thì một phiếu bị đổi thành tổng số kiện.
- Chưa thử: ảnh chụp thật bằng điện thoại, tải bộ đọc chữ trên mạng kho.
- **Dữ liệu sửa trực tiếp trên web (người dùng cho):**
  - `hangden`: điền mã nhập kho cho id `h9436a8a3c3a7920845c8`, `h45647b20f2d2c423dc26`.
  - `loi` ngày 29/12, "đi muộn", theo ảnh báo cáo ngày người dùng gửi kèm câu "add lịch đi muộn": hn1 Hoàng Minh Phương 9 phút; hn2 Ngô Văn Thắng 6 phút, Trần Duy Nhật 2 phút; nx Bùi Thị Oanh 5 phút. Hai người ghi ở hn2 không có trong Lịch công hôm đó, chọn hn2 vì tên chỉ xuất hiện ở Tầng 2.
- Chưa ghi: Nguyễn Thị Xuân 29/12 thiếu lượt chấm vào (báo cáo có, người dùng chỉ bảo thêm đi muộn).
- **Yêu cầu mới của người dùng:** "sau này nhập thông tin sẽ có 2 ô: của khách và của dvvc, dùng để khớp lại thôi". Vẽ hình trước, chờ đồng ý mới làm.
- Còn chờ người dùng: một tin báo hàng 50 kiện / 5 khối về 30/12, có thể trùng với lô 58 kiện / 5,19 khối cùng khách đã có (id `ha80dcc823d4824aa47b4`). Chưa thêm.

## 29/12/2026 — Thêm 1 lô về 30/12 (người dùng cho)
- Chỉ sửa dữ liệu: bảng `docs`, site `nx`, cột `hangden`, thêm id `h2aa8555c556a351978c9` (50 kiện, 5 khối, khách báo). Người dùng xác nhận đây là lô mới, không phải lô 58 kiện `ha80dcc823d4824aa47b4`; lô đó giữ nguyên. Tổng 1.283 lô; 30/12 có 4 lô, 363 kiện, 49,92 khối.
- Hai ô nhập (khách / ĐVVC): đã gửi hình `Hinh_hai_o_nhap_lich.png`, chờ người dùng đồng ý mới làm nháp.

## 29/12/2026 — Báo cơm bản gọn, và nhân viên mới Nguyễn Thị Huệ (người dùng cho: "Đẩy bản gọn", "đẩy"; "Thêm 29/12 đến 03/01")
- Commit `3282cfd`, chỉ đổi `public/app/index.html`, không đăng lại functions. Cả mục nằm trong một khung, phần thêm người nằm trong bảng.
- **Người dùng dặn:** gom gọn giao diện, đừng để chữ một nơi ô một nẻo; không ăn thì bấm ✕, tên ra khỏi danh sách.
- ✕ chỉ tính cho ngày đang xem. Dòng "Không ăn: …" dưới bảng: bấm tên để thêm lại; người ăn mọi ngày có thêm "xóa hẳn".
- **Dữ liệu nx (ghi trực tiếp):** thêm Nguyễn Thị Huệ, bộ phận Hàng hoàn, ca HC, vào danh sách nhân viên (`cauhinh/lichtuan`), lịch tuần `w20261228` (28/12 nghỉ, chưa xếp vị trí) và Lịch công 29/12–03/01, mỗi ngày 8 giờ. Người khác không đổi.
- Chưa biết: Huệ ngồi bàn nào, ngày nghỉ, thời vụ hay chính thức. Chưa thêm Huệ vào danh sách PDA và chưa tạo thẻ (`pack_user`, `pack_card`), phải hỏi trước.

## 29/12/2026 — Thêm Nguyễn Thị Huệ vào danh sách PDA và tạo thẻ (sửa trực tiếp D1, người dùng: "thêm luôn")
- `pack_user`: thêm một dòng `ud1a1f4197f`, vai trò nhân viên. `pack_card`: thêm một thẻ, đã đối chiếu bản băm khớp. Người khác không đổi.
- PIN là số ngẫu nhiên không ai biết; cần dùng PIN thì quản lý bấm đặt lại. Thẻ: quản lý mở ở Đóng thùng, mục "Nhân viên và thẻ QR", bấm xem thẻ rồi in. Chưa thử quét trên PDA thật.
- Còn chờ: Huệ ngồi bàn nào, ngày nghỉ, thời vụ hay chính thức.

## 29/12/2026 (10:34) — Đẩy hai ô nhập lịch ở Hàng đến (người dùng cho: "Đẩy hai ô nhập lịch")
- Commit `52e1fc1`. Đăng lại functions: bản đang chạy `e779b616-9d12-44e1-af82-6dc30f53a7d7`, bản trước để quay lại `f135da9b-16b0-481a-afef-a29d97d1d068`.
- Hàng đến › Nhập lịch có hai ô "Khách báo" và "Bên vận chuyển báo", mỗi ô nhận tin nhắn, dòng Excel, ảnh. Ô nào thì ghi bên đó báo (`ng` = kh / vc), khớp xong là `ng` = `ca`.
- Khớp hai bên với nhau và với lô chưa về trên lịch: có mã chung, hoặc cùng khách mà số gần nhau. Số lệch hoặc không có mã chung thì người dùng chọn "Cùng một lô" / "Hai lô khác nhau" và chọn số đúng; số của bên kia ghi chú dưới lô.
- Lô đã khớp hai bên: dán lại sheet hoặc tin cũ chỉ đổi ngày, không đè số đã chọn.
- Lô mới có một bên có nhãn "Chờ khách báo" / "Chờ bên vận chuyển báo" ở danh sách ngày và cả tháng. Lô lấy từ sheet KDocs không có nhãn. Phiếu việc và Excel cố ý không thêm nhãn.
- `POST hang/nhap` nhận thêm `id` (ghi thẳng vào lô có sẵn) và `khac` (các lô người dùng bảo là lô khác). Logic ở `HD.khop`, `so2`, `gop2` trong `public/hangden-chung.js`; sửa file này là phải đăng lại functions.
- Không sửa dữ liệu nào trên web. Chưa thử: ảnh chụp thật bằng điện thoại ở kho; màn quản lý trên web thật (không có mã PIN).
- Còn chờ người dùng: bàn phím PDA 12 số nhỏ và 4 câu chữ dễ nhầm trên PDA (đã gửi hình, chưa trả lời).

## 29/12/2026 — Báo cơm: dòng Tổng lên trên phần làm buổi sáng (người dùng cho: "Đẩy dòng Tổng")
- Commit `a8c0038`, chỉ đổi `public/app/index.html`, không đăng lại functions, không sửa dữ liệu.
- Trên dòng Tổng là người ăn; người làm buổi sáng được tích thì chuyển lên trên Tổng, chưa tích thì nằm dưới. Không còn ai chưa tích thì ẩn phần "Làm buổi sáng". Dòng thêm người ở cuối bảng. Ảnh gửi và Excel không đổi.

## 29/12/2026 — Tầng 1: Nguyễn Thị Xuân nghỉ cả tuần (sửa trực tiếp trên web, người dùng cho: "Ghi cô Xuân nghỉ")
- hn1 `chamcong` ngày 29, 30, 31/12 và 03/01: 8 giờ → 0 giờ, giữ dòng. 28/12, 01/01, 02/01 vốn không có công. Người khác không đổi, không ghi vào Lỗi.
- Người dùng dặn: khi nào cô Xuân đi làm lại thì người phụ trách tự cập nhật. Phiên khác đừng tự điền lại 8 giờ.
- Báo cơm Tầng 1 tự bỏ tên. Lịch tuần Tầng 1 28/12–03/01 vẫn chưa lưu; lập từ Lịch công thì cô Xuân tự được ghi nghỉ.

## 29/12/2026 (14:26) — Quản lý sửa, chuyển xe kiện đã xuất kho (người dùng cho: "Làm nháp như hình", "xong thì đẩy hết")
- Commit `4c13670`. Đăng lại functions: bản đang chạy `8a3186ba-a787-40e6-b933-576e96f9bf69`, bản trước để quay lại `e779b616-9d12-44e1-af82-6dc30f53a7d7`.
- Chia xe: quản lý tích được kiện đã xuất, có "Chuyển xe" và "Bỏ khỏi xe"; mỗi kiện đã xuất có nút "Sửa" (số cái, thêm hoặc bớt SKU, kích thước), mục Các thùng cũng có. Bắt buộc ghi lý do. PDA vẫn khóa kiện đã xuất.
- Chuyển sang xe đã đi thì tính là đã xuất theo xe đó. Sang xe chưa đi hoặc bỏ khỏi xe thì kiện coi như còn ở kho, lên xe phải quét lại. Dấu và giờ xuất của các xe giữ nguyên. Số bớt ra quay về "chưa nhặt"; số thêm không vượt số của phiếu.
- Bảng "Đã sửa sau khi xuất" dưới các thẻ xe ghi lúc, ai, việc, lý do. Phiếu và file cho khách theo số mới, không có lý do.
- Kỹ thuật: `POST pack/chuyen`, `POST pack/sua` (chỉ quản lý). Sự kiện mới `fix` trong `pack_ev` chỉ để ghi lại; số liệu vẫn theo load, unload, put, void, dim (`note` = "sua", không tính vào giờ làm của nhân viên). Không thêm bảng.
- Không sửa dữ liệu nào trên web. Chưa thử: màn quản lý trên web thật với xe thật (không có mã PIN).
- Còn chờ người dùng: có đẩy phần gom gọn thanh tab không (nháp, chưa đưa vào nhánh); bàn phím PDA 12 số nhỏ và 4 câu chữ dễ nhầm trên PDA; số ô cuối của kệ 8054, 1012 và file xuất 30 ngày để làm sơ đồ kho.

## 29/12/2026 (14:36) — Chuyển 4 kiện sang đúng xe (sửa trực tiếp D1, người dùng cho: "Làm cả hai")
- Người dùng gửi video và 3 ảnh phiếu giấy của xe 1–4, đợt Xuất kho 24/12. So với web: 395/405 kiện khớp, 4 kiện web ghi sai xe rõ ràng.
- Đã chuyển 3 kiện sang xe 2 và 1 kiện sang xe 3, mỗi kiện có dòng "Đã sửa sau khi xuất" kèm lý do (mã thao tác bắt đầu bằng `sua2912.xe.`). Tổng giờ là 109, 124, 110, 62 kiện. Giờ xuất của các xe giữ nguyên.
- Còn dở: 6 kiện chưa rõ đi xe nào, chờ người dùng xem lại. Xe 4 chưa đánh dấu đã xuất.
- Nháp, **chưa được đẩy**: ghi hộp bìa đi kèm xe (cần đăng lại functions), gom gọn thanh tab.

## 29/12/2026 (14:45) — Ghi hộp bìa đi kèm xe (người dùng cho: "Đẩy và ghi số hộp")
- Commit `35e4133` (gộp nhánh `10e93d3`). Đăng lại functions: bản đang chạy `13395ab6-1f43-4b51-89b7-129d341fb579`, bản trước để quay lại `8a3186ba-a787-40e6-b933-576e96f9bf69`.
- Chia xe: mỗi thẻ xe có nút ghi hộp bìa (dài, rộng, cao theo cm, số cái), chỉ quản lý. Hiện ở phiếu bàn giao, file từng xe, file cho khách và bản xem trên web. File theo ngày cố ý không có.
- Kỹ thuật: `POST pack/bia`, lưu ở `pack_job.data.bia[xe]`. Không thêm bảng.
- Sửa trực tiếp D1, đợt Xuất kho 24/12: xe 3 có 2 cỡ, 4.000 cái; xe 4 có 5 cỡ, 8.530 cái. Phần xếp xe giữ nguyên.
- Chưa thử trên web thật bằng tài khoản quản lý (không có mã PIN).
- Còn chờ người dùng: 6 kiện chưa rõ xe, xe 4 chưa đánh dấu đã xuất; nháp gom gọn thanh tab chưa được đẩy; đề xuất đổi chữ nút "Đã về" và nhãn "Chờ … báo" ở lịch Hàng đến (mới có hình, chưa làm).

## 29/12/2026 — Chuyển kiện 5 và 43 sang xe 2 (sửa trực tiếp D1, người dùng cho: "Chuyển 5 và 43")
- Đợt Xuất kho 24/12: 2 kiện từ xe 4 sang xe 2, có dòng "Đã sửa sau khi xuất" kèm lý do (`sua2912.xe.5`, `sua2912.xe.43`). Tổng giờ là 109, 126, 110, 60 kiện. Giờ xuất giữ nguyên.
- Không đổi code. Còn chờ người dùng: 4 kiện chưa rõ xe (188 đang ghi xe 1; 6, 84, 405 đang ghi xe 4 nhưng không có trong tờ giấy nào), xe 4 chưa đánh dấu đã xuất.

## 29/12/2026 — Chuyển kiện 5 về xe 1; 6, 84, 405 sang xe 3 (sửa trực tiếp D1, người dùng cho: "5 về xe 1, 3 kiện xe 3")
- Đợt Xuất kho 24/12, mỗi kiện có dòng "Đã sửa sau khi xuất" kèm lý do (`sua2912.xe.5.2`, `.6`, `.84`, `.405`). Tổng giờ là 110, 125, 113, 57 kiện (405). Giờ xuất giữ nguyên.
- Kiện 188 người dùng xác nhận đi xe 1, web ghi đúng sẵn. Đã rà kiện trùng: trên web không có.
- Không đổi code. 6 kiện chưa rõ xe đã chốt hết. Còn: xe 4 (57 kiện, khớp tờ giấy) chưa đánh dấu đã xuất, chờ người dùng.

## 29/12/2026 (15:10) — Đánh dấu xe 4 đã xuất (sửa trực tiếp D1, người dùng cho: "Đánh dấu xe 4 đã xuất")
- Đợt Xuất kho 24/12: xe 4 đủ 57 kiện, 3.099 cái, giờ xuất 15:10 ngày 29/12 là lúc đánh dấu. Cả 4 xe, 405 kiện của đợt đã xuất hết.
- Không đổi code. Đợt vẫn để "đang mở", người dùng tự kết thúc khi xong. Còn chờ: nháp thanh tab, đề xuất đổi chữ nút "Đã về" ở lịch Hàng đến.

## 29/12/2026 — Lịch Hàng đến: đổi chữ nút "Đã về" (người dùng cho: "Đẩy nút Đã về")
- Commit `b1d8f51`: chỉ đổi `public/` (hangden.js, hangden-chung.js, app/index.html). Không đăng lại functions, không sửa dữ liệu.
- Lô chưa về: nút "Đánh dấu đã về". Lô đã về: nhãn xanh "✓ Đã về dd/mm" và nút "Bỏ dấu" (lô sheet đã ghi nhận thì không có nút). Nhãn "Chờ … báo" thành "Chưa có tin của khách", "Chưa có tin bên vận chuyển", cả ở thẻ Nhập lịch. Điện thoại: hàng nút nằm dưới mỗi lô.
- Lỗi có sẵn, CHƯA sửa, đã báo người dùng: `HD.tin` gặp dòng 物流单号 nằm sau từ 2 mục khác thì tách sang lô mới rồi bỏ mất, nên thiếu mã vận đơn và các dòng ghi sau nó.
- Còn chờ người dùng: nháp thanh tab chưa được đẩy; sửa lỗi đọc tin ở trên.

## 29/12/2026 — Nhập lịch: đọc tin khách không mất mã vận đơn (người dùng cho: "Đẩy sửa đọc tin")
- Commit `e1f0b91`: chỉ đổi `public/hangden-chung.js`, hàm `tin`. Không đăng lại functions (máy chủ không dùng hàm này), không sửa dữ liệu.
- 物流单号 hoặc dòng mã trần nằm giữa hay cuối tin thì gắn vào lô đang đọc; tin nhiều lô xem mục kế tiếp và mã cuối tin để biết mã ở đầu hay cuối mỗi lô. Mã thừa thì nhắc "còn mã … chưa rõ của lô nào".
- Còn chờ người dùng: nháp thanh tab chưa được đẩy.

## 29/12/2026 — Gom gọn thanh tab (người dùng cho: "Đẩy thanh tab")
- Commit `40cf2b3`: chỉ đổi `public/app/index.html`, `public/kho-runtime.js`. Không đăng lại functions, không sửa dữ liệu.
- Ô chọn khu, tab (nhóm Nhân sự, Kho hàng), Seller Center và nút sáng/tối nằm chung thanh `#tbar`. Máy tính: thanh đứng yên khi cuộn, màn hẹp thành hai hàng. Điện thoại: một hàng hai nút, bảng chọn chia theo nhóm.
- Người dùng hỏi file `Dong_thung_<phiếu>.xlsx` có trang từng xe không: chưa có, chỉ có cột "Xe". File có trang từng xe là "File chi tiết" và "File cho khách" ở tab Chia xe. Đã đề nghị làm nháp thêm vào file tổng, chờ trả lời.

## 29/12/2026 — Đợt Xuất kho 24/12: 3 kiện của xe 3 tạm bỏ ra "Chưa xếp" (người dùng dặn trực tiếp)
- Chỉ sửa dữ liệu D1, làm như nút "Bỏ khỏi xe": rev 335 → 336, mỗi kiện có dòng "Đã sửa sau khi xuất" kèm lý do (`sua2912.xe.<số>.ra`). So cả JSON, không giá trị nào khác đổi.
- Tổng giờ là 110, 125, 110, 57 kiện, 3 kiện "Chưa xếp" (405). Giờ xuất và hộp bìa giữ nguyên. Là tạm thời, chờ người dùng báo xếp vào đâu.
- Nháp "trang từng xe trong file tổng Dong_thung" (chỉ `public/dongthung.js`) đã gửi hình, chưa được cho đẩy.

## 29/12/2026 — Chuyển kiện 5 và 9 sang xe 2 (sửa trực tiếp D1, người dùng cho: "Chuyển 5 và 9 sang xe 2")
- Đợt Xuất kho 24/12: 2 kiện từ xe 1 sang xe 2, rev 336 → 337, có dòng "Đã sửa sau khi xuất" kèm lý do (`sua2912.xe.5.3`, `sua2912.xe.9`). So cả JSON, không giá trị nào khác đổi. Giờ xuất giữ nguyên.
- Tổng giờ là 108, 127, 110, 57 kiện, 3 kiện "Chưa xếp" (405). Trước đó người dùng từng nói xe 1 đủ 110 kiện: giờ thiếu 2, đã báo người dùng.
- Người dùng đang gửi danh sách để đối chiếu từng xe: xe 3 (110) và xe 4 (57) đã khớp đủ; xe 2 đang gửi dần, xe 1 chưa gửi.
- Nháp chưa được cho đẩy: tab "Sơ đồ kho" (cần đăng lại functions và ghi bản vẽ, file tồn vào D1), "trang từng xe trong file tổng Dong_thung". Chờ người dùng: đổi ngày hẹn lô SG261215019 trên lịch Hàng đến.

## 29/12/2026 — Kiện 6 vào xe 2, kiện 9 về xe 1 (sửa trực tiếp D1, người dùng cho: "kiện 6 ở xe 2 9 ở xe 1")
- Đợt Xuất kho 24/12: rev 337 → 338, có dòng "Đã sửa sau khi xuất" kèm lý do (`sua2912.xe.6.3`, `sua2912.xe.9.2`). So cả JSON, không giá trị nào khác đổi. Giờ xuất giữ nguyên.
- Tổng giờ là 109, 127, 110, 57 kiện, còn 84 và 405 "Chưa xếp" (405).
- Đã đối chiếu xong danh sách người dùng gửi cho cả 4 xe. Kiện 5 đang ở xe 2, người dùng từng nói xe 1 đủ 110 kiện. Các kiện 70, 82, 192, 194, 195, 203, 232, 237 giữ như web, theo dấu tích trên giấy.

## 29/12/2026 — Kiện 84 vào xe 1 (sửa trực tiếp D1, người dùng cho: "xe 1 là 84 xe 2 là 82", rồi "nhầm xe 3")
- Đợt Xuất kho 24/12: kiện 84 từ "Chưa xếp" vào xe 1 (`sua2912.xe.84.2`). Kiện 82 chuyển sang xe 2 rồi trả về xe 3 ngay vì người dùng báo nhầm (`sua2912.xe.82`, `sua2912.xe.82.2`), nên bảng "Đã sửa sau khi xuất" có 2 dòng của kiện 82. Rev 338 → 340, giờ xuất giữ nguyên.
- Tổng giờ là 110, 127, 110, 57 kiện, chỉ còn 405 "Chưa xếp" (405). Kiện 5 ở xe 2.

## 29/12/2026 18:38 — `f02eace` File tổng theo mẫu (người dùng cho: "Đẩy file tổng")
- "Xem Excel" ra `Dong_thung_<phiếu>.xlsx` đúng mẫu người dùng gửi: trang `装箱清单` 11 cột (không có mã kệ, người đóng, xong lúc), rồi `1号车`, `2号车`…, `已封箱未装车清单`. Hộp bìa ở cuối trang của xe.
- Nút mới "Excel nội bộ" ra `Noi_bo_<phiếu>.xlsx`: bản 4 trang như cũ (Theo kiện, Chưa nhặt, Thiếu thừa, Thời gian).
- `layout.filter` trong `KhoExport.save`: nút lọc mọi cột, ghim dòng tiêu đề. Dùng cho file tổng, file theo xe, file ngày, file cho khách, trang Theo kiện. Bản xem trên web đổi tiêu đề sang màu cam như Excel. Mẫu đen trắng (kiểm tồn, tem) khi tải về giữ nguyên.
- Chỉ đổi `public/`, không đăng lại functions, không sửa D1. Đối chiếu file dựng từ số liệu thật: khớp 405 kiện, 19.552 cái.
- Sheet WeCom của người dùng (doc.weixin.qq.com): đã được cho phép mở máy chủ này trong môi trường, nhưng link bắt đăng nhập nên phiên cloud không đọc và không sửa được. Người dùng tự dán từ file.
- Còn dở: kiện 405 chưa có xe; kiện 3 (xe 4) chưa có kích thước. Nháp chưa được cho đẩy: tab "Sơ đồ kho". Chờ người dùng: đổi ngày hẹn lô SG261215019 trên lịch Hàng đến.

## 30/12/2026 — SOC: agent tìm mỗi sáng (không sửa code, không đưa gì lên web)
- 29/12 và 30/12: chưa có thông báo vận chuyển mới của Shopee, TikTok Shop. Lịch Tết Nguyên đán 2027 chưa sàn nào công bố.
- Thấy bài BigSeller tổng hợp lịch các hãng cho TikTok Shop dịp 01/01, không phải thông báo của sàn: đã báo, người dùng chọn "Không thêm". Từ nay không đưa lên và không hỏi lại loại bài này.

## 30/12/2026 11:57 — `11679cb` Tab Sơ đồ kho (người dùng cho: "Đẩy sơ đồ kho")
- Commit `11679cb` (gộp nhánh `b29257e`): `lib/sodo.js`, `public/sodo.js`, đường `/api/nx/sodo`, tab trong `public/app/index.html`. Chỉ quản lý mở được.
- Đăng lại functions: bản đang chạy `013afe5d-f28a-4b61-a767-b613ecea809b`, bản trước để quay lại `13395ab6-1f43-4b51-89b7-129d341fb579`.
- D1: thêm một dòng `docs` (site nx, col `sodo`, id `khung`) là bản vẽ tầng 1 và màu khách. Bản vẽ và số tồn không ghi vào repo vì repo để công khai.
- Số tồn CHƯA ghi vào web: file quá lớn để gửi qua kết nối Cloudflare. Quản lý bấm "Cập nhật file tồn" trong tab rồi chọn file Location_Stock_Export. Web chỉ nhận hàng tốt, tự bỏ dòng "Hàng hư hỏng".
- 11 file REDUCE giảm hàng hỏng (852 dòng, 4.007 cái) đã đưa người dùng tự nhập lên BEST, chưa kiểm lại sau khi nhập. 275 kệ chỉ có hàng hỏng, trên sơ đồ hiện ô trống.
- Còn dở: kiện 405 chưa có xe; kiện 3 (xe 4) chưa có kích thước; ngày hẹn lô SG261215019 trên lịch Hàng đến; sơ đồ còn thiếu vị trí dãy 223, 305, 306, LS, B2, C24 đến C42 và cách chia ô 300, 301.

## 30/12/2026 13:42 — `9064009` Sơ đồ kho tầng 2 và tầng 3 (người dùng cho: "Đẩy tầng 2 và 3")
- `public/sodo.js`, `public/app/index.html`: nút đổi tầng, dãy pallet để sàn (hình "h"), tìm mã kệ hoặc bấm dãy thì tự sang đúng tầng, chú thích màu chỉ hiện khách của tầng đang xem. Không đăng lại functions.
- Nút "Cập nhật file tồn" nhận nhiều file cùng lúc và nhận thêm file stock của tầng 2, 3 (cột Customer name, grid, Stock Qty; mỗi file tối đa 2.000 dòng nên phải chọn đủ các phần). Dòng của file stock lưu có dấu `#` trước tên khách. File của bên nào chỉ thay hàng của bên đó. Giờ cập nhật từng bên để trong `nay.file` dạng JSON.
- D1: ghi lại `docs` (nx, sodo, khung) thành bản vẽ ba tầng, kiểm hash khớp, tầng 1 giữ nguyên. Bản vẽ, mã khách và số tồn không ghi vào repo.
- Số tồn CHƯA có trên web: quản lý tự đưa file BEST và 3 file stock lên trong tab.
- Người dùng chốt khu pallet tầng 3: ô 1-4 và 5-9 một phía lối chính, phần còn lại chia đôi hai bên lối ở phía kia; riêng dãy đầu tiên có ô 10-14 nằm một hàng sát đầu kệ. Thang vẽ nhỏ, không có ô "lối thang".
- Còn dở: vị trí 3 ô 9-11 của một dãy pallet cạnh thang giữa; số ngăn các dãy kệ suy từ ô lớn nhất trong file stock, dãy ít hàng có thể thiếu ngăn.

## 30/12/2026 13:51 — Sơ đồ kho: thêm 3 ô cạnh thang hàng (sửa trực tiếp D1, người dùng cho: "Đẩy dãy 901")
- Chỉ ghi lại `docs` (nx, sodo, khung): thêm ô 9, 10, 11 của dãy 901 cạnh thang hàng tầng 3, kiểm hash khớp, các phần khác không đổi. Không sửa code.
- Lúc ghi, web vẫn chưa có số tồn: chờ quản lý đưa file BEST và 3 file stock lên trong tab.

## 30/12/2026 14:33 — `2bd7741` Sơ đồ kho: kệ ngang tầng 1 vẽ lại, và nạp số tồn (người dùng cho: "Đẩy cả hai")
- `public/sodo.js`: kệ ngang kê liền một dải, ô dài bằng ô kệ thường. Hình "d" có thêm `keo` (kệ ngang kéo sang dãy bên cạnh, âm là lên, dương là xuống), `hh` (bề sâu kệ), `lo` (bề rộng lối). Không đăng lại functions.
- Người dùng chốt: kệ ngang của dãy 100 là ô 81-90 liền nhau, đi qua hết lối đi của dãy 101 rồi dừng trước hàng kệ trên của 101 ("vạch C"). Các dãy khác vẽ theo cùng cách. Kệ hai bên lối chính vẽ dài bằng nhau.
- D1, sửa trực tiếp: ghi lại `docs` (nx, sodo, khung); thêm (nx, sodo, nay) và 23 phần (nx, sodoton), lấy từ file BEST 29/12 và 3 file stock 30/12: 11.337 dòng. Đã đối chiếu hash và tổng số cái. Bảng khác không đổi.
- Cách nạp dữ liệu lớn mà không cần API key: gọi D1 `/import` (init, PUT file .sql lên địa chỉ tạm, ingest, poll) qua công cụ Cloudflare; mỗi câu SQL dưới 100 KB. Nạp phần chờ trước, kiểm hash, rồi mới ghi `nay` để bật.
- Đoán, chưa chắc: dãy 200 và 222 kệ ngang kéo xuống dưới; ô 81 ở trên và 90 ở dưới; dãy 212 có 15 ô ngang nên bị ép nhỏ.
- File BEST là của ngày 29/12: cần file mới để đúng tồn hiện tại, đưa vào nút "Cập nhật file tồn" hoặc gửi trong phiên.

## 30/12/2026 15:19 — `d0abf0d` Hàng đến: chọn ngày về khi đánh dấu (người dùng cho: "Đẩy và sửa 12 lô")
- Trước đây "Đánh dấu đã về" luôn ghi ngày bấm. Giờ lô đã quá hẹn thì hỏi Đúng hẹn / Hôm nay / Ngày khác; hẹn hôm nay hoặc về sớm vẫn một lần bấm; lô đã đánh dấu có nút Đổi ngày. `POST hang/dau` nhận thêm `d`, không nhận ngày sau hôm nay.
- Đăng lại functions: bản đang chạy `83f0dfea-e4e0-4ad2-b4fa-e589a80e62b5`, bản trước để quay lại `013afe5d-f28a-4b61-a767-b613ecea809b`.
- Cách đăng mới, khỏi chép gói bằng tay: nạp gói vào `docs` (nx, tamgoi) bằng D1 `/import`, đọc ra trong công cụ Cloudflare, kiểm hash, đăng rồi xoá phần tạm. Cột data phải là JSON vì có index json_extract.
- D1, sửa trực tiếp: 12 dấu "đã về" (hangve) đổi về đúng ngày hẹn. Một lô khác giữ 30/12 theo lời người dùng.
- Người dùng nhắn tiếp: giao diện chưa thân thiện, xem và thao tác còn bất tiện, bố trí lại theo luồng. Đang làm hình, chưa đẩy.

## 30/12/2026 15:48 — `68c7283` Hàng đến: bố cục mới một trang (người dùng cho đẩy)
- Bỏ tách tab Lịch / Danh sách. Trang đi theo việc: 1. lô quá hẹn và chưa rõ ngày (một lần bấm), 2. hàng của ngày đang xem theo xe (nút Cả xe đã về), 3. phân người. Lịch thu nhỏ bên cạnh; điện thoại chỉ hiện một tuần. Ô tìm và "Danh sách cả tháng" thay chỗ trang chính khi dùng. Ghi xong có Hoàn tác. Chỉ đổi `public/`, functions giữ nguyên.
- Bài thử cũ của Hàng đến dùng `#hdTab` không còn chạy được, vì không còn ba tab.
- D1, sửa trực tiếp (người dùng cho): tách hai lô bị gộp nhầm trên lịch Hàng đến, gồm sửa một lô và thêm một lô. Mã nằm trong D1, không ghi ở đây.
- D1, sửa trực tiếp: một lô ghi nhầm về 30/12, người dùng báo nhận đủ ngày 26/12, đã sửa dấu "đã về" sang 26/12.
- Nhắc: repo công khai, ghi chú không ghi mã khách, mã lô.

## 30/12/2026 15:55 — `4030020` Hàng đến: lô đã về không còn dòng "chưa về" (người dùng cho: "Đẩy phần này")
- Ghi chú "đã báo … lần, chưa về" và "ngày về đã qua" lưu lúc đọc sheet; giờ lô đã về thì không hiện nữa, bỏ dấu thì hiện lại. Chỉ đổi cách hiện trong `public/hangden.js`, không sửa D1.

## 30/12/2026 16:17 — `02341db` Kiểm tồn theo dãy (người dùng cho: "Làm nháp theo dãy", "đẩy web luôn")
- Người dùng dặn: kiểm là kiểm theo dãy; tạo kiểm tồn thì phải cho chọn ngày. Quy trình mới: đưa file tồn → chọn ngày → bấm các dãy theo thứ tự → "Xếp vào" → giao mỗi dãy một người. Dãy nằm trọn một ngày; tách đôi, đổi ngày, bỏ khỏi lịch được từng dãy.
- Bỏ "Bắt đầu", "Số kệ mỗi ngày", tự né ngày sale/nhiều hàng và quy tắc 16 giờ. Web chỉ nhắc. Dãy quá ngày chưa giao thì hiện ở hôm nay.
- Lịch dãy lưu trong `thu` của đợt kiểm, dạng "dãy@ngày"; máy chủ không đổi, không đăng lại functions. Không sửa D1: đợt đang mở giữ nguyên, các dãy của nó ở trạng thái chưa xếp ngày.
- Còn dở: file tồn đang dùng trong đợt kiểm có vẻ đã lọc (chỉ vài kệ), người dùng cần xuất file không lọc nếu muốn kiểm trọn dãy.

## 30/12/2026 16:29 · 40daa4b · Tab Thẻ nhân viên, gộp Đóng thùng với in tem
- Người dùng: "vậy để riêng tab thẻ nvien đi", "đóng thùng, in tem để chung?", xem hình rồi "ok đẩy". Đã đẩy `public/`, không đổi máy chủ, không sửa dữ liệu.
- Tab mới **Thẻ nhân viên** (`data-tab="the"`, `#theView`, mã ở `public/dongthung.js`): danh sách người, tìm tên, lọc Nhân viên / Quản lý / Chưa có thẻ, xem, tạo, in thẻ, đổi PIN, thêm, xóa, cập nhật theo lịch hôm nay. Dùng được cả khi chưa có đợt xuất. Thẻ và PIN cũ giữ nguyên.
- Tab **Đóng thùng và in tem**: hai nút `#dtNav`. Tab `tem` vẫn còn nhưng ẩn khỏi thanh tab, mở bằng nút In tem; vẫn không cần PIN. Cửa sổ trạm in (`?tram=1`) không có hai nút này.
- Đóng thùng, Cài đặt: "Nhân viên và thẻ QR" đổi thành "Ai đang làm" (chỉ xem trạng thái) và nút mở tab thẻ.
- Sửa theo: Kiểm tồn có nút "N người chưa có thẻ, mở Thẻ nhân viên"; PDA đổi câu chỉ chỗ thêm người.
- Thử: tab mới 41/41, Kiểm tồn, Hàng đến, in tem đều đạt. Năm bài thử cũ (the, card, n1, n4, n5) dừng giữa chừng ở đúng chỗ như bản trước, do bài thử đã cũ so với PDA hiện tại.

## 30/12/2026 17:09 · 6f3dcaf · PDA quét được ngay, bỏ nút bàn phím (bản 14.1)
- Người dùng gửi video lúc 16:54: quét tem kệ ở Kiểm kê, máy bíp và đèn quét tắt (đầu quét đọc được) mà ô Mã kệ trống. Dặn: "BỎ NGAY CÁI BÀN PHÍM ĐI, PDA LÀ QUÉT MÃ KHÔNG CẦN ẤN BÀN PHÍM ẢO", "TOÀN BỘ CÁC THAO TÁC LIÊN QUAN ĐẾN VIỆC QUÉT MÃ BẰNG PDA PHẢI CHẮC CHẮN LÀ QUÉT MÃ ĐƯỢC" (trả lời câu hỏi sửa và đẩy luôn).
- Nguyên nhân: bản 12.1 (26/12) vẫn chặn bàn phím (inputmode="url" + virtualkeyboardpolicy="manual", Chrome cũ thì "none"). PDA đẩy mã qua bộ gõ nên bị chặn theo. Trên máy thật chỉ chạy khi bật nút bàn phím, tức inputmode="text" và không có policy.
- QUY TẮC: ô nhận mã phải luôn là inputmode="text", không đặt "none", "url" hay virtualkeyboardpolicy ở bất kỳ màn nào. Nay là mặc định cho quét thẻ, Kiểm kê, Đóng thùng, Xếp xe. Bỏ hẳn nút bàn phím; mã rách thì chạm vào ô để gõ.
- Chỉ đổi public/dong-thung/, không đăng lại máy chủ, không sửa dữ liệu. PDA đang mở phải tải lại trang một lần. Màn quét thẻ ghi "Bản 14.1".
- Thử 98/98: đủ các chỗ quét × 4 cách đầu quét đẩy mã, kể cả trang cũ còn trong bộ nhớ đệm. Thử bằng trình duyệt trên máy tính, CHƯA thử trên PDA thật.
- Còn dở: nếu bàn phím ảo tự hiện che nút trên PDA thật thì tắt bàn phím ảo trong cài đặt máy, không quay lại cách chặn cũ.

## 30/12/2026 17:26 · acf4b5a · PDA không tự bật bàn phím (bản 14.2)
- Người dùng gửi video 17:16: bản 14.1 quét đã vào mã nhưng bàn phím liên tục bật lên che màn hình. Cho phép: "Đẩy sửa bàn phím".
- Nguyên nhân: con trỏ rời ô rồi vào lại, hoặc chuyển từ ô Mã kệ sang ô SKU, hoặc Android nhận cú chạm lúc con trỏ đang trong ô, là bàn phím bật. Trong video, khi con trỏ đứng yên và bàn phím ẩn thì quét kệ, SKU vẫn vào.
- Cách sửa, chỉ ở public/dong-thung/pda.js: một ô chữ thật duy nhất (#scan), đặt con trỏ một lần rồi không rời; hai hàng trên màn là hình vẽ. Trang tự bấm nút khi chạm, không chuyển cú chạm cho Android. Vẫn giữ inputmode="text", không policy.
- QUY TẮC: đừng thêm lại ô nhận mã thứ hai, đừng blur() rồi focus() lại, đừng bỏ phần chặn touchend. Tem rách phải gõ tay: giữ ngón tay trên ô gần 1 giây.
- Thử trên trình duyệt máy tính: đi hết quét thẻ, Kiểm kê, Đóng thùng, Xếp xe 142/142, kèm vuốt, bấm số nhanh, gõ tay 11/11. CHƯA thử trên PDA thật. Nếu quét không vào thì trả lại pda.js của bản trước (6f3dcaf).
- Không đăng lại máy chủ, không sửa dữ liệu. Mỗi PDA tải lại trang một lần, màn quét thẻ ghi "Bản 14.2".
- Còn dở: file kiểm tồn cho khách (tiếng Trung, mỗi khách một file, cộng theo SKU, không tên nhân viên và vị trí kệ) mới vẽ mẫu, chờ người dùng bảo làm.

## 30/12/2026 17:29 · 661a4a1 · Kiểm tồn: nút File cho khách (tiếng Trung)
- Người dùng hỏi "file kiểm có file cho khách không?", "file của khách đâu?", xem file và hình nháp rồi cho phép: "Đẩy nút file khách".
- Tab Kiểm tồn có thêm nút "File cho khách (tiếng Trung)": bấm, chọn khách, xem rồi tải. Mỗi khách một file, cộng theo SKU: số hệ thống, số thực đếm, chênh lệch, kết quả, ngày đếm. Không có tên nhân viên, mã kệ, số đếm lần 1 và đếm lại, hàng của khách khác. "Xem kết quả Excel" vẫn là bản nội bộ, đừng gửi khách.
- Ở tên khách có số kệ đã đếm trên tổng số kệ (tính theo file tồn đã đưa lên) và số dòng cần kiểm lại. Dòng không chắc của một khách (kệ để chung cùng SKU của nhiều khách, hàng lạ, trùng mã giữa hai khách) thì không vào file nào, web liệt kê cho quản lý.
- Chỉ đổi public/kiemton.js, không đăng lại máy chủ, không sửa dữ liệu. Thử: file khách 12/12, kiểm kê 41/41, 24/24, 14/14.
- Còn dở: chờ người dùng báo PDA thật chạy bản 14.2 có quét được và hết bật bàn phím chưa.

## 31/12/2026 09:34 · eb22a00 · Hàng đến: chọn tên khách khi dán tin, thấy ngay lô vừa ghi ngày về
- Người dùng hỏi: một lô ghi "Ngày khác" xong không thấy đâu; dán tin bên vận chuyển không chọn được tên khách, phải lưu rồi bấm Sửa mới chọn được. Cho phép: "Đẩy sửa Hàng đến".
- Lô vẫn còn, đã ghi về ngày 31/12 nên rời phần quá hẹn sang ngày 31/12. Không sửa dữ liệu lô nào.
- Lỗi chọn tên: bấm Sửa một lô thì khung nhập dựng lại, danh sách khách (#hdKh) trống mà khach() thấy đã tải rồi nên không đổ lại. Nay lần nào cũng đổ lại nếu trống.
- Ghi ngày về ở trang chính: lịch mở luôn ngày vừa ghi, dòng của lô tô xanh 6 giây. Thông báo cuối màn có nút "Xem ngày …". Hoàn tác thì lịch về ngày đang xem trước đó. Đang tìm hoặc xem danh sách cả tháng thì giữ nguyên danh sách.
- Chỉ đổi public/hangden.js, không đăng lại máy chủ. Thử: bố cục 49/49, ghi chú 6/6, đọc bảng 9/9, các bước dán tin và ghi ngày đều đúng.

## 31/12/2026 10:26 · 37e70cc · Hàng đến: 4 nút cho mỗi lô
- Người dùng yêu cầu đúng 4 nút: "về hôm nay", "về ngày khác" (mở lịch chọn), "chưa về", "không về nữa"; "chưa về thì lịch treo tiếp sang hôm sau". Cho phép: "Đẩy 4 nút Hàng đến".
- Về ngày khác: lịch ba tuần mở dưới lô, bấm một ngày là ghi luôn, không chọn được ngày sau hôm nay.
- Chưa về: ghi ngày hẹn (h) = ngày liền sau ngày đang hẹn, không sớm hơn hôm nay; lô chưa rõ ngày thì sang mai. Ngày dự kiến (e) giữ nguyên, giờ hẹn cũ bỏ. Lô ghi nhầm đã về thì bỏ luôn dấu. Lô không bấm thì vẫn ở phần quá hẹn, web không tự dời.
- Lô lấy từ sheet mà dán lại sheet có ngày cũ thì ngày treo theo sheet.
- Sửa theo: lô đã về bấm "Đổi ngày" ra 4 nút; tìm khách thấy cả lô "Không về nữa", có nút "Vẫn chờ lô này"; "Cả xe về hôm nay". Bỏ nút "Về đúng hẹn" vì không có trong 4 nút.
- Đổi public/hangden.js, public/app/index.html; không đăng lại máy chủ, không sửa dữ liệu. Thử: 4 nút 32/32, bố cục 49/49, ghi chú 6/6.

## 31/12/2026 13:53 · e81e00e · Chia xe: hàng ngoài file
- Người dùng hỏi hàng xuất kèm mà không có trong file sản phẩm (thùng bìa, phụ kiện, thanh lý) ghi và tính khối thế nào. Đã duyệt hình, cho phép: "Đẩy hàng ngoài file".
- Nút "Hộp bìa" ở thẻ xe đổi thành "Hàng ngoài file": loại, tên, số lượng, đơn vị, số kiện hoặc bó, cỡ một kiện. Khối = cỡ × số kiện. Để chung thùng với hàng của phiếu thì bỏ trống số kiện và cỡ.
- Số kiện, số khối cộng vào "Cả xe"; số lượng không cộng vào số cái của phiếu. Hiện ở thẻ xe, phiếu bàn giao, file từng xe, file tổng, file tiếng Trung. File theo ngày cố ý không có.
- Lưu ở data.bia[số xe].i, dòng mới = [loại, tên, số lượng, đơn vị, số kiện, cỡ hoặc null]. Dòng hộp bìa cũ [dài, rộng, cao, số cái] giữ nguyên, hiện "không tính khối" vì là cỡ hộp dựng lên. Không sửa dữ liệu nào.
- Đã đăng lại máy chủ: bản đang chạy `71a7d4a0-ce94-404c-b8ac-ac28b13ba5ed`, bản trước để quay lại `83f0dfea-e4e0-4ad2-b4fa-e589a80e62b5`.
- Còn dở: xe chỉ chở hàng ngoài file (không có kiện nào của phiếu) chưa ghi được. Tên hàng trong file khách hiện đúng như người dùng gõ, không tự dịch.
- Thử: hàng ngoài file 53/53, chia xe 8/8, bản xem Excel 23/23, file khách 12/12, Hàng đến 32/32, PDA quét mã 142/142.

## 02/01/2027 09:16 · Nhập xuất: Dung nghỉ, Báo cơm bớt một dòng Văn Hồng trùng (sửa trực tiếp trên web, không đổi code)
- Người dùng cho: "Ghi Dung nghỉ", "Dung nhập xuất". Ngô Thị Thanh Dung (không phải Ngô Thị Dung ở Tầng 2), 02/01 và 03/01: nx `chamcong` 8 giờ → 0 giờ, giữ dòng; `lichtuan/w20261228` ghi nghỉ hai ngày, bỏ khỏi Bàn hàng hoàn MB 2. Không ghi vào Lỗi. Bàn MB 2 đang trống, chưa xếp ai.
- Người dùng: "văn hồng chỉ có 1 ng thôi nếu trùng thì xóa 1 đi". Tạo nx `cauhinh/baocom` (danh sách ăn mọi ngày): Nguyễn Văn Hồng, Bùi Thu Giang, Phạm Xuân Tiến 2 suất. Từ nay danh sách này thay cho `FIX0` trong code (trong code vẫn còn hai dòng Văn Hồng nhưng không dùng tới nữa).
- `baocom_20270103`: gỡ dấu "không ăn" của Văn Hồng vì dấu đó đặt ở dòng trùng; giữ một suất như người dùng đã để. Hoài Nam, Thanh Dung không ăn cả hai ngày là do quản lý tự bấm trên web. Tổng: 02/01 là 9 suất (chưa tích Ngọc Anh làm buổi sáng), 03/01 là 11 suất.
- Các ngày trước 02/01 mở lại sẽ thấy một Văn Hồng thay vì hai.
