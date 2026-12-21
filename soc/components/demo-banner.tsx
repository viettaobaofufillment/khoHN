import { TriangleExclamationPoint } from "lucide-react";
import { formatDate } from "@/lib/format";

/** Dải cảnh báo luôn hiện trên mọi trang khi website còn dùng dữ liệu minh họa. */
export function DemoBanner({ referenceDate }: { referenceDate: string }) {
  return (
    <div
      role="note"
      data-testid="demo-banner"
      className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-amber-950 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2 text-sm">
        <TriangleExclamationPoint className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          <strong>DỮ LIỆU MINH HỌA, KHÔNG PHẢI THÔNG BÁO THẬT.</strong>{" "}
          <span className="text-amber-900">
            Website đang ở Giai đoạn 1 (giao diện), chưa kết nối nguồn dữ liệu thật. Mốc &quot;hôm nay&quot; giả
            định: {formatDate(referenceDate)}.
          </span>
        </p>
      </div>
    </div>
  );
}
