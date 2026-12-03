import type {SupabaseClient} from "@supabase/supabase-js";
import {ActionForm} from "@/components/action-form";
import {linkContractEvent,sharePlanning} from "@/app/cliente/share-actions";
import s from "./portal.module.css";

type ClientEvent={id:string;name:string;event_date:string};
const day=(value:string)=>new Date(value+"T12:00:00").toLocaleDateString("pt-BR");

// Shown on the client's contract: the professional reaches only the event linked here, while the contract is in force.
export async function SharePlanning({supabase,id}:{supabase:SupabaseClient;id:string}){
 const {data}=await supabase.from("client_contracts").select("share_planning,status,client_event_id").eq("id",id).maybeSingle();
 if(!data||!["confirmed","completed","breached"].includes(data.status))return null;
 if(data.status!=="confirmed")return <section className={s.card}><h2>Acesso ao seu evento</h2><p className={s.muted}>Este contrato terminou. O profissional não vê mais o planejamento, os convidados nem os presentes do seu evento.</p></section>;
 const {data:events}=await supabase.rpc("decpro_client_personal_events");
 const options=(events||[]) as ClientEvent[],linked=options.find(e=>e.id===data.client_event_id);
 const shared=data.share_planning;
 return <section className={s.card}><h2>Lista de convidados e presentes</h2>
  {linked?<p className={s.muted}>Evento deste contrato: <strong>{linked.name}</strong> ({day(linked.event_date)}). O profissional vê só este evento.</p>:<p className={s.muted}>Escolha o evento deste contrato. Até lá, o profissional não vê nenhum dos seus eventos.</p>}
  {options.length>1||(!linked&&options.length)?<ActionForm action={linkContractEvent} className={s.form} submitLabel={linked?"Trocar evento":"Vincular evento"}><input type="hidden" name="contract_id" value={id}/><label>Evento<select name="event_id" required defaultValue={linked?.id||""}><option value="" disabled>Escolha o evento</option>{options.map(e=><option key={e.id} value={e.id}>{e.name} · {day(e.event_date)}</option>)}</select></label></ActionForm>:null}
  {linked&&<><p className={s.muted}>{shared?"Este profissional pode ver e organizar seus convidados e mesas, e acompanhar a lista de presentes. Ele não altera seus presentes.":"Este profissional não vê seus convidados, mesas nem presentes. Ele continua vendo o checklist e o cronograma do evento."}</p>
  <ActionForm action={sharePlanning} className={s.form} submitLabel={shared?"Parar de compartilhar":"Compartilhar com este profissional"}><input type="hidden" name="contract_id" value={id}/><input type="hidden" name="share" value={shared?"no":"yes"}/></ActionForm></>}
 </section>;
}
