import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeHeader } from "@/components/home/header";
import { Arrow } from "@/components/home/icons";
import { Icon, type IconName } from "@/components/icon";
import { LandingFooter } from "@/components/landing/footer";
import { publicMetadata } from "@/lib/growth/seo";
import { siteOrigin } from "@/lib/public-data";
import home from "@/components/home/home.module.css";
import landing from "../landing.module.css";
import s from "./page.module.css";

export const metadata: Metadata = publicMetadata(siteOrigin(), "/para-fornecedores", "Romam para fornecedores | Cadastre seu negócio de eventos", "Apresente seu trabalho para quem está planejando um evento. Cadastro gratuito no lançamento, com análise de cada fornecedor.", { image: "/images/providers-preview/floral-arch.webp", imageAlt: "Entrada de celebração com decoração floral" });

const benefits: [IconName, string, string][] = [
  ["envelope", "Pedidos de orçamento", "Quem está planejando encontra você pela categoria e pela cidade e pede orçamento direto no seu perfil."],
  ["camera", "Vitrine do seu trabalho", "Perfil público com portfólio, serviços, regiões atendidas e preço inicial, do jeito que você quiser mostrar."],
  ["shield", "Selo de perfil verificado", "Todo fornecedor passa por análise. O cliente sabe que está falando com um negócio real."],
  ["quotes", "Seu negócio organizado", "Conversas, propostas, contratos, agenda e financeiro no mesmo painel, sem planilhas soltas."],
];

const steps: [string, string][] = [
  ["Cadastre seu negócio", "Leva poucos minutos: seus dados de contato, CPF ou CNPJ e a sua área de atuação."],
  ["Nossa equipe analisa", "Conferimos se o negócio é real antes de liberar o acesso. Você acompanha a análise entrando na sua conta."],
  ["Monte o perfil e apareça", "Com o acesso liberado, você publica portfólio e serviços e passa a receber pedidos de orçamento."],
];

const faq: [string, string][] = [
  ["O cadastro é gratuito?", "Sim. Neste lançamento, o cadastro e o perfil de fornecedor não têm custo e não pedimos cartão de crédito."],
  ["Por que vocês analisam cada fornecedor?", "Para proteger quem contrata e quem trabalha sério. Perfis falsos e golpes afastam os clientes de todo mundo; a análise mantém o Romam confiável."],
  ["O que é conferido na análise?", "Os dados informados no cadastro: nome, empresa, CPF ou CNPJ, telefone e área de atuação. Se precisarmos de algo mais, entramos em contato."],
  ["Sou autônomo, posso me cadastrar?", "Pode. O cadastro aceita CPF ou CNPJ, então serve para MEI, autônomos e empresas."],
  ["Quanto tempo leva para meu perfil aparecer?", "Depende do volume de cadastros. Depois da liberação, o perfil aparece assim que você publicar seus serviços."],
];

