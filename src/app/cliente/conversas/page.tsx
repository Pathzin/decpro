import Link from "next/link";
import {SiteSupportBadge} from "@/components/marketplace/message-inbox-live";
import { clientIdentity,type Search } from "@/lib/marketplace/data";
import { ConversationList } from "@/components/marketplace/conversations";
import { PortalHeading } from "@/components/marketplace/providers";
export default async function ConversationsPage({searchParams}:{searchParams:Promise<Search>}){const w=await clientIdentity();return <><PortalHeading title="Suas conversas" description="Combine os detalhes diretamente com cada profissional."/><Link className="outline-button" href="/cliente/sites">Atendimento DecPro · site do evento <SiteSupportBadge/></Link><ConversationList supabase={w.supabase} search={await searchParams} path="/cliente/conversas"/></>;}
