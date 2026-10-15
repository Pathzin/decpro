import Form from "next/form";
import {IntentLink as Link} from "@/components/ui/intent-link";
import { Icon } from "@/components/icon";
import { categoryName, matchesCategory, type MarketplaceCategory } from "@/lib/marketplace/category-types";
import type { Search } from "@/lib/marketplace/data";
import s from "./category-discovery.module.css";

export function CategoryCard({ category, search = {} }: { category: MarketplaceCategory; search?: Search }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) if (typeof value === "string" && key !== "q" && key !== "page") query.set(key, value);
  return <Link className={s.card} href={`/cliente/${category.slug}${query.size ? `?${query}` : ""}`} aria-label={`Explorar ${categoryName(category)}`}>
    <span className={s.icon}><Icon name={category.icon}/></span>
    <h3 title={categoryName(category)}>{categoryName(category)}</h3>
    {category.description && <p className={s.description}>{category.description}</p>}
    <span className={s.explore}>Explorar <span aria-hidden="true">→</span></span>
  </Link>;
}

export function CategoryGrid({ categories, search = {} }: { categories: MarketplaceCategory[]; search?: Search }) {
  return <div className={s.grid}>{categories.filter(category => category.active).map(category => <CategoryCard key={category.id} category={category} search={search}/>)}</div>;
}

export function CategoryDiscovery({ categories, search = {}, featured = false, city = "", state = "" }: { categories: MarketplaceCategory[]; search?: Search; featured?: boolean; city?: string; state?: string }) {
  const term = typeof search.q === "string" ? search.q : "";
  const active = categories.filter(category => category.active);
  const matched = term ? active.filter(category => matchesCategory(category, term)) : active;
  const highlighted = active.filter(category => category.is_featured);
  const displayed = featured && !term && highlighted.length ? highlighted : matched;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) if (typeof value === "string") query.set(key, value);
  return <section className={s.discovery} aria-labelledby="discovery-title">
    <header className={s.hero}><p className={s.eyebrow}>Explore profissionais</p><h1 id="discovery-title">Encontre tudo para o seu evento</h1><p className={s.intro}>Profissionais, serviços e fornecedores para cada detalhe. Explore as categorias e encontre boas conexões na sua região.</p></header>
    <Form action="/cliente/explorar" prefetch={false} scroll={false} className={s.search}>
      <label className={s.query} htmlFor="category-search">Buscar profissionais ou serviços<Icon name="search"/><input id="category-search" name="q" placeholder="Nome, serviço ou categoria" defaultValue={term} maxLength={100}/></label>
      <label>Cidade<input name="city" defaultValue={typeof search.city === "string" ? search.city : city} maxLength={100}/></label>
      <label>UF<input name="state" defaultValue={typeof search.state === "string" ? search.state : state} pattern="[A-Za-z]{2}" maxLength={2}/></label>
      <button type="submit">Pesquisar <span aria-hidden="true">→</span></button>
      {Object.entries(search).map(([key, value]) => typeof value === "string" && !["q", "city", "state", "page"].includes(key) ? <input key={key} type="hidden" name={key} value={value}/> : null)}
    </Form>
    <div className={s.title}><h2>{term ? "Categorias encontradas" : featured ? "Categorias em destaque" : "Todas as categorias"}</h2><span>{displayed.length} categorias</span></div>
    <CategoryGrid categories={displayed} search={{ ...search, city: typeof search.city === "string" ? search.city : city, state: typeof search.state === "string" ? search.state : state }}/>
    {!displayed.length && <p className={s.empty}>{term ? "Nenhuma categoria corresponde à busca. Confira os profissionais abaixo." : "Nenhuma categoria ativa no momento."}</p>}
    {featured && <Link className={s.all} href={`/cliente/explorar${query.size ? `?${query}` : ""}`}>Ver todas as categorias <span aria-hidden="true">→</span></Link>}
  </section>;
}
