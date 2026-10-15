import Link from "next/link";
import type { LocalPage } from "@/lib/growth/types";
import { localProviders } from "@/lib/growth/data";
import { PublicProviderCard } from "@/components/growth/public-provider";
import { publicRegionSlug, type LandingRegion } from "./catalog";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import s from "@/app/landing.module.css";

// Grouped shortcuts reuse the existing anonymous regional RPC per category.
// No service-role key, client marketplace bypass or provider eligibility copy.
export async function LandingSearchResults({ categories, region }: { categories: MarketplaceCategory[]; region: LandingRegion }) {
  let results: (LocalPage | null)[] | null = null;
  try { results = await Promise.all(categories.slice(0, 2).map(category => localProviders(category.seo_slug, publicRegionSlug(region)))); } catch { /* Public RPC errors have a visible retry state. */ }
  if (!results) {
    return <section className={`${s.container} ${s.searchResults}`} id="resultados"><div className={s.resultsEmpty} role="alert"><h2>Não foi possível consultar os perfis agora.</h2><p>Tente novamente em instantes.</p><a className={s.secondaryCta} href="#busca">Voltar à busca →</a></div></section>;
  }
  const rows = results.flatMap(result => result?.rows || []);
  return <section className={`${s.container} ${s.searchResults}`} id="resultados" aria-labelledby="results-title"><header className={s.sectionHeader}><div><p className={s.eyebrow}>PERFIS PÚBLICOS</p><h2 id="results-title">Profissionais em {region.city} – {region.state}</h2></div><a href="#busca" className={s.textCta}>Alterar busca →</a></header>{rows.length ? <div className={s.resultsGrid}>{rows.map(provider => <PublicProviderCard key={provider.id} p={provider}/>)}</div> : <div className={s.resultsEmpty} role="status"><h3>Ainda não encontramos perfis públicos para essa busca.</h3><p>Experimente outro serviço ou outra cidade. No Explorar, clientes também encontram os perfis publicados no marketplace.</p><Link className={s.secondaryCta} href="/cliente/explorar">Entrar no Explorar →</Link></div>}<div className={s.resultsLinks}>{results.filter(result => result && result.total > result.rows.length).map(result => <Link className={s.textCta} key={result!.category_slug} href={`/${result!.category_slug}/${result!.region_slug}`}>Ver todos: {result!.category} →</Link>)}</div></section>;
}
