# Matriz de painéis do fornecedor por arquétipo

Levantamento de 02/12/2026, no modo completo do QA. Os achados detalhados e os prints estão em [2026-12-02/completo/fornecedor](2026-12-02/completo/fornecedor/achados.md). Este documento é diagnóstico: nada foi alterado no código.

## Como o painel decide o que mostrar hoje

- O tipo da conta escolhe o menu. Contas de empresa usam `WorkspaceFrame` (`src/app/(workspace)/layout.tsx:16-17`, `src/components/workspace/frame.tsx:19`) com `workspaceNavigation`. Profissionais sem empresa usam `independentNavigation` em `src/app/(workspace)/profissional/layout.tsx:17`. As listas ficam em `src/lib/portal-navigation.ts:4-29`.
- A categoria vira uma lista de capacidades pelo RPC `decpro_category_context` (`supabase/migrations/202610170001_decpro_category_workflows.sql:18-27`), lido em `src/lib/category-access.ts:7-11`. A semente está em `src/lib/category-capabilities.ts:8-30`.
- Seis capacidades são comuns a todas as categorias (`services`, `proposals`, `contracts`, `finance`, `calendar`, `partnerships`). As extras são `inventory`, `logistics` e `global_planning`.
- `src/lib/portal-navigation.ts:33` filtra o menu pela capacidade. Dentro do evento, `src/app/(workspace)/eventos/[id]/page.tsx:32-34` mostra Operação e Decoração com `inventory`, e Site e Fornecedores com `global_planning`. `src/app/(workspace)/eventos/novo/page.tsx:38` escolhe entre o assistente de serviço e o de evento completo.
- `logistics` não é lida em nenhum ponto de `src/`.
- O planejamento compartilhado segue `client_contracts.share_planning`: `supabase/migrations/202612010001_romam_contract_planning_access.sql:11-19`, com a interface em `src/components/planning/planner.tsx:83` e `:112`.

Capacidades extras por categoria, lidas do banco de teste:

| Categoria | `inventory` | `logistics` | `global_planning` |
| --- | :-: | :-: | :-: |
| ceremonial | | x | x |
| decorator, furniture_rental, car_rental, lighting | x | x | |
| formalwear | x | | |
| florist, buffet, venue, dj, band, sweets, cooks, bartender | | x | |
| photographer, filmmaker, makeup, hairdressers, invitations, security, other | | | |

Por isso, existem hoje só três variações reais de menu: cerimonial (com "Planejamento global"), as cinco categorias com acervo (com "Estoque e reservas") e as 15 restantes, com o menu básico.

## Arquétipos

O ponto de partida tinha seis grupos. A evidência pediu oito: locação e beleza seguem fluxos próprios, diferentes de "demais serviços".

| Arquétipo | Categorias | Justificativa pelo fluxo do serviço |
| --- | --- | --- |
| A. Cerimonial e planejamento | ceremonial | Organiza o evento inteiro do cliente: convidados, mesas, presentes, fornecedores, checklist e cronograma. É o único que precisa da lista nominal. |
| B. Espaço e gastronomia | venue, buffet, cooks, sweets, bartender | O preço e a produção dependem do número de convidados confirmados, das restrições alimentares e dos horários. Precisam de números, não de nomes. |
| C. Foto e vídeo | photographer, filmmaker | Seguem o cronograma do dia (shot list e roteiro) e têm uma entrega posterior, com prazo. Não usam acervo nem carga. |
| D. Música e atrações | dj, band | Seguem o cronograma do dia (entrada, valsa, discursos), com rider, equipe, carga de equipamento, montagem e desmontagem. |
| E. Decoração e flores | decorator, florist | Fazem a montagem no local com paleta e referências. A decoradora tem acervo; a floricultura tem entrega, montagem e recipientes. |
| F. Locação com acervo | furniture_rental, car_rental, lighting, formalwear | Reservam unidades por período, com caução, retirada, devolução e avarias. A paleta e as referências não se aplicam. |
| G. Beleza | makeup, hairdressers | Atendem várias pessoas em horários no dia, com um teste antes. Não têm logística de carga nem acervo. |
| H. Demais serviços | invitations, security, other | Têm escopo e prazo de entrega simples. Convites produzem antes do evento; a segurança trabalha com equipe e horário. |

## Matriz de módulos

Legenda: **M** mostrar (já existe e é útil), **O** ocultar (aparece e não serve a esse tipo), **C** criar ou ligar (falta e o fluxo precisa), **—** não aparece e não faz falta. "Hoje" indica se o módulo aparece no menu atual do arquétipo.

