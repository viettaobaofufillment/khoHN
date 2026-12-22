"use client";

// Phần thân của trang chi tiết: các mục thu gọn được và mục lục.
// Máy tính: mục lục đứng yên bên phải. Điện thoại: mục lục thu gọn nằm trên các mục.
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, CircleExclamationPoint } from "lucide-react";
import { Card, SourceLink, cn } from "./ui";

export interface SectionItem {
  id: string;
  title: string;
  /** Tên gọn trong mục lục. */
  short: string;
  body: ReactNode;
}

export const UNCERTAINTY_ID = "chua-xac-minh";
const OPEN_FIRST = 3;

export function PolicySections({
  items,
  uncertaintyCount,
  sourceUrl,
  top,
  bottom,
}: {
  items: SectionItem[];
  uncertaintyCount: number;
  sourceUrl: string;
  top: ReactNode;
  bottom: ReactNode;
}) {
  const [open, setOpen] = useState<string[]>(items.slice(0, OPEN_FIRST).map((i) => i.id));
  const [active, setActive] = useState<string | null>(null);
  const allOpen = open.length === items.length;
  const show = (id: string) => setOpen((o) => (o.includes(id) || !items.some((i) => i.id === id) ? o : [...o, id]));

  useEffect(() => {
    const ids = [...items.map((i) => i.id), UNCERTAINTY_ID];
    // Mở link có sẵn #muc-5 thì mục 5 tự mở ra.
    const onHash = () => {
      const id = window.location.hash.slice(1);
      setOpen((o) => (items.some((i) => i.id === id) && !o.includes(id) ? [...o, id] : o));
    };
    // Mục đang đọc: mục cuối cùng có tiêu đề đã lên tới phần trên màn hình.
    const onScroll = () => {
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 140);
      setActive(passed.at(-1) ?? null);
    };
    const frame = requestAnimationFrame(() => {
      onHash();
      onScroll();
    });
    window.addEventListener("hashchange", onHash);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("scroll", onScroll);
    };
  }, [items]);

  const toc = (
    <>
      <ol className="space-y-0.5 text-sm font-semibold">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              onClick={() => show(i.id)}
              aria-current={active === i.id ? "location" : undefined}
              className={cn(
                "block rounded-full px-3 py-1.5 hover:bg-teal-50 hover:text-teal-700",
                active === i.id ? "bg-teal-50 text-teal-700" : "text-slate-600",
              )}
            >
              {i.short}
            </a>
          </li>
        ))}
        {uncertaintyCount > 0 && (
          <li>
            <a
              href={`#${UNCERTAINTY_ID}`}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-amber-700 hover:bg-amber-50",
                active === UNCERTAINTY_ID && "bg-amber-50",
              )}
            >
              <CircleExclamationPoint className="h-4 w-4" aria-hidden />
              Chưa xác minh ({uncertaintyCount})
            </a>
          </li>
        )}
      </ol>
      <div className="px-3 pt-3">
        <SourceLink url={sourceUrl} label="Mở bài gốc" />
      </div>
    </>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div className="min-w-0 space-y-4">
        {top}
        <Card className="lg:hidden">
          <details className="group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
              Trong bài này ({items.length} mục)
              <ChevronDown className="h-4 w-4 text-slate-500 transition group-open:rotate-180" aria-hidden />
            </summary>
            <nav aria-label="Trong bài này" className="mt-3">
              {toc}
            </nav>
          </details>
        </Card>
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-lg text-slate-900">Nội dung chi tiết</h2>
          <button
            type="button"
            onClick={() => setOpen(allOpen ? [] : items.map((i) => i.id))}
            className="rounded-full bg-teal-50 px-3.5 py-1.5 text-sm font-bold text-teal-700 hover:brightness-95"
          >
            {allOpen ? "Thu gọn tất cả" : "Mở tất cả"}
          </button>
        </div>
        {items.map((i) => {
          const isOpen = open.includes(i.id);
          return (
            <details
              key={i.id}
              id={i.id}
              open={isOpen}
              onToggle={(e) => {
                const now = e.currentTarget.open;
                setOpen((o) => (o.includes(i.id) === now ? o : now ? [...o, i.id] : o.filter((x) => x !== i.id)));
              }}
              className="scroll-mt-4 rounded-xl bg-white shadow-sm ring-1 ring-slate-200"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                <h3 className={cn("text-base", isOpen ? "text-slate-900" : "text-slate-600")}>{i.title}</h3>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500">
                  {isOpen ? "Thu gọn" : "Mở"}
                  <ChevronDown className={cn("h-4 w-4 transition", isOpen && "rotate-180")} aria-hidden />
                </span>
              </summary>
              <div className="px-4 pb-4 sm:px-5 sm:pb-5">{i.body}</div>
            </details>
          );
        })}
        {bottom}
      </div>
      <Card className="sticky top-4 px-2 py-4 max-lg:hidden">
        <p className="mb-2 px-3 text-xs font-bold uppercase tracking-wide text-slate-500">Trong bài này</p>
        <nav aria-label="Trong bài này">{toc}</nav>
      </Card>
    </div>
  );
}
