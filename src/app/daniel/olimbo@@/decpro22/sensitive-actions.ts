"use server";
import { compare } from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import { sensitiveDestination } from "@/lib/admin-sensitive-destination";
import { takeChallengeAttempt } from "@/lib/admin-attempts";
import type { FormState } from "@/components/action-form";
export async function verifySensitiveAdmin(_state: FormState, form: FormData): Promise<FormState> {
  const identity = await requireAdmin();
  const answer = String(form.get("answer") || ""), hash = process.env.ADMIN_SENSITIVE_DATA_HASH;
  if (!hash || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash) || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return { error: "A verificação sensível ainda não foi configurada no servidor." };
  if (!answer || Buffer.byteLength(answer, "utf8") > 72) return { error: "Informe a senha adicional (até 72 bytes)." };
  if (!await takeChallengeAttempt(identity.supabase)) return { error: "Limite de tentativas atingido. Tente novamente em 15 minutos." };
  if (!await compare(answer, hash)) return { error: "Senha de acesso incorreta." };
  const current = await requireAdmin();
  if (current.user.id !== identity.user.id || current.sessionId !== identity.sessionId) redirect("/daniel/olimbo@@/decpro22/entrar");
  const server = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error } = await server.rpc("decpro_issue_sensitive_challenge", { p_user_id: current.user.id, p_session_id: current.sessionId });
  if (error) return { error: "Não foi possível liberar os dados sensíveis. Verifique a migration e tente novamente." };
  redirect(sensitiveDestination(form.get("next")));
}
export async function closeAdminAccount(_state: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireSensitiveAdmin();
  const id = String(form.get("account_id") || ""), kind = String(form.get("kind") || ""), reason = String(form.get("reason") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["user", "organization"].includes(kind) || form.get("confirmation") !== "EXCLUIR" || !reason || reason.length > 1000) return { error: "Digite EXCLUIR e informe o motivo para continuar." };
  const { error } = await supabase.rpc("decpro_admin_close_account", { p_kind: kind, p_id: id, p_confirmation: "EXCLUIR", p_reason: reason });
  if (error) return { error: "Não foi possível excluir esta conta. Contas administrativas são protegidas." };
  revalidatePath("/daniel/olimbo@@/decpro22", "layout"); revalidatePath("/cliente", "layout"); revalidatePath("/"); revalidatePath("/buscar");
  return { success: "Conta desativada permanentemente. O histórico foi preservado." };
}
