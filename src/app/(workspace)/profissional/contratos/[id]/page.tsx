import { providerIdentity } from "@/lib/marketplace/provider-access";

import { ContractDetail } from "@/components/marketplace/contracts";
import type { Search } from "@/lib/marketplace/data";
export default async function ProviderContract({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await providerIdentity(),{id}=await params;return <><ContractDetail supabase={w.supabase} id={id} search={await searchParams} client={false} path={`/profissional/contratos/${id}`}/></>;}
