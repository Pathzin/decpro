"use client";
import { rebrand } from "@/lib/brand";
import { useState,useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClientIntake } from "@/components/events/client-intake";
import { RelationSelect } from "@/components/workspace/relation-select";
import { saveCommercialLead } from "@/app/comercial/actions";
import type { IntakeOption } from "@/lib/events/intake";
import type { Row } from "@/lib/workspace/catalog";
import type { Lead,Member } from "@/lib/commercial/types";
import s from "./commercial.module.css";
import w from "@/components/events/wizard.module.css";
export function LeadEditor({options,members,events,requestId,initial,client={}}:{options:IntakeOption[];members:Member[];events:Row[];requestId:string;initial?:Lead;client?:Record<string,string|boolean>}){
 const router=useRouter(),[person,setPerson]=useState(client),[data,setData]=useState<Record<string,string>>(()=>({title:initial?.title||"",source:rebrand(initial?.source)||"",stage:initial?.stage||"novo_lead",assigned_to:initial?.assigned_to||"",estimated_value:initial?.estimated_value===null||initial?.estimated_value===undefined?"":String(initial.estimated_value),event_date:initial?.event_date||"",city:initial?.city||"",notes:initial?.notes||"",next_contact:initial?.next_contact?new Date(initial.next_contact).toLocaleString("sv-SE",{timeZone:"America/Sao_Paulo"}).replace(" ","T").slice(0,16):"",priority:initial?.priority||"",lost_reason:initial?.lost_reason||"",event_id:initial?.event_id||""})),[error,setError]=useState(""),[pending,start]=useTransition();
 const change=(name:string,value:string)=>setData(current=>({...current,[name]:value}));
 const save=()=>start(async()=>{const result=await saveCommercialLead({...data,client:person,request_id:requestId,next_contact:data.next_contact?data.next_contact+":00-03:00":""},initial?.id||null);if(result.error)setError(result.error);else router.push(`/comercial/leads/${result.id}`);});
 return <section className={w.panel}><h2>{initial?"Atualizar atendimento":"Uma nova oportunidade"}</h2><ClientIntake value={person} onChange={setPerson}/><div className={s.grid}>
 <label>Título<input value={data.title} onChange={event=>change("title",event.target.value)} maxLength={500}/></label><label>Evento (opcional)<RelationSelect resource="events" name="event_id" label="Evento" value={data.event_id} initial={events} onChange={id=>change("event_id",id)}/></label>
 {[["source","source","Origem"],["stage","stage","Estágio"]].map(([name,kind,label])=><label key={name}>{label}<select value={data[name]} onChange={event=>change(name,event.target.value)}><option value="">Não informado</option>{options.filter(option=>option.kind===kind).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>)}
 <label>Responsável<select value={data.assigned_to} onChange={event=>change("assigned_to",event.target.value)}><option value="">Não atribuído</option>{members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label>Prioridade<select value={data.priority} onChange={event=>change("priority",event.target.value)}><option value="">Não informada</option>{["baixa","normal","alta"].map(value=><option key={value}>{value}</option>)}</select></label>
 {[["estimated_value","Valor estimado (R$)","number"],["event_date","Data provável do evento","date"],["city","Cidade","text"],["next_contact","Próximo contato","datetime-local"]].map(([name,label,type])=><label key={name}>{label}<input type={type} value={data[name]} onChange={event=>change(name,event.target.value)} min={type==="number"?0:undefined} step={type==="number"?"0.01":undefined} maxLength={500}/></label>)}
 <label>Observações<textarea value={data.notes} onChange={event=>change("notes",event.target.value)} rows={3} maxLength={4000}/></label>{data.stage==="perdido"&&<label>Motivo da perda<input value={data.lost_reason} onChange={event=>change("lost_reason",event.target.value)} maxLength={500}/></label>}</div>{error&&<p role="alert" className="form-error">{error}</p>}<div className={s.actions}><button type="button" onClick={save} disabled={pending} className="primary-button">{pending?"Salvando…":"Salvar lead"}</button></div></section>;
}
