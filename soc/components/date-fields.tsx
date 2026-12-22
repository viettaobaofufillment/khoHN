// Hiển thị ba mốc ngày TÁCH BIỆT: ngày đăng, ngày phát hiện, ngày hiệu lực.
// Ngày trống luôn hiện "Chưa xác minh", không bao giờ tự suy đoán.
import { formatDate, formatDateTime, UNVERIFIED } from "@/lib/format";
import type { DateFields as DateFieldsType } from "@/lib/types";
import { cn } from "./ui";

function Value({ text }: { text: string }) {
  const missing = text === UNVERIFIED;
  return (
    <span className={cn("font-medium", missing ? "italic text-amber-700" : "text-slate-900")}>{text}</span>
  );
}

export function effectiveText(from: string | null, until: string | null) {
  if (!from) return UNVERIFIED;
  return until ? `${formatDate(from)} → ${formatDate(until)}` : `Từ ${formatDate(from)}`;
}

export function DateFields({
  dates,
  fetchedAt,
  layout = "inline",
}: {
  dates: DateFieldsType;
  fetchedAt?: string;
  layout?: "inline" | "grid";
}) {
  const discovered = formatDateTime(dates.discovered_at);
  const fetched = fetchedAt ? formatDateTime(fetchedAt) : null;
  // Phát hiện và thu thập cùng lúc thì gộp một ô cho khỏi trùng; dữ liệu gốc vẫn giữ hai mốc riêng.
  const same = fetched !== null && fetched === discovered && fetched !== UNVERIFIED;
  const items: { label: string; value: string }[] = [
    { label: "Ngày đăng", value: formatDate(dates.published_at) },
    { label: same ? "Phát hiện và thu thập" : "Phát hiện", value: discovered },
    { label: "Hiệu lực", value: effectiveText(dates.effective_from, dates.effective_until) },
  ];
  if (fetched && !same) items.push({ label: "Thu thập", value: fetched });

  if (layout === "grid") {
    return (
      <dl className={cn("grid grid-cols-2 gap-3 text-sm", items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
        {items.map((i) => (
          <div
            key={i.label}
            className={cn(
              "rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200",
              items.length === 3 && "max-sm:last:col-span-2",
            )}
          >
            <dt className="text-xs text-slate-500">{i.label}</dt>
            <dd className="mt-0.5">
              <Value text={i.value} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {items.map((i) => (
        <div key={i.label} className="flex gap-1">
          <dt>{i.label}:</dt>
          <dd>
            <Value text={i.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
