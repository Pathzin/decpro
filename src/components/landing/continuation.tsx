import { publicProviderImage } from '@/lib/marketplace/demo';
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { localProviders } from "@/lib/growth/data";
import { publicRegionSlug, type LandingRegion } from "./catalog";
import s from "./continuation.module.css";

export const clientResources = [
  ["Explorar profissionais", "camera", "/cliente/explorar"],
  ["Busca por cidade e região", "pin", "/cliente/explorar"],
  ["Categorias de fornecedores", "dashboard", "/cliente/explorar"],
  ["Favoritos", "heart", "/cliente/favoritos"],
  ["Comparação de profissionais", "shield", "/cliente/comparar"],
  ["Portfólio dos profissionais", "camera", "/cliente/explorar"],
  ["Conversas", "chat", "/cliente/conversas"],
  ["Solicitação e acompanhamento de propostas", "quotes", "/cliente/propostas"],
  ["Contratos", "quotes", "/cliente/gastos"],
  ["Controle de gastos", "finance", "/cliente/gastos"],
  ["Planejamento", "calendar", "/cliente/planejamento"],
  ["Checklist", "quotes", "/cliente/planejamento"],
  ["Convidados", "clients", "/cliente/planejamento"],
  ["Mesas", "chair", "/cliente/planejamento"],
  ["Site do evento", "events", "/cliente/sites"],
  ["RSVP", "envelope", "/cliente/sites"],
  ["DecPro Assist", "light", "/cliente/assistente"],
] as const;

function ProviderPlaceholder({ message = "Escolha um serviço e uma cidade na busca principal para conhecer perfis públicos reais." }: { message?: string }) {
  return <article className={s.professionalPreview}><div className={s.previewPhoto}><Image src="/images/landing/photography.webp" alt="Câmera fotográfica — imagem de apresentação" fill sizes="(max-width: 700px) 80vw, 21vw"/></div><div className={s.previewBody}><p className={s.caption}>CONHEÇA QUEM FAZ ACONTECER</p><h3>Boas parcerias começam aqui.</h3><p role="status">{message}</p><a href="#busca" className={s.smallButton}>Buscar perfis públicos <span aria-hidden="true">→</span></a></div></article>;
}

export async function ResourceProvider({ category, region }: { category?: MarketplaceCategory; region?: LandingRegion | null }) {
  if (!category || !region) return <ProviderPlaceholder/>;
  let provider;
  try { provider = (await localProviders(category.slug, publicRegionSlug(region)))?.rows[0]; }
  catch { return <ProviderPlaceholder message="Não foi possível consultar os perfis agora. Tente novamente na busca."/>; }
  if (!provider) return <ProviderPlaceholder message="Ainda não há perfis públicos nesta busca. Explore outras categorias ou regiões."/>;
  const photo = provider.cover || provider.avatar;
  return <article className={s.professionalPreview} aria-label="Profissional publicado"><div className={s.previewPhoto}>{photo ? <Image src={publicProviderImage(provider,photo)!} alt={`Trabalho publicado por ${provider.company}`} fill unoptimized sizes="(max-width: 700px) 80vw, 21vw"/> : <Icon name="camera"/>}</div><div className={s.previewBody}>{provider.is_demo&&<p>Perfil demonstrativo</p>}<h3>{provider.company || provider.name}</h3><p>{provider.category}</p><p><Icon name="pin"/>{provider.city} · {provider.state}</p>{provider.trust.review_count > 0 && <p>{provider.trust.rating} / 5 · {provider.trust.review_count} avaliações</p>}{provider.trust.verified && <p className={s.verified}>Perfil verificado</p>}{provider.starting_price !== null && <p>A partir de {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(provider.starting_price)}</p>}<Link href={`/p/${provider.slug}`} prefetch={false} className={s.smallButton}>Ver perfil <span aria-hidden="true">→</span></Link></div></article>;
}

export { ClientResources } from "./client-resources";

export {EventJourneys,Differentials,LandingClosing as DarkFinalCTA} from "./editorial";
