import type { Metadata, Viewport } from "next";
import { PWAInstall } from "@/components/growth/pwa";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { siteOrigin } from "@/lib/public-data";
// DecPro identity: Geist for every surface (public site and panels), Geist
// Mono for figures and data. --font-display / --font-home alias Geist in tokens.css.
const sans = Geist({ variable: "--font-interface", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-home-mono", subsets: ["latin"], display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  robots: {index:false,follow:false},
  title: "DecPro | Gestão de eventos",
  description: "Seu espaço de gestão para decorar histórias inesquecíveis.",
};
// Request-specific CSP nonces cannot be embedded in build-time HTML.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#FFFFFF", interactiveWidget:"resizes-content" };
export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="pt-BR" className={`${sans.variable} ${mono.variable}`}><body>{children}<PWAInstall/></body></html>;
}
