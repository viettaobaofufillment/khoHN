-- Kho dữ liệu cho trang Lịch công Kho HN (Cloudflare D1)
CREATE TABLE IF NOT EXISTS docs (
  col        TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS docs_date ON docs (col, json_extract(data, '$.date'));
CREATE INDEX IF NOT EXISTS docs_week ON docs (col, json_extract(data, '$.weekStart'));
-- Số phiên bản tăng mỗi lần ghi: trang dùng để biết có dữ liệu mới
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
INSERT OR IGNORE INTO meta (k, v) VALUES ('version', 0);
