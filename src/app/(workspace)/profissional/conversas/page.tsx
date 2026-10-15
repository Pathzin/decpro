import { providerIdentity } from "@/lib/marketplace/provider-access";
import { ConversationList } from "@/components/marketplace/conversations";
import { PortalHeading } from "@/components/marketplace/providers";
import type { Search } from "@/lib/marketplace/data";
export default async function ProfessionalInbox({searchParams}:{searchParams:Promise<Search>}){const w=await providerIdentity();return <><PortalHeading title="Conversas" description="Atendimento aos clientes do seu perfil profissional."/><ConversationList supabase={w.supabase} search={await searchParams} path="/profissional/conversas" client={false}/></>;}
