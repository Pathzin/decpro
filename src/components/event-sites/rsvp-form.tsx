"use client";
import {useState} from 'react';
import {ActionForm} from '@/components/action-form';
import {respondRSVP,respondFamilyRSVP} from '@/app/event-site-actions';
import type {InvitationDTO,FamilyInvite} from '@/lib/event-sites/types';
import styles from './site.module.css';

// The invitation is personal: no companions. Whoever else should come is added by the host.
// The message box only appears when the guest cannot come or asks for it.
function Note({declined,initial}:{declined:boolean;initial?:string|null}){
 const [open,setOpen]=useState(Boolean(initial));
 return declined||open?<label className={styles.rsvpNote}>{declined?'Quer deixar um recado? (opcional)':'Recado para o anfitrião (opcional)'}<textarea name="message" maxLength={500} rows={3} defaultValue={initial||''} placeholder={declined?'Conte o motivo ou mande um carinho para quem vai celebrar.':'Escreva sua mensagem.'}/></label>
  :<button type="button" className={styles.rsvpChange} onClick={()=>setOpen(true)}>+ Deixar um recado para o anfitrião</button>;
}

export function RsvpForm({slug,invitation,collapsed=false,demo=false}:{slug:string;invitation:InvitationDTO;collapsed?:boolean;demo?:boolean}){
 const [open,setOpen]=useState(!collapsed),[response,setResponse]=useState(invitation.rsvp==='declined'?'declined':'confirmed');
 if(!open)return <button type="button" className={styles.rsvpChange} onClick={()=>setOpen(true)}>Alterar minha resposta</button>;
 const declined=response==='declined';
 return <ActionForm className={styles.rsvpForm} action={respondRSVP} submitLabel={demo?'Confirmar (pré-visualização)':declined?'Enviar resposta':'Confirmar presença'}>
  <input type="hidden" name="slug" value={slug}/>{demo&&<input type="hidden" name="demo" value="1"/>}<input type="hidden" name="companions" value="0"/>
  <fieldset className={styles.rsvpChoices}><legend>Você vai?</legend>
   <label><input type="radio" name="response" value="confirmed" checked={!declined} onChange={()=>setResponse('confirmed')}/><span><b aria-hidden="true">✓</b>Sim, eu vou</span></label>
   <label><input type="radio" name="response" value="declined" checked={declined} onChange={()=>setResponse('declined')}/><span><b aria-hidden="true">✕</b>Não poderei ir</span></label>
  </fieldset>
  <Note declined={declined} initial={invitation.message}/>
  {demo&&<p className={styles.rsvpHint}>Na pré-visualização, as respostas não são enviadas.</p>}
 </ActionForm>;
}

// One invitation for the whole family: each person is answered on their own row.
export function FamilyRsvp({slug,family,message,collapsed=false}:{slug:string;family:FamilyInvite;message?:string|null;collapsed?:boolean}){
 const [open,setOpen]=useState(!collapsed);
 const [answers,setAnswers]=useState<Record<string,string>>(()=>Object.fromEntries(family.members.map(m=>[m.id,m.rsvp==='declined'?'declined':'confirmed'])));
 if(!open)return <button type="button" className={styles.rsvpChange} onClick={()=>setOpen(true)}>Alterar respostas</button>;
 const all=(v:string)=>setAnswers(Object.fromEntries(family.members.map(m=>[m.id,v])));
 const anyDeclined=Object.values(answers).includes('declined'),noneGoing=!Object.values(answers).includes('confirmed');
 return <ActionForm className={styles.rsvpForm} action={respondFamilyRSVP} submitLabel={noneGoing?'Enviar respostas':'Confirmar presença'}>
  <input type="hidden" name="slug" value={slug}/>
  <div className={styles.familyQuick}><button type="button" onClick={()=>all('confirmed')}>Todos vão</button><button type="button" onClick={()=>all('declined')}>Ninguém poderá ir</button></div>
  <ul className={styles.familyList}>{family.members.map(m=><li key={m.id}>
   <span className={styles.familyName}>{m.name}{m.self&&<small>você</small>}</span>
   <fieldset className={styles.familyChoice}><legend className={styles.srOnly}>{m.name} vai?</legend>
    <label><input type="radio" name={`r_${m.id}`} value="confirmed" checked={answers[m.id]==='confirmed'} onChange={()=>setAnswers(a=>({...a,[m.id]:'confirmed'}))}/><span>✓ Vai</span></label>
    <label data-no><input type="radio" name={`r_${m.id}`} value="declined" checked={answers[m.id]==='declined'} onChange={()=>setAnswers(a=>({...a,[m.id]:'declined'}))}/><span>✕ Não vai</span></label>
   </fieldset>
  </li>)}</ul>
  <Note declined={anyDeclined} initial={message}/>
 </ActionForm>;
}
