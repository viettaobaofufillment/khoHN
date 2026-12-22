// Nhãn hiệu lực của bài, tính theo ngày xem (giờ Việt Nam).
import type { PublishedPolicy } from "./types";

export type EffectState = "upcoming" | "active" | "ended" | "superseded" | "unverified";

/** Ngày hôm nay YYYY-MM-DD theo giờ Việt Nam. */
export function todayVN(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

/** Bài không có ngày bắt đầu hiệu lực thì trả về "unverified", không đoán. Ngày cuối vẫn tính là còn hiệu lực. */
export function effectState(
  p: Pick<PublishedPolicy, "status" | "effective_from" | "effective_until">,
  today: string,
): EffectState {
  if (p.status === "superseded") return "superseded";
  if (p.status === "expired") return "ended";
  if (!p.effective_from) return "unverified";
  if (today < p.effective_from) return "upcoming";
  if (p.effective_until && today > p.effective_until) return "ended";
  return "active";
}
