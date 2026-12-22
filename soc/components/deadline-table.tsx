// Bảng hạn bàn giao theo ngày phát sinh đơn. Màn nhỏ gộp giờ tạo đơn vào cột đầu và dùng tên cột gọn.
import { formatDate } from "@/lib/format";
import type { DeadlineTable as DeadlineTableType } from "@/lib/types";
import { cn } from "./ui";

/** "02/01" hoặc "11h59 ngày 02/01" */
export function deadlineText(value: string): string {
  const day = formatDate(value.slice(0, 10)).slice(0, 5);
  return value.length > 10 ? `${value.slice(11).replace(":", "h")} ngày ${day}` : day;
}

export function DeadlineTable({ table }: { table: DeadlineTableType }) {
  const hasTime = table.rows.some((r) => r.order_time);
  const moved = (value: string, col: number) => col === 0 && value.slice(0, 10) > table.holiday;
  return (
    <div>
      <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{table.title}</caption>
          <thead>
            <tr className="bg-teal-50 text-left text-xs text-teal-700">
              <th scope="col" className="px-2.5 py-2.5 font-extrabold sm:px-3">
                Đơn phát sinh
              </th>
              {hasTime && (
                <th scope="col" className="px-3 py-2.5 font-extrabold max-sm:hidden">
                  Giờ tạo đơn
                </th>
              )}
              {table.columns.map((c, i) => (
                <th key={c} scope="col" className="px-2.5 py-2.5 font-extrabold sm:px-3">
                  <span className="sm:hidden">{table.short_columns[i]}</span>
                  <span className="max-sm:hidden">{c}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={`${r.order_date} ${r.order_time}`} className="border-t border-slate-200">
                <th scope="row" className="px-2.5 py-2 text-left font-bold text-slate-900 sm:px-3">
                  {formatDate(r.order_date).slice(0, 5)}
                  {r.order_time && <span className="block text-xs font-normal text-slate-600 sm:hidden">{r.order_time}</span>}
                </th>
                {hasTime && <td className="px-3 py-2 text-slate-700 max-sm:hidden">{r.order_time}</td>}
                {r.deadlines.map((d, i) => (
                  <td
                    key={table.columns[i]}
                    className={cn(
                      "px-2.5 py-2 sm:px-3",
                      moved(d, i) ? "bg-orange-50 font-extrabold text-orange-700" : "text-slate-900",
                    )}
                  >
                    {deadlineText(d)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.rows.some((r) => moved(r.deadlines[0], 0)) && (
        <p className="mt-2 text-xs text-slate-500">
          Ô hồng: hạn bàn giao rơi vào sau ngày lễ {formatDate(table.holiday).slice(0, 5)}.
        </p>
      )}
    </div>
  );
}
