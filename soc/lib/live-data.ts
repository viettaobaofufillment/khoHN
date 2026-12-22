// DỮ LIỆU THẬT: chỉ gồm những bài người dùng đã duyệt trong chat.
// Mỗi bài phải có link nguồn, thời điểm đọc nguồn, người duyệt.
// Thông tin nguồn không nêu thì để null hoặc ghi vào uncertainty_notes ("Chưa xác minh"), không đoán.
// Chỉ ghi tóm tắt kèm link, không chép nguyên văn cả bài.

import type { CarrierSchedule, ChangeRecord, DeadlineTable, HolidayEvent, PublishedPolicy, Source } from "./types";

const TET_DL_2027 = "https://banhang.shopee.vn/edu/article/29014";
const TET_DL_2027_READ = "2026-12-21T13:30:00+07:00";
const USER_APPROVED = "Người dùng (duyệt trong chat)";

export const SOURCES: Source[] = [
  {
    id: "src-shopee-uni",
    platform: "shopee",
    name: "Shopee Uni: Thông Báo Mới",
    short_name: "Shopee Uni",
    url: "https://banhang.shopee.vn/edu/category?sub_cat_id=1006",
    source_type: "manual",
    enabled: true,
    last_checked_at: null,
    last_success_at: null,
    last_error: null,
    health: "manual_only",
    note: "Người dùng gửi link hoặc ảnh chụp, Claude đọc khi được yêu cầu. Không đọc tự động vì điều khoản Shopee (mục 3.1) cấm.",
  },
  {
    id: "src-google-alerts",
    platform: "shopee",
    name: "Google Alerts (Shopee Uni, TikTok Shop, báo chí)",
    short_name: "Google Alerts",
    url: "—",
    source_type: "rss",
    enabled: true,
    last_checked_at: "2026-12-21T13:57:00+07:00",
    last_success_at: "2026-12-21T13:57:00+07:00",
    last_error: null,
    health: "ok",
    note: "Đang thử nghiệm 20/12 – 27/12/2026. Chỉ đọc nguồn cấp của Google, không vào trang sàn. Link nguồn cấp không công khai.",
  },
  {
    id: "src-tiktok-academy",
    platform: "tiktok",
    name: "TikTok Shop Academy: Cập nhật chính sách",
    short_name: "TikTok Shop Academy",
    url: "https://seller-vn.tiktok.com/university",
    source_type: "manual",
    enabled: true,
    last_checked_at: null,
    last_success_at: null,
    last_error: null,
    health: "manual_only",
    note: "Người dùng gửi link hoặc ảnh chụp. Điều khoản TikTok cấm thu thập tự động khi chưa có chấp thuận bằng văn bản.",
  },
];

