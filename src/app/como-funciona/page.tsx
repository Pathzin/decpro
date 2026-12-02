import type { Metadata } from "next";
import { HomeHeader } from "@/components/home/header";
import { HowItWorksGuide } from "@/components/home/how-it-works";
import { LandingFooter } from "@/components/landing/footer";
import { publicMetadata } from "@/lib/growth/seo";
import { siteOrigin } from "@/lib/public-data";
import home from "@/components/home/home.module.css";
import styles from "../landing.module.css";

export const metadata: Metadata = publicMetadata(siteOrigin(), "/como-funciona", "Como funciona o Romam | Do cadastro ao seu evento", "Saiba como criar sua conta, encontrar profissionais, comparar propostas e organizar seu evento no Romam.", { image: "/images/landing/garden-ceremony.webp", imageAlt: "Cerimônia ao ar livre" });

export default async function HowItWorksPage() {
  return <div className={home.home}>
    <a href="#conteudo" className={styles.skipLink}>Ir para o conteúdo</a>
    <HomeHeader/>
    <main id="conteudo"><HowItWorksGuide/></main>
    <LandingFooter closing={false}/>
  </div>;
}
