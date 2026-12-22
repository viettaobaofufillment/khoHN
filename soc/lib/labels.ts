// Nhãn tiếng Việt và màu sắc cho các giá trị trong hệ thống.
import type { EffectState } from "./effect";
import type {
  CarrierStatus,
  Category,
  FetchHealth,
  HolidayEventType,
  ImpactLevel,
  Platform,
  PolicyStatus,
  ReviewStatus,
  VerificationStatus,
} from "./types";

export const PLATFORM_LABEL: Record<Platform, string> = {
  shopee: "Shopee",
  tiktok: "TikTok Shop",
};

export const PLATFORM_STYLE: Record<Platform, string> = {
  shopee: "bg-orange-50 text-orange-700 ring-orange-200",
  tiktok: "bg-slate-900 text-white ring-slate-900",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  seller_policy: "Chính sách nhà bán",
  shipping: "Vận chuyển",
  order_processing: "Xử lý đơn",
  returns: "Trả hàng/hoàn tiền",
  violations: "Vi phạm",
  fees: "Biểu phí",
  general: "Thông báo chung",
  holiday: "Lịch nghỉ lễ",
};

/** Bộ lọc danh mục trên trang Shopee / TikTok Shop (mục 3.2 của đặc tả). */
export const PLATFORM_FILTER_CATEGORIES: Category[] = [
  "seller_policy",
  "shipping",
  "order_processing",
  "returns",
  "violations",
  "fees",
  "general",
  "holiday",
];

export const IMPACT_LABEL: Record<ImpactLevel, string> = {
  urgent: "Khẩn cấp",
  important: "Quan trọng",
  notice: "Cần lưu ý",
  info: "Tham khảo",
};

export const IMPACT_DESCRIPTION: Record<ImpactLevel, string> = {
  urgent: "Có khả năng ảnh hưởng ngay đến vận hành hoặc hạn xử lý đơn.",
  important: "Cần chuẩn bị trước, có thể ảnh hưởng quy trình kho/vận chuyển.",
  notice: "Có thể ảnh hưởng về sau hoặc cần theo dõi.",
  info: "Hướng dẫn, giới thiệu tính năng, ít ảnh hưởng trực tiếp.",
};

export const IMPACT_STYLE: Record<ImpactLevel, string> = {
  urgent: "bg-red-50 text-red-700 ring-red-200",
  important: "bg-amber-50 text-amber-800 ring-amber-200",
  notice: "bg-sky-50 text-sky-700 ring-sky-200",
  info: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const IMPACT_ORDER: ImpactLevel[] = ["urgent", "important", "notice", "info"];

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  discovered: "Mới phát hiện",
  analyzing: "Đang phân tích",
  pending_review: "Chờ phê duyệt",
  needs_verification: "Cần kiểm tra lại",
  approved: "Đã phê duyệt",
  rejected: "Bị từ chối",
};

export const REVIEW_STATUS_STYLE: Record<ReviewStatus, string> = {
  discovered: "bg-slate-100 text-slate-700 ring-slate-200",
  analyzing: "bg-violet-50 text-violet-700 ring-violet-200",
  pending_review: "bg-amber-50 text-amber-800 ring-amber-200",
  needs_verification: "bg-orange-50 text-orange-700 ring-orange-200",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
};

export const POLICY_STATUS_LABEL: Record<PolicyStatus, string> = {
  published: "Đã đăng",
  superseded: "Đã thay thế",
  expired: "Hết hiệu lực",
};

export const POLICY_STATUS_STYLE: Record<PolicyStatus, string> = {
  published: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  superseded: "bg-slate-100 text-slate-600 ring-slate-200",
  expired: "bg-slate-100 text-slate-500 ring-slate-200",
};

/** Nhãn hiệu lực theo ngày xem (xem lib/effect.ts). */
export const EFFECT_LABEL: Record<EffectState, string> = {
  upcoming: "Sắp hiệu lực",
  active: "Đang hiệu lực",
  ended: "Hết hiệu lực",
  superseded: "Đã thay thế",
  unverified: "Hiệu lực: chưa xác minh",
};

export const EFFECT_STYLE: Record<EffectState, string> = {
  upcoming: "bg-violet-50 text-violet-700 ring-violet-200",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ended: "bg-slate-100 text-slate-500 ring-slate-200",
  superseded: "bg-slate-100 text-slate-600 ring-slate-200",
  unverified: "bg-amber-50 text-amber-800 ring-amber-200",
};

export const EVENT_TYPE_LABEL: Record<HolidayEventType, string> = {
  day_off: "Ngày nghỉ",
  pickup_pause: "Ngừng lấy hàng",
  delivery_schedule: "Lịch giao hàng",
  processing_deadline: "Hạn xử lý đơn",
  resume: "Hoạt động trở lại",
};

export const EVENT_TYPE_STYLE: Record<HolidayEventType, string> = {
  day_off: "bg-rose-50 text-rose-700 ring-rose-200",
  pickup_pause: "bg-red-50 text-red-700 ring-red-200",
  delivery_schedule: "bg-sky-50 text-sky-700 ring-sky-200",
  processing_deadline: "bg-amber-50 text-amber-800 ring-amber-200",
  resume: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  verified: "Đã kiểm tra nguồn",
  unverified: "Chưa xác minh",
  needs_verification: "Cần kiểm tra lại",
};

export const VERIFICATION_STYLE: Record<VerificationStatus, string> = {
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  unverified: "bg-slate-100 text-slate-600 ring-slate-200",
  needs_verification: "bg-orange-50 text-orange-700 ring-orange-200",
};

export const HEALTH_LABEL: Record<FetchHealth, string> = {
  ok: "Hoạt động",
  error: "Lỗi",
  never: "Chưa chạy",
  manual_only: "Gửi link/ảnh",
};

export const HEALTH_STYLE: Record<FetchHealth, string> = {
  ok: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  error: "bg-red-50 text-red-700 ring-red-200",
  never: "bg-slate-100 text-slate-600 ring-slate-200",
  manual_only: "bg-sky-50 text-sky-700 ring-sky-200",
};

/** Trạng thái hãng vận chuyển trong bảng; ký hiệu dùng cho màn nhỏ và bản in. */
export const CARRIER_STATUS: Record<CarrierStatus, { label: string; symbol: string; className: string }> = {
  off: { label: "Nghỉ", symbol: "✕", className: "bg-red-50 font-extrabold text-red-700" },
  limited: { label: "Hạn chế nhân sự", symbol: "△", className: "bg-amber-50 font-bold text-amber-800" },
  normal: { label: "Bình thường", symbol: "✓", className: "text-emerald-700" },
};
