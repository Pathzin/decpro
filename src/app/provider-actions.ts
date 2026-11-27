"use server";
import { demoMutationError } from "@/lib/marketplace/demo";
import {parseServiceAreas,serviceAreaKey} from "@/lib/marketplace/service-areas";
import {PROFILE_UPLOAD_BYTES} from "@/lib/marketplace/profile-options";
import {phoneE164 as normalizePhone,validCity,moneyValue} from "@/lib/registration-fields";
import { providerIdentity } from "@/lib/marketplace/provider-access";
import { requireAdmin } from "@/lib/admin";
import { rpc } from "@/lib/marketplace/data";
import type { FormState } from "@/components/action-form";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { optimizeImage } from "@/lib/workspace/images";
import { randomUUID } from "node:crypto";
export async function findMarketplaceOptions(query:string,id:string,admin:boolean,owner:boolean){const w=admin?await requireAdmin():await providerIdentity();const data=await rpc<{id:string;label:string}[]>(w.supabase,owner?"decpro_provider_owner_options":"decpro_provider_partner_options",owner?{p_search:query.slice(0,100)}:{p_provider:id,p_search:query.slice(0,100)});return data;}
export async function removeProviderImage(_s:FormState,f:FormData):Promise<FormState>{const w=await providerContext(f);if(f.get("confirm")!=="yes")return {error:"Confirme a remoção da imagem."};try{const path=await rpc<string>(w.supabase,"decpro_remove_provider_image",{p_image:String(f.get("image_id"))});await w.supabase.storage.from("decpro-providers").remove([path,path.replace(".optimized.webp",".thumb.webp")]);}catch{return {error:"Não foi possível remover a imagem."};}revalidateProviderPages();return {success:"Imagem removida do portfólio."};}
// Every public profile mutation refreshes the same consumers on their next visit.
function revalidateProviderPages(){
 revalidatePath("/perfil-publico");
 revalidatePath("/profissional","layout");
 revalidatePath("/daniel/olimbo@@/decpro22","layout");
 revalidatePath("/cliente","layout");
 revalidatePath("/");
 revalidatePath("/buscar");
 revalidatePath("/p/[slug]","page");
 revalidatePath("/[category]/[region]","page");
}
async function providerContext(f:FormData){return f.get("admin")==="yes"?await requireAdmin():await providerIdentity();}
export async function saveProvider(_s:FormState,f:FormData):Promise<FormState>{const w=await providerContext(f);const organization="organization" in w?w.organization?.id||null:null;const fields=["owner_user_id","professional_name","company_name","category_id","description","experience_years","phone","whatsapp","city","state","opening_hours","starting_price","availability"];const p_data:Record<string,unknown>={};fields.forEach(k=>p_data[k]=String(f.get(k)||""));if(!validCity(String(p_data.city)))return {error:"Informe uma cidade válida."};for(const key of ["phone","whatsapp"]){const value=String(p_data[key]||"");if(value&&!normalizePhone(value))return {error:"Confira telefone e WhatsApp com DDD."};p_data[key]=value?normalizePhone(value):"";}p_data.state=String(p_data.state).trim().toUpperCase();if(p_data.starting_price)p_data.starting_price=String(moneyValue(String(p_data.starting_price)));const publishing=f.get("publication_action")==="publish"&&f.get("admin")!=="yes";p_data.active=publishing||f.get("active")==="on";const types=f.get("event_types_format")==="array"?f.getAll("event_types").map(String):String(f.get("event_types")||"").split(",").map(v=>v.trim()).filter(Boolean);if(types.length>20)return {error:"Selecione até 20 tipos de evento."};p_data.event_types=types;try{const baseKey=serviceAreaKey({city:String(p_data.city),state:String(p_data.state)});const areas=parseServiceAreas(f.get("areas")).filter(area=>serviceAreaKey(area)!==baseKey);if(areas.length>100)throw new Error();p_data.areas=areas;}catch{return {error:"Revise as regiões selecionadas: cidade e UF válidas, até 100 regiões."};}let savedId:string;try{savedId=await rpc<string>(w.supabase,f.get("admin")==="yes"?"decpro_save_provider":"decpro_save_publish_provider",{p_data,p_organization:organization,p_id:String(f.get("provider_id")||"")||null,...(f.get("admin")==="yes"?{}:{p_publish:publishing})});}catch(error){if(error instanceof Error&&error.message.startsWith("Já existe uma empresa"))return {error:error.message};if(error&&typeof error==="object"&&"message" in error&&typeof error.message==="string"&&error.message.startsWith("Para publicar seu perfil, complete: "))return {error:error.message};return {error:"Não foi possível salvar. Confira os campos, a categoria e as regiões."};}revalidateProviderPages();if(f.get("admin")==="yes"&&!f.get("provider_id"))redirect(`/daniel/olimbo@@/decpro22/providers/${savedId}`);return {success:publishing?"Perfil publicado. Elegível para a busca pública.":"Perfil salvo. Confira o status de publicação no editor."};}
export async function setPartner(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await providerContext(f);try{await rpc(w.supabase,"decpro_set_partner",{p_provider:String(f.get("provider_id")),p_partner:String(f.get("partner_id")),p_remove:f.get("remove")==="yes"});}catch{return {error:"Confira o parceiro e a permissão deste perfil."};}revalidateProviderPages();return {success:"Parceiros atualizados."};}
export async function uploadProviderImage(_s:FormState,f:FormData):Promise<FormState>{
 const w=await providerContext(f);let id=String(f.get("provider_id")||"");
 if(id&&!/^[0-9a-f-]{36}$/i.test(id))return {error:"Perfil inválido."};
 const file=f.get("image"),kind=String(f.get("kind"));
 if(!(file instanceof File)||!file.size||file.size>PROFILE_UPLOAD_BYTES||!["image/jpeg","image/png","image/webp"].includes(file.type))return {error:"Escolha JPG, PNG ou WebP de até 5 MB."};
 if(!["avatar","portfolio","cover"].includes(kind))return {error:"Tipo de imagem inválido."};
 let output:Awaited<ReturnType<typeof optimizeImage>>;
 try{output=await optimizeImage(new Uint8Array(await file.arrayBuffer()),file.type,PROFILE_UPLOAD_BYTES);}catch{return {error:"Não foi possível ler a imagem. Escolha um JPG, PNG ou WebP válido de até 5 MB."};}
 try{
  if(!id){
   const organization="organization" in w?w.organization?.id:null;
   if(!organization||f.get("admin")==="yes")return {error:"Não foi possível obter o perfil desta empresa."};
   id=await rpc<string>(w.supabase,"decpro_ensure_workspace_provider",{p_organization:organization});
  }
  const allowed=await rpc<boolean>(w.supabase,"decpro_take_provider_upload",{p_provider:id});
  if(!allowed)return {error:"Você não tem permissão para enviar fotos ou atingiu o limite temporário de uploads."};
 }catch{return {error:"Não foi possível preparar seu perfil para receber fotos. Tente novamente ou contate o suporte."};}
 const path=`${id}/${randomUUID()}.optimized.webp`,thumb=path.replace(".optimized.webp",".thumb.webp"),bucket=w.supabase.storage.from("decpro-providers");
 try{
  for(const [name,bytes] of [[path,output.original],[thumb,output.thumbnail]] as const){const {error}=await bucket.upload(name,bytes,{contentType:"image/webp",upsert:false});if(error)throw new Error();}
  await rpc(w.supabase,"decpro_save_provider_image",{p_provider:id,p_path:path,p_kind:kind,p_caption:String(f.get("caption")||"")});
 }catch{try{await bucket.remove([path,thumb]);}catch{/* Cleanup failure must not hide the upload error. */}return {error:"Não foi possível publicar a imagem. Confira o formato e a permissão do perfil."};}
 revalidateProviderPages();return {success:"Imagem publicada."};
}
export async function createContract(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await providerIdentity();try{await rpc(w.supabase,"decpro_create_contract",{p_conversation:String(f.get("conversation_id")),p_description:String(f.get("description")),p_total:Number(f.get("total")),p_deposit_type:String(f.get("deposit_type")),p_deposit_value:Number(f.get("deposit_value")),p_due:String(f.get("final_due_date")||"")||null,p_days_before:String(f.get("days_before")||"")?Number(f.get("days_before")):null});}catch{return {error:"Confira contrato, entrada e vencimento. O prazo relativo exige uma data de evento cadastrada."};}revalidatePath("/conversas","layout");revalidatePath("/profissional","layout");revalidatePath("/cliente","layout");return {success:"Proposta enviada. A cliente poderá confirmar a contratação em Gastos."};}
export async function confirmContractPayment(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await providerIdentity();if(f.get("confirm")!=="yes")return {error:"Confirme a conferência do pagamento."};try{await rpc(w.supabase,"decpro_confirm_contract_payment",{p_payment:String(f.get("payment_id")),p_confirm:f.get("reject")!=="yes"});}catch{return {error:"Não foi possível confirmar este pagamento."};}revalidatePath("/conversas","layout");revalidatePath("/profissional","layout");revalidatePath("/cliente","layout");return {success:"Pagamento atualizado."};}
export async function addInstallment(_s:FormState,f:FormData):Promise<FormState>{const demoError=demoMutationError(f);if(demoError)return demoError;const w=await providerIdentity();try{await rpc(w.supabase,"decpro_add_installment",{p_contract:String(f.get("contract_id")),p_amount:Number(f.get("amount")),p_due:String(f.get("due_date"))});}catch{return {error:"Confira o valor e o prazo. A soma das parcelas não pode exceder o contrato."};}revalidatePath("/conversas","layout");revalidatePath("/profissional","layout");return {success:"Parcela definida."};}

