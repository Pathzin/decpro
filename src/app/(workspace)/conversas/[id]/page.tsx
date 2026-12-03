import { rpc } from "@/lib/marketplace/data";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ChatWindow } from "@/components/marketplace/chat-window";
import { providerSide } from "@/lib/chat-side";
import { messagePage } from "@/app/conversation-actions";
import { ContractList } from "@/components/marketplace/contracts";
import type { Search } from "@/lib/marketplace/data";
import Link from "next/link";
export default async function ProviderChat({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await requireActiveWorkspace(),{id}=await params;const contact=await rpc<{company_name:string;full_name:string;peer_provider_id?:string|null}>(w.supabase,"decpro_conversation_detail",{p_id:id});return <WorkspaceShell workspace={w} title={contact.full_name} description="Conversa privada e propostas para este evento."><ChatWindow key={id} id={id} userId={w.user.id} side={await providerSide(w.supabase,id)} name={contact.full_name} initial={(await messagePage(id)).reverse()}/>{!contact.peer_provider_id&&<Link className="outline-button" href="/comercial/propostas">Acompanhar orçamentos e propostas →</Link>}{!contact.peer_provider_id&&<ContractList supabase={w.supabase} search={await searchParams} conversation={id} client={false} path={`/conversas/${id}`}/>}</WorkspaceShell>;}
