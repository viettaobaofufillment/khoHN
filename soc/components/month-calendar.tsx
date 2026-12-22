"use client";

// Lịch tháng, kiểu lịch giấy giống trang Lịch công của Kho HN.
// Bố cục tham khảo big-calendar (giấy phép MIT), tự viết gọn vì chỉ cần xem.
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { eventsOn, monthCells, shiftMonth, weekday } from "@/lib/calendar";
import { formatDate } from "@/lib/format";
import { EVENT_TYPE_STYLE } from "@/lib/labels";
import type { HolidayEvent } from "@/lib/types";
import { useToday } from "./effect-badge";
import { HolidayItem } from "./holiday-item";
import { cn } from "./ui";

const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
// Khớp màu chữ của EVENT_TYPE_STYLE (màn nhỏ vẽ sự kiện thành vạch cùng màu).
const LEGEND = [
  ["bg-red-700", "Nghỉ, ngừng"],
  ["bg-amber-800", "Hạn chót"],
  ["bg-emerald-700", "Hoạt động lại"],
];
const navButton =
  "flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700 transition hover:brightness-95";

export function MonthCalendar({ events }: { events: HolidayEvent[] }) {
  const today = useToday() ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const month = picked ?? today.slice(0, 7);
  if (!month) return null;

  const [y, m] = month.split("-");
  const cells = monthCells(month);
  const inMonth = events.filter((e) => cells.some((d) => d && eventsOn([e], d).length > 0));
  const go = (by: number) => {
    setPicked(shiftMonth(month, by));
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="calendar-binding" aria-hidden>
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <h2 className="text-2xl uppercase leading-none text-slate-900 sm:text-4xl" aria-live="polite">
            Tháng {Number(m)} <span className="text-lg text-slate-500 sm:text-2xl">{y}</span>
          </h2>
          <div className="flex items-center gap-2">
            <span className="mr-1 text-sm text-slate-500">{inMonth.length} sự kiện</span>
            <button type="button" className={navButton} onClick={() => go(-1)} aria-label="Tháng trước">
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" className={navButton} onClick={() => go(1)} aria-label="Tháng sau">
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-px border-t border-slate-200 bg-slate-200">
          {DOW.map((d) => (
            <div
              key={d}
              className={cn("bg-teal-50 py-1.5 text-center text-xs font-bold", d === "CN" ? "text-red-700" : "text-teal-700")}
            >
              {d}
            </div>
          ))}
          {cells.map((day, i) => {
            if (!day) return <div key={`x${i}`} className="bg-slate-100" />;
            const list = eventsOn(events, day);
            const body = (
              <>
                <span
                  className={cn(
                    "text-lg font-extrabold leading-none sm:text-xl",
                    day === today
                      ? "rounded-full bg-teal-700 px-2 py-0.5 text-white"
                      : i % 7 === 6
                        ? "text-red-700"
                        : "text-slate-900",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {list.map((e) => (
                  <span
                    key={e.id}
                    className={cn(
                      "w-full rounded-lg text-left text-[11.5px] font-bold leading-snug max-sm:h-1.5 max-sm:overflow-hidden max-sm:text-[0px] sm:px-2 sm:py-0.5",
                      EVENT_TYPE_STYLE[e.event_type],
                      "max-sm:bg-current",
                    )}
                  >
                    {e.short_title}
                  </span>
                ))}
              </>
            );
            const cls = "flex min-h-[60px] min-w-0 flex-col items-start gap-1 p-1.5 sm:min-h-[96px] sm:p-2";
            return list.length === 0 ? (
              <div key={day} className={cn(cls, "bg-white")}>
                {body}
              </div>
            ) : (
              <button
                key={day}
                type="button"
                aria-pressed={selected === day}
                aria-label={`${weekday(day)} ${formatDate(day)}: ${list.map((e) => e.short_title).join(", ")}`}
                onClick={() => setSelected(selected === day ? null : day)}
                className={cn(
                  cls,
                  "justify-start hover:bg-slate-100",
                  selected === day ? "bg-slate-100 ring-2 ring-inset ring-teal-700" : "bg-white",
                )}
              >
                {body}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-xs text-slate-500 sm:px-5">
          {LEGEND.map(([color, label]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2 w-4 rounded-full", color)} aria-hidden />
              {label}
            </span>
          ))}
          <span>Bấm vào ngày có sự kiện để xem chi tiết và nguồn.</span>
        </div>
      </div>

      {selected && (
        <section aria-live="polite">
          <h2 className="mb-3 text-base text-slate-900">
            {weekday(selected)}, {formatDate(selected)}
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {eventsOn(events, selected).map((e) => (
              <HolidayItem key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
