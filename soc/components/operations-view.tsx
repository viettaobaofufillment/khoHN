"use client";

// Trang Lịch vận hành: chọn 1 trong 3 cách xem.
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import type { HolidayEvent } from "@/lib/types";
import { CarrierSection, type CarrierGroup } from "./carrier-table";
import { HolidayBoard } from "./holiday-board";
import { ChipGroup, PageHeader } from "./ui";

type View = "carrier" | "list" | "month";

export function OperationsView({ groups, events }: { groups: CarrierGroup[]; events: HolidayEvent[] }) {
  const [view, setView] = useState<View>(groups.length > 0 ? "carrier" : "list");
  const options: { value: View; label: string }[] = [
    { value: "list", label: "Danh sách" },
    { value: "month", label: "Tháng" },
  ];
  if (groups.length > 0) options.unshift({ value: "carrier", label: "Bảng hãng vận chuyển" });

  return (
    <>
      <PageHeader
        title="Lịch vận hành và nghỉ lễ"
        description="Hãng nào nghỉ ngày nào, hạn xử lý đơn và ngày hoạt động trở lại, kèm nguồn thông báo."
        icon={<CalendarDays className="h-5 w-5" />}
      />
      <div className="mb-5">
        <ChipGroup label="Cách xem" value={view} onChange={setView} options={options} />
      </div>
      {view === "carrier" ? (
        <div className="space-y-8">
          {groups.map((g) => (
            <CarrierSection key={g.policy.id} group={g} />
          ))}
        </div>
      ) : (
        <HolidayBoard events={events} mode={view} />
      )}
    </>
  );
}
