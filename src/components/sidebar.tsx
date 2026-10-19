"use client";
import {activeNavigation,getNavigationForRole,type NavigationItem} from "@/lib/portal-navigation";
import {Brand} from "./brand";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
import {Icon} from "./icon";
import {logout} from "@/app/auth/actions";
import {PortalBadge,MessageSoundPreference} from "@/components/marketplace/message-inbox-live";
const subscribe=()=>()=>{};
const legacyNavigation=getNavigationForRole("workspace");
export function Sidebar({fullName,organizationName,items}:{fullName:string;organizationName:string;items?:NavigationItem[]}){
 const pathname=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);
 const navigation=items||legacyNavigation;
 const links=<ul className="navigation">{navigation.map(item=>{const active=hydrated&&activeNavigation(pathname,navigation)===item.href;return <li key={item.href}><Link className={"nav-item"+(active?" active":"")} href={item.href} aria-current={active?"page":undefined} onClick={event=>event.currentTarget.closest("details")?.removeAttribute("open")}><Icon name={item.icon}/>{item.label}{item.badge&&<PortalBadge kind={item.badge}/>}</Link></li>;})}</ul>;
 return <aside className="sidebar"><Link className="brand" href="/dashboard" aria-label="DecPro — Início"><Brand size="sidebar"/></Link><p className="brand-caption">GESTÃO COM DELICADEZA</p><details className="sidebar-mobile-menu"><summary>Menu</summary><nav aria-label="Navegação móvel">{links}</nav></details><nav aria-label="Navegação principal"><p className="nav-caption">ESPAÇO DE TRABALHO</p>{links}</nav><div className="sidebar-bottom"><MessageSoundPreference/><form action={logout}><button className="nav-item sidebar-logout">Sair da conta →</button></form><div className="sidebar-profile"><span className="avatar" aria-hidden="true">{fullName.charAt(0).toUpperCase()}</span><div><strong>{fullName}</strong><span>{organizationName}</span></div></div></div></aside>;
}
