# Kho HN — hướng dẫn cho phiên Claude

Trao đổi với người dùng bằng **tiếng Việt**.

## Bắt buộc
- **Trước khi làm:** đọc `docs/ghi-chu-phien.md` để biết các phiên trước đã làm gì và người dùng đã dặn những quy tắc nào.
- **Sau mỗi lần đẩy commit (git push):** thêm một mục vào cuối `docs/ghi-chu-phien.md` (ngày giờ, mã commit, đã làm gì, dữ liệu nào đã sửa trực tiếp trên web, việc còn dở). Sau đó commit và đẩy luôn file ghi chú.
- Có thể có nhiều phiên cùng đẩy lên nhánh này. Nếu lần đẩy bị từ chối, chạy `git fetch` rồi merge, không force-push.
- **Người dùng cho đẩy cái gì thì mới được đẩy cái đó lên web** (người dùng dặn 25/12/2026).
  - "Lên web" gồm: đẩy `public/` lên nhánh `claude/adoring-pascal-k6jx2b` (đẩy là web đổi ngay), đăng lại functions trên Cloudflare, thêm bảng hoặc sửa dữ liệu D1.
  - Làm xong thì để nháp, gửi hình cho xem, hỏi "cho đẩy phần … lên web không?" và chờ trả lời rõ cho đúng phần đó. Đồng ý kế hoạch, duyệt hình hay bảo "làm" **không** phải là cho đẩy. Không chắc thì hỏi.
  - Phần nháp không được để lẫn vào nhánh web, kể cả khi merge.
- Không ghi mật khẩu hay API key vào repo.
