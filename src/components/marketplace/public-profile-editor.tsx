"use client";
import {useId,useRef,useState,type ReactNode,type KeyboardEvent} from "react";
import Link from "next/link";
import type {Provider} from "@/lib/marketplace/data";
import {ProfileHeading,ProfileCardHeading} from "./profile-heading";
import {ProfileFields,type Schedule} from "./profile-fields";
import {ProfileMedia,type ProfilePhoto} from "./profile-media";
import s from "./profile-editor.module.css";
const tabs=["Apresentação e serviços","Equipe e contatos","Fotos e portfólio","Confiança e verificação","Parcerias"];
export function PublicProfileEditor({provider,schedule,categories,areas,photos,avatarUrl,coverUrl,heading=true,team,trust,services,portfolioPager}:{provider:Provider|null;schedule?:Schedule|null;categories:{id:string;name:string}[];areas:{city:string;state:string}[];photos:ProfilePhoto[];avatarUrl:string|null;coverUrl:string|null;heading?:boolean;team?:ReactNode;trust?:ReactNode;services?:ReactNode;portfolioPager?:ReactNode}){
 const [selected,setSelected]=useState(0),id=useId(),buttons=useRef<(HTMLButtonElement|null)[]>([]);
 function keys(event:KeyboardEvent,index:number){let next=index;if(event.key==="ArrowRight")next=(index+1)%tabs.length;else if(event.key==="ArrowLeft")next=(index+tabs.length-1)%tabs.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=tabs.length-1;else return;event.preventDefault();setSelected(next);buttons.current[next]?.focus();}
 return <div className={s.editor} data-public-profile>
  {heading&&<ProfileHeading/>}
  {provider?.id&&<div className={s.editorHeader}><Link className={s.preview} href={`/profissional/navegar/${provider.id}`} target="_blank" rel="noopener noreferrer">Prévia do perfil ↗</Link></div>}
  <div className={s.tabsRow}><div className={s.tabs} role="tablist" aria-label="Seções do perfil público">{tabs.map((label,index)=><button ref={button=>{buttons.current[index]=button;}} key={label} type="button" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={selected===index} tabIndex={selected===index?0:-1} onClick={()=>setSelected(index)} onKeyDown={event=>keys(event,index)}>{label}</button>)}</div></div>
  <section role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={selected!==0}><ProfileFields provider={provider} schedule={schedule} categories={categories} areas={areas}/>{services}</section>
  <section className={s.secondary} role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={selected!==1}>{team||<p>Salve seu perfil para configurar sua equipe e contatos públicos.</p>}</section>
  <section className={s.secondary} role="tabpanel" id={`${id}-panel-2`} aria-labelledby={`${id}-tab-2`} hidden={selected!==2}><div className={s.portfolioPanel}><p className={s.note}>As fotos são publicadas separadamente. Use as opções de cada imagem para editar a legenda, a ordem e a capa.</p><ProfileMedia id={provider?.id} photos={photos} avatarUrl={avatarUrl} coverUrl={coverUrl} detailed/>{portfolioPager&&<div className={s.portfolioPager}>{portfolioPager}</div>}</div></section>
  <section className={s.secondary} role="tabpanel" id={`${id}-panel-3`} aria-labelledby={`${id}-tab-3`} hidden={selected!==3}>{trust||<p>Salve seu perfil para configurar a agenda, verificação e avaliações.</p>}</section>
  <section className={s.secondary} role="tabpanel" id={`${id}-panel-4`} aria-labelledby={`${id}-tab-4`} hidden={selected!==4}><div className={s.card}><ProfileCardHeading icon="clients" title="Parcerias" description="Boas conexões ampliam as possibilidades do seu trabalho."/><p>As parcerias são publicadas após o aceite dos dois profissionais.</p><Link className={s.goldButton} href="/profissional/parcerias">Solicitações e meus parceiros →</Link></div></section>
 </div>;
}
