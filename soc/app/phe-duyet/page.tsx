import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Duyệt thông báo" };

// Trang cũ được giữ lại để link đã lưu không bị lỗi. Việc duyệt diễn ra trong chat, không có thao tác trên web.
export default function ApprovalPage() {
  return (
    <>
      <PageHeader
        title="Duyệt thông báo"
        description="Website không có tài khoản hay quyền quản trị. Thông báo mới được duyệt trong chat trước khi đưa lên đây."
        icon={<ClipboardCheck className="h-5 w-5" />}
      />
      <Card className="space-y-2 p-5 text-sm leading-relaxed text-slate-700">
        <p>
          Quy trình: người dùng gửi link hoặc ảnh chụp thông báo (hoặc Claude báo tin mới từ Google Alerts). Claude
          tóm tắt và ghi rõ những điểm chưa xác minh. Người dùng đồng ý trong chat thì Claude mới đưa bài lên website.
        </p>
        <p>AI không tự công bố. Thông tin nguồn không ghi rõ được để là &quot;Chưa xác minh&quot;.</p>
      </Card>
    </>
  );
}
