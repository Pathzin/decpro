import {IntentLink as Link} from "@/components/ui/intent-link";
import {CompareToggle} from "@/components/growth/compare-selection";
import {RecommendationExplanation} from "@/components/growth/comparison";
import { Icon } from "@/components/icon";
import { ProviderPhoto } from "@/components/ui/provider-photo";
import { ProviderPreviewSection } from "@/components/ui/provider-preview-section";
import { discoveryFilters } from "@/lib/marketplace/discovery-filters";
import { ProviderFilters } from "./provider-filters";
export { ProviderFilters } from "./provider-filters";
import { availabilityLabel } from "@/lib/marketplace/trust-types";
export { BudgetFilter } from "./budget-filter";
import { discover,discoverPreview,images,text,page,money,type Search,type Provider } from "@/lib/marketplace/data";
import { thumbnailPath } from "@/lib/workspace/images";
import s from "./portal.module.css";
export function PortalHeading({title,description,level=1}:{title:string;description:string;level?:1|2}){const Heading=level===1?"h1":"h2";return <header className={s.heading}><Heading>{title}</Heading><p>{description}</p></header>;}
export function ProviderCard({provider:p,urls,search={},profileBase="/cliente/profissionais",compare=true}:{provider:Provider;urls:Map<string,string>;search?:Search;profileBase?:string;compare?:boolean}){
 const cover=p.is_demo?p.demo_image:(p.cover_path?urls.get(thumbnailPath(p.cover_path)):null)||(p.avatar_path?urls.get(thumbnailPath(p.avatar_path)):null);
 const name=p.company_name||p.professional_name;
 const query=new URLSearchParams();
 for(const key of ['city','state','event_date','available','budget','min','max']){const value=key==='event_date'?p.search_date||text(search,key):text(search,key);if(value)query.set(key,value);}
 return <article className={s.providerCard}>
  <ProviderPhoto src={cover} name={name}/>
  <div className={s.cardBody}>
   <div className={s.providerInfo}>{p.is_demo&&<p>Perfil demonstrativo</p>}<h3 title={p.professional_name&&p.professional_name!==name?`${name} · ${p.professional_name}`:name}>{name}</h3><p title={p.category_name}>{p.category_name}</p><p title={[p.city,p.state].filter(Boolean).join(' / ')}>{[p.city,p.state].filter(Boolean).join(' / ')}</p>
    {p.trust&&<p className={s.cardRating}>{p.trust.review_count>0&&p.trust.rating!==null?<span aria-label={`${p.trust.rating} de 5 estrelas, ${p.trust.review_count} avaliações verificadas`}>★ {Number(p.trust.rating).toLocaleString('pt-BR',{maximumFractionDigits:1})} <span>({p.trust.review_count})</span></span>:'Sem avaliações'}</p>}
    <div className={s.cardBadges}>
     {p.trust?.verified&&<span aria-label="Perfil verificado">✓ Verificado</span>}
     {p.partner&&<span>Parceiro</span>}
     {!p.is_demo&&p.search_date&&<span data-availability={p.date_availability} aria-label={availabilityLabel(p.date_availability)} title={`${availabilityLabel(p.date_availability)} · ${p.search_date}`}>{p.date_availability==='available'?'Disponível':p.date_availability==='unavailable'?'Indisponível':'Confirmar data'}</span>}
    </div>
   </div>
   <div className={s.price}>{p.starting_price!=null?<><small>A partir de</small><strong>{money(p.starting_price)}</strong></>:<small>Valor sob consulta</small>}</div>
   <div className={s.cardActions}><Link className={s.profileLink} aria-label={`Ver perfil de ${name}`} href={p.is_demo?'/p/'+p.public_slug:profileBase+'/'+p.id+(query.size?'?'+query:'')}>Ver perfil <span aria-hidden="true">→</span></Link>{compare&&!p.is_demo&&<details className={s.cardOptions}><summary aria-label={`Mais opções para ${name}`} title="Comparar e conhecer a recomendação">•••</summary><div className={s.cardSecondary}><CompareToggle id={p.id}/><RecommendationExplanation reasons={p.recommendation_reasons}/></div></details>}</div>
  </div>
 </article>;
}
export function ProviderGrid({rows,urls,search={},emptyDescription,emptyTitle}:{rows:Provider[];urls:Map<string,string>;search?:Search;emptyDescription?:string;emptyTitle?:string}){return rows.length?<div className={s.grid}>{rows.map(p=><ProviderCard key={p.id} provider={p} urls={urls} search={search}/>)}</div>:<div className={s.empty} role="status"><Icon name="suppliers"/><h2>{emptyTitle||(emptyDescription?"Ainda não encontramos profissionais nessa região.":"Ainda não encontramos profissionais dessa categoria na sua região.")}</h2>{emptyDescription&&<p>{emptyDescription}</p>}</div>;}
export function PortalPager({total,search,path,size=12,param="page"}:{total:number;search:Search;path:string;size?:number;param?:string}){const n=page({page:search[param]}),pages=Math.max(1,Math.ceil(total/size));const url=(v:number)=>{const q=new URLSearchParams();Object.entries(search).forEach(([k,v])=>{if(typeof v==="string"&&k!==param)q.set(k,v);});q.set(param,String(v));return `${path}?${q}`;};if(pages<=1)return null;return <div className={s.pager}><span>{total} {total===1?"resultado":"resultados"} · página {n} de {pages}</span><Link href={url(n-1)} aria-disabled={n<=1}>← Anterior</Link><Link href={url(n+1)} aria-disabled={n>=pages}>Próxima →</Link></div>;}
export async function ProviderListing({search,category,title,path,favorites=false,emptyDescription,headingLevel=1}:{search:Search;category:string;title:string;path:string;favorites?:boolean;emptyDescription?:string;headingLevel?:1|2}){const data=await discover(search,category,favorites);const urls=await images(data.workspace.supabase,data.rows.flatMap(p=>[p.cover_path,p.avatar_path]));return <section className={s.providerSection}><PortalHeading title={title} description={favorites?"Os profissionais que você salvou para comparar com calma e contratar.":"Encontre profissionais para cuidar de cada detalhe do seu evento."} level={headingLevel}/>{favorites?<p className={s.listCount}>{data.total===1?"1 profissional salvo":`${data.total} profissionais salvos`}</p>:<ProviderFilters search={search} city={data.workspace.profile.city} state={data.workspace.profile.state} eventDate={data.workspace.profile.event_date} path={path} showBudget={data.workspace.profile.budget!=null}/>}<ProviderGrid rows={data.rows} urls={urls} search={search} emptyTitle={favorites?"Você ainda não salvou nenhum profissional.":undefined} emptyDescription={favorites?"Toque no coração de um perfil para salvá-lo aqui.":emptyDescription}/>{favorites&&!data.rows.length&&<p className={s.listCount}><Link href="/especialidades">Ver especialidades →</Link></p>}<PortalPager total={data.total} search={search} path={path}/></section>;}

