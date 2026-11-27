"use client";
import {logout} from "@/app/auth/actions";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useRef,useSyncExternalStore} from "react";
import {Brand} from "@/components/brand";
import {Icon} from "@/components/icon";
import {MessageBadge,PortalBadge} from "@/components/marketplace/message-inbox-live";
import {activeNavigation,getMobileShortcuts,type NavigationItem} from "@/lib/portal-navigation";
const subscribe=()=>()=>{};
export function MobilePortalHeader({home,items}:{home:string;items:NavigationItem[]}){
 const routerPath=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false),path=hydrated?routerPath:home;
 const menu=useRef<HTMLDetailsElement>(null);
 const active=hydrated?activeNavigation(path,items):undefined;
 // Thumb-reachable shortcuts: home + the three highest-priority links + full menu.
 const tabs=[items.find(item=>item.href===home),...getMobileShortcuts(items).filter(item=>item.href!==home)].filter((item):item is NavigationItem=>!!item).slice(0,4);
 const close=(event:{currentTarget:Element})=>event.currentTarget.closest("details")?.removeAttribute("open");
 return <>
  <header className="mobile-portal-header"><Link href={home} aria-label="Voltar ao início">{path===home?<Brand size="compact"/>:<><span aria-hidden="true">←</span><span>{items.find(item=>item.href===activeNavigation(path,items))?.label||"Início"}</span></>}</Link><details ref={menu}><summary>Menu ☰</summary><nav aria-label="Menu completo">{items.map(item=><Link key={item.href} href={item.href} onClick={close}><Icon name={item.icon}/>{item.label}{item.badge==="messages"&&<MessageBadge/>}</Link>)}<form action={logout}><button className="outline-button">Sair da conta</button></form></nav></details></header>
  <nav className="mobile-tabbar" aria-label="Navegação rápida">
   {tabs.map(item=><Link key={item.href} href={item.href} aria-current={active===item.href?"page":undefined} onClick={()=>menu.current?.removeAttribute("open")}><Icon name={item.href===home?"dashboard":item.icon}/><span className="label">{item.href===home?"Início":item.label}</span>{item.badge&&<PortalBadge kind={item.badge}/>}</Link>)}
   <button type="button" aria-label="Abrir menu completo" onClick={()=>{const el=menu.current;if(!el)return;if(el.open)el.removeAttribute("open");else{el.setAttribute("open","");window.scrollTo({top:0,behavior:"smooth"});}}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg><span className="label">Mais</span></button>
  </nav>
 </>;
}
export function MobileQuickGrid({items,home}:{items:NavigationItem[];home:string;badges?:Partial<Record<"proposals"|"notifications",number>>}){const path=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);if(!hydrated||path!==home)return null;return <nav className="mobile-quick-grid" aria-label="Atalhos do painel">{getMobileShortcuts(items).map(item=><Link key={item.href} href={item.href} aria-current={hydrated&&item.href===home?"page":undefined}><Icon name={item.icon}/><strong>{item.label}</strong>{item.badge?<PortalBadge kind={item.badge}/>:null}<span aria-hidden="true">→</span></Link>)}</nav>;}
