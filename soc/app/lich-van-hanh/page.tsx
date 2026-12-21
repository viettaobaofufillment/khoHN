import type { Metadata } from "next";
import { CalendarDays, Info } from "lucide-react";
import { HolidayBoard } from "@/components/holiday-board";
import { PageHeader } from "@/components/ui";
import { getHolidays } from "@/lib/data";

export const metadata: Metadata = { title: "Lịch vận hành" };

export default function OperationsCalendarPage() {
  return (
    <>
      <PageHeader
        title="Lịch vận hành và nghỉ lễ"
        description="Ngày nghỉ, lịch lấy hàng, lịch giao hàng, hạn xử lý đơn và ngày hoạt động trở lại, kèm phạm vi áp dụng và nguồn thông báo."
        icon={<CalendarDays className="h-5 w-5" />}
      />
      <div className="mb-5 flex gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden />
        <p>
          <strong>Nguyên tắc:</strong> lịch của sàn, của nhà bán và của từng đơn vị vận chuyển có thể khác nhau.
          Website chỉ ghi những gì thông báo nêu rõ. Mục <strong>&quot;Áp dụng cho&quot;</strong> và{" "}
          <strong>&quot;Điểm chưa xác minh&quot;</strong> cho biết phạm vi thực tế, không suy diễn rằng tất cả cùng
          nghỉ.
        </p>
      </div>
      <HolidayBoard events={getHolidays()} />
    </>
  );
}
