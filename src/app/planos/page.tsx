import {SessionBoundary} from "@/components/session-boundary";
import { Brand } from "@/components/brand";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { logout } from "@/app/auth/actions";
import { readSubscription, requirePendingWorkspace, workspaceWhatsapp } from "@/lib/subscription";
import { PlanPicker } from "./plan-picker";
import styles from "./plans.module.css";
import { redirect } from "next/navigation";
import { PLANS_ENABLED } from "@/lib/plans";

export default async function PlansPage() {
  if (!PLANS_ENABLED) redirect("/aguardando-liberacao");
  const workspace = await requirePendingWorkspace();
  const subscription = await readSubscription(workspace.supabase, workspace.organization.id);
  return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><div className={styles.page}>
    <header className={styles.header}><Link className={styles.brand} href="/"><Brand /></Link><nav className={styles.nav} aria-label="Navegação"><Link href="/#produto">Produto</Link><Link href="/#funcionalidades">Funcionalidades</Link><Link href="/planos" aria-current="page">Planos</Link><Link href="/#fornecedores">Fornecedores</Link></nav><div className={styles.headerActions}><Link href="/aguardando-liberacao">Minha conta</Link><form action={logout}><button className="text-button">Sair</button></form></div></header>
    <main className={styles.content}><header className={styles.intro}><p className={styles.eyebrow}>PLANOS</p><h1>Planos para transformar sua operação</h1><p>Centralize seus clientes, eventos, acervo, fornecedores e finanças em uma única plataforma, com planos flexíveis para o seu momento.</p></header>
      <PlanPicker initialPlan={subscription.plan} initialUrl={subscription.plan ? workspaceWhatsapp(workspace, subscription.plan) : null} locked={subscription.paymentStatus === "paid"} />
      <footer className={styles.footer}><div><Icon name="finance" /><div>Pagamento manual<p>Confirmação pelo nosso time</p></div></div><div><Icon name="calendar" /><div>Planos flexíveis<p>Escolha o período ideal</p></div></div><div><Icon name="clients" /><div>Suporte humanizado<p>Nosso time está com você</p></div></div></footer>
    </main>
  </div></SessionBoundary>;
}
