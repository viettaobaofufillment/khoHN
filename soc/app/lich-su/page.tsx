import type { Metadata } from "next";
import Link from "next/link";
import { FileClock } from "lucide-react";
import { DiffView } from "@/components/diff-view";
import { Badge, EmptyState, PageHeader, PlatformBadge, PolicyStatusBadge, SourceLink } from "@/components/ui";
import { getChanges } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Lịch sử thay đổi" };

export default function ChangeHistoryPage() {
  const changes = getChanges();
  return (
    <>
      <PageHeader
        title="Lịch sử thay đổi"
        description="Phiên bản cũ và mới của từng thông báo, thời điểm phát hiện, thời điểm nguồn cập nhật, người phê duyệt, nội dung đã chỉnh sửa và trạng thái hiệu lực."
        icon={<FileClock className="h-5 w-5" />}
      />
      {changes.length === 0 && <EmptyState>Chưa có thay đổi nào. Khi sàn sửa một thông báo đã đăng, bản cũ và bản mới sẽ hiện ở đây.</EmptyState>}
      <ol className="relative space-y-6 border-l-2 border-slate-200 pl-5 sm:pl-7">
        {changes.map((c) => (
          <li key={c.id} className="relative">
            <span className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-white bg-teal-600 ring-2 ring-teal-200 sm:-left-[35px]" aria-hidden />
            <article className="space-y-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
              <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <PlatformBadge platform={c.platform} />
                  <Badge>
                    {c.version_from === c.version_to
                      ? `Phiên bản ${c.version_to}: đổi trạng thái`
                      : `Phiên bản ${c.version_from} → ${c.version_to}`}
                  </Badge>
                  <PolicyStatusBadge status={c.status_after} />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  <Link href={`/thong-bao/${c.policy_id}`} className="hover:text-teal-800 hover:underline">
                    {c.title}
                  </Link>
                </h2>
              </header>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Hệ thống phát hiện thay đổi</dt>
                  <dd className="font-medium text-slate-900">{formatDateTime(c.detected_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Nguồn cập nhật</dt>
                  <dd className={c.source_updated_at ? "font-medium text-slate-900" : "font-medium italic text-amber-700"}>
                    {formatDate(c.source_updated_at, "Nguồn không ghi ngày cập nhật")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Người phê duyệt</dt>
                  <dd className="font-medium text-slate-900">
                    {c.approved_by} · {formatDateTime(c.approved_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Nội dung quản trị viên đã chỉnh sửa</dt>
                  <dd className="font-medium text-slate-900">
                    {c.edited_fields.length > 0 ? c.edited_fields.join("; ") : "Không chỉnh sửa"}
                  </dd>
                </div>
              </dl>
              <DiffView oldText={c.old_content} newText={c.new_content} />
              <SourceLink url={c.source_url} />
            </article>
          </li>
        ))}
      </ol>
    </>
  );
}
