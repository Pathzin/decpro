import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteOrigin } from "@/lib/public-data";
import { publicMetadata } from "@/lib/growth/seo";
import { loadSpecialtyFeed } from "@/lib/growth/specialty-feed";
import { page as pageNumber, type Search } from "@/lib/marketplace/data";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { resolveLandingRegion, type LandingCity, type LandingRegion } from "@/components/landing/catalog";
import { CityInput } from "@/components/landing/city-input";
import { categorySpecialties, resolveSpecialty } from "@/components/landing/category-visuals";
import { LandingFooter } from "@/components/landing/footer";
import { fillHomeWithDemoProfiles, sampleProviders } from "@/components/landing/sample-providers";
import { HomeHeader } from "@/components/home/header";
import { homeCategories } from "@/components/home/sections";
import { PublicProviderCard } from "@/components/growth/public-provider";
import { CategoryStrip } from "@/components/growth/category-strip";
import { Arrow } from "@/components/home/icons";
import { Icon } from "@/components/icon";
import home from "@/components/home/home.module.css";
import growth from "@/components/growth/growth.module.css";
import styles from "@/app/landing.module.css";
import cities from "../../../../public/data/landing-cities.json";

type Props = { params: Promise<{ group: string }>; searchParams: Promise<Search> };

async function specialty(key: string) {
  const categories = await loadLandingCatalog(), found = resolveSpecialty(key, categories);
  if (!found) return null;
  // Home groups keep their curated photo and note; single categories use the catalog.
  const group = homeCategories(categories).find(entry => entry.key === key);
  const item = group ? { ...found, label: group.label, note: group.note, image: `/images/home/${group.photo}.webp`, alt: group.alt } : found;
  return { categories, item };
}

/** Optional "até R$" filter: whole reais, ignored when empty or invalid. */
function maxPrice(search: Search) {
  const value = typeof search.max === "string" ? Number(search.max.replace(/\D/g, "").slice(0, 9)) : 0;
  return value > 0 ? value : null;
}

function regionFrom(search: Search): { region: LandingRegion | null; invalid: boolean } {
  const text = (key: string) => typeof search[key] === "string" ? search[key].slice(0, 110) : "";
  const local = text("local"), city = text("city"), state = text("state");
  const value = local || (city && state ? `${city} - ${state}` : "");
  const region = value ? resolveLandingRegion(value, cities as LandingCity[]) : null;
  return { region, invalid: !!value && !region };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ group }, search] = await Promise.all([params, searchParams]), data = await specialty(group);
  if (!data) notFound();
  const { region } = regionFrom(search), where = region ? ` em ${region.city} – ${region.state}` : "";
  return publicMetadata(siteOrigin(), `/especialidades/${group}`, `${data.item.label}${where} para eventos | Romam`, `Veja profissionais de ${data.item.label.toLowerCase()}${where}, com portfólio, serviços e avaliações. Fale direto com quem vai fazer o seu evento.`, { index: Object.keys(search).length === 0, image: data.item.image || "/images/home/decoration.webp", imageAlt: data.item.alt });
}

