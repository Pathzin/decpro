import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";
import { Arrow } from "./icons";
import s from "./how-it-works.module.css";

const steps: { title: string; short: string; details: string[] }[] = [
  {
    title: "Crie sua conta",
    short: "Escolha “Sou cliente”, toque em “Continuar” e conte sobre seu evento.",
    details: [
      "Os atalhos deste guia abrem o formulário de cliente. Pelo botão Criar conta do menu, selecione Sou cliente e depois Continuar.",
      "Preencha seus dados, e-mail, senha e confirmação de senha, além dos detalhes solicitados sobre o evento.",
      "Depois de concluir o cadastro, entre no seu painel. Se for solicitada a confirmação do e-mail, siga as instruções recebidas.",
    ],
  },
  {
    title: "Encontre profissionais",
    short: "Busque na sua cidade, conheça os trabalhos e comece uma conversa.",
    details: [
      "Pesquise o serviço e a cidade do evento ou explore as especialidades, como decoração, fotografia e buffet.",
      "Abra os perfis para conhecer portfólios, serviços, região de atendimento e as informações disponíveis de cada profissional.",
      "Com sua conta, envie uma solicitação ou converse sobre data, local e o que você precisa. Suas conversas ficam reunidas no painel.",
    ],
  },
  {
    title: "Compare propostas",
    short: "Avalie valores e condições e acompanhe seu orçamento.",
    details: [
      "Consulte as propostas recebidas e confira os serviços, valores e condições de cada versão.",
      "Você pode pedir alterações, recusar ou aceitar uma proposta. O aceite reserva o valor no orçamento disponível do seu evento.",
      "Em Gastos, acompanhe valores comprometidos, pagamentos confirmados e o que falta pagar. Aceitar uma proposta não realiza um pagamento.",
    ],
  },
  {
    title: "Organize os detalhes",
    short: "Tarefas, convidados, mesas e site do evento no seu painel.",
    details: [
      "Use o planejamento para acompanhar tarefas, prazos e os próximos passos do evento.",
      "Organize convidados, confirmações de presença e distribuição nas mesas, conforme os recursos do seu evento.",
      "Crie o site do evento para reunir data, local, programação e confirmação de presença em um link. Você escolhe o que publicar e compartilhar.",
    ],
  },
];

function StepIllustration({ step }: { step: number }) {
  return <div className={`${s.illustration} ${s[`illustration${step}`]}`} aria-hidden="true">
    {step === 1 && <div className={s.accountPreview}>
      <span className={s.previewLabel}>Seu primeiro passo</span>
      <div className={s.accountSelected}><Icon name="clients"/><span>Sou cliente</span><span className={s.check}>✓</span></div>
      <div className={s.accountOther}><Icon name="suppliers"/><span>Sou profissional</span></div>
    </div>}
    {step === 2 && <div className={s.providerPreview}>
      <span className={s.searchPreview}><Icon name="pin"/> Profissionais na sua cidade</span>
      <div className={s.photoPreview}><Image src="/images/home/specialties/photography.webp" alt="" width={88} height={80} sizes="88px"/><span><strong>Conheça os trabalhos</strong><small>Portfólios e serviços</small><span className={s.previewPill}><Icon name="chat"/> Conversar</span></span></div>
    </div>}
    {step === 3 && <div className={s.proposalPreview}>
      <span className={s.documentIcon}><Icon name="quotes"/></span>
      <strong>Proposta recebida</strong><span className={s.documentLine}/><span className={s.documentLine}/>
      <span className={s.previewPill}><Icon name="finance"/> Seu orçamento, à vista</span>
    </div>}
    {step === 4 && <div className={s.plannerPreview}>
      <span className={s.previewLabel}>Tudo no seu painel</span>
      {([['clients', 'Convidados'], ['chair', 'Mesas'], ['events', 'Site do evento']] as [IconName, string][]).map(([icon, label]) => <span className={s.plannerRow} key={label}><Icon name={icon}/>{label}<span className={s.check}>✓</span></span>)}
    </div>}
  </div>;
}

const stepIcons: IconName[] = ["clients", "pin", "quotes", "calendar"];
const stepPhotos = ["/images/how-it-works/step-account.webp", "/images/how-it-works/step-discover.webp", "/images/how-it-works/step-proposals.webp", "/images/how-it-works/step-planning.webp"];
const trust: [IconName, string, string][] = [
  ["shield", "Profissionais analisados", "Cada fornecedor passa pela nossa equipe antes de aparecer no site."],
  ["heart", "Grátis para quem planeja", "Criar a conta e organizar o evento não tem custo."],
  ["chat", "Contato direto", "Você conversa com o profissional, sem intermediário."],
  ["settings", "Seus dados, sua escolha", "Você decide o que publicar e pode pedir a exportação dos seus dados."],
];

