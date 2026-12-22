"use client";

// Nhãn hiệu lực tính trên trình duyệt: web là trang tĩnh, tính lúc đóng gói thì nhãn sẽ đứng yên.
import { useSyncExternalStore } from "react";
import { effectState, todayVN } from "@/lib/effect";
import { EFFECT_LABEL, EFFECT_STYLE } from "@/lib/labels";
import type { PublishedPolicy } from "@/lib/types";
import { Badge } from "./ui";

// Xem lại ngày khi người dùng quay lại tab (trang mở qua đêm).
function subscribe(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

/** Ngày hôm nay (giờ Việt Nam); null khi trang chưa chạy trên trình duyệt. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, () => todayVN(), () => null);
}

export function EffectBadge({
  policy,
}: {
  policy: Pick<PublishedPolicy, "status" | "effective_from" | "effective_until">;
}) {
  const today = useToday();
  if (!today) return null;
  const state = effectState(policy, today);
  return <Badge className={EFFECT_STYLE[state]}>{EFFECT_LABEL[state]}</Badge>;
}
