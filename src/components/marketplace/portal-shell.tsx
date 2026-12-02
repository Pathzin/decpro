"use client";
import {MobilePortalHeader,MobileQuickGrid} from "@/components/ui/mobile-portal";
import type {NavigationItem} from "@/lib/portal-navigation";
import {PortalBadge} from "./message-inbox-live";
import Form from "next/form";

import {IntentLink as Link} from "@/components/ui/intent-link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { CompareProvider } from "@/components/growth/compare-selection";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/icon";
import { logout } from "@/app/auth/actions";
import { isActivePortalRoute, portalMenu, isClientDiscoveryRoute, clientRegionHref, discoveryRegionFields } from "@/lib/marketplace/portal-navigation";
import s from "./portal.module.css";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

function usePortalLocation() {
  const pathname = usePathname();
  const query = useSearchParams();
  // React uses serverSnapshot for SSR AND the first hydration render. Only
  // after hydration may URL-dependent attributes use the browser router state.
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return { pathname: hydrated ? pathname : null, query: hydrated ? query : null };
}

export function LocationSelector({ city, state }: { city: string; state: string }) {
  const { pathname, query } = usePortalLocation();
  const discovery = isClientDiscoveryRoute(pathname);
  const selectedCity = (discovery && query?.get("city")) || city;
  const selectedState = (discovery && query?.get("state")) || state;
  return <Form action={discovery ? pathname || "/especialidades" : "/especialidades"} prefetch={false} scroll={false} className={s.location}>
    {discovery && discoveryRegionFields.map(key => query?.get(key) ? <input key={key} type="hidden" name={key} value={query.get(key)!}/> : null)}
    <Icon name="pin"/><input name="city" key={`city:${selectedCity}`} defaultValue={selectedCity} maxLength={100} required aria-label="Cidade para pesquisar"/>
    <input name="state" key={`state:${selectedState}`} defaultValue={selectedState} pattern="[A-Za-z]{2}" maxLength={2} required aria-label="UF para pesquisar"/>
    <button type="submit" aria-label="Pesquisar região" title="Pesquisar região">→</button>
  </Form>;
}

export function PortalShell({ name, city, state, children }: { name: string; city: string; state: string; children: ReactNode }) {
  const { pathname, query } = usePortalLocation();
  const regionCity = isClientDiscoveryRoute(pathname) ? query?.get("city") || null : null;
  const regionHref = (href: string) => clientRegionHref(href, regionCity, query?.get("state") || state);
  const priorities=["/cliente/planejamento","/cliente/propostas","/cliente/conversas","/cliente/notificacoes","/cliente/gastos","/cliente/sites","/cliente/favoritos"];
  const items:NavigationItem[]=portalMenu.map(([href,label,icon])=>({href,label,icon,quick:priorities.includes(href)?priorities.indexOf(href)+1:undefined,badge:href==="/cliente/conversas"?"messages":href==="/cliente/notificacoes"?"notifications":undefined}));
  const nav = <nav className={s.nav} aria-label="Portal da cliente">
    {portalMenu.map(([href, label, icon]) => <Link title={label} key={href} href={regionHref(href)} aria-current={isActivePortalRoute(pathname, href) ? "page" : undefined}>
      <Icon name={icon}/><span>{label}</span>{href==="/cliente/notificacoes"&&<PortalBadge kind="notifications"/>}{href==="/cliente/conversas"&&<PortalBadge kind="messages"/>}
    </Link>)}
  </nav>;
  return <CompareProvider><div className={s.shell} data-chat={pathname && /^\/cliente\/conversas\/[^/]+$/.test(pathname) ? true : undefined}>
    <aside className={s.sidebar}><Link className={s.brand} href="/cliente"><Brand size="sidebar" priority/></Link>{nav}</aside>
    <main className={s.main}><MobilePortalHeader home="/cliente" items={items}/><MobileQuickGrid home="/cliente" items={items}/>
      <header className={s.top}>
        <details className={s.mobile}><summary>☰ Menu</summary>{nav}</details>
        <Link className={s.mobileBrand} href="/cliente" aria-label="Romam"><Brand size="compact"/></Link>
        <Link className={s.notifications} href="/cliente/notificacoes" aria-label="Notificações"><Icon name="bell"/><span>Notificações</span></Link>
        <LocationSelector city={city} state={state}/>
        <div className={s.profile}><span className={s.avatar}>{name[0]?.toUpperCase()}</span><strong title={name}>{name}</strong><form action={logout}><button className={s.logout}>Sair</button></form></div>
      </header>
      <nav className={s.primaryNav} aria-label="Acesso rápido">{["/cliente","/cliente/planejamento","/cliente/propostas","/cliente/conversas"].map(href=>{const item=portalMenu.find(([path])=>path===href)!;return <Link key={href} title={item[1]} href={regionHref(href)} aria-current={isActivePortalRoute(pathname,href)?"page":undefined}><Icon name={item[2]}/><span>{item[1]}</span></Link>;})}</nav>
      {children}
    </main>
  </div></CompareProvider>;
}
