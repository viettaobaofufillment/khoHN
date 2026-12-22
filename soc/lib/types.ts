// Kiểu dữ liệu dùng chung cho toàn website.
// Bám theo thiết kế database trong KE_HOACH_DU_AN.md để Giai đoạn 2 (Supabase)
// chỉ cần thay nguồn dữ liệu, không phải viết lại giao diện.

export type Platform = "shopee" | "tiktok";

export type Category =
  | "seller_policy" // Chính sách nhà bán
  | "shipping" // Vận chuyển
  | "order_processing" // Xử lý đơn
  | "returns" // Trả hàng/hoàn tiền
  | "violations" // Vi phạm
  | "fees" // Biểu phí
  | "general" // Thông báo chung
  | "holiday"; // Lịch nghỉ lễ / vận hành

/** Mức độ ảnh hưởng (mục 7.1 của đặc tả). */
export type ImpactLevel = "urgent" | "important" | "notice" | "info";

/** Trạng thái của phiếu trong hàng chờ duyệt (mục 4 của đặc tả). */
export type ReviewStatus =
  | "discovered"
  | "analyzing"
  | "pending_review"
  | "needs_verification"
  | "approved"
  | "rejected";

/** Trạng thái của bài đã công bố. Còn hiệu lực hay chưa thì tính theo ngày, xem lib/effect.ts. */
export type PolicyStatus = "published" | "superseded" | "expired";

export type SourceType = "sitemap" | "web_page" | "rss" | "manual";

export type FetchHealth = "ok" | "error" | "never" | "manual_only";

export interface Source {
  id: string;
  platform: Platform;
  name: string;
  /** Tên gọn cho trang Tổng quan. */
  short_name: string;
  url: string;
  source_type: SourceType;
  enabled: boolean;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  health: FetchHealth;
  note?: string;
}

/**
 * Ba mốc ngày luôn tách riêng:
 * - published_at: ngày sàn đăng bài (null = nguồn không ghi rõ)
 * - discovered_at: thời điểm hệ thống phát hiện
 * - effective_from / effective_until: ngày hiệu lực (null = chưa xác minh)
 */
export interface DateFields {
  published_at: string | null;
  discovered_at: string;
  effective_from: string | null;
  effective_until: string | null;
}

export interface DiscoveredUpdate extends DateFields {
  id: string;
  source_id: string;
  platform: Platform;
  title_original: string;
  content_original: string;
  title_vi: string;
  translation_vi: string;
  summary_vi: string;
  operational_impact: string;
  category: Category;
  impact_level: ImpactLevel;
  fetched_at: string;
  previous_content: string | null;
  comparison_with_previous: string | null;
  uncertainty_notes: string[];
  source_url: string;
  review_status: ReviewStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
}

export interface PublishedPolicy extends DateFields {
  id: string;
  discovered_update_id: string;
  platform: Platform;
  title: string;
  summary: string;
  content: string;
  operational_impact: string;
  category: Category;
  impact_level: ImpactLevel;
  uncertainty_notes: string[];
  source_url: string;
  fetched_at: string;
  status: PolicyStatus;
  approved_by: string;
  approved_at: string;
  /** Tên gọn từng mục cho mục lục, đúng thứ tự các mục "1.", "2."… trong content. */
  toc?: string[];
  /** "Mốc khác" ở trang 1 bản in A4: rút gọn từ các mục không có bảng trên bản in. */
  print_notes?: string[];
  /** Nguồn không ghi khoảng hiệu lực chung, khoảng này do Claude tổng hợp: hiện dấu * và phải có ghi chú chưa xác minh. */
  effective_is_derived?: boolean;
}

export type HolidayEventType =
  | "day_off" // Ngày nghỉ
  | "pickup_pause" // Ngừng lấy hàng
  | "delivery_schedule" // Lịch giao hàng
  | "processing_deadline" // Hạn xử lý đơn
  | "resume"; // Hoạt động trở lại

export type VerificationStatus = "verified" | "unverified" | "needs_verification";

export interface HolidayEvent {
  id: string;
  platform: Platform;
  title: string;
  /** Tên ngắn để hiện trong ô lịch; phải đúng cho mọi ngày của sự kiện. */
  short_title: string;
  /** Nhãn riêng cho từng ngày (khóa là ngày). Có mục này thì ô lịch chỉ hiện nhãn ở những ngày được ghi. */
  day_labels?: Record<string, string>;
  /** Có mục này thì sự kiện có thẻ đếm ngược ở trang Tổng quan. */
  countdown?: { title: string; detail: string };
  event_type: HolidayEventType;
  start_date: string;
  end_date: string | null;
  /** Ai áp dụng: sàn, nhà bán, hay một đơn vị vận chuyển cụ thể. */
  affected_party: string;
  operational_notes: string;
  uncertainty_notes: string[];
  source_url: string;
  verification_status: VerificationStatus;
  approved_by: string | null;
}

/** off = nghỉ, limited = hoạt động nhưng hạn chế nhân sự (dấu (*) trong bản tin), normal = bình thường. */
export type CarrierStatus = "off" | "limited" | "normal";

/** Lịch hãng vận chuyển × ngày. Chỉ có những ngày nguồn nêu, không thêm ngày khác. */
export interface CarrierSchedule {
  id: string;
  policy_id: string;
  platform: Platform;
  title: string;
  /** Mục trong bài mà bảng này thay cho phần chữ. */
  section: number;
  kind: "pickup_delivery" | "post_office";
  dates: string[];
  /** cells xếp theo đúng thứ tự dates. */
  /** cell_notes: ghi chú riêng của một ô, khóa là ngày. */
  rows: { carrier: string; cells: CarrierStatus[]; cell_notes?: Record<string, string> }[];
  notes: string[];
  source_url: string;
}

/** Bảng hạn bàn giao theo ngày phát sinh đơn. */
export interface DeadlineTable {
  id: string;
  policy_id: string;
  platform: Platform;
  title: string;
  columns: string[];
  /** Tên cột gọn cho màn nhỏ. */
  short_columns: string[];
  /** Mục trong bài mà bảng này thay cho phần chữ. */
  section: number;
  /** Ngày lễ: hạn ở cột đầu rơi vào sau ngày này thì tô hồng. */
  holiday: string;
  /** order_time null = nguồn không chia theo giờ. deadlines xếp theo columns, dạng YYYY-MM-DD hoặc YYYY-MM-DDTHH:mm (giờ Việt Nam). */
  rows: { order_date: string; order_time: string | null; deadlines: string[] }[];
  source_url: string;
}

export interface ChangeRecord {
  id: string;
  policy_id: string;
  platform: Platform;
  title: string;
  version_from: number;
  version_to: number;
  old_content: string;
  new_content: string;
  detected_at: string;
  source_updated_at: string | null;
  approved_by: string;
  approved_at: string;
  edited_fields: string[];
  status_after: PolicyStatus;
  source_url: string;
}
