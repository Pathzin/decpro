import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { landingAccess } from "@/lib/landing-destination";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import type { LandingRegion } from "./catalog";
import { ResourceSearch } from "./resource-search";
import { LandingBotanicalBackground } from "./botanical-background";
import s from "./client-resources.module.css";

export const resourceShortcuts = [
  { title: "Portfólio", description: "Veja trabalhos reais", icon: "camera", path: "/cliente/explorar" },
  { title: "Convidados", description: "Lista e confirmações", icon: "clients", path: "/cliente/planejamento?tab=guests" },
  { title: "Mesas", description: "Organize sua recepção", icon: "chair", path: "/cliente/planejamento?tab=tables" },
  { title: "Site do evento", description: "Seu evento online", icon: "calendar", path: "/cliente/sites" },
  { title: "Controle de gastos", description: "Tudo sob controle", icon: "finance", path: "/cliente/gastos" },
  { title: "DecPro Assist", description: "Seu assistente de IA", icon: "light", path: "/cliente/assistente" },
] as const;

export function ClientResources({ categories, region, category, showShortcuts=true }: { categories: MarketplaceCategory[]; region?: LandingRegion | null; category?: MarketplaceCategory; showShortcuts?:boolean }) {
  return <section id="recursos" className={s.resources} aria-labelledby="resources-title">
    <LandingBotanicalBackground placement="clients"/>
    <div className={s.inner}>
      <div className={s.hero}>
        <div className={s.copy}>
          <p className={s.eyebrow}>PARA CLIENTES <span aria-hidden="true"/></p>
          <h2 id="resources-title">Planeje seu evento<br className={s.desktopBreak}/> com mais <em>facilidade.</em></h2>
          <p>Encontre os melhores profissionais, compare portfólios, solicite propostas e organize cada detalhe em um só lugar.</p>
          <Link href={landingAccess("/cliente/explorar")} prefetch={false} className={s.explore}>Explorar profissionais <span aria-hidden="true">→</span></Link>
        </div>
        <div className={s.showcase}>
          <ResourceSearch key={`${category?.slug}:${region?.city}:${region?.state}`} categories={categories} initialCategory={category?.slug} initialRegion={region}/>
          <figure className={s.scene}>
            <div className={s.ceremony}><Image src="/images/landing/garden-ceremony.webp" alt="Inspiração: cerimônia ao pôr do sol com arco de flores brancas e cadeiras douradas" fill sizes="(max-width: 700px) 90vw, (max-width: 1100px) 60vw, 35vw"/></div>
            <a href="#inspiracao" className={`${s.inspirationPhoto} ${s.tablePhoto}`} aria-label="Ver inspirações de mesas e decoração"><Image src="/images/login-wedding.webp" alt="Mesa de casamento com flores claras e velas" fill sizes="(max-width: 700px) 120px, 19vw"/><span aria-hidden="true"><Icon name="heart"/></span></a>
            <a href="#inspiracao" className={`${s.inspirationPhoto} ${s.bridePhoto}`} aria-label="Ver inspirações para o seu casamento"><Image src="/images/landing/hero-bride.webp" alt="Noiva com buquê em uma recepção de casamento" fill sizes="(max-width: 700px) 120px, 19vw"/><span aria-hidden="true"><Icon name="heart"/></span></a>
            <a href="#inspiracao" className={s.inspire}><span><strong>Inspire-se</strong><small>Ideias para o seu grande dia</small></span><span className={s.arrow} aria-hidden="true">→</span></a>
            <figcaption className="sr-only">Imagens ilustrativas de inspiração. Os portfólios reais estão nos perfis dos profissionais.</figcaption>
          </figure>
        </div>
      </div>
      {showShortcuts&&<nav className={s.shortcuts} aria-label="Ferramentas do seu evento">{resourceShortcuts.map(item => <Link key={item.title} href={landingAccess(item.path)} prefetch={false}><Icon name={item.icon}/><strong>{item.title}</strong><small>{item.description}</small></Link>)}</nav>}
    </div>
  </section>;
}
