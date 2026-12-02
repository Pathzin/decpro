"use client";
import {IntentLink as Link} from "@/components/ui/intent-link";
import {usePathname} from "next/navigation";
import {useSyncExternalStore} from "react";
const subscribe = () => () => {};
const groups = [
 // Comercial and Orçamentos carry their own tabs; only client and legacy pages need a way back.
 {roots:["/clientes","/orcamentos"],items:[["/comercial","Comercial"],["/clientes","Clientes"],["/orcamentos","Orçamentos anteriores"]]},
 {roots:["/acervo","/operacao","/fornecedores"],items:[["/acervo","Acervo"],["/eventos","Separação, cargas e equipe por evento"]]},
 {roots:["/configuracoes","/conta"],items:[["/configuracoes","Empresa e conta"],["/conta/privacidade","Seus dados e privacidade"]]},
];
export function ContextNavigation(){const path=usePathname();const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);const group=hydrated?groups.find(g=>g.roots.some(r=>path===r||path.startsWith(r+"/"))):undefined;return group?<nav className="context-navigation" aria-label="Nesta área">{group.items.map(([href,label])=><Link key={href} href={href} aria-current={path===href?"page":undefined}>{label}</Link>)}</nav>:null;}
