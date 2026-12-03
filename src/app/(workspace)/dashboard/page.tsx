import {Suspense} from "react";
import Link from "next/link";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import {receivables} from "@/lib/contracts/data";
import type {Metrics} from "@/lib/commercial/types";
import type {PlanningDashboard} from "@/lib/planning/types";
import {Icon, type IconName} from "@/components/icon";
import {WorkspaceShell} from "@/components/workspace/shell";
import {requireActiveWorkspace} from "@/lib/workspace/access";
import type {Workspace} from "@/lib/workspace/queries";
import {date, money, rpc} from "@/lib/marketplace/data";
import {countdown} from "@/components/marketplace/client-dashboard";
import s from "@/components/marketplace/dashboard.module.css";
import w from "./dashboard.module.css";

const count = (n: number, one: string, many: string, none: string) => n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`;

async function Overview({workspace}: {workspace: Workspace}) {
  const org = workspace.organization.id, supabase = workspace.supabase;
  const today = new Date().toLocaleDateString("en-CA", {timeZone: "America/Sao_Paulo"});
  const base = (table: "events" | "transactions") => supabase.from(table).select("id", {head: true, count: "exact"}).eq("organization_id", org);
  const [events, payments, nextEvents, commercial, money_, planning] = await Promise.all([
    base("events").eq("is_draft", false).not("status", "in", "(concluido,cancelado)"),
    base("transactions").in("status", ["pendente", "atrasado"]),
    supabase.from("events").select("id,name,principal_name,event_date,venue,event_type").eq("organization_id", org).eq("is_draft", false).not("status", "in", "(concluido,cancelado)").gte("event_date", today).order("event_date").order("id").limit(4),
    supabase.rpc("decpro_commercial_metrics", {p_organization: org}),
    workspace.manager ? receivables(supabase, org) : null,
    rpc<PlanningDashboard>(supabase, "decpro_planning_dashboard", {p_org: org}),
  ]);
  if ([events, payments, nextEvents, commercial].some(result => result.error)) throw new Error("Não foi possível carregar o resumo do seu negócio.");
  const metrics = commercial.data as Metrics, upcoming = nextEvents.data || [], next = upcoming[0];
  // The RPC orders open tasks by due date (overdue first), so the first one is the most urgent.
  const nextTask = planning.upcoming[0], nextLate = Boolean(nextTask?.due_date && nextTask.due_date < today);
  const planningHref = (event: string) => `/eventos/${event}/planejamento`;
  const indicators = ([
    ["/eventos", "Eventos ativos", events.count || 0, count(events.count || 0, "em andamento", "em andamento", "Nenhum em andamento"), "events"],
    ["/comercial", "Novos leads", metrics.unread || 0, count(metrics.unread || 0, "aguardando resposta", "aguardando resposta", "Nenhum aguardando"), "clients"],
    ["/comercial/followups", "Follow-ups de hoje", metrics.followups || 0, count(metrics.followups || 0, "contato para hoje", "contatos para hoje", "Nenhum para hoje"), "chat"],
    ["/financeiro", "Pagamentos pendentes", payments.count || 0, count(payments.count || 0, "lançamento em aberto", "lançamentos em aberto", "Tudo em dia"), "finance"],
  ] as [string, string, number, string, IconName][]).filter(([href]) => workspace.manager || href !== "/financeiro");
  return <>
    <section className={next ? s.event : `${s.event} ${w.eventEmpty}`} aria-labelledby="next-event-title">
      <div className={s.eventIntro}>
        <p className={s.eyebrow}>Próximo evento</p>
        <h2 id="next-event-title">{next ? next.principal_name || next.name : "Sua agenda está livre"}</h2>
        <p className={s.countdown}>{next ? countdown(String(next.event_date)) : "Crie um evento para acompanhar tudo por aqui."}</p>
      </div>
      {next ? <dl className={s.facts}>
        <div><dt><Icon name="calendar"/>Data</dt><dd>{date(String(next.event_date))}</dd></div>
        <div><dt><Icon name="pin"/>Local</dt><dd>{next.venue || "A definir"}</dd></div>
        <div><dt><Icon name="events"/>Tipo</dt><dd>{next.event_type || "Evento"}</dd></div>
      </dl> : null}
      <div className={s.eventActions}>
        <Link className={s.primaryAction} href={next ? `/eventos/${next.id}` : "/eventos/novo"}>{next ? "Abrir evento" : "Criar evento"}</Link>
        <Link className={s.secondaryAction} href="/calendario">Ver agenda</Link>
      </div>
    </section>
    <nav className={`${s.tools} ${w.indicators}`} aria-label="Resumo do seu negócio">
      {indicators.map(([href, label, value, hint, icon]) => <Link key={href} href={href}><Icon name={icon}/><span><small>{label}</small><strong>{value}</strong><small>{hint}</small></span></Link>)}
    </nav>
    <div className={money_ ? s.main : `${s.main} ${w.solo}`}>
      <div className={`${s.mainColumn} ${w.stack}`}>
        <section className={s.card} aria-labelledby="upcoming-title">
          <header><h2 id="upcoming-title">Próximos eventos</h2><Link href="/eventos">Ver todos</Link></header>
          {upcoming.length ? <ul className={w.list}>{upcoming.map(event => <li key={event.id}><Link href={`/eventos/${event.id}`}>
            <time dateTime={String(event.event_date)}>{date(String(event.event_date))}</time>
            <span><strong>{event.name}</strong><small>{[event.event_type, event.venue].filter(Boolean).join(" em ")}</small></span>
          </Link></li>)}</ul> : <p className={s.empty}>Nenhum evento agendado. <Link href="/eventos/novo">Criar o primeiro evento</Link>.</p>}
        </section>
        <section className={s.card} aria-labelledby="tasks-title">
          <header><h2 id="tasks-title">Próxima pendência</h2><Link href={nextTask ? planningHref(nextTask.event_id) : "/eventos"}>{nextTask ? "Ver planejamento" : "Ver eventos"}</Link></header>
          {nextTask ? <Link className={w.nextTask} href={`${planningHref(nextTask.event_id)}?tab=tasks&task=${nextTask.id}`}>
            <span className={w.nextTaskDue} data-late={nextLate || undefined}>{nextTask.due_date ? `${nextLate ? "Atrasada desde" : "Prazo"} ${date(nextTask.due_date)}` : "Sem prazo definido"}</span>
            <strong>{nextTask.title || nextTask.description}</strong>
            <small>Abrir a tarefa no planejamento do evento</small>
          </Link> : <div className={w.nextTaskEmpty}><strong>Nenhuma pendência no planejamento</strong><p className={s.empty}>As tarefas em aberto dos seus eventos aparecem aqui, começando pela mais urgente.</p></div>}
        </section>
      </div>
      {money_ && <aside className={s.side} aria-label="Recebimentos">
        <section className={s.card} aria-labelledby="receipts-title">
          <header><h2 id="receipts-title">Recebimentos</h2><Link href="/contratos">Ver contratos</Link></header>
          <p className={s.budgetBig}>{money(money_.receivable)}</p>
          <p className={s.empty}>a receber dos contratos</p>
          <dl className={s.budgetRows}>
            <div><dt>Recebido neste mês</dt><dd>{money(money_.received_period)}</dd></div>
            <div><dt>Vencido</dt><dd className={money_.overdue > 0 ? w.negative : undefined}>{money(money_.overdue)}</dd></div>
            <div><dt>Próximo vencimento</dt><dd>{money_.next_due ? date(money_.next_due) : "Nenhum"}</dd></div>
            {money_.pending_confirmation > 0 && <div><dt>Pagamentos para conferir</dt><dd>{money_.pending_confirmation}</dd></div>}
          </dl>
        </section>
      </aside>}
    </div>
  </>;
}

export default async function DashboardPage() {
  const workspace = await requireActiveWorkspace();
  return <WorkspaceShell workspace={workspace} title="Início" description="Resumo do seu negócio." hideHeader>
    <div className={s.dashboard}>
      <header className={s.heading}>
        <div><h1>Olá, {workspace.fullName.split(/\s+/)[0]}</h1><p>Aqui está o resumo do seu negócio e do que vem a seguir.</p></div>
        <Link className={s.explore} href="/eventos/novo">Novo evento</Link>
      </header>
      <Suspense fallback={<RouteSkeleton kind="dashboard"/>}><Overview workspace={workspace}/></Suspense>
    </div>
  </WorkspaceShell>;
}
