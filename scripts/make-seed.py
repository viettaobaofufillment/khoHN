"""Tạo seed.sql từ data/<tầng>/*.json để nạp dữ liệu vào D1.
Chạy:  python3 scripts/make-seed.py            (mọi tầng)
       python3 scripts/make-seed.py hn1        (một tầng)
"""
import json, pathlib, datetime, sys

root = pathlib.Path(__file__).resolve().parent.parent
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
q = lambda s: "'" + s.replace("'", "''") + "'"
only = set(sys.argv[1:])
print("-- Dữ liệu Lịch công Kho HN theo tầng")
n = 0
for site_dir in sorted(p for p in (root / "data").iterdir() if p.is_dir()):
    site = site_dir.name
    if only and site not in only:
        continue
    for f in sorted(site_dir.glob("*.json")):
        for doc_id, data in json.loads(f.read_text(encoding="utf-8")).items():
            print(f"INSERT OR REPLACE INTO docs (site, col, id, data, updated_at) VALUES "
                  f"({q(site)}, {q(f.stem)}, {q(doc_id)}, {q(json.dumps(data, ensure_ascii=False, separators=(',', ':')))}, {q(now)});")
            n += 1
    print(f"INSERT INTO meta (k, v) VALUES ({q('version:' + site)}, 1) ON CONFLICT (k) DO UPDATE SET v = v + 1;")
print(f"-- {n} bản ghi")
