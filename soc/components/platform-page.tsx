import { ShoppingBag, Store } from "lucide-react";
import { getPolicies } from "@/lib/data";
import { PLATFORM_LABEL } from "@/lib/labels";
import type { Platform } from "@/lib/types";
import { PolicyList } from "./policy-list";
import { PageHeader } from "./ui";

/** Trang chung cho Shopee và TikTok Shop: danh sách thông báo đã duyệt + bộ lọc. */
export function PlatformPage({ platform }: { platform: Platform }) {
  const policies = getPolicies({ platform, includeInactive: true });
  return (
    <>
      <PageHeader
        title={PLATFORM_LABEL[platform]}
        description={`Thông báo, chính sách và quy định của ${PLATFORM_LABEL[platform]} Việt Nam đã được quản trị viên phê duyệt. Bấm vào từng thông báo để xem chi tiết và nguồn gốc.`}
        icon={platform === "shopee" ? <ShoppingBag className="h-5 w-5" /> : <Store className="h-5 w-5" />}
      />
      <PolicyList policies={policies} />
    </>
  );
}
