import type { Metadata } from "next";
import { PlatformPage } from "@/components/platform-page";

export const metadata: Metadata = { title: "TikTok Shop" };

export default function TikTokShopPage() {
  return <PlatformPage platform="tiktok" />;
}
