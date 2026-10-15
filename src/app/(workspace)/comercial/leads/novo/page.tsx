import { randomUUID } from "node:crypto";
import { commercialOptions,leadDetail } from "@/lib/commercial/data";
import { searchRelations,getRecord } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import { CommercialNav } from "@/components/commercial/navigation";
import { LeadEditor } from "@/components/commercial/lead-editor";
export default async function Page({searchParams}:{searchParams:Promise<{editar?:string;cliente?:string}>}){const search=await searchParams,{workspace,options,members}=await commercialOptions(),detail=search.editar?(await leadDetail(search.editar)).data:null;const c=search.cliente?await getRecord(workspace,"clients",search.cliente):detail?.client;const client:Record<string,string|boolean>=c?{id:c.id,full_name:String(c.full_name||""),email:String(c.email||""),connected:!!c.linked_user_id}:{};const events=await searchRelations(workspace,"events");return <WorkspaceShell workspace={workspace} title={detail?"Editar lead":"Novo lead"} description="O primeiro contato já é uma oportunidade. A conta da cliente é opcional."><CommercialNav active="leads"/><LeadEditor options={options} members={members} events={events} requestId={randomUUID()} initial={detail?.lead} client={client}/></WorkspaceShell>;}
