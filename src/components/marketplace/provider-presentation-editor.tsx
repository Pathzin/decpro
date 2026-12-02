import {ActionForm} from "@/components/action-form";
import {saveProviderPresentation} from "@/app/provider-actions";
import {rpc} from "@/lib/marketplace/data";
import type {SupabaseClient} from "@supabase/supabase-js";
import {ProfileCardHeading} from "./profile-heading";
import s from "./profile-editor.module.css";
export type Presentation={team_about?:string;commercial_email?:string;public_address?:string;website?:string;public_email?:boolean;address_visible?:boolean};
export async function ProviderPresentationEditor({supabase,id,admin=false}:{supabase:SupabaseClient;id:string;admin?:boolean}){
 const p=await rpc<Presentation>(supabase,"decpro_provider_presentation",{p_provider:id,p_edit:true});
 return <section className={s.contactCard} id="equipe-contato">
  <ProfileCardHeading icon="clients" title="Equipe e contato comercial" description="Apresente sua equipe sem criar contas nem divulgar contatos privados de integrantes."/>
  <ActionForm preserveValues action={saveProviderPresentation} className={s.contactForm} submitLabel="Salvar equipe e contatos">
   <input type="hidden" name="provider_id" value={id}/>{admin&&<input type="hidden" name="admin" value="yes"/>}
   <label className={s.contactWide}>Sobre nossa equipe<textarea name="team_about" maxLength={2000} defaultValue={p.team_about||""} placeholder="Nomes, funções e uma breve apresentação da equipe"/></label>
   <div className={s.contactGroup}>
    <label>E-mail comercial<input name="commercial_email" type="email" maxLength={254} defaultValue={p.commercial_email||""}/></label>
    <label className={s.checkOption}><input name="public_email" type="checkbox" defaultChecked={p.public_email}/><span>Autorizar publicação do e-mail comercial</span></label>
   </div>
   <div className={s.contactGroup}>
    <label>Endereço público<input name="public_address" maxLength={500} defaultValue={p.public_address||""}/></label>
    <label className={s.checkOption}><input name="address_visible" type="checkbox" defaultChecked={p.address_visible}/><span>Autorizar publicação do endereço</span></label>
   </div>
   <label>Website ou página profissional<input name="website" type="url" pattern="https://.*" maxLength={500} defaultValue={p.website||""} placeholder="https://"/></label>
  </ActionForm>
 </section>;
}
