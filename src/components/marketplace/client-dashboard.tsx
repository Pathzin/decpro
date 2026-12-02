import Link from "next/link";
import type { ReactNode } from "react";
import { date, money, type ClientProfile, type Summary } from "@/lib/marketplace/data";
import { Icon, type IconName } from "@/components/icon";
import { ActionForm } from "@/components/action-form";
import { startPersonalEvent } from "@/app/cliente/actions";
import s from "./dashboard.module.css";

type UpcomingPayment = { id: string; description: string; next_due: string };

export function countdown(day: string | null) {
  if (!day) return "Defina a data para acompanhar a contagem.";
  const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()) + "T12:00:00Z");
  const days = Math.round((Date.parse(`${day}T12:00:00Z`) - today.getTime()) / 86400000);
  return days > 1 ? `Faltam ${days} dias` : days === 1 ? "É amanhã!" : days === 0 ? "É hoje!" : "Evento realizado";
}
const tools = (event: string): [string, string, string, IconName][] => [
  [`/cliente/planejamento/${event}?tab=guests`, "Convidados e convites", "Envie e acompanhe as respostas", "clients"],
  [`/cliente/sites/${event}?tab=presentes`, "Lista de presentes", "Monte e compartilhe", "heart"],
  [`/cliente/planejamento/${event}?tab=checklist`, "Checklist", "Tarefas e prazos", "quotes"],
  ["/cliente/gastos", "Gastos", "Propostas e pagamentos", "finance"],
];

export function ClientDashboard({ profile, summary, personalEvent, payments=[], paymentsPanel, planning, conversations, commercial }: {
  profile: ClientProfile; summary: Summary; personalEvent?: string | null; payments?: UpcomingPayment[];paymentsPanel?: ReactNode; planning: ReactNode; conversations: ReactNode; commercial?: ReactNode;
}) {
  return <div className={s.dashboard}>
    <header className={s.heading}>
      <div><h1>Olá, {profile.full_name.split(" ")[0]}</h1><p>Aqui está o resumo do seu evento e do que vem a seguir.</p></div>
      <Link className={s.explore} href="/especialidades">Explorar fornecedores <span aria-hidden="true">→</span></Link>
    </header>
    <section className={s.event} aria-labelledby="client-event-title">
      <div className={s.eventIntro}>
        <p className={s.eyebrow}>Seu evento</p>
        <h2 id="client-event-title">{profile.event_type || "Seu grande dia"}</h2>
        <p className={s.countdown}>{countdown(profile.event_date)}</p>
      </div>
      <dl className={s.facts}>
        <div><dt><Icon name="calendar"/>Data</dt><dd>{profile.event_date ? date(profile.event_date) : "A definir"}</dd></div>
        <div><dt><Icon name="pin"/>Região</dt><dd>{profile.city}, {profile.state}</dd></div>
        <div><dt><Icon name="clients"/>Convidados</dt><dd>{profile.guests ?? "A definir"}</dd></div>
      </dl>
      <div className={s.eventActions}>
        {personalEvent ? <Link className={s.primaryAction} href={`/cliente/planejamento/${personalEvent}`}>Organizar meu evento <span aria-hidden="true">→</span></Link>
          : personalEvent === null && <ActionForm action={startPersonalEvent} className={s.startForm} submitLabel="Começar a organizar" pendingLabel="Criando seu evento…"/>}
        <Link className={s.secondaryAction} href="/cliente/configuracoes">Editar preferências</Link>
      </div>
    </section>
    {personalEvent && <nav className={s.tools} aria-label="Ferramentas do seu evento">{tools(personalEvent).map(([href, label, text, icon]) => <Link key={href} href={href}><Icon name={icon}/><span><strong>{label}</strong><small>{text}</small></span></Link>)}</nav>}
    <div className={s.main}>
      <div className={s.mainColumn}>{planning}</div>
      <aside className={s.side} aria-label="Orçamento e vencimentos">
        <Budget summary={summary}/>
        {paymentsPanel??<ClientPayments payments={payments}/>}
      </aside>
    </div>
    <div className={s.columns}>
      <section className={s.card} aria-labelledby="client-conversations-title"><header><h2 id="client-conversations-title">Conversas recentes</h2></header>{conversations}</section>
      {commercial}
    </div>
  </div>;
}

// One compact view of the budget: what is left, and how much is committed and paid.
function Budget({summary}:{summary:Summary}){const budget=summary.budget,share=(v:number)=>budget?Math.min(100,Math.max(0,v/budget*100)):0;return <section className={s.card} aria-labelledby="client-budget-title">
  <header><h2 id="client-budget-title">Orçamento</h2><Link href="/cliente/gastos">Ver gastos →</Link></header>
  {budget==null?<><p className={s.budgetBig}>{money(summary.contracted)}</p><p className={s.empty}>contratados até agora. <Link href="/cliente/configuracoes">Defina seu orçamento</Link> para ver quanto ainda pode gastar.</p></>
  :<><p className={s.budgetBig} data-negative={(summary.remaining??0)<0||undefined}>{money(summary.remaining??0)}</p><p className={s.empty}>disponível de {money(budget)}</p>
   <div className={s.meter} role="img" aria-label={`Comprometido ${Math.round(share(summary.contracted))}% do orçamento, pago ${Math.round(share(summary.paid))}%`}><span style={{width:`${share(summary.contracted)}%`}}/><span style={{width:`${share(summary.paid)}%`}}/></div></>}
  <dl className={s.budgetRows}><div><dt><i data-tone="committed"/>Comprometido</dt><dd>{money(summary.contracted)}</dd></div><div><dt><i data-tone="paid"/>Pago</dt><dd>{money(summary.paid)}</dd></div><div><dt>A pagar</dt><dd>{money(summary.due)}</dd></div></dl>
</section>;}

export function ClientPayments({payments}:{payments:UpcomingPayment[]}){return <section className={s.card} aria-labelledby="client-due-title">
        <header><h2 id="client-due-title">Próximos vencimentos</h2><Link href="/cliente/gastos">Ver gastos →</Link></header>
        {payments.length ? <ul className={s.payments}>{payments.map(payment => <li key={payment.id}>
          <Link href={`/cliente/gastos/${payment.id}`}>{payment.description}</Link><time dateTime={payment.next_due}>{date(payment.next_due)}</time>
        </li>)}</ul> : <p className={s.empty}>Você não tem vencimentos próximos cadastrados.</p>}
      </section>;}
