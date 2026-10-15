"use server";
import { requireIdentity } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
export async function requestPrivacy(_state: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireIdentity();
  const type = String(form.get("type") || ""), note = String(form.get("note") || "").trim();
  if (!["access", "correction", "export", "deletion", "revocation"].includes(type) || note.length > 500 || form.get("confirm") !== "on") return { error: "Confira a solicitação e confirme seu envio." };
  const { error } = await supabase.rpc("decpro_request_privacy", { p_type: type, p_note: note || null }).abortSignal(AbortSignal.timeout(8000));
  if (error) return { error: "Não foi possível enviar. Você pode enviar até cinco solicitações por dia." };
  revalidatePath("/conta/privacidade");
  return { success: "Solicitação registrada para análise. Nenhum dado foi excluído automaticamente." };
}
