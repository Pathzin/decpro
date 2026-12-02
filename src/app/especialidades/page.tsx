import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { siteOrigin } from "@/lib/public-data";
import { publicMetadata } from "@/lib/growth/seo";
import type { Search } from "@/lib/marketplace/data";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { resolveLandingRegion, type LandingCity } from "@/components/landing/catalog";
import { categorySpecialties } from "@/components/landing/category-visuals";
import { LandingFooter } from "@/components/landing/footer";
import { CityInput } from "@/components/landing/city-input";
import { HomeHeader } from "@/components/home/header";
import { Arrow } from "@/components/home/icons";
import { Icon } from "@/components/icon";
import home from "@/components/home/home.module.css";
import styles from "@/app/landing.module.css";
import s from "./page.module.css";
import cities from "../../../public/data/landing-cities.json";

export const metadata: Metadata = publicMetadata(siteOrigin(), "/especialidades", "Todas as especialidades para eventos | Romam", "Decoração, buffet, fotografia, música, espaços, segurança, locações e muito mais. Escolha a especialidade e veja os profissionais que atendem na sua cidade.", { image: "/images/home/decoration.webp", imageAlt: "Mesa de recepção decorada com flores e velas" });

export default async function SpecialtiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams, categories = await loadLandingCatalog();
  const text = (key: string) => typeof search[key] === "string" ? search[key].slice(0, 110) : "";
  // Optional city: when set here (or by the portal/home), every category opens already filtered by it.
  const typed = text("local") || (text("city") && text("state") ? `${text("city")} - ${text("state")}` : "");
  const region = typed ? resolveLandingRegion(typed, cities as LandingCity[]) : null;
  const query = region ? `?${new URLSearchParams({ city: region.city, state: region.state })}` : "";
  const items = categorySpecialties(categories);
  return <div className={`${home.home} ${s.page}`}>
    <a href="#especialidades" className={styles.skipLink}>Ir para as especialidades</a>
    <HomeHeader/>
    <main id="conteudo">
      <section className={s.hero} aria-labelledby="specialties-title">
        <div className={`${home.container} ${s.heroInner}`}>
          <nav aria-label="Você está em" className={home.crumbs}><Link href="/">Início</Link><span aria-hidden="true">/</span><span aria-current="page">Especialidades</span></nav>
          <p className={s.badge}>{items.length} especialidades para o seu evento</p>
          <h1 id="specialties-title" className={s.title}>Tudo o que a sua festa precisa, <em>{region ? `em ${region.city}` : "em um só lugar"}</em>.</h1>
          <p className={s.lead}>Da decoração à segurança, do buffet ao carro dos noivos. Escolha uma especialidade e veja o portfólio de quem atende na sua região.</p>
          <form action="/especialidades#especialidades" className={s.search} role="search" aria-label="Cidade do evento (opcional)">
            <label className={s.searchField}><Icon name="pin"/><span className="sr-only">Cidade do evento (opcional)</span><CityInput defaultValue={region ? `${region.city} - ${region.state}` : text("local")}/></label>
            <button type="submit" className={home.button}>{region ? "Trocar cidade" : "Usar esta cidade"}<Arrow/></button>
          </form>
          {typed && !region
            ? <p className={home.searchFeedback} role="alert">Não encontramos essa cidade. Escolha uma opção da lista, por exemplo: Assis - SP.</p>
            : <p className={s.hint}>{region ? <>As especialidades abaixo já abrem com profissionais de <strong>{region.city} – {region.state}</strong>. <Link href="/especialidades">Remover cidade</Link></> : "Opcional: informe a cidade agora e cada especialidade já abre com quem atende por perto."}</p>}
        </div>
      </section>
      <section id="especialidades" className={`${home.section} ${s.catalog}`} aria-labelledby="catalog-title" tabIndex={-1}>
        <div className={home.container}>
          <h2 id="catalog-title" className={s.catalogTitle}>Escolha uma especialidade</h2>
          {items.length === 0
            ? <p className={home.lead} role="status">As especialidades estão sendo preparadas. Volte em instantes.</p>
            : <ul className={s.grid}>{items.map(item => <li key={item.key}>
              <Link href={`/especialidades/${item.key}${query}`} prefetch={false} className={s.card}>
                {item.image ? <Image src={item.image} alt="" fill sizes="(max-width: 560px) 50vw, (max-width: 1100px) 33vw, 300px" className={s.cardImage}/> : <span className={s.cardIcon} aria-hidden="true"><Icon name={item.icon}/></span>}
                <span className={s.cardName}>{item.label}</span>
                <span className={s.cardGo} aria-hidden="true"><Arrow/></span>
              </Link>
            </li>)}</ul>}
        </div>
      </section>
    </main>
    <LandingFooter/>
  </div>;
}
