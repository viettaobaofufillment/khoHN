import Link from "next/link";
import { ChevronRight, CircleExclamationPoint, Warehouse } from "lucide-react";
import type { PublishedPolicy } from "@/lib/types";
import { DateFields } from "./date-fields";
import { EffectBadge } from "./effect-badge";
import { CategoryBadge, ImpactBadge, PlatformBadge, cn } from "./ui";

export function PolicyCard({ policy, showPlatform = true }: { policy: PublishedPolicy; showPlatform?: boolean }) {
  const inactive = policy.status !== "published";
  return (
    <article
      className={cn(
        "group relative rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-teal-300 sm:p-5",
        policy.impact_level === "urgent" && !inactive && "border-l-4 border-l-red-500",
        inactive && "opacity-75",
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {showPlatform && <PlatformBadge platform={policy.platform} />}
        <ImpactBadge level={policy.impact_level} />
        <CategoryBadge category={policy.category} />
        <EffectBadge policy={policy} />
        {policy.uncertainty_notes.length > 0 && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
            <CircleExclamationPoint className="h-3.5 w-3.5" aria-hidden />
            {policy.uncertainty_notes.length} điểm chưa xác minh
          </span>
        )}
      </div>
      <h3 className="mt-2 text-base font-semibold leading-snug text-slate-900">
        <Link href={`/thong-bao/${policy.id}`} className="after:absolute after:inset-0 group-hover:text-teal-800">
          {policy.title}
        </Link>
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{policy.summary}</p>
      <div className="mt-3 flex gap-2 rounded-lg bg-teal-50/60 px-3 py-2 text-sm text-teal-950 ring-1 ring-inset ring-teal-100">
        <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden />
        <p>
          <span className="font-medium">Ảnh hưởng vận hành: </span>
          {policy.operational_impact}
        </p>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <DateFields dates={policy} />
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-teal-700" aria-hidden />
      </div>
    </article>
  );
}
