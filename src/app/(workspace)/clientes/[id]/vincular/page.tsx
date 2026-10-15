import Link from "next/link";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ActionForm } from "@/components/action-form";
import { linkExternalClient } from "@/app/eventos/novo/actions";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const workspace = await requireActiveWorkspace();
  const { id } = await params, client = await getRecord(workspace, "clients", id);
  return <WorkspaceShell workspace={workspace} title="Vincular cliente ao DecPro" description="Preserve o atendimento e todo o histórico da cliente."><Link className="back-link" href="/clientes">← Clientes</Link><section className="detail-section"><h2>{client.full_name || "Cliente em rascunho"}</h2>{client.linked_user_id ? <p>Cliente conectado ao DecPro.</p> : <ActionForm action={linkExternalClient} submitLabel="Confirmar vínculo"><input type="hidden" name="client_id" value={id} /><label>E-mail da cliente<input name="email" type="email" defaultValue={String(client.email || "")} required maxLength={500} /></label><label><input name="confirm" value="yes" type="checkbox" required />Confirmo que esta conta corresponde à cliente cadastrada</label><p className="subtle-note">A conta de cliente deve existir e usar o mesmo e-mail registrado no atendimento. Este vínculo não cria nem duplica clientes, eventos ou contratos.</p></ActionForm>}</section></WorkspaceShell>;
}
