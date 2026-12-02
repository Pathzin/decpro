import Link from 'next/link';
import { adminRpc, adminDate, pageNumber, type AdminParams } from '@/lib/admin-data';
import { parseOrganizations } from '@/lib/admin-organizations';
import { CompanyActions, AccessBadge, Pager } from './admin-collection';
import { ActionForm } from '@/components/action-form';
import { setOrganizationStatus } from '@/app/daniel/olimbo@@/decpro22/actions';
import { Modal } from '@/components/ui/modal';
import s from './admin.module.css';

export async function ManualRegistrations({ params }: { params: AdminParams }) {
  const data = await adminRpc<{ total: number; rows: Record<string, unknown>[] }>('decpro_admin_manual_registrations', { p_page: pageNumber(params) });
  const companies = parseOrganizations(data.rows);
  return <section className={s.card}><h2>Cadastros aguardando liberação</h2><p>O acesso é concedido sem registrar pagamento ou alterar assinatura.</p>{!data.total ? <p>Nenhum cadastro manual pendente.</p> : <div className={s.tableWrap}><table className={s.table}><thead><tr><th>Profissional / Empresa</th><th>Categoria</th><th>Cadastro</th><th>Status</th><th>Ações</th></tr></thead><tbody>{companies.map((company, i) => <tr key={company.id}><td>{String(data.rows[i].professional_name || company.ownerName || company.name)}<br/>{company.name}<br/><Link href={`/daniel/olimbo@@/decpro22/empresas/${company.id}`}>Ver dados e verificar CNPJ →</Link></td><td>{String(data.rows[i].category_name || 'Categoria ainda não informada')}</td><td>{adminDate(company.createdAt)}</td><td><AccessBadge status={company.status}/></td><td><CompanyActions company={company}/><Modal title="Recusar / bloquear cadastro" trigger="Recusar / Bloquear" danger><ActionForm action={setOrganizationStatus} submitLabel="Bloquear cadastro"><input type="hidden" name="organization_id" value={company.id}/><input type="hidden" name="status" value="blocked"/><label className={s.check}><input type="checkbox" name="confirm" value="yes" required/> Confirmo o bloqueio deste cadastro.</label></ActionForm></Modal></td></tr>)}</tbody></table></div>}<Pager total={data.total} params={{ ...params, queue: 'manual' }} path="/daniel/olimbo@@/decpro22/liberacoes"/></section>;
}
