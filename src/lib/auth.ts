import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { accountType } from "@/lib/marketplace/account";

export type Organization = { id: string; name: string; status: string };

const readIdentity = cache(async (tolerateSessionFailure: boolean) => {
  const supabase = await createClient();
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { supabase, user: null };
    const { data: enabled, error: accessError } = await supabase.rpc("decpro_account_access");
    return { supabase, user: !accessError && enabled === true ? user : null };
  } catch (error) {
    if (!tolerateSessionFailure) throw error;
    return { supabase, user: null };
  }
});

export function getIdentity({tolerateSessionFailure = false} = {}) { return readIdentity(tolerateSessionFailure); }

export async function requireIdentity(loginPath = "/entrar") {
  const identity = await getIdentity({ tolerateSessionFailure: loginPath === "/daniel/olimbo@@/decpro22/entrar" });
  if (!identity.user) redirect(loginPath);
  return { ...identity, user: identity.user };
}

async function readWorkspace() {
  const { supabase, user } = await requireIdentity();
  const type=await accountType(supabase,user.id);
  if(type==="client") redirect("/cliente");
  if(type==="provider") redirect("/profissional");
  const [membership, profileResult] = await Promise.all([supabase.from("organization_members").select("organization_id,role").eq("user_id", user.id).order("organization_id").limit(1), supabase.from("profiles").select("full_name").eq("id",user.id).maybeSingle()]);
  const {data:members,error} = membership;
  if (error) throw new Error("Não foi possível consultar seu vínculo com a empresa.");

  let organization: Organization | null = null;
  if (members?.[0]) {
    const { data, error: organizationError } = await supabase.from("organizations")
      .select("id, name, status").eq("id", members[0].organization_id).single();
    if (organizationError || !data) throw new Error("Não foi possível consultar sua empresa.");
    organization = data as Organization;
  }

  const { data: profile, error: profileError } = profileResult;
  if (profileError) throw new Error("Não foi possível consultar seu perfil.");
  const fullName = profile?.full_name || user.user_metadata.full_name || "Complete seu nome";
  // Plain members do not see finances, company settings or team management.
  const manager = members?.[0]?.role !== "member";
  return { supabase, user, organization, fullName: String(fullName), manager };
}

export const getWorkspace = cache(readWorkspace);
// Auth/organization mutation actions must read their newly committed state.
export const getWorkspaceFresh = readWorkspace;

export function workspacePath(organization: Organization | null) {
  if (!organization) return "/onboarding";
  if (organization.status === "active") return "/dashboard";
  if (organization.status === "pending") return "/aguardando-liberacao";
  return "/acesso-bloqueado";
}

export async function requireWorkspacePage(path: string) {
  const workspace = await getWorkspace();
  const destination = workspacePath(workspace.organization);
  if (destination !== path) redirect(destination);
  return workspace;
}
