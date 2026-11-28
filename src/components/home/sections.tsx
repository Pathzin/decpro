import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PublicProvider } from "@/lib/growth/types";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { publicProviderThumbnail } from "@/lib/marketplace/demo";
import { landingAccess } from "@/lib/landing-destination";
import { ProviderPhoto } from "@/components/ui/provider-photo";
import { categoryVisuals } from "@/components/landing/category-visuals";
import { landingCategoryHref, type LandingRegion } from "@/components/landing/catalog";
import { LocationCategory } from "@/components/landing/location-category";
import { loadFeaturedProviders } from "@/components/landing/featured-providers";
import { isShowcaseReady } from "@/components/landing/showcase-quality";
import { fillHomeWithDemoProfiles, sampleProviders } from "@/components/landing/sample-providers";
import { resourceShortcuts } from "@/components/landing/client-resources";
import { Arrow } from "./icons";
import { Ecosystem, HeroSlides, type EcosystemTab } from "./interactive";
import s from "./home.module.css";

const categoryPhotos: Record<string, string> = {
  decoration: "decoration", buffet: "buffet", photography: "photography", venues: "venue",
  ceremonial: "ceremony", music: "music", flowers: "flowers", sweets: "cake",
};
const categoryLabels: Record<string, string> = { photography: "Fotografia e vídeo" };
const categoryNotes: Record<string, string> = {
  decoration: "Ambientação e cenografia", buffet: "Gastronomia e serviço", photography: "Registro do grande dia",
  venues: "Salões e espaços abertos", ceremonial: "Roteiro e coordenação", music: "Bandas, DJs e trilha",
  flowers: "Arranjos e floriculturas", sweets: "Bolos e doces finos",
};

export function homeCategories(categories: MarketplaceCategory[], region?: LandingRegion | null) {
  return categoryVisuals
    .filter(group => categories.some(category => category.active && group.ids.includes(category.id)))
    .map(group => ({ key: group.key, label: categoryLabels[group.key] || group.label, note: categoryNotes[group.key] || "", alt: group.alt, photo: categoryPhotos[group.key] || group.image, href: landingCategoryHref(group.key, categories, region) }));
}

const tool = (title: string) => landingAccess(resourceShortcuts.find(item => item.title === title)!.path);

function SectionHead({ id, title, text, link }: { id: string; title: string; text?: string; link?: ReactNode }) {
  return <header className={s.sectionHead}><div><h2 id={id} className={s.h2}>{title}</h2>{text && <p>{text}</p>}</div>{link}</header>;
}

/* ================= Hero ================= */
const heroSlides = [
  { src: "/images/landing/garden-ceremony.webp", caption: "Cerimônia ao ar livre", position: "50% 60%" },
  { src: "/images/home/table.webp", caption: "Mesa posta ao entardecer", position: "50% 50%" },
  { src: "/images/home/lighting.webp", caption: "Recepção sob luzes", position: "50% 40%" },
  { src: "/images/home/editorial-ceremony.webp", caption: "Detalhes da cerimônia", position: "40% 50%" },
];

export function HomeHero({ search }: { search: ReactNode }) {
  return <section className={s.hero} aria-labelledby="hero-title">
    <div className={`${s.container} ${s.heroGrid}`}>
      <div className={s.heroCopy}>
        <h1 id="hero-title" className={s.heroTitle}>Grandes eventos começam com as <em>conexões certas.</em></h1>
        <p className={s.heroText}>Encontre profissionais na sua região, compare portfólios e organize cada detalhe do seu evento em um só lugar.</p>
        <div id="busca" className={s.heroSearch}>{search}</div>
        <ul className={s.heroTrust}><li>Perfis com portfólio</li><li>Contato direto com o profissional</li><li>Planejamento gratuito</li></ul>
      </div>
      <HeroSlides slides={heroSlides}/>
    </div>
  </section>;
}

/* ================= Categories ================= */
export function HomeCategories({ categories, region }: { categories: MarketplaceCategory[]; region?: LandingRegion | null }) {
  const items = homeCategories(categories, region);
  return <section className={s.section} id="categorias" aria-labelledby="categories-title">
    <div className={s.container}>
      <SectionHead id="categories-title" title="Fornecedores por especialidade" text="Escolha o que você procura e veja quem atende na sua cidade." link={<Link href="/cliente/explorar" prefetch={false} className={s.link}>Ver todas<Arrow/></Link>}/>
      {items.length === 0
        ? <p className={s.lead} role="status">As categorias estão sendo preparadas. Explore o Romam para conhecer as opções disponíveis.</p>
        : <ul className={s.categoryStrip} data-reveal-group>{items.map(item => <li key={item.key}>
          <LocationCategory categoryKey={item.key} categories={categories} region={region} className={s.category} aria-label={`Ver fornecedores de ${item.label}`}>
            <span className={s.photo}><Image src={`/images/home/${item.photo}.webp`} alt="" fill sizes="64px"/></span>
            <span className={s.categoryText}><strong>{item.label}</strong><small>{item.note}</small></span>
            <Arrow/>
          </LocationCategory>
        </li>)}</ul>}
    </div>
  </section>;
}

