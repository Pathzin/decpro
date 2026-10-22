import Link from "next/link";
import type { ReactNode } from "react";
import { date, type ClientProfile, type Summary } from "@/lib/marketplace/data";
import { PortalHeading } from "./providers";
import { ExpenseSummary } from "./contracts";
import s from "./dashboard.module.css";

type UpcomingPayment = { id: string; description: string; next_due: string };

export function ClientDashboard({ profile, summary, payments=[], paymentsPanel, planning, conversations, commercial }: {
  profile: ClientProfile; summary: Summary; payments?: UpcomingPayment[];paymentsPanel?: ReactNode; planning: ReactNode; conversations: ReactNode; commercial?: ReactNode;
}) {
  return <div className={s.dashboard}>
    <div className={s.heading}>
      <PortalHeading title={`Seu próximo capítulo, ${profile.full_name.split(" ")[0]}`} description="Escolhas tranquilas para um evento inesquecível."/>
      <Link className={s.explore} href="/cliente/explorar">Explorar fornecedores <span aria-hidden="true">→</span></Link>
    </div>
    <section className={s.event} aria-labelledby="client-event-title">
      <div><p className={s.eyebrow}>Seu evento</p><h2 id="client-event-title">{profile.event_type || "Cada detalhe, no seu tempo"}</h2></div>
      <dl>
        <div><dt>Data</dt><dd>{profile.event_date ? date(profile.event_date) : "A definir"}</dd></div>
        <div><dt>Região</dt><dd>{profile.city}, {profile.state}</dd></div>
        {profile.guests !== null && <div><dt>Convidados previstos</dt><dd>{profile.guests}</dd></div>}
      </dl>
      <Link href="/cliente/configuracoes">Atualizar preferências →</Link>
    </section>
    <section aria-label="Resumo do orçamento"><ExpenseSummary summary={summary}/></section>
    {planning}
    {commercial}
    <div className={s.columns}>
      {paymentsPanel??<ClientPayments payments={payments}/>}
      <section className={s.card} aria-labelledby="client-conversations-title"><header><h2 id="client-conversations-title">Conversas recentes</h2></header>{conversations}</section>
    </div>
  </div>;
}

export function ClientPayments({payments}:{payments:UpcomingPayment[]}){return <section className={s.card} aria-labelledby="client-due-title">
        <header><h2 id="client-due-title">Próximos vencimentos</h2><Link href="/cliente/gastos">Ver gastos →</Link></header>
        {payments.length ? <ul className={s.payments}>{payments.map(payment => <li key={payment.id}>
          <Link href={`/cliente/gastos/${payment.id}`}>{payment.description}</Link><time dateTime={payment.next_due}>{date(payment.next_due)}</time>
        </li>)}</ul> : <p className={s.empty}>Você não tem vencimentos próximos cadastrados.</p>}
      </section>;}
