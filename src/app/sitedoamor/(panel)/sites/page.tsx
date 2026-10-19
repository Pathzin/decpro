import {MessageSoundPreference} from "@/components/marketplace/message-inbox-live";
import {adminIdentity} from "@/lib/admin-data";
import {SupportQueue} from "@/components/event-sites/support";
export default async function Page({searchParams}:{searchParams:Promise<{page?:string}>}){const w=await adminIdentity(),s=await searchParams;return <><h1>Sites do evento</h1><p>Atendimento oficial DecPro. Conversas privadas com profissionais permanecem restritas aos participantes.</p><MessageSoundPreference/><SupportQueue supabase={w.supabase} admin page={Math.max(1,Number(s.page)||1)}/></>;}