/* ================= Suppliers (real public profiles only) ================= */
function SupplierCard({ provider: p }: { provider: PublicProvider }) {
  const reviews = p.trust.review_count > 0 && p.trust.rating !== null;
  return <article className={s.supplier}>
    <Link href={`/p/${p.slug}`} prefetch={false} className={s.supplierLink} aria-label={`Conhecer o perfil de ${p.company}`}>
      <span className={s.supplierPhoto}><ProviderPhoto src={publicProviderThumbnail(p, p.cover || p.avatar)} name={p.company}/>{p.trust.verified && <span className={s.badge}>Verificado</span>}</span>
      <span className={s.supplierMeta}>{p.category}</span>
      <span className={s.supplierName}>{p.company}</span>
      <span className={s.supplierInfo}>{p.city}, {p.state} · {reviews ? <><span className={s.supplierStars} aria-hidden="true">★</span> {p.trust.rating!.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ({p.trust.review_count})</> : "Novo no Romam"}{p.is_demo ? " · Ilustrativo" : ""}</span>
    </Link>
  </article>;
}

export async function HomeSuppliers() {
  const loaded = await loadFeaturedProviders();
  const real = loaded.providers.filter(isShowcaseReady);
  // Local development only: fictional, clearly labelled profiles fill the grid.
  const providers = (fillHomeWithDemoProfiles && !loaded.unavailable ? [...real, ...sampleProviders()] : real).slice(0, 8);
  return <section className={s.section} id="profissionais-em-destaque" aria-labelledby="suppliers-title">
    <div className={s.container}>
      <SectionHead id="suppliers-title" title="Profissionais em destaque" text="Perfis completos, com fotos de trabalhos e avaliações de quem já contratou." link={<Link href="/cliente/explorar" prefetch={false} className={s.link}>Ver todos<Arrow/></Link>}/>
      {providers.length > 0
        ? <div className={s.supplierGrid} data-reveal-group>{providers.map(provider => <SupplierCard key={provider.id} provider={provider}/>)}</div>
        : <div className={s.emptyState} role="status"><p>{loaded.unavailable ? "Os perfis estão indisponíveis no momento. Tente novamente em instantes." : "Novos perfis aparecem aqui conforme são publicados."}</p><Link href="/cliente/explorar" prefetch={false} className={s.button}>Explorar fornecedores</Link></div>}
      {providers.some(provider => provider.is_demo) && <p className={s.fine}>Perfis ilustrativos, exibidos apenas em ambiente de desenvolvimento.</p>}
    </div>
  </section>;
}

/* ================= How it works ================= */
const steps = [
  ["Busque", "Escolha a especialidade e a cidade do seu evento."],
  ["Compare", "Veja portfólios, serviços e avaliações reais."],
  ["Converse", "Fale direto com o profissional e receba propostas."],
  ["Organize", "Convidados, mesas, gastos e site do evento no mesmo lugar."],
] as const;

export function HomeSteps() {
  return <section className={s.section} id="como-funciona" aria-labelledby="steps-title">
    <div className={s.container}>
      <SectionHead id="steps-title" title="Como funciona" text="Do primeiro clique ao grande dia, em quatro passos."/>
      <ol className={s.steps} data-reveal-group>{steps.map(([title, text], index) => <li key={title}><span className={s.stepNum}>{index + 1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
    </div>
  </section>;
}

/* ================= Inspiration (3 + 2) ================= */
export function HomeInspiration({ categories }: { categories: MarketplaceCategory[] }) {
  const to = (key: string) => landingCategoryHref(key, categories, null);
  const frames = [
    { photo: "editorial-table", title: "Ambientação", href: to("decoration"), alt: "Salão decorado com mesas e arranjos amarelos" },
    { photo: "bride", title: "Celebrações", href: to("photography"), alt: "Noiva de costas em uma recepção à noite" },
    { photo: "table", title: "Mesas e experiências", href: to("decoration"), alt: "Mesa posta ao ar livre ao entardecer" },
    { photo: "editorial-flowers", title: "Arranjos florais", href: to("flowers"), alt: "Arranjo floral sobre mesa de jantar" },
    { photo: "editorial-ceremony", title: "Cerimônias ao ar livre", href: to("venues"), alt: "Buquê preso a um arco de tecido ao ar livre" },
  ];
  return <section className={s.section} id="inspiracao" aria-labelledby="inspiration-title">
    <div className={s.container}>
      <SectionHead id="inspiration-title" title="Inspiração para o seu evento" text="Referências para começar a imaginar. Cada imagem leva aos profissionais da especialidade."/>
      <div className={s.gallery} data-reveal-group>{frames.map(frame => <Link key={frame.photo} href={frame.href} prefetch={false} className={s.frame}>
        <span className={s.photo}><Image src={`/images/home/${frame.photo}.webp`} alt={frame.alt} fill sizes="(max-width: 640px) 92vw, 40vw"/></span>
        <span className={s.frameCaption}>{frame.title}<Arrow/></span>
      </Link>)}</div>
      <p className={s.fine}>Imagens ilustrativas. Os trabalhos de cada profissional estão no perfil dele.</p>
    </div>
  </section>;
}

/* ================= Ecosystem ================= */
const state = (label: string) => <span className={s.pill} data-tone={label === "Confirmada" || label === "Quitado" ? "ok" : label === "Recusou" ? "off" : "warn"}>{label}</span>;

function GuestsPreview() {
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Convidados</b><span>Confirmações</span><span>Mesas</span><em>+ Adicionar</em></div>
    <div className={s.uiTable}>
      <div className={s.uiHead}><span>Nome</span><span>Grupo</span><span>Presença</span></div>
      {[["Ana Souza", "Família", "Confirmada"], ["Lucas Lima", "Amigos", "Aguardando"], ["Marina Costa", "Trabalho", "Confirmada"], ["Pedro Alves", "Família", "Confirmada"], ["Júlia Rocha", "Amigos", "Recusou"]].map(([name, group, label]) => <div key={name} className={s.uiRow}><span>{name}</span><span>{group}</span>{state(label)}</div>)}
    </div>
  </div>;
}
function TablesPreview() {
  const tables = [["Mesa 1", 8, 8], ["Mesa 2", 8, 6], ["Mesa 3", 6, 6], ["Mesa 4", 8, 3], ["Mesa 5", 6, 4], ["Noivos", 2, 2]] as const;
  return <div className={s.ui}>
    <div className={s.uiBar}><span>Convidados</span><b>Mesas</b><span>Salão principal</span></div>
    <div className={s.floor}>{tables.map(([name, seats, taken]) => <div key={name} className={s.floorTable}>
      <div className={s.seats} style={{ "--n": seats } as CSSProperties}>{Array.from({ length: seats }, (_, seat) => <i key={seat} data-taken={seat < taken || undefined} style={{ "--k": seat } as CSSProperties}/>)}</div>
      <span>{name}</span><small>{taken} de {seats} lugares</small>
    </div>)}</div>
  </div>;
}
function FinancePreview() {
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Controle de gastos</b><span>Pagamentos</span><span>Contratos</span></div>
    <div className={s.uiTable}>
      <div className={s.uiHead}><span>Fornecedor</span><span>Parcelas</span><span>Situação</span></div>
      {([["Buffet", 3, 3, "Quitado"], ["Decoração", 4, 2, "Em dia"], ["Fotografia", 2, 1, "Em dia"], ["Música", 2, 0, "A vencer"]] as const).map(([name, total, paid, label]) => <div key={name} className={s.uiRow}>
        <span>{name}</span><span className={s.meter}><i style={{ "--p": paid / total } as CSSProperties}/><small>{paid}/{total}</small></span>{state(label)}
      </div>)}
    </div>
  </div>;
}
function SitePreview() {
  return <div className={s.ui}>
    <div className={s.phoneMock}>
      <span className={s.phoneImage}><Image src="/images/home/editorial-ceremony.webp" alt="" fill sizes="200px"/></span>
      <span className={s.phoneNames}>Ana &amp; Pedro</span>
      <span className={s.siteList}>20 de junho · Assis, SP</span>
      <span className={s.phoneCount}><b>45<small>dias</small></b><b>12<small>horas</small></b><b>30<small>min</small></b></span>
      <span className={s.phoneCta}>Confirmar presença</span>
    </div>
    <ul className={s.siteList}><li>Programação</li><li>Como chegar</li><li>Lista de presença</li></ul>
  </div>;
}
function AssistPreview() {
  return <div className={`${s.ui} ${s.chat}`}>
    <p className={s.chatUser}>Faltam 60 dias. O que devo priorizar esta semana?</p>
    <p className={s.chatBot}>Três pontos pendentes: confirmar o buffet, enviar o site aos convidados e revisar a disposição das mesas.</p>
    <p className={s.chatUser}>Crie um lembrete para o buffet.</p>
    <div className={s.chatInput}><span>Pergunte ao Romam Assist</span><b><Arrow direction="up"/></b></div>
  </div>;
}
function ProPreview() {
  const columns = [["Novo lead", ["Casamento · Marília", "Aniversário · Assis"]], ["Proposta enviada", ["Formatura · Bauru"]], ["Fechado", ["Casamento · Ourinhos", "Corporativo · Assis"]]] as const;
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Comercial</b><span>Agenda</span><span>Clientes</span><span>Financeiro</span></div>
    <div className={s.board}>{columns.map(([title, cards]) => <div key={title}><strong>{title}</strong>{cards.map(card => <p key={card}>{card}</p>)}</div>)}</div>
  </div>;
}

export function HomeEcosystem() {
  const tabs: EcosystemTab[] = [
    { id: "convidados", title: "Convidados e confirmações", text: "Lista por grupos, com presença confirmada pelos próprios convidados.", href: tool("Convidados"), cta: "Organizar convidados", preview: <GuestsPreview/> },
    { id: "mesas", title: "Mesas", text: "Distribua os convidados pelo salão e veja os lugares livres.", href: tool("Mesas"), cta: "Montar as mesas", preview: <TablesPreview/> },
    { id: "gastos", title: "Controle de gastos", text: "Parcelas, contratos e pagamentos de cada fornecedor.", href: tool("Controle de gastos"), cta: "Controlar gastos", preview: <FinancePreview/> },
    { id: "site", title: "Site do evento", text: "Data, local, programação e confirmação de presença em um link.", href: tool("Site do evento"), cta: "Criar o site", preview: <SitePreview/> },
    { id: "assist", title: "Romam Assist", text: "Um assistente que conhece o seu planejamento.", href: tool("Romam Assist"), cta: "Conversar com o Assist", preview: <AssistPreview/> },
    { id: "profissional", title: "Gestão para profissionais", text: "Leads, propostas, agenda, clientes e financeiro do negócio.", href: "/cadastro/decoradora", cta: "Conhecer para profissionais", preview: <ProPreview/> },
  ];
  return <section className={s.section} id="ecossistema" aria-labelledby="eco-title">
    <div className={s.container}>
      <SectionHead id="eco-title" title="Planeje tudo em um só lugar" text="Além de encontrar fornecedores, o Romam organiza o seu evento do começo ao fim."/>
      <Ecosystem tabs={tabs}/>
    </div>
  </section>;
}

/* ================= For professionals ================= */
export function HomeForProfessionals() {
  return <section className={s.section} id="profissionais" aria-labelledby="pro-title">
    <div className={`${s.container} ${s.pro}`} data-reveal-group>
      <span className={s.photo}><Image src="/images/home/decoration.webp" alt="Mesa de recepção decorada com flores e velas" fill sizes="(max-width: 900px) 92vw, 45vw"/></span>
      <div className={s.proCopy}>
        <h2 id="pro-title" className={s.h2}>Você trabalha com eventos?</h2>
        <p className={s.lead}>Apresente seu trabalho para quem está planejando e organize o seu negócio com ferramentas feitas para profissionais de eventos.</p>
        <ul className={s.checks}><li>Perfil público com portfólio</li><li>Pedidos de orçamento de novos clientes</li><li>Agenda, clientes, propostas e financeiro</li></ul>
        <div className={s.actions}>
          <Link href="/cadastro/decoradora" className={s.button}>Cadastrar meu negócio</Link>
          <Link href="/entrar" className={s.link}>Já tenho uma conta<Arrow/></Link>
        </div>
      </div>
    </div>
  </section>;
}

/* ================= FAQ ================= */
export const homeFaq = [
  ["Como encontro fornecedores?", "Use a busca no topo da página ou escolha uma especialidade. Informe a cidade do evento para ver quem atende na sua região."],
  ["Como peço um orçamento?", "Abra o perfil do profissional e envie sua solicitação. Vocês conversam diretamente pelo Romam."],
  ["Que tipos de evento posso organizar?", "Casamentos, aniversários, festas infantis, formaturas, eventos corporativos e outras celebrações."],
  ["O que significa “Perfil verificado”?", "É o selo exibido nos perfis que passaram pela verificação do Romam."],
  ["Sou fornecedor. Como apareço no Romam?", "Crie sua conta de profissional, monte o perfil com portfólio e publique os seus serviços."],
] as const;

export function HomeFaq() {
  return <section className={s.section} id="duvidas" aria-labelledby="faq-title">
    <div className={`${s.container} ${s.faqGrid}`}>
      <div className={s.sectionHead} style={{ display: "grid" }}><h2 id="faq-title" className={s.h2}>Perguntas frequentes</h2><p>Não encontrou o que procurava? Fale com a gente pelo WhatsApp no rodapé.</p></div>
      <div className={s.faq} data-reveal-group>{homeFaq.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true"/></summary><p>{answer}</p></details>)}</div>
    </div>
  </section>;
}

