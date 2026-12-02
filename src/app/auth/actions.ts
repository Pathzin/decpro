"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, getWorkspaceFresh, requireWorkspacePage, workspacePath } from "@/lib/auth";
import { ADMIN_COOKIE, ADMIN_LOGIN_COOKIE } from "@/lib/admin";
import type { FormState } from "@/components/action-form";
import { organizationInput } from "@/lib/organization-input";
import { accountType } from "@/lib/marketplace/account";
import { landingDestination } from "@/lib/landing-destination";
import { registrationAccess } from "@/lib/registration-access";
import { PLANS_ENABLED } from "@/lib/plans";
import { LEGAL_VERSIONS, LEGAL_ACCEPT_ERROR, acceptedLegal } from "@/lib/legal";

import { validPersonName, normalizeText } from "@/lib/registration-fields";
import type { SupabaseClient } from "@supabase/supabase-js";

async function selectedProfessionalCategory(supabase: SupabaseClient, data: FormData) {
  const id = String(data.get("category_id") || "").trim();
  if (!/^[a-z_]{2,40}$/.test(id)) return null;
  const { data: catalog, error } = await supabase.rpc("decpro_public_category_page", { p_category: id });
  if (error || !catalog?.rows?.some((category: { id: string; active: boolean }) => category.id === id && category.active)) return null;
  return id;
}

function credentials(data: FormData) {
  const email = String(data.get("email") || "").trim();
  const password = String(data.get("password") || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 1024) return null;
  return { email, password };
}

export async function login(_state: FormState, data: FormData): Promise<FormState> {
  const input = credentials(data);
  if (!input) return { error: "Informe um e-mail válido e sua senha." };
  (await cookies()).delete(ADMIN_COOKIE);
  const supabase = await createClient({ requireCookieWrites: true });
  const { error } = await supabase.auth.signInWithPassword(input);
  if (error) return { error: "Não foi possível entrar. Confira seu e-mail e sua senha." };
  const {data:{user}}=await supabase.auth.getUser();
  if(user){const type=await accountType(supabase,user.id);if(type==="client")redirect(landingDestination(data.get("next")) || "/cliente");if(type==="provider")redirect("/profissional");}
  const workspace = await getWorkspace();
  redirect(workspacePath(workspace.organization));
}

