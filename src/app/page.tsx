import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { siteOrigin } from "@/lib/public-data";
import { publicMetadata } from "@/lib/growth/seo";
import { serializeSchema } from "@/lib/growth/links";
import { LandingFooter } from "@/components/landing/footer";
import { LandingSearch } from "@/components/landing/search";
import { LandingSearchResults } from "@/components/landing/search-results";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { findLandingCategories, resolveLandingRegion, type LandingCity } from "@/components/landing/catalog";
import { HomeHeader } from "@/components/home/header";
import { HomeHero, HomeCategories, HomeSuppliers, HomeEcosystem, HomeInspiration, HomeSteps, HomeForProfessionals, HomeFaq, homeCategories, homeFaq } from "@/components/home/sections";
import { HomePanel } from "@/components/home/panel-showcase";
import { HomeApp } from "@/components/home/app-download";
import { RevealOnScroll } from "@/components/home/reveal";
import home from "@/components/home/home.module.css";
import type { Search } from "@/lib/marketplace/data";
import cities from "../../public/data/landing-cities.json";
import styles from "./landing.module.css";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const search = await searchParams;
  return publicMetadata(siteOrigin(), "/", "Romam | Os melhores fornecedores para o seu evento", "Encontre fornecedores, conheça seus trabalhos e organize cada detalhe do seu evento no Romam.", { index: Object.keys(search).length === 0, image: "/images/landing/garden-ceremony.webp", imageAlt: "Cerimônia ao ar livre — Romam" });
}

const searchSkin = { form: home.search, field: home.searchField, caption: home.searchCaption, submit: home.searchSubmit, feedback: home.searchFeedback };

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams, categories = await loadLandingCatalog();
  const value = (key: string) => typeof search[key] === "string" ? search[key].slice(0, 110) : "";
  const service = value("service"), city = value("city"), state = value("state");
  const region = city && state ? resolveLandingRegion(`${city} - ${state}`, cities as LandingCity[]) : null;
  const matches = service ? findLandingCategories(service, categories) : [];
  const navCategories = homeCategories(categories, region).map(({ label, href, photo }) => ({ label, href, photo }));
  const origin = siteOrigin(), nonce = (await headers()).get("x-nonce") || undefined;
  return <div className={`${home.home}`} data-reveal-root>
    <RevealOnScroll/>
    <a href="#conteudo" className={styles.skipLink}>Ir para o conteúdo</a>
    <HomeHeader categories={navCategories}/>
    <main id="conteudo">
      <HomeHero search={<LandingSearch key={`${service}:${region?.city}:${region?.state}`} categories={categories} initialService={service} initialLocation={region ? `${region.city} - ${region.state}` : value("location")} skin={searchSkin}/>}/>
      {region && !service && <p className={home.notice} role="status">Escolha uma categoria abaixo para encontrar profissionais que atendem {region.city} – {region.state}.</p>}
      {region && matches.length > 0 && matches.length <= 2 && <Suspense fallback={<p className={home.notice} role="status">Consultando perfis públicos…</p>}><LandingSearchResults categories={matches} region={region}/></Suspense>}
      {region && matches.length > 2 && <p className={home.notice} id="resultados" role="status">Escolha um serviço mais específico na busca para consultar os perfis públicos.</p>}
      <HomeCategories categories={categories} region={region}/>
      <HomeSuppliers/>
      <HomeSteps/>
      <HomePanel/>
      <HomeApp/>
      <HomeInspiration categories={categories}/>
      <HomeEcosystem/>
      <HomeForProfessionals/>
      <HomeFaq/>
    </main>
    <LandingFooter/>
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeSchema({ "@context": "https://schema.org", "@type": "WebSite", name: "Romam", url: origin, inLanguage: "pt-BR" }) }}/>
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeSchema({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: homeFaq.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) }) }}/>
  </div>;
}
