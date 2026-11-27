import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { TiltScope } from "@/components/ui/tilt-scope";
import { landingAccess } from "@/lib/landing-destination";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { categoryVisuals } from "./category-visuals";
import { resourceShortcuts } from "./client-resources";
import { LocationCategory } from "./location-category";
import { CategoryIcon } from "./sections";
import type { LandingRegion } from "./catalog";
import s from "./showcase.module.css";

/* Warm champagne canvas for everything below the hero: drifting gold/rosé
   light, fine grain and a dot grid, with glass cards that tilt toward the cursor. */
const interactiveCards = [`.${s.tools}>a`, `.${s.categoryPhoto}`, `.${s.idea}`, `.${s.why} li`, `.${s.cities}>a`, `.${s.faq} details`].join(",");

/* Fixed "living wallpaper": it sticks to the viewport while the page scrolls
   over it, so the art frames the screen edges instead of landing on headings —
   two swaying vines in opposite corners over slowly drifting light. */
export function LandingStage({ children }: { children: ReactNode }) {
  return <TiltScope className={s.stage} selector={interactiveCards} max={8}>
    <div className={s.backdrop} aria-hidden="true">
      <span className={s.aurora}><i/><i/><i/><i/></span>
      <Vine className={s.vineCornerA}/>
      <Vine className={s.vineCornerB}/>
    </div>
    <span className={s.fade} aria-hidden="true"/>
    {children}
  </TiltScope>;
}

/* Gold botanical vine used as framing art inside panels. The art is a single
   raster, so it is cut into five clipped branches that sway around the point
   where they meet the main stem, each on its own rhythm — a breeze, using only
   GPU transforms. */
const branches = [s.b1, s.b2, s.b3, s.b4, s.b5];

function Vine({ className }: { className: string }) {
  return <span className={`${s.vine} ${className}`} aria-hidden="true">{branches.map(branch => <span key={branch} className={`${s.branch} ${branch}`}/>)}</span>;
}

function SectionHead({ id, title, text, link }: { id: string; title: string; text?: string; link?: ReactNode }) {
  return <header className={s.head}><div><h2 id={id}>{title}</h2>{text && <p>{text}</p>}</div>{link}</header>;
}

export function PlanningTools() {
  return <section className={s.section} id="ferramentas" aria-labelledby="tools-title">
    <SectionHead id="tools-title" title="Tudo para organizar o seu evento" text="Ferramentas para planejar cada detalhe."/>
    <nav className={s.tools} aria-label="Ferramentas do seu evento">{resourceShortcuts.map(item => <Link key={item.title} href={landingAccess(item.path)} prefetch={false}>
      <span className={s.toolIcon}><Icon name={item.icon}/></span><strong>{item.title}</strong><small>{item.description}</small>
    </Link>)}</nav>
  </section>;
}

export function CategoryShowcase({ categories = [], region, categoryKeys }: { categories?: MarketplaceCategory[]; region?: LandingRegion | null; categoryKeys?: string[] }) {
  const visible = categoryVisuals.filter(category => !categoryKeys || categoryKeys.includes(category.key));
  return <section className={s.section} id="categorias" aria-labelledby="categories-title">
    <SectionHead id="categories-title" title="Fornecedores por categoria" link={<Link href="/cliente/explorar" prefetch={false} className={s.more} title="Ver todas as categorias no Explorar — é necessário entrar">Ver todas <span aria-hidden="true">→</span></Link>}/>
    {visible.length === 0 ? <p className={s.status} role="status">As categorias estão sendo preparadas. Explore o DecPro para conhecer as opções disponíveis.</p>
      : <div className={s.categories}>{visible.map(category => <LocationCategory key={category.key} categoryKey={category.key} categories={categories} region={region} className={s.category} aria-label={`Explorar ${category.label}`}>
        <span className={s.categoryPhoto}><Image src={`/images/landing/${category.image}.webp`} alt="" fill sizes="(max-width: 700px) 45vw, (max-width: 1100px) 30vw, 16vw"/><span className={s.categoryIcon}><CategoryIcon kind={category.key}/></span></span>
        <strong>{category.label}</strong>
      </LocationCategory>)}</div>}
  </section>;
}

