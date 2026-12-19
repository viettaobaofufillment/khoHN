import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { ApprovalCenter } from "@/components/approval-center";
import { PageHeader } from "@/components/ui";
import { getReviewQueue } from "@/lib/data";

export const metadata: Metadata = { title: "Trung tâm phê duyệt" };

export default function ApprovalPage() {
  return (
    <>
      <PageHeader
        title="Trung tâm phê duyệt"
        description="Mọi kết quả do AI phân tích đều nằm ở đây cho đến khi quản trị viên kiểm tra nguồn gốc và quyết định duyệt, sửa, yêu cầu kiểm tra lại hoặc từ chối."
        icon={<ClipboardCheck className="h-5 w-5" />}
      />
      <ApprovalCenter initialItems={getReviewQueue()} />
    </>
  );
}
