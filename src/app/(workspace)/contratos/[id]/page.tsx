import Link from "next/link";
import { managedContract } from "@/lib/contracts/data";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ContractDetail } from "@/components/marketplace/contracts";
import type { Search } from "@/lib/marketplace/data";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const {id}=await params,{workspace}=await managedContract(id);return <WorkspaceShell workspace={workspace} title="Contrato e recebimentos" description="Um registro completo do acordo e dos pagamentos conferidos."><Link href="/contratos">← Todos os contratos</Link><ContractDetail supabase={workspace.supabase} id={id} search={await searchParams} client={false} path={`/contratos/${id}`}/></WorkspaceShell>;}
