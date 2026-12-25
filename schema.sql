-- Kho dữ liệu cho trang Lịch công Kho HN (Cloudflare D1)
-- Mỗi tầng (site) có dữ liệu riêng: hn1, hn2, ...
CREATE TABLE IF NOT EXISTS docs (
  site       TEXT NOT NULL,
  col        TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (site, col, id)
);
CREATE INDEX IF NOT EXISTS docs_date ON docs (site, col, json_extract(data, '$.date'));
CREATE INDEX IF NOT EXISTS docs_week ON docs (site, col, json_extract(data, '$.weekStart'));
-- Số phiên bản tăng mỗi lần ghi (khóa 'version:<tầng>'): trang dùng để biết có dữ liệu mới
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);

-- Đóng thùng bằng PDA (lib/dongthung.js). Dữ liệu tách hẳn khỏi bảng docs.
CREATE TABLE IF NOT EXISTS pack_user (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, salt TEXT NOT NULL, pin TEXT NOT NULL, active INTEGER NOT NULL, fails INTEGER NOT NULL, lock_until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pack_sess (token TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL);
-- thẻ QR: mỗi nhân viên một mã cố định, cấp mã mới thì mã cũ hết dùng. code = bản băm để dò khi quét, raw = mã thật để quản lý mở lại thẻ
-- (thẻ tạo trước 25/12/2026 chưa có raw; bảng cũ thì chạy: ALTER TABLE pack_card ADD COLUMN raw TEXT)
CREATE TABLE IF NOT EXISTS pack_card (user TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, raw TEXT);
CREATE TABLE IF NOT EXISTS pack_job (id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, rev INTEGER NOT NULL, created_at TEXT NOT NULL, created_by TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pack_line (job TEXT NOT NULL, id INTEGER NOT NULL, loc TEXT NOT NULL, sku TEXT NOT NULL, qty INTEGER NOT NULL, zone TEXT NOT NULL, PRIMARY KEY (job, id));
CREATE TABLE IF NOT EXISTS pack_box (job TEXT NOT NULL, no INTEGER NOT NULL, user TEXT NOT NULL, status TEXT NOT NULL, luid TEXT NOT NULL, PRIMARY KEY (job, no));
-- mỗi người chỉ mở một thùng một lúc
CREATE UNIQUE INDEX IF NOT EXISTS pack_box_open ON pack_box (job, user) WHERE status = 'open';
-- hàng chờ in của trạm in tem: đóng thùng thì thêm, trạm in nhận thì xóa
CREATE TABLE IF NOT EXISTS pack_prt (job TEXT NOT NULL, box INTEGER NOT NULL, at TEXT NOT NULL, PRIMARY KEY (job, box));
-- nhật ký thao tác: chỉ thêm, không sửa
CREATE TABLE IF NOT EXISTS pack_ev (seq INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE, job TEXT NOT NULL, at TEXT NOT NULL, user TEXT NOT NULL, type TEXT NOT NULL, box INTEGER, line INTEGER, qty INTEGER, ref TEXT, note TEXT);
CREATE INDEX IF NOT EXISTS pack_ev_job ON pack_ev (job, seq);
CREATE INDEX IF NOT EXISTS pack_ev_box ON pack_ev (job, box);
CREATE UNIQUE INDEX IF NOT EXISTS pack_ev_void ON pack_ev (ref) WHERE type = 'void';

-- Kiểm kho (lib/kiemkho.js). Số đếm nằm ở kk_ev, chỉ thêm, không sửa; kk_ngay là ngày quản lý đánh dấu (cont, le = né; mo = mở lại ngày web tự né)
CREATE TABLE IF NOT EXISTS kk_ky (id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, rev INTEGER NOT NULL, created_at TEXT NOT NULL, created_by TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS kk_dong (ky TEXT NOT NULL, id INTEGER NOT NULL, loc TEXT NOT NULL, sku TEXT NOT NULL, sys INTEGER NOT NULL, grp TEXT NOT NULL, day TEXT NOT NULL, who TEXT, re TEXT, PRIMARY KEY (ky, id));
CREATE INDEX IF NOT EXISTS kk_dong_who ON kk_dong (who, day);
CREATE INDEX IF NOT EXISTS kk_dong_re ON kk_dong (re) WHERE re IS NOT NULL;
CREATE TABLE IF NOT EXISTS kk_ev (seq INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE, ky TEXT NOT NULL, at TEXT NOT NULL, user TEXT NOT NULL, type TEXT NOT NULL, line INTEGER, qty INTEGER, first INTEGER, sys INTEGER, loc TEXT, sku TEXT, ref TEXT);
CREATE INDEX IF NOT EXISTS kk_ev_ky ON kk_ev (ky, seq);
CREATE INDEX IF NOT EXISTS kk_ev_line ON kk_ev (ky, line);
CREATE TABLE IF NOT EXISTS kk_ngay (day TEXT PRIMARY KEY, kind TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
