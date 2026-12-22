"use client";

// Danh sách thông báo đã duyệt kèm bộ lọc danh mục, mức độ, từ khóa.
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { matchesKeyword } from "@/lib/format";
import { CATEGORY_LABEL, IMPACT_LABEL, IMPACT_ORDER, PLATFORM_FILTER_CATEGORIES } from "@/lib/labels";
import type { Category, ImpactLevel, PublishedPolicy } from "@/lib/types";
import { PolicyCard } from "./policy-card";
import { ChipGroup, EmptyState, inputClass } from "./ui";

export function PolicyList({ policies }: { policies: PublishedPolicy[] }) {
  const [category, setCategory] = useState<Category | "all">("all");
  const [impact, setImpact] = useState<ImpactLevel | "all">("all");
  const [keyword, setKeyword] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  const visibleBase = useMemo(
    () => policies.filter((p) => showInactive || p.status === "published"),
    [policies, showInactive],
  );

  const filtered = visibleBase.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      (impact === "all" || p.impact_level === impact) &&
      matchesKeyword(`${p.title} ${p.summary} ${p.content} ${p.operational_impact}`, keyword),
  );

  const categoryOptions = [
    { value: "all" as const, label: "Tất cả", count: visibleBase.length },
    ...PLATFORM_FILTER_CATEGORIES.map((c) => ({
      value: c,
      label: CATEGORY_LABEL[c],
      count: visibleBase.filter((p) => p.category === c).length,
    }))
      // Ẩn danh mục chưa có bài; giữ lại danh mục đang chọn để người xem còn bỏ chọn được.
      .filter((o) => o.count > 0 || o.value === category),
  ];

  const inactiveCount = policies.length - policies.filter((p) => p.status === "published").length;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        {categoryOptions.length > 1 && (
          <ChipGroup label="Lọc theo danh mục" options={categoryOptions} value={category} onChange={setCategory} />
        )}
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo từ khóa (gõ không dấu được)"
              aria-label="Từ khóa"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={impact}
            onChange={(e) => setImpact(e.target.value as ImpactLevel | "all")}
            aria-label="Mức độ ảnh hưởng"
            className={inputClass}
          >
            <option value="all">Mọi mức độ</option>
            {IMPACT_ORDER.map((l) => (
              <option key={l} value={l}>
                {IMPACT_LABEL[l]}
              </option>
            ))}
          </select>
        </div>
        {inactiveCount > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Hiện cả bài đã thay thế hoặc hết hiệu lực ({inactiveCount})
          </label>
        )}
      </div>

      <p className="text-sm text-slate-500" aria-live="polite">
        Hiển thị {filtered.length} thông báo
      </p>

      {filtered.length === 0 ? (
        <EmptyState>Không có thông báo nào khớp bộ lọc.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filtered.map((p) => (
            <PolicyCard key={p.id} policy={p} showPlatform={false} />
          ))}
        </div>
      )}
    </div>
  );
}
