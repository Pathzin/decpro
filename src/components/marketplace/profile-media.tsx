"use client";
/* eslint-disable @next/next/no-img-element -- private signed thumbnails and local file previews */
import {useActionState,useEffect,useRef,useState,useTransition} from "react";
import {uploadProviderImage,editProviderPortfolio,removeProviderImage} from "@/app/provider-actions";
import {PROFILE_UPLOAD_BYTES} from "@/lib/marketplace/profile-options";
import type {FormState} from "@/components/action-form";
import {Icon} from "@/components/icon";
import {ProfileCardHeading} from "./profile-heading";
import s from "./profile-editor.module.css";
export type ProfilePhoto={id:string;image_path:string;caption:string|null;url:string|null};
function PhotoUpload({id,kind,url}:{id?:string;kind:"avatar"|"portfolio"|"cover";url?:string|null}){
 const input=useRef<HTMLInputElement>(null),[preview,setPreview]=useState<string|null>(null),[validation,setValidation]=useState(""),busy=useRef(false);
 const [result,setResult]=useState<FormState>({}),[pending,start]=useTransition();
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 const isAvatar=kind==="avatar";
 return <form className={isAvatar?s.avatarForm:s.uploadForm} aria-busy={pending} onSubmit={event=>{event.preventDefault();if(busy.current)return;busy.current=true;const data=new FormData(event.currentTarget);start(async()=>{try{const response=await uploadProviderImage({},data);setResult(response);if(response.success){setPreview(null);if(input.current)input.current.value="";}}catch{setResult({error:"Não foi possível publicar a imagem. Tente novamente."});}finally{busy.current=false;}});}}>
  <input type="hidden" name="provider_id" value={id||""}/><input type="hidden" name="kind" value={kind}/>
  <input className="sr-only" tabIndex={-1} ref={input} type="file" name="image" accept="image/jpeg,image/png,image/webp" required aria-label={isAvatar?"Selecionar foto de perfil":kind==="cover"?"Selecionar capa":"Selecionar foto para o portfólio"} disabled={pending} onChange={event=>{const file=event.target.files?.[0];if(!file)return;setResult({});if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>PROFILE_UPLOAD_BYTES||!file.size){event.target.value="";setValidation("Escolha JPG, PNG ou WebP de até 5 MB.");setPreview(null);return;}setValidation("");setPreview(URL.createObjectURL(file));}}/>
  <button type="button" className={isAvatar?s.avatarUpload:s.portfolioAdd} disabled={pending} onClick={()=>input.current?.click()} aria-label={isAvatar?(url?"Trocar foto de perfil":"Adicionar foto de perfil"):kind==="cover"?"Adicionar capa":"Adicionar foto ao portfólio"}>
   {(preview||(isAvatar&&url))?<><img src={preview||url!} alt={preview?"Prévia da imagem selecionada":"Sua foto de perfil"} width={160} height={160}/><span className={s.changePhoto}><Icon name="camera"/>{preview?"Trocar seleção":"Trocar foto"}</span></>:<><span className={s.uploadIcon}>{isAvatar?<Icon name="camera"/>:"+"}</span><strong>Adicionar {kind==="cover"?"capa":"foto"}</strong><small>JPG, PNG ou WEBP</small><small>máx. 5 MB</small></>}
  </button>
  {preview&&<div className={s.uploadConfirm}>{kind==="portfolio"&&<p className={s.previewNote}>Prévia na proporção original, como a foto aparecerá no seu perfil público.</p>}{kind==="portfolio"&&<label>Legenda opcional<input name="caption" maxLength={200} placeholder="Conte sobre este trabalho"/></label>}<button type="submit" className={s.goldButton} disabled={pending}>{pending?"Enviando...":"Publicar foto"}</button><button type="button" disabled={pending} onClick={()=>{setPreview(null);if(input.current)input.current.value="";}}>Cancelar seleção</button></div>}
  {(validation||result.error)&&<p className={s.error} role="alert">{validation||result.error}</p>}{result.success&&!preview&&<p className={s.success} role="status">{result.success}</p>}
 </form>;
}
function PhotoItem({photo,id,remove}:{photo:ProfilePhoto;id:string;remove:(photo:ProfilePhoto)=>void}){
 const [caption,setCaption]=useState(photo.caption||""),[pending,start]=useTransition(),[feedback,setFeedback]=useState<FormState>({}),busy=useRef(false);
 function edit(move:number,cover=false){if(busy.current)return;busy.current=true;const data=new FormData();data.set("provider_id",id);data.set("image_id",photo.id);data.set("caption",caption);data.set("move",String(move));if(cover)data.set("cover","on");start(async()=>{try{setFeedback(await editProviderPortfolio({},data));}catch{setFeedback({error:"Não foi possível atualizar a foto."});}finally{busy.current=false;}});}
 return <article className={s.photo} aria-busy={pending}>
  <div className={s.photoImage}>{photo.url?<img src={photo.url} alt={photo.caption||"Trabalho do seu portfólio"} width={130} height={170} loading="lazy"/>:<span>Imagem indisponível</span>}<button className={s.removePhoto} type="button" aria-label={`Remover ${photo.caption||"foto do portfólio"}`} disabled={pending} onClick={()=>remove(photo)}>×</button></div>
  <details className={s.photoOptions}><summary aria-label={`Opções de ${photo.caption||"foto"}`}>Opções da foto <span aria-hidden="true">⌄</span></summary><div><label>Legenda<input maxLength={200} value={caption} onChange={event=>setCaption(event.target.value)}/></label><div className={s.photoMoves}><button type="button" disabled={pending} onClick={()=>edit(-1)} aria-label="Mover foto para a esquerda">←</button><button type="button" disabled={pending} onClick={()=>edit(1)} aria-label="Mover foto para a direita">→</button></div><button type="button" disabled={pending} onClick={()=>edit(0)}>Salvar legenda</button><button type="button" disabled={pending} onClick={()=>edit(0,true)}>Definir como capa</button></div></details>
  {feedback.error&&<p role="alert" className={s.error}>{feedback.error}</p>}{feedback.success&&<span role="status" className={s.success}>{feedback.success}</span>}
 </article>;
}
export function ProfileMedia({id,photos,avatarUrl,coverUrl,detailed}:{id?:string;photos:ProfilePhoto[];avatarUrl:string|null;coverUrl:string|null;detailed:boolean}){
 const dialog=useRef<HTMLDialogElement>(null),[target,setTarget]=useState<ProfilePhoto|null>(null),busy=useRef(false);
 const [result,action,pending]=useActionState(async(state:FormState,data:FormData)=>{try{const response=await removeProviderImage(state,data);if(response.success)dialog.current?.close();return response;}catch{return {error:"Não foi possível remover a imagem."};}finally{busy.current=false;}},{});
 useEffect(()=>{if(target)dialog.current?.showModal();},[target]);
 return <><div className={s.mediaGrid}>
  <section className={`${s.card} ${s.avatarCard}`}><ProfileCardHeading icon="clients" title="Foto de perfil" description="Utilize uma foto profissional ou a logomarca da sua empresa."/><PhotoUpload id={id} kind="avatar" url={avatarUrl}/></section>
  <section className={`${s.card} ${s.galleryCard}`}><div className={s.galleryHeading}><ProfileCardHeading icon="camera" title="Galeria de trabalhos" description="Adicione fotos dos seus melhores trabalhos. Elas aparecerão no seu perfil público."/>{photos.length>1&&<span className={s.reorderHint}>⠿ Use as setas para reordenar</span>}</div>{!photos.length&&<p className={s.galleryEmpty}>Galeria vazia. Seus melhores trabalhos começam aqui.</p>}<div className={s.gallery}>{photos.map(photo=>id&&<PhotoItem key={photo.id} photo={photo} id={id} remove={setTarget}/>)}<PhotoUpload id={id} kind="portfolio"/></div></section>
 </div>{detailed&&<section className={`${s.card} ${s.cover}`}><ProfileCardHeading icon="camera" title="Capa do perfil" description="Defina uma foto do portfólio como capa ou publique uma imagem separada."/>{coverUrl&&<img src={coverUrl} alt="Sua capa publicada" width={320} height={180}/>}<PhotoUpload id={id} kind="cover"/></section>}
 <dialog className={`ui-dialog ${s.removeDialog}`} ref={dialog} onClose={()=>setTarget(null)} aria-labelledby="profile-remove-title"><h2 id="profile-remove-title">Remover foto do portfólio?</h2><p>A foto deixará de aparecer no seu perfil público. Se ela for a capa, a capa também será removida.</p>{target&&<form action={action} aria-busy={pending} onSubmit={event=>{if(busy.current){event.preventDefault();return;}busy.current=true;}}><input type="hidden" name="provider_id" value={id||""}/><input type="hidden" name="image_id" value={target.id}/><label><input type="checkbox" name="confirm" value="yes" required/>Confirmo a remoção desta foto.</label>{result.error&&<p role="alert" className={s.error}>{result.error}</p>}<div><button type="button" disabled={pending} onClick={()=>dialog.current?.close()}>Cancelar</button><button type="submit" className={s.goldButton} disabled={pending}>{pending?"Removendo…":"Remover foto"}</button></div></form>}</dialog>
 </>;
}
