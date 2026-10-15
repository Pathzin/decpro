import {providerIdentity} from "@/lib/marketplace/provider-access";
import type {Search} from "@/lib/marketplace/data";
import {PlanningEvents} from "@/components/planning/panels";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await providerIdentity();return <PlanningEvents supabase={w.supabase} base="/profissional/planejamento" search={await searchParams}/>;}
