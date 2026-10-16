"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Icon, type IconName } from "@/components/icon";
import { logout } from "@/app/auth/actions";
import type { Metrics } from "@/lib/admin-data";
import s from "./admin.module.css";
const navigation: [
    string,
    string,
    IconName
][] = [["configuracoes", "Configurações da plataforma", "settings"], ["empresas", "Empresas", "suppliers"], ["usuarios", "Usuários", "clients"], ["liberacoes", "Liberações", "settings"], ["clientes", "Clientes", "clients"], ["financeiro", "Financeiro", "finance"], ["relatorios", "Relatórios", "dashboard"], ["providers", "Profissionais", "suppliers"], ["marketplace", "Clientes do portal", "clients"], ["categorias", "Categorias", "inventory"], ["verificacoes", "Verificações", "settings"], ["avaliacoes", "Avaliações", "clients"], ["planejamento", "Planejamento", "calendar"], ["demanda", "Demanda do marketplace", "dashboard"], ["privacidade", "Privacidade", "settings"]];
export function AdminShell({ name, metrics, children }: {
    name: string;
    metrics: Metrics;
    children: ReactNode;
}) {
    const pathname = usePathname();
    const nav = <nav className={s.nav} aria-label="Administração">{navigation.map(([path, label, icon]) => <Link key={path} href={`/sitedoamor/${path}`} aria-current={pathname.startsWith(`/sitedoamor/${path}`) ? "page" : undefined}><Icon name={icon}/><span>{label}</span></Link>)}</nav>;
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join("").toUpperCase();
    const revenue = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(metrics.revenue);
    return <div className={s.shell}><aside className={s.sidebar}><Link href="/sitedoamor/empresas" className={s.logo} aria-label="DecPro — Administração"><Brand size="sidebar" priority/></Link>{nav}<div className={s.statistics}>{[["Empresas ativas", metrics.active], ["Total de empresas", metrics.companies], ["Usuários cadastrados", metrics.users], ["Liberações pendentes", metrics.ready], ["Total de clientes", metrics.clients], ["Receita confirmada", revenue]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></aside><main className={s.main}><header className={s.topbar}><details className={s.mobileMenu}><summary aria-label="Abrir menu administrativo">☰</summary>{nav}</details><form action="/sitedoamor/empresas" className={s.search}><button aria-label="Buscar empresas" type="submit"><SearchIcon /></button><input name="q" maxLength={100} aria-label="Busca global administrativa" placeholder="Buscar empresa, responsável ou e-mail…"/></form><div className={s.profile}><details className={s.dropdown}><summary className={s.notification} aria-label={`${metrics.pending} empresas pendentes`}><BellIcon />{metrics.pending > 0 && <span>{metrics.pending}</span>}</summary><div className={s.popup}><Link href="/sitedoamor/liberacoes?queue=awaiting_plan">Escolha de plano</Link><Link href="/sitedoamor/liberacoes?queue=awaiting_payment">Aguardando pagamento</Link><Link href="/sitedoamor/liberacoes?queue=ready">Aguardando liberação: {metrics.ready}</Link></div></details><details className={s.dropdown}><summary><span className={s.avatar}>{initials}</span><div><strong>{name}</strong><small>Administrador</small></div><span aria-hidden="true">⌄</span></summary><div className={s.popup}><Link href="/sitedoamor/conta">Minha conta</Link><form action={logout}><button type="submit">Sair</button></form></div></details></div></header>{children}</main></div>;
}
export function SearchIcon() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>; }
function BellIcon() { return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 10h18c0-3-3-3-3-10M9 21h6"/></svg>; }
