import type { Metadata, Viewport } from "next";
import { PWAInstall } from "@/components/growth/pwa";
import { Cormorant_Garamond, Geist, Geist_Mono, Libre_Baskerville } from "next/font/google";
import "./globals.css";
import { siteOrigin } from "@/lib/public-data";
// Romam identity: Geist for every surface (public site and panels), Geist
// Mono for figures and data. --font-display / --font-home alias Geist in tokens.css.
const sans = Geist({ variable: "--font-interface", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-home-mono", subsets: ["latin"], display: "swap" });
// Editorial serif for the home headline, in the spirit of the Romam logotype.
const serif = Cormorant_Garamond({ variable: "--font-serif", subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap" });
// Footer wordmark (outlined ROMAM), the typeface chosen by the brand owner.
const wordmark = Libre_Baskerville({ variable: "--font-wordmark", subsets: ["latin"], weight: ["400"], display: "swap" });
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  robots: {index:false,follow:false},
  title: "Romam | Gestão de eventos",
  description: "Seu espaço de gestão para decorar histórias inesquecíveis.",
};
// Request-specific CSP nonces cannot be embedded in build-time HTML.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#FFFFFF", interactiveWidget:"resizes-content" };
export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="pt-BR" className={`${sans.variable} ${mono.variable} ${serif.variable} ${wordmark.variable}`}><body>{children}<PWAInstall/></body></html>;
}
