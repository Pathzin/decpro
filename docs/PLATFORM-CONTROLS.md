# Controles globais da plataforma

Implementação local de perfis demonstrativos e acesso manual. Não houve commit, push, deploy ou alteração do Supabase remoto.

## 1. Arquivos desta entrega

Banco:

- `supabase/migrations/202610150002_decpro_platform_controls.sql`.

Acesso e cadastro:

- `src/app/auth/actions.ts`.
- `src/lib/registration-access.ts`.
- `src/lib/subscription.ts`.
- `src/app/aguardando-liberacao/page.tsx`.

Administração:

- `src/app/sitedoamor/(panel)/configuracoes/page.tsx`.
- `src/app/sitedoamor/(panel)/liberacoes/page.tsx`.
- `src/app/sitedoamor/platform-actions.ts`.
- `src/app/sitedoamor/actions.ts`.
- `src/components/admin/admin-shell.tsx`.
- `src/components/admin/manual-registrations.tsx`.

Apresentação dos demos nas consultas já existentes:

- `src/components/marketplace/providers.tsx`.
- `src/lib/marketplace/data.ts` — apenas tipo opcional do demo.
- `src/lib/marketplace/demo.ts`.
- `src/lib/growth/types.ts`.
- `src/components/growth/public-provider.tsx`.
- `src/components/growth/demo-profile.tsx`.
- `src/components/landing/continuation.tsx` (removido em 03/12/2026, landing antiga sem uso).
- `src/app/p/[slug]/page.tsx`.

Validação:

- `tests/platform-controls.test.mjs`.
- `tests/auth.test.mjs` — transporte de teste passa a responder ao modo de cadastro.
- `tests/registration-publication.test.mjs` — RPC sem argumentos aceita objeto vazio no transporte de teste.
- `tests/account-provider-partnerships.test.mjs` — verifica a otimização no ranking real preservado.
- `scripts/landing-audit-fixture.mjs` — opção de consultar vínculos reais locais e propagar a sessão administrativa de teste.
- `scripts/audit-platform-controls.mjs`.
- `docs/audits/platform-controls/` — evidências locais e estado final do Git.

O repositório já continha alterações anteriores; elas foram preservadas. A lista acima identifica o trabalho deste pedido. Os testes também regeneram os relatórios locais de segurança/performance existentes.

## 2. SQL para revisão e aplicação manual

Arquivo completo: [202610150002_decpro_platform_controls.sql](../supabase/migrations/202610150002_decpro_platform_controls.sql).

Aplicar manualmente **depois de `202610150001_decpro_registration_publication.sql`**. Nenhuma migration anterior foi editada nesta entrega. Os dois controles começam desligados. A reaplicação local da migration foi testada: preserva flags, organizações, assinaturas e os helpers sem criar delegações recursivas.

As definições reais de cadastro e assinatura preexistem no projeto Supabase; os testes locais usam seus contratos modelados na suíte existente. Esta entrega não executou a migration nem criou contas no ambiente remoto. O roteiro abaixo deve ser repetido em homologação após a revisão/aplicação manual.

## 3. Persistência dos controles

`platform_settings` possui uma única linha, com `show_demo_profiles`, `manual_access_mode`, `updated_at` e `updated_by`. Não existia uma configuração global equivalente. Alterações registram ator, chave, valor anterior, novo valor e horário no histórico administrativo existente `decpro_admin_activity`.

## 4–6. Perfis demonstrativos e isolamento

`decpro_demo_providers()` gera cinco apresentações determinísticas para cada categoria **ativa consultada no momento**, somente quando o controle estiver ligado. Não há lista fixa de categorias nem inserção de demos em tabelas reais. Uma categoria nova recebe cinco apresentações automaticamente; desativá-la as remove.

Cada apresentação tem identificador `demo-...`, `is_demo=true`, nome e slug distintos, descrição, serviços, cidade/UF, regiões e portfólio ilustrativo. As cidades declaradas são Assis, Cândido Mota, Palmital, Marília e São Paulo/SP, com atendimento ilustrativo também nas três primeiras. Os filtros geográficos continuam sendo respeitados; os demos não fingem atender qualquer cidade pesquisada.

As imagens são assets WebP locais já usados pela landing, com seleção por características da categoria e alternativa institucional para categorias novas. Não há API externa ou hotlink. Avaliações, verificação, contratos, preços e disponibilidade não são inventados. A interface mostra “Perfil demonstrativo” e ausência de avaliações/disponibilidade.

O ranking real permanece em um helper privado. O resultado das consultas existentes completa a página com demos **depois de todos os profissionais reais compatíveis**, inclusive entre páginas. Total e paginação incluem ambos; previews continuam limitados a dois. Filtros de verificação, avaliação, favoritos, preço conhecido, tipo de evento e disponibilidade confirmada não passam a atribuir essas propriedades aos demos.

A busca pública regional, os cards da landing que usam essa busca, o catálogo autenticado, os previews e as recomendações que usam o ranking compartilhado recebem a mesma integração. Demos não tornam páginas vazias elegíveis para indexação; seus perfis têm `noindex` e não publicam schema de empresa real. A telemetria atual e legada conta apenas resultados reais.

## 7. Bloqueio de operações comerciais

O card de demo abre seu perfil público de apresentação e não oferece favorito persistente nem comparação comercial. O perfil substitui os fluxos comerciais por uma explicação: “Este é um perfil demonstrativo criado para apresentar os recursos do DecPro.” Não envia requisição de conversa, proposta ou pagamento.

