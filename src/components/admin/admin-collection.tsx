import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { confirmPayment, setOrganizationStatus } from "@/app/sitedoamor/actions";
import type { AdminOrganization } from "@/lib/admin-organizations";
import { accessLabel, adminDate, adminPayment, pageNumber, value, type AdminParams } from "@/lib/admin-data";
import { planLabel } from "@/lib/plans";
import { Icon } from "@/components/icon";
import { Modal } from "@/components/ui/modal";
import s from "./admin.module.css";
export function AdminHeading({ title, description, children }: {
    title: string;
    description: string;
    children?: ReactNode;
}) { return <header className={s.heading}><div><p className={s.eyebrow}>ADMINISTRAÇÃO</p><h1>{title}</h1><p>{description}</p></div>{children}</header>; }
export function AccessBadge({ status }: {
    status: string | null;
}) { return <span className={s.badge} data-status={status}>{accessLabel(status)}</span>; }
export function CompanyActions({ company }: {
    company: AdminOrganization;
}) {
  const accessAction = company.status === "active" ? "BLOQUEAR" : company.status === "blocked" ? "REATIVAR" : "LIBERAR ACESSO";
  return <div className={s.actions}>
    {company.paymentStatus === "awaiting_payment" && <Modal title="Confirmar pagamento" trigger="CONFIRMAR PAGAMENTO">
      <p>Confirme a conferência do pagamento de <strong>{company.name}</strong>. Esta ação não libera o acesso.</p>
      <ActionForm action={confirmPayment} className={s.form} submitLabel="CONFIRMAR PAGAMENTO"><input type="hidden" name="organization_id" value={company.id}/><label className={s.check}><input type="checkbox" name="confirm" value="yes" required/>Conferi o pagamento desta empresa.</label></ActionForm>
    </Modal>}
    <Modal title="Confirmar alteração de acesso" trigger={accessAction} danger={company.status === "active"}>
      <p>Confirme a alteração de acesso de <strong>{company.name}</strong>. Esta ação não confirma o pagamento.</p>
      <ActionForm action={setOrganizationStatus} className={s.form} submitLabel={accessAction}><input type="hidden" name="organization_id" value={company.id}/><input type="hidden" name="status" value={company.status === "active" ? "blocked" : "active"}/><label className={s.check}><input type="checkbox" name="confirm" value="yes" required/>Confirmo a alteração para esta empresa.</label></ActionForm>
    </Modal>
  </div>;
}
export function CompanyTable({ rows, financial = false }: {
    rows: AdminOrganization[];
    financial?: boolean;
}) {
    const headings = ["Empresa", "Responsável", "E-mail", "CPF/CNPJ", "Telefone", "Plano", financial ? "Confirmação" : "Data de cadastro", "Pagamento", "Status de acesso", "Ações"];
    return rows.length ? <div className={s.tableWrap}><table className={`${s.table} ${s.companyTable}`}><thead><tr>{headings.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map(c => <tr key={c.id}>{[<Link key="name" href={`/sitedoamor/empresas/${c.id}`}>{c.name}</Link>, c.ownerName || "—", c.ownerEmail || "—", c.documentNumber || "—", c.phone || "—", planLabel(c.subscriptionPlan), adminDate(financial ? c.paymentApprovedAt : c.createdAt), <span key="payment" className={s.badge} data-status={c.paymentStatus}>{adminPayment(c.paymentStatus)}</span>, <AccessBadge key="status" status={c.status}/>, <div key="actions" className={s.actions}><CompanyActions company={c}/><details className={s.dropdown}><summary className={s.more} aria-label={`Mais ações para ${c.name}`}>⋮</summary><div className={s.popup}><Link href={`/sitedoamor/empresas/${c.id}`}>Ver detalhes</Link><Link href={`/sitedoamor/empresas/${c.id}#assinatura`}>Ver assinatura</Link><Link href={`/sitedoamor/empresas/${c.id}#historico`}>Ver histórico</Link><CompanyActions company={c}/></div></details></div>].map((content, i) => <td key={headings[i]} data-label={headings[i]}>{content}</td>)}</tr>)}</tbody></table></div> : <p className={s.empty}>Nenhuma empresa encontrada para estes filtros.</p>;
}
export function Pager({ total, params, path, pageKey = "page" }: {
    total: number;
    params: AdminParams;
    path: string;
    pageKey?: string;
}) { const page = pageNumber(params), pages = Math.max(1, Math.ceil(total / 25)); function href(n: number) { const q = new URLSearchParams(); Object.entries(params).forEach(([k, v]) => { if (typeof v === "string" && k !== pageKey && !(pageKey !== "page" && k === "page"))
    q.set(k, v); }); q.set(pageKey, String(n)); return `${path}?${q}`; } return <div className={s.pagination}><span>{total ? `Mostrando ${(page - 1) * 25 + 1} a ${Math.min(page * 25, total)} de ${total} registros` : "0 registros"}</span><div className={s.pages}><Link href={href(Math.max(1, page - 1))} aria-disabled={page <= 1} aria-label="Página anterior">‹</Link><span aria-current="page">{page}</span><span>de {pages}</span><Link href={href(page + 1)} aria-disabled={page >= pages} aria-label="Próxima página">›</Link></div></div>; }
export function CompanyFilters({ params, path }: {
    params: AdminParams;
    path: string;
}) { return <form action={path} className={s.filterForm}><div className={s.toolbar}><label className={s.search}><input name="q" defaultValue={value(params, "q")} maxLength={100} placeholder="Buscar empresa…" aria-label="Buscar empresa, responsável, e-mail, documento ou telefone"/><button type="submit" aria-label="Pesquisar">⌕</button></label></div>{value(params, "queue") && <input name="queue" type="hidden" value={value(params, "queue")}/>}<details><summary className={s.filterToggle}>Filtros ⌄</summary><div className={s.filters}><label>Status de acesso<select name="status" defaultValue={value(params, "status")}><option value="">Todos</option><option value="active">Ativa</option><option value="pending">Pendente</option><option value="blocked">Bloqueada</option></select></label><label>Pagamento<select name="payment" defaultValue={value(params, "payment")}><option value="">Todos</option>{["awaiting_plan", "awaiting_payment", "paid", "cancelled"].map(v => <option key={v} value={v}>{adminPayment(v)}</option>)}</select></label><label>Plano<select name="plan" defaultValue={value(params, "plan")}><option value="">Todos</option>{["monthly", "quarterly", "annual"].map(v => <option key={v} value={v}>{planLabel(v)}</option>)}</select></label><label>Cadastrada desde<input type="date" name="from" defaultValue={value(params, "from")}/></label><label>Até<input type="date" name="until" defaultValue={value(params, "until")}/></label><button type="submit">Aplicar filtros</button><Link href={path}>Limpar filtros</Link></div></details></form>; }
export function CompaniesCard({ rows, total, params, path, financial = false }: {
    rows: AdminOrganization[];
    total: number;
    params: AdminParams;
    path: string;
    financial?: boolean;
}) { return <section className={s.card}><div className={s.collectionHeader}><div className={s.collectionTitle}><span className={s.collectionIcon}><Icon name="suppliers"/></span><div><h2>{financial ? "Confirmações de pagamento" : "Empresas cadastradas"}</h2><p className={s.muted}>Visualize e gerencie as empresas do sistema.</p></div></div><CompanyFilters params={params} path={path}/></div><CompanyTable rows={rows} financial={financial}/><Pager total={total} params={params} path={path}/></section>; }
