"use client";

// Đầu trang Tổng quan: lịch 14 ngày tới và đếm ngược. Tính theo ngày xem nên phải chạy trên trình duyệt.
// Điện thoại: thay lịch bằng danh sách việc sắp tới kèm đếm ngược.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { addDays, daysBetween, rangeCells } from "@/lib/calendar";
import { formatDate } from "@/lib/format";
import { countdownEvents, countdownText, newPolicyCount, upcomingEvents } from "@/lib/overview";
import type { HolidayEvent, PublishedPolicy } from "@/lib/types";
import { useToday } from "./effect-badge";
import { PaperCalendar } from "./paper-calendar";
import { Card, cn } from "./ui";

const DAYS = 14;

function Stat({ value, label, alert }: { value: number; label: string; alert?: boolean }) {
  return (
    <div>
      <p className={cn("text-2xl font-extrabold leading-tight", alert ? "text-red-700" : "text-slate-900")}>{value}</p>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
    </div>
  );
}

export function Overview({
  events,
  policies,
}: {
  events: HolidayEvent[];
  policies: Pick<PublishedPolicy, "discovered_at">[];
}) {
  const today = useToday();
  if (!today) return <div className="min-h-[420px] sm:min-h-[640px]" aria-hidden />;

  const to = addDays(today, DAYS - 1);
  const cards = countdownEvents(events, today);
  const nextOff = cards.find((e) => e.event_type === "day_off" && e.start_date > today);
  const short = (d: string) => formatDate(d).slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="max-sm:hidden">
        <PaperCalendar
          title={
            <>
              {DAYS} ngày tới{" "}
              <span className="text-xl text-slate-500">
                {short(today)} – {short(to)}
              </span>
            </>
          }
          aside={
            <div className="flex gap-6">
              <Stat value={newPolicyCount(policies, today)} label="Thông báo mới" />
              <Stat value={upcomingEvents(events, today).length} label="Sự kiện sắp tới" />
              {nextOff && (
                <Stat value={daysBetween(today, nextOff.start_date)} label={`Ngày tới ${nextOff.short_title}`} alert />
              )}
            </div>
          }
          cells={rangeCells(today, DAYS)}
          events={events}
          today={today}
          range={{ from: today, to }}
        />
      </div>

      {cards.length === 0 ? (
        <Card className="p-4 text-sm text-slate-500 sm:hidden">Không có việc nào sắp tới.</Card>
      ) : (
        <section aria-label="Việc sắp tới" className="max-sm:rounded-xl max-sm:bg-white max-sm:p-4 max-sm:shadow-sm">
          <ul className="max-sm:divide-y max-sm:divide-slate-200 sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {cards.map((e) => {
              const off = e.event_type === "day_off";
              return (
                <li
                  key={e.id}
                  className={cn(
                    "max-sm:flex max-sm:flex-row-reverse max-sm:items-start max-sm:justify-between max-sm:gap-3 max-sm:py-3 max-sm:first:pt-0",
                    "sm:rounded-xl sm:p-5 sm:shadow-sm",
                    off ? "sm:bg-red-50" : "sm:bg-white",
                  )}
                >
                  <p
                    className={cn(
                      "shrink-0 font-extrabold max-sm:rounded-full max-sm:px-2.5 max-sm:py-0.5 max-sm:text-sm sm:text-2xl",
                      off ? "text-red-700 max-sm:bg-red-50" : "text-slate-900 max-sm:bg-teal-50 max-sm:text-teal-700",
                    )}
                  >
                    {countdownText(e, today)}
                  </p>
                  <div className="min-w-0 sm:mt-1.5">
                    <h3 className="text-sm text-slate-900 sm:text-base">{e.start_date < today ? e.short_title : e.countdown!.title}</h3>
                    <p className="text-xs text-slate-500 sm:text-sm">{e.countdown!.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Link
        href="/lich-van-hanh"
        className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-teal-50 px-4 py-2 text-sm font-bold text-teal-700 hover:brightness-95"
      >
        Xem lịch đầy đủ <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
