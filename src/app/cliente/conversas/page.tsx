import { clientIdentity,type Search } from "@/lib/marketplace/data";
import { ConversationList } from "@/components/marketplace/conversations";
import { PortalHeading } from "@/components/marketplace/providers";
export default async function ConversationsPage({searchParams}:{searchParams:Promise<Search>}){const w=await clientIdentity();return <><PortalHeading title="Suas conversas" description="Combine os detalhes diretamente com cada profissional."/><ConversationList supabase={w.supabase} search={await searchParams} path="/cliente/conversas"/></>;}
