"use server";
import {randomUUID} from 'node:crypto';import {cookies} from 'next/headers';import {revalidatePath} from 'next/cache';import {requireIdentity} from '@/lib/auth';import {anonymousClient} from '@/lib/public-data';import {optimizeImage} from '@/lib/workspace/images';import type {FormState} from '@/components/action-form';
const v=(f:FormData,k:string)=>String(f.get(k)||'').trim();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,slugPattern=/^[a-z0-9]+(-[a-z0-9]+)*$/;
function refresh(){revalidatePath('/eventos','layout');revalidatePath('/cliente','layout');}
/** Host form → validated gift fields. Returns an error message instead of throwing. */
function giftData(f:FormData):{data?:Record<string,string|boolean>;error?:string}{
 const title=v(f,'title'),description=v(f,'description'),store=v(f,'store_url'),price=v(f,'price').replace(/\s|R\$/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'),quantity=v(f,'quantity')||'1';
 if(!title||title.length>160)return{error:'Informe o nome do presente (até 160 caracteres).'};
 if(description.length>600)return{error:'A descrição pode ter até 600 caracteres.'};
 if(store){try{const url=new URL(store);if(url.protocol!=='https:'||store.length>600)throw Error();}catch{return{error:'Use um link de loja completo, começando com https://'};}}
 if(price&&!/^\d{1,7}(\.\d{1,2})?$/.test(price))return{error:'Informe o preço em reais, por exemplo 249,90.'};
 if(!/^\d{1,2}$/.test(quantity)||+quantity<1||+quantity>50)return{error:'A quantidade vai de 1 a 50.'};
 return{data:{title,description,store_url:store,price,quantity,remove_image:f.get('remove_image')==='on'}};
}
async function uploadGiftImage(w:Awaited<ReturnType<typeof requireIdentity>>,event:string,file:File){
 const{data:site,error}=await w.supabase.from('event_sites').select('id,organization_id').eq('event_id',event).single();if(error||!site)throw Error('site');
 const{data:allowed}=await w.supabase.rpc('decpro_take_site_upload',{p_event:event});if(!allowed)throw Error('limit');
 const path=`${site.organization_id}/${site.id}/${randomUUID()}.optimized.webp`,thumb=path.replace('.optimized.webp','.thumb.webp');
 const image=await optimizeImage(new Uint8Array(await file.arrayBuffer()),file.type);
 for(const[p,bytes]of[[path,image.original],[thumb,image.thumbnail]]as const){const{error}=await w.supabase.storage.from('decpro-event-sites').upload(p,bytes,{contentType:'image/webp',upsert:false});if(error){await w.supabase.storage.from('decpro-event-sites').remove([path,thumb]);throw Error('upload');}}
 return path;
}
async function removeImage(w:Awaited<ReturnType<typeof requireIdentity>>,path?:string|null){if(path)await w.supabase.storage.from('decpro-event-sites').remove([path,path.replace('.optimized.webp','.thumb.webp')]);}

export async function saveGift(_:FormState,f:FormData):Promise<FormState>{
 const w=await requireIdentity(),event=v(f,'event'),id=v(f,'id'),file=f.get('image');
 if(!uuid.test(event)||(id&&!uuid.test(id)))return{error:'Presente indisponível.'};
 const{data,error:invalid}=giftData(f);if(!data)return{error:invalid};
 let image:string|null=null;
 if(file instanceof File&&file.size){if(file.size>3*1024*1024)return{error:'Escolha uma foto JPG, PNG ou WebP de até 3 MB.'};try{image=await uploadGiftImage(w,event,file);}catch(e){return{error:(e as Error).message==='site'?'Salve o site antes de criar a lista de presentes.':'Não foi possível enviar a foto. Tente novamente.'};}}
 const{data:result,error}=await w.supabase.rpc('decpro_save_event_gift',{p_event:event,p_id:id||null,p_data:{...data,image_path:image||''}});
 if(error){await removeImage(w,image);return{error:/Quantity/.test(error.message)?'A quantidade não pode ficar abaixo do que os convidados já reservaram.':/limit/.test(error.message)?'A lista aceita até 200 presentes.':'Não foi possível salvar o presente. Confira os campos.'};}
 await removeImage(w,(result as {removed_image?:string|null})?.removed_image);
 refresh();return{success:id?'Presente atualizado.':'Presente adicionado à lista.'};
}
export async function deleteGift(_:FormState,f:FormData):Promise<FormState>{
 const w=await requireIdentity(),event=v(f,'event'),id=v(f,'id');if(!uuid.test(event)||!uuid.test(id))return{error:'Presente indisponível.'};
 const{data,error}=await w.supabase.rpc('decpro_delete_event_gift',{p_event:event,p_id:id});if(error)return{error:'Não foi possível remover o presente.'};
 await removeImage(w,data as string|null);refresh();return{success:'Presente removido.'};
}
/** Guest reservation. The invitation token comes only from the httpOnly cookie. */
export async function reserveGift(_:FormState,f:FormData):Promise<FormState>{
 const slug=v(f,'slug'),gift=v(f,'gift'),reserve=f.get('reserve')==='yes';
 if(!slugPattern.test(slug)||slug.length>80||!uuid.test(gift))return{error:'Presente indisponível.'};
 const token=(await cookies()).get(`decpro-invite-${slug}`)?.value;if(!token)return{error:'Abra o link individual do seu convite para escolher um presente.'};
 const{data,error}=await anonymousClient(slug,token).rpc('decpro_public_reserve_gift',{p_slug:slug,p_token:token,p_gift:gift,p_reserve:reserve});
 const result=data as {ok?:boolean;reason?:string}|null;
 if(error||!result?.ok)return{error:result?.reason==='unavailable'?'Outro convidado acabou de escolher este presente.':result?.reason==='limit'?'Muitas tentativas. Aguarde um minuto.':'Não foi possível registrar sua escolha. Abra novamente o link do convite.'};
 revalidatePath(`/e/${slug}`);return{success:reserve?'Presente reservado. Obrigado!':'Reserva desfeita. O presente voltou a ficar disponível.'};
}
