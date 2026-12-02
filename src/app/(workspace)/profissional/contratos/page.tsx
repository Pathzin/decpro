import {providerIdentity} from "@/lib/marketplace/provider-access";
import {PortalHeading} from "@/components/marketplace/providers";
import {ContractList} from "@/components/marketplace/contracts";
import type {Search} from "@/lib/marketplace/data";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await providerIdentity();return <><PortalHeading title="Gastos e contratos" description="Contratos com clientes e parceiros."/><ContractList supabase={w.supabase} search={await searchParams} client={false} path="/profissional/contratos"/></>;}