export const POLICIES: PublishedPolicy[] = [
  {
    id: "shopee-tet-duong-lich-2027",
    discovered_update_id: "manual-2026-12-21-29014",
    platform: "shopee",
    title: "Bản tin Tết Dương lịch 2027",
    summary:
      "Lịch vận chuyển, bưu cục và hạn xử lý đơn dịp 01/01/2027. SPX nghỉ lấy/giao/trả hàng ngày 01/01. Đơn kênh Nhanh tạo từ 14h ngày 31/12 được bàn giao đến 02/01. Be Delivery nghỉ bưu cục 01–03/01.",
    content: [
      "1. Lịch lấy/giao/trả hàng của đơn vị vận chuyển (ĐVVC)",
      "- Thứ 6, 01/01/2027: SPX nghỉ. GHN, Viettel Post, BEST Express, Green SM hoạt động nhưng hạn chế nhân sự. Vietnam Post, Grab Express, SPX Instant, Be, Ahamove bình thường.",
      "- Thứ 7, 02/01/2027: tất cả bình thường, riêng Green SM hạn chế nhân sự.",
      "- Ngày 01/01, Viettel Post vẫn lấy/giao hàng nhưng không trả hàng.",
      "- Ngày ĐVVC nghỉ, Shopee không phân bổ đơn mới cho ĐVVC đó và tự gia hạn đơn có hạn chót rơi vào ngày này.",
      "",
      "2. Lịch bưu cục",
      "- 01/01: SPX, Grab Express, Ahamove, Green SM, Be Delivery nghỉ. GHN, Viettel Post, BEST, SPX Instant hạn chế nhân sự. Vietnam Post bình thường.",
      "- 02/01: Be Delivery nghỉ. SPX Instant, Green SM hạn chế. Còn lại bình thường.",
      "- 03/01: Be Delivery nghỉ. SPX Instant hạn chế. Còn lại bình thường.",
      "- Bưu cục nghỉ mà đơn có hạn chót vào ngày đó và ảnh hưởng nhãn/tạ: người bán gửi khiếu nại.",
      "",
      "3. Hạn bàn giao kênh Nhanh, tủ nhận hàng, điểm nhận hàng",
      "(bàn giao để không trễ hạn / nhấn chuẩn bị hàng để không bị hủy / bàn giao để không bị hủy)",
      "- Đơn 30/12 trước 14h: 30/12 / 02/01 / 03/01",
      "- Đơn 30/12 từ 14h: 31/12 / 02/01 / 03/01",
      "- Đơn 31/12 trước 14h: 31/12 / 02/01 / 03/01",
      "- Đơn 31/12 từ 14h: 02/01 / 04/01 / 05/01",
      "- Đơn 01/01 cả ngày: 02/01 / 05/01 / 06/01",
      "",
      "4. Hạn bàn giao kênh Hàng cồng kềnh",
      "- Đơn 29/12 trước 14h: 31/12 / 02/01 / 04/01",
      "- Đơn 29/12 từ 14h: 02/01 / 02/01 / 04/01",
      "- Đơn 30/12 cả ngày: 02/01 / 04/01 / 06/01",
      "- Đơn 31/12 trước 14h: 04/01 / 05/01 / 07/01",
      "- Đơn 31/12 từ 14h: 05/01 / 05/01 / 07/01",
      "- Đơn 01/01 cả ngày: 05/01 / 05/01 / 08/01",
      "",
      "5. Hạn kênh Người bán tự vận chuyển",
      "- Đơn 28/12: 30/12 / 30/12 / 02/01",
      "- Đơn 29/12: 31/12 / 31/12 / 02/01",
      "- Đơn 30/12: 02/01 / 02/01 / 04/01",
      "- Đơn 31/12 và 01/01: 04/01 / 04/01 / 06/01",
      "",
      "6. Kênh khác",
      "- Kênh Trong Ngày: không phát sinh đơn từ 14h ngày 31/12/2026 đến 13h59 ngày 01/01/2027. Đơn có hạn chót 01/01 được Shopee gia hạn.",
      "- Kênh Hỏa Tốc: thời hạn xử lý như ngày thường.",
      "",
      "7. Tỷ lệ giao hàng nhanh (hạn bàn giao để được tính giao nhanh)",
      "- Đơn 31/12 trước 18h: 23h59 ngày 31/12.",
      "- Đơn 31/12 từ 18h: 11h59 ngày 02/01.",
      "- Đơn 01/01: 23h59 ngày 02/01.",
      "",
      "8. Trả hàng/hoàn tiền",
      "- Mốc ghi trong bản tin: 30/12/2026 (cột \"Thời gian Người mua được Trả hàng/Hoàn tiền\").",
      "- Người bán khiếu nại hàng hoàn hoặc quyết định hoàn tiền của Shopee: trước 23h ngày 02/01/2027. Các ngày khác khiếu nại như bình thường.",
      "",
      "9. Hành chính và nhãn shop",
      "- Vẫn khiếu nại được trên Kênh Người Bán. CSKH, vận hành ĐVVC và bộ phận xử lý khiếu nại Sao Quả Tạ/nhãn có thể chậm hơn.",
      "- Lệnh rút tiền xử lý như bình thường.",
      "- Gắn nhãn Shopee Mall: đăng ký 27–29/12, gắn 31/12; đăng ký 30/12 – 02/01, gắn 06/01. Shop Yêu Thích/Yêu Thích+: đăng ký 05/12 – 03/01, gắn 12/01.",
      "- Gỡ nhãn Shopee Mall: xét 21–27/12, thông báo 29/12, gỡ 07/01. Shop Yêu Thích/Yêu Thích+: xét 05/12 – 03/01, thông báo 05/01, gỡ 12/01.",
      "- Tỷ lệ/thời gian phản hồi Chat loại trừ tin nhắn ngày 01/01.",
    ].join("\n"),
    operational_impact:
      "Không giao đơn cho SPX ngày 01/01, chuẩn bị bàn giao dồn ngày 02/01. Đơn kênh Nhanh tạo từ 14h ngày 31/12 và cả ngày 01/01 phải bàn giao trong ngày 02/01 để không trễ hạn. Ưu tiên đóng gói sớm ngày 30–31/12. Khiếu nại hàng hoàn trước 23h ngày 02/01.",
    category: "holiday",
    impact_level: "important",
    uncertainty_notes: [
      "Bản tin không ghi một ngày hiệu lực chung. Khoảng 28/12/2026 – 12/01/2027 là do Claude tổng hợp từ các bảng (đơn tự vận chuyển từ 28/12, gỡ nhãn Yêu Thích ngày 12/01).",
      "Ý nghĩa cụ thể của mốc 30/12/2026 trong mục Trả hàng/Hoàn tiền chưa xác minh (bản tin chỉ ghi một ngày, không giải thích thêm).",
      "Bản tin là ảnh. Nội dung trên được đọc từ ảnh, nên đối chiếu lại bài gốc khi cần quyết định quan trọng.",
    ],
    published_at: "2026-12-14",
    discovered_at: TET_DL_2027_READ,
    effective_from: "2026-12-28",
    effective_until: "2027-01-12",
    source_url: TET_DL_2027,
    fetched_at: TET_DL_2027_READ,
    status: "published",
    approved_by: USER_APPROVED,
    approved_at: "2026-12-21T13:56:00+07:00",
    toc: [
      "Lịch hãng vận chuyển",
      "Lịch bưu cục",
      "Hạn bàn giao: Nhanh",
      "Hàng cồng kềnh",
      "Tự vận chuyển",
      "Trong Ngày, Hỏa Tốc",
      "Tỷ lệ giao nhanh",
      "Trả hàng/hoàn tiền",
      "Hành chính, nhãn",
    ],
    print_notes: [
      "Kênh Trong Ngày: không phát sinh đơn từ 14h 31/12 đến 13h59 01/01. Kênh Hỏa Tốc như ngày thường.",
      "Tỷ lệ giao hàng nhanh: đơn 31/12 trước 18h bàn giao trước 23h59 31/12; đơn 31/12 từ 18h trước 11h59 02/01; đơn 01/01 trước 23h59 02/01.",
      "Khiếu nại hàng hoàn / quyết định hoàn tiền: trước 23h ngày 02/01/2027.",
    ],
    effective_is_derived: true,
  },
];