export async function RankedProviderPreview({search,category='',title,path,moreLabel='Ver mais profissionais →'}:{search:Search;category?:string;title:string;path:string;moreLabel?:string}){
 const data=await discoverPreview(search,category);
 const urls=await images(data.workspace.supabase,data.rows.flatMap(p=>[p.cover_path,p.avatar_path]));
 const filters=discoveryFilters(search,data.workspace.profile);
 const query=new URLSearchParams(category?{}:{tab:'profissionais'});
 for(const [key,value] of Object.entries({...search,city:filters.city,state:filters.state,event_date:text(search,'event_date')||data.workspace.profile.event_date||''})){if(typeof value==='string'&&(value||key==='city'||key==='state')&&key!=='page')query.set(key,value);}
 return <section className={s.providerSection}><PortalHeading title={title} description="Uma seleção para começar. Explore a listagem para conhecer mais profissionais." level={2}/><ProviderPreviewSection variant="compact" providers={data.rows} renderCard={provider=><ProviderCard provider={provider} urls={urls} search={Object.fromEntries(query)}/>} moreHref={path+(query.size?'?'+query:'')} moreLabel={moreLabel} empty={<ProviderGrid rows={[]} urls={urls} emptyDescription="Explore outras categorias ou altere sua localização."/>}/></section>;
}
