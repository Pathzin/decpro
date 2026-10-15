"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, getWorkspaceFresh, requireWorkspacePage, workspacePath } from "@/lib/auth";
import { ADMIN_COOKIE } from "@/lib/admin";
import type { FormState } from "@/components/action-form";
import { organizationInput } from "@/lib/organization-input";
import { accountType } from "@/lib/marketplace/account";
import { landingDestination } from "@/lib/landing-destination";

import { validPersonName, normalizeText } from "@/lib/registration-fields";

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
  (await cookies()).delete(ADMIN_COOKIE);
  const supabase = await createClient({ requireCookieWrites: true });
  // End only this browser's previous session before creating the independent account.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  if (signOutError) return { error: "Não foi possível iniciar uma nova sessão de cadastro. Tente novamente." };
  const { data: result, error } = await supabase.auth.signUp({ ...input, options: { data: { full_name: fullName } } });
  if (error) return { error: "Não foi possível concluir o cadastro. Confira os dados e tente novamente." };
  const { data: current, error: identityError } = await supabase.auth.getUser();
  const emailMatches = (email: string | undefined) => email?.toLowerCase() === input.email.toLowerCase();
  if (!result.user || !result.session || result.session.user.id !== result.user.id
    || identityError || current.user?.id !== result.user.id
    || !emailMatches(result.user.email) || !emailMatches(current.user?.email)) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Não foi possível validar a sessão da nova conta. Entre com o e-mail e senha que você cadastrou." };
  }
  const { error: organizationError } = await supabase.rpc("create_organization", business.values);
  if (organizationError) return { error: "Sua conta foi criada, mas não foi possível cadastrar a empresa. Entre com seu e-mail e senha para concluir os dados empresariais." };
  const { error: nameError } = await supabase.rpc("decpro_save_identity", {p_full_name: fullName});
  if (nameError) return {error: "Sua conta foi criada, mas o nome não pôde ser salvo. Entre para concluir seu perfil."};
  redirect("/planos");
}

export async function createOrganization(_state: FormState, data: FormData): Promise<FormState> {
  const { supabase, user } = await requireWorkspacePage("/onboarding");
  const business = organizationInput(data);
  if (!business.values) return { error: business.error };
  const { error } = await supabase.rpc("create_organization", business.values);
  if (error) return { error: "Não foi possível cadastrar sua empresa. Tente novamente." };
  const registeredName = String(user?.user_metadata?.full_name || "");
  if(validPersonName(registeredName)){const {error:nameError}=await supabase.rpc("decpro_save_identity",{p_full_name:registeredName});if(nameError)return {error:"A empresa foi cadastrada, mas não foi possível salvar seu nome."};}
  const workspace = await getWorkspaceFresh();
  if (workspace.organization?.status === "pending") redirect("/planos");
  redirect(workspacePath(workspace.organization));
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  const supabase = await createClient({ requireCookieWrites: true });
  await supabase.rpc("decpro_revoke_admin_challenge");
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("Não foi possível encerrar a sessão. Tente novamente.");
  redirect("/entrar");
}
