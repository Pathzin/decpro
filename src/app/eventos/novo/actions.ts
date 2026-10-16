"use server";
import { demoMutationError } from "@/lib/marketplace/demo";
import { providerPreview } from "@/lib/marketplace/provider-preview";
import { revalidatePath } from "next/cache";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { validateIntake, type ClientOption, type Recommendation } from "@/lib/events/intake";
import { uuid } from "@/lib/workspace/validation";

export async function saveEventIntake(input: unknown, eventId: string | null, finalize: boolean, leadId?: string): Promise<{ id?: string; success?: string; error?: string }> {
  if(input&&typeof input==='object'){const demoError=demoMutationError(input as Record<string,unknown>);if(demoError)return demoError;}
  const workspace = await requireActiveWorkspace();
  try {
    const data = validateIntake(input, finalize);
    if (eventId && !uuid(eventId)) return { error: "Rascunho inválido." };
    if (leadId && !uuid(leadId)) return { error: "Atendimento inválido." };
    const { data: id, error } = await workspace.supabase.rpc(leadId ? "decpro_save_commercial_event" : "decpro_save_event_intake", { p_organization: workspace.organization.id, p_event: eventId, p_data: data, p_finalize: finalize, ...(leadId ? { p_lead: leadId } : {}) });
    if (error?.message.includes("capacity exceeded")) return { error: "Esta data est? sem capacidade na agenda do profissional. Revise os contratos e bloqueios." };
    if (error || typeof id !== "string") return { error: "Não foi possível salvar. Confira o cliente, os fornecedores e os contratos. Se marcou vínculo DecPro, a conta precisa existir com o mesmo e-mail." };
    for (const path of ["/eventos", "/clientes", "/dashboard", "/financeiro", "/calendario", "/fornecedores", "/comercial"]) revalidatePath(path);
    revalidatePath(`/eventos/${id}`);
    return { id, success: finalize ? "Evento criado." : "Rascunho salvo. Você pode continuar depois." };
  } catch (error) { return { error: error instanceof Error ? error.message : "Confira os dados do evento." }; }
}

export async function searchIntakeClients(search: string, page = 1) {
  const workspace = await requireActiveWorkspace();
  const query = search.slice(0, 100).replace(/[%_*(),\\"]/g, " ").trim();
  const number = Math.min(100000, Math.max(1, Math.floor(page) || 1));
  const { data, error, count } = await workspace.supabase.from("clients").select("id,full_name,phone,email,linked_user_id", { count: "exact" }).eq("organization_id", workspace.organization.id).eq("is_draft", false).ilike("full_name", `%${query}%`).order("full_name").order("id").range((number - 1) * 12, number * 12 - 1);
  return { rows: error ? [] : (data || []) as ClientOption[], total: error ? 0 : count || 0, error: error ? "Não foi possível buscar clientes." : undefined };
}

export async function intakeRecommendations(category: string, city: string, state: string, budget: string, page = 1, search = "", eventDate = "", preview = false) {
  const workspace = await requireActiveWorkspace();
  if (!/^[a-z_]{2,40}$/.test(category)) return { rows: [], total: 0, error: "Categoria inválida." };
  const amount = budget && Number.isFinite(Number(budget)) && Number(budget) >= 0 ? Number(budget) : null;
  const { data, error } = await workspace.supabase.rpc("decpro_event_trusted_recommendations", { p_organization: workspace.organization.id, p_category: category, p_city: city.slice(0, 100), p_state: state.slice(0, 2), p_budget: amount, p_page: Math.max(1, Math.min(100000, Math.floor(page) || 1)), p_search: search.slice(0, 100), p_date: /^\d{4}-\d{2}-\d{2}$/.test(eventDate)?eventDate:null });
  return error ? { rows: [], total: 0, error: "Não foi possível buscar recomendações." } : { ...(data as { rows: Recommendation[]; total: number; error?: string }), rows: preview ? providerPreview((data as { rows: Recommendation[] }).rows) : (data as { rows: Recommendation[] }).rows };
}

export async function linkExternalClient(_previous: { error?: string; success?: string }, form: FormData) {
  const workspace = await requireActiveWorkspace();
  const client = String(form.get("client_id") || ""), email = String(form.get("email") || "").trim();
  if (!uuid(client) || !email || form.get("confirm") !== "yes") return { error: "Informe o e-mail da cliente e confirme o vínculo." };
  const { error } = await workspace.supabase.rpc("decpro_link_external_client", { p_organization: workspace.organization.id, p_client: client, p_email: email, p_confirm: true });
  if (error) return { error: "Não foi possível confirmar o vínculo. A conta deve ser de cliente e usar o e-mail já cadastrado neste atendimento." };
  revalidatePath("/clientes"); return { success: "Cliente conectado ao DecPro. Histórico preservado." };
}
