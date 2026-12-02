import Link from "next/link";
import {randomUUID} from "node:crypto";
import {ActionForm} from "@/components/action-form";
import {RegistrationInput} from "@/components/registration-input";
import {startSiteSupport} from "@/app/site-support-actions";
import {startPersonalEvent,saveEventPlace} from "@/app/cliente/actions";
import {SupportQueue} from "@/components/event-sites/support";
import { clientIdentity, rpc, page, type Search } from "@/lib/marketplace/data";
import { PortalHeading, PortalPager } from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";


type Place={name:string;event_date:string;event_time:string|null;venue:string|null;address:string|null;city:string|null;state:string|null};

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const { supabase } = await clientIdentity();
  const {data:types,error:typesError}=await supabase.from("event_intake_options").select("id,label").eq("kind","type").order("position");
  if(typesError)throw Error("Não foi possível carregar os tipos de evento.");
  const [data,personal] = await Promise.all([rpc<{ total: number; rows: { id: string; name: string }[] }>(supabase, "decpro_planning_events_page", { p_page: page(search) }),
    // The personal-event migration may not be applied everywhere yet.
    rpc<string|null>(supabase,"decpro_client_personal_event").catch(()=>undefined)]);
  const [{data:site},place]=personal?await Promise.all([supabase.from("event_sites").select("slug,status").eq("event_id",personal).maybeSingle(),
    // Needs migration 0013; without it the place form stays hidden instead of saving partial data.
    rpc<Place|null>(supabase,"decpro_client_event_place",{p_event:personal}).catch(()=>null)]):[{data:null},null];
  const others=data.rows.filter(event=>event.id!==personal);
  const on=site?.status==="published",guests=personal?`/cliente/planejamento/${personal}?tab=guests`:"";
  return <>
    <PortalHeading title="Convites e presentes" description="Mande um convite para cada convidado pelo WhatsApp. Ele confirma a presença pelo celular e, depois, escolhe um presente da sua lista."/>
    {personal?<ol className={s.inviteSteps}>
      <li><span aria-hidden="true">1</span><div><h2>Cadastre os convidados</h2><p>Nome e quantos acompanhantes cada um pode levar.</p><Link href={guests}>Abrir lista de convidados →</Link></div></li>
      <li><span aria-hidden="true">2</span><div><h2>Monte a lista de presentes</h2><p>Itens com foto, preço e link da loja. Você não vê quem reservou cada um.</p><Link href={`/cliente/sites/${personal}?tab=presentes`}>Montar lista de presentes →</Link></div></li>
      <li><span aria-hidden="true">3</span><div><h2>Envie os convites</h2><p>{on?"Convites ativos. Na lista de convidados, use “Enviar convite” em cada pessoa.":"Ative os convites na lista de convidados. O link é criado automaticamente."}</p><Link href={guests}>{on?"Enviar convites →":"Ativar convites →"}</Link></div></li>
      <li><span aria-hidden="true">4</span><div><h2>Acompanhe as respostas</h2><p>Quem confirmou, quem não vai e quem ainda não respondeu aparecem na lista de convidados.</p>{on&&site&&<Link href={`/cliente/sites/${personal}/preview`}>Ver como o convidado vê →</Link>}</div></li>
    </ol>
    :personal===null?<section className={s.siteHero}><div><h2>Comece pelo seu evento</h2><p>Crie o seu evento para montar a lista de convidados e de presentes.</p></div><div className={s.siteActions}><ActionForm action={startPersonalEvent} className={s.siteStart} submitLabel="Começar meu evento" pendingLabel="Criando seu evento…"/></div></section>
    :<p className={s.empty}>Esta função ainda está sendo liberada.</p>}
    {personal&&place&&<section className="service-step" id="local"><h2>Data, local e horário da festa</h2><p>É o que o convidado vê no convite, com o botão para abrir o mapa. Você pode mudar tudo quando quiser.</p>
      <ActionForm action={saveEventPlace} className={s.placeForm} submitLabel="Salvar dados da festa" pendingLabel="Salvando…"><input type="hidden" name="event" value={personal}/>
        <label className={s.placeWide}>Nome da festa<input name="name" required maxLength={200} defaultValue={place.name} placeholder="Aniversário da Júlia"/></label>
        <label>Data<input name="event_date" type="date" required defaultValue={place.event_date}/></label><label><span>Horário <small className="optional">opcional</small></span><input name="event_time" type="time" defaultValue={place.event_time||""}/></label>
        <label>Cidade<input name="city" required maxLength={100} defaultValue={place.city||""} placeholder="Ex.: Assis"/></label>
        <label>UF<RegistrationInput mask="uf" name="state" required maxLength={2} defaultValue={place.state||""} placeholder="SP"/></label>
        <label className={s.placeWide}><span>Nome do local <small className="optional">opcional</small></span><input name="venue" maxLength={200} defaultValue={place.venue||""} placeholder="Ex.: Chácara Recanto Verde"/></label>
        <label className={s.placeWide}><span>Endereço <small className="optional">opcional</small></span><input name="address" maxLength={300} defaultValue={place.address||""} autoComplete="street-address" placeholder="Ex.: Rua das Flores, 120"/><span className={s.placeHint}>Rua, número, bairro e CEP. Para chácara ou sítio, inclua a estrada e o km.</span></label>
      </ActionForm></section>}
    {others.length>0&&<section className="service-step"><h2>Eventos com profissionais</h2><p>Eventos que uma empresa ou profissional organiza com você.</p><ul className={s.eventLinks}>{others.map(event => <li key={event.id}><strong>{event.name}</strong><Link href={`/cliente/planejamento/${event.id}?tab=guests`}>Convidados e convites →</Link></li>)}</ul><PortalPager total={data.total} search={search} path="/cliente/sites"/></section>}
    <section className="service-step" id="equipe"><h2>Quer um convite personalizado?</h2>
      <p>A equipe Romam cria um convite exclusivo, com design próprio para a sua festa. Envie o pedido: ele chega à nossa equipe, que conversa com você por aqui e manda o orçamento antes de começar.</p>
      <ActionForm action={startSiteSupport} submitLabel="Pedir orçamento" pendingLabel="Enviando…" className={s.requestForm}><input type="hidden" name="request_key" value={randomUUID()}/>{personal&&<input type="hidden" name="event_id" value={personal}/>}
        <fieldset className={s.requestTypes}><legend>Tipo do evento</legend><div className="support-choices">{(types||[]).map(type=><label className="outline-button" key={type.id}><input type="radio" name="event_type" value={type.id} required/>{type.label}</label>)}</div></fieldset>
        <div className="service-fields">{[["hosts","Anfitrião ou casal","Ana e Pedro"],["style","Estilo que você imagina","Clássico, rústico, moderno…"]].map(([name,label,placeholder])=><label key={name}><span>{label} <small className="optional">opcional</small></span><input name={name} maxLength={1000} placeholder={placeholder}/></label>)}</div>
        <label><span>O que você gostaria no convite? <small className="optional">opcional</small></span><textarea name="preferences" maxLength={1000} rows={3} placeholder="Ex.: fotos nossas, cores da festa, música de fundo, mapa da chácara…"/></label>
      </ActionForm>
    </section>
    <SupportQueue supabase={supabase} page={page(search)}/>
  </>;
}
