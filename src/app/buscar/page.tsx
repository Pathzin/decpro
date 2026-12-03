import Link from "next/link";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { PublicProviderCard } from "@/components/growth/public-provider";
import { CategoryStrip } from "@/components/growth/category-strip";
import { categorySpecialties } from "@/components/landing/category-visuals";
import { searchPublicProviders } from "@/lib/growth/search";
import { publicSearchParams, publicSearchHref, publicSorts } from "@/lib/growth/search-params";
import { brazilianStates } from "@/lib/marketplace/profile-options";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import type { Search } from "@/lib/marketplace/data";
import s from "@/components/growth/growth.module.css";

export const metadata = {
  title: "Buscar profissionais | Romam", description: "Encontre profissionais por nome, serviço, categoria, cidade e UF no Romam.",
  alternates: { canonical: "/buscar" }, robots: { index: false, follow: true },
};
export default async function SearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { query, error: inputError } = publicSearchParams(await searchParams);
  let categories: MarketplaceCategory[] = [], catalogError = false;
  try { categories = await loadLandingCatalog(); } catch { catalogError = true; }
  const selected = categories.find(c => [c.id, c.slug, c.seo_slug, ...c.aliases].includes(query.category));
  const filterError = inputError || (catalogError ? "Não foi possível carregar as categorias. Tente novamente." : query.category && !selected ? "Selecione uma categoria ativa." : null);
  if (selected) query.category = selected.id;
  const { result, enhanced, error } = filterError ? { result: null, enhanced: true, error: filterError } : await searchPublicProviders(query);
  const pageCount = result ? Math.ceil(result.total / 12) : 0;
  // One tap per category: each link keeps the other filters and resets the page.
  const strip = [{ key: "todas", label: "Todas", href: publicSearchHref({ ...query, category: "" }, 1), image: null, icon: "suppliers" as const, current: !selected },
    ...categorySpecialties(categories).map(item => ({ ...item, href: publicSearchHref({ ...query, category: item.key }, 1), current: item.ids[0] === selected?.id }))];
  return <><a href="#busca-publica" className={s.skipLink}>Ir para a busca</a><main id="busca-publica" tabIndex={-1} className={s.page}>
    <header className={s.header}><Link href="/">Romam</Link><Link href="/cadastro/cliente">Planejar meu evento</Link></header>
    <section className={s.hero} aria-labelledby="public-search-title"><h1 id="public-search-title">Encontre seu profissional</h1><p>Empresas e profissionais com perfis públicos no Romam.</p>
      {categories.length > 0 && <CategoryStrip items={strip} label="Categorias"/>}
      <form action="/buscar" role="search" aria-label="Buscar profissionais públicos" className={`${s.form} ${s.searchForm}`}>
        <label className={s.searchTerm}>{enhanced ? "Nome, serviço ou empresa" : "Nome ou empresa"}<input name="q" defaultValue={query.q} maxLength={150}/></label>
        {selected && <input type="hidden" name="category" value={selected.slug}/>}
        <label>Cidade<input name="city" defaultValue={query.city} maxLength={100} autoComplete="address-level2"/></label>
        <label>UF<select name="state" defaultValue={query.state} autoComplete="address-level1"><option value="">Todas</option>{brazilianStates.map(state => <option key={state} value={state}>{state}</option>)}</select></label>
        <label>Ordenar por<select name="sort" defaultValue={query.sort}>{publicSorts.map(([value, label]) => <option key={value} value={value} disabled={!enhanced && value !== "name"}>{label}</option>)}</select></label>
        <button type="submit">Pesquisar</button><Link href="/buscar" className={s.clearSearch}>Limpar filtros</Link>
      </form>
      {!enhanced && <p className={s.explanation} role="status">A busca por serviço e as novas ordenações estão temporariamente indisponíveis. Você pode pesquisar por nome, categoria e região.</p>}
    </section>
    {error ? <div role="alert"><p>{error}</p>{!enhanced && query.sort !== "name" && <Link href={publicSearchHref({ ...query, sort: "name" }, 1)}>Ordenar por nome</Link>}</div> : result && <>
      <p role="status" aria-live="polite">{result.total} {result.total === 1 ? "profissional encontrado" : "profissionais encontrados"}.{pageCount > 0 && ` Página ${query.page} de ${pageCount}.`}</p>
      <div className={s.cards}>{result.rows.map(provider => <PublicProviderCard key={provider.id} p={provider}/>)}</div>
      {!result.rows.length && <section className={s.card} aria-label="Nenhum resultado nesta página"><h2>{result.total ? "Esta página não tem resultados." : "Nenhum profissional encontrado."}</h2><p>{result.total ? "Volte à primeira página mantendo os filtros da busca." : "Experimente outro nome ou serviço, ou ajuste a categoria e a região."}</p><Link href={result.total ? publicSearchHref(query, 1) : "/buscar"}>{result.total ? "Ver primeira página" : "Limpar filtros"}</Link></section>}
      <nav className={s.actions} aria-label="Paginação dos profissionais">{query.page > 1 && <Link rel="prev" href={publicSearchHref(query, query.page - 1)}>Anterior</Link>}{query.page < pageCount && <Link rel="next" href={publicSearchHref(query, query.page + 1)}>Próxima</Link>}</nav>
    </>}
  </main></>;
}
