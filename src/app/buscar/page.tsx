import Link from "next/link";
import { anonymousClient } from "@/lib/public-data";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { PublicProviderCard } from "@/components/growth/public-provider";
import type { PublicProvider } from "@/lib/growth/types";
import type { Search } from "@/lib/marketplace/data";
import s from "@/components/growth/growth.module.css";

export const metadata = { title: "Buscar profissionais | DecPro", robots: { index: false, follow: true } };
export default async function SearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const value = (key: string, limit = 100) => typeof params[key] === "string" ? params[key].trim().slice(0, limit) : "";
  const q = value("q", 150), category = value("category"), city = value("city"), state = value("state", 2).toUpperCase();
  const page = Math.max(1, Math.min(100000, Math.floor(Number(value("page"))) || 1));
  const categories = await loadLandingCatalog();
  const { data, error } = await anonymousClient().rpc("decpro_public_search", { p_search: q, p_category: category, p_city: city, p_state: state, p_page: page });
  const result = data as { total: number; rows: PublicProvider[] } | null;
  const href = (next: number) => `/buscar?${new URLSearchParams({ q, category, city, state, page: String(next) })}`;
  return <main className={s.page}><header className={s.header}><Link href="/">DecPro</Link><Link href="/cadastro/cliente">Planejar meu evento</Link></header><section className={s.hero}><h1>Encontre seu profissional</h1><p>Empresas e profissionais com perfis públicos no DecPro.</p><form className={s.form}><label>Nome ou empresa<input name="q" defaultValue={q} maxLength={150}/></label><label>Categoria<select name="category" defaultValue={categories.find(item => [item.id, item.slug, item.seo_slug].includes(category))?.id || ""}><option value="">Todas</option>{categories.map(c => <option key={c.id} value={c.id}>{c.display_name || c.name}</option>)}</select></label><label>Cidade<input name="city" defaultValue={city} maxLength={100}/></label><label>UF<input name="state" defaultValue={state} maxLength={2} pattern="[A-Za-z]{2}"/></label><button>Pesquisar</button></form></section>{error || !result ? <p role="alert">Consulta indisponível. Tente novamente em instantes.</p> : <><p role="status">{result.total} profissionais encontrados.</p><div className={s.grid}>{result.rows.map(provider => <PublicProviderCard key={provider.id} p={provider}/>)}</div>{!result.total && <p>Experimente outro nome ou ajuste os filtros.</p>}<nav className={s.actions} aria-label="Paginação">{page > 1 && <Link href={href(page - 1)}>Anterior</Link>}{page * 12 < result.total && <Link href={href(page + 1)}>Próxima</Link>}</nav></>}</main>;
}
