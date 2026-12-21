import Link from "next/link";
import type { ReactNode } from "react";
import {
  CalendarClock,
  ClipboardCheck,
  Database,
  Inbox,
  LayoutDashboard,
  TriangleExclamationPoint,
} from "lucide-react";
import { HolidayItem } from "@/components/holiday-item";
import { PolicyCard } from "@/components/policy-card";
import { SourceStatus } from "@/components/source-status";
import { Card, PageHeader, SectionTitle, cn } from "@/components/ui";
import { getDashboardStats, getPolicies, getSources, getUpcomingHolidays } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { PLATFORM_LABEL } from "@/lib/labels";
import type { Platform } from "@/lib/types";

function StatCard({
  label,
  value,
  hint,
  icon,
  href,
  tone = "default",
}: {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  href: string;
  tone?: "default" | "warning" | "danger";
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:ring-teal-300"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg",
            tone === "danger" && "bg-red-50 text-red-600",
            tone === "warning" && "bg-amber-50 text-amber-700",
            tone === "default" && "bg-teal-50 text-teal-700",
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Link>
  );
}

function LatestColumn({ platform }: { platform: Platform }) {
  const items = getPolicies({ platform }).slice(0, 3);
  const href = platform === "shopee" ? "/shopee" : "/tiktok-shop";
  return (
    <section>
      <SectionTitle
        action={
          <Link href={href} className="text-sm font-medium text-teal-700 hover:underline">
            Xem tất cả
          </Link>
        }
      >
        Mới nhất: {PLATFORM_LABEL[platform]}
      </SectionTitle>
      <div className="space-y-3">
        {items.map((p) => (
          <PolicyCard key={p.id} policy={p} showPlatform={false} />
        ))}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const stats = getDashboardStats();
  const urgent = getPolicies().filter((p) => p.impact_level === "urgent");
  const holidays = getUpcomingHolidays(4);

  return (
    <>
      <PageHeader
        title="Tổng quan"
        description="Tóm tắt thông báo mới, phiếu chờ duyệt, lịch nghỉ sắp tới và tình trạng các nguồn dữ liệu."
        icon={<LayoutDashboard className="h-5 w-5" />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Mới phát hiện"
          value={stats.newThisWeek}
          hint="Trong 7 ngày qua"
          icon={<Inbox className="h-4 w-4" />}
          href="/tra-cuu"
        />
        <StatCard
          label="Chờ duyệt"
          value={stats.pendingReview}
          hint="Gồm cả phiếu cần kiểm tra lại"
          icon={<ClipboardCheck className="h-4 w-4" />}
          href="/phe-duyet"
          tone={stats.pendingReview > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Thay đổi quan trọng"
          value={stats.importantChanges}
          hint="Khẩn cấp + Quan trọng, 30 ngày qua"
          icon={<TriangleExclamationPoint className="h-4 w-4" />}
          href="/tra-cuu"
          tone="danger"
        />
        <StatCard
          label="Lịch nghỉ sắp tới"
          value={stats.upcomingHolidays}
          hint="Sự kiện trong lịch vận hành"
          icon={<CalendarClock className="h-4 w-4" />}
          href="/lich-van-hanh"
        />
      </div>

      {urgent.length > 0 && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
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

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <LatestColumn platform="shopee" />
        <LatestColumn platform="tiktok" />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <SectionTitle
            action={
              <Link href="/lich-van-hanh" className="text-sm font-medium text-teal-700 hover:underline">
                Xem lịch
              </Link>
            }
          >
            Lịch nghỉ và vận hành sắp tới
          </SectionTitle>
          <div className="space-y-3">
            {holidays.length === 0 ? (
              <Card className="p-4 text-sm text-slate-500">Không có sự kiện sắp tới.</Card>
            ) : (
              holidays.map((h) => <HolidayItem key={h.id} event={h} compact />)
            )}
          </div>
        </section>
        <section>
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <Database className="h-4 w-4 text-slate-500" aria-hidden />
              Tình trạng nguồn dữ liệu
              {stats.sourceErrors > 0 && (
                <span className="rounded-full bg-red-100 px-2 text-xs font-semibold text-red-700">
                  {stats.sourceErrors} lỗi
                </span>
              )}
            </span>
          </SectionTitle>
          <SourceStatus sources={getSources()} />
        </section>
      </div>
    </>
  );
}