const celebrations = [
  { image: "garden-ceremony", title: "Casamentos", alt: "Cerimônia de casamento montada em um jardim" },
  { image: "events/sparkler-cake", title: "Aniversários", alt: "Bolo de aniversário com velas faísca" },
  { image: "events/kids-candles", title: "Festas infantis", alt: "Crianças apagando as velas de um bolo de aniversário" },
  { image: "events/reception-toast", title: "Festas e confraternizações", alt: "Convidados brindando em uma recepção iluminada" },
] as const;

export function CelebrationIdeas() {
  return <section className={s.section} id="inspiracao" aria-labelledby="ideas-title">
    <SectionHead id="ideas-title" title="Para cada celebração" text="Profissionais para o seu tipo de evento." link={<a href="#busca" className={s.more}>Buscar fornecedores <span aria-hidden="true">→</span></a>}/>
    <div className={s.ideas}>{celebrations.map((item, index) => <a key={item.title} href="#busca" className={s.idea} style={{ "--i": index } as CSSProperties}>
      <Image src={`/images/landing/${item.image}.webp`} alt={item.alt} fill sizes="(max-width: 700px) 85vw, (max-width: 1100px) 45vw, 25vw"/>
      <span className={s.ideaTitle}>{item.title}</span>
    </a>)}</div>
    <p className={s.note}>Imagens ilustrativas. Os trabalhos de cada profissional estão no perfil dele.</p>
  </section>;
}

const steps = [
  { title: "Pesquise", text: "Por categoria e cidade.", icon: "search" },
  { title: "Compare", text: "Portfólios e avaliações.", icon: "clients" },
  { title: "Contrate", text: "Converse e feche com segurança.", icon: "quotes" },
  { title: "Celebre", text: "Aproveite o seu dia.", icon: "glass" },
] as const;

export function HowSteps() {
  return <section className={`${s.section} ${s.how}`} id="como-funciona" aria-labelledby="how-title">
    <SectionHead id="how-title" title="Como funciona" text="Do primeiro clique ao grande dia, em quatro passos."/>
    <ol className={s.steps}>{steps.map((step, index) => <li key={step.title}>
      <span className={s.stepIcon}><Icon name={step.icon}/><small>{index + 1}</small></span>
      <div><h3>{step.title}</h3><p>{step.text}</p></div>
    </li>)}</ol>
  </section>;
}

const cities = [["Assis", "SP"], ["Cândido Mota", "SP"], ["Palmital", "SP"], ["Ourinhos", "SP"], ["Marília", "SP"], ["Presidente Prudente", "SP"], ["Bauru", "SP"], ["Campinas", "SP"], ["São Paulo", "SP"], ["Londrina", "PR"]] as const;

export function CitiesNearby() {
  return <section className={s.section} aria-labelledby="cities-title">
    <div className={s.citiesPanel}>
      <div className={s.citiesIntro}>
        <span className={s.panelIcon}><Icon name="pin"/></span>
        <h2 id="cities-title">Fornecedores perto de você</h2>
        <p>Escolha a cidade do seu evento e veja quem atende na sua região.</p>
      </div>
      <nav className={s.cities} aria-label="Cidades">{cities.map(([city, state]) => <Link key={city} href={`/?${new URLSearchParams({ city, state })}#categorias`} prefetch={false}><Icon name="pin"/>{city} <small>{state}</small></Link>)}</nav>
    </div>
  </section>;
}

const reasons = [
  { icon: "shield", title: "Perfis verificados", text: "Selo para quem passou pela verificação." },
  { icon: "heart", title: "Avaliações reais", text: "Opiniões de quem já contratou." },
  { icon: "chat", title: "Conversa direta", text: "Fale com o profissional sem intermediários." },
  { icon: "calendar", title: "Tudo num só lugar", text: "Do orçamento ao dia do evento." },
] as const;

