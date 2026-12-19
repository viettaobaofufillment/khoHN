import { Users } from "lucide-react";
import { formatDateRange } from "@/lib/format";
import { EVENT_TYPE_LABEL, EVENT_TYPE_STYLE, VERIFICATION_LABEL, VERIFICATION_STYLE } from "@/lib/labels";
import type { HolidayEvent } from "@/lib/types";
import { Badge, PlatformBadge, SourceLink, UncertaintyBox } from "./ui";

function DateBlock({ date }: { date: string }) {
  const [, m, d] = date.split("-");
  return (
    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-900 text-white">
      <span className="text-lg font-bold leading-none">{d}</span>
      <span className="mt-0.5 text-[11px] uppercase text-slate-300">Th{Number(m)}</span>
    </div>
  );
}

export function HolidayItem({ event, compact }: { event: HolidayEvent; compact?: boolean }) {
  return (
    <article className="flex gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <DateBlock date={event.start_date} />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <PlatformBadge platform={event.platform} />
          <Badge className={EVENT_TYPE_STYLE[event.event_type]}>{EVENT_TYPE_LABEL[event.event_type]}</Badge>
          <Badge className={VERIFICATION_STYLE[event.verification_status]}>
            {VERIFICATION_LABEL[event.verification_status]}
          </Badge>
        </div>
        <h3 className="font-semibold leading-snug text-slate-900">{event.title}</h3>
        <p className="text-sm font-medium text-slate-700">{formatDateRange(event.start_date, event.end_date)}</p>
        <p className="flex items-start gap-1.5 text-sm text-slate-600">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <span>
            <span className="font-medium text-slate-700">Áp dụng cho: </span>
            {event.affected_party}
          </span>
        </p>
        {!compact && (
          <>
            <p className="text-sm text-slate-600">
              <span className="font-medium text-slate-700">Lưu ý vận hành: </span>
              {event.operational_notes}
            </p>
            <UncertaintyBox notes={event.uncertainty_notes} compact />
            <SourceLink url={event.source_url} label="Thông báo nguồn" />
          </>
        )}
      </div>
    </article>
  );
}
