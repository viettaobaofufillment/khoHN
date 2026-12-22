// Logic lọc của trang Tra cứu (tách riêng để kiểm thử tự động).
import { effectState, todayVN, type EffectState } from "./effect";
import { matchesKeyword } from "./format";
import type { Category, Platform, PublishedPolicy } from "./types";

export type DateKind = "published_at" | "discovered_at" | "effective_from";

export const DATE_KIND_LABEL: Record<DateKind, string> = {
  published_at: "Ngày đăng",
  discovered_at: "Ngày phát hiện",
  effective_from: "Ngày hiệu lực",
};

export interface SearchQuery {
  keyword: string;
  platform: Platform | "all";
  category: Category | "all";
  status: EffectState | "all";
  dateKind: DateKind;
  from: string;
  to: string;
}

export const EMPTY_QUERY: SearchQuery = {
  keyword: "",
  platform: "all",
  category: "all",
  status: "all",
  dateKind: "published_at",
  from: "",
  to: "",
};

/** Lấy phần ngày YYYY-MM-DD theo giờ Việt Nam (UTC+7). */
export function dayOf(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(new Date(value).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function filterPolicies(policies: PublishedPolicy[], q: SearchQuery, today = todayVN()) {
  const dateActive = Boolean(q.from || q.to);
  return policies.filter((p) => {
    if (q.platform !== "all" && p.platform !== q.platform) return false;
    if (q.category !== "all" && p.category !== q.category) return false;
    if (q.status !== "all" && effectState(p, today) !== q.status) return false;
    if (dateActive) {
      const raw = p[q.dateKind];
      if (!raw) return false; // Ngày "Chưa xác minh" thì không khớp bộ lọc ngày
      const d = dayOf(raw);
      if (q.from && d < q.from) return false;
      if (q.to && d > q.to) return false;
    }
    return matchesKeyword(`${p.title} ${p.summary} ${p.content} ${p.operational_impact}`, q.keyword);
  });
}
