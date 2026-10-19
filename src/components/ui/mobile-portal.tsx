"use client";
import {logout} from "@/app/auth/actions";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
import {Brand} from "@/components/brand";
import {Icon} from "@/components/icon";
import {MessageBadge,PortalBadge} from "@/components/marketplace/message-inbox-live";
import {activeNavigation,getMobileShortcuts,type NavigationItem} from "@/lib/portal-navigation";
const subscribe=()=>()=>{};
export function MobilePortalHeader({home,items}:{home:string;items:NavigationItem[]}){const routerPath=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false),path=hydrated?routerPath:home;return <header className="mobile-portal-header"><Link href={home} aria-label="Voltar ao início">{path===home?<Brand size="compact"/>:<><span aria-hidden="true">←</span><span>{items.find(item=>item.href===activeNavigation(path,items))?.label||"Início"}</span></>}</Link><details><summary>Menu ☰</summary><nav aria-label="Menu completo">{items.map(item=><Link key={item.href} href={item.href} onClick={event=>event.currentTarget.closest("details")?.removeAttribute("open")}><Icon name={item.icon}/>{item.label}{item.badge==="messages"&&<MessageBadge/>}</Link>)}<form action={logout}><button className="outline-button">Sair da conta</button></form></nav></details></header>;}
export function MobileQuickGrid({items,home}:{items:NavigationItem[];home:string;badges?:Partial<Record<"proposals"|"notifications",number>>}){const path=usePathname(),hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);if(!hydrated||path!==home)return null;return <nav className="mobile-quick-grid" aria-label="Atalhos do painel">{getMobileShortcuts(items).map(item=><Link key={item.href} href={item.href} aria-current={hydrated&&item.href===home?"page":undefined}><Icon name={item.icon}/><strong>{item.label}</strong>{item.badge?<PortalBadge kind={item.badge}/>:null}<span aria-hidden="true">→</span></Link>)}</nav>;}
