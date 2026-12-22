"use client";

// Khung trang, theo kiểu web Kho HN: nút tròn "Về Kho HN" góc phải trên,
// menu là một hàng nút tròn (xuống dòng trên điện thoại), nút "Giao diện" sáng/tối.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "./ui";

const NAV = [
  { href: "/", label: "Tổng quan" },
  { href: "/shopee", label: "Shopee" },
  { href: "/tiktok-shop", label: "TikTok Shop" },
  { href: "/lich-van-hanh", label: "Lịch vận hành" },
  { href: "/lich-su", label: "Lịch sử" },
  { href: "/tra-cuu", label: "Tra cứu" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/thong-bao");
  return pathname === href || pathname.startsWith(`${href}/`);
}

const pill =
  "inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3.5 py-[7px] text-sm font-bold text-[var(--ink)] hover:border-[var(--today)]";

// Về trang Kho HN (ngoài khu vực /soc nên dùng thẻ <a> thường, không dùng Link vì Link tự thêm /soc).
function BackToKho() {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/" className={pill}>
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
      Về Kho HN
    </a>
  );
}

type Theme = "auto" | "light" | "dark";
const THEME_NAME: Record<Theme, string> = {
  auto: "Giao diện: theo máy",
  light: "Giao diện: sáng ☀",
  dark: "Giao diện: tối ☾",
};
const THEME_NEXT: Record<Theme, Theme> = { auto: "light", light: "dark", dark: "auto" };

function readTheme(): Theme {
  try {
    const t = localStorage.getItem("kho-theme");
    return t === "light" || t === "dark" ? t : "auto";
  } catch {
    return "auto";
  }
}

// Giống nút "Giao diện" của Kho HN: theo máy → sáng → tối, lưu chung khóa "kho-theme".
const THEME_EVENT = "kho-theme-change";
function subscribeTheme(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(THEME_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(THEME_EVENT, cb);
  };
}

function ThemeButton() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "auto" as Theme);
  const next = () => {
    const t = THEME_NEXT[readTheme()];
    try {
      if (t === "auto") localStorage.removeItem("kho-theme");
      else localStorage.setItem("kho-theme", t);
    } catch {}
    if (t === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  return (
    <button
      type="button"
      onClick={next}
      title="Bấm để đổi: theo máy → sáng → tối"
      aria-label="Đổi giao diện sáng hoặc tối"
      className="ml-auto rounded-full border border-[var(--line)] bg-[var(--paper)] px-3.5 py-1.5 text-[13px] font-bold text-[var(--muted)] hover:border-[var(--lav-2)] hover:text-[var(--lav-ink)]"
    >
      {THEME_NAME[theme]}
    </button>
  );
}

function NavTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-2 print:hidden">
      {NAV.map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-full px-[18px] py-2 text-[15px] font-extrabold shadow-[var(--shadow)] transition-colors max-sm:px-3.5 max-sm:py-[7px] max-sm:text-[13.5px]",
              active
                ? "bg-[var(--lav-ink)] text-[var(--on-strong)]"
                : "bg-[var(--paper)] text-[var(--lav-ink)] hover:bg-[var(--lav)]",
            )}
          >
            {label}
          </Link>
        );
      })}
      <ThemeButton />
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen px-4 pb-10 pt-5 print:min-h-0 print:p-0">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-4 print:block print:max-w-none">
        <header className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          <span className="mr-auto text-sm font-bold text-[var(--muted)]">📣 Seller Operation Center</span>
          <BackToKho />
        </header>
        <NavTabs />
        <main className="pt-1 print:p-0">{children}</main>
        <footer className="pt-4 print:hidden text-xs leading-relaxed text-[var(--muted)]">
          Theo dõi thông báo công khai của Shopee và TikTok Shop Việt Nam. Mọi nội dung đều được người dùng duyệt
          trước khi công bố.
        </footer>
      </div>
    </div>
  );
}
