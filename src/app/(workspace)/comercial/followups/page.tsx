import {requireActiveWorkspace} from "@/lib/workspace/access";
import type {Search} from "@/lib/marketplace/data";
import {WorkspaceShell} from "@/components/workspace/shell";
import {CommercialNav} from "@/components/commercial/navigation";
import {Followups,Reminders,Rules,TemplateLibrary} from "@/components/planning/panels";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await requireActiveWorkspace(),search=await searchParams;return <WorkspaceShell workspace={w} title="Follow-ups e próximos passos" description="Contatos e lembretes para acompanhar com tranquilidade."><CommercialNav active="followups"/><Followups supabase={w.supabase} org={w.organization.id} search={search}/><Reminders supabase={w.supabase} org={w.organization.id} search={search}/><Rules supabase={w.supabase} org={w.organization.id}/><details className="progressive-section"><summary>Templates de planejamento</summary><TemplateLibrary supabase={w.supabase} org={w.organization.id} search={search}/></details></WorkspaceShell>;}
