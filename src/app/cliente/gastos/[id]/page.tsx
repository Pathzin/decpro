import { clientIdentity,type Search } from "@/lib/marketplace/data";
import { ContractDetail } from "@/components/marketplace/contracts";
import Link from "next/link";
import { SharePlanning } from "@/components/marketplace/share-planning";
import { PortalHeading } from "@/components/marketplace/providers";
export default async function ContractPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await clientIdentity();const {id}=await params;return <><PortalHeading title="Seu contrato" description="Cada acordo e pagamento do seu evento, com clareza."/><Link href="/cliente/gastos">← Voltar aos seus gastos</Link><ContractDetail supabase={w.supabase} id={id} search={await searchParams} path={`/cliente/gastos/${id}`}/><SharePlanning supabase={w.supabase} id={id}/></>;}
