// Lớp truy cập dữ liệu. Giao diện chỉ gọi các hàm ở đây.
// Dữ liệu thật nằm trong live-data.ts, chỉ gồm bài người dùng đã duyệt trong chat.

import { CARRIER_SCHEDULES, CHANGES, DEADLINE_TABLES, HOLIDAYS, POLICIES, REMINDERS, SOURCES } from "./live-data";
import type { Platform, PublishedPolicy } from "./types";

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