export async function signup(_state: FormState, data: FormData): Promise<FormState> {
  const input = credentials(data);
  const fullName = normalizeText(String(data.get("full_name") || ""));
  if (!input || input.password.length < 8 || !validPersonName(fullName)) {
    return { error: "Informe seu nome, um e-mail válido e uma senha com pelo menos 8 caracteres." };
  }
  if (input.password !== String(data.get("confirm_password") || "")) return { error: "As senhas precisam ser iguais." };
  const business = organizationInput(data);
  if (!business.values) return { error: business.error };
  if (!String(data.get("category_id") || "").trim()) return { error: "Selecione sua área de atuação principal." };
  if (!acceptedLegal(data)) return { error: LEGAL_ACCEPT_ERROR };
  const supabase = await createClient({ requireCookieWrites: true });
  const category = await selectedProfessionalCategory(supabase, data);
  if (!category) return { error: "Selecione uma categoria ativa do catálogo. Se a lista não carregar, tente novamente." };
  // Checked before the account exists, so a taken name never leaves an account without a company.
  const { data: nameAvailable } = await supabase.rpc("decpro_company_name_available", { p_name: business.values.p_name, p_organization: null, p_provider: null });
  if (nameAvailable === false) return { error: "Já existe uma empresa cadastrada com esse nome. Escolha outro nome para continuar." };
  (await cookies()).delete(ADMIN_COOKIE);
  // End only this browser's previous session before creating the independent account.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  if (signOutError) return { error: "Não foi possível iniciar uma nova sessão de cadastro. Tente novamente." };
  const { data: result, error } = await supabase.auth.signUp({ ...input, options: { data: { full_name: fullName, provider_category_id: category } } });
  if (error && (error.code === "user_already_exists" || error.status === 422 || /already registered/i.test(error.message))) return { error: "Este e-mail já tem uma conta no Romam. Entre com sua senha em /entrar — ou use outro e-mail." };
  if (error) return { error: "Não foi possível concluir o cadastro agora. Tente novamente em instantes." };
  if (result.user && Array.isArray(result.user.identities) && result.user.identities.length === 0) return { error: "Este e-mail já tem uma conta no Romam. Entre com sua senha em /entrar — ou use outro e-mail." };
  const { data: current, error: identityError } = await supabase.auth.getUser();
  const emailMatches = (email: string | undefined) => email?.toLowerCase() === input.email.toLowerCase();
  if (!result.user || !result.session || result.session.user.id !== result.user.id
    || identityError || current.user?.id !== result.user.id
    || !emailMatches(result.user.email) || !emailMatches(current.user?.email)) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Não foi possível validar a sessão da nova conta. Entre com o e-mail e senha que você cadastrou." };
  }
  const { error: legalError } = await supabase.rpc("decpro_record_legal_acceptance", { p_terms_version: LEGAL_VERSIONS.terms, p_privacy_version: LEGAL_VERSIONS.privacy, p_channel: "provider_signup" });
  if (legalError) return { error: "Sua conta foi criada, mas não foi possível registrar o aceite dos termos. Entre com seu e-mail e senha para concluir o cadastro." };
  const { data: organizationId, error: organizationError } = await supabase.rpc("create_organization", business.values);
  if (organizationError?.code === "23505") return {error:"Já existe uma empresa cadastrada com esse nome. Escolha outro nome para continuar."};
  if (organizationError) return { error: "Sua conta foi criada, mas não foi possível cadastrar a empresa. Entre com seu e-mail e senha para concluir os dados empresariais." };
  const { error: nameError } = await supabase.rpc("decpro_save_identity", {p_full_name: fullName});
  if (nameError) return {error: "Sua conta foi criada, mas o nome não pôde ser salvo. Entre para concluir seu perfil."};
  const { error: profileError } = await supabase.rpc("decpro_initialize_workspace_provider", { p_category: category });
  if (profileError) return { error: "Sua conta e empresa foram criadas, mas a categoria não pôde ser vinculada ao rascunho. Entre para concluir o Perfil público após a liberação da empresa. Nenhum perfil foi publicado." };
  redirect(!PLANS_ENABLED || await registrationAccess(supabase, organizationId) === 'manual' ? '/aguardando-liberacao' : '/planos');
}

export async function createOrganization(_state: FormState, data: FormData): Promise<FormState> {
  const { supabase, user } = await requireWorkspacePage("/onboarding");
  const business = organizationInput(data);
  if (!business.values) return { error: business.error };
  const category = await selectedProfessionalCategory(supabase, data);
  if (!category) return { error: "Selecione uma área de atuação ativa para concluir sua empresa." };
  const { error } = await supabase.rpc("create_organization", business.values);
  if (error?.code === "23505") return {error:"Já existe uma empresa cadastrada com esse nome. Escolha outro nome para continuar."};
  if (error) return { error: "Não foi possível cadastrar sua empresa. Tente novamente." };
  const registeredName = String(user?.user_metadata?.full_name || "");
  if(validPersonName(registeredName)){const {error:nameError}=await supabase.rpc("decpro_save_identity",{p_full_name:registeredName});if(nameError)return {error:"A empresa foi cadastrada, mas não foi possível salvar seu nome."};}
  const { error: profileError } = await supabase.rpc("decpro_initialize_workspace_provider", { p_category: category });
  if (profileError) return { error: "A empresa foi cadastrada, mas o rascunho profissional não pôde ser preparado. Conclua o Perfil público após a liberação de acesso." };
  const workspace = await getWorkspaceFresh();
  if (workspace.organization?.status === "pending") redirect(!PLANS_ENABLED || await registrationAccess(supabase, workspace.organization.id) === 'manual' ? '/aguardando-liberacao' : '/planos');
  redirect(workspacePath(workspace.organization));
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  (await cookies()).delete(ADMIN_LOGIN_COOKIE);
  const supabase = await createClient({ requireCookieWrites: true });
  // Sensitive authorization also requires this base DB grant in the same
  // session. Revoking it disables both barriers before Supabase signs out.
  await supabase.rpc("decpro_revoke_admin_challenge");
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("Não foi possível encerrar a sessão. Tente novamente.");
  redirect("/entrar");
}
