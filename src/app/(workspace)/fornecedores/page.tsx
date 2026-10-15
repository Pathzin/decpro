import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace();
  return <WorkspaceShell workspace={workspace} title="Fornecedores" description="Uma rede de parceiros para dar vida às suas ideias."><Collection workspace={workspace} resource="suppliers" search={await searchParams} hideHeading /><details className="progressive-section"><summary>Solicitações de orçamento</summary><Collection workspace={workspace} resource="supplier_requests" search={await searchParams} /></details></WorkspaceShell>;
}