const tet = (e: Omit<HolidayEvent, "platform" | "source_url" | "approved_by">): HolidayEvent => ({
  ...e,
  platform: "shopee",
  source_url: TET_DL_2027,
  approved_by: USER_APPROVED,
});

export const HOLIDAYS: HolidayEvent[] = [
  tet({
    id: "tet27-han-ban-giao",
    title: "Tết Dương lịch 2027: hạn bàn giao đơn thay đổi",
    short_title: "Hạn bàn giao Tết",
    // Ngày có hạn "không trễ hạn" hoặc hạn "không bị hủy" trong DEADLINE_TABLES (có kiểm thử đối chiếu).
    day_labels: {
      "2026-12-28": "Bắt đầu hạn bàn giao Tết",
      "2026-12-30": "Hạn bàn giao: Nhanh, tự VC",
      "2026-12-31": "Hạn bàn giao: cả 3 kênh",
      "2027-01-02": "Bàn giao dồn: cả 3 kênh",
      "2027-01-03": "Hạn cuối tránh hủy: Nhanh",
      "2027-01-04": "Hạn bàn giao: cồng kềnh, tự VC",
      "2027-01-05": "Hạn bàn giao: cồng kềnh. Hạn cuối tránh hủy: Nhanh",
      "2027-01-06": "Hạn cuối tránh hủy: cả 3 kênh",
      "2027-01-07": "Hạn cuối tránh hủy: cồng kềnh",
      "2027-01-08": "Hạn cuối tránh hủy: cồng kềnh",
    },
    countdown: { title: "Bắt đầu hạn bàn giao Tết", detail: "Đơn tự vận chuyển từ 28/12" },
    event_type: "processing_deadline",
    start_date: "2026-12-28",
    end_date: "2027-01-08",
    affected_party: "Nhà bán Shopee: kênh Nhanh, Hàng cồng kềnh, Người bán tự vận chuyển",
    operational_notes:
      "Kênh Nhanh: đơn tạo từ 14h ngày 31/12 và cả ngày 01/01 bàn giao trong ngày 02/01 để không trễ hạn. Hàng cồng kềnh: đơn 31/12 bàn giao 04–05/01, đơn 01/01 bàn giao 05/01. Tự vận chuyển: đơn 31/12 và 01/01 bàn giao 04/01. Bảng đầy đủ xem ở trang thông báo.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-trong-ngay",
    title: "Kênh Trong Ngày không phát sinh đơn",
    short_title: "Ngưng đơn Trong Ngày",
    day_labels: {
      "2026-12-31": "14h ngưng đơn Trong Ngày",
      "2027-01-01": "Ngưng đơn Trong Ngày đến 13h59",
    },
    countdown: { title: "Ngưng đơn Trong Ngày", detail: "14h 31/12 → 13h59 01/01" },
    event_type: "pickup_pause",
    start_date: "2026-12-31",
    end_date: "2027-01-01",
    affected_party: "Kênh Trong Ngày của Shopee",
    operational_notes:
      "Từ 14h ngày 31/12/2026 đến 13h59 ngày 01/01/2027 không phát sinh đơn Trong Ngày. Đơn có hạn chót 01/01 được Shopee tự gia hạn. Kênh Hỏa Tốc xử lý như ngày thường.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-giao-nhanh",
    title: "Mốc bàn giao để tính Tỷ lệ giao hàng nhanh",
    short_title: "Mốc giao hàng nhanh",
    day_labels: {
      "2026-12-31": "18h mốc giao nhanh",
      "2027-01-02": "Mốc giao nhanh: 11h59 và 23h59",
    },
    event_type: "processing_deadline",
    start_date: "2026-12-31",
    end_date: "2027-01-02",
    affected_party: "Nhà bán Shopee (dùng để xét nhãn Mall/Yêu Thích)",
    operational_notes:
      "Đơn 31/12 trước 18h: bàn giao trước 23h59 ngày 31/12. Đơn 31/12 từ 18h: trước 11h59 ngày 02/01. Đơn 01/01: trước 23h59 ngày 02/01.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-spx-nghi",
    title: "SPX nghỉ lấy/giao/trả hàng",
    short_title: "SPX nghỉ",
    countdown: { title: "SPX nghỉ lấy/giao/trả", detail: "Thứ 6, 01/01/2027" },
    event_type: "day_off",
    start_date: "2027-01-01",
    end_date: null,
    affected_party: "SPX (bưu cục SPX cũng nghỉ)",
    operational_notes:
      "Shopee không phân bổ đơn mới cho SPX ngày 01/01 và tự gia hạn đơn có hạn chót ngày này. GHN, Viettel Post, BEST, Green SM vẫn chạy nhưng hạn chế nhân sự. Viettel Post không trả hàng ngày 01/01.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-buu-cuc",
    title: "Bưu cục nghỉ dịp Tết Dương lịch",
    short_title: "Một số bưu cục nghỉ",
    day_labels: {
      "2027-01-01": "5 hãng nghỉ bưu cục",
      "2027-01-02": "Be: bưu cục nghỉ",
      "2027-01-03": "Be: bưu cục nghỉ",
    },
    event_type: "day_off",
    start_date: "2027-01-01",
    end_date: "2027-01-03",
    affected_party: "Bưu cục: SPX, Grab Express, Ahamove, Green SM (01/01); Be Delivery (01–03/01)",
    operational_notes:
      "SPX Instant hạn chế nhân sự cả 3 ngày. GHN, Viettel Post, BEST hạn chế ngày 01/01. Vietnam Post bình thường. Đơn có hạn chót vào ngày bưu cục nghỉ mà bị ảnh hưởng nhãn/tạ thì gửi khiếu nại.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-khieu-nai-hoan",
    title: "Hạn khiếu nại hàng hoàn / quyết định hoàn tiền",
    short_title: "Hạn khiếu nại hàng hoàn",
    day_labels: { "2027-01-02": "23h hạn khiếu nại hoàn" },
    countdown: { title: "Hạn khiếu nại hàng hoàn", detail: "Trước 23h 02/01/2027" },
    event_type: "processing_deadline",
    start_date: "2027-01-02",
    end_date: null,
    affected_party: "Nhà bán Shopee",
    operational_notes: "Khiếu nại hàng hoàn hoặc quyết định hoàn tiền của Shopee trước 23h ngày 02/01/2027.",
    uncertainty_notes: [
      "Bản tin ghi thêm mốc 30/12/2026 ở cột \"Thời gian Người mua được Trả hàng/Hoàn tiền\", chưa rõ áp dụng cho trường hợp nào.",
    ],
    verification_status: "verified",
  }),
  tet({
    id: "tet27-spx-tro-lai",
    title: "SPX lấy/giao hàng trở lại",
    short_title: "SPX chạy lại",
    event_type: "resume",
    start_date: "2027-01-02",
    end_date: null,
    affected_party: "SPX",
    operational_notes: "Ngày 02/01 các ĐVVC lấy/giao/trả hàng bình thường, riêng Green SM còn hạn chế nhân sự.",
    uncertainty_notes: [],
    verification_status: "verified",
  }),
];

