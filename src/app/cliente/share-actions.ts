"use server";
import { demoMutationError } from "@/lib/marketplace/demo";
import { revalidatePath } from "next/cache";
import { clientIdentity,rpc } from "@/lib/marketplace/data";
import type { FormState } from "@/components/action-form";
/** The client decides whether the contracted professional sees guests, tables and gifts of the client's event. */
export async function sharePlanning(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await clientIdentity(),id=String(f.get("contract_id")||"");if(!/^[0-9a-f-]{36}$/i.test(id))return {error:"Contrato inválido."};const share=f.get("share")==="yes";try{await rpc(w.supabase,"decpro_client_share_planning",{p_contract:id,p_share:share});}catch{return {error:"Não foi possível salvar. Tente novamente."};}revalidatePath("/cliente","layout");return {success:share?"Lista compartilhada com o profissional.":"Lista deixou de ser compartilhada."};}
/** The client names which of their events the contracted professional may organize. */
export async function linkContractEvent(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await clientIdentity(),id=String(f.get("contract_id")||""),event=String(f.get("event_id")||"");if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[0-9a-f-]{36}$/i.test(event))return {error:"Escolha um evento."};try{await rpc(w.supabase,"decpro_client_contract_event",{p_contract:id,p_event:event});}catch{return {error:"Não foi possível vincular o evento. Tente novamente."};}revalidatePath("/cliente","layout");return {success:"Evento vinculado ao contrato."};}
