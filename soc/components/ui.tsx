// Các khối giao diện nhỏ dùng chung (nhãn, thẻ, tiêu đề trang, hộp cảnh báo).
import type { ReactNode } from "react";
import { CircleExclamationPoint, ExternalLink, Info } from "lucide-react";
import {
  CATEGORY_LABEL,
  IMPACT_DESCRIPTION,
  IMPACT_LABEL,
  IMPACT_STYLE,
  PLATFORM_LABEL,
  PLATFORM_STYLE,
  POLICY_STATUS_LABEL,
  POLICY_STATUS_STYLE,
  REVIEW_STATUS_LABEL,
  REVIEW_STATUS_STYLE,
} from "@/lib/labels";
import type { Category, ImpactLevel, Platform, PolicyStatus, ReviewStatus } from "@/lib/types";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Badge({ className, children, title }: { className?: string; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        className ?? "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {children}
    </span>
  );
}

export function PlatformBadge({ platform }: { platform: Platform }) {
  return <Badge className={PLATFORM_STYLE[platform]}>{PLATFORM_LABEL[platform]}</Badge>;
}

export function ImpactBadge({ level }: { level: ImpactLevel }) {
  return (
    <Badge className={IMPACT_STYLE[level]} title={IMPACT_DESCRIPTION[level]}>
      {level === "urgent" && <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />}
      {IMPACT_LABEL[level]}
    </Badge>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return <Badge className="bg-white text-slate-600 ring-slate-200">{CATEGORY_LABEL[category]}</Badge>;
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return <Badge className={REVIEW_STATUS_STYLE[status]}>{REVIEW_STATUS_LABEL[status]}</Badge>;
}

export function PolicyStatusBadge({ status }: { status: PolicyStatus }) {
  return <Badge className={POLICY_STATUS_STYLE[status]}>{POLICY_STATUS_LABEL[status]}</Badge>;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-xl bg-white shadow-sm ring-1 ring-slate-200", className)}>{children}</div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-slate-900">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  icon,
  actions,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

/** Hộp "Điểm chưa xác minh". Luôn hiển thị nổi bật để người đọc không bỏ sót. */
export function UncertaintyBox({ notes, compact }: { notes: string[]; compact?: boolean }) {
  if (notes.length === 0) return null;
  return (
    <div
      className={cn(
        "rounded-lg border border-amber-200 bg-amber-50 text-amber-900",
        compact ? "px-3 py-2 text-xs" : "p-4 text-sm",
      )}
    >
      <div className="flex items-center gap-1.5 font-semibold">
        <CircleExclamationPoint className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />
        Điểm chưa xác minh ({notes.length})
      </div>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

export function SourceLink({ url, label = "Mở nguồn gốc" }: { url: string; label?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline"
    >
      {label}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
      <Info className="h-5 w-5 text-slate-400" aria-hidden />
      {children}
    </div>
  );
}

/** Nhóm nút chọn (dạng chip) dùng cho bộ lọc. */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors",
              active
                ? "bg-teal-700 text-white ring-teal-700"
                : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs",
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}