export function WhyDecPro() {
  return <section className={s.section} aria-labelledby="why-title">
    <div className={s.why}>
      <h2 id="why-title">Por que escolher o DecPro</h2>
      <ul>{reasons.map(item => <li key={item.title}><span className={s.whyIcon}><Icon name={item.icon}/></span><strong>{item.title}</strong><small>{item.text}</small></li>)}</ul>
    </div>
  </section>;
}

export function EventSiteFeature() {
  return <section className={s.section} aria-labelledby="site-title">
    <div className={s.feature}>
      <div className={s.featureCopy}>
        <h2 id="site-title">Crie o site do seu evento</h2>
        <p>Data, local, programação e confirmação de presença num só link para os convidados.</p>
        <ul className={s.featureList}>
          <li><Icon name="clients"/>Lista de presença em tempo real</li>
          <li><Icon name="pin"/>Mapa e rota até o local</li>
          <li><Icon name="calendar"/>Contagem regressiva e programação</li>
        </ul>
        <Link href={landingAccess("/cliente/sites")} prefetch={false} className={s.primary}>Criar meu site</Link>
      </div>
      <div className={s.phoneScene} aria-hidden="true">
        <Vine className={s.vineFeature}/>
        <div className={s.phone}>
          <div className={s.phoneCover}><Image src="/images/landing/garden-ceremony.webp" alt="" fill sizes="260px"/></div>
          <div className={s.phoneBody}>
            <span className={s.phoneNames}>Ana &amp; Pedro</span>
            <span className={s.phoneDate}>20 de junho · Assis, SP</span>
            <span className={s.countdown}><b>45<small>dias</small></b><b>12<small>horas</small></b><b>30<small>min</small></b></span>
            <span className={s.phoneButton}>Confirmar presença</span>
          </div>
        </div>
        <span className={`${s.floatCard} ${s.floatA}`}><Icon name="clients"/>32 confirmados</span>
        <span className={`${s.floatCard} ${s.floatB}`}><Icon name="pin"/>Como chegar</span>
      </div>
    </div>
  </section>;
}

export function ForProfessionals() {
  return <section className={s.section} aria-labelledby="pros-title">
    <div className={s.pros}>
      <div className={s.prosPhoto}><Image src="/images/landing/decoration.webp" alt="Mesa de recepção decorada com flores e velas" fill sizes="(max-width: 900px) 100vw, 50vw"/></div>
      <div className={s.prosCopy}>
        <h2 id="pros-title">Você trabalha com eventos?</h2>
        <ul>
          <li><Icon name="camera"/>Perfil com portfólio e serviços</li>
          <li><Icon name="quotes"/>Pedidos de orçamento de novos clientes</li>
          <li><Icon name="dashboard"/>Painel para organizar agenda, clientes e finanças</li>
        </ul>
        <Link href="/cadastro/decoradora" className={s.primary}>Cadastrar meu negócio</Link>
      </div>
    </div>
  </section>;
}

const faq = [
  ["Como encontro fornecedores?", "Use a busca no topo da página ou escolha uma categoria e a cidade do seu evento."],
  ["Como peço um orçamento?", "Abra o perfil do profissional e envie sua solicitação. Vocês conversam diretamente pelo DecPro."],
  ["Que tipos de evento posso organizar?", "Casamentos, aniversários, festas infantis, confraternizações e outras celebrações."],
  ["O que significa “Perfil verificado”?", "É o selo exibido nos perfis que passaram pela verificação do DecPro."],
  ["Sou fornecedor. Como apareço no DecPro?", "Crie sua conta de profissional, monte o seu perfil e publique os seus serviços."],
] as const;

export function LandingFaq() {
  return <section className={`${s.section} ${s.faqSection}`} id="duvidas" aria-labelledby="faq-title">
    <div className={s.faqLayout}>
      <div className={s.faqAside}>
        <h2 id="faq-title">Perguntas frequentes</h2>
        <p>Tudo o que você precisa saber para começar a planejar.</p>
        <a href="#busca" className={s.more}>Buscar fornecedores <span aria-hidden="true">→</span></a>
        <Vine className={s.vineFaq}/>
      </div>
      <div className={s.faq}>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    </div>
  </section>;
}
