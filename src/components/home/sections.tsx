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
import { resourceShortcuts } from "@/components/landing/client-resources";
import { Arrow } from "./icons";
import { Icon, type IconName } from "@/components/icon";
import { Ecosystem, HeroSlides, type EcosystemGroup } from "./interactive";
import s from "./home.module.css";

const categoryPhotos: Record<string, string> = {
  decoration: "specialties/decoration", buffet: "specialties/buffet", photography: "specialties/photography", venues: "specialties/venue",
  ceremonial: "specialties/ceremonial", music: "specialties/music", flowers: "specialties/flowers", sweets: "specialties/sweets",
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
  { src: "/images/landing/garden-ceremony.webp", caption: "Cerimônia ao ar livre", position: "50% 60%", label: "Espaços", href: "/especialidades/venues" },
  { src: "/images/home/table.webp", caption: "Mesa posta ao entardecer", position: "50% 50%", label: "Decoração", href: "/especialidades/decoration" },
  { src: "/images/home/lighting.webp", caption: "Recepção sob luzes", position: "50% 40%", label: "Música", href: "/especialidades/music" },
  { src: "/images/home/editorial-ceremony.webp", caption: "Detalhes da cerimônia", position: "40% 50%", label: "Cerimonial", href: "/especialidades/ceremonial" },
];

const heroChips = ["decoration", "buffet", "photography", "music", "venues"];

export function HomeHero({ search }: { search: ReactNode }) {
  return <section className={s.hero} aria-labelledby="hero-title">
    <div className={`${s.container} ${s.heroGrid}`}>
      <div className={s.heroCopy}>
        <p className={s.heroEyebrow}>Casamentos, aniversários, formaturas e eventos</p>
        <h1 id="hero-title" className={s.heroTitle}>Encontre os profissionais certos para o seu <em>evento.</em></h1>
        <p className={s.heroText}>O Romam conecta você a profissionais e reúne propostas, gastos e planejamento do seu evento.</p>
        <a href="#como-funciona" className={s.heroGuide}>Primeira vez por aqui? Conheça o Romam <Arrow direction="down"/></a>
        <div id="busca" className={s.heroSearch}>{search}</div>
        <nav className={s.heroChips} aria-label="Mais procurados"><span aria-hidden="true">Mais procurados</span><ul>{heroChips.map(key => <li key={key}><Link href={`/especialidades/${key}`} prefetch={false}>{categoryVisuals.find(group => group.key === key)!.label}</Link></li>)}</ul></nav>
        <ul className={s.heroTrust}><li>Perfis com portfólio</li><li>Contato direto com o profissional</li><li>Planejamento gratuito</li></ul>
      </div>
      <div className={s.heroVisual}>
        <HeroSlides slides={heroSlides}/>
        <p className={s.heroPill}><span aria-hidden="true">✓</span>Fale direto com o profissional, sem intermediários</p>
      </div>
    </div>
  </section>;
}

/* ================= Categories ================= */
export function HomeCategories({ categories, region }: { categories: MarketplaceCategory[]; region?: LandingRegion | null }) {
  const items = homeCategories(categories, region);
  return <section className={s.section} id="categorias" aria-labelledby="categories-title">
    <div className={s.container}>
      <SectionHead id="categories-title" title="Fornecedores por especialidade" text="Escolha o que você procura e veja quem atende na sua cidade." link={<Link href="/especialidades" className={s.link}>Ver todas<Arrow/></Link>}/>
      {items.length === 0
        ? <p className={s.lead} role="status">As categorias estão sendo preparadas. Explore o Romam para conhecer as opções disponíveis.</p>
        : <ul className={s.categoryGrid} data-reveal-group>{items.map((item, index) => <li key={item.key}>
          <LocationCategory categoryKey={item.key} categories={categories} region={region} className={s.category} aria-label={`Ver fornecedores de ${item.label}`}>
            <Image src={`/images/home/${item.photo}.webp`} alt="" fill sizes="(max-width: 640px) 75vw, (max-width: 1100px) 33vw, 300px" className={s.categoryImage}/>
            <span className={s.categoryIndex} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className={s.categoryText}><strong>{item.label}</strong><small>{item.note}</small></span>
            <span className={s.categoryGo} aria-hidden="true"><Arrow/></span>
          </LocationCategory>
        </li>)}</ul>}
      {items.length > 0 && <div className={s.categoryMore}>
        <div><h3>Não encontrou o fornecedor que procura?</h3><p>Mostramos algumas especialidades aqui. Explore a lista completa para encontrar mais profissionais para o seu evento.</p></div>
        <Link href="/especialidades" className={s.button}>Explorar todas as especialidades<Arrow/></Link>
      </div>}
    </div>
  </section>;
}

