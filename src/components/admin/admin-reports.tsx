import { planLabel } from "@/lib/plans";
import type { Metrics } from "@/lib/admin-data";
import s from "./admin.module.css";
export function Kpis({ items }: {
    items: [
        string,
        string | number
    ][];
}) { return <div className={s.kpis}>{items.map(([label, v]) => <div className={s.kpi} key={label}><p>{label}</p><strong>{v}</strong></div>)}</div>; }
export function PlanChart({ metrics }: {
    metrics: Metrics;
}) { const max = Math.max(1, ...metrics.plans.map(p => p.count)); return <section className={s.card}><h2>Distribuição por plano</h2>{metrics.plans.map(p => <div className={s.chartRow} key={p.plan}><span>{planLabel(p.plan)}</span><span className={s.bar} aria-hidden="true"><i style={{ width: `${p.count / max * 100}%` }}/></span><strong>{p.count}</strong></div>)}</section>; }
export function GrowthChart({ metrics }: {
    metrics: Metrics;
}) { const max = Math.max(1, ...metrics.growth.map(p => p.companies)); return <section className={s.card}><h2>Cadastros por mês</h2><p className={s.muted}>Até 24 meses do período selecionado.</p>{metrics.growth.map(p => <div className={s.chartRow} key={p.month}><span>{p.month.split("-").reverse().join("/")}</span><span className={s.bar} aria-hidden="true"><i style={{ width: `${p.companies / max * 100}%` }}/></span><strong>{p.companies}</strong></div>)}</section>; }
