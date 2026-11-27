import Link from "next/link";
import { adminRpc, adminDate, pageNumber, type AdminParams } from "@/lib/admin-data";
import { planLabel } from "@/lib/plans";
import { Pager } from "./admin-collection";
import s from "./admin.module.css";
export async function PaymentHistory({ params }: {
    params: AdminParams;
}) { const query = { ...params, page: params.history_page || "1" }; const data = await adminRpc<{
    total: number;
    rows: {
        id: string;
        organization_id: string | null;
        name: string | null;
        plan: string | null;
        created_at: string;
    }[];
}>("decpro_admin_payment_history", { p_page: pageNumber(query) }); return <section className={s.card}><h2>Histórico de confirmações</h2><p className={s.muted}>Confirmações registradas desde a implantação do painel.</p>{data.rows.length ? <ul className={s.history}>{data.rows.map(r => <li key={r.id}>{r.organization_id ? <Link href={`/daniel/olimbo@@/decpro22/empresas/${r.organization_id}#historico`}>{r.name || "Empresa removida"}</Link> : <span>Empresa removida</span>}<span>{planLabel(r.plan)}</span><time dateTime={r.created_at}>{adminDate(r.created_at)}</time></li>)}</ul> : <p className={s.empty}>Nenhuma confirmação registrada neste histórico.</p>}<Pager total={data.total} params={params} path="/daniel/olimbo@@/decpro22/financeiro" pageKey="history_page"/></section>; }
