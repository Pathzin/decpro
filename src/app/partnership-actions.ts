"use server";
import { demoMutationError } from "@/lib/marketplace/demo";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {providerIdentity} from "@/lib/marketplace/provider-access";
import {rpc} from "@/lib/marketplace/data";
import {revalidatePath} from "next/cache";
import type {FormState} from "@/components/action-form";
export async function requestPartnership(_state:FormState,form:FormData):Promise<FormState>{const demoError=demoMutationError(form);if(demoError)return demoError;
 const w=await managedProvider();if(!w.provider)return {error:"Publique seu perfil antes de solicitar uma parceria."};
 try{await rpc(w.supabase,"decpro_request_partnership",{p_provider:w.provider.id,p_partner:String(form.get("partner_id")||"")});}catch{return {error:"Não foi possível solicitar. Confira se já existe uma solicitação ou parceria."};}
 revalidatePath("/profissional","layout");return {success:"Solicitação enviada. A parceria será publicada após o aceite."};
}
export async function respondPartnership(_state:FormState,form:FormData):Promise<FormState>{const demoError=demoMutationError(form);if(demoError)return demoError;
 const w=await providerIdentity();try{await rpc(w.supabase,"decpro_respond_partnership",{p_request:String(form.get("request_id")||""),p_status:String(form.get("status")||"")});}catch{return {error:"Não foi possível atualizar esta solicitação."};}
 revalidatePath("/profissional","layout");revalidatePath("/cliente","layout");return {success:"Parceria atualizada."};
}
