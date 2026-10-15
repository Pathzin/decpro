import {providerIdentity} from "@/lib/marketplace/provider-access";
import {ContractList} from "@/components/marketplace/contracts";
import type {Search} from "@/lib/marketplace/data";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await providerIdentity();return <ContractList supabase={w.supabase} search={await searchParams} client={false} path="/profissional/contratos"/>;}
