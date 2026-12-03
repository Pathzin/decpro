"use server";
import { optimizeImage, assetPaths, thumbnailPath } from "@/lib/workspace/images";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import {recordColumns} from "@/lib/workspace/pagination";
import { definitions, isResource } from "@/lib/workspace/catalog";
import { uuid, validateRecord } from "@/lib/workspace/validation";
import { organizationInput } from "@/lib/organization-input";

function refreshResource(resource: string) { if (!isResource(resource)) return; for (const path of new Set([definitions[resource].route,"/dashboard", ...(["events","event_tasks","appointments"].includes(resource) ? ["/calendario"] : []), ...(["transactions","inventory_reservations","event_suppliers","supplier_requests","quote_items","event_colors","event_references"].includes(resource) ? ["/eventos"] : []), ...(resource === "quote_items" ? ["/orcamentos"] : []), ...(resource === "inventory_reservations" ? ["/acervo"] : [])])) revalidatePath(path,"layout"); }
const refreshAll = () => { for (const path of ["/dashboard", "/clientes", "/eventos", "/acervo", "/fornecedores", "/orcamentos", "/financeiro", "/calendario", "/configuracoes"]) revalidatePath(path, "layout"); };
function databaseError(code: string) {
  if (code === "P0001") return "Quantidade indisponível: confira as reservas existentes antes de continuar.";
  if (code === "23503") return "Este registro está vinculado a outros dados. Confira os vínculos antes de excluir ou alterar.";
  if (code === "23505") return "Este vínculo já existe.";
  if (code === "23514") return "Os dados não atendem às regras do cadastro. Confira campos, períodos e vínculos.";
  return "Não foi possível salvar. Tente novamente ou confira a configuração do banco.";
}
export async function saveRecord(_state: FormState, form: FormData): Promise<FormState> {
  const workspace = await requireActiveWorkspace();
  const resource = String(form.get("resource") || "");
  if (!isResource(resource)) return { error: "Cadastro inválido." };
  const id = String(form.get("id") || "");
  if (id && !uuid(id)) return { error: "Registro inválido." };
  let values: Record<string, string | number | null>;
  try { values = validateRecord(resource, form); } catch (error) { return { error: error instanceof Error ? error.message : "Confira os campos." }; }
  if (resource === "supplier_requests" && !id) {
    const limit = await workspace.supabase.rpc("decpro_take_operation_attempt",{p_action:"supplier_request"});
    if (limit.error || limit.data !== true) return {error:"Não foi possível enviar agora. Aguarde alguns minutos e tente novamente."};
  }
  let existing: Record<string, unknown> | null = null;
  if (id) {
    const result = await workspace.supabase.from(resource).select(recordColumns(resource)).eq("organization_id", workspace.organization.id).eq("id", id).maybeSingle();
    if (result.error || !result.data) return { error: "Registro não encontrado nesta empresa." };
    existing = result.data as unknown as Record<string,unknown>;
  }
  // Verify relations explicitly; composite foreign keys enforce the same boundary in PostgreSQL.
  for (const field of definitions[resource].fields) {
    if (!field.relation || !values[field.name]) continue;
    const { data, error } = await workspace.supabase.from(field.relation).select("id").eq("organization_id", workspace.organization.id).eq("id", values[field.name]).maybeSingle();
    if (error || !data) return { error: "O vínculo selecionado não pertence à sua empresa." };
    if (existing && ["quote_id", "inventory_item_id"].includes(field.name) && existing[field.name] !== values[field.name]) return { error: "Para trocar este vínculo, exclua o registro e cadastre novamente." };
  }
  const imageField = definitions[resource].fields.find(field => field.type === "image");
  let uploaded: string | null = null;
  let previous: string | null = null;
  if (imageField) {
    previous = typeof existing?.[imageField.name] === "string" ? existing[imageField.name] as string : null;
    const file = form.get(imageField.name);
    if (file instanceof File && file.size > 0) {
      const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      if (!extensions[file.type] || file.size > 3 * 1024 * 1024) return { error: "Escolha JPG, PNG ou WebP com até 3 MB." };
      const bytes = new Uint8Array(await file.arrayBuffer());
      const valid = file.type === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : file.type === "image/png" ? bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10" : new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
      if (!valid) return { error: "O arquivo não é uma imagem válida." };
      const limit = await workspace.supabase.rpc("decpro_take_operation_attempt",{p_action:"upload"});
      if(limit.error || limit.data !== true) return {error:"Envio temporariamente indisponível. Aguarde alguns minutos e tente novamente."};
      let optimized;
      try { optimized = await optimizeImage(bytes,file.type); } catch { return {error:"Imagem invalida, muito grande ou com resolucao excessiva."}; }
      uploaded = `${workspace.organization.id}/${resource}/${crypto.randomUUID()}.optimized.webp`;
      const storage = workspace.supabase.storage.from("decpro-assets");
      const results = await Promise.allSettled([
        storage.upload(uploaded, optimized.original, { contentType: "image/webp", upsert: false }),
        storage.upload(thumbnailPath(uploaded), optimized.thumbnail, { contentType: "image/webp", upsert: false }),
      ]);
      if (results.some(result => result.status === "rejected" || result.value.error)) {
        await storage.remove(assetPaths(uploaded));
        return { error: "Nao foi possivel enviar a imagem." };
      }
      values[imageField.name] = uploaded;
    } else if (form.get("remove_image") === "yes") {
      if (resource === "event_references") return { error: "Exclua a referência para remover a imagem." };
      values[imageField.name] = null;
    } else if (imageField.required && !previous) return { error: "Selecione uma imagem." };
  }
  const query = id ? workspace.supabase.from(resource).update(values).eq("organization_id", workspace.organization.id).eq("id", id) : workspace.supabase.from(resource).insert({ ...values, organization_id: workspace.organization.id });
  const { error } = await query.select("id").single();
  if (error) {
    if (uploaded) await workspace.supabase.storage.from("decpro-assets").remove(assetPaths(uploaded));
    return { error: error.message.includes("capacity exceeded")?"A data conflita com a capacidade da agenda do profissional. Revise eventos, contratos e bloqueios.":databaseError(error.code) };
  }
  if (previous && (uploaded || form.get("remove_image") === "yes")) await workspace.supabase.storage.from("decpro-assets").remove(assetPaths(previous));
  refreshResource(resource); return { success: id ? "Alterações salvas." : "Cadastro realizado." };
}
export async function deleteRecord(_state: FormState, form: FormData): Promise<FormState> {
  const workspace = await requireActiveWorkspace();
  const resource = String(form.get("resource") || ""), id = String(form.get("id") || "");
  if (!isResource(resource) || !uuid(id) || form.get("confirm") !== "yes") return { error: "Confirme a exclusão para continuar." };
  const { data, error } = await workspace.supabase.from(resource).delete().eq("organization_id", workspace.organization.id).eq("id", id).select("*").maybeSingle();
  if (error) return { error: error.message.includes("capacity exceeded")?"A data conflita com a capacidade da agenda do profissional. Revise eventos, contratos e bloqueios.":databaseError(error.code) };
  if (!data) return { error: "Registro não encontrado nesta empresa." };
  const image = definitions[resource].image;
  if (image && typeof data[image] === "string" && data[image].startsWith(workspace.organization.id + "/")) await workspace.supabase.storage.from("decpro-assets").remove(assetPaths(data[image]));
  refreshResource(resource); return { success: "Registro excluído." };
}
export async function changeRecordStatus(_state: FormState, form: FormData): Promise<FormState> {
  const workspace = await requireActiveWorkspace();
  const resource = String(form.get("resource")), id = String(form.get("id")), status = String(form.get("status"));
  if (!uuid(id) || !["event_tasks", "transactions"].includes(resource)) return { error: "Ação inválida." };
  if (resource === "event_tasks" && !["pendente", "concluido"].includes(status)) return { error: "Status inválido." };
  if (resource === "transactions" && status !== "pago") return { error: "Status inválido." };
  const changes = resource === "transactions" ? { status, paid_on: new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) } : { status };
  const { error } = await workspace.supabase.from(resource).update(changes).eq("organization_id", workspace.organization.id).eq("id", id).select("id").single();
  if (error) return { error: error.message.includes("capacity exceeded")?"A data conflita com a capacidade da agenda do profissional. Revise eventos, contratos e bloqueios.":databaseError(error.code) };
  refreshResource(resource); return { success: "Status atualizado." };
}
export async function saveSettings(_state: FormState, form: FormData): Promise<FormState> {
  const workspace = await requireActiveWorkspace();
  if (!workspace.manager) return { error: "Somente o responsável pela empresa altera estes dados." };
  const input = organizationInput(form);
  if ("error" in input) return { error: input.error };
  const fullName = String(form.get("full_name") || "").trim();
  if (fullName.length < 2 || fullName.length > 150) return { error: "Informe seu nome completo." };
  const { error } = await workspace.supabase.rpc("decpro_update_settings", { p_organization_id: workspace.organization.id, ...input.values, p_full_name: fullName });
  if (error) return { error: "Não foi possível atualizar as configurações." };
  revalidatePath("/(workspace)","layout"); refreshAll(); return { success: "Configurações atualizadas." };
}
