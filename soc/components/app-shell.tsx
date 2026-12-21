"use client";

// Khung trang: thanh điều hướng bên trái (máy tính) / menu trượt (điện thoại).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  FileClock,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import { cn } from "./ui";

const NAV = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/shopee", label: "Shopee", icon: ShoppingBag },
  { href: "/tiktok-shop", label: "TikTok Shop", icon: Store },
  { href: "/lich-van-hanh", label: "Lịch vận hành", icon: CalendarDays },
  { href: "/phe-duyet", label: "Trung tâm phê duyệt", icon: ClipboardCheck, admin: true },
  { href: "/lich-su", label: "Lịch sử thay đổi", icon: FileClock },
  { href: "/tra-cuu", label: "Tra cứu", icon: Search },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/thong-bao");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pendingCount, onNavigate }: { pendingCount: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon, admin }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-teal-700 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span className="flex-1">{label}</span>
            {admin && pendingCount > 0 && (
              <span
                className={cn(
                  "rounded-full px-2 text-xs font-semibold",
                  active ? "bg-white/20 text-white" : "bg-amber-400 text-slate-900",
                )}
                title="Số phiếu đang chờ xử lý"
              >
                {pendingCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

// Về trang Kho HN (ngoài khu vực /soc nên dùng thẻ <a> thường, không dùng Link vì Link tự thêm /soc).
function BackToKho() {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a
      href="/"
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 ring-1 ring-slate-700 hover:bg-slate-800 hover:text-white"
    >
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
      Về Kho HN
    </a>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-[11px] font-bold tracking-tight text-slate-950">
        SOC
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold text-white">Seller Operation</span>
        <span className="block text-xs text-slate-400">Center</span>
      </span>
    </Link>
  );
}

export function AppShell({
  children,
  banner,
  pendingCount,
}: {
  children: ReactNode;
  banner: ReactNode;
  pendingCount: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Thanh bên cho máy tính */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 px-4 py-5 lg:flex">
        <Brand />
        <div className="mt-8 flex-1">
          <NavLinks pendingCount={pendingCount} />
        </div>
        <BackToKho />
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Theo dõi thông báo công khai của Shopee và TikTok Shop Việt Nam. Mọi nội dung đều được người duyệt
          trước khi công bố.
        </p>
      </aside>

      {/* Thanh trên cho điện thoại */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-slate-200 hover:bg-slate-800"
          aria-label="Mở menu"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Menu trượt cho điện thoại */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/50"
            aria-label="Đóng menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-slate-900 px-4 py-5">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-slate-300 hover:bg-slate-800"
                aria-label="Đóng menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-6">
              <NavLinks pendingCount={pendingCount} onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-6">
              <BackToKho />
            </div>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        {banner}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
