# Entender a arquitetura do Romam

O projeto usa Next.js App Router, React 19 e TypeScript estrito. PostgreSQL, autenticação, Storage e Realtime são fornecidos pelo Supabase. Os nomes técnicos `decpro_*` permanecem por compatibilidade com os contratos existentes.

| Local | Responsabilidade |
| --- | --- |
| `src/app` | Rotas, layouts e ações de servidor |
| `src/components` | Interface compartilhada e módulos do produto |
| `src/lib` | Identidade, acesso, validação, consultas e serviços |
| `src/styles` | Tokens, identidade e estilos globais |
| `supabase/migrations` | Evolução ordenada do schema, funções e políticas |
| `tests` | Testes `node:test`, componentes e PostgreSQL descartável |
| `scripts` | Fixtures e auditorias com requisitos específicos |

## Identidade e acesso

As páginas e ações autenticam a sessão e verificam relações com contas, organizações e registros. O banco aplica RLS e guardas por usuário, empresa e vínculo. Um identificador recebido do navegador não concede acesso. Funções com privilégios elevados exigem autorização explícita e caminho de busca restrito.

Server Components são o padrão. Componentes cliente atendem formulários, chat, navegação e outras interações. Dados privados não entram em cache compartilhado. Guardas administrativos, cookies e autenticação existentes permanecem separados dos helpers de apresentação.

## Painel por tipo de fornecedor

A categoria do fornecedor tem duas leituras. As capacidades (`src/lib/category-capabilities.ts`, gravadas em `provider_category_capabilities`) dizem o que a categoria pode usar. O arquétipo (`src/lib/panel-archetypes.ts`) diz o que o painel mostra: cada uma das 21 categorias pertence a um de oito arquétipos, e cada arquétipo lista os módulos visíveis.

`getNavigationForRole` em `src/lib/portal-navigation.ts` exige a capacidade e o módulo de cada item. Os layouts e o `WorkspaceFrame` só consomem essa função. Dentro do evento, `eventos/[id]` usa os mesmos módulos para a aba de decoração.

Esconder um módulo não é autorização. As rotas e guardas continuam iguais, e os dados privados do cliente seguem `client_contracts.share_planning` no banco. Sem compartilhamento, o planejamento mostra ao fornecedor um estado vazio, sem dados.

## Dados financeiros e mensagens

`decpro_client_expenses` reúne propostas aceitas e registros financeiros históricos, sem duplicação. A lista paginada e o resumo utilizam essa mesma leitura. Não há criação automática de pagamento ou contrato no aceite.

Mensagens novas registram o fornecedor remetente para preservar o lado após mudanças de equipe. Mensagens históricas entre profissionais sem lado comprovável não recebem novos recibos por inferência; os recibos existentes permanecem. O histórico cliente/fornecedor tem lado identificável pelo cliente da conversa.

Abrir o chat atualiza somente os avisos pessoais das mensagens recebidas. Preferências, dispensas e avisos dos colegas são preservados. As migrations preparadas estão listadas em [setup](setup.md).
