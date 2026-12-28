import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileClock, Warehouse } from "lucide-react";
import { CarrierTable } from "@/components/carrier-table";
import { DateFields } from "@/components/date-fields";
import { DeadlineTable } from "@/components/deadline-table";
import { EffectBadge } from "@/components/effect-badge";
import { PolicySections, UNCERTAINTY_ID, type SectionItem } from "@/components/policy-sections";
import {
  Card,
  CategoryBadge,
  ImpactBadge,
  PlatformBadge,
  SourceLink,
  UncertaintyBox,
} from "@/components/ui";
import { getAllPolicyIds, getCarrierSchedules, getChangesForPolicy, getDeadlineTables, getPolicy } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { IMPACT_DESCRIPTION, PLATFORM_LABEL } from "@/lib/labels";
import { sentences, splitSections } from "@/lib/sections";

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

/** Dòng "- …" thành gạch đầu dòng, dòng khác giữ nguyên. */
function TextBody({ text }: { text: string }) {
  const lines = text.split("\n").filter(Boolean);
  return (
    <ul className="space-y-1.5 text-sm leading-relaxed text-slate-800">
      {lines.map((l) => (
        <li key={l} className={l.startsWith("- ") ? "ml-5 list-disc" : undefined}>
          {l.replace(/^- /, "")}
        </li>
      ))}
    </ul>
  );
}

export default async function PolicyDetailPage({ params }: PageProps<"/thong-bao/[id]">) {
  const { id } = await params;
  const policy = getPolicy(id);
  if (!policy) notFound();
  const changes = getChangesForPolicy(policy.id);
  const backHref = policy.platform === "shopee" ? "/shopee" : "/tiktok-shop";

  const { intro, sections } = splitSections(policy.content);
  const schedules = getCarrierSchedules(policy.id);
  const deadlines = getDeadlineTables(policy.id);
  // Mục có bảng thì hiện bảng thay cho phần chữ; kiểm thử đảm bảo bảng khớp phần chữ.
  const items: SectionItem[] = sections.map((sec, i) => {
    const schedule = schedules.find((x) => x.section === sec.number);
    const table = deadlines.find((x) => x.section === sec.number);
    return {
      id: `muc-${sec.number}`,
      title: `${sec.number}. ${sec.title}`,
      short: `${sec.number}. ${policy.toc?.[i] ?? sec.title}`,
      body: schedule ? (
        <CarrierTable schedule={schedule} />
      ) : table ? (
        <DeadlineTable table={table} />
      ) : (
        <TextBody text={sec.body} />
      ),
    };
  });

  const top = (
    <>
      <header className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="calendar-binding" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="space-y-3 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <PlatformBadge platform={policy.platform} />
            <ImpactBadge level={policy.impact_level} />
            <CategoryBadge category={policy.category} />
            <EffectBadge policy={policy} />
          </div>
          <h1 className="text-2xl leading-tight text-slate-900 sm:text-3xl">{policy.title}</h1>
          <DateFields
            dates={policy}
            fetchedAt={policy.fetched_at}
            layout="large"
            derived={policy.effective_is_derived}
          />
          {policy.effective_is_derived && (
            <p className="text-xs text-slate-500">
              * Thông báo không ghi khoảng hiệu lực chung, khoảng này được tổng hợp từ các bảng. Xem{" "}
              <a href={`#${UNCERTAINTY_ID}`} className="font-semibold text-amber-700 hover:underline">
                điểm chưa xác minh
              </a>
              .
            </p>
          )}
          <p className="leading-relaxed text-slate-800">{policy.summary}</p>
          <p className="text-xs text-slate-500">
            Mức độ &quot;{IMPACT_DESCRIPTION[policy.impact_level]}&quot;
          </p>
        </div>
      </header>

      <section className="rounded-xl bg-emerald-50 p-4 text-emerald-700 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-lg">
          <Warehouse className="h-5 w-5 shrink-0" aria-hidden />
          Ảnh hưởng đến kho
        </h2>
        <ul className="mt-2 grid list-disc gap-x-8 gap-y-1.5 pl-5 text-sm font-semibold leading-relaxed sm:grid-cols-2">
          {sentences(policy.operational_impact).map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>

      {(intro || items.length === 0) && (
        <Card className="p-4 sm:p-5">
          <TextBody text={intro} />
        </Card>
      )}
    </>
  );

  const bottom = (
    <>
      <div id={UNCERTAINTY_ID} className="scroll-mt-4">
        <UncertaintyBox notes={policy.uncertainty_notes} />
      </div>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="text-sm text-slate-600">
          <p>
            Duyệt bởi <strong className="text-slate-800">{policy.approved_by}</strong> lúc{" "}
            {formatDateTime(policy.approved_at)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Phát hiện: {formatDateTime(policy.discovered_at)} · Thu thập: {formatDateTime(policy.fetched_at)}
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
    </>
  );

  return (
    <article className="space-y-4">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Quay lại {PLATFORM_LABEL[policy.platform]}
      </Link>
      {items.length > 0 ? (
        <PolicySections
          items={items}
          uncertaintyCount={policy.uncertainty_notes.length}
          sourceUrl={policy.source_url}
          top={top}
          bottom={bottom}
        />
      ) : (
        <div className="space-y-4">
          {top}
          {bottom}
        </div>
      )}
    </article>
  );
}
