import Form from "next/form";
import Link from "next/link";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {categoryOptions} from "@/lib/marketplace/categories";
import {rpc,images,text,page,type Search,type Provider} from "@/lib/marketplace/data";
import {ProviderCard,PortalHeading,PortalPager} from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";
export default async function Browse({searchParams}:{searchParams:Promise<Search>}){
 const [w,search]=await Promise.all([managedProvider(),searchParams]);
 if(!w.provider)return <section className={s.card}><h1>Navegar</h1><p>Configure seu perfil para navegar pela rede profissional.</p><Link href="/profissional/perfil">Criar perfil público →</Link></section>;
 const city=search.city===undefined?w.provider.city:text(search,"city"),state=search.state===undefined?w.provider.state:text(search,"state");
 const [data,categories]=await Promise.all([rpc<{total:number;rows:Provider[]}>(w.supabase,"decpro_browse_providers",{p_provider:w.provider.id,p_category:text(search,"category"),p_city:city,p_state:state,p_search:text(search,"q"),p_page:page(search)}),categoryOptions(w.supabase)]);
 const rows=data.rows.filter(p=>p.id!==w.provider!.id),urls=await images(w.supabase,rows.flatMap(p=>[p.cover_path,p.avatar_path]));
 return <><PortalHeading title="Navegar profissionais" description="Encontre parceiros por cidade, UF e regiões de atendimento declaradas."/><Form action="" prefetch={false} scroll={false} className={`${s.form} ${s.card}`}><div className={s.row}><label>Categoria<select name="category" defaultValue={text(search,"category")}><option value="">Todas</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Cidade<input name="city" defaultValue={city} maxLength={100}/></label><label>UF<input name="state" defaultValue={state} maxLength={2} pattern="[A-Za-z]{2}"/></label><label>Nome<input name="q" defaultValue={text(search,"q")} maxLength={100}/></label></div><button className="primary-button">Pesquisar profissionais</button><Link href="?city=&state=">Explorar todas as regiões →</Link></Form><div className={s.grid}>{rows.map(p=><ProviderCard key={p.id} provider={p} urls={urls} profileBase="/profissional/navegar" compare={false}/>)}</div>{!rows.length&&<p className={s.empty}>Nenhum profissional encontrado. Experimente outra região.</p>}<PortalPager total={data.total} search={{...search,city,state}} path="/profissional/navegar"/></>;
}