export function HomeSteps() {
  return <section className={s.section} id="como-funciona" aria-labelledby="steps-title" tabIndex={-1}>
    <div className={`${s.container} ${s.journey}`}>
      <div className={s.journeyIntro}>
        <p className={s.journeyEyebrow}>É a sua primeira vez no Romam?</p>
        <h2 id="steps-title" className={s.journeyTitle}>Do primeiro orçamento ao <em>grande dia</em>.</h2>
        <p className={s.journeyLead}>Em quatro passos você sai da ideia para o evento organizado. É gratuito para quem está planejando, e tudo fica salvo no seu painel.</p>
        <div className={s.journeyActions}>
          <Link href="/cadastro/cliente" className={s.journeyButton}>Criar minha conta grátis <Arrow/></Link>
          <Link className={s.guideLink} href="/como-funciona">Ver o guia completo <Arrow/></Link>
        </div>
        <p className={s.journeyPro}>Trabalha com eventos? <Link href="/para-fornecedores">Crie seu perfil profissional <Arrow/></Link></p>
      </div>
      <ol className={s.journeySteps} data-reveal-group>{steps.map((step, index) => <li key={step.title}>
        <Link href={`/como-funciona#passo-${index + 1}`} className={s.journeyStep}>
          <span className={s.journeyNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <span className={s.journeyIcon} aria-hidden="true"><Icon name={stepIcons[index]}/></span>
          <span className={s.journeyCopy}><h3>{step.title}</h3><p>{step.short}</p><span className={s.journeyMore}>Ver detalhes <Arrow/></span></span>
        </Link>
      </li>)}</ol>
    </div>
  </section>;
}

export function HowItWorksGuide() {
  return <>
    <section className={s.guideHero} aria-labelledby="guide-title">
      <div className={`${s.container} ${s.guideSplit}`}>
        <div className={s.guideIntro}>
          <Link href="/" className={s.backLink}><Arrow direction="left"/> Início</Link>
          <p className={s.guideEyebrow}>Como funciona o Romam</p>
          <h1 id="guide-title" className={s.guideTitle}>Da primeira ideia <em>ao grande dia</em>, passo a passo.</h1>
          <p className={s.guideLead}>O Romam conecta você aos profissionais certos e reúne conversas, propostas e a organização do evento em um só lugar. Veja como começar, mesmo que você ainda esteja descobrindo o que precisa.</p>
          <div className={s.guideActions}><Link href="/cadastro/cliente" className={s.primaryLink}>Criar minha conta grátis <Arrow/></Link><a href="#passo-1" className={s.guideLink}>Ver o passo a passo <Arrow direction="down"/></a></div>
        </div>
        <figure className={s.guidePhoto}>
          <Image src="/images/landing/footer-reception.webp" alt="Mesa de recepção à luz de velas, com flores brancas e lustres" fill sizes="(max-width: 900px) 100vw, 44vw" preload/>
          <figcaption><span aria-hidden="true">4</span><div><strong>passos simples</strong><small>Do cadastro ao dia do evento, tudo no seu painel.</small></div></figcaption>
        </figure>
      </div>
    </section>
    <div className={s.guideBody}><div className={s.container}>
      <ul className={s.trust} aria-label="Por que usar o Romam">{trust.map(([icon, title, text]) => <li key={title}><span aria-hidden="true"><Icon name={icon}/></span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ul>
      <div className={s.detailedSteps}>{steps.map((step, index) => <section key={step.title} className={s.detailedStep} id={`passo-${index + 1}`} aria-labelledby={`step-title-${index + 1}`} tabIndex={-1}>
        <div className={s.detailVisual}>
          <Image src={stepPhotos[index]} alt="" fill sizes="(max-width: 760px) 100vw, 50vw"/>
          <span className={s.detailBig} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <StepIllustration step={index + 1}/>
        </div>
        <div className={s.detailCopy}><span className={s.detailNumber}><Icon name={stepIcons[index]}/>Passo {index + 1} de 4</span><h2 id={`step-title-${index + 1}`}>{step.title}</h2><p className={s.detailLead}>{step.short}</p><ul>{step.details.map(text => <li key={text}>{text}</li>)}</ul>{index === 0 && <Link href="/cadastro/cliente" className={s.guideLink}>Começar meu cadastro <Arrow/></Link>}</div>
      </section>)}</div>
      <div className={s.closing}><h2>O próximo passo pode ser o primeiro.</h2><p>Crie sua conta e comece pelo que faz sentido para o seu evento.</p><div className={s.actions}><Link href="/cadastro/cliente" className={s.primaryLink}>Criar conta de cliente <Arrow/></Link><Link href="/entrar" className={s.guideLink}>Já tenho uma conta</Link></div></div>
      <section className={s.professionalPanel} aria-labelledby="professional-guide-title"><span className={s.professionalIcon}><Icon name="suppliers"/></span><div><h2 id="professional-guide-title">O seu trabalho é fazer eventos acontecerem?</h2><p>Cadastre seu negócio na página para fornecedores. Depois da análise da nossa equipe, apresente seus serviços, publique seu perfil e acompanhe conversas, propostas e a organização dos atendimentos.</p></div><Link href="/para-fornecedores" className={s.primaryLink}>Sou profissional <Arrow/></Link></section>
    </div></div>
  </>;
}
