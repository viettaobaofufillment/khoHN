"use client";

import { useState } from "react";
import { formatMonth, monthKey } from "@/lib/format";
import { EVENT_TYPE_LABEL } from "@/lib/labels";
import type { HolidayEvent, HolidayEventType, Platform } from "@/lib/types";
import { HolidayItem } from "./holiday-item";
import { MonthCalendar } from "./month-calendar";
import { ChipGroup, EmptyState, inputClass } from "./ui";

export function HolidayBoard({ events, mode }: { events: HolidayEvent[]; mode: "list" | "month" }) {
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [type, setType] = useState<HolidayEventType | "all">("all");

  const filtered = events.filter(
    (e) => (platform === "all" || e.platform === platform) && (type === "all" || e.event_type === type),
  );

  const groups = new Map<string, HolidayEvent[]>();
  for (const e of filtered) {
    const key = monthKey(e.start_date);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:flex-row sm:items-center sm:justify-between">
        <ChipGroup
          label="Lọc theo nền tảng"
          value={platform}
          onChange={setPlatform}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "shopee", label: "Shopee" },
            { value: "tiktok", label: "TikTok Shop" },
          ]}
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as HolidayEventType | "all")}
          aria-label="Loại sự kiện"
          className={`${inputClass} sm:w-56`}
        >
          <option value="all">Mọi loại sự kiện</option>
          {(Object.keys(EVENT_TYPE_LABEL) as HolidayEventType[]).map((t) => (
            <option key={t} value={t}>
              {EVENT_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </div>

      {mode === "month" ? (
        <MonthCalendar events={filtered} />
      ) : filtered.length === 0 ? (
        <EmptyState>Không có sự kiện nào khớp bộ lọc.</EmptyState>
      ) : (
        [...groups.entries()].map(([key, items]) => (
          <section key={key}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {formatMonth(items[0].start_date)}
            </h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {items.map((e) => (
                <HolidayItem key={e.id} event={e} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