export default async function SpecialtyPage({ params, searchParams }: Props) {
  const [{ group }, search] = await Promise.all([params, searchParams]), data = await specialty(group);
  if (!data) notFound();
  const { categories, item } = data;
  const active = categories.filter(category => item.ids.includes(category.id));
  const { region, invalid } = regionFrom(search), current = pageNumber(search), max = maxPrice(search);
  // The city only narrows the list: without it the feed shows the whole country.
  const feed = await loadSpecialtyFeed(item.ids, region, current);
  // Local development only: fictional, clearly labelled profiles fill the feed.
  const slugs = active.map(category => category.slug);
  const demos = fillHomeWithDemoProfiles && !feed.unavailable && current === 1 ? sampleProviders().filter(provider => slugs.includes(provider.category_slug)) : [];
  // shortcut: the price cap filters each loaded page (profiles without a price stay, as "sob consulta"); move it into decpro_public_discovery if pages start coming back sparse.
  const rows = [...feed.rows, ...demos].filter(provider => !max || provider.starting_price === null || provider.starting_price <= max);
  const filters = { ...(region ? { city: region.city, state: region.state } : {}), ...(max ? { max: String(max) } : {}) };
  const href = (key: string, extra: Record<string, string> = {}) => `/especialidades/${key}${Object.keys({ ...filters, ...extra }).length ? `?${new URLSearchParams({ ...filters, ...extra })}` : ""}`;
  const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const label = item.label.toLowerCase(), plural = (count: number) => `${count} ${count === 1 ? "profissional" : "profissionais"}`;
  const status = feed.unavailable ? null
    : max ? `${plural(rows.length)} de ${label} até ${money(max)}${region && feed.scope === "city" ? ` em ${region.city} – ${region.state}` : region && feed.scope === "state" ? ` em ${region.state}` : " em todo o Brasil"}`
    : !region ? (feed.total ? `${plural(feed.total)} de ${label} em todo o Brasil` : `Ainda não há perfis publicados de ${label}`)
    : feed.scope === "city" ? `${plural(feed.total)} de ${label} em ${region.city} – ${region.state}`
    : feed.scope === "state" ? `Ainda não há perfis de ${label} em ${region.city}. Veja quem atende em ${region.state}:`
    : feed.total ? `Ainda não há perfis de ${label} em ${region.city} nem em ${region.state}. Veja profissionais de todo o Brasil:`
    : `Ainda não há perfis publicados de ${label}`;

  return <div className={home.home}>
    <a href="#feed" className={styles.skipLink}>Ir para os profissionais</a>
    <HomeHeader/>
    <main id="conteudo">
      <section className={home.feedTop} aria-labelledby="feed-title">
        <div className={`${home.container} ${home.feedHead}`}>
          <div className={home.feedIntro}>
            <nav aria-label="Você está em" className={home.crumbs}><Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/especialidades">Especialidades</Link><span aria-hidden="true">/</span><span aria-current="page">{item.label}</span></nav>
            <h1 id="feed-title" className={home.feedTitle}>{item.label}{region && <em> em {region.city}</em>}</h1>
            <p className={home.heroText}>{item.note}. Filtre pela cidade do evento, compare os trabalhos e fale direto com o profissional.</p>
            <form action={`/especialidades/${group}`} className={home.feedFilters} role="search" aria-label={`Filtrar ${label} por cidade e valor`}>
              <label className={home.feedFilter}><span>Cidade do evento <small>(opcional)</small></span><span className={home.feedFilterInput}><Icon name="pin"/><CityInput defaultValue={region ? `${region.city} - ${region.state}` : typeof search.local === "string" ? search.local.slice(0, 110) : ""}/></span></label>
              <label className={home.feedFilter}><span>Valor máximo <small>(opcional)</small></span><span className={home.feedFilterInput}><span aria-hidden="true">R$</span><input name="max" inputMode="numeric" pattern="[0-9]*" maxLength={9} placeholder="Sem limite" defaultValue={max ? String(max) : ""} autoComplete="off"/></span></label>
              <button type="submit" className={home.button}>Ver profissionais<Arrow/></button>
            </form>
            {invalid && <p className={home.searchFeedback} role="alert">Não encontramos essa cidade. Escolha uma opção da lista, por exemplo: Assis - SP.</p>}
            {(region || max) && <Link href={`/especialidades/${group}`} className={home.link}>Limpar filtros<Arrow/></Link>}
          </div>
          {item.image
            ? <span className={`${home.photo} ${home.feedPhoto}`}><Image src={item.image} alt={item.alt} fill sizes="(max-width: 900px) 100vw, 40vw" preload/></span>
            : <span className={`${home.feedPhoto} ${home.categoryBlank}`} aria-hidden="true"><Icon name={item.icon}/></span>}
        </div>
        <div className={home.container}>
          <CategoryStrip label="Outras especialidades" items={[{ key: "todas", label: "Todas", href: `/especialidades${region ? `?${new URLSearchParams({ city: region.city, state: region.state })}` : ""}`, image: null, icon: "suppliers" }, ...categorySpecialties(categories).map(entry => ({ ...entry, href: href(entry.key), current: entry.key === group || (item.ids.length === 1 && entry.ids[0] === item.ids[0]) }))]}/>
        </div>
      </section>

      <section id="feed" className={home.section} aria-labelledby="feed-status" tabIndex={-1}>
        <div className={home.container}>
          {feed.unavailable
            ? <div className={home.emptyState} role="status"><p>Os perfis estão indisponíveis no momento. Tente novamente em instantes.</p><Link href={href(group)} className={home.button}>Tentar de novo</Link></div>
            : <>
              <h2 id="feed-status" className={home.feedStatus} role="status">{status}</h2>
              {rows.length > 0
                ? <div className={growth.cards}>{rows.map(provider => <PublicProviderCard key={provider.id} p={provider} heading="h3"/>)}</div>
                : <div className={home.emptyState}><p>{max ? `Nenhum profissional de ${label} até ${money(max)} por aqui. Tente um valor maior ou deixe o campo em branco.` : "Novos profissionais aparecem aqui assim que publicam o perfil. Enquanto isso, veja outras especialidades."}</p><Link href="/especialidades" className={`${home.button} ${home.buttonOutline}`}>Ver outras especialidades</Link></div>}
              {demos.length > 0 && <p className={home.fine}>Perfis ilustrativos, exibidos apenas em ambiente de desenvolvimento.</p>}
              {(current > 1 || feed.more) && <nav className={home.feedPager} aria-label="Mais profissionais">
                {current > 1 && <Link rel="prev" href={href(group, current > 2 ? { page: String(current - 1) } : {})} className={`${home.button} ${home.buttonOutline}`}>Anteriores</Link>}
                {feed.more && <Link rel="next" href={href(group, { page: String(current + 1) })} className={home.button}>Ver mais profissionais<Arrow/></Link>}
              </nav>}
            </>}
        </div>
      </section>

      <section className={home.section} aria-labelledby="feed-pro">
        <div className={`${home.container} ${home.feedCta}`}>
          <div><h2 id="feed-pro" className={home.h2}>Você trabalha com {label}?</h2><p>Publique seu perfil, mostre seus trabalhos e receba pedidos de clientes da sua região.</p></div>
          <Link href="/para-fornecedores" className={home.button}>Cadastrar meu perfil<Arrow/></Link>
        </div>
      </section>
    </main>
    <LandingFooter/>
  </div>;
}