const TET_ID = "shopee-tet-duong-lich-2027";
const tetTable = { policy_id: TET_ID, platform: "shopee", source_url: TET_DL_2027 } as const;

// Đọc từng ô từ ảnh bản tin (đối chiếu lại ngày 22/12/2026). Ô đỏ = nghỉ, (*) = hạn chế, ô trống = bình thường.
export const CARRIER_SCHEDULES: CarrierSchedule[] = [
  {
    ...tetTable,
    id: "tet27-lay-giao-tra",
    title: "Lịch lấy/giao/trả hàng của đơn vị vận chuyển",
    section: 1,
    kind: "pickup_delivery",
    dates: ["2027-01-01", "2027-01-02"],
    rows: [
      { carrier: "SPX", cells: ["off", "normal"] },
      { carrier: "Giao Hàng Nhanh", cells: ["limited", "normal"] },
      { carrier: "Viettel Post", cells: ["limited", "normal"], cell_notes: { "2027-01-01": "không trả hàng" } },
      { carrier: "Vietnam Post", cells: ["normal", "normal"] },
      { carrier: "BEST Express", cells: ["limited", "normal"] },
      { carrier: "Grab Express", cells: ["normal", "normal"] },
      { carrier: "SPX Instant", cells: ["normal", "normal"] },
      { carrier: "Be Delivery", cells: ["normal", "normal"] },
      { carrier: "Ahamove", cells: ["normal", "normal"] },
      { carrier: "Green SM", cells: ["limited", "limited"] },
    ],
    notes: [
      "Ngày hãng nghỉ, Shopee không phân bổ đơn mới cho hãng đó và tự gia hạn đơn có hạn chót rơi vào ngày này.",
    ],
  },
  {
    ...tetTable,
    id: "tet27-lich-buu-cuc",
    title: "Lịch hoạt động của bưu cục",
    section: 2,
    kind: "post_office",
    dates: ["2027-01-01", "2027-01-02", "2027-01-03"],
    rows: [
      { carrier: "SPX", cells: ["off", "normal", "normal"] },
      { carrier: "Giao Hàng Nhanh", cells: ["limited", "normal", "normal"] },
      { carrier: "Viettel Post", cells: ["limited", "normal", "normal"] },
      { carrier: "Vietnam Post", cells: ["normal", "normal", "normal"] },
      { carrier: "BEST Express", cells: ["limited", "normal", "normal"] },
      { carrier: "Grab Express", cells: ["off", "normal", "normal"] },
      { carrier: "SPX Instant", cells: ["limited", "limited", "limited"] },
      { carrier: "Be Delivery", cells: ["off", "off", "off"] },
      { carrier: "Ahamove", cells: ["off", "normal", "normal"] },
      { carrier: "Green SM", cells: ["off", "limited", "normal"] },
    ],
    notes: ["Bưu cục nghỉ mà đơn có hạn chót vào ngày đó và ảnh hưởng nhãn/tạ: người bán gửi khiếu nại."],
  },
];

