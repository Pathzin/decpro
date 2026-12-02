import type {SupabaseClient} from "@supabase/supabase-js";
import {ActionForm} from "@/components/action-form";
import {sharePlanning} from "@/app/cliente/share-actions";
import s from "./portal.module.css";

// Shown on the client's confirmed contract: the professional's access to the guest list follows this choice.
export async function SharePlanning({supabase,id}:{supabase:SupabaseClient;id:string}){
 const {data}=await supabase.from("client_contracts").select("share_planning,status").eq("id",id).maybeSingle();
 if(!data||!["confirmed","completed","breached"].includes(data.status))return null;
 const shared=data.share_planning;
 return <section className={s.card}><h2>Lista de convidados e presentes</h2>
  <p className={s.muted}>{shared?"Este profissional pode ver e organizar seus convidados e mesas, e acompanhar a lista de presentes. Ele não altera seus presentes.":"Este profissional não vê seus convidados, mesas nem presentes. Ele continua vendo o checklist e o cronograma do evento."}</p>
  <ActionForm action={sharePlanning} className={s.form} submitLabel={shared?"Parar de compartilhar":"Compartilhar com este profissional"}><input type="hidden" name="contract_id" value={id}/><input type="hidden" name="share" value={shared?"no":"yes"}/></ActionForm>
 </section>;
}
