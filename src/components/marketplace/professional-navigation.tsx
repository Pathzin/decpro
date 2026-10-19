"use client";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
import s from "./portal.module.css";
import {MessageBadge,MessageSoundPreference} from "./message-inbox-live";
import {getNavigationForRole} from "@/lib/portal-navigation";
import type {CategoryCapabilities} from "@/lib/category-capabilities";
const subscribe = () => () => {};
export function ProfessionalNavigation({config}:{config?:CategoryCapabilities}){const pathname=usePathname();const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);return <nav className={s.professionalNav} aria-label="Área profissional">{getNavigationForRole("provider",config).map(({href,label})=><Link key={href} href={href} aria-current={hydrated&&(pathname===href||(href!=="/profissional"&&pathname.startsWith(href+"/")))?"page":undefined}>{label}{href==="/profissional/conversas"&&<MessageBadge/>}</Link>)}<MessageSoundPreference/></nav>;}
