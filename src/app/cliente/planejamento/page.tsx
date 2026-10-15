import {clientIdentity,type Search} from "@/lib/marketplace/data";
import {PlanningEvents,Reminders} from "@/components/planning/panels";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await clientIdentity(),search=await searchParams;return <><PlanningEvents supabase={w.supabase} base="/cliente/planejamento" search={search}/><Reminders supabase={w.supabase} client search={search}/></>;}
