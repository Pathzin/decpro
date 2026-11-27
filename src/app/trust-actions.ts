"use server";
import { demoMutationError } from "@/lib/marketplace/demo";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireIdentity } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import { clientIdentity } from "@/lib/marketplace/data";
import { providerIdentity } from "@/lib/marketplace/provider-access";
import { optimizeImage } from "@/lib/workspace/images";
import type { FormState } from "@/components/action-form";
import type { SupabaseClient } from "@supabase/supabase-js";

const value = (f: FormData, k: string) => String(f.get(k) || "");
function updated() { for (const path of ["/cliente", "/profissional", "/perfil-publico", "/calendario", "/daniel/olimbo@@/decpro22", "/contratos"]) revalidatePath(path, "layout"); }
async function execute(supabase: SupabaseClient, name: string, args: Record<string, unknown>, success: string): Promise<FormState> {
  const { error } = await supabase.rpc(name, args);
  if (error) return { error: error.message.includes("capacity exceeded") || error.message.includes("Schedule conflicts") ? "Esta data ou capacidade conflita com a agenda. Revise os eventos, contratos e bloqueios antes de confirmar." : "Não foi possível concluir. Confira os dados e a permissão desta operação." };
  updated(); return { success };
}
export async function saveSchedule(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await providerIdentity();
  return execute(w.supabase, "decpro_save_provider_schedule", { p_provider: value(f, "provider_id"), p_enabled: f.get("enabled") === "on", p_capacity: Number(f.get("capacity")), p_notice: Number(f.get("notice")), p_off: f.getAll("off").map(Number) }, "Agenda atualizada.");
}
export async function setDateBlock(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await providerIdentity();
  return execute(w.supabase, "decpro_set_provider_block", { p_provider: value(f, "provider_id"), p_date: value(f, "date"), p_reason: value(f, "reason") || "other", p_note: value(f, "note"), p_remove: f.get("remove") === "yes" }, f.get("remove") === "yes" ? "Data desbloqueada." : "Data bloqueada.");
}
export async function submitReview(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await clientIdentity(); const scores: Record<string, number> = {};
  for (const key of ["service", "quality", "punctuality", "value"]) if (value(f, key)) scores[key] = Number(f.get(key));
  return execute(w.supabase, "decpro_save_provider_review", { p_contract: value(f, "contract_id"), p_rating: Number(f.get("rating")), p_comment: value(f, "comment"), p_scores: scores }, "Avaliação verificada publicada.");
}
export async function replyReview(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await providerIdentity();
  return execute(w.supabase, "decpro_reply_provider_review", { p_review: value(f, "review_id"), p_reply: value(f, "reply") }, "Resposta publicada.");
}
export async function reportReview(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await requireIdentity();
  return execute(w.supabase, "decpro_report_provider_review", { p_review: value(f, "review_id"), p_target: value(f, "target"), p_reason: value(f, "reason"), p_note: value(f, "note") }, "Denúncia recebida para análise.");
}
export async function requestVerification(_: FormState, f: FormData): Promise<FormState> {
  const w = await providerIdentity(), provider = value(f, "provider_id"); let path: string | null = null;
  const file = f.get("document");
  if (file instanceof File && file.size) {
    if (file.size > 3 * 1024 * 1024 || !/^[0-9a-f-]{36}$/i.test(provider)) return { error: "Escolha uma imagem JPG, PNG ou WebP de até 3 MB." };
    const { data: allowed, error } = await w.supabase.rpc("decpro_take_provider_upload", { p_provider: provider });
    if (error || !allowed) return { error: "Upload indisponível. Confira seu perfil ou tente mais tarde." };
    try {
      const image = await optimizeImage(new Uint8Array(await file.arrayBuffer()), file.type);
      path = `${provider}/${randomUUID()}.optimized.webp`;
      const { error: uploadError } = await w.supabase.storage.from("decpro-verification").upload(path, image.original, { contentType: "image/webp", upsert: false });
      if (uploadError) throw new Error();
    } catch { return { error: "Não foi possível enviar o documento privado. Use JPG, PNG ou WebP até 3 MB." }; }
  }
  const result = await execute(w.supabase, "decpro_request_provider_verification", { p_provider: provider, p_path: path, p_note: value(f, "note") }, "Solicitação enviada. Somente a administração poderá aprovar.");
  if (result.error && path) await w.supabase.storage.from("decpro-verification").remove([path]);
  return result;
}
export async function decideVerification(_: FormState, f: FormData) {
  const w = await requireSensitiveAdmin("/daniel/olimbo@@/decpro22/verificacoes");
  return execute(w.supabase, "decpro_admin_review_verification", { p_request: value(f, "request_id"), p_status: value(f, "status"), p_profile: f.get("profile_checked") === "on", p_document: f.get("document_checked") === "on", p_note: value(f, "note") }, "Análise registrada no histórico.");
}
export async function moderateReview(_: FormState, f: FormData) {
  const w = await requireAdmin();
  return execute(w.supabase, "decpro_admin_moderate_review", { p_review: value(f, "review_id"), p_action: value(f, "decision"), p_target: value(f, "target"), p_note: value(f, "note") }, "Moderação registrada.");
}
export async function setContractDate(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await providerIdentity();
  return execute(w.supabase, "decpro_set_contract_service_date", { p_contract: value(f, "contract_id"), p_date: value(f, "date") }, "Data do serviço atualizada.");
}
export async function completeService(_: FormState, f: FormData) {const demoError=demoMutationError(f);if(demoError)return demoError;
  const w = await providerIdentity();
  if (f.get("confirm") !== "yes") return { error: "Confirme que este serviço foi realizado." };
  return execute(w.supabase, "decpro_complete_contract_service", { p_contract: value(f, "contract_id") }, "Realização registrada no histórico do contrato.");
}
