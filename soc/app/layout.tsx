import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { DemoBanner } from "@/components/demo-banner";
import { getDashboardStats, IS_DEMO_DATA, today } from "@/lib/data";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Seller Operation Center",
    template: "%s · Seller Operation Center",
  },
  description:
    "Theo dõi thông báo, chính sách nhà bán và lịch vận hành của Shopee và TikTok Shop Việt Nam. Nội dung được người duyệt trước khi công bố.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const { pendingReview } = getDashboardStats();
  return (
    <html lang="vi" className={beVietnam.variable}>
      <body>
        <AppShell
          pendingCount={pendingReview}
          banner={IS_DEMO_DATA ? <DemoBanner referenceDate={today()} /> : null}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
