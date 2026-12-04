import Form from "next/form";
import {providerIdentity} from "@/lib/marketplace/provider-access";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {requestPartnership} from "@/app/partnership-actions";
import type {PartnershipRow} from "./partnerships";
/* eslint-disable @next/next/no-img-element */
import { Reviews, TrustSummary } from "./trust";
import type { Review, Trust } from "@/lib/marketplace/trust-types";
import Link from "next/link";
import {whatsappLink} from "@/lib/growth/links";
import { notFound } from "next/navigation";
import { clientIdentity,images,money,page,text,rpc,type Provider,type Search } from "@/lib/marketplace/data";
import { thumbnailPath } from "@/lib/workspace/images";
import { ActionForm } from "@/components/action-form";
import {formatPhone} from "@/lib/formatters";
import {startProfessionalConversation} from "@/app/provider-actions";
import { favorite,startConversation } from "@/app/cliente/actions";
import { PortalPager } from "./providers";
import { PortfolioViewer } from "@/components/growth/portfolio-viewer";
import s from "./portal.module.css";
export function Portfolio({rows,urls}:{rows:{id:string;image_path:string;caption:string|null}[];urls:Map<string,string>}){return <div className={s.portfolio}>{rows.map(r=><figure key={r.id}>{urls.get(thumbnailPath(r.image_path))&&<img src={urls.get(thumbnailPath(r.image_path))} alt={r.caption||"Portfólio do profissional"} width={640} height={480} loading="lazy"/>}{r.caption&&<figcaption>{r.caption}</figcaption>}</figure>)}</div>;}
export function PartnerList({partners,urls,search={},profileBase="/cliente/profissionais"}:{partners:Provider[];urls:Map<string,string>;search?:Search;profileBase?:string}){return <section className={s.card}><h2>Parceiros</h2>{partners.length?partners.map(p=><Link className={s.partner} key={p.id} href={`${profileBase}/${p.id}${(text(search,"city")||text(search,"event_date"))?`?${new URLSearchParams({city:text(search,"city"),state:text(search,"state"),event_date:text(search,"event_date"),available:text(search,"available"),budget:text(search,"budget")})}`:""}`}>{p.avatar_path&&urls.get(thumbnailPath(p.avatar_path))&&<img src={urls.get(thumbnailPath(p.avatar_path))} alt="" loading="lazy"/>}<div>{p.company_name}<small>{p.city}, {p.state}</small></div></Link>):<p className={s.muted}>Nenhum parceiro publicado.</p>}</section>;}
const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
// Resume o texto salvo pelo editor ("Seg 08:00-12:00; Ter 08:00-12:00") agrupando
// dias seguidos com o mesmo horário. Texto em outro formato é exibido como foi salvo.
export function openingHoursSummary(value?: string | null): string[] {
  const text = value?.trim();
  if (!text) return [];
  const week = new Map<string, string>();
  for (const part of text.split(";").map(item => item.trim()).filter(Boolean)) {
    const match = part.match(/^(Seg|Ter|Qua|Qui|Sex|Sáb|Dom) (.+)$/);
    const ranges = match?.[2].split(",").map(range => range.trim().match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/));
    if (!match || !ranges || ranges.some(range => !range)) return [text];
    week.set(match[1], ranges.map(range => `${range![1]} às ${range![2]}`).join(" e "));
  }
  const lines: string[] = [];
  for (let start = 0; start < weekDays.length; start++) {
    const hours = week.get(weekDays[start]);
    if (!hours) continue;
    let end = start;
    while (end + 1 < weekDays.length && week.get(weekDays[end + 1]) === hours) end++;
    lines.push(`${end > start ? `${weekDays[start]} a ${weekDays[end]}` : weekDays[start]}: ${hours}`);
    start = end;
  }
  return lines.length ? lines : [text];
}
// Somente "Disponível" e "Indisponível" são exibidos; o valor legado "limited" fica neutro.
export const declaredAvailability = (value?: string | null) => value === "available" ? "Disponível" : value === "unavailable" ? "Indisponível" : null;
export async function ProviderProfile({id,search,audience="client"}:{id:string;search:Search;audience?:"client"|"professional"}){const client=audience==="client";const w=client?await clientIdentity():await providerIdentity();const base=client?"/cliente/profissionais":"/profissional/navegar";const own=client?null:(await managedProvider()).provider;if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id))notFound();const {data,error}=await w.supabase.from("provider_profiles").select("id,organization_id,professional_name,company_name,category_id,description,city,state,starting_price,availability,avatar_path,cover_path,experience_years,public_phone,public_whatsapp,opening_hours").eq("id",id).single();if(error||!data)notFound();const p={...data} as Provider;const eventDate=/^\d{4}-\d{2}-\d{2}$/.test(text(search,"event_date"))?text(search,"event_date"):("profile" in w?w.profile.event_date:null);const [[contact,trust,reviews,presentation],[{data:portfolio,error:pe,count},partnerPage,{data:areas},{data:cat},{data:fav}]]=await Promise.all([Promise.all([rpc<Record<string,unknown>>(w.supabase,"decpro_provider_contact",{p_id:id}),rpc<Trust>(w.supabase,"decpro_provider_trust",{p_provider:id,p_date:eventDate}),rpc<{total:number;rows:Review[]}>(w.supabase,"decpro_provider_reviews_page",{p_provider:id,p_page:page({page:search.reviews_page})}),rpc<{team_about:string|null;website:string|null;commercial_email:string|null;public_address:string|null}>(w.supabase,"decpro_provider_presentation",{p_provider:id})]),Promise.all([w.supabase.from("provider_portfolio").select("id,image_path,caption",{count:"exact"}).eq("provider_id",id).order("position").order("id").range((page(search)-1)*12,page(search)*12-1),rpc<{total:number;rows:PartnershipRow[]}>(w.supabase,"decpro_partnerships_page",{p_provider:id,p_bucket:"accepted",p_page:page({page:search.partners_page})}),w.supabase.from("provider_service_areas").select("city,state").eq("provider_id",id).limit(100),w.supabase.from("provider_categories").select("name,display_name").eq("id",p.category_id).single(),client?w.supabase.from("client_favorites").select("provider_id").eq("client_id",w.user.id).eq("provider_id",id).maybeSingle():Promise.resolve({data:null})])]);Object.assign(p,contact);if(pe)throw new Error("Não foi possível carregar o perfil.");const partnerCount=partnerPage.total;const partners=partnerPage.rows.map(r=>({...r,id:r.other}));const urls=await images(w.supabase,[p.avatar_path,p.cover_path,...(portfolio||[]).map(r=>r.image_path),...partners.map(r=>r.avatar_path)],p.cover_path);const discovery=new URLSearchParams();for(const key of ["city","state","available","budget"])if(text(search,key))discovery.set(key,text(search,key));if(eventDate)discovery.set("event_date",eventDate);const cover = p.cover_path ? urls.get(p.cover_path) || urls.get(thumbnailPath(p.cover_path)) : undefined;
const isOwnProfile = own?.id === id;
const location = [p.city, p.state].filter(Boolean).join(", ");
const categoryName = cat?.display_name || cat?.name || "";
const name = p.professional_name || p.company_name;
const backHref = `${client ? "/especialidades" : "/profissional/navegar"}${discovery.size ? `?${discovery}` : ""}`;
const avatar = p.avatar_path ? urls.get(thumbnailPath(p.avatar_path)) : undefined;
const whatsapp = p.public_whatsapp ? whatsappLink(p.whatsapp) : null;
const availability = declaredAvailability(p.availability);
const hours = openingHoursSummary(p.opening_hours);
const regions = (areas || []).map(a => `${a.city}, ${a.state}`);
const peer = !client && own && own.id !== id ? own : null;
const hasContacts = !!(p.public_phone && p.phone) || !!presentation.public_address || !!presentation.commercial_email || !!presentation.website;
// Only signed thumbnails are issued here, so the viewer enlarges the 640 px variant.
const gallery = (portfolio || []).flatMap(r => { const thumb = urls.get(thumbnailPath(r.image_path)); return thumb ? [{ full: thumb, thumb, caption: r.caption || undefined }] : []; });
const whatsappAction = whatsapp && <a className="outline-button" href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp<span className="sr-only"> (abre em nova aba)</span></a>;
return <div className={s.profilePage}>
  {isOwnProfile && <p role="status" className={s.previewBanner}>Prévia do seu perfil. As ações de contato ficam disponíveis para clientes conforme a publicação.</p>}
  <nav aria-label="Trilha" className={s.breadcrumb}><ol>
    <li><Link href={backHref}>{client ? "Especialidades" : "Navegar profissionais"}</Link></li>
    {categoryName && <li><span aria-hidden="true">›</span>{categoryName}</li>}
    <li aria-current="page"><span aria-hidden="true">›</span>{name}</li>
  </ol></nav>
  <header className={s.profileHero}>
    <div className={s.heroCover}>{cover && <img src={cover} alt="" width={1280} height={360}/>}</div>
    <div className={s.heroBody}>
      {avatar ? <img className={s.providerAvatar} src={avatar} alt="" width={120} height={120}/> : <span className={s.providerAvatar} aria-hidden="true">{(name || "R")[0]}</span>}
      <div className={s.heroText}>
        {categoryName && <p className={s.heroEyebrow}>{categoryName}</p>}
        <h1>{name}</h1>
        {p.professional_name && p.company_name && p.company_name !== p.professional_name && <p>{p.company_name}</p>}
        {(location || trust.verified) && <p className={s.heroMeta}>{location && <span>{location}</span>}{trust.verified && <span className={s.verifiedBadge}><span aria-hidden="true">✓</span> Perfil verificado</span>}</p>}
      </div>
    </div>
  </header>
  {(client || peer || whatsappAction) && <div className={s.actionBar} role="group" aria-label="Ações do perfil">
    {client && p.organization_id && <Link href={`/cliente/profissionais/${id}/solicitar-orcamento`} className="primary-button">Solicitar orçamento</Link>}
    {client && <ActionForm action={startConversation} className={p.organization_id ? `${s.form} ${s.actionSecondary}` : s.form} submitLabel="Conversar"><input type="hidden" name="provider_id" value={id}/></ActionForm>}
    {peer && <ActionForm action={startProfessionalConversation} className={s.form} submitLabel="Conversar"><input type="hidden" name="own_provider_id" value={peer.id}/><input type="hidden" name="peer_provider_id" value={id}/></ActionForm>}
    {whatsappAction}
    {client && <ActionForm action={favorite} className={`${s.form} ${s.actionSecondary}`} submitLabel={fav ? "Remover favorito" : "Favoritar"}><input type="hidden" name="provider_id" value={id}/></ActionForm>}
    {peer && <ActionForm action={requestPartnership} className={`${s.form} ${s.actionSecondary}`} submitLabel="Fazer parceria"><input type="hidden" name="partner_id" value={id}/></ActionForm>}
  </div>}
  <div className={s.profileBody}>
    <aside className={s.profileSide} aria-label="Resumo do profissional">
      <section className={s.card} aria-labelledby="perfil-resumo">
        <h2 id="perfil-resumo">Valores e agenda</h2>
        <p className={s.priceLead}>{p.starting_price !== null ? <><small>A partir de</small><strong>{money(p.starting_price)}</strong></> : <strong>Valor sob consulta</strong>}</p>
        {(availability || hours.length > 0 || !!p.experience_years) && <dl className={s.factList}>
          {availability && <div><dt>Disponibilidade declarada</dt><dd><span className={s.statusPill} data-state={p.availability}>{availability}</span></dd></div>}
          {hours.length > 0 && <div><dt>Horário de atendimento</dt><dd><ul className={s.hoursList}>{hours.map(line => <li key={line}>{line}</li>)}</ul></dd></div>}
          {p.experience_years ? <div><dt>Experiência</dt><dd>{p.experience_years} anos de experiência declarada</dd></div> : null}
        </dl>}
        <Form action="" prefetch={false} scroll={false} className={`${s.form} ${s.profileAvailability}`}>{["city","state","available","budget"].map(key=>text(search,key)?<input key={key} type="hidden" name={key} value={text(search,key)}/>:null)}<label>Consultar a data do evento<input type="date" name="event_date" defaultValue={eventDate||""}/></label><button className="outline-button">Consultar disponibilidade</button></Form>
        <TrustSummary trust={trust} hideVerified/>
      </section>
      {hasContacts && <section className={s.card} aria-labelledby="perfil-contatos">
        <h2 id="perfil-contatos">Contatos</h2>
        <ul className={s.contactList}>
          {p.public_phone && p.phone && <li>Telefone: <a href={`tel:${p.phone.replace(/[^+\d]/g,"")}`}>{formatPhone(p.phone)}</a></li>}
          {presentation.commercial_email && <li>E-mail comercial: <a href={`mailto:${presentation.commercial_email}`}>{presentation.commercial_email}</a></li>}
          {presentation.public_address && <li>Endereço público: {presentation.public_address}</li>}
          {presentation.website && <li><a href={presentation.website} target="_blank" rel="noopener noreferrer">Website profissional<span className="sr-only"> (abre em nova aba)</span> →</a></li>}
        </ul>
      </section>}
      {partnerCount > 0 && <div><PartnerList profileBase={base} partners={partners as unknown as Provider[]} urls={urls} search={{...search,event_date:eventDate||""}}/>{(partnerCount||0)>12&&<PortalPager total={partnerCount||0} search={search} path={`${base}/${id}`} param="partners_page"/>}</div>}
    </aside>
    <div className={s.profileMain}>
      <section className={s.card} aria-labelledby="perfil-sobre">
        <h2 id="perfil-sobre">Sobre e serviços</h2>
        <p className={s.profileText}>{p.description || "Este profissional ainda não publicou uma apresentação."}</p>
        {presentation.team_about && <><h3>Sobre nossa equipe</h3><p className={s.profileText}>{presentation.team_about}</p></>}
        <h3>Regiões atendidas</h3>
        {regions.length ? <ul className={s.regionList}>{regions.map(region => <li key={region}>{region}</li>)}</ul> : <p className={s.muted}>Não informadas</p>}
      </section>
      <section className={s.card} aria-labelledby="perfil-portfolio">
        <h2 id="perfil-portfolio">Portfólio</h2>
        {gallery.length ? <PortfolioViewer photos={gallery}/> : <p className={s.muted}>Nenhuma imagem publicada.</p>}
        <PortalPager total={count||0} search={search} path={`${base}/${id}`}/>
      </section>
      {trust.review_count > 0 ? <section className={s.card} aria-label="Avaliações">
        <h2>Distribuição das notas</h2>
        <ul className={s.distribution}>{[5,4,3,2,1].map(n => { const total = trust.distribution[String(n)] || 0; return <li key={n}><span>{n} ★</span><span className={s.distributionBar} aria-hidden="true"><span style={{ width: `${Math.round(total / trust.review_count * 100)}%` }}/></span><span>{total}<span className="sr-only"> {total === 1 ? "avaliação" : "avaliações"} com nota {n}</span></span></li>; })}</ul>
        <Reviews rows={reviews.rows}/>
        <PortalPager total={reviews.total} search={search} path={`${base}/${id}`} param="reviews_page"/>
      </section> : <PortalPager total={reviews.total} search={search} path={`${base}/${id}`} param="reviews_page"/>}
    </div>
  </div>
</div>;}
