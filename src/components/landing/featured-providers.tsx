import Link from "next/link";
import { anonymousClient } from "@/lib/public-data";
import type { PublicProvider } from "@/lib/growth/types";
import { publicProviderThumbnail } from "@/lib/marketplace/demo";
import { ProviderPhoto } from "@/components/ui/provider-photo";
import { Icon } from "@/components/icon";
import { LandingBotanicalBackground } from "./botanical-background";
import s from "./featured-providers.module.css";

// Reuse /buscar's public RPC and its publication predicate/DTO. The landing
// adds only a presentation limit, preserving the server's order and eligibility.
export async function loadFeaturedProviders(): Promise<{ providers: PublicProvider[]; unavailable: boolean }> {
  try {
    const { data, error } = await anonymousClient().rpc("decpro_public_search", {
      p_search: "", p_category: "", p_city: "", p_state: "", p_page: 1,
    });
    if (error || !data) return { providers: [], unavailable: true };
    return { providers: (data.rows as PublicProvider[]).slice(0, 4), unavailable: false };
  } catch {
    return { providers: [], unavailable: true };
  }
}

export function FeaturedProviderCard({ provider: p }: { provider: PublicProvider }) {
  return <article className={s.card}>
    <Link className={s.photo} href={`/p/${p.slug}`} prefetch={false} aria-label={`Ver perfil de ${p.company}`}>
      <ProviderPhoto src={publicProviderThumbnail(p, p.cover || p.avatar)} name={p.company}/>
      <span className={s.category}>{p.category}</span>
    </Link>
    <div className={s.body}>
      <div className={s.identity}><span className={s.monogram} aria-hidden="true">{p.company.trim().slice(0, 1)}</span><div>
        {p.is_demo && <p className={s.proof}>Perfil demonstrativo</p>}
        <h3><Link href={`/p/${p.slug}`} prefetch={false}>{p.company}</Link></h3>
        {p.trust.verified && <p className={s.proof}><Icon name="shield"/> Perfil verificado</p>}
        <p className={s.rating}>{p.trust.review_count > 0 && p.trust.rating !== null ? <><span aria-hidden="true">★</span> <strong>{p.trust.rating.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}</strong> <span>({p.trust.review_count} avaliações)</span></> : "Ainda sem avaliações"}</p>
        <p className={s.location}><Icon name="pin"/>{p.city}, {p.state}</p>
      </div></div>
      <p className={s.description}>{p.description || "Conheça o perfil e os serviços deste profissional."}</p>
    </div>
  </article>;
}

export function FeaturedProvidersContent({ providers, unavailable = false }: { providers: PublicProvider[]; unavailable?: boolean }) {
  return <section className={s.section} id="fornecedores" aria-labelledby="featured-title"><LandingBotanicalBackground placement="featured"/><div className={s.inner}>
    <header className={s.header}><div><p className={s.eyebrow}>FORNECEDORES EM DESTAQUE</p>
      <h2 id="featured-title">Profissionais que fazem<br/>seu evento <em>acontecer</em></h2>
      <p className={s.intro}>Conheça fornecedores verificados, com avaliações reais<br className={s.desktopBreak}/> e prontos para transformar o seu momento em algo inesquecível.</p>
    </div><Link href="/cliente/explorar" className={s.more} prefetch={false}>Ver todos os fornecedores <span aria-hidden="true">→</span></Link></header>
    {providers.length ? <div className={s.grid}>{providers.slice(0, 4).map(provider => <FeaturedProviderCard key={provider.id} provider={provider}/>)}</div> : <div className={s.empty} role="status"><Icon name="flower"/><div><h3>{unavailable ? "Os perfis estão indisponíveis no momento." : "Boas conexões começam aqui."}</h3><p>{unavailable ? "Tente novamente em instantes ou continue no Explorar." : "Novos perfis públicos aparecerão aqui conforme forem publicados. Explore as categorias para planejar seu evento."}</p></div></div>}
  </div></section>;
}

export async function FeaturedProviders() {
  return <FeaturedProvidersContent {...await loadFeaturedProviders()}/>;
}
