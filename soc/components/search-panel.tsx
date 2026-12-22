"use client";

// Tra cứu thông tin ĐÃ DUYỆT theo từ khóa, nền tảng, danh mục, ngày và trạng thái.
import { useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import type { EffectState } from "@/lib/effect";
import { formatDate } from "@/lib/format";
import { CATEGORY_LABEL, EFFECT_LABEL } from "@/lib/labels";
import { DATE_KIND_LABEL, EMPTY_QUERY, filterPolicies, type DateKind } from "@/lib/search";
import type { Category, Platform, PublishedPolicy } from "@/lib/types";
import { PolicyCard } from "./policy-card";
import { EmptyState, Field, inputClass } from "./ui";

// Ô ngày hiện theo ngôn ngữ của trình duyệt (có máy hiện tháng trước ngày),
// nên luôn ghi lại ngày đã chọn theo thứ tự ngày/tháng/năm.
function dateHint(value: string) {
  return value ? `Đã chọn: ${formatDate(value)} (ngày/tháng/năm)` : "Bấm vào ô để chọn ngày trên lịch";
}

export function SearchPanel({ policies }: { policies: PublishedPolicy[] }) {
  const [q, setQ] = useState(EMPTY_QUERY);
  const results = filterPolicies(policies, q);
  const dateActive = Boolean(q.from || q.to);
  const missingDate = dateActive ? policies.filter((p) => !p[q.dateKind]).length : 0;

  return (
    <div className="space-y-4">
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <input
            type="search"
            value={q.keyword}
            onChange={(e) => setQ({ ...q, keyword: e.target.value })}
            placeholder="Nhập từ khóa, ví dụ: bàn giao, Tết, kích thước…"
            aria-label="Từ khóa"
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nền tảng">
            <select
              className={inputClass}
              value={q.platform}
              onChange={(e) => setQ({ ...q, platform: e.target.value as Platform | "all" })}
            >
              <option value="all">Tất cả</option>
              <option value="shopee">Shopee</option>
              <option value="tiktok">TikTok Shop</option>
            </select>
          </Field>
          <Field label="Danh mục">
            <select
              className={inputClass}
              value={q.category}
              onChange={(e) => setQ({ ...q, category: e.target.value as Category | "all" })}
            >
              <option value="all">Tất cả</option>
              {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Trạng thái">
            <select
              className={inputClass}
              value={q.status}
              onChange={(e) => setQ({ ...q, status: e.target.value as EffectState | "all" })}
            >
              <option value="all">Tất cả</option>
              {(Object.keys(EFFECT_LABEL) as EffectState[]).map((s) => (
                <option key={s} value={s}>
                  {EFFECT_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Lọc theo loại ngày">
            <select
              className={inputClass}
              value={q.dateKind}
              onChange={(e) => setQ({ ...q, dateKind: e.target.value as DateKind })}
            >
              {(Object.keys(DATE_KIND_LABEL) as DateKind[]).map((k) => (
                <option key={k} value={k}>
                  {DATE_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Từ ngày" hint={dateHint(q.from)}>
            <input type="date" className={inputClass} value={q.from} onChange={(e) => setQ({ ...q, from: e.target.value })} />
          </Field>
          <Field label="Đến ngày" hint={dateHint(q.to)}>
            <input type="date" className={inputClass} value={q.to} onChange={(e) => setQ({ ...q, to: e.target.value })} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            Chỉ tìm trong nội dung <strong>đã được người dùng duyệt</strong>.
          </p>
          <button
            type="button"
            onClick={() => setQ(EMPTY_QUERY)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            Xóa bộ lọc
          </button>
        </div>
      </form>

      <div className="space-y-1" aria-live="polite">
        <p className="text-sm text-slate-600">
          Tìm thấy <strong>{results.length}</strong> kết quả
        </p>
        {dateActive && missingDate > 0 && (
          <p className="text-xs text-amber-700">
            Lưu ý: {missingDate} bài có {DATE_KIND_LABEL[q.dateKind].toLowerCase()} &quot;Chưa xác minh&quot; nên không
            nằm trong kết quả lọc theo ngày.
          </p>
        )}
      </div>

      {results.length === 0 ? (
        <EmptyState>Không có kết quả. Thử bỏ bớt bộ lọc hoặc dùng từ khóa khác.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {results.map((p) => (
            <PolicyCard key={p.id} policy={p} />
          ))}
        </div>
      )}
    </div>
  );
}
