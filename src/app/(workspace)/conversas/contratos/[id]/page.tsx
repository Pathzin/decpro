import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ContractDetail } from "@/components/marketplace/contracts";
import type { Search } from "@/lib/marketplace/data";
export default async function ProviderContract({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await requireActiveWorkspace(),{id}=await params;return <WorkspaceShell workspace={w} title="Contrato" description="Parcelas e confirmação dos pagamentos recebidos."><ContractDetail supabase={w.supabase} id={id} search={await searchParams} client={false} path={`/conversas/contratos/${id}`}/></WorkspaceShell>;}
