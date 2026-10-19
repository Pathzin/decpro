"use client";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
const subscribe = () => () => {};
const groups = [
 {roots:["/comercial","/clientes","/contratos","/orcamentos"],items:[["/comercial","Leads e pipeline"],["/comercial/pipeline","Pipeline"],["/clientes","Clientes"],["/comercial/propostas","Orçamentos e propostas"],["/comercial/followups","Follow-ups"],["/contratos","Contratos"],["/orcamentos","Orçamentos anteriores"]]},
 {roots:["/acervo","/operacao","/fornecedores"],items:[["/acervo","Acervo"],["/eventos","Separação, cargas e equipe por evento"],["/fornecedores","Fornecedores internos"]]},
 {roots:["/configuracoes","/conta"],items:[["/configuracoes","Empresa e conta"],["/conta/privacidade","Seus dados e privacidade"]]},
 {roots:["/dashboard","/assistente","/conversas","/notificacoes"],items:[["/dashboard","Resumo"],["/assistente","DecPro Assist"],["/conversas","Mensagens"],["/notificacoes","Notificações"]]},
];
export function ContextNavigation(){const path=usePathname();const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);const group=hydrated?groups.find(g=>g.roots.some(r=>path===r||path.startsWith(r+"/"))):undefined;return group?<nav className="context-navigation" aria-label="Nesta área">{group.items.map(([href,label])=><Link key={href} href={href} aria-current={path===href?"page":undefined}>{label}</Link>)}</nav>:null;}
