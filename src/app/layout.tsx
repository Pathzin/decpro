import type { Metadata, Viewport } from "next";
import { PWAInstall } from "@/components/growth/pwa";
import { Google_Sans_Flex, Rufina } from "next/font/google";
import "./globals.css";
import { siteOrigin } from "@/lib/public-data";
const sans = Google_Sans_Flex({ variable: "--font-interface", subsets: ["latin"], display: "swap", adjustFontFallback: false });
const serif = Rufina({ variable: "--font-display", subsets: ["latin"], weight: ["400", "700"], display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  robots: {index:false,follow:false},
  title: "DecPro | Gestão de eventos",
  description: "Seu espaço de gestão para decorar histórias inesquecíveis.",
};
// Request-specific CSP nonces cannot be embedded in build-time HTML.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#F8F4ED", interactiveWidget:"resizes-content" };
export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="pt-BR" className={`${sans.variable} ${serif.variable}`}><body>{children}<PWAInstall/></body></html>;
}
