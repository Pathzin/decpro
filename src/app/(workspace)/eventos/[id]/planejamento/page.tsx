import Link from "next/link";
import {notFound} from "next/navigation";
import {requireActiveWorkspace} from "@/lib/workspace/access";
import {getRecord} from "@/lib/workspace/queries";
import {WorkspaceShell} from "@/components/workspace/shell";
import {Planner} from "@/components/planning/planner";
import type {Search} from "@/lib/marketplace/data";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await requireActiveWorkspace(),{id}=await params,row=await getRecord(w,"events",id);if(row.is_draft)notFound();return <WorkspaceShell workspace={w} title="Planejamento do evento" description="Prazos, pessoas e detalhes em um só lugar."><Link className="back-link" href={`/eventos/${id}`}>← Voltar ao evento</Link><Planner supabase={w.supabase} eventId={id} base={`/eventos/${id}/planejamento`} search={await searchParams} userId={w.user.id} role="staff"/></WorkspaceShell>;}
