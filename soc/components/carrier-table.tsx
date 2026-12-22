"use client";

// Bảng hãng vận chuyển × ngày. Màn nhỏ dùng ký hiệu ✕ △ ✓ để không phải kéo ngang.
import { useState } from "react";
import Link from "next/link";
import { CircleExclamationPoint, Printer } from "lucide-react";
import { weekday } from "@/lib/calendar";
import { formatDate } from "@/lib/format";
import { CARRIER_STATUS as STATUS } from "@/lib/labels";
import type { CarrierSchedule, PublishedPolicy } from "@/lib/types";
import { useToday, EffectBadge } from "./effect-badge";
import { Badge, Card, ChipGroup, PlatformBadge, SourceLink, cn } from "./ui";

const KIND_LABEL: Record<CarrierSchedule["kind"], string> = {
  pickup_delivery: "Lấy/giao/trả",
  post_office: "Bưu cục",
};

export interface CarrierGroup {
  policy: PublishedPolicy;
  schedules: CarrierSchedule[];
  reminders: string[];
}

export function CarrierTable({ schedule }: { schedule: CarrierSchedule }) {
  const today = useToday();
  const cellNotes = schedule.rows.flatMap((r) =>
    Object.entries(r.cell_notes ?? {}).map(([day, note]) => `${r.carrier} ngày ${formatDate(day).slice(0, 5)}: ${note}.`),
  );
  return (
    <div>
      <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
        <table className="w-full border-collapse text-sm sm:table-fixed">
          <caption className="sr-only">{schedule.title}</caption>
          <thead>
            <tr className="bg-teal-50 text-xs text-teal-700">
              <th scope="col" className="px-3 py-2.5 text-left font-extrabold">
                <span className="sm:hidden">Hãng</span>
                <span className="max-sm:hidden">Đơn vị vận chuyển</span>
              </th>
              {schedule.dates.map((d) => (
                <th key={d} scope="col" className="px-1.5 py-2.5 text-center font-extrabold sm:px-3">
                  {weekday(d)} <span className="max-sm:block">{formatDate(d).slice(0, 5)}</span>
                  {d === today && <span className="ml-1 rounded-full bg-teal-700 px-1.5 text-white">Hôm nay</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {schedule.rows.map((r) => (
              <tr key={r.carrier} className="border-t border-slate-200">
                <th scope="row" className="px-3 py-2 text-left font-bold text-slate-900">
                  {r.carrier}
                </th>
                {r.cells.map((c, i) => {
                  const day = schedule.dates[i];
                  const note = r.cell_notes?.[day];
                  return (
                    <td key={day} className={cn("px-1.5 py-2 text-center sm:px-3", STATUS[c].className)}>
                      <span className="sm:hidden" aria-hidden>
                        {STATUS[c].symbol}
                        {note && "*"}
                      </span>
                      <span className="max-sm:sr-only">
                        {STATUS[c].label}
                        {note && ` · ${note}`}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500 sm:hidden">✕ nghỉ · △ hạn chế nhân sự · ✓ bình thường</p>
      {cellNotes.map((n) => (
        <p key={n} className="mt-1 text-xs text-slate-500 sm:hidden">
          * {n}
        </p>
      ))}
      <ul className="mt-3 space-y-1 text-xs leading-relaxed text-slate-500">
        {schedule.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
        <li>
          Bảng chỉ có những ngày bản tin nêu ({schedule.dates.map((d) => formatDate(d).slice(0, 5)).join(", ")}). Ngày khác
          bản tin không nhắc tới.
        </li>
      </ul>
    </div>
  );
}

export function CarrierSection({ group }: { group: CarrierGroup }) {
  const { policy, schedules, reminders } = group;
  const [id, setId] = useState(schedules[0].id);
  const schedule = schedules.find((s) => s.id === id) ?? schedules[0];
  return (
    <section className="space-y-4" aria-label={policy.title}>
      <Card className="space-y-1.5 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <h2 className="mr-1 text-lg text-slate-900">
            <Link href={`/thong-bao/${policy.id}`} className="hover:text-teal-700 hover:underline">
              {policy.title}
            </Link>
          </h2>
          <PlatformBadge platform={policy.platform} />
          <EffectBadge policy={policy} />
          <Link
            href={`/lich-van-hanh/in/${policy.id}`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1.5 text-sm font-bold text-teal-700 hover:brightness-95"
          >
            <Printer className="h-4 w-4" aria-hidden />
            Bản in A4
          </Link>
        </div>
        <p className="text-xs text-slate-500">
          Bài đăng {formatDate(policy.published_at)} · đọc nguồn {formatDate(policy.fetched_at)} · duyệt{" "}
          {formatDate(policy.approved_at)}
        </p>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Card className="min-w-0 space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base text-slate-900">{schedule.title}</h3>
            {schedules.length > 1 && (
              <ChipGroup
                label="Loại lịch"
                value={schedule.id}
                onChange={setId}
                options={schedules.map((s) => ({ value: s.id, label: KIND_LABEL[s.kind] }))}
              />
            )}
          </div>
          <CarrierTable schedule={schedule} />
        </Card>

        <div className="space-y-4">
          {reminders.length > 0 && (
            <section className="rounded-xl bg-orange-50 p-4 text-sm text-orange-700 shadow-sm sm:p-5">
              <h3 className="text-base">Cần nhớ cho kho</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 font-semibold">
                {reminders.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          )}
          <Card className="space-y-2.5 p-4 text-sm sm:p-5">
            <h3 className="text-base text-slate-900">Áp dụng cho</h3>
            <p className="text-slate-600">Nhà bán, theo từng hãng trong bảng. Không suy ra rằng tất cả cùng nghỉ.</p>
            <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">Đã kiểm tra nguồn</Badge>
            {policy.uncertainty_notes.length > 0 && (
              <Link
                href={`/thong-bao/${policy.id}`}
                className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
              >
                <CircleExclamationPoint className="h-3.5 w-3.5" aria-hidden />
                {policy.uncertainty_notes.length} điểm chưa xác minh
              </Link>
            )}
            <SourceLink url={policy.source_url} label="Mở bài gốc" />
          </Card>
        </div>
      </div>
    </section>
  );
}
