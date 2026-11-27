"use server";
import { requireAdmin } from "@/lib/admin";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
export async function resolvePrivacy(_state: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id") || ""), status = String(form.get("status") || ""), response = String(form.get("response") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["in_review", "fulfilled", "rejected"].includes(status) || !response || response.length > 1000 || form.get("confirm") !== "on") return { error: "Confira a decisão, a resposta e a confirmação." };
  const { error } = await supabase.rpc("decpro_admin_resolve_privacy_request", { p_id: id, p_status: status, p_response: response }).abortSignal(AbortSignal.timeout(8000));
  if (error) return { error: "Não foi possível atualizar a solicitação." };
  revalidatePath("/daniel/olimbo@@/decpro22/privacidade");return { success: "Decisão registrada. Nenhuma exclusão automática foi executada." };
}
