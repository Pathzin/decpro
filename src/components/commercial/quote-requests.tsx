import Link from "next/link";
import {leadPage} from "@/lib/commercial/data";
import {money,date} from "@/lib/marketplace/data";
import {CommercialPager} from "./navigation";
import s from "./commercial.module.css";
export async function QuoteRequests({page=1}:{page?:number}){const data=await leadPage({stage:"novo_lead",page:String(page)});if(!data.rows.length)return <p className={s.muted}>Nenhuma nova solicitação pendente.</p>;return <section className={s.panel}><h2>Novas solicitações</h2><p className={s.muted}>Solicitação → proposta → aceite → contrato.</p>{data.rows.map(lead=><article className={s.quoteItem} key={lead.id}><div><strong>{lead.client_name||"Cliente do atendimento"}</strong><p>{lead.title} · {date(lead.event_date)}</p><p className={s.muted}>Nova solicitação · atualização {date(lead.updated_at)}</p><Link className="outline-button" href={`/comercial/leads/${lead.id}`}>Ver solicitação e criar proposta →</Link></div><strong>{lead.estimated_value===null?"Valor a definir":money(lead.estimated_value)}</strong></article>)}<CommercialPager total={data.total} page={page} path="/comercial/propostas" search={{}} param="requests_page"/></section>;}
