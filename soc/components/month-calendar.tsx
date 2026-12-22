"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { eventsOn, monthCells, shiftMonth } from "@/lib/calendar";
import type { HolidayEvent } from "@/lib/types";
import { useToday } from "./effect-badge";
import { PaperCalendar } from "./paper-calendar";

const navButton =
  "flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700 transition hover:brightness-95";

export function MonthCalendar({ events }: { events: HolidayEvent[] }) {
  const today = useToday() ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? today.slice(0, 7);
  if (!month) return null;

  const [y, m] = month.split("-");
  const cells = monthCells(month);
  const inMonth = events.filter((e) => cells.some((d) => d && eventsOn([e], d).length > 0));
  return (
    <PaperCalendar
      title={
        <>
          Tháng {Number(m)} <span className="text-lg text-slate-500 sm:text-2xl">{y}</span>
        </>
      }
      aside={
        <div className="flex items-center gap-2">
          <span className="mr-1 text-sm text-slate-500">{inMonth.length} sự kiện</span>
          <button type="button" className={navButton} onClick={() => setPicked(shiftMonth(month, -1))} aria-label="Tháng trước">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" className={navButton} onClick={() => setPicked(shiftMonth(month, 1))} aria-label="Tháng sau">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      }
      cells={cells}
      events={events}
      today={today}
    />
  );
}
