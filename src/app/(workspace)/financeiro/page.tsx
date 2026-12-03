import { requireManagerWorkspace } from "@/lib/workspace/access";
import { financialTotals } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
import { FinancialSummary } from "@/components/workspace/financial-summary";
import { receivables } from "@/lib/contracts/data";
import { ReceivablesSummary } from "@/components/contracts/receivables";
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const workspace = await requireManagerWorkspace();
  const [rows,receipts] = await Promise.all([financialTotals(workspace),receivables(workspace.supabase,workspace.organization.id)]);
  return <WorkspaceShell workspace={workspace} title="Financeiro" description="Clareza sobre os valores da sua operação."><section className="detail-section"><h2>Seus lançamentos</h2><p className="subtle-note">Receitas e despesas que você registra aqui no Financeiro.</p><FinancialSummary totals={rows} /></section><ReceivablesSummary data={receipts}/><Collection workspace={workspace} resource="transactions" search={await searchParams} hideHeading /></WorkspaceShell>;
}
