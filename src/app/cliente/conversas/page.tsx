import Link from "next/link";
import {SiteSupportBadge} from "@/components/marketplace/message-inbox-live";
import { clientIdentity,type Search } from "@/lib/marketplace/data";
import { ConversationList } from "@/components/marketplace/conversations";
import { PortalHeading } from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";
export default async function ConversationsPage({searchParams}:{searchParams:Promise<Search>}){const w=await clientIdentity();return <><PortalHeading title="Suas conversas" description="Combine os detalhes diretamente com cada profissional."/><p className={s.supportLink}><span>Quer um convite personalizado feito pela equipe Romam?</span><Link href="/cliente/sites#equipe">Abrir um pedido <SiteSupportBadge/></Link></p><ConversationList supabase={w.supabase} search={await searchParams} path="/cliente/conversas"/></>;}
