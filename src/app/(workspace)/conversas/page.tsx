import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ConversationList } from "@/components/marketplace/conversations";
import type { Search } from "@/lib/marketplace/data";
export default async function ProviderInbox({searchParams}:{searchParams:Promise<Search>}){const w=await requireActiveWorkspace();return <WorkspaceShell workspace={w} title="Conversas" description="Atenda clientes que descobriram seu perfil público."><ConversationList supabase={w.supabase} search={await searchParams} path="/conversas" client={false}/></WorkspaceShell>;}
