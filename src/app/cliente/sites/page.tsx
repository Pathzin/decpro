import Link from "next/link";
import {randomUUID} from "node:crypto";
import {ActionForm} from "@/components/action-form";
import {startSiteSupport} from "@/app/site-support-actions";
import {SupportQueue} from "@/components/event-sites/support";
import { clientIdentity, rpc, page, type Search } from "@/lib/marketplace/data";
import { PortalHeading, PortalPager } from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const { supabase } = await clientIdentity();
  const {data:types,error:typesError}=await supabase.from("event_intake_options").select("id,label").eq("kind","type").order("position");
  if(typesError)throw Error("Não foi possível carregar os tipos de evento.");
  const data = await rpc<{ total: number; rows: { id: string; name: string }[] }>(supabase, "decpro_planning_events_page", { p_page: page(search) });
  return <>
    <PortalHeading title="Site do evento" description="Converse com a equipe DecPro para planejar e preparar seu site."/>
    <section className="service-step"><h2>Qual é o tipo do seu evento?</h2><ActionForm action={startSiteSupport} submitLabel="Iniciar conversa com DecPro" className="support-compose"><input type="hidden" name="request_key" value={randomUUID()}/><div className="support-choices">{(types||[]).map(type=><label className="outline-button" key={type.id}><input type="radio" name="event_type" value={type.id} required/>{type.label}</label>)}</div><details><summary>Adicionar data e preferências (opcional)</summary><div className="service-fields">{[["date","Data","date"],["city","Cidade","text"],["hosts","Anfitrião ou casal","text"],["style","Estilo","text"],["domain","Domínio desejado","text"],["preferences","Preferências","text"]].map(([name,label,type])=><label key={name}>{label}<input name={name} type={type} maxLength={1000}/></label>)}</div></details></ActionForm></section>
    <SupportQueue supabase={supabase} page={page(search)}/>
    <details className="service-step"><summary>Gerenciar sites e convites já existentes</summary>
    <div className={s.grid}>{data.rows.map(event => <article key={event.id} className={s.card}>
      <h2>{event.name}</h2><Link className={s.button} href={`/cliente/sites/${event.id}`}>Configurar site e RSVP →</Link>
    </article>)}</div>
    {!data.rows.length && <p className={s.empty}>Seus eventos vinculados aparecerão aqui.</p>}
    <PortalPager total={data.total} search={search} path="/cliente/sites"/></details>
  </>;
}
