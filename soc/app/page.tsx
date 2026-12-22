import Link from "next/link";
import { TriangleExclamationPoint } from "lucide-react";
import { EffectBadge } from "@/components/effect-badge";
import { Overview } from "@/components/overview";
import { SourceStatus } from "@/components/source-status";
import { Card, ImpactBadge, PlatformBadge } from "@/components/ui";
import { getHolidays, getPolicies, getSources } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { PLATFORM_LABEL } from "@/lib/labels";
import type { Platform } from "@/lib/types";

const PLATFORMS: Platform[] = ["shopee", "tiktok"];

export default function DashboardPage() {
  const policies = getPolicies();
  const urgent = policies.filter((p) => p.impact_level === "urgent");
  const empty = PLATFORMS.filter((x) => !policies.some((p) => p.platform === x));

  return (
    <>
      <h1 className="sr-only">Tổng quan</h1>

      {urgent.length > 0 && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <div className="flex items-center gap-2 font-semibold text-red-800">
            <TriangleExclamationPoint className="h-4 w-4" aria-hidden />
            Cảnh báo khẩn cấp ({urgent.length})
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {urgent.map((p) => (
              <li key={p.id} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                <span className="font-medium text-red-700">{PLATFORM_LABEL[p.platform]}:</span>
                <Link href={`/thong-bao/${p.id}`} className="text-red-900 underline-offset-2 hover:underline">
                  {p.title}
                </Link>
                <span className="text-red-700/80">
                  (hiệu lực {p.effective_from ? `từ ${formatDate(p.effective_from)}` : "chưa xác minh"})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Overview events={getHolidays()} policies={policies.map(({ discovered_at }) => ({ discovered_at }))} />

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="p-4 sm:p-5">
          <h2 className="mb-3 text-lg text-slate-900">Thông báo mới</h2>
          <ul className="space-y-3">
            {policies.slice(0, 4).map((p) => (
              <li
                key={p.id}
                className="group relative rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200 transition hover:ring-teal-300"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <PlatformBadge platform={p.platform} />
                  <ImpactBadge level={p.impact_level} />
                  <EffectBadge policy={p} />
                </div>
                <h3 className="mt-2 text-base text-slate-900">
                  <Link href={`/thong-bao/${p.id}`} className="after:absolute after:inset-0 group-hover:text-teal-800">
                    {p.title}
                  </Link>
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">{p.summary}</p>
              </li>
            ))}
          </ul>
          {empty.map((x) => (
            <p key={x} className="mt-3 text-sm text-slate-500">
              {PLATFORM_LABEL[x]}: chưa có thông báo nào được duyệt.
            </p>
          ))}
        </Card>
        <Card className="p-4 sm:p-5">
          <h2 className="mb-1 text-lg text-slate-900">Nguồn dữ liệu</h2>
          <SourceStatus sources={getSources()} />
        </Card>
      </div>
    </>
  );
}