/* ================= Supplier card (specialty feed) ================= */
export function SupplierCard({ provider: p }: { provider: PublicProvider }) {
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

export { HomeSteps } from "./how-it-works";

/* ================= Ecosystem ================= */
const state = (label: string) => <span className={s.pill} data-tone={["Confirmada", "Quitado", "Contratado"].includes(label) ? "ok" : label === "Recusou" ? "off" : label === "Proposta recebida" ? undefined : "warn"}>{label}</span>;

export function GuestsPreview() {
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Convidados</b><span>Confirmações</span><span>Mesas</span><em>+ Adicionar</em></div>
    <div className={s.uiTable}>
      <div className={s.uiHead}><span>Nome</span><span>Grupo</span><span>Presença</span></div>
      {[["Ana Souza", "Família", "Confirmada"], ["Lucas Lima", "Amigos", "Aguardando"], ["Marina Costa", "Trabalho", "Confirmada"], ["Pedro Alves", "Família", "Confirmada"], ["Júlia Rocha", "Amigos", "Recusou"]].map(([name, group, label]) => <div key={name} className={s.uiRow}><span>{name}</span><span>{group}</span>{state(label)}</div>)}
    </div>
  </div>;
}
export function TablesPreview() {
  const tables = [["Mesa 1", 8, 8], ["Mesa 2", 8, 6], ["Mesa 3", 6, 6], ["Mesa 4", 8, 3], ["Mesa 5", 6, 4], ["Noivos", 2, 2]] as const;
  return <div className={s.ui}>
    <div className={s.uiBar}><span>Convidados</span><b>Mesas</b><span>Salão principal</span></div>
    <div className={s.floor}>{tables.map(([name, seats, taken]) => <div key={name} className={s.floorTable}>
      <div className={s.seats} style={{ "--n": seats } as CSSProperties}>{Array.from({ length: seats }, (_, seat) => <i key={seat} data-taken={seat < taken || undefined} style={{ "--k": seat } as CSSProperties}/>)}</div>
      <span>{name}</span><small>{taken} de {seats} lugares</small>
    </div>)}</div>
  </div>;
}
export function FinancePreview() {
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
export function SitePreview() {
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
function TimelinePreview() {
  const steps = [["14:00", "Montagem", "Decoração e flores"], ["16:30", "Chegada dos convidados", "Cerimonial"], ["17:00", "Cerimônia", "Música e fotografia"], ["19:00", "Recepção e jantar", "Buffet e DJ"], ["23:30", "Desmontagem", "Decoração"]] as const;
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Cronograma do dia</b><span>Casamento Ana &amp; Pedro · 20 de junho</span></div>
    <ol className={s.timeline}>{steps.map(([time, title, who], index) => <li key={time} data-done={index < 2 || undefined}><time>{time}</time><span><b>{title}</b><small>{who}</small></span></li>)}</ol>
    <div className={s.uiFoot}><span>Checklist do evento</span><span className={s.meter}><i style={{ "--p": 18 / 24 } as CSSProperties}/><small>18 de 24</small></span></div>
  </div>;
}
function EventSuppliersPreview() {
  return <div className={s.ui}>
    <div className={s.uiBar}><b>Fornecedores do evento</b><span>Orçamento global</span><span>Responsáveis</span></div>
    <div className={s.uiTable}>
      <div className={s.uiHead}><span>Especialidade</span><span>Responsável</span><span>Situação</span></div>
      {[["Buffet", "Cerimonial", "Contratado"], ["Decoração", "Noivos", "Contratado"], ["Fotografia", "Cerimonial", "Proposta recebida"], ["DJ", "Cerimonial", "Pendente"], ["Flores", "Noivos", "Pendente"]].map(([name, owner, label]) => <div key={name} className={s.uiRow}><span>{name}</span><span>{owner}</span>{state(label)}</div>)}
    </div>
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
  const groups: EcosystemGroup[] = [
    { id: "cliente", label: "Para quem vai celebrar", intro: "Gratuito para organizar o seu evento, do primeiro orçamento ao grande dia.", tabs: [
      { id: "convidados", title: "Convidados e confirmações", text: "Lista por grupos, com presença confirmada pelos próprios convidados.", href: tool("Convidados"), cta: "Organizar convidados", preview: <GuestsPreview/> },
      { id: "mesas", title: "Mesas", text: "Distribua os convidados pelo salão e veja os lugares livres.", href: tool("Mesas"), cta: "Montar as mesas", preview: <TablesPreview/> },
      { id: "gastos", title: "Controle de gastos", text: "Parcelas, contratos e pagamentos de cada fornecedor.", href: tool("Controle de gastos"), cta: "Controlar gastos", preview: <FinancePreview/> },
      { id: "site", title: "Site do evento", text: "Data, local, programação e confirmação de presença em um link.", href: tool("Site do evento"), cta: "Criar o site", preview: <SitePreview/> },
    ] },
    { id: "profissional", label: "Para cerimonialistas e profissionais", intro: "Coordene o evento inteiro e o seu negócio na mesma plataforma.", tabs: [
      { id: "cronograma", title: "Planejamento global", text: "Cronograma do dia, checklist e horários de montagem, cerimônia e recepção.", href: "/para-fornecedores", cta: "Conhecer para cerimonialistas", preview: <TimelinePreview/> },
      { id: "fornecedores", title: "Fornecedores do evento", text: "Quem já foi contratado, o que falta e quem é responsável por cada parte.", href: "/para-fornecedores", cta: "Conhecer para cerimonialistas", preview: <EventSuppliersPreview/> },
      { id: "comercial", title: "Gestão do negócio", text: "Leads, propostas, contratos, agenda e financeiro em um só painel.", href: "/para-fornecedores", cta: "Conhecer para profissionais", preview: <ProPreview/> },
    ] },
  ];
  return <section className={s.section} id="ecossistema" aria-labelledby="eco-title">
    <div className={s.container}>
      <div className={s.ecoShell}>
        <header className={s.ecoHead}><span className={s.ecoEyebrow}>Plataforma Romam</span><h2 id="eco-title" className={s.ecoTitle}>Planeje tudo em <em>um só lugar.</em></h2><p>Além de encontrar fornecedores, o Romam organiza o evento do começo ao fim, para quem celebra e para quem faz acontecer.</p></header>
        <Ecosystem groups={groups}/>
      </div>
    </div>
  </section>;
}

/* ================= For professionals ================= */
export function HomeForProfessionals() {
  const perks: [IconName, string][] = [["envelope", "Pedidos de orçamento de quem já está procurando"], ["camera", "Perfil com portfólio, serviços e regiões atendidas"], ["quotes", "Conversas, propostas, agenda e financeiro"]];
  return <section className={s.section} id="profissionais" aria-labelledby="pro-title">
    <div className={s.container}>
      <div className={s.proBand} data-reveal-group>
        <div className={s.proCopy}>
          <p className={s.proBadge}>Grátis no lançamento</p>
          <h2 id="pro-title" className={s.proTitle}>Você trabalha com eventos? <em>Seus próximos clientes estão aqui.</em></h2>
          <p className={s.proLead}>Apresente seu trabalho para quem está planejando a festa e receba pedidos de orçamento direto no seu perfil, sem mensalidade neste lançamento.</p>
          <ul className={s.proPerks}>{perks.map(([icon, text]) => <li key={text}><span aria-hidden="true"><Icon name={icon}/></span>{text}</li>)}</ul>
          <div className={s.actions}>
            <Link href="/para-fornecedores/cadastro" className={`${s.button} ${s.buttonLight}`}>Cadastrar meu negócio <Arrow/></Link>
            <Link href="/para-fornecedores" className={s.proMore}>Conhecer o Romam para fornecedores</Link>
          </div>
          <p className={s.proNote}><Icon name="shield"/>Todo fornecedor é analisado pela nossa equipe antes de aparecer no site.</p>
        </div>
        <div className={s.proVisual} aria-hidden="true">
          <span className={s.photo}><Image src="/images/home/decoration.webp" alt="" fill sizes="(max-width: 900px) 92vw, 42vw"/></span>
          <div className={s.proFloat}><span><Icon name="envelope"/></span><div><strong>Novo pedido de orçamento</strong><small>Aniversário · 80 convidados</small></div></div>
        </div>
      </div>
    </div>
  </section>;
}

/* ================= FAQ ================= */
// Answers open with a direct reply so search engines and AI assistants can quote them.
export const homeFaqGroups: { id: string; title: string; items: [string, string][] }[] = [
  { id: "duvidas-planejar", title: "Planejar o evento", items: [
    ["Como encontrar fornecedores de festa e casamento perto de mim?", "Digite a especialidade e a cidade do evento na busca do topo da página. O Romam mostra decoradores, buffets, fotógrafos, espaços, cerimonialistas, músicos e outros profissionais que atendem a sua região, com portfólio, serviços e selo de perfil verificado para comparar antes de pedir orçamento."],
    ["Quanto custa usar o Romam para organizar meu evento?", "Para quem vai celebrar, o Romam é gratuito. Você busca fornecedores, pede orçamentos, conversa com os profissionais e usa as ferramentas de convidados, mesas, controle de gastos e site do evento sem pagar nada."],
    ["Como pedir e comparar orçamentos de vários fornecedores?", "Abra o perfil de cada profissional e envie o pedido com a data, a cidade e os detalhes do evento. As conversas e as propostas recebidas ficam reunidas na sua conta, para comparar valores e condições antes de decidir."],
    ["Como organizar a lista de convidados, a confirmação de presença e as mesas?", "Monte a lista por grupos, como família, amigos e trabalho, e compartilhe o site do evento para que os próprios convidados confirmem presença. Depois, distribua os confirmados pelas mesas do salão e acompanhe os lugares livres."],
    ["Como controlar os gastos de um casamento ou de uma festa?", "Informe o orçamento total do evento. Quando você aceita uma proposta, o valor dela passa a contar como comprometido e o Romam mostra quanto ainda está disponível. Parcelas e pagamentos ficam separados e só contam como pagos depois de confirmados."],
  ] },
  { id: "duvidas-seguranca", title: "Segurança e pagamentos", items: [
    ["Como saber se um fornecedor de eventos é confiável?", "Procure o selo de perfil verificado. Ele indica que a equipe Romam analisou os dados do cadastro, como nome, empresa, CPF ou CNPJ, telefone e área de atuação. Veja também o portfólio e os serviços publicados e converse com o profissional antes de fechar."],
    ["O pagamento ao fornecedor é feito pelo Romam?", "Não. O Romam não processa nem transfere dinheiro. Você combina a forma de pagamento diretamente com o fornecedor e registra contratos, parcelas e pagamentos na plataforma para acompanhar o que já foi pago e o que falta."],
    ["Aceitar uma proposta me obriga a assinar contrato ou pagar na hora?", "Não. Aceitar uma proposta reserva o valor no orçamento do seu evento para você acompanhar os compromissos. O aceite não registra pagamento nem exige assinatura. O contrato é feito e assinado diretamente com o profissional, fora do Romam; ele pode registrar o contrato fechado aqui para você acompanhar valor, parcelas e pagamentos."],
  ] },
  { id: "duvidas-profissionais", title: "Para profissionais de eventos", items: [
    ["Como divulgar meu trabalho de decoração, buffet ou fotografia e receber pedidos de orçamento?", "Cadastre o seu negócio, monte o perfil público com portfólio e publique os seus serviços e as cidades que você atende. Clientes que estão planejando eventos na sua região encontram o perfil e enviam pedidos de orçamento diretamente para você."],
    ["O cadastro de profissional no Romam é gratuito?", "Sim. Neste lançamento, o cadastro e o perfil de fornecedor não têm custo e não pedimos cartão de crédito. Cada cadastro passa por análise antes de o perfil ser liberado. O Romam aceita CPF ou CNPJ, então serve para MEI, autônomos e empresas."],
    ["O Romam gera ou assina contratos?", "Não. Você faz e assina o contrato com o seu cliente do jeito que já trabalha. No Romam, você registra o contrato fechado, com valor, parcelas e, se quiser, a foto do documento assinado, e o cliente acompanha tudo no painel dele."],
    ["Cerimonialistas conseguem coordenar vários fornecedores no mesmo evento?", "Sim. O planejamento global reúne o cronograma do dia, o checklist e os fornecedores do evento, com o que já foi contratado, o que falta e quem é responsável por cada parte. Leads, propostas, agenda e financeiro do negócio ficam no mesmo painel."],
  ] },
];
export const homeFaq = homeFaqGroups.flatMap(group => group.items);

export function HomeFaq() {
  return <section className={s.section} id="duvidas" aria-labelledby="faq-title">
    <div className={`${s.container} ${s.faqGrid}`}>
      <div className={s.faqAside}>
        <span className={s.ecoEyebrow}>Dúvidas frequentes</span>
        <h2 id="faq-title" className={s.ecoTitle}>Tudo o que você precisa saber <em>antes de começar.</em></h2>
        <p className={s.lead}>Como encontrar fornecedores, comparar orçamentos, controlar os gastos e divulgar o seu trabalho.</p>
        <nav className={s.faqTopics} aria-label="Temas das perguntas">{homeFaqGroups.map(group => <a key={group.id} href={`#${group.id}`}>{group.title}<small>{group.items.length}</small></a>)}</nav>
        <p className={s.faqHelp}>Não encontrou a resposta? Fale com a gente pelo WhatsApp no rodapé.</p>
      </div>
      <div className={s.faqGroups}>{homeFaqGroups.map(group => <section key={group.id} id={group.id} className={s.faqGroup} aria-labelledby={`${group.id}-title`}>
        <h3 id={`${group.id}-title`}>{group.title}</h3>
        <div className={s.faq} data-reveal-group>{group.items.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true"/></summary><p>{answer}</p></details>)}</div>
      </section>)}</div>
    </div>
  </section>;
}

