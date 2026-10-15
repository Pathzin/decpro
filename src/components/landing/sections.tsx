import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { categoryVisuals } from "./category-visuals";
import s from "@/app/landing.module.css";

function CategoryIcon({ kind }: { kind: string }) {
  if (kind === "photography") return <Icon name="camera"/>;
  const paths: Record<string, ReactNode> = {
    decoration: <><circle cx="12" cy="12" r="2.2"/>{[0,60,120,180,240,300].map(angle => <ellipse key={angle} cx="12" cy="5.3" rx="2.7" ry="3.8" transform={`rotate(${angle} 12 12)`}/>)}</>,
    buffet: <><path d="M2 20h20M4 17h16a8 8 0 0 0-16 0ZM12 6V4"/><circle cx="12" cy="3" r="1"/></>,
    venues: <><path d="m3 10 9-8 9 8v12H3ZM9 22v-9h6v9"/></>,
    music: <><path d="M9 17V5l11-3v12M9 9l11-3"/><ellipse cx="5.5" cy="18" rx="3.5" ry="2.5"/><ellipse cx="16.5" cy="15" rx="3.5" ry="2.5"/></>,
    ceremonial: <><circle cx="12" cy="15.5" r="7"/><path d="m8 3 4-1 4 1 1 3-5 3-5-3ZM8 3l4 6 4-6M7 6h10"/></>,
  };
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}

export function HeroSection({ search, categoryHref = () => "#busca", categoryKeys }: { search?: ReactNode; categoryHref?: (key: string) => string; categoryKeys?: string[] }) {
  return <section className={s.hero} aria-labelledby="hero-title">
    <div className={s.heroImage}><Image src="/images/landing/hero-bride.webp" alt="Noiva com buquê durante uma recepção de casamento" fill preload sizes="(max-width: 700px) 100vw, 62vw" /></div>
    <div className={s.heroVeil} aria-hidden="true"/>
    <div className={s.heroCopy}>
      <p className={s.eyebrow}>EVENTOS EXTRAORDINÁRIOS <span aria-hidden="true"/></p>
      <h1 id="hero-title">Os melhores<br/>fornecedores para<br/>o seu evento</h1>
      <p className={s.heroDescription}>Conecte-se com profissionais e transforme<br className={s.desktopBreak}/> seu evento em uma experiência única.</p>
      <div id="busca" className={s.searchSlot}>{search}</div>
      <nav className={s.quickCategories} aria-label="Categorias de fornecedores">{categoryVisuals.filter(category => !categoryKeys || categoryKeys.includes(category.key)).map(category => <Link key={category.key} prefetch={false} href={categoryHref(category.key)}><span><CategoryIcon kind={category.key}/></span><small>{category.label}</small></Link>)}</nav>
    </div>
    <Link className={s.trustCard} href="/cliente/explorar?verified=on" prefetch={false} title="Explorar perfis verificados — é necessário entrar"><span className={s.trustIcon}><Icon name="shield"/></span><strong>Profissionais<br/>verificados</strong><p>Encontre especialistas<br/>no DecPro <span aria-hidden="true">→</span></p></Link>
  </section>;
}

export function FeaturedCategories({ categoryHref = () => "#busca", categoryKeys }: { categoryHref?: (key: string) => string; categoryKeys?: string[] }) {
  return <section className={`${s.container} ${s.featuredCategories}`} id="categorias" aria-labelledby="categories-title">
    <header className={s.sectionHeader}><h2 id="categories-title">Categorias em destaque</h2><Link href="/cliente/explorar" prefetch={false} className={s.textCta} title="Ver todas as categorias no Explorar — é necessário entrar">Ver todas <span aria-hidden="true">→</span></Link></header>
    {categoryKeys?.length === 0 && <p className={s.photoNote} role="status">As categorias estão sendo preparadas. Explore o DecPro para conhecer as opções disponíveis.</p>}
    <div className={s.categoryGrid}>{categoryVisuals.filter(category => !categoryKeys || categoryKeys.includes(category.key)).map(category => <Link key={category.key} prefetch={false} href={categoryHref(category.key)} className={s.categoryCard} aria-label={`Explorar ${category.label}`}><Image src={`/images/landing/${category.image}.webp`} alt={category.alt} fill sizes="(max-width: 700px) 47vw, (max-width: 1024px) 30vw, 16vw"/><span className={s.categoryOverlay}/><span className={s.categoryLabel}><CategoryIcon kind={category.key}/>{category.label}</span><span className={s.roundArrow} aria-hidden="true">→</span></Link>)}</div>
  </section>;
}

export { EventJourneys as HowItWorks, DarkFinalCTA as FinalCTA } from "./continuation";

const inspiration = [
  { image: "decoration", label: "Mesas que acolhem", alt: "Mesa de casamento com flores claras, taças e velas" },
  { image: "flowers", label: "A delicadeza das flores", alt: "Flores rosadas em um arranjo de recepção" },
  { image: "ceremony", label: "O cenário do seu sim", alt: "Arco floral preparado para cerimônia à beira-mar" },
  { image: "cake", label: "Detalhes para celebrar", alt: "Bolo de casamento com detalhes delicados" },
  { image: "lighting", label: "Luz para os bons encontros", alt: "Recepção de casamento à noite sob cordões de luz" },
  { image: "hero-bride", label: "O seu grande momento", alt: "Noiva com buquê durante a celebração do casamento" },
];
export function Inspiration() {
  return <section className={`${s.container} ${s.inspiration}`} id="inspiracao" aria-labelledby="inspiration-title"><header className={s.sectionHeader}><div><p className={s.eyebrow}>INSPIRAÇÃO PARA O SEU GRANDE DIA</p><h2 id="inspiration-title">Pequenos detalhes. Grandes memórias.</h2></div><a href="#busca" className={s.textCta}>Encontre quem faz acontecer <span aria-hidden="true">↗</span></a></header><div className={s.inspirationGrid}>{inspiration.map(item => <figure key={item.image}><div><Image src={`/images/landing/${item.image}.webp`} alt={item.alt} fill sizes="(max-width: 700px) 47vw, 32vw"/></div><figcaption>{item.label}</figcaption></figure>)}</div><p className={s.photoNote}>Imagens de inspiração. Conheça os trabalhos de cada profissional em seu perfil.</p></section>;
}

export function LandingFooter() {
  return <footer className={s.footer}><div className={s.container}><Link href="/" className={s.footerLogo} aria-label="DecPro — início"><Image src="/branding/decpro-logo.png" alt="DecPro" width={1316} height={1195} sizes="100px"/></Link><p>Boas parcerias para eventos extraordinários.</p><nav aria-label="Links do rodapé"><a href="#categorias">Fornecedores</a><a href="#como-funciona">Como funciona</a><a href="#inspiracao">Inspiração</a><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></nav><small>© 2026 DecPro. Todos os direitos reservados.</small></div></footer>;
}
