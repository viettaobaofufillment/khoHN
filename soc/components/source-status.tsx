import { formatDateTime } from "@/lib/format";
import { HEALTH_LABEL, HEALTH_STYLE, SOURCE_TYPE_LABEL } from "@/lib/labels";
import type { Source } from "@/lib/types";
import { Badge, PlatformBadge } from "./ui";

/** Bảng tình trạng nguồn dữ liệu: thành công, lỗi, lần kiểm tra gần nhất. */
export function SourceStatus({ sources }: { sources: Source[] }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <ul className="divide-y divide-slate-100">
        {sources.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <PlatformBadge platform={s.platform} />
                <span className="text-sm font-medium text-slate-900">{s.name}</span>
                {!s.enabled && <Badge>Đang tắt</Badge>}
              </div>
              <p className="text-xs text-slate-500">
                {SOURCE_TYPE_LABEL[s.source_type]}
                {s.url !== "—" && <> · <span className="break-all">{s.url}</span></>}
              </p>
              {s.note && <p className="text-xs text-slate-500">{s.note}</p>}
              {s.last_error && <p className="text-xs font-medium text-red-700">Lỗi gần nhất: {s.last_error}</p>}
            </div>
            <div className="flex shrink-0 flex-col gap-1 text-xs text-slate-500 sm:items-end">
              <Badge className={HEALTH_STYLE[s.health]}>{HEALTH_LABEL[s.health]}</Badge>
              {s.source_type !== "manual" && (
                <>
                  <span>Kiểm tra: {formatDateTime(s.last_checked_at, "Chưa có")}</span>
                  <span>Thành công: {formatDateTime(s.last_success_at, "Chưa có")}</span>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
