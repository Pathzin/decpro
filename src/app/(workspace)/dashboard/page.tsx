import {Suspense} from "react";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import Link from "next/link";
import {PlanningDashboardPanel} from "@/components/planning/panels";
import { receivables } from "@/lib/contracts/data";
import { ReceivablesSummary } from "@/components/contracts/receivables";
import type { Metrics } from "@/lib/commercial/types";
import { StatCard } from "@/components/dashboard";
import { Icon } from "@/components/icon";
import { WorkspaceShell } from "@/components/workspace/shell";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { imageUrl, type Workspace } from "@/lib/workspace/queries";
import { day } from "@/lib/workspace/catalog";
async function BusinessOverview({workspace}:{workspace:Workspace}) {
  const today = new Date().toLocaleDateString("en-CA", {timeZone:"America/Sao_Paulo"});
  const base = (table: "events" | "transactions" | "supplier_requests") => workspace.supabase.from(table).select("id",{head:true,count:"exact"}).eq("organization_id",workspace.organization.id);
  const [events,payments,requests,nextEvents,commercial] = await Promise.all([
    base("events").eq("is_draft",false).not("status","in","(concluido,cancelado)"),
    base("transactions").in("status",["pendente","atrasado"]),
    base("supplier_requests").eq("status","pendente"),
    workspace.supabase.from("events").select("id,name,principal_name,event_date,venue,event_type,cover_path").eq("organization_id",workspace.organization.id).eq("is_draft",false).not("status","in","(concluido,cancelado)").gte("event_date",today).order("event_date").order("id").limit(3),
    workspace.supabase.rpc("decpro_commercial_metrics",{p_organization:workspace.organization.id})
  ]);
  if ([events,payments,requests,nextEvents,commercial].some(result => result.error)) throw new Error("Dashboard indisponivel.");
  const metrics = commercial.data as Metrics;
  const upcoming = nextEvents.data || [];
  const next = upcoming[0];
  const cover = next ? await imageUrl(workspace, next.cover_path) : null;
  return <><div className="section-heading"><span /><Link className="primary-button" href="/eventos/novo">+ Novo Evento</Link></div><p className="subtle-note"><Link href="/comercial">Comercial: {metrics.unread} novos leads DecPro · {metrics.followups} follow-ups de hoje →</Link></p><section className="stats" aria-label="Resumo do seu negócio"><StatCard label="Eventos ativos" value={String(events.count || 0).padStart(2, "0")} icon="events" /><StatCard label="Pagamentos pendentes" value={String(payments.count || 0).padStart(2, "0")} icon="finance" /><StatCard label="Solicitações de fornecedores" value={String(requests.count || 0).padStart(2, "0")} icon="suppliers" /></section>{next ? <Link href={"/eventos/" + next.id} className={"featured-event" + (cover ? " featured-with-photo" : "")} style={cover ? { backgroundImage: `linear-gradient(90deg,rgba(24,20,15,.68),rgba(24,20,15,.12)),url("${cover}")` } : undefined}><div className="featured-copy"><p className="eyebrow">Próximo evento</p><h2>{next.principal_name}</h2><div className="event-details"><span><Icon name="calendar" /><time dateTime={String(next.event_date)}>{day(next.event_date)}</time></span><span><Icon name="pin" />{next.venue}</span></div></div><span className="detail-link">Ver evento →</span></Link> : <section className="featured-event"><div className="featured-copy"><p className="eyebrow">Próximo evento</p><h2>Uma nova história começa aqui.</h2><p className="subtle-note">Cadastre seus clientes e prepare seu primeiro evento.</p><Link className="detail-link" href="/eventos/novo">Criar um evento →</Link></div><div className="dashboard-story-photo" aria-hidden="true" /></section>}<section className="upcoming-events"><div className="section-heading"><h2>Próximos eventos</h2><Link className="text-button" href="/eventos">Ver todos →</Link></div>{upcoming.length ? <ul className="event-list">{upcoming.slice(0, 3).map(event => <li key={event.id}><Link className="event-row" href={"/eventos/" + event.id}><time className="date-tile" dateTime={String(event.event_date)}><strong>{String(event.event_date).slice(8)}</strong><span>{new Date(String(event.event_date) + "T12:00:00").toLocaleDateString("pt-BR", { month: "short" })}</span></time><div className="event-name"><h3>{event.name}</h3><p>{event.venue}</p></div><span className="event-type">{event.event_type}</span></Link></li>)}</ul> : <p className="subtle-note">Sua agenda está livre. Os próximos eventos aparecerão aqui.</p>}</section><footer className="dashboard-footer">Cada detalhe faz parte de uma grande história.</footer></>;
}

async function ReceiptsPanel({workspace}:{workspace:Workspace}){return <ReceivablesSummary data={await receivables(workspace.supabase,workspace.organization.id)} compact/>;}
export default async function DashboardPage(){const workspace=await requireActiveWorkspace();return <WorkspaceShell workspace={workspace} title={"Bom dia, "+workspace.fullName.split(/\s+/)[0]+"."} description="Um olhar tranquilo para os seus próximos dias."><Suspense fallback={<RouteSkeleton kind="dashboard"/>}><BusinessOverview workspace={workspace}/></Suspense><Suspense fallback={<RouteSkeleton kind="dashboard" label="Carregando recebimentos…"/>}><ReceiptsPanel workspace={workspace}/></Suspense><Suspense fallback={<RouteSkeleton kind="planning" label="Carregando planejamento…"/>}><PlanningDashboardPanel supabase={workspace.supabase} org={workspace.organization.id}/></Suspense></WorkspaceShell>;}
