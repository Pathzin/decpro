import Link from "next/link";
import {providerIdentity} from "@/lib/marketplace/provider-access";
import type {Search} from "@/lib/marketplace/data";
import {Planner} from "@/components/planning/planner";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await providerIdentity(),{id}=await params;return <><Link className="back-link" href="/profissional/planejamento">← Eventos compartilhados</Link><Planner supabase={w.supabase} eventId={id} base={`/profissional/planejamento/${id}`} search={await searchParams} userId={w.user.id} role="provider"/></>;}