export async function saveProviderPresentation(_s:FormState,f:FormData):Promise<FormState>{const w=await providerContext(f);const data={team_about:String(f.get("team_about")||""),commercial_email:String(f.get("commercial_email")||""),public_address:String(f.get("public_address")||""),website:String(f.get("website")||""),public_email:f.get("public_email")==="on",address_visible:f.get("address_visible")==="on"};try{await rpc(w.supabase,"decpro_save_provider_presentation",{p_provider:String(f.get("provider_id")),p_data:data});}catch{return {error:"Confira os contatos, endereço e o website HTTPS."};}revalidateProviderPages();return {success:"Apresentação da equipe e contatos salvos."};}
export async function editProviderPortfolio(_s:FormState,f:FormData):Promise<FormState>{const w=await providerContext(f);try{await rpc(w.supabase,"decpro_edit_portfolio",{p_image:String(f.get("image_id")),p_caption:String(f.get("caption")||""),p_move:Number(f.get("move")||0),p_cover:f.get("cover")==="on"});}catch{return {error:"Não foi possível editar esta imagem."};}revalidateProviderPages();return {success:"Imagem atualizada."};}

export async function startProfessionalConversation(_state:FormState,form:FormData):Promise<FormState>{const w=await providerIdentity(),own=String(form.get("own_provider_id")),peer=String(form.get("peer_provider_id"));const {data,error}=await w.supabase.rpc("decpro_start_provider_conversation",{p_provider:own,p_peer:peer});if(error)return {error:"Não foi possível iniciar a conversa profissional."};revalidatePath("/conversas");revalidatePath("/profissional/conversas");redirect((w.organization?"/conversas/":"/profissional/conversas/")+data);}
