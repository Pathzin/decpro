"use client";
import {formatField} from "@/lib/registration-fields";
import { useState, useTransition } from "react";
import { searchIntakeClients } from "@/app/eventos/novo/actions";
import type { ClientOption } from "@/lib/events/intake";
import s from "./wizard.module.css";
export function IntakeField({ name, label, value, update, type = "text" }: { name: string; label: string; value: string; update: (name: string, value: string) => void; type?: string }) {
 return <label>{label}{type === "textarea" ? <textarea value={value} onChange={event => update(name,event.target.value)} maxLength={4000} rows={3}/> : <input type={type} value={value} inputMode={type==="number"?"decimal":/phone|whatsapp/.test(name)?"tel":undefined} onChange={event => update(name,/phone|whatsapp/.test(name)?formatField(event.target.value,"phone"):event.target.value)} maxLength={500} min={type === "number" ? 0 : undefined} step={type === "number" ? "0.01" : undefined}/>}</label>;
}
export function ClientIntake({ value, onChange }: { value: Record<string,string|boolean>; onChange: (value: Record<string,string|boolean>) => void }) {
 const [query,setQuery]=useState(""),[rows,setRows]=useState<ClientOption[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState(0),[error,setError]=useState("");
 const [pending,start]=useTransition();
 const find=(number=1)=>start(async()=>{const result=await searchIntakeClients(query,number);setRows(result.rows);setPage(number);setTotal(result.total);setError(result.error||"");});
 return <><form className={s.search} onSubmit={event=>{event.preventDefault();find();}}><label>Buscar cliente existente<input value={query} onChange={event=>setQuery(event.target.value)} maxLength={100} placeholder="Nome da cliente"/></label><button className="outline-button" disabled={pending}>Buscar</button><button className="outline-button" type="button" onClick={()=>onChange({})}>+ Criar cliente</button></form>
 <div className={s.clientResults}>{rows.map(client=><button type="button" key={client.id} onClick={()=>onChange({id:client.id,full_name:client.full_name||"",email:client.email||"",connected:!!client.linked_user_id})}><strong>{client.full_name}</strong><span>{client.linked_user_id?"Cliente conectado ao DecPro":"Cliente externo"}</span></button>)}</div>
 {total>12&&<div className={s.actions}><button type="button" disabled={pending||page===1} onClick={()=>find(page-1)}>Anterior</button><span>Página {page}</span><button type="button" disabled={pending||page*12>=total} onClick={()=>find(page+1)}>Próxima</button></div>}
 {value.id?<p className={s.notice}><strong>{String(value.full_name||"Cliente selecionada")}</strong> · {value.connected?"Cliente conectado ao DecPro":"Cliente externo"}<br/>Os dados e o histórico existentes serão preservados.</p>:<><p className="subtle-note">Cliente externo · uma conta DecPro não é obrigatória.</p><div className={s.grid}>{[["full_name","Nome completo"],["phone","Telefone"],["whatsapp","WhatsApp"],["email","E-mail","email"],["document_number","CPF (opcional e privado)"],["city","Cidade"],["state","UF"],["address","Endereço (opcional)"],["notes","Observações","textarea"]].map(([name,label,type])=><IntakeField key={name} name={name} label={label} type={type} value={String(value[name]||"")} update={(key,text)=>onChange({...value,[key]:text})}/>)}</div></>}
 <label className={s.checkbox}><input type="checkbox" checked={value.link_account===true} onChange={event=>onChange({...value,link_account:event.target.checked})}/>Confirmo o vínculo com a conta DecPro da cliente usando o e-mail cadastrado</label><p className="subtle-note">Opcional. A conta de cliente precisa já existir. Nenhuma conta ou convite é criado automaticamente.</p>{error&&<p role="alert" className="form-error">{error}</p>}</>;
}
