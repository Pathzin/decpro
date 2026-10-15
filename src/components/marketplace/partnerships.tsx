import {IntentLink as Link} from "@/components/ui/intent-link";
import {ActionForm} from "@/components/action-form";
import {respondPartnership} from "@/app/partnership-actions";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {rpc,page,text,type Search} from "@/lib/marketplace/data";
import {PortalHeading,PortalPager} from "./providers";
import s from "./portal.module.css";
export type PartnershipRow={id:string;other:string;company_name:string;professional_name:string;city:string;state:string;category_name:string;avatar_path?:string|null;status:string;trust?:{rating:number|null;review_count:number}};
export async function Partnerships({search}:{search:Search}){
 const w=await managedProvider(),bucket=["accepted","received","sent"].includes(text(search,"tab"))?text(search,"tab"):"received";
 if(!w.provider)return <section className={s.card}><h1>Parcerias</h1><p>Crie e publique seu perfil para encontrar parceiros.</p><Link href="/profissional/perfil">Configurar perfil público →</Link></section>;
 const data=await rpc<{total:number;rows:PartnershipRow[]}>(w.supabase,"decpro_partnerships_page",{p_provider:w.provider.id,p_bucket:bucket,p_page:page(search)});
 return <><PortalHeading title="Parcerias" description="Solicite conexões e publique parceiros com consentimento mútuo."/><nav className="context-navigation" aria-label="Parcerias">{[["received","Solicitações recebidas"],["sent","Solicitações enviadas"],["accepted","Meus parceiros"]].map(([tab,label])=><Link key={tab} href={`?tab=${tab}`} aria-current={bucket===tab?"page":undefined}>{label}</Link>)}</nav><div className="partnership-grid">{data.rows.map(r=><article key={r.id} className={s.card}><h2>{r.company_name}</h2><p>{r.professional_name} · {r.category_name}</p><p>{r.city} / {r.state}</p>{r.trust?.review_count? <p>★ {r.trust.rating} · {r.trust.review_count} avaliações</p>:<p>Sem avaliações</p>}<Link href={`/profissional/navegar/${r.other}`}>Ver perfil →</Link><div className={s.actions}>{(bucket==="received"?[['accepted','Aceitar'],['declined','Recusar']]:[['cancelled',bucket==="sent"?'Cancelar solicitação':'Encerrar parceria']]).map(([status,label])=><ActionForm key={status} action={respondPartnership} submitLabel={label}><input name="request_id" type="hidden" value={r.id}/><input name="status" type="hidden" value={status}/></ActionForm>)}</div></article>)}</div>{!data.rows.length&&<p className={s.empty}>Nenhuma {bucket==='accepted'?'parceria aceita':'solicitação'} nesta seção.</p>}<PortalPager total={data.total} search={search} path="/profissional/parcerias"/></>;
}
