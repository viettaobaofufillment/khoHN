import { ChevronDown } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { HEALTH_LABEL, HEALTH_STYLE } from "@/lib/labels";
import type { Source } from "@/lib/types";
import { Badge } from "./ui";

/** Tình trạng nguồn dữ liệu, mỗi nguồn một dòng. Bấm vào dòng để xem ghi chú. */
export function SourceStatus({ sources }: { sources: Source[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {sources.map((s) => (
        <li key={s.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1 text-sm font-bold text-slate-900">{s.short_name}</span>
              <Badge className={s.enabled ? HEALTH_STYLE[s.health] : undefined}>
                {s.enabled ? HEALTH_LABEL[s.health] : "Đang tắt"}
                {s.enabled && s.last_checked_at && ` · ${formatDate(s.last_checked_at).slice(0, 5)}`}
              </Badge>
              <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" aria-hidden />
            </summary>
            <div className="space-y-1 pb-3 text-xs text-slate-500">
              <p className="font-semibold text-slate-600">{s.name}</p>
              {s.url !== "—" && <p className="break-all">{s.url}</p>}
              {s.note && <p>{s.note}</p>}
              {s.last_checked_at && <p>Kiểm tra gần nhất: {formatDateTime(s.last_checked_at)}</p>}
            </div>
          </details>
          {s.last_error && <p className="pb-3 text-xs font-medium text-red-700">Lỗi gần nhất: {s.last_error}</p>}
        </li>
      ))}
    </ul>
  );
}
