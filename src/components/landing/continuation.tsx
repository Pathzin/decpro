import { publicProviderImage } from '@/lib/marketplace/demo';
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { landingAccess } from "@/lib/landing-destination";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { localProviders } from "@/lib/growth/data";
import { publicRegionSlug, type LandingRegion } from "./catalog";
import { ResourceSearch } from "./resource-search";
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

function AccessLink({ path, children, className }: { path: string; children: React.ReactNode; className?: string }) {
  return <Link href={landingAccess(path)} prefetch={false} className={className}>{children}</Link>;
}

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

export function ClientResources({ categories, region, category }: { categories: MarketplaceCategory[]; region?: LandingRegion | null; category?: MarketplaceCategory }) {
  const tiles = [
    ["Portfólio", "Inspire suas escolhas", "camera", "/cliente/explorar"],
    ["Convidados", "Lista e confirmações", "clients", "/cliente/planejamento"],
    ["Mesas", "Organize seu evento", "chair", "/cliente/planejamento"],
    ["Site do evento", "Seu evento online", "events", "/cliente/sites"],
    ["Controle de gastos", "Tudo sob controle", "finance", "/cliente/gastos"],
    ["DecPro Assist", "Seu assistente de IA", "light", "/cliente/assistente"],
  ];
  return <section id="recursos" className={s.resources} aria-labelledby="resources-title"><div className={s.resourcesInner}>
    <div className={s.resourceCopy}><p className={s.eyebrow}>PARA CLIENTES</p><h2 id="resources-title">Recursos <span aria-hidden="true"/></h2><p>Tudo para planejar seu evento com mais praticidade, segurança e confiança.</p><nav aria-label="Recursos para clientes" className={s.featureList}>{clientResources.map(([title, icon, path]) => <AccessLink key={title} path={path}><Icon name={icon}/><span>{title}</span>{title === "DecPro Assist" && <small>IA</small>}</AccessLink>)}</nav></div>
    <div className={s.showcase}><div className={s.mockups}><ResourceSearch categories={categories}/><Suspense fallback={<ProviderPlaceholder message="Consultando perfis públicos…"/>}><ResourceProvider category={category} region={region}/></Suspense>
      <article className={s.planningPreview}><p className={s.caption}>APRESENTAÇÃO DA INTERFACE</p><h3>Meu planejamento</h3><p>Um lugar para cada próximo passo.</p><ul>{["Definir local do evento", "Contratar buffet", "Escolher fotógrafo", "Enviar convites", "Organizar lista de convidados", "Definir decoração"].map(task => <li key={task}><span aria-hidden="true"/>{task}</li>)}</ul><AccessLink path="/cliente/planejamento">Ver todas as tarefas <span aria-hidden="true">→</span></AccessLink></article>
    </div><nav className={s.resourceTiles} aria-label="Ferramentas do seu evento">{tiles.map(([title, text, icon, path]) => <AccessLink key={title} path={path}><Icon name={icon}/><strong>{title}</strong><small>{text}</small></AccessLink>)}</nav></div>
  </div></section>;
}

const clientSteps = ["Crie sua conta", "Conte sobre seu evento", "Explore profissionais", "Conheça portfólios", "Converse e solicite propostas", "Escolha os profissionais", "Organize contratos e gastos", "Planeje seu evento"];
const professionalSteps = ["Crie seu perfil", "Adicione serviços e portfólio", "Apareça no marketplace", "Receba oportunidades", "Organize leads e propostas", "Gerencie contratos", "Planeje seus eventos", "Gerencie operação e crescimento"];
export function EventJourneys() {
  return <section className={s.journeys} id="como-funciona" aria-labelledby="how-title"><div className={s.inner}><p className={s.eyebrow}>COMO FUNCIONA <span/></p><h2 id="how-title">Do seu planejamento ao grande dia. <span aria-hidden="true"/></h2>{[["Para clientes", "Em 8 passos, do sonho ao evento.", clientSteps], ["Para profissionais", "Do cadastro ao crescimento.", professionalSteps]].map(([title, subtitle, steps]) => <div className={s.journeyRow} key={title as string}><header><h3>{title}</h3><p>{subtitle}</p></header><ol>{(steps as string[]).map((step, i) => <li key={step}><span className={s.milestone}><Icon name={["clients", "quotes", "camera", "chat", "envelope", "shield", "finance", "events"][i]}/></span><span className={s.stepNumber}>0{i + 1}</span><p>{step}</p></li>)}</ol></div>)}<Link className={s.journeyStart} href="/cadastro" prefetch={false}>Começar agora <span aria-hidden="true">→</span></Link></div></section>;
}

export function Differentials() {
  const cards = [
    ["Marketplace conectado à gestão", "Não é apenas um catálogo de profissionais. Planeje e acompanhe cada escolha.", "suppliers", "decoration"],
    ["Disponibilidade e região", "Encontre profissionais que atendem sua região e consulte a data do seu evento.", "pin", "ceremony"],
    ["Do primeiro contato ao evento", "Descoberta, conversa, proposta, contrato e planejamento em um só lugar.", "calendar", "flowers"],
    ["Rede profissional", "Profissionais podem encontrar parceiros e construir boas conexões.", "clients", "music"],
  ];
  return <section className={s.differentials} aria-labelledby="differences-title"><div className={s.inner}><header><p className={s.eyebrow}>DIFERENCIAIS</p><h2 id="differences-title">Mais que uma plataforma. Um ecossistema completo.</h2></header><div className={s.differenceGrid}>{cards.map(([title, text, icon, image]) => <article key={title}><div className={s.differenceCopy}><span><Icon name={icon}/></span><div><h3>{title}</h3><p>{text}</p></div></div><div className={s.differencePhoto}><Image src={`/images/landing/${image}.webp`} alt="" fill sizes="(max-width: 550px) 90vw, (max-width: 1024px) 45vw, 23vw"/></div></article>)}</div></div></section>;
}

export function DarkFinalCTA() {
  return <section className={s.darkCta} aria-labelledby="cta-title"><Image src="/images/landing/lighting.webp" alt="" fill sizes="100vw"/><div className={s.darkVeil}/><div className={s.inner}><p className={s.eyebrow}>DECPRO</p><h2 id="cta-title">Seu próximo evento pode começar aqui.</h2><p>Encontre os profissionais certos ou transforme<br className={s.desktopBreak}/> a forma como você gerencia seu negócio.</p><div className={s.ctaButtons}><Link href="/cadastro/cliente" prefetch={false}>Quero organizar meu evento <span aria-hidden="true">→</span></Link><Link href="/cadastro/decoradora" prefetch={false}>Quero divulgar meus serviços <span aria-hidden="true">→</span></Link></div><ul><li><Icon name="events"/>Mais eventos incríveis</li><li><Icon name="clients"/>Mais conexões reais</li><li><Icon name="quotes"/>Gestão para profissionais</li><li><Icon name="heart"/>Uma comunidade que celebra</li></ul></div></section>;
}