| Módulo (rota) | Hoje | A Cerim. | B Espaço/gastro | C Foto/vídeo | D Música | E Decor/flores | F Locação | G Beleza | H Demais |
| --- | --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Início (`/dashboard`) | todos | M | M | M | M | M | M | M | M |
| Orçamentos (`/comercial/propostas`) | todos | M | M | M | M | M | M | M | M |
| Mensagens (`/conversas`) | todos | M | M | M | M | M | M | M | M |
| Serviços e eventos (`/eventos`) | todos | M | M | M | M | M | M | M | M |
| Agenda (`/calendario`) | todos | M | M | M | M | M | M | M | M |
| Contratos (`/contratos`) | todos | M + C¹ | M + C¹ | M + C¹ | M + C¹ | M + C¹ | M | M | M |
| Financeiro (`/financeiro`) | todos | M | M | M | M | M | M | M | M |
| Perfil público (`/perfil-publico`) | todos | M | M | M | M | M | M | M | M |
| Notificações (`/notificacoes`) | todos | M | M | M | M | M | M | M | M |
| Comercial e clientes (`/comercial`) | todos | M | M | M | M | M | M | O² | O² |
| Parcerias (`/profissional/parcerias`) | todos | M | M | M | M | M | M | M | M |
| Configurações (`/configuracoes`) | todos | M | M | M | M | M | M | M | M |
| Estoque e reservas (`/acervo`) | decorator, F | — | — | — | — | M decorator, C³ florist | M | — | — |
| Planejamento global (`/profissional/planejamento`) | só ceremonial | M | — | — | — | — | — | — | — |
| Eventos dos clientes (mesma rota, checklist e cronograma) | ausente⁴ | — | C | C | C | C | C (retirada e devolução) | C | C |
| Resumo de convidados sem nomes | ausente | — | C⁵ | — | — | — | — | — | — |
| Lista nominal de convidados, mesas e presentes (com `share_planning`) | só ceremonial, via planejamento | M | — | — | — | — | — | — | — |
| Evento: Operação (equipe, cargas, veículos, retorno) | decorator, F | M | C⁶ | — | C⁶ | M decorator, C⁶ florist | M | — | C⁶ security |
| Evento: aba "Decoração" (paleta, referências, reservas) | decorator, F | — | — | — | — | M | O⁷ | — | — |
| Evento: Site do evento | só ceremonial | M | — | — | — | — | — | — | — |
| Evento: aba Fornecedores | só ceremonial | M | — | — | — | — | — | — | — |
| Evento: Planejamento (checklist interno) | todos | M | M | M | M | M | M | M | M |
| Entrega pós-evento (prazo e status) | ausente | — | — | C⁸ | — | — | — | — | C⁸ invitations |

Notas:

1. No detalhe do contrato do portal, mostrar se o cliente compartilhou convidados e presentes e dar o link para o evento do cliente. Hoje o contrato aparece "Sem evento".
2. Para profissionais solo, "Comercial e clientes" repete "Orçamentos". Leve-o para dentro de Orçamentos como aba; não remova a função.
3. Opcional: vasos, suportes e recipientes da floricultura. Exige incluir `inventory` na categoria.
4. O banco já libera o checklist e o cronograma do dia a todo contratado confirmado (`202612010001…sql:18`), mas o menu só tem o item com `global_planning`.
5. Use os números que `decpro_planning_summary` já calcula (`GuestCounts` em `planner.tsx:108`): confirmados, adultos, crianças e restrições alimentares. Não inclua nomes.
6. Ligue o link "Operação" à capacidade `logistics`. Sem `inventory`, mostre somente Equipe, Cargas e Veículos.
7. Na locação, renomeie a aba para "Itens reservados" e retire paleta e referências.
8. Use o campo "Prazo de entrega" já existente no serviço (`category-capabilities.ts:9-10`). Exibi-lo na Agenda resolve a maior parte do fluxo sem criar um módulo novo.

## Exemplo obrigatório: cerimonialista e DJ

- A cerimonialista (contrato confirmado com cliente1, `share_planning` ligado) vê convidados (8), famílias, mesas, presentes somente leitura, fornecedores, checklist e cronograma. O membro da equipe da empresa também vê. Prints: `2026-12-02/completo/fornecedor/ceremonial-cliente1-*.png`.
- O DJ (contrato confirmado com cliente2, `share_planning` desligado) não tem o item no menu. Pela URL, vê só Checklist e Cronograma do dia, como prevê a regra. Os convidados são recusados pelo banco e os presentes não listam dados. Prints: `dj-planejamento-url-direta-*.png` e `dj-cliente2-*.png`.
- Lacunas: o DJ deveria chegar ao cronograma pelo menu; a recusa de convidados aparece como erro técnico; o acesso vale para todos os eventos do cliente, não só para o evento contratado. Veja os achados.

## Proposta: um arquivo de navegação por arquétipo

Esta é uma proposta para implementar depois, numa branch `qa/*`. Ela substitui a filtragem por capacidade no menu e nas abas do evento. A autorização continua no banco e nas páginas.

