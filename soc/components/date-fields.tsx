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
  derived = false,
}: {
  dates: DateFieldsType;
  fetchedAt?: string;
  layout?: "inline" | "large";
  /** Khoảng hiệu lực do tổng hợp, thêm dấu *. */
  derived?: boolean;
}) {
  // Trang chi tiết ghi ngày; giờ chính xác nằm ở khung nguồn cuối bài.
  const format = layout === "large" ? formatDate : formatDateTime;
  const discovered = format(dates.discovered_at);
  const fetched = fetchedAt ? format(fetchedAt) : null;
  // Phát hiện và thu thập cùng lúc thì gộp một ô cho khỏi trùng; dữ liệu gốc vẫn giữ hai mốc riêng.
  const same = fetched !== null && fetched === discovered && fetched !== UNVERIFIED;
  const items: { label: string; value: string }[] = [
    { label: "Ngày đăng", value: formatDate(dates.published_at) },
    { label: same ? "Phát hiện và thu thập" : "Phát hiện", value: discovered },
    { label: "Hiệu lực", value: effectiveText(dates.effective_from, dates.effective_until) + (derived ? "*" : "") },
  ];
  if (fetched && !same) items.push({ label: "Thu thập", value: fetched });

  if (layout === "large") {
    return (
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {items.map((i) => (
          <div key={i.label} className="flex flex-col-reverse">
            <dt className="text-xs uppercase tracking-wide text-slate-500">{i.label}</dt>
            <dd
              className={cn(
                "text-lg font-extrabold leading-tight sm:text-xl",
                i.value === UNVERIFIED ? "text-amber-700" : "text-slate-900",
              )}
            >
              {i.value}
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
