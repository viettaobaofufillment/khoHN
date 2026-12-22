// Lớp truy cập dữ liệu. Giao diện chỉ gọi các hàm ở đây.
// Dữ liệu thật nằm trong live-data.ts, chỉ gồm bài người dùng đã duyệt trong chat.

import { todayVN } from "./effect";
import { CARRIER_SCHEDULES, CHANGES, DEADLINE_TABLES, HOLIDAYS, POLICIES, REMINDERS, SOURCES } from "./live-data";
import type { Platform, PublishedPolicy } from "./types";

/** Ngày tham chiếu (giờ Việt Nam) cho "sắp tới", "7 ngày qua". Trang tĩnh nên tính lúc đóng gói. */
export function today(): string {
  return todayVN();
}

function byNewest(a: PublishedPolicy, b: PublishedPolicy) {
  return b.discovered_at.localeCompare(a.discovered_at);
}

/** Bài đã duyệt, mặc định bỏ bài đã bị thay thế hoặc gỡ. */
export function getPolicies(opts: { platform?: Platform; includeInactive?: boolean } = {}) {
  return POLICIES.filter(
    (p) =>
      (!opts.platform || p.platform === opts.platform) &&
      (opts.includeInactive || p.status === "published"),
  ).sort(byNewest);
}

export function getPolicy(id: string) {
  return POLICIES.find((p) => p.id === id) ?? null;
}

export function getAllPolicyIds() {
  return POLICIES.map((p) => p.id);
}

export function getHolidays(platform?: Platform) {
  return HOLIDAYS.filter((h) => !platform || h.platform === platform).sort((a, b) =>
    a.start_date.localeCompare(b.start_date),
  );
}

export function getUpcomingHolidays(limit = 4, t = today()) {
  return getHolidays()
    .filter((h) => (h.end_date ?? h.start_date) >= t)
    .slice(0, limit);
}

/** Lịch hãng vận chuyển × ngày, lấy đúng các ngày bản tin nêu. */
export function getCarrierSchedules(policyId?: string) {
  return CARRIER_SCHEDULES.filter((s) => !policyId || s.policy_id === policyId);
}

/** Việc cần nhớ cho kho của một bài. */
export function getReminders(policyId: string): string[] {
  return REMINDERS[policyId] ?? [];
}

/** Các bảng hạn bàn giao. */
export function getDeadlineTables(policyId?: string) {
  return DEADLINE_TABLES.filter((t) => !policyId || t.policy_id === policyId);
}

export function getSources() {
  return SOURCES;
}

export function getChanges() {
  return [...CHANGES].sort((a, b) => b.detected_at.localeCompare(a.detected_at));
}

export function getChangesForPolicy(policyId: string) {
  return getChanges().filter((c) => c.policy_id === policyId);
}

function daysBefore(date: string, days: number) {
  const d = new Date(`${date}T00:00:00+07:00`);
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function getDashboardStats(t = today()) {
  const weekAgo = daysBefore(t, 7);
  const monthAgo = daysBefore(t, 30);
  const active = getPolicies();
  return {
    newThisWeek: active.filter((p) => p.discovered_at >= weekAgo).length,
    importantChanges: active.filter(
      (p) =>
        (p.impact_level === "urgent" || p.impact_level === "important") &&
        p.discovered_at >= monthAgo,
    ).length,
    upcomingHolidays: getHolidays().filter((h) => (h.end_date ?? h.start_date) >= t).length,
    sourceErrors: getSources().filter((s) => s.health === "error").length,
  };
}
