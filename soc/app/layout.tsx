import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

// Cùng phông chữ với web Kho HN.
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
});

const THEME_INIT =
  'try{var t=localStorage.getItem("kho-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(_){}';

export const metadata: Metadata = {
  title: {
    default: "Seller Operation Center",
    template: "%s · Seller Operation Center",
  },
  description:
    "Theo dõi thông báo, chính sách nhà bán và lịch vận hành của Shopee và TikTok Shop Việt Nam. Nội dung được người dùng duyệt trước khi công bố.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f6f3fa",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={nunito.variable} suppressHydrationWarning>
      <head>
        {/* Đặt sáng/tối trước khi vẽ trang, dùng chung lựa chọn "kho-theme" với web Kho HN. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <AppShell>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
