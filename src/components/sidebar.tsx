"use client";
import {Brand} from "./brand";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
import {Icon,type IconName} from "./icon";
import {logout} from "@/app/auth/actions";
const subscribe=()=>()=>{};
const navigation: {label:string;href:string;icon:IconName;roots?:string[]}[]=[
 {label:"Início",href:"/dashboard",icon:"dashboard",roots:["/dashboard","/assistente","/conversas","/notificacoes"]},
 {label:"Perfil público",href:"/perfil-publico",icon:"suppliers"},
 {label:"Eventos",href:"/eventos",icon:"events"},
 {label:"Comercial",href:"/comercial",icon:"clients",roots:["/comercial","/clientes","/contratos","/orcamentos"]},
 {label:"Operação",href:"/acervo",icon:"inventory",roots:["/acervo","/fornecedores"]},
 {label:"Navegar",href:"/profissional/navegar",icon:"suppliers"},
 {label:"Parcerias",href:"/profissional/parcerias",icon:"clients"},
 {label:"Financeiro",href:"/financeiro",icon:"finance"},
 {label:"Agenda",href:"/calendario",icon:"calendar"},
 {label:"Configurações",href:"/configuracoes",icon:"settings",roots:["/configuracoes","/conta"]},
];
export function Sidebar({fullName,organizationName}:{fullName:string;organizationName:string}){
 const pathname=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);
 const links=<ul className="navigation">{navigation.map(item=>{const active=hydrated&&(item.roots||[item.href]).some(r=>pathname===r||pathname.startsWith(r+"/"));return <li key={item.href}><Link className={"nav-item"+(active?" active":"")} href={item.href} aria-current={active?"page":undefined} onClick={event=>event.currentTarget.closest("details")?.removeAttribute("open")}><Icon name={item.icon}/>{item.label}</Link></li>;})}</ul>;
 return <aside className="sidebar"><Link className="brand" href="/dashboard" aria-label="DecPro — Início"><Brand size="sidebar"/></Link><p className="brand-caption">GESTÃO COM DELICADEZA</p><details className="sidebar-mobile-menu"><summary>Menu</summary><nav aria-label="Navegação móvel">{links}</nav></details><nav aria-label="Navegação principal"><p className="nav-caption">ESPAÇO DE TRABALHO</p>{links}</nav><div className="sidebar-bottom"><form action={logout}><button className="nav-item sidebar-logout">Sair da conta →</button></form><div className="sidebar-profile"><span className="avatar" aria-hidden="true">{fullName.charAt(0).toUpperCase()}</span><div><strong>{fullName}</strong><span>{organizationName}</span></div></div></div></aside>;
}
