import "server-only";
import { redirect } from "next/navigation";
import { getWorkspace, workspacePath } from "@/lib/auth";
import { isPlanId, whatsappUrl, type PlanId } from "@/lib/plans";
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrationAccess } from '@/lib/registration-access';

export async function requirePendingWorkspace() {
  const workspace = await getWorkspace();
  if (workspace.organization?.status !== "pending") redirect(workspacePath(workspace.organization));
  if (await registrationAccess(workspace.supabase, workspace.organization.id) === 'manual') redirect('/aguardando-liberacao');
  return { ...workspace, organization: workspace.organization };
}

export async function readSubscription(supabase: SupabaseClient, organizationId: string) {
  const { data, error } = await supabase.schema("public").from("subscriptions")
    .select("plan, payment_status").eq("organization_id", organizationId).maybeSingle();
  if (error) throw new Error("Não foi possível consultar sua assinatura.");
  const plan = data?.plan;
  return { plan: isPlanId(plan) ? plan : null, paymentStatus: typeof data?.payment_status === "string" ? data.payment_status : "awaiting_plan" };
}

export function workspaceWhatsapp(workspace: { organization: { name: string }; fullName: string; user: { email?: string } }, plan: PlanId) {
  return whatsappUrl({ organizationName: workspace.organization.name, fullName: workspace.fullName, email: workspace.user.email || "", planId: plan });
}