/** "Cần nhớ cho kho": tóm tắt từ phần Ảnh hưởng vận hành và các bảng của bài đã duyệt. */
export const REMINDERS: Record<string, string[]> = {
  [TET_ID]: [
    "01/01: không giao đơn cho SPX",
    "02/01: bàn giao dồn đơn kênh Nhanh (đơn từ 14h 31/12 và cả ngày 01/01)",
    "Be Delivery: bưu cục nghỉ 01–03/01",
    "Khiếu nại hàng hoàn trước 23h 02/01",
  ],
};

const HANDOVER_COLUMNS = [
  "Bàn giao để không trễ hạn",
  "Nhấn chuẩn bị hàng để không bị hủy",
  "Bàn giao để không bị hủy",
];

const HANDOVER_SHORT = ["Không trễ hạn", "Nhấn chuẩn bị", "Không bị hủy"];

export const DEADLINE_TABLES: DeadlineTable[] = [
  {
    ...tetTable,
    id: "tet27-han-nhanh",
    title: "Hạn bàn giao: kênh Nhanh, tủ nhận hàng, điểm nhận hàng",
    section: 3,
    columns: HANDOVER_COLUMNS,
    short_columns: HANDOVER_SHORT,
    holiday: "2027-01-01",
    rows: [
      { order_date: "2026-12-30", order_time: "Trước 14h", deadlines: ["2026-12-30", "2027-01-02", "2027-01-03"] },
      { order_date: "2026-12-30", order_time: "Từ 14h", deadlines: ["2026-12-31", "2027-01-02", "2027-01-03"] },
      { order_date: "2026-12-31", order_time: "Trước 14h", deadlines: ["2026-12-31", "2027-01-02", "2027-01-03"] },
      { order_date: "2026-12-31", order_time: "Từ 14h", deadlines: ["2027-01-02", "2027-01-04", "2027-01-05"] },
      { order_date: "2027-01-01", order_time: "Cả ngày", deadlines: ["2027-01-02", "2027-01-05", "2027-01-06"] },
    ],
  },
  {
    ...tetTable,
    id: "tet27-han-cong-kenh",
    title: "Hạn bàn giao: kênh Hàng cồng kềnh",
    section: 4,
    columns: HANDOVER_COLUMNS,
    short_columns: HANDOVER_SHORT,
    holiday: "2027-01-01",
    rows: [
      { order_date: "2026-12-29", order_time: "Trước 14h", deadlines: ["2026-12-31", "2027-01-02", "2027-01-04"] },
      { order_date: "2026-12-29", order_time: "Từ 14h", deadlines: ["2027-01-02", "2027-01-02", "2027-01-04"] },
      { order_date: "2026-12-30", order_time: "Cả ngày", deadlines: ["2027-01-02", "2027-01-04", "2027-01-06"] },
      { order_date: "2026-12-31", order_time: "Trước 14h", deadlines: ["2027-01-04", "2027-01-05", "2027-01-07"] },
      { order_date: "2026-12-31", order_time: "Từ 14h", deadlines: ["2027-01-05", "2027-01-05", "2027-01-07"] },
      { order_date: "2027-01-01", order_time: "Cả ngày", deadlines: ["2027-01-05", "2027-01-05", "2027-01-08"] },
    ],
  },
  {
    ...tetTable,
    id: "tet27-han-tu-van-chuyen",
    title: "Hạn bàn giao: kênh Người bán tự vận chuyển",
    section: 5,
    columns: HANDOVER_COLUMNS,
    short_columns: HANDOVER_SHORT,
    holiday: "2027-01-01",
    rows: [
      { order_date: "2026-12-28", order_time: null, deadlines: ["2026-12-30", "2026-12-30", "2027-01-02"] },
      { order_date: "2026-12-29", order_time: null, deadlines: ["2026-12-31", "2026-12-31", "2027-01-02"] },
      { order_date: "2026-12-30", order_time: null, deadlines: ["2027-01-02", "2027-01-02", "2027-01-04"] },
      { order_date: "2026-12-31", order_time: null, deadlines: ["2027-01-04", "2027-01-04", "2027-01-06"] },
      { order_date: "2027-01-01", order_time: null, deadlines: ["2027-01-04", "2027-01-04", "2027-01-06"] },
    ],
  },
  {
    ...tetTable,
    id: "tet27-han-giao-nhanh",
    title: "Hạn bàn giao để được tính \"Giao hàng nhanh\"",
    section: 7,
    columns: ["Hạn bàn giao"],
    short_columns: ["Hạn bàn giao"],
    holiday: "2027-01-01",
    rows: [
      { order_date: "2026-12-31", order_time: "Trước 18h", deadlines: ["2026-12-31T23:59"] },
      { order_date: "2026-12-31", order_time: "Từ 18h", deadlines: ["2027-01-02T11:59"] },
      { order_date: "2027-01-01", order_time: "Cả ngày", deadlines: ["2027-01-02T23:59"] },
    ],
  },
];

export const CHANGES: ChangeRecord[] = [];
