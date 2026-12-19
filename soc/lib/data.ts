// Lớp truy cập dữ liệu. Giao diện chỉ gọi các hàm ở đây.
// Giai đoạn 1: đọc từ dữ liệu minh họa.
// Giai đoạn 2: thay phần thân hàm bằng truy vấn Supabase, giữ nguyên tên hàm.

import {
  DEMO_TODAY,
  MOCK_CHANGES,
  MOCK_HOLIDAYS,
  MOCK_POLICIES,
  MOCK_REVIEW_QUEUE,
  MOCK_SOURCES,
} from "./mock-data";
import type { Platform, PublishedPolicy } from "./types";

export const IS_DEMO_DATA = true;

/** Ngày tham chiếu cho các phép tính "sắp tới", "7 ngày qua". */
export function today(): string {
  return DEMO_TODAY;
}

function byNewest(a: PublishedPolicy, b: PublishedPolicy) {
  return b.discovered_at.localeCompare(a.discovered_at);
}

/** Bài đã duyệt, mặc định chỉ bài đang hiệu lực. */
export function getPolicies(opts: { platform?: Platform; includeInactive?: boolean } = {}) {
  return MOCK_POLICIES.filter(
    (p) =>
      (!opts.platform || p.platform === opts.platform) &&
      (opts.includeInactive || p.status === "published"),
  ).sort(byNewest);
}

export function getPolicy(id: string) {
  return MOCK_POLICIES.find((p) => p.id === id) ?? null;
}

export function getAllPolicyIds() {
  return MOCK_POLICIES.map((p) => p.id);
}

const IMPACT_RANK = { urgent: 0, important: 1, notice: 2, info: 3 } as const;

/** Hàng chờ duyệt: mức độ ảnh hưởng cao lên trước, cùng mức thì phát hiện mới nhất lên trước. */
export function getReviewQueue() {
  return [...MOCK_REVIEW_QUEUE].sort(
    (a, b) =>
      IMPACT_RANK[a.impact_level] - IMPACT_RANK[b.impact_level] ||
      b.discovered_at.localeCompare(a.discovered_at),
  );
}

export function getHolidays(platform?: Platform) {
  return MOCK_HOLIDAYS.filter((h) => !platform || h.platform === platform).sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );
}

export function getUpcomingHolidays(limit = 4) {
  const t = today();
  return getHolidays()
    .filter((h) => (h.end_date ?? h.start_date) >= t)
    .slice(0, limit);
}

export function getSources() {
  return MOCK_SOURCES;
}

export function getChanges() {
  return [...MOCK_CHANGES].sort((a, b) => b.detected_at.localeCompare(a.detected_at));
}

export function getChangesForPolicy(policyId: string) {
  return getChanges().filter((c) => c.policy_id === policyId);
}

function daysBefore(date: string, days: number) {
  const d = new Date(`${date}T00:00:00+07:00`);
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function getDashboardStats() {
  const t = today();
  const weekAgo = daysBefore(t, 7);
  const monthAgo = daysBefore(t, 30);
  const queue = getReviewQueue();
  const active = getPolicies();
  return {
    newThisWeek:
      active.filter((p) => p.discovered_at >= weekAgo).length +
      queue.filter((q) => q.discovered_at >= weekAgo && q.review_status !== "rejected").length,
    pendingReview: queue.filter(
      (q) => q.review_status === "pending_review" || q.review_status === "needs_verification",
    ).length,
    importantChanges: active.filter(
      (p) =>
        (p.impact_level === "urgent" || p.impact_level === "important") &&
        p.discovered_at >= monthAgo,
    ).length,
    upcomingHolidays: getHolidays().filter((h) => (h.end_date ?? h.start_date) >= t).length,
    sourceErrors: getSources().filter((s) => s.health === "error").length,
  };
}
