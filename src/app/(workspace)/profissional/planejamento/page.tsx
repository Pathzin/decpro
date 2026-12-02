import {providerIdentity} from "@/lib/marketplace/provider-access";
import type {Search} from "@/lib/marketplace/data";
import {PortalHeading} from "@/components/marketplace/providers";
import {PlanningEvents} from "@/components/planning/panels";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await providerIdentity();return <><PortalHeading title="Eventos e planejamento" description="Eventos em que você participa e suas tarefas."/><PlanningEvents supabase={w.supabase} base="/profissional/planejamento" search={await searchParams}/></>;}
