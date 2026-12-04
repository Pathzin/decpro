import { rpc } from "@/lib/marketplace/data";
import { clientIdentity } from "@/lib/marketplace/data";
import { messagePage } from "@/app/conversation-actions";
import { ChatWindow } from "@/components/marketplace/chat-window";
export default async function ConversationPage({params}:{params:Promise<{id:string}>}){const w=await clientIdentity(),{id}=await params;const contact=await rpc<{company_name:string;full_name:string}>(w.supabase,"decpro_conversation_detail",{p_id:id});return <ChatWindow key={id} id={id} userId={w.user.id} side={null} name={contact.company_name} initial={(await messagePage(id)).reverse()}/>;}
