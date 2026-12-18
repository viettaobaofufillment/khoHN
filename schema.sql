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
