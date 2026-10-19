import type { Metadata } from "next";
import { Suspense } from "react";
import { LandingHeader } from "@/components/landing/header";
import { HeroSection, FeaturedCategories, Inspiration, LandingFooter } from "@/components/landing/sections";
import { ClientResources } from "@/components/landing/client-resources";
import { LandingFeatureStrip, EventJourneys, Differentials, LandingClosing } from "@/components/landing/editorial";
import { FeaturedProviders } from "@/components/landing/featured-providers";
import { categoryVisuals } from "@/components/landing/category-visuals";
import { LandingSearch } from "@/components/landing/search";
import { LandingSearchResults } from "@/components/landing/search-results";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { findLandingCategories, landingCategoryHref, resolveLandingRegion, type LandingCity } from "@/components/landing/catalog";
import type { Search } from "@/lib/marketplace/data";
import cities from "../../public/data/landing-cities.json";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
  title: "DecPro | Os melhores fornecedores para o seu evento",
  description: "Encontre fornecedores, conheça seus trabalhos e organize cada detalhe do seu evento no DecPro.",
};

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams, categories = await loadLandingCatalog();
  const value = (key: string) => typeof search[key] === "string" ? search[key].slice(0, 110) : "";
  const service = value("service"), city = value("city"), state = value("state");
  const region = city && state ? resolveLandingRegion(`${city} - ${state}`, cities as LandingCity[]) : null;
  const matches = service ? findLandingCategories(service, categories) : [];
  const categoryKeys = categoryVisuals.filter(group => categories.some(category => category.active && group.ids.includes(category.id))).map(group => group.key);
  const href = (key: string) => landingCategoryHref(key, categories, region);
  return <div className={styles.landing}>
    <LandingHeader/>
    <main id="conteudo">
      <HeroSection categories={categories} region={region} categoryKeys={categoryKeys} categoryHref={href} search={<LandingSearch key={`${service}:${region?.city}:${region?.state}`} categories={categories} initialService={service} initialLocation={region ? `${region.city} - ${region.state}` : value("location")}/>}/>
      {region && !service && <p className={`${styles.container} ${styles.regionSelection}`} role="status">Escolha uma categoria abaixo para encontrar profissionais que atendem {region.city} – {region.state}.</p>}
      <LandingFeatureStrip>
      <FeaturedCategories compact categories={categories} region={region} categoryKeys={categoryKeys} categoryHref={href}/>
      {region && matches.length > 0 && matches.length <= 2 && <Suspense fallback={<p className={`${styles.container} ${styles.resultsLoading}`} role="status">Consultando perfis públicos…</p>}><LandingSearchResults categories={matches} region={region}/></Suspense>}
      {region && matches.length > 2 && <p className={`${styles.container} ${styles.regionSelection}`} id="resultados" role="status">Escolha um serviço mais específico na busca para consultar os perfis públicos.</p>}
      <Inspiration compact/>
      </LandingFeatureStrip>
      <FeaturedProviders/>
      <EventJourneys/>
      <Differentials/>
      <ClientResources showShortcuts={false} categories={categories} region={region} category={matches[0]}/>
      <LandingClosing/>
    </main>
    <LandingFooter/>
  </div>;
}
