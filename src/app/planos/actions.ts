"use server";

import { revalidatePath } from "next/cache";
import { isPlanId } from "@/lib/plans";
import { readSubscription, requirePendingWorkspace, workspaceWhatsapp } from "@/lib/subscription";

export async function selectPlan(plan: unknown): Promise<{ error?: string; whatsappUrl?: string }> {
  const workspace = await requirePendingWorkspace();
  if (!isPlanId(plan)) return { error: "Escolha um dos planos disponíveis." };
  const current = await readSubscription(workspace.supabase, workspace.organization.id);
  if (current.paymentStatus === "paid") return { error: "O pagamento já foi confirmado. Entre em contato com nosso time para alterar o plano." };
  const { error } = await workspace.supabase.rpc("select_subscription_plan", { p_plan: plan });
  if (error) return { error: "Não foi possível salvar o plano. Tente novamente." };
  revalidatePath("/aguardando-liberacao");
  revalidatePath("/planos");
  return { whatsappUrl: workspaceWhatsapp(workspace, plan) };
}