```ts
// src/lib/panel-archetypes.ts
import type {Capability} from "@/lib/category-capabilities";

export type Archetype = "planning" | "venue_food" | "media" | "music" | "decor" | "rental" | "beauty" | "other";
export type PanelModule =
  | "dashboard" | "proposals" | "messages" | "services" | "calendar" | "contracts" | "finance"
  | "public_profile" | "notifications" | "commercial" | "partnerships" | "settings"
  | "inventory" | "client_planning" | "guest_summary" | "guest_list"
  | "event_operation" | "event_decor" | "event_site" | "event_suppliers" | "delivery";

export const categoryArchetype: Record<string, Archetype> = {
  ceremonial: "planning",
  venue: "venue_food", buffet: "venue_food", cooks: "venue_food", sweets: "venue_food", bartender: "venue_food",
  photographer: "media", filmmaker: "media",
  dj: "music", band: "music",
  decorator: "decor", florist: "decor",
  furniture_rental: "rental", car_rental: "rental", lighting: "rental", formalwear: "rental",
  makeup: "beauty", hairdressers: "beauty",
  invitations: "other", security: "other", other: "other",
};

const base: PanelModule[] = ["dashboard", "proposals", "messages", "services", "calendar", "contracts", "finance", "public_profile", "notifications", "partnerships", "settings", "client_planning"];

export const archetypeModules: Record<Archetype, PanelModule[]> = {
  planning: [...base, "commercial", "guest_list", "event_operation", "event_site", "event_suppliers"],
  venue_food: [...base, "commercial", "guest_summary", "event_operation"],
  media: [...base, "commercial", "delivery"],
  music: [...base, "commercial", "event_operation"],
  decor: [...base, "commercial", "inventory", "event_operation", "event_decor"],
  rental: [...base, "commercial", "inventory", "event_operation"],
  beauty: base,
  other: [...base, "delivery"],
};

// Per-category exceptions where one category departs from its archetype.
export const categoryOverrides: Record<string, {add?: PanelModule[]; remove?: PanelModule[]}> = {
  florist: {remove: ["inventory", "event_decor"]},
  formalwear: {remove: ["event_operation"]},
  security: {add: ["event_operation"], remove: ["delivery"]},
};

// Capabilities still authorize server actions; modules only decide what the panel shows.
export const moduleCapability: Partial<Record<PanelModule, Capability>> = {
  inventory: "inventory", event_operation: "logistics", event_site: "global_planning", event_suppliers: "global_planning", guest_list: "global_planning",
};

export function panelModules(category: string | null): Set<PanelModule> {
  const set = new Set(archetypeModules[categoryArchetype[category ?? ""] ?? "other"]);
  const o = category ? categoryOverrides[category] : undefined;
  o?.add?.forEach(m => set.add(m));
  o?.remove?.forEach(m => set.delete(m));
  return set;
}
```

Para ligar o arquivo:

- `NavigationItem` em `src/lib/portal-navigation.ts:3` ganha `module`.
- `getNavigationForRole` (`:33`) passa a filtrar com `panelModules(config.category)`.
- O rótulo de `/profissional/planejamento` varia: "Planejamento global" no arquétipo `planning` e "Eventos dos clientes" nos demais.
- `eventos/[id]/page.tsx:32-34` troca `hasCapability` por `panelModules`.
- `module` sozinho não autoriza nada: `guest_list` continua dependendo de `share_planning` no banco, e `guest_summary` precisa de um RPC agregado novo, sem nomes.

## Achados

Os achados estão completos, no formato de `docs/qa/README.md`, em [2026-12-02/completo/fornecedor/achados.md](2026-12-02/completo/fornecedor/achados.md). Resumo:

| Severidade | Achado | Local |
| --- | --- | --- |
| média | Contratado sem cerimonial não encontra o planejamento compartilhado no menu | `src/lib/portal-navigation.ts:16` |
| média | O contrato do fornecedor não leva ao evento do cliente nem informa o compartilhamento | `/contratos/[id]`, `client_contracts.event_id` nulo |
| média | O acesso do contratado cobre todos os eventos pessoais do cliente e não expira | `202612010001_romam_contract_planning_access.sql:14-18` |
| média | `logistics` não tem efeito; a Operação depende de `inventory` | `src/app/(workspace)/eventos/[id]/page.tsx:34` |
| baixa | A aba "Decoração" aparece para a locação | `src/app/(workspace)/eventos/[id]/page.tsx:18,32` |
| baixa | `?tab=guests` sem compartilhamento cai numa página de erro técnica | `src/components/planning/planner.tsx:77`, `src/components/workspace/error.tsx:6` |
| baixa | `?tab=gifts` sem compartilhamento mostra o guia sem dados | `src/components/planning/planner.tsx:77,86` |
| baixa | Módulos ocultos no menu abrem pela URL (por exemplo, `/acervo` para o fotógrafo) | `src/lib/portal-navigation.ts:33` (gate só no menu) |
| baixa | Buffet e espaço não recebem a contagem de convidados sem a lista nominal | `share_planning` é um único booleano |
| baixa | O texto da lista de convidados fala com o cliente, não com o fornecedor | `src/components/planning/planner.tsx:46` |
| baixa | O atalho "Início" aparece na própria tela de início em 390 px | `src/lib/portal-navigation.ts:5` |

Não há achados de severidade alta. Nenhum dado privado vazou: o DJ sem compartilhamento não leu convidados nem presentes, e a floricultura com contrato pendente não viu o evento do cliente3.
