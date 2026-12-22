import type { Metadata } from "next";
import { Info } from "lucide-react";
import { OperationsView } from "@/components/operations-view";
import { getCarrierSchedules, getHolidays, getPolicies, getReminders } from "@/lib/data";

export const metadata: Metadata = { title: "Lịch vận hành" };

export default function OperationsCalendarPage() {
  const groups = getPolicies()
    .map((policy) => ({
      policy,
      schedules: getCarrierSchedules(policy.id),
      reminders: getReminders(policy.id),
    }))
    .filter((g) => g.schedules.length > 0);

  return (
    <>
      <OperationsView groups={groups} events={getHolidays()} />
      <div className="mt-6 flex gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden />
        <p>
          <strong>Nguyên tắc:</strong> lịch của sàn, của nhà bán và của từng đơn vị vận chuyển có thể khác nhau.
          Website chỉ ghi những gì thông báo nêu rõ. Mục <strong>&quot;Áp dụng cho&quot;</strong> và{" "}
          <strong>&quot;Điểm chưa xác minh&quot;</strong> cho biết phạm vi thực tế, không suy diễn rằng tất cả cùng
          nghỉ.
        </p>
      </div>
    </>
  );
}
