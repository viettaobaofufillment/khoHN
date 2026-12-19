import type { Metadata } from "next";
import { Search } from "lucide-react";
import { SearchPanel } from "@/components/search-panel";
import { PageHeader } from "@/components/ui";
import { getPolicies } from "@/lib/data";

export const metadata: Metadata = { title: "Tra cứu" };

export default function SearchPage() {
  return (
    <>
      <PageHeader
        title="Tra cứu"
        description="Tìm thông tin đã duyệt theo từ khóa, nền tảng, danh mục, ngày và trạng thái. Có thể gõ không dấu."
        icon={<Search className="h-5 w-5" />}
      />
      <SearchPanel policies={getPolicies({ includeInactive: true })} />
    </>
  );
}
