import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { HomeHeader } from "@/components/home/header";
import { FinancePreview, GuestsPreview, SitePreview, TablesPreview } from "@/components/home/sections";
import { Arrow } from "@/components/home/icons";
import { Icon, type IconName } from "@/components/icon";
import { LandingFooter } from "@/components/landing/footer";
import { landingAccess } from "@/lib/landing-destination";
import { publicMetadata } from "@/lib/growth/seo";
import { siteOrigin } from "@/lib/public-data";
import home from "@/components/home/home.module.css";
import styles from "../landing.module.css";
import s from "./page.module.css";

export const metadata: Metadata = publicMetadata(siteOrigin(), "/planejamento", "Ferramentas de planejamento de eventos | Romam", "Lista de convidados com confirmação, mapa de mesas, controle de gastos e site do evento. Ferramentas gratuitas para organizar sua festa no Romam.", { image: "/images/home/table.webp", imageAlt: "Mesa posta para uma recepção" });

const tools: { icon: IconName; title: string; text: string; points: string[]; href: string; cta: string; preview: ReactNode }[] = [
  { icon: "clients", title: "Convidados e confirmações", text: "Monte a lista por grupos e acompanhe quem já confirmou presença, sem planilha e sem mensagem perdida.", points: ["Grupos como família, amigos e trabalho", "Presença confirmada pelos próprios convidados", "Contagem sempre atualizada para o buffet"], href: "/cliente/planejamento?tab=guests", cta: "Organizar convidados", preview: <GuestsPreview/> },
  { icon: "chair", title: "Mapa de mesas", text: "Distribua os convidados pelo salão e veja na hora quantos lugares ainda estão livres em cada mesa.", points: ["Mesas com número de lugares", "Lugares ocupados e livres à vista", "Ajuste fácil quando a lista muda"], href: "/cliente/planejamento?tab=tables", cta: "Montar as mesas", preview: <TablesPreview/> },
  { icon: "finance", title: "Controle de gastos", text: "Saiba quanto já foi comprometido, o que já foi pago e o que ainda falta pagar a cada fornecedor.", points: ["Parcelas e contratos de cada fornecedor", "Orçamento total, comprometido e restante", "Propostas aceitas entram no seu orçamento"], href: "/cliente/gastos", cta: "Controlar gastos", preview: <FinancePreview/> },
  { icon: "events", title: "Site do evento", text: "Reúna data, local, programação e confirmação de presença em um link para enviar aos convidados.", points: ["Data, local e como chegar", "Programação do dia", "Você escolhe o que publicar"], href: "/cliente/sites", cta: "Criar o site", preview: <SitePreview/> },
];

export default function PlanningPage() {
  return <div className={`${home.home} ${s.page}`}>
    <a href="#conteudo" className={styles.skipLink}>Ir para o conteúdo</a>
    <HomeHeader/>
    <main id="conteudo">
      <section className={s.hero} aria-labelledby="planning-title">
        <div className={`${home.container} ${s.heroInner}`}>
          <p className={s.badge}>Ferramentas gratuitas para quem planeja</p>
          <h1 id="planning-title" className={s.title}>Planeje cada detalhe, <em>sem planilha</em>.</h1>
          <p className={s.lead}>Convidados, mesas, gastos e o site do evento no mesmo painel. Tudo salvo, organizado e acessível no computador e no celular.</p>
          <div className={s.actions}><Link href="/cadastro/cliente" className={home.button}>Começar a planejar grátis<Arrow/></Link><Link href="/entrar" className={home.link}>Já tenho uma conta<Arrow/></Link></div>
          <nav className={s.jump} aria-label="Ferramentas">{tools.map((tool, index) => <a key={tool.title} href={`#ferramenta-${index + 1}`}><Icon name={tool.icon}/>{tool.title}</a>)}</nav>
        </div>
      </section>
      {tools.map((tool, index) => <section key={tool.title} id={`ferramenta-${index + 1}`} className={s.tool} aria-labelledby={`tool-${index + 1}`}>
        <div className={`${home.container} ${s.toolGrid}`}>
          <div className={s.toolCopy}>
            <span className={s.toolIcon} aria-hidden="true"><Icon name={tool.icon}/></span>
            <h2 id={`tool-${index + 1}`} className={s.toolTitle}>{tool.title}</h2>
            <p>{tool.text}</p>
            <ul>{tool.points.map(point => <li key={point}>{point}</li>)}</ul>
            <Link href={landingAccess(tool.href)} prefetch={false} className={home.link}>{tool.cta}<Arrow/></Link>
          </div>
          <div className={s.toolPreview} aria-hidden="true">{tool.preview}<small>Prévia ilustrativa · dados de exemplo</small></div>
        </div>
      </section>)}
      <section className={s.closing} aria-labelledby="planning-closing">
        <div className={`${home.container} ${s.closingInner}`}>
          <h2 id="planning-closing" className={s.closingTitle}>Seu evento organizado <em>desde o primeiro dia</em>.</h2>
          <p>Crie sua conta grátis e use todas as ferramentas de planejamento junto com a busca de fornecedores.</p>
          <div className={s.actions}><Link href="/cadastro/cliente" className={`${home.button} ${home.buttonLight}`}>Criar minha conta grátis<Arrow/></Link><Link href="/especialidades" className={s.closingLink}>Ver fornecedores<Arrow/></Link></div>
        </div>
      </section>
    </main>
    <LandingFooter closing={false}/>
  </div>;
}
