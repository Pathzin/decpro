import Link from "next/link";
import s from "./commercial.module.css";
const tabs:[string,string][]=[
 ["","Resumo"],
 ["leads","Leads"],
 ["pipeline","Funil de vendas"],
 ["followups","Follow-ups"],
 ["/clientes","Clientes"],
];
// Orçamentos has its own menu entry, so its pages show no CRM tabs.
export function CommercialNav({active}:{active:string}){if(active==="propostas")return null;return <><nav className={s.nav} aria-label="Comercial">{tabs.map(([route,label])=><Link key={route} href={route.startsWith("/")?route:`/comercial${route?"/"+route:""}`} aria-current={route===active?"page":undefined}>{label}</Link>)}</nav></>;}
export function CommercialPager({total,page,path,search={},param="page",size=24}:{total:number;page:number;path:string;search?:Record<string,string|string[]|undefined>;param?:string;size?:number}){const href=(num:number)=>{const query=new URLSearchParams(Object.entries(search).filter((entry):entry is [string,string]=>typeof entry[1]==="string"));query.set(param,String(num));return `${path}?${query}`;};return total>size?<nav className={s.toolbar} aria-label="Paginação"><span>Página {page} · {total} registros</span><div className={s.actions}>{page>1&&<Link href={href(page-1)}>← Anterior</Link>}{page*size<total&&<Link href={href(page+1)}>Próxima →</Link>}</div></nav>:null;}
