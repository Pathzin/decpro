"use client";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
import s from "./portal.module.css";
const subscribe = () => () => {};
export function ProfessionalNavigation(){const pathname=usePathname();const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);return <nav className={s.professionalNav} aria-label="Área profissional">{[["/profissional","Início"],["/profissional/perfil","Perfil público"],["/profissional/planejamento","Eventos e planejamento"],["/profissional/navegar","Navegar"],["/profissional/parcerias","Parcerias"],["/profissional/conversas","Conversas"],["/profissional/contratos","Gastos e contratos"],["/conta/privacidade","Configurações"]].map(([href,label])=><Link key={href} href={href} aria-current={hydrated&&(pathname===href||(href!=="/profissional"&&pathname.startsWith(href+"/")))?"page":undefined}>{label}</Link>)}</nav>;}
