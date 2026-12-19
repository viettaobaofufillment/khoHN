import type { Metadata } from "next";
import { PlatformPage } from "@/components/platform-page";

export const metadata: Metadata = { title: "Shopee" };

export default function ShopeePage() {
  return <PlatformPage platform="shopee" />;
}
