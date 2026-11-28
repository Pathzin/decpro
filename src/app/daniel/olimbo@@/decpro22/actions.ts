"use server";

import { compare } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_COOKIE, ADMIN_LOGIN_COOKIE, CHALLENGE_TTL, adminCookieOptions, createAdminLoginToken, createChallengeToken, findPlatformAdmin, requireAdmin, requireAdminLogin } from "@/lib/admin";
import { takeChallengeAttempt } from "@/lib/admin-attempts";
import { adminLoginEmail } from "@/lib/admin-path";
import { registerAdminChallenge } from "@/lib/admin-challenge";
import type { FormState } from "@/components/action-form";

export async function adminLogin(_state: FormState, data: FormData): Promise<FormState> {
  (await cookies()).delete(ADMIN_COOKIE);
  (await cookies()).delete(ADMIN_LOGIN_COOKIE);
  const email = adminLoginEmail(String(data.get("email") || ""));
  const password = String(data.get("password") || "");
  if (!email || email.length > 254 || !password || password.length > 1024) return { error: "Informe seu usuário e sua senha." };
  const supabase = await createClient({ requireCookieWrites: true });
  const { data: result, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !result.user || !result.session) return { error: "Usuário ou senha incorretos." };
  const { data: admin, error: adminError } = await findPlatformAdmin(supabase, result.user.id, result.session.access_token);
  if (adminError) {
    console.error("Romam: falha ao consultar a permissão administrativa.");
    return { error: "Não foi possível verificar a permissão administrativa. Tente novamente." };
  }
  if (!admin) {
    await supabase.auth.signOut();
    return { error: "Acesso administrativo não autorizado." };
  }
  if (Buffer.byteLength(process.env.ADMIN_CHALLENGE_SECRET || "") < 32) return { error: "A confirmação do login administrativo ainda não foi configurada no servidor." };
  // Verify the fresh login token through Auth; never trust a decoded JWT or an
  // older cookie as evidence that this password form was submitted successfully.
  const { data: verified, error: claimsError } = await supabase.auth.getClaims(result.session.access_token);
  const sessionId = verified?.claims.session_id;
  if (claimsError || verified?.claims.sub !== result.user.id || typeof sessionId !== "string" || !sessionId) return { error: "Não foi possível confirmar a sessão administrativa. Entre novamente." };
  (await cookies()).set(ADMIN_LOGIN_COOKIE, createAdminLoginToken(result.user.id, sessionId), { ...adminCookieOptions, maxAge: CHALLENGE_TTL });
  redirect("/daniel/olimbo@@/decpro22/verificacao");
}

export async function verifyAdmin(_state: FormState, data: FormData): Promise<FormState> {
  const { user, sessionId, supabase } = await requireAdminLogin();
  (await cookies()).delete(ADMIN_COOKIE);
  const answer = String(data.get("answer") || "");
  const hash = process.env.ADMIN_SECURITY_ANSWER_HASH;
  if (!hash || !process.env.ADMIN_SECURITY_QUESTION || Buffer.byteLength(process.env.ADMIN_CHALLENGE_SECRET || "") < 32 || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash)) {
    return { error: "A verificação administrativa ainda não foi configurada." };
  }
  if (!answer || Buffer.byteLength(answer, "utf8") > 72) return { error: "Informe uma resposta com até 72 bytes." };
  if (!await takeChallengeAttempt(supabase)) return { error: "Verificação temporariamente indisponível ou limite atingido. Tente novamente em 15 minutos." };
  if (!await compare(answer, hash)) return { error: "Resposta incorreta." };
  const token = createChallengeToken(user.id, sessionId);
  // Recheck membership/session immediately before issuing authorization.
  const current = await requireAdminLogin();
  if (current.user.id !== user.id || current.sessionId !== sessionId) redirect("/daniel/olimbo@@/decpro22/entrar");
  if (!await registerAdminChallenge(user.id, sessionId)) return { error: "Não foi possível autorizar a sessão administrativa. Verifique a configuração do servidor e a migration de segurança." };
  (await cookies()).set(ADMIN_COOKIE, token, { ...adminCookieOptions, maxAge: CHALLENGE_TTL });
  (await cookies()).delete(ADMIN_LOGIN_COOKIE);
  redirect("/daniel/olimbo@@/decpro22");
}

export async function setOrganizationStatus(_state: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  if (data.get("confirm") !== "yes") return { error: "Confirme a alteração de acesso para continuar." };
  const id = String(data.get("organization_id") || "");
  const status = String(data.get("status") || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !["active", "blocked"].includes(status)) {
    return { error: "Solicitação inválida." };
  }
  const { error } = await supabase.rpc("decpro_admin_set_workspace_access", { p_organization_id: id, p_status: status });
  if (error) return { error: "Não foi possível atualizar o status da empresa." };
  revalidatePath("/daniel/olimbo@@/decpro22", "layout");
  revalidatePath("/aguardando-liberacao");
  return { success: "Status atualizado." };
}

export async function confirmPayment(_state: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  if (data.get("confirm") !== "yes") return { error: "Confirme a conferência do pagamento para continuar." };
  const id = String(data.get("organization_id") || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { error: "Solicitação inválida." };
  const { error } = await supabase.rpc("admin_confirm_payment", { p_organization_id: id });
  if (error) return { error: "Não foi possível confirmar o pagamento." };
  revalidatePath("/daniel/olimbo@@/decpro22", "layout");
  revalidatePath("/aguardando-liberacao");
  revalidatePath("/planos");
  return { success: "Pagamento confirmado." };
}
