import { Card } from "@/components/ui/primitives";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ActionForm } from "@/components/action-form";
import { saveSettings } from "@/app/workspace-actions";
import { readSubscription } from "@/lib/subscription";
import { planLabel, paymentLabel } from "@/lib/plans";
export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const [{ data: company, error },subscription] = await Promise.all([workspace.supabase.from("organizations").select("name, phone, document_number, office_address").eq("id", workspace.organization.id).single(),readSubscription(workspace.supabase, workspace.organization.id)]);
  if (error) throw new Error("Não foi possível consultar os dados da empresa.");
  return <WorkspaceShell workspace={workspace} title="Configurações" description="Os dados da sua empresa, com cuidado e transparência."><Card className="detail-section"><h2>Seu perfil e sua empresa</h2><ActionForm action={saveSettings} submitLabel="Salvar configurações" className="record-form"><div className="field-grid"><label>Nome do responsável<input name="full_name" defaultValue={workspace.fullName} required minLength={2} maxLength={150} /></label><label>E-mail da conta<input value={workspace.user.email || ""} readOnly /></label>{[["name", "Nome da empresa"], ["phone", "Telefone"], ["document_number", "CPF / CNPJ"], ["office_address", "Endereço do escritório"]].map(([key, name]) => <label key={key}>{name}<input name={key} defaultValue={company[key as keyof typeof company] || ""} required maxLength={key === "office_address" ? 500 : key === "phone" ? 30 : key === "document_number" ? 20 : 150} /></label>)}</div></ActionForm></Card><Card className="detail-section"><h2>Sua assinatura DecPro</h2><dl className="detail-grid"><div><dt>Plano</dt><dd>{planLabel(subscription.plan)}</dd></div><div><dt>Pagamento</dt><dd>{paymentLabel(subscription.paymentStatus)}</dd></div><div><dt>Status de acesso</dt><dd>Ativo</dd></div></dl><p className="subtle-note">Pagamento e liberação de acesso são confirmados pelo atendimento DecPro.</p></Card></WorkspaceShell>;
}
