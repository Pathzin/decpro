import {SessionBoundary} from "@/components/session-boundary";
import { requireWorkspacePage } from "@/lib/auth";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { WhatsAppCheckout } from "@/components/whatsapp-checkout";
import { logout } from "@/app/auth/actions";
import { planLabel } from "@/lib/plans";
import { readSubscription, workspaceWhatsapp } from "@/lib/subscription";
import { WorkflowSteps } from "@/components/ui/workflow-steps";
import { registrationAccess } from '@/lib/registration-access';

export default async function PendingPage() {
  const workspace = await requireWorkspacePage("/aguardando-liberacao");
  const organization = workspace.organization!;
  if (await registrationAccess(workspace.supabase, organization.id) === 'manual') return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><AuthShell title="Seu cadastro foi recebido." description="Seu acesso ao DecPro está aguardando liberação."><p className="workspace-name">{organization.name}</p><p className="auth-description">A equipe administrativa irá analisar seu cadastro. Você não precisa contratar um plano para este acesso manual.</p><p className="auth-switch"><Link href="/dashboard" className="auth-link">Verificar liberação do acesso</Link></p><form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form></AuthShell></SessionBoundary>;
  const subscription = await readSubscription(workspace.supabase, organization.id);
  return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><AuthShell title="Cadastro recebido" description={subscription.paymentStatus === "paid" ? "Pagamento confirmado. Sua empresa está aguardando a liberação de acesso pela nossa equipe." : "Assim que confirmarmos o pagamento, seu acesso ao DecPro será liberado."}>
    <WorkflowSteps planChosen={!!subscription.plan} paid={subscription.paymentStatus === "paid"} /><p className="workspace-name">{organization.name}</p><p className="auth-description">Plano: {planLabel(subscription.plan)}<br />{subscription.paymentStatus === "paid" ? "Pagamento confirmado" : subscription.plan ? "Pagamento aguardando confirmação" : "Escolha seu plano para continuar."}</p>
    {subscription.plan ? <WhatsAppCheckout className="primary-button status-refresh" url={workspaceWhatsapp({ ...workspace, organization }, subscription.plan)} label="Voltar ao WhatsApp →" /> : <Link href="/planos" className="primary-button status-refresh">Escolher plano</Link>}
    {subscription.plan && subscription.paymentStatus !== "paid" && <p className="auth-switch"><Link href="/planos" className="auth-link">Alterar plano</Link></p>}
    <p className="auth-switch"><Link href="/dashboard" className="auth-link">Verificar liberação do acesso</Link></p><form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell></SessionBoundary>;
}
