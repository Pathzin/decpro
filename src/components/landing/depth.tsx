import Link from "next/link";
import { Icon } from "@/components/icon";
import { landingAccess } from "@/lib/landing-destination";
import { LandingBotanicalBackground } from "./botanical-background";
import s from "./depth.module.css";

const pillars = [
  { title: "Planejamento", text: "Organize etapas, informações do evento, convidados e mesas em um planejamento que acompanha suas decisões.", path: "/cliente/planejamento", link: "Conhecer o planejamento" },
  { title: "Orçamento e propostas", text: "Acompanhe propostas, consulte serviços e condições e organize os gastos antes de tomar uma decisão.", path: "/cliente/propostas", link: "Acompanhar propostas" },
  { title: "Comunicação", text: "Converse com os profissionais pelo DecPro e mantenha o histórico das conversas próximo das suas propostas.", path: "/cliente/conversas", link: "Abrir suas conversas" },
];

export function OrganizedEvent() {
  return <section id="organizacao" data-landing-depth="organization" className={`${s.section} ${s.organization}`} aria-labelledby="organization-title">
    <div className={`${s.inner} ${s.organizationLayout}`}>
      <div className={s.intro}><p className={s.kicker}>ORGANIZAÇÃO SEM COMPLICAÇÃO</p><h2 id="organization-title">Seu evento,<br/> organizado em <em>um só lugar.</em></h2><p className={s.description}>Centralize os detalhes que fazem diferença. Planejamento, profissionais, propostas e gastos podem acompanhar você durante toda a jornada.</p><span className={s.signature}>Cada detalhe encontra seu lugar.</span></div>
      <div className={s.pillars}>{pillars.map((pillar, index) => <article className={s.pillar} key={pillar.title}><span className={s.number} aria-hidden="true">0{index + 1}</span><div><h3>{pillar.title}</h3><p>{pillar.text}</p><Link href={landingAccess(pillar.path)} prefetch={false}>{pillar.link}<span aria-hidden="true"> ↗</span></Link></div></article>)}</div>
    </div>
  </section>;
}

const connections = [
  { title: "Encontre", icon: "search", text: "Descubra profissionais por categoria e região. Veja o perfil e conheça seu portfólio.", link: "Explorar profissionais", path: "/cliente/explorar" },
  { title: "Converse", icon: "chat", text: "Abra uma conversa com o profissional para alinhar os detalhes e solicitar um orçamento.", link: "Ir para conversas", path: "/cliente/conversas" },
  { title: "Receba propostas", icon: "quotes", text: "Consulte os serviços, valores e condições enviados pelo profissional, com o histórico das versões.", link: "Consultar propostas", path: "/cliente/propostas" },
  { title: "Formalize", icon: "quotes", text: "Acompanhe a proposta aceita e o contrato vinculado, preservando o que foi combinado.", link: "Acompanhar a contratação", path: "/cliente/propostas" },
];

export function ConnectedJourney() {
  return <section id="jornada-integrada" data-landing-depth="journey" className={`${s.section} ${s.journey}`} aria-labelledby="journey-title">
    <div className={s.inner}>
      <header className={s.journeyHeader}><div><p className={s.kicker}>UMA JORNADA MAIS CLARA</p><h2 id="journey-title">Da descoberta ao contrato,<br/> <em>tudo faz parte da mesma jornada.</em></h2></div><p className={s.description}>O perfil leva à conversa. A conversa aproxima os detalhes. Propostas e contratos mantêm o combinado conectado ao histórico da negociação.</p></header>
      <ol className={s.timeline} aria-label="Ferramentas que se conectam">{connections.map(connection => <li key={connection.title}><span className={s.milestone} aria-hidden="true"><Icon name={connection.icon}/></span><h3>{connection.title}</h3><p>{connection.text}</p><Link href={landingAccess(connection.path)} prefetch={false}>{connection.link}<span aria-hidden="true"> →</span></Link></li>)}</ol>
    </div>
  </section>;
}

export function PartnershipNetwork() {
  return <section id="boas-parcerias" data-landing-depth="network" className={`${s.section} ${s.network}`} aria-labelledby="network-title">
    <LandingBotanicalBackground placement="clients"/>
    <div className={s.inner}>
      <header className={s.networkHeader}><p className={s.kicker}>UM ECOSSISTEMA DE EVENTOS</p><h2 id="network-title">Boas parcerias fazem<br/> <em>eventos extraordinários.</em></h2><p className={s.description}>O DecPro aproxima quem está planejando um evento de quem trabalha todos os dias para fazê-lo acontecer.</p></header>
      <div className={s.audiences}>
        <article className={s.organizer}><p className={s.audienceLabel}>PARA QUEM ORGANIZA</p><h3>Seu sonho ganha<br/> boas companhias.</h3><p>Encontre profissionais, centralize decisões e acompanhe seu planejamento com mais clareza.</p><Link href="/cadastro/cliente" prefetch={false}>Quero organizar meu evento<span aria-hidden="true"> →</span></Link></article>
        <article className={s.professional}><p className={s.audienceLabel}>PARA QUEM FAZ ACONTECER</p><h3>Seu trabalho encontra<br/> novas conexões.</h3><p>Apresente seu trabalho, converse com clientes, envie propostas e construa parcerias profissionais com consentimento mútuo.</p><Link href="/cadastro/decoradora" prefetch={false}>Quero apresentar meu trabalho<span aria-hidden="true"> →</span></Link></article>
      </div>
    </div>
  </section>;
}
