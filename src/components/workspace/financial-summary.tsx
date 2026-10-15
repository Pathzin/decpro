import type { FinancialTotals } from "@/lib/workspace/queries";
import { money, type Row } from "@/lib/workspace/catalog";
export function FinancialSummary({ rows = [], totals }: { rows?: Row[]; totals?: FinancialTotals }) {
  const valid = rows.filter(row => row.status !== "cancelado");
  const sum = (kind: string, status?: string) => valid.filter(row => row.kind === kind && (!status || row.status === status)).reduce((total, row) => total + Number(row.amount), 0);
  const revenues = Number(totals?.revenues ?? sum("receita")), expenses = Number(totals?.expenses ?? sum("despesa")), received = Number(totals?.received ?? sum("receita", "pago"));
  const pending = totals ? Number(totals.pending) : valid.filter(row => row.status !== "pago").reduce((total, row) => total + Number(row.amount), 0);
  return <dl className="financial-summary">{[["Receitas previstas", revenues], ["Despesas previstas", expenses], ["Recebido", received], ["Pendente (receitas + despesas)", pending], ["Resultado estimado", revenues - expenses]].map(([name, value]) => <div key={String(name)}><dt>{name}</dt><dd>{money(value)}</dd></div>)}</dl>;
}
