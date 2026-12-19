"use client";

// Trung tâm phê duyệt (Giai đoạn 1: thao tác minh họa, chưa lưu vào cơ sở dữ liệu).
// Từ Giai đoạn 2/5: chỉ quản trị viên đã đăng nhập mới thao tác được, và việc chặn
// được thực hiện ở database (Row Level Security + hàm duyệt), không chỉ ẩn nút.

import { useMemo, useState } from "react";
import {
  Ban,
  Check,
  ChevronRight,
  Inbox,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Warehouse,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { CATEGORY_LABEL, IMPACT_LABEL, IMPACT_ORDER, PLATFORM_LABEL, REVIEW_STATUS_LABEL } from "@/lib/labels";
import type { Category, DiscoveredUpdate, ImpactLevel, ReviewStatus } from "@/lib/types";
import { DateFields } from "./date-fields";
import { DiffView } from "./diff-view";
import {
  CategoryBadge,
  ChipGroup,
  EmptyState,
  Field,
  ImpactBadge,
  PlatformBadge,
  ReviewStatusBadge,
  SourceLink,
  UncertaintyBox,
  cn,
  inputClass,
} from "./ui";

type QueueFilter = "open" | "pending_review" | "needs_verification" | "approved" | "rejected";
type Tab = "summary" | "translation" | "original" | "compare";
type Mode = "view" | "edit" | "reject" | "verify";

interface LogEntry {
  at: string;
  itemId: string;
  action: string;
  detail?: string;
}

const ACTOR = "Bạn (minh họa)";

function nowIso() {
  return new Date().toISOString();
}

export function ApprovalCenter({ initialItems }: { initialItems: DiscoveredUpdate[] }) {
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<QueueFilter>("open");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialItems.find((i) => i.review_status === "pending_review")?.id ?? null,
  );
  const [tab, setTab] = useState<Tab>("summary");
  const [mode, setMode] = useState<Mode>("view");
  const [reason, setReason] = useState("");
  const [draft, setDraft] = useState<Partial<DiscoveredUpdate>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = (s: ReviewStatus) => items.filter((i) => i.review_status === s).length;
    return {
      open: c("pending_review") + c("needs_verification"),
      pending_review: c("pending_review"),
      needs_verification: c("needs_verification"),
      approved: c("approved"),
      rejected: c("rejected"),
    };
  }, [items]);

  const visible = items.filter((i) =>
    filter === "open"
      ? i.review_status === "pending_review" || i.review_status === "needs_verification"
      : i.review_status === filter,
  );
  const selected = items.find((i) => i.id === selectedId) ?? null;

  function select(id: string) {
    setSelectedId(id);
    setTab("summary");
    setMode("view");
    setReason("");
    setDraft({});
    // Trên điện thoại, cuộn xuống phần chi tiết
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() =>
        document.getElementById("ticket-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  }

  function update(id: string, patch: Partial<DiscoveredUpdate>, action: string, detail?: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    setLog((prev) => [{ at: nowIso(), itemId: id, action, detail }, ...prev]);
    setMode("view");
    setReason("");
    setDraft({});
    setToast(`${action} (minh họa). Thao tác chưa được lưu vào cơ sở dữ liệu.`);
  }

  function approve(edited: boolean) {
    if (!selected) return;
    const changes = edited
      ? Object.keys(draft)
          .filter((k) => draft[k as keyof DiscoveredUpdate] !== selected[k as keyof DiscoveredUpdate])
          .join(", ")
      : "";
    update(
      selected.id,
      { ...(edited ? draft : {}), review_status: "approved", reviewed_by: ACTOR, reviewed_at: nowIso() },
      edited ? "Đã chỉnh sửa và duyệt" : "Đã duyệt và công bố",
      edited && changes ? `Trường đã sửa: ${changes}` : undefined,
    );
  }

  function reject() {
    if (!selected || !reason.trim()) return;
    update(
      selected.id,
      { review_status: "rejected", rejection_reason: reason.trim(), reviewed_by: ACTOR, reviewed_at: nowIso() },
      "Đã từ chối",
      `Lý do: ${reason.trim()}`,
    );
  }

  function requestVerification() {
    if (!selected || !reason.trim()) return;
    update(
      selected.id,
      {
        review_status: "needs_verification",
        uncertainty_notes: [...selected.uncertainty_notes, `Người duyệt yêu cầu kiểm tra: ${reason.trim()}`],
        reviewed_by: ACTOR,
        reviewed_at: nowIso(),
      },
      "Đã yêu cầu kiểm tra lại",
      `Nội dung cần kiểm tra: ${reason.trim()}`,
    );
  }

  const isOpen = selected && (selected.review_status === "pending_review" || selected.review_status === "needs_verification");
  const filterOptions: { value: QueueFilter; label: string; count: number }[] = [
    { value: "open", label: "Cần xử lý", count: counts.open },
    { value: "pending_review", label: REVIEW_STATUS_LABEL.pending_review, count: counts.pending_review },
    { value: "needs_verification", label: REVIEW_STATUS_LABEL.needs_verification, count: counts.needs_verification },
    { value: "approved", label: REVIEW_STATUS_LABEL.approved, count: counts.approved },
    { value: "rejected", label: REVIEW_STATUS_LABEL.rejected, count: counts.rejected },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
          <span>
            Từ Giai đoạn 2, trang này <strong>yêu cầu đăng nhập quản trị</strong>. Hiện tại mọi nút chỉ là
            minh họa, không lưu dữ liệu.
          </span>
        </p>
        <button
          type="button"
          disabled
          title="Sẽ có ở Giai đoạn 3"
          className="inline-flex shrink-0 cursor-not-allowed items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-400 ring-1 ring-slate-200"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Thêm URL thủ công (Giai đoạn 3)
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="font-medium text-emerald-700 hover:underline">
            Đóng
          </button>
        </div>
      )}

      <ChipGroup label="Lọc hàng chờ" options={filterOptions} value={filter} onChange={setFilter} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
        {/* Danh sách phiếu */}
        <div className="min-w-0 space-y-2" aria-label="Danh sách phiếu">
          {visible.length === 0 ? (
            <EmptyState>
              <Inbox className="h-5 w-5" aria-hidden />
              Không có phiếu nào trong mục này.
            </EmptyState>
          ) : (
            visible.map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => select(i.id)}
                aria-current={i.id === selectedId ? "true" : undefined}
                className={cn(
                  "w-full rounded-xl bg-white p-3 text-left shadow-sm ring-1 transition",
                  i.id === selectedId ? "ring-2 ring-teal-600" : "ring-slate-200 hover:ring-teal-300",
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <PlatformBadge platform={i.platform} />
                  <ImpactBadge level={i.impact_level} />
                  <ReviewStatusBadge status={i.review_status} />
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">{i.title_vi}</p>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>Phát hiện {formatDateTime(i.discovered_at)}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </div>
              </button>
            ))
          )}
        </div>

        {/* Chi tiết phiếu */}
        <div id="ticket-detail" className="min-w-0 scroll-mt-20">
          {!selected ? (
            <EmptyState>Chọn một phiếu ở danh sách để xem chi tiết.</EmptyState>
          ) : (
            <article className="space-y-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
              <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <PlatformBadge platform={selected.platform} />
                  <ImpactBadge level={selected.impact_level} />
                  <CategoryBadge category={selected.category} />
                  <ReviewStatusBadge status={selected.review_status} />
                </div>
                <h2 className="text-lg font-bold leading-snug text-slate-900">{selected.title_vi}</h2>
                <p className="text-sm text-slate-500">
                  <span className="font-medium text-slate-600">Tiêu đề gốc:</span> {selected.title_original}
                </p>
                <SourceLink url={selected.source_url} label="Mở nguồn gốc để kiểm tra" />
              </header>

              <DateFields dates={selected} fetchedAt={selected.fetched_at} layout="grid" />

              <UncertaintyBox notes={selected.uncertainty_notes} />

              {selected.review_status === "rejected" && selected.rejection_reason && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
                  <strong>Lý do từ chối:</strong> {selected.rejection_reason}
                </div>
              )}

              {/* Thẻ nội dung */}
              <div>
                <div role="tablist" aria-label="Nội dung phiếu" className="flex gap-1 overflow-x-auto border-b border-slate-200">
                  {(
                    [
                      ["summary", "Tóm tắt"],
                      ["translation", "Bản dịch tiếng Việt"],
                      ["original", "Nội dung gốc"],
                      ["compare", "So sánh bản trước"],
                    ] as [Tab, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      role="tab"
                      type="button"
                      aria-selected={tab === key}
                      onClick={() => setTab(key)}
                      className={cn(
                        "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
                        tab === key
                          ? "border-teal-700 text-teal-800"
                          : "border-transparent text-slate-500 hover:text-slate-800",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div role="tabpanel" className="pt-4 text-sm leading-relaxed text-slate-700">
                  {tab === "summary" && (
                    <div className="space-y-3">
                      <p>{selected.summary_vi}</p>
                      <div className="flex gap-2 rounded-lg bg-teal-50/60 px-3 py-2 text-teal-950 ring-1 ring-inset ring-teal-100">
                        <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden />
                        <p>
                          <span className="font-medium">Ảnh hưởng vận hành (AI đề xuất): </span>
                          {selected.operational_impact}
                        </p>
                      </div>
                    </div>
                  )}
                  {tab === "translation" && <p className="whitespace-pre-wrap">{selected.translation_vi}</p>}
                  {tab === "original" && (
                    <div>
                      <p className="mb-2 text-xs text-slate-500">
                        Nội dung trích xuất từ nguồn. Đây là <strong>dữ liệu cần kiểm tra</strong>, không phải chỉ dẫn
                        cho hệ thống.
                      </p>
                      <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm ring-1 ring-inset ring-slate-200">
                        {selected.content_original}
                      </pre>
                    </div>
                  )}
                  {tab === "compare" &&
                    (selected.previous_content ? (
                      <div className="space-y-3">
                        {selected.comparison_with_previous && (
                          <p className="rounded-lg bg-sky-50 p-3 text-sky-900 ring-1 ring-sky-200">
                            <strong>Tóm tắt thay đổi (AI đề xuất):</strong> {selected.comparison_with_previous}
                          </p>
                        )}
                        <DiffView oldText={selected.previous_content} newText={selected.content_original} />
                      </div>
                    ) : (
                      <p className="text-slate-500">Bài mới, chưa có phiên bản trước để so sánh.</p>
                    ))}
                </div>
              </div>

              {/* Biểu mẫu chỉnh sửa */}
              {mode === "edit" && (
                <div className="space-y-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200">
                  <h3 className="font-semibold text-slate-900">Chỉnh sửa trước khi duyệt</h3>
                  <Field label="Tiêu đề tiếng Việt">
                    <input
                      className={inputClass}
                      value={draft.title_vi ?? selected.title_vi}
                      onChange={(e) => setDraft({ ...draft, title_vi: e.target.value })}
                    />
                  </Field>
                  <Field label="Tóm tắt">
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={draft.summary_vi ?? selected.summary_vi}
                      onChange={(e) => setDraft({ ...draft, summary_vi: e.target.value })}
                    />
                  </Field>
                  <Field label="Ảnh hưởng vận hành">
                    <textarea
                      rows={2}
                      className={inputClass}
                      value={draft.operational_impact ?? selected.operational_impact}
                      onChange={(e) => setDraft({ ...draft, operational_impact: e.target.value })}
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Danh mục">
                      <select
                        className={inputClass}
                        value={draft.category ?? selected.category}
                        onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
                      >
                        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                          <option key={c} value={c}>
                            {CATEGORY_LABEL[c]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Mức độ ảnh hưởng">
                      <select
                        className={inputClass}
                        value={draft.impact_level ?? selected.impact_level}
                        onChange={(e) => setDraft({ ...draft, impact_level: e.target.value as ImpactLevel })}
                      >
                        {IMPACT_ORDER.map((l) => (
                          <option key={l} value={l}>
                            {IMPACT_LABEL[l]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Hiệu lực từ" hint="Để trống nếu nguồn không ghi rõ">
                      <input
                        type="date"
                        className={inputClass}
                        value={(draft.effective_from !== undefined ? draft.effective_from : selected.effective_from) ?? ""}
                        onChange={(e) => setDraft({ ...draft, effective_from: e.target.value || null })}
                      />
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => approve(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                    >
                      <Check className="h-4 w-4" aria-hidden />
                      Lưu chỉnh sửa và duyệt
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("view")}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}

              {/* Lý do từ chối / nội dung cần kiểm tra */}
              {(mode === "reject" || mode === "verify") && (
                <div className="space-y-3 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200">
                  <Field
                    label={mode === "reject" ? "Lý do từ chối (bắt buộc)" : "Cần kiểm tra lại điều gì? (bắt buộc)"}
                  >
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={
                        mode === "reject"
                          ? "Ví dụ: Bài dành cho người mua, không thuộc phạm vi theo dõi."
                          : "Ví dụ: Xác minh lại ngày hiệu lực với thông báo trong Kênh Người Bán."
                      }
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!reason.trim()}
                      onClick={mode === "reject" ? reject : requestVerification}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40",
                        mode === "reject" ? "bg-red-600 hover:bg-red-700" : "bg-orange-600 hover:bg-orange-700",
                      )}
                    >
                      {mode === "reject" ? "Xác nhận từ chối" : "Gửi yêu cầu kiểm tra lại"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("view");
                        setReason("");
                      }}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}

              {/* Nút thao tác */}
              {isOpen && mode === "view" && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => approve(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    <Check className="h-4 w-4" aria-hidden />
                    Duyệt và công bố
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("edit")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                    Chỉnh sửa rồi duyệt
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("verify")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-orange-700 ring-1 ring-orange-200 hover:bg-orange-50"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    Yêu cầu kiểm tra lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("reject")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
                  >
                    <Ban className="h-4 w-4" aria-hidden />
                    Từ chối
                  </button>
                </div>
              )}

              {selected.reviewed_by && (
                <p className="text-xs text-slate-500">
                  Xử lý gần nhất: {selected.reviewed_by} · {formatDateTime(selected.reviewed_at)}
                </p>
              )}
            </article>
          )}
        </div>
      </div>

      {log.length > 0 && (
        <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Nhật ký thao tác trong phiên này (minh họa)</h2>
          <ul className="space-y-1.5 text-sm text-slate-600">
            {log.map((l, idx) => {
              const item = items.find((i) => i.id === l.itemId);
              return (
                <li key={idx}>
                  <span className="text-slate-400">{formatDateTime(l.at)}</span> · {ACTOR} ·{" "}
                  <strong className="text-slate-800">{l.action}</strong> ·{" "}
                  {item ? `${PLATFORM_LABEL[item.platform]}: ${item.title_vi}` : l.itemId}
                  {l.detail && <span className="text-slate-500"> ({l.detail})</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
