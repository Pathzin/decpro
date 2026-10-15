import Link from "next/link";
import {clientIdentity,type Search} from "@/lib/marketplace/data";
import {Planner} from "@/components/planning/planner";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await clientIdentity(),{id}=await params;return <><Link className="back-link" href="/cliente/planejamento">← Seus eventos</Link><Planner supabase={w.supabase} eventId={id} base={`/cliente/planejamento/${id}`} search={await searchParams} userId={w.user.id} role="client"/></>;}