export default async function ProvidersPage() {
  return <div className={`${home.home} ${s.page}`}>
    <a href="#conteudo" className={landing.skipLink}>Ir para o conteúdo</a>
    <HomeHeader/>
    <main id="conteudo">
      <section className={s.hero} aria-labelledby="providers-title">
        <div className={`${home.container} ${s.heroGrid}`}>
          <div className={s.heroCopy}>
            <p className={s.badge}>Grátis no lançamento</p>
            <h1 id="providers-title" className={s.title}>Seu trabalho merece ser <em>encontrado</em>.</h1>
            <p className={s.heroLead}>O Romam conecta fornecedores de eventos a quem está planejando a festa. Mostre o que você faz, receba pedidos de orçamento e organize o seu negócio em um só lugar.</p>
            <div className={s.heroActions}>
              <Link href="/para-fornecedores/cadastro" className={home.button}>Cadastrar meu negócio <Arrow/></Link>
              <a href="#aprovacao" className={home.link}>Como funciona a aprovação <Arrow direction="down"/></a>
            </div>
            <ul className={s.heroFacts}><li>Sem mensalidade</li><li>Sem cartão de crédito</li><li>Todo perfil analisado</li></ul>
          </div>
          <figure className={s.showcase}>
            <p className={s.previewLabel}>Prévia do perfil público</p>
            <div className={s.profile} aria-hidden="true">
              <div className={s.profileHead}><span>Decoração · Assis, SP</span><strong>Ateliê Flor</strong></div>
              <span className={s.profileCover}><Image src="/images/providers-preview/floral-arch.webp" alt="" fill priority sizes="(max-width: 900px) 88vw, 460px"/></span>
              <div className={s.profileBody}>
                <p className={s.profilePrice}>Preço sob consulta</p>
                <div className={s.profileActions}><span className={s.profileSecondary}>Conversar com o profissional</span><span className={s.profileButton}>Solicitar orçamento</span></div>
                <div className={s.portfolioHead}><strong>Portfólio</strong><small>2 fotos</small></div>
                <div className={s.portfolio}>
                  <span><Image src="/images/providers-preview/bouquet.webp" alt="" fill sizes="(max-width: 560px) 42vw, 210px"/></span>
                  <span><Image src="/images/providers-preview/floral-table.webp" alt="" fill sizes="(max-width: 560px) 42vw, 210px"/></span>
                </div>
              </div>
            </div>
            <figcaption className={s.caption}>Exemplo ilustrativo de um perfil publicado. Fotos e dados de exemplo.</figcaption>
          </figure>
        </div>
        <div className={home.container}><p className={s.audience}><span>Para quem faz eventos acontecerem:</span> decoração, buffet, fotografia e vídeo, música, doces e bolos, espaços, cerimonial e muito mais.</p></div>
      </section>

      <section className={home.section} aria-labelledby="benefits-title">
        <div className={home.container}>
          <header className={s.sectionHead}><h2 id="benefits-title" className={s.sectionTitle}>Tudo o que o seu negócio precisa para crescer</h2><p className={home.lead}>Do primeiro contato ao pagamento final, sem trocar de ferramenta.</p></header>
          <ul className={s.benefits}>{benefits.map(([icon, title, text]) => <li key={title}><span className={s.benefitIcon} aria-hidden="true"><Icon name={icon}/></span><h3>{title}</h3><p>{text}</p></li>)}</ul>
        </div>
      </section>

      <section className={`${home.section} ${s.approval}`} id="aprovacao" aria-labelledby="approval-title">
        <div className={`${home.container} ${s.approvalGrid}`}>
          <div className={s.approvalCopy}>
            <h2 id="approval-title" className={s.sectionTitle}>Por que aprovamos cada fornecedor</h2>
            <p className={home.lead}>Golpes e perfis falsos fazem o cliente desconfiar de todo mundo. Por isso nenhum fornecedor entra no Romam sem passar pela nossa equipe. Quem contrata fica tranquilo, e o seu trabalho ganha a credibilidade que merece.</p>
          </div>
          <ol className={s.steps}>{steps.map(([title, text], index) => <li key={title}><span className={s.stepNumber} aria-hidden="true">{index + 1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
        </div>
      </section>

      <section className={home.section} aria-labelledby="signup-cta-title">
        <div className={`${home.container} ${s.cta}`}>
          <div><p className={s.badgeSoft}>Grátis no lançamento</p><h2 id="signup-cta-title" className={s.sectionTitle}>Pronto para mostrar o seu trabalho?</h2><p className={home.lead}>O cadastro leva poucos minutos. Depois do envio, nossa equipe analisa os dados e libera o seu acesso.</p></div>
          <div className={s.ctaActions}><Link href="/para-fornecedores/cadastro" className={home.button}>Cadastrar meu negócio <Arrow/></Link><Link href="/entrar" className={home.link}>Já tenho uma conta</Link></div>
        </div>
      </section>

      <section className={home.section} aria-labelledby="providers-faq-title">
        <div className={`${home.container} ${s.faq}`}>
          <h2 id="providers-faq-title" className={s.sectionTitle}>Perguntas frequentes</h2>
          <div>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        </div>
      </section>
    </main>
    <LandingFooter/>
  </div>;
}
