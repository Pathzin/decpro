"use client";
import { rebrand } from "@/lib/brand";
import Link from "next/link";
import { useState,useTransition } from "react";
import { moveCommercialLead } from "@/app/comercial/actions";
import { money,day } from "@/lib/workspace/catalog";
import type { IntakeOption } from "@/lib/events/intake";
import type { Lead } from "@/lib/commercial/types";
import { CommercialPager } from "./navigation";
import s from "./commercial.module.css";
export function Pipeline({columns,stages,search}:{columns:{stage:string;rows:Lead[];total:number;page:number}[];stages:IntakeOption[];search:Record<string,string|string[]|undefined>}){
 const [selected,setSelected]=useState(stages[0]?.id||""),[error,setError]=useState(""),[pending,start]=useTransition();
 const move=(id:string,stage:string)=>{const reason=stage==="perdido"?window.prompt("Qual foi o motivo da perda?"):null;if(stage==="perdido"&&!reason)return;const form=new FormData();form.set("lead_id",id);form.set("stage",stage);if(reason)form.set("reason",reason);start(async()=>{const result=await moveCommercialLead({},form);setError(result.error||"");});};
 return <><label className={s.mobileStage}>Etapa do pipeline<select value={selected} onChange={event=>setSelected(event.target.value)}>{stages.map(stage=><option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></label>{error&&<p role="alert" className="form-error">{error}</p>}<p className={s.muted}>Arraste um card ou use seu seletor de estágio. As alterações são registradas no histórico.</p><div className={s.board}>{columns.map(column=><section className={s.column} key={column.stage} data-selected={selected===column.stage} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(!pending)move(event.dataTransfer.getData("text/plain"),column.stage);}}><h2>{stages.find(stage=>stage.id===column.stage)?.label}<span>{column.total}</span></h2>{column.rows.map(lead=><article className={s.leadCard} key={lead.id} draggable={!pending} onDragStart={event=>event.dataTransfer.setData("text/plain",lead.id)}><Link href={`/comercial/leads/${lead.id}`}>{lead.client_name||lead.title}</Link>{lead.client_name&&<p>{lead.title}</p>}{lead.event_type&&<p>{lead.event_type}</p>}{lead.event_date&&<p>{day(lead.event_date)}</p>}{lead.city&&<p>{lead.city}{lead.state?`, ${lead.state}`:""}</p>}{lead.estimated_value!==null&&<strong>{money(lead.estimated_value)}</strong>}{lead.source&&<p>{rebrand(lead.source)}</p>}<select value={lead.stage} onChange={event=>move(lead.id,event.target.value)} disabled={pending} aria-label={`Estágio de ${lead.title}`}>{stages.map(stage=><option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></article>)}{!column.rows.length&&<p className={s.empty}>Nenhuma oportunidade.</p>}<CommercialPager total={column.total} page={column.page} path="/comercial/pipeline" search={search} param={`page_${column.stage}`}/></section>)}</div></>;
}
