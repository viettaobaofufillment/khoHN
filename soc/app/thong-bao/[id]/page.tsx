import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileClock, Warehouse } from "lucide-react";
import { DateFields } from "@/components/date-fields";
import { EffectBadge } from "@/components/effect-badge";
import {
  Card,
  CategoryBadge,
  ImpactBadge,
  PlatformBadge,
  SourceLink,
  UncertaintyBox,
} from "@/components/ui";
import { getAllPolicyIds, getChangesForPolicy, getPolicy } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { IMPACT_DESCRIPTION, PLATFORM_LABEL } from "@/lib/labels";

// Chỉ dựng các bài có sẵn; đường dẫn khác trả về trang 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPolicyIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/thong-bao/[id]">): Promise<Metadata> {
  const { id } = await params;
  const policy = getPolicy(id);
  return { title: policy?.title ?? "Không tìm thấy" };
}

export default async function PolicyDetailPage({ params }: PageProps<"/thong-bao/[id]">) {
  const { id } = await params;
  const policy = getPolicy(id);
  if (!policy) notFound();
  const changes = getChangesForPolicy(policy.id);
  const backHref = policy.platform === "shopee" ? "/shopee" : "/tiktok-shop";

  return (
    <article className="mx-auto max-w-4xl space-y-5">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Quay lại {PLATFORM_LABEL[policy.platform]}
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <PlatformBadge platform={policy.platform} />
          <ImpactBadge level={policy.impact_level} />
          <CategoryBadge category={policy.category} />
          <EffectBadge policy={policy} />
        </div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900">{policy.title}</h1>
        <p className="text-xs text-slate-500">
          Mức độ &quot;{IMPACT_DESCRIPTION[policy.impact_level]}&quot;
        </p>
      </header>

      <DateFields dates={policy} fetchedAt={policy.fetched_at} layout="grid" />

      <Card className="space-y-4 p-5">
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Tóm tắt</h2>
          <p className="mt-1.5 leading-relaxed text-slate-800">{policy.summary}</p>
        </section>
        <section className="flex gap-3 rounded-lg bg-teal-50/60 p-4 ring-1 ring-inset ring-teal-100">
          <Warehouse className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden />
          <div>
            <h2 className="font-semibold text-teal-950">Ảnh hưởng đến vận hành kho</h2>
            <p className="mt-1 text-sm leading-relaxed text-teal-950">{policy.operational_impact}</p>
          </div>
        </section>
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Nội dung chi tiết</h2>
          <div className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-800">{policy.content}</div>
        </section>
      </Card>

      <UncertaintyBox notes={policy.uncertainty_notes} />

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-slate-600">
          <p>
            Duyệt bởi <strong className="text-slate-800">{policy.approved_by}</strong> lúc{" "}
            {formatDateTime(policy.approved_at)}
          </p>
          <p className="mt-0.5 break-all text-xs text-slate-500">Nguồn: {policy.source_url}</p>
        </div>
        <SourceLink url={policy.source_url} />
      </Card>

      {changes.length > 0 && (
        <Link
          href="/lich-su"
          className="flex items-center gap-2 rounded-xl bg-white p-4 text-sm font-medium text-teal-700 shadow-sm ring-1 ring-slate-200 hover:ring-teal-300"
        >
          <FileClock className="h-4 w-4" aria-hidden />
          Thông báo này có {changes.length} lần thay đổi. Xem lịch sử thay đổi
        </Link>
      )}
    </article>
  );
}
