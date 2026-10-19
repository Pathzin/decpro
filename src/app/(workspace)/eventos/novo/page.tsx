import {resolveCategoryCapabilities} from "@/lib/category-access";
import {hasCapability} from "@/lib/category-capabilities";
import {ServiceWizard} from "@/components/events/service-wizard";
import { categoryOptions } from "@/lib/marketplace/categories";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { leadDetail } from "@/lib/commercial/data";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { EventWizard } from "@/components/events/event-wizard";
import type { Category, Intake, IntakeOption } from "@/lib/events/intake";
import { uuid } from "@/lib/workspace/validation";

export default async function Page({ searchParams }: { searchParams: Promise<{ rascunho?: string; lead?: string }> }) {
  const workspace = await requireActiveWorkspace();
  const { rascunho,lead } = await searchParams;
  const [categories, options] = await Promise.all([
    categoryOptions(workspace.supabase).then(data=>({data,error:null})),
    workspace.supabase.from("event_intake_options").select("kind,id,label").order("position"),
  ]);
  if (categories.error || options.error) throw new Error("Não foi possível carregar as etapas do evento. Confira a migration da Fase 1.");
  let initial: Intake | undefined;
  if (lead) {
    const { data } = await leadDetail(lead);
    if (data.lead.event_id) redirect(`/eventos/${data.lead.event_id}`);
    initial = {request_id:randomUUID(),client:{id:data.client.id,full_name:data.client.full_name,email:data.client.email||"",connected:!!data.client.linked_user_id},event:{name:data.lead.title,client_source:data.lead.source||"",commercial_stage:data.lead.stage,event_date:data.lead.event_date||"",city:data.lead.city||"",expected_budget:data.lead.estimated_value===null?"":String(data.lead.estimated_value)},services:{},palette:[]};
  }
  if (rascunho) {
    if (!uuid(rascunho)) notFound();
    const { data, error } = await workspace.supabase.from("events").select("intake_data,client_id").eq("organization_id", workspace.organization.id).eq("id", rascunho).eq("is_draft", true).single();
    if (error || !data?.intake_data) notFound();
    initial = data.intake_data as Intake;
    const { data: client, error: clientError } = await workspace.supabase.from("clients").select("linked_user_id,full_name,email").eq("organization_id", workspace.organization.id).eq("id", data.client_id).single();
    if (clientError) throw new Error("Não foi possível carregar a cliente deste atendimento.");
    initial.client.connected = !!client?.linked_user_id;
  }
  const config=await resolveCategoryCapabilities(workspace.supabase,workspace.organization.id);
  return <WorkspaceShell workspace={workspace} title={rascunho ? "Continuar evento" : "Novo evento"} description="Um passo de cada vez, do primeiro contato aos detalhes da celebração.">{!hasCapability(config,"global_planning")?<ServiceWizard config={config} options={(options.data||[]) as IntakeOption[]} initial={initial} eventId={rascunho||null} requestId={initial?.request_id||randomUUID()} leadId={lead}/>:<EventWizard categories={(categories.data || []) as Category[]} options={(options.data || []) as IntakeOption[]} initial={initial} eventId={rascunho || null} requestId={initial?.request_id || randomUUID()} leadId={lead}/>}</WorkspaceShell>;
}
