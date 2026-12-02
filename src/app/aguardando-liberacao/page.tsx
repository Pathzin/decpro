import {SessionBoundary} from "@/components/session-boundary";
import { requireWorkspacePage } from "@/lib/auth";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { WhatsAppCheckout } from "@/components/whatsapp-checkout";
import { logout } from "@/app/auth/actions";
import { PLANS_ENABLED, planLabel } from "@/lib/plans";
import { readSubscription, workspaceWhatsapp } from "@/lib/subscription";
import { WorkflowSteps } from "@/components/ui/workflow-steps";
import { registrationAccess } from '@/lib/registration-access';
import s from './page.module.css';

export default async function PendingPage() {
  const workspace = await requireWorkspacePage("/aguardando-liberacao");
  const organization = workspace.organization!;
  if (!PLANS_ENABLED || await registrationAccess(workspace.supabase, organization.id) === 'manual') return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><AuthShell title="Obrigado por se cadastrar no Romam!" description="Recebemos o cadastro da sua empresa e ele já está com a nossa equipe de análise.">
    <p className="workspace-name">{organization.name}</p>
    <ol className={s.steps}>
      <li data-state="done"><strong>Cadastro recebido</strong><span>Seus dados e os da sua empresa chegaram com segurança.</span></li>
      <li data-state="current"><strong>Análise da equipe</strong><span>Conferimos o CNPJ ou CPF na base pública da Receita Federal, o contato e a área de atuação. Fazemos isso o mais rápido possível.</span></li>
      <li><strong>Acesso liberado</strong><span>Avisamos você pelo e-mail {workspace.user.email ? <b>{workspace.user.email}</b> : "informado"}. Aí é só entrar, montar o perfil e começar a receber pedidos de orçamento.</span></li>
    </ol>
    <section className={s.why} aria-labelledby="why-title">
      <h2 id="why-title">Por que analisamos cada fornecedor?</h2>
      <p>Para proteger quem contrata e quem trabalha sério. Perfis falsos e golpes afastam os clientes de todo mundo; a análise mantém o Romam confiável e valoriza o seu trabalho.</p>
      <p>Seguimos a Lei Geral de Proteção de Dados (LGPD): usamos seus dados apenas para verificar a empresa e operar a sua conta, não vendemos nem repassamos para outros fins, e você pode pedir acesso, correção ou exclusão quando quiser. <Link href="/privacidade" className="auth-link">Política de Privacidade</Link></p>
    </section>
    <p className={s.free}>Neste período de testes (beta), o cadastro de fornecedores é gratuito e não precisa escolher plano.</p>
    <p className="auth-switch"><Link href="/dashboard" className="auth-link">Verificar se o acesso já foi liberado</Link></p>
    <form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell></SessionBoundary>;
  const subscription = await readSubscription(workspace.supabase, organization.id);
  return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><AuthShell title="Cadastro recebido" description={subscription.paymentStatus === "paid" ? "Pagamento confirmado. Sua empresa está aguardando a liberação de acesso pela nossa equipe." : "Assim que confirmarmos o pagamento, seu acesso ao Romam será liberado."}>
    <WorkflowSteps planChosen={!!subscription.plan} paid={subscription.paymentStatus === "paid"} /><p className="workspace-name">{organization.name}</p><p className="auth-description">Plano: {planLabel(subscription.plan)}<br />{subscription.paymentStatus === "paid" ? "Pagamento confirmado" : subscription.plan ? "Pagamento aguardando confirmação" : "Escolha seu plano para continuar."}</p>
    {subscription.plan ? <WhatsAppCheckout className="primary-button status-refresh" url={workspaceWhatsapp({ ...workspace, organization }, subscription.plan)} label="Voltar ao WhatsApp →" /> : <Link href="/planos" className="primary-button status-refresh">Escolher plano</Link>}
    {subscription.plan && subscription.paymentStatus !== "paid" && <p className="auth-switch"><Link href="/planos" className="auth-link">Alterar plano</Link></p>}
    <p className="auth-switch"><Link href="/dashboard" className="auth-link">Verificar liberação do acesso</Link></p><form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell></SessionBoundary>;
}
