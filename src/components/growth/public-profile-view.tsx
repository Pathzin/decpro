import { rebrand } from "@/lib/brand";
/* eslint-disable @next/next/no-img-element -- public assets are already optimized WebP */
import Link from "next/link";
import { DemoProfile } from "./demo-profile";
import { landingAccess } from "@/lib/landing-destination";
import type { PublicProvider } from "@/lib/growth/types";
import type { PublishedServices } from "@/lib/marketplace/public-services";
import { whatsappLink } from "@/lib/growth/links";
import { PublicBreadcrumbs } from "./public-breadcrumbs";
import { PortfolioViewer } from "./portfolio-viewer";
import styles from "./growth.module.css";

const price = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
export function PublicServiceSections({ p }: { p: PublishedServices }) {
  const fields = (p.service_fields || []).filter(field => p.service_details?.[field.key]?.trim());
  return <>
    {!!p.offerings?.length && <section className={`${styles.card} ${styles.serviceSection}`} aria-labelledby="public-services-title"><h2 id="public-services-title">Serviços e pacotes</h2><p>Valores informados pelo profissional. Confirme escopo e condições na proposta.</p><div className={styles.grid}>{p.offerings.map((item, index) => <article key={index}><p className="eyebrow">{item.kind === "package" ? "Pacote" : "Serviço"}</p><h3>{item.name}</h3>{item.description && <p className={styles.preserveText}>{item.description}</p>}<p>{item.price === null ? "Preço sob consulta" : price(item.price)}</p></article>)}</div></section>}
    {!!fields.length && <section className={`${styles.card} ${styles.serviceSection}`}><h2>Detalhes do serviço</h2><dl className={styles.facts}>{fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd className={styles.preserveText}>{p.service_details![field.key]}</dd></div>)}</dl></section>}
  </>;
}

export function PublicProfileView({ p, portfolioPage = 1 }: { p: PublicProvider & PublishedServices; portfolioPage?: number }) {
  if (p.is_demo) return <DemoProfile provider={p}/>;
  const whatsapp = whatsappLink(p.whatsapp), profile = `/cliente/profissionais/${p.id}`, portfolioTotal = p.portfolio_total || 0;
  return <><a href="#perfil-publico" className={styles.skipLink}>Ir para o perfil</a><main id="perfil-publico" tabIndex={-1} className={styles.page}>
    <header className={styles.header}><Link href="/">Romam</Link><Link href={landingAccess(profile)}>Entrar para conversar ou solicitar orçamento</Link></header>
    <PublicBreadcrumbs items={[{ name: "Romam", href: "/" }, { name: `${p.category} em ${p.city}`, href: `/${p.category_slug}/${p.region_slug}` }, { name: p.company }]}/>
    <section className={styles.hero}><p>{p.category} · {p.city}, {p.state}</p><h1>{p.company}</h1><p>{p.name}</p>{p.description && <p className={styles.summary}>{p.description}</p>}{p.cover && <img className={styles.cover} src={`/p/${p.slug}/imagem/${p.cover}`} alt={`Trabalho de ${p.company}`} width={1200} height={600}/>}<p>{p.starting_price === null ? "Preço sob consulta" : `A partir de ${price(p.starting_price)}`}</p><div className={styles.actions}><Link href={landingAccess(profile)}>Conversar com o profissional</Link>{p.quote_enabled && <Link href={landingAccess(`${profile}/solicitar-orcamento`)}>Solicitar orçamento</Link>}</div></section>
    <section className={styles.section} aria-labelledby="public-portfolio-title"><h2 id="public-portfolio-title" className={styles.sectionTitle}>Portfólio{portfolioTotal > 0 ? ` · ${portfolioTotal} fotos` : ""}</h2>
      {!!p.portfolio?.length && <PortfolioViewer photos={p.portfolio.map(r => ({ full: `/p/${p.slug}/imagem/${r.image}`, thumb: `/p/${p.slug}/imagem/${r.image.replace(/\.optimized\.webp$/, ".thumb.webp")}`, caption: r.caption }))}/>}
      {!p.portfolio?.length && <p>{portfolioTotal ? "Esta página não tem fotos. Volte ao início do portfólio." : "Este profissional ainda não publicou fotos no portfólio."}</p>}
      <nav className={styles.actions} aria-label="Paginação do portfólio">{portfolioPage > 1 && <Link rel="prev" href={`?page=${portfolioPage - 1}`}>Portfólio anterior</Link>}{portfolioPage * 12 < portfolioTotal && <Link rel="next" href={`?page=${portfolioPage + 1}`}>Mais portfólio</Link>}</nav>
    </section>
    <div className={styles.grid}>
      <section className={styles.card}><h2>Sobre</h2><p className={styles.preserveText}>{p.description || "Apresentação ainda não informada."}</p>{p.experience_years !== null && <p>{p.experience_years} anos de experiência declarada</p>}{p.opening_hours && <p>{p.opening_hours}</p>}<h3>Áreas de atendimento</h3><p>{[{ city: p.city, state: p.state }, ...(p.areas || [])].filter((area, index, rows) => rows.findIndex(other => other.city === area.city && other.state === area.state) === index).map(a => `${a.city}, ${a.state}`).join(" · ")}</p>{p.phone && <p>Telefone: <a href={`tel:${p.phone.replace(/[^+0-9]/g, "")}`}>{p.phone}</a></p>}{whatsapp && <div className={styles.actions}><a href={whatsapp} target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp</a></div>}</section>
      <section className={styles.card}><h2>Confiança</h2><p>{p.trust.verified ? "Perfil verificado" : "Perfil sem verificação publicada"}</p><p>{p.trust.review_count ? `${p.trust.rating} / 5 · ${p.trust.review_count} avaliações reais` : "Ainda não possui avaliações"}</p>{p.trust.response_hours !== null && <p>Tempo médio de resposta: {p.trust.response_hours} h</p>}<p>{p.trust.completed_events} trabalhos concluídos registrados</p></section>
    </div>
    <PublicServiceSections p={p}/>
    {p.presentation?.team_about && <section className={styles.card}><h2>Sobre nossa equipe</h2><p>{p.presentation.team_about}</p></section>}
    {p.presentation?.public_address && <p>Endereço público: {p.presentation.public_address}</p>}{p.presentation?.commercial_email && <p><a href={`mailto:${p.presentation.commercial_email}`}>{p.presentation.commercial_email}</a></p>}{p.presentation?.website && <p><a href={p.presentation.website} target="_blank" rel="noopener noreferrer">Website profissional →</a></p>}
    {!!p.partners?.length && <section className={styles.card}><h2>Parceiros</h2>{p.partners.map(partner => <p key={partner.id}><Link href={`/p/${partner.public_slug}`}>{partner.company_name}</Link></p>)}</section>}
    <section className={styles.section} aria-labelledby="public-reviews-title"><h2 id="public-reviews-title" className={styles.sectionTitle}>Avaliações</h2>{p.reviews?.length ? <div className={styles.grid}>{p.reviews.map((r, i) => <article className={styles.card} key={i}><strong>{r.rating} / 5 · {rebrand(r.author)}</strong><p className={styles.preserveText}>{r.comment}</p></article>)}</div> : <p>Ainda não possui avaliações.</p>}</section>
  </main></>;
}
