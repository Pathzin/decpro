import { adminMetrics, companies, currency, type AdminParams } from "@/lib/admin-data";
import { AdminHeading, CompaniesCard } from "@/components/admin/admin-collection";
import { Kpis, PlanChart } from "@/components/admin/admin-reports";
import { PaymentHistory } from "@/components/admin/payment-history";
export default async function FinancePage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { const params = await searchParams; const [metrics, data] = await Promise.all([adminMetrics(), companies({ ...params, payment: params.payment || "paid" })]); return <><AdminHeading title="Financeiro" description="Assinaturas do DecPro e pagamentos confirmados manualmente."/><Kpis items={[["Aguardando pagamento", metrics.awaiting_payment], ["Pagamentos confirmados", metrics.paid], ["Receita confirmada", currency(metrics.revenue)], ["Aguardando liberação", metrics.ready]]}/><PlanChart metrics={metrics}/><CompaniesCard {...data} params={{ ...params, payment: params.payment || "paid" }} path="/daniel/olimbo@@/decpro22/financeiro" financial/><PaymentHistory params={params}/></>; }
