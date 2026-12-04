import {resolveCategoryCapabilities} from "@/lib/category-access";
import {hasCapability} from "@/lib/category-capabilities";
import {panelModules} from "@/lib/panel-archetypes";
import {ServiceSummary} from "@/components/events/service-summary";
import {Suspense} from "react";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import Link from "next/link";
import {redirect} from "next/navigation";
import {rpc} from "@/lib/marketplace/data";
import type {PlanningSummary} from "@/lib/planning/types";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord, imageUrl, financialTotals, relationOptions } from "@/lib/workspace/queries";
import { day, money, label } from "@/lib/workspace/catalog";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
import { RecordForm, DeleteForm } from "@/components/workspace/record-form";
import { FinancialSummary } from "@/components/workspace/financial-summary";
import { IntakeSummary } from "@/components/events/intake-summary";
const tabs = [["geral", "Visão geral"], ["decoracao", "Decoração"], ["fornecedores", "Fornecedores"], ["orcamento", "Orçamento"], ["financeiro", "Financeiro"], ["checklist", "Checklist"]];
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace();
  const { id } = await params, search = await searchParams;
  const row = await getRecord(workspace, "events", id);
  if (row.is_draft) {
    return <WorkspaceShell workspace={workspace} title={String(row.name || "Evento em rascunho")} description="Continue o levantamento no seu ritmo."><Link className="primary-button" href={`/eventos/novo?rascunho=${id}`}>Continuar rascunho →</Link></WorkspaceShell>;
  }
  if(search.tab==="checklist")redirect(`/eventos/${id}/planejamento?tab=checklist`);
  const [photo, options, planning,leadResult] = await Promise.all([imageUrl(workspace, row.cover_path), relationOptions(workspace, "events", [row]), rpc<PlanningSummary>(workspace.supabase,"decpro_planning_summary",{p_event:id}),workspace.supabase.from("commercial_leads").select("id").eq("organization_id",workspace.organization.id).eq("event_id",id).maybeSingle()]);
  const taskCount=planning.total,complete=planning.completed;
  const {data:lead,error:leadError}=leadResult;
  if(leadError)throw new Error("Atendimento comercial indisponível.");
  const config=await resolveCategoryCapabilities(workspace.supabase,workspace.organization.id);
  const modules=panelModules(config.category),inventory=hasCapability(config,"inventory"),decor=inventory&&modules.has("event_decor"),reservations=inventory&&modules.has("event_reservations");
  // Rentals keep their reservations under "Itens reservados", without palette and references.
  const visibleTabs=tabs.filter(([key])=>key!=="financeiro"||workspace.manager).filter(([key])=>key!=="decoracao"&&key!=="fornecedores"||key==="decoracao"&&(decor||reservations)||key==="fornecedores"&&hasCapability(config,"global_planning")).map(([key,name])=>[key,key==="decoracao"&&!decor?"Itens reservados":name]);
  const preset = { event_id: id }, tab = visibleTabs.some(([key]) => key === search.tab) ? String(search.tab) : "geral";
  return <WorkspaceShell workspace={workspace} title={String(row.name)} description={`${day(row.event_date)} · ${row.venue}`}><Link className="back-link" href="/eventos">← Todos os eventos</Link><div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>{lead && <Link className="outline-button" href={`/comercial/leads/${lead.id}`}>Abrir atendimento comercial →</Link>}<Link className="outline-button" href={`/contratos?event_id=${id}`}>Ver contratos do evento →</Link></div><section className={`event-cover${photo ? " has-photo" : ""}`} style={photo ? { backgroundImage: `linear-gradient(transparent,rgba(24,20,15,.7)),url("${photo}")` } : undefined}><p className="eyebrow">{label(row.status)}</p><h2>{row.principal_name}</h2><p>{day(row.event_date)} {row.event_time ? `· ${row.event_time}` : ""} · {row.venue}</p></section><nav className="event-tabs" aria-label="Detalhes do evento">{hasCapability(config,"inventory")&&<Link href={`/eventos/${id}/operacao`}>Operação</Link>}{hasCapability(config,"global_planning")&&<Link href={`/eventos/${id}/site`}>Site do evento</Link>}<Link href={`/eventos/${id}/planejamento`}>Planejamento</Link>{visibleTabs.map(([key, name]) => <Link key={key} href={`?tab=${key}`} aria-current={tab === key ? "page" : undefined}>{name}</Link>)}</nav>
    {tab === "geral" && <><Suspense fallback={<RouteSkeleton kind="dashboard"/>}><ServiceSummary supabase={workspace.supabase} eventId={id} organization={workspace.organization.id}/>{hasCapability(config,"global_planning")&&<IntakeSummary workspace={workspace} eventId={id}/>}</Suspense><section className="detail-section"><h2>Detalhes do evento</h2><dl className="detail-grid"><div><dt>Cliente</dt><dd>{options.clients?.find(client => client.id === row.client_id)?.full_name || "—"}</dd></div><div><dt>Tipo</dt><dd>{row.event_type}</dd></div><div><dt>Convidados</dt><dd>{row.guest_count ?? "—"}</dd></div><div><dt>Orçamento previsto</dt><dd>{money(row.expected_budget)}</dd></div><div><dt>Estilo / tema</dt><dd>{row.theme || "—"}</dd></div><div><dt>Endereço</dt><dd>{row.address || "—"}</dd></div><div><dt>Observações</dt><dd>{row.notes || "—"}</dd></div><div><dt>Checklist</dt><dd>{complete} de {taskCount} tarefas concluídas</dd></div></dl><progress value={complete} max={taskCount || 1} aria-label="Progresso do checklist" /></section><details className="progressive-section"><summary>Editar evento e fotografia de capa</summary><RecordForm resource="events" row={row} options={options} /><DeleteForm resource="events" id={id} /></details></>}
    {tab === "decoracao" && <>{decor&&<><Collection workspace={workspace} search={search} resource="event_colors" preset={preset} /><Collection workspace={workspace} search={search} resource="event_references" preset={preset} /></>}<Collection workspace={workspace} search={search} resource="inventory_reservations" preset={preset} /></>}
    {tab === "fornecedores" && <><Collection workspace={workspace} search={search} resource="event_suppliers" preset={preset} /><Collection workspace={workspace} search={search} resource="supplier_requests" preset={preset} /></>}
    {tab === "orcamento" && <Collection workspace={workspace} search={search} resource="quotes" preset={preset} />}
    {tab === "financeiro" && workspace.manager && <><FinancialSummary totals={await financialTotals(workspace,id)} /><Collection workspace={workspace} search={search} resource="transactions" preset={preset} /></>}

  </WorkspaceShell>;
}
