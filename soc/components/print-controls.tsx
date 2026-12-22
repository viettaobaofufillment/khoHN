"use client";

import { Printer } from "lucide-react";
import { formatDate } from "@/lib/format";
import { useToday } from "./effect-badge";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2 text-sm font-extrabold text-white hover:brightness-110"
    >
      <Printer className="h-4 w-4" aria-hidden />
      In hoặc lưu PDF
    </button>
  );
}

/** Ngày in lấy theo ngày mở trang. */
export function PrintDate() {
  const today = useToday();
  return <>{today ? `In ngày ${formatDate(today)}` : ""}</>;
}
