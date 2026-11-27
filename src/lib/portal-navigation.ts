import type {IconName} from "@/components/icon";
import {hasCapability,type Capability,type CategoryCapabilities} from "@/lib/category-capabilities";
export type NavigationItem={href:string;label:string;icon:IconName;capability?:Capability;roots?:string[];quick?:number;badge?:"messages"|"proposals"|"notifications"};
export const workspaceNavigation:NavigationItem[]=[
 {href:"/dashboard",label:"Início",icon:"dashboard",quick:9,roots:["/dashboard","/assistente"]},
 {href:"/comercial/propostas",label:"Orçamentos",icon:"quotes",quick:1,badge:"proposals"},
 {href:"/conversas",label:"Mensagens",icon:"chat",quick:2,badge:"messages"},
 {href:"/eventos",label:"Serviços e eventos",icon:"events",quick:3,capability:"services"},
 {href:"/calendario",label:"Agenda",icon:"calendar",quick:4,capability:"calendar"},
 {href:"/contratos",label:"Contratos",icon:"quotes",quick:5,capability:"contracts"},
 {href:"/financeiro",label:"Financeiro",icon:"finance",quick:6,capability:"finance"},
 {href:"/perfil-publico",label:"Perfil público",icon:"suppliers",quick:7},
 {href:"/notificacoes",label:"Notificações",icon:"envelope",quick:8,badge:"notifications"},
 {href:"/comercial",label:"Comercial e clientes",icon:"clients",roots:["/comercial","/clientes","/orcamentos"]},
 {href:"/clientes",label:"Clientes",icon:"clients"},
 {href:"/orcamentos",label:"Orçamentos anteriores",icon:"quotes"},
 {href:"/assistente",label:"DecPro Assist",icon:"light"},
 {href:"/acervo",label:"Estoque e reservas",icon:"inventory",capability:"inventory",quick:10},
 {href:"/fornecedores",label:"Fornecedores",icon:"suppliers",capability:"global_planning"},
 {href:"/profissional/planejamento",label:"Planejamento global",icon:"calendar",capability:"global_planning",quick:3.5},
 {href:"/profissional/navegar",label:"Navegar",icon:"suppliers"},
 {href:"/profissional/parcerias",label:"Parcerias",icon:"clients",capability:"partnerships"},
 {href:"/configuracoes",label:"Configurações",icon:"settings",roots:["/configuracoes","/conta"]},
 {href:"/conta/privacidade",label:"Seus dados e privacidade",icon:"shield"},
];
export const independentNavigation:NavigationItem[]=[
 {href:"/profissional",label:"Início",icon:"dashboard",quick:8},
 {href:"/profissional/perfil",label:"Perfil público",icon:"suppliers",quick:6},
 {href:"/profissional/planejamento",label:"Eventos e planejamento",icon:"calendar",capability:"global_planning",quick:3},
 {href:"/profissional/navegar",label:"Navegar",icon:"suppliers",quick:5},
 {href:"/profissional/parcerias",label:"Parcerias",icon:"clients",capability:"partnerships",quick:7},
 {href:"/profissional/conversas",label:"Mensagens",icon:"chat",quick:1,badge:"messages"},
 {href:"/notificacoes",label:"Notificações",icon:"envelope",quick:2,badge:"notifications"},
 {href:"/profissional/contratos",label:"Gastos e contratos",icon:"finance",quick:4},
 {href:"/conta/privacidade",label:"Configurações",icon:"settings"},
];
export const adminNavigation:NavigationItem[]=[
 ...[["empresas","Empresas","suppliers"],["usuarios","Usuários","clients"],["liberacoes","Liberações","settings"],["configuracoes","Configurações da plataforma","settings"],["sites","Sites do evento","events"],["clientes","Clientes","clients"],["verificacoes","Verificações","shield"],["avaliacoes","Avaliações","clients"],["providers","Profissionais","suppliers"],["marketplace","Clientes do portal","clients"],["financeiro","Financeiro","finance"],["relatorios","Relatórios","dashboard"],["categorias","Categorias","inventory"],["planejamento","Planejamento","calendar"],["demanda","Demanda do marketplace","dashboard"],["privacidade","Privacidade","settings"]].map(([path,label,icon],i)=>({href:`/daniel/olimbo@@/decpro22/${path}`,label,icon:icon as IconName,quick:i<8?i+1:undefined,badge:path==="sites"?"messages" as const:undefined}))
];
export function getNavigationForRole(role:"workspace"|"provider"|"admin",config?:CategoryCapabilities){return (role==="admin"?adminNavigation:role==="provider"?independentNavigation:workspaceNavigation).filter(item=>!item.capability||!!config&&hasCapability(config,item.capability));}
export function getMobileShortcuts(items:NavigationItem[]){return items.filter(item=>item.quick!==undefined).sort((a,b)=>a.quick!-b.quick!).slice(0,10);}
export function activeNavigation(pathname:string|null,items:NavigationItem[]){if(!pathname)return undefined;return items.filter(item=>(item.roots||[item.href]).some(root=>pathname===root||pathname.startsWith(root+"/"))).sort((a,b)=>b.href.length-a.href.length)[0]?.href;}
