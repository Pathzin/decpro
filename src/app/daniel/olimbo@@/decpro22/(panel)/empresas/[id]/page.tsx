import { notFound } from "next/navigation";
import Link from "next/link";
import { parseOrganizations } from "@/lib/admin-organizations";
import { adminRpc, adminDate, adminPayment, accessLabel, pageNumber, type AdminParams } from "@/lib/admin-data";
import { AdminHeading, CompanyActions, Pager } from "@/components/admin/admin-collection";
import { Kpis } from "@/components/admin/admin-reports";
import { planLabel } from "@/lib/plans";
import s from "@/components/admin/admin.module.css";
import { CnpjCheck } from "@/components/admin/cnpj-check";
type Detail = {
    company: unknown;
    counts: Record<string, number>;
    history_total: number;
    history: {
        action: string;
        created_at: string;
        details: {
            plan?: string;
            payment_status?: string;
        };
    }[];
};
const labels: Record<string, string> = { company_created: "Empresa criada pelo administrador", access_active: "Acesso liberado", access_blocked: "Acesso bloqueado", access_pending: "Acesso pendente", payment_confirmed: "Pagamento confirmado", subscription_updated: "Assinatura atualizada" };
export default async function CompanyDetail({ params, searchParams }: {
    params: Promise<{
        id: string;
    }>;
    searchParams: Promise<AdminParams>;
}) { const { id } = await params; const query = await searchParams; if (!/^[0-9a-f-]{36}$/i.test(id))
    notFound(); const data = await adminRpc<Detail | null>("decpro_admin_company_detail", { p_id: id, p_page: pageNumber(query) }); if (!data)
    notFound(); const c = parseOrganizations([data.company])[0]; return <><Link href="/daniel/olimbo@@/decpro22/empresas">← Empresas</Link><AdminHeading title={c.name} description="Cadastro, assinatura e histórico de acesso."><CompanyActions company={c}/></AdminHeading><div className={s.detailGrid}><section className={s.card}><h2>Dados da empresa</h2><dl className={s.details}>{[["Responsável", c.ownerName], ["E-mail", c.ownerEmail], ["Telefone", c.phone], ["CPF/CNPJ", c.documentNumber], ["Endereço", c.officeAddress], ["Cadastro", adminDate(c.createdAt)], ["Status do acesso", accessLabel(c.status)]].map(([label, v]) => <div key={label}><dt>{label}</dt><dd>{v || "—"}</dd></div>)}</dl></section><CnpjCheck document={c.documentNumber} companyName={c.name}/><section className={s.card} id="assinatura"><h2>Assinatura</h2><dl className={s.details}><div><dt>Plano</dt><dd>{planLabel(c.subscriptionPlan)}</dd></div><div><dt>Pagamento</dt><dd>{adminPayment(c.paymentStatus)}</dd></div><div><dt>Confirmação</dt><dd>{adminDate(c.paymentApprovedAt)}</dd></div></dl></section></div><Kpis items={[["Clientes", data.counts.clients], ["Eventos", data.counts.events], ["Itens do acervo", data.counts.inventory], ["Fornecedores", data.counts.suppliers], ["Orçamentos", data.counts.quotes]]}/><section className={s.card} id="historico"><h2>Histórico</h2><p className={s.muted}>Mudanças registradas a partir da implantação do painel administrativo.</p>{data.history.length ? <ol className={s.history}>{data.history.map((h, i) => <li key={i}><span>{labels[h.action] || "Atualização"}{h.details.plan ? ` · ${planLabel(h.details.plan)}` : ""}</span><time dateTime={h.created_at}>{adminDate(h.created_at)}</time></li>)}</ol> : <p className={s.empty}>Nenhuma mudança registrada.</p>}<Pager total={data.history_total} params={query} path={`/daniel/olimbo@@/decpro22/empresas/${id}`}/></section></>; }
