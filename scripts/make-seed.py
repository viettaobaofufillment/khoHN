"""Tạo seed.sql từ các file data/*.json để nạp dữ liệu cũ vào D1.
Chạy:  python3 scripts/make-seed.py > seed.sql
"""
import json, pathlib, datetime

root = pathlib.Path(__file__).resolve().parent.parent
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
q = lambda s: "'" + s.replace("'", "''") + "'"
print("-- Dữ liệu xuất từ artifact Lịch công Kho HN")
n = 0
for f in sorted((root / "data").glob("*.json")):
    col = f.stem
    for doc_id, data in json.loads(f.read_text(encoding="utf-8")).items():
        print(f"INSERT OR REPLACE INTO docs (col, id, data, updated_at) VALUES "
              f"({q(col)}, {q(doc_id)}, {q(json.dumps(data, ensure_ascii=False, separators=(',', ':')))}, {q(now)});")
        n += 1
print("UPDATE meta SET v = v + 1 WHERE k = 'version';")
print(f"-- {n} bản ghi")