Os identificadores de demonstração não são UUIDs e não existem em `provider_profiles`. As RPCs reais continuam exigindo UUIDs, autorização e relações reais; chamadas forjadas são rejeitadas e não criam registros. Não foram alteradas regras de capacidade, reservas, financeiro ou contratos.

## 8–11. Acesso manual, SaaS e preservação de contas

`organization_access` registra o modo de entrada **na criação da organização**, sob lock da configuração. Ausência de registro em uma organização antiga significa fluxo SaaS. Alterar o controle global não muda esse registro.

Com modo manual, o cadastro existente continua salvando dados, categoria e rascunho privado, mas vai para `/aguardando-liberacao`, sem planos ou cobrança. A organização continua `pending` e os guards existentes negam acesso completo. Acesso direto a `/planos` também redireciona para a espera; a seleção de assinatura é protegida no banco.

O administrador abre `/sitedoamor/liberacoes?queue=manual`, vê profissional, empresa, categoria e data, e confirma “LIBERAR ACESSO” ou “Recusar / Bloquear”. A nova RPC administrativa usa o fluxo legado nas organizações SaaS e uma concessão explícita nas manuais. O histórico registra `manual_access_granted`; `granted_at` e `granted_by` identificam a concessão. A assinatura inicial permanece sem pagamento confirmado e nenhum pagamento é criado.

Com o controle desligado, cadastros novos seguem o cadastro → planos → contratação/WhatsApp → confirmação/liberação existentes. Organizações antigas, assinaturas pagas e concessões manuais anteriores são preservadas. Bloqueio explícito continua retirando acesso.

## 12. Autorização, RLS e cache

As duas tabelas novas têm RLS habilitado e nenhum acesso direto para `anon`, `authenticated` ou `service_role`. A interface não lê configurações privadas anonimamente. O servidor verifica `requireAdmin`; as RPCs administrativas exigem o desafio administrativo vigente via `decpro_assert_platform_admin`. Enviar `isAdmin` ou modo manual pelo navegador não concede autorização.

Somente a consulta autenticada do próprio modo de cadastro é exposta ao profissional. Helpers de geração, triggers e cópias das consultas reais são privados, sem `EXECUTE` para os papéis da API. Os grants das RPCs públicas existentes são mantidos.

Após alterar um controle, a Server Action invalida o layout raiz com `revalidatePath('/', 'layout')`, abrangendo landing, busca pública, perfis e marketplace. As consultas ao Supabase não possuem cache persistente adicional; o `cache` do React só deduplica a leitura da renderização. Uma página já aberta em outro navegador atualiza na próxima navegação/requisição; não há push entre navegadores.

## 13–15. Validação

- `npm test`: **511 testes passaram**, sem falhas.
- Testes específicos finais: **11 passaram**, cobrindo os cenários A–P, reaplicação da migration, telemetria sem demos e cadastro real via Server Action com PostgreSQL local.
- `npm run lint`: passou sem erros ou avisos.
- `npm run build`: passou; permanece o aviso preexistente de métricas de fallback da fonte Google Sans Flex.
- Chrome local de produção: **9 verificações em 4 sessões isoladas, sem erros de console ou requisições**. Evidências em `docs/audits/platform-controls/report.json` e capturas na mesma pasta. Todas as requisições Supabase do processo de QA são interceptadas e executadas no banco local isolado. As contas de teste não são criadas no Supabase remoto.

## 16. Roteiro manual em homologação

1. Revisar e aplicar a migration nova após a anterior. Entrar como administrador em `/sitedoamor`, completar a verificação e abrir “Configurações da plataforma”.
2. Com demos desligados, abrir uma busca pública e `/cliente/explorar/fotografos`: apenas profissionais reais devem aparecer.
3. Ativar “Mostrar perfis demonstrativos”, confirmar, e repetir a busca em Assis/SP: cinco demos da categoria devem complementar os reais, sempre depois deles. Abrir o perfil de um demo, conferir identificação, imagem, mensagem comercial e ausência de ação real.
4. Usar categoria diferente, cidade não atendida e filtros de verificação/disponibilidade: não devem surgir demos incompatíveis. Conferir paginação e preview com mais de 12 resultados. Abrir a página em 390px e desktop.
5. Criar uma categoria ativa de homologação: cinco demos ficam disponíveis automaticamente. Desativar a categoria: seus demos desaparecem. Desligar o controle: todos os demos desaparecem, sem retirar os reais.
6. Com modo manual desligado, cadastrar um novo profissional: deve seguir para `/planos`, usando o fluxo SaaS existente.
7. Ativar modo manual e confirmar. Em sessão nova, cadastrar outro profissional com categoria: deve ir para a espera, sem cobrança. Abrir `/dashboard` e `/planos` diretamente: permanece na espera.
8. No admin, abrir “Liberações” → “Aguardando liberação manual”. Conferir categoria/data e liberar o novo cadastro. Na sessão profissional, navegar novamente: acesso completo. Conferir auditoria manual e assinatura ainda sem pagamento confirmado.
9. Desligar modo manual: o acesso já concedido continua válido e o próximo cadastro volta aos planos. Conferir que uma assinatura paga anterior permaneceu intacta.
10. Bloquear o cadastro manual pelo admin: acesso negado. Reativar explicitamente: acesso restaurado, sem registrar pagamento.
11. Com usuário comum, tentar consultar as tabelas de configurações ou executar RPC de alteração: deve receber negação. Repetir como admin sem desafio: também negado; com desafio vigente: permitido e auditado.

## 17. Estado final do Git

O estado completo está em `docs/audits/platform-controls/git-status.txt`. A árvore já estava modificada antes deste pedido. Nenhuma alteração anterior foi descartada e nenhum commit/push foi realizado.
