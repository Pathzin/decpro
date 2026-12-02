# DecPro 2.0 — etapa 03/04

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Implementação e validação locais em 20/10/2026. Foram lidos os relatórios das etapas 01 e 02 e conferidos `git status`, os diffs e os módulos existentes. O trabalho anterior de marketplace, perfis, conversão e landing foi preservado. Não houve acesso de escrita ao Supabase remoto, alteração de `.env` ou de produção, commit, push ou deploy.

## 1. Funcionalidades existentes reaproveitadas

| Frente | Implementação existente e resultado da revisão |
| --- | --- |
| Dashboard e financeiro | Dashboard operacional, métricas comerciais, próximos eventos, planejamento e contas a receber; `financialTotals`, `decpro_receivables_summary`, mesmas transações de receita/despesa e resumos por organização. Não foi criado outro dashboard ou livro financeiro. |
| Clientes e comercial | Clientes vinculados ao Auth, leads, atividades, leitura do atendimento, conversas e solicitações; propostas com versões publicadas, aceite e histórico imutável. |
| Contratos e parcelas | Mesmo contrato derivado da versão aceita, documento congelado, assinatura/revisão explícitas, entrada/parcelas, pagamentos informados/confirmados, vencimentos relativos, cancelamento e histórico. Recebimentos alimentam o financeiro existente. |
| Eventos e calendário | Cadastro/intake existente, ligação ao lead, checklist por categoria, tarefas, agenda, convidados, grupos e mesas. A ativação comercial mantém o estado operacional do evento. |
| Acervo e operação | Reservas por intervalo, pico de ocupação, indisponibilidade por carga ainda não devolvida, etapas de separação/carga/retorno, avarias e histórico. Suítes existentes verificam conflitos, baixa/devolução e relações entre organizações. |
| Parceiros e comunicação | Mesmos fornecedores parceiros, `event_suppliers`, solicitações, conversas entre participantes, notificações e preferências. Não foi criado um segundo fluxo de mensagens. |
| Sites | Quatro templates (`classic`, `minimal`, `romantic`, `modern`), cores, conteúdo/FAQ/seções, preview autorizado, slug, publicação explícita, imagens otimizadas, galeria, programação pública seletiva e RSVP por convite individual. Fontes são definidas pelos templates existentes. |
| Assist | Contextos autorizados por ferramenta/evento, consentimento, quota distribuída, limites de entrada/resposta, timeout, segredo exclusivamente no servidor e resposta textual. O modelo continua sem ferramentas ou ações de banco, financeiras e contratuais. |
| Administração | Mesmos controles de organizações, clientes/profissionais, categorias, marketplace, planos, pagamentos e indicadores; moderação, verificação, auditoria e documentos privados. Login explícito, desafio administrativo e liberação sensível continuam separados. |

A auditoria usa leitura dos caminhos envolvidos, migrations e testes locais. Não substitui homologação do banco realmente instalado ou teste de carga com conexões concorrentes em Supabase.

## 2. Melhorias efetivamente implementadas

### Gestão profissional

- O resumo de solicitações no lead apresenta os campos específicos do serviço com os **rótulos capturados na solicitação**, sem depender da categoria atual. Antes, os objetos `service_details`/`service_fields` eram concatenados ao texto como `[object Object]`. Campos técnicos não são exibidos; notas e dados comerciais existentes permanecem disponíveis.
- As oito Server Actions de contratos rejeitam entradas longas ou ambíguas antes de qualquer mutação. Foram removidos os cortes silenciosos de UUID, hash, data e valor. Um texto como `2026-01-01garbage` não pode virar uma data válida por truncamento. Campos repetidos ou arquivos em campos textuais também são recusados. Valores monetários continuam como texto decimal até o PostgreSQL; não foi introduzido cálculo monetário com ponto flutuante no servidor.
- Foi preparada a migration **200004**, corrigindo uma falha reproduzida de integração: um perfil inicializado pode não ter cidade/UF, mas a ativação do contrato tentava copiar essa localização nula para `suppliers`, abortando a revisão da assinatura e a integração inteira. A projeção opcional para parceiro agora espera localização realmente preenchida. Contrato, checklist, estágio comercial e financeiro continuam no mesmo fluxo.
- O parceiro existente é reutilizado. Após completar a localização, o próximo refresh do contrato pode criar o vínculo faltante, sem duplicação. Não há cidade inventada, novo contrato paralelo ou backfill silencioso.

### Sites e AssistIA

- O formulário do site preserva os valores após erro de salvamento. O helper compartilhado também foi corrigido para restaurar **cada FAQ separadamente**, em ordem; antes, `FormData.get()` repetia a primeira pergunta/resposta em todos os campos de mesmo nome. Checkbox, select e textarea são preservados; arquivos não são restaurados artificialmente.
- A troca dos templates existentes foi exercitada mantendo história, FAQ, galeria, publicação e convites privados já emitidos. Não foi necessário mudar a estrutura de sites ou seu modelo de privacidade.
- O Assist remove CPF/CNPJ, contatos e tokens **antes** de limitar o tamanho do texto. Antes, o corte podia impedir o reconhecimento de um token que atravessasse o limite; CNPJ também não tinha tratamento específico. As chaves `cpf`/`cnpj` foram acrescentadas à exclusão de contexto. Isso complementa as projeções mínimas autorizadas do SQL; não torna texto livre uma fonte segura para documentos.
- A validação de ferramenta, evento e categoria é compartilhada entre ação e gateway. Escopo malformado, campos repetidos e arquivos textuais não consomem quota nem chegam ao modelo. Eventos válidos de outra organização continuam sendo recusados pelos guards existentes no banco.
- Em falha do provedor, pergunta, evento, categoria e consentimento permanecem no formulário. Há estado ocupado acessível e proteção imediata contra envio duplo. Não foi adicionada persistência da conversa ou execução automática de ações.

### Administração

- Paginador reutilizável com tamanho explícito: filas de verificação/moderação e cadastros sensíveis usam os **24 registros retornados por suas RPCs**; listas de empresas/histórico mantêm 25. O 25º/49º registro não fica atrás de um botão indevidamente desabilitado.
- Paginação do histórico financeiro preserva a página da lista principal. Links da auditoria de confiança preservam filtro e página da fila. O componente lê a chave correta de cada coleção.
- Se um documento privado não recebe URL assinada, a fila mostra indisponibilidade; não apresenta link sem destino nem checkbox de conferência daquele documento. O acesso continua exigindo a liberação sensível e as permissões existentes.
- Nenhuma mudança no modelo de autenticação, concessão de selos ou privilégios administrativos.

As alterações reutilizam os componentes, classes, cores, fontes e layouts atuais. Nenhum CSS de produto foi alterado nesta etapa.

## 3. Arquivos alterados nesta etapa

| Grupo | Arquivos |
| --- | --- |
| Gestão | `src/app/(workspace)/comercial/leads/[id]/page.tsx`; `src/components/commercial/request-summary.tsx` (novo); `src/lib/commercial/types.ts`; `src/app/contratos/actions.ts`; `src/lib/contracts/form-input.ts` (novo) |
| Formulários/sites | `src/components/action-form.tsx`; `src/lib/forms/restore-values.ts` (novo); `src/components/event-sites/manager.tsx` |
| Assist | `src/app/assist-actions.ts`; `src/lib/assist/input.ts` (novo); `src/lib/assist/context.ts`; `src/lib/assist/provider.ts`; `src/components/assist/panel.tsx` |
| Admin | `src/lib/admin-pagination.ts` (novo); `src/components/admin/admin-collection.tsx`; `src/components/admin/payment-history.tsx`; `src/components/admin/sensitive-records.tsx`; `src/components/admin/trust-console.tsx` |
| Banco local | `supabase/migrations/202610200004_decpro_contract_supplier_sync.sql` (nova, pendente) |
| Testes | `tests/management-sites-admin-v2.test.mjs` (novo, 13 testes); `tests/assist-provider.test.mjs` (carregamento do helper compartilhado) |
| QA | `scripts/audit-management-sites-admin-v2.mjs` e `scripts/management-fetch-adapter.cjs` (novos); `scripts/landing-audit-fixture.mjs` (tabelas operacionais opcionais e offset real no transporte isolado) |
| Evidências | Este relatório e `docs/audits/decpro2-03/` |

`src/lib/commercial/types.ts` e o transporte de QA já tinham alterações da etapa 02; elas foram preservadas e estendidas. Outros arquivos anteriormente modificados não fazem parte desta entrega. Relatórios gerados por testes em caminhos antigos foram restaurados quando estavam limpos no início.

## 4. Migrations criadas e dependências

**Nenhuma migration foi aplicada remotamente.** As três pendentes anteriores conservaram seus hashes. Ordem de revisão/aplicação manual, após conferir os pré-requisitos anteriores até `202610170005`:

| Ordem | Arquivo | Dependência funcional |
| --- | --- | --- |
| 1 | `202610200001_decpro_public_discovery.sql` | Busca pública por termos/categoria/região e ordenação global antes da paginação. Sem ela, permanece a compatibilidade limitada documentada na etapa 01. |
| 2 | `202610200002_decpro_public_services.sql` | Serviços/pacotes e detalhes opcionais nos perfis; sem ela, editor informa indisponibilidade e preserva os controles anteriores. |
| 3 | `202610200003_decpro_client_requests.sql` | Acompanhamento paginado das solicitações do cliente; sem ela, o fluxo existente de conversas/propostas permanece disponível. |
| 4 | `202610200004_decpro_contract_supplier_sync.sql` | Correção da projeção de parceiro ao sincronizar contrato com evento, sobre a função canônica já existente. |

A 200004 substitui **uma função interna**, preservando OID, assinatura, ACL e `search_path=''`. Não cria tabela, índice ou política RLS, não concede acesso a RPC interna e não altera registros existentes durante sua aplicação. Não modifica documento assinado, versão aceita, pagamentos ou histórico. O caminho da função mantém locks, idempotência e os limites de tenant existentes.

Foi incluída uma verificação da definição previamente revisada, normalizando apenas as quebras de linha. Se houver customização remota desconhecida, a migration **aborta**, em vez de sobrescrevê-la. O operador deve revisar essa divergência; não deve retirar a proteção para forçar aplicação.

**Parecer local:** a 200004 passou na cadeia completa de migrations e nos testes de integração/ACL/RLS. Adequada à revisão manual sobre o baseline declarado. O estado remoto não foi consultado; compatibilidade com intervenções manuais e histórico efetivamente instalado precisam ser conferidos pelo responsável antes da execução.

## 5. Testes executados e resultados

| Verificação | Resultado final |
| --- | --- |
| `npm test` | **732/732 passaram**, zero falhas, cancelamentos ou testes ignorados |
| Novos testes | **13** testes de gestão/sites/Assist/admin: rejeição de entradas sem RPC, FAQs repetidas, paginação/URLs, documento indisponível, campos de categoria, minimização, quota, templates/convites, integração financeira, identidade/ACL/RLS e desafios administrativos |
| `npm run lint` | Passou, sem erros ou avisos |
| `npm run build` | Passou, incluindo TypeScript; aviso já conhecido de fallback da fonte Google Sans Flex |
| `git diff --check` | Passou |
| Chrome + Next de produção + PostgreSQL local | **22 verificações de viewport**, cinco cenários funcionais, zero erros de console, sem rolagem horizontal ou elementos interativos aninhados inválidos nas telas verificadas |
| Preservação | **48 hashes** conferidos: migrations históricas/pendentes anteriores, `.env.local`, manifesto e lockfile permanecem iguais ao início |

Integração nova exercitada em PostgreSQL isolado: lead ligado a evento → proposta com total decimal recalculado → versão aceita → contrato idempotente → assinatura física/revisão explícita → recebimento idempotente → uma receita por pagamento. Outra organização não consegue registrar recebimento nem consultar seus valores. A suíte também confirma que o vínculo de parceiro é criado uma única vez depois que a localização real é preenchida.

As suítes já existentes de acervo/operações, contratos/parcelas, planejamento, sites/RSVP, confiança e autenticação foram incluídas na execução completa. Cobrem conflitos de reserva, saldos/parcelas, recálculo de vencimentos relativos, versões imutáveis, limites de acompanhantes, rotação de convite, isolamento e barreiras administrativas.

No navegador, lead, editor de sites e fila de verificações foram verificados em **1440, 1024, 768, 430, 390 e 360 px**. Assist e site público foram verificados em 1440/390 px. Foram usados dados de QA no banco efêmero, transporte Auth sintético e indisponibilidade de IA simulada localmente. Não houve chamada a modelo externo. A falha de slug duplicado foi provocada no SQL real local para testar retry.

Evidências: [testes](audits/decpro2-03/tests.log), [lint](audits/decpro2-03/lint.log), [build](audits/decpro2-03/build.log), [navegador](audits/decpro2-03/browser/report.json), [editor mobile](audits/decpro2-03/browser/site-editor-390.png), [admin desktop](audits/decpro2-03/browser/admin-verification-1440.png) e [preservação](audits/decpro2-03/preservation.json).

## 6. Problemas corrigidos

1. Truncamento de valores antes da validação de comandos contratuais/financeiros.
2. Objetos de detalhes da solicitação apresentados como texto ilegível no lead.
3. Falha de ativação/sincronização por localização ausente no perfil — correção SQL preparada, ainda dependente de aplicação manual.
4. Perda dos valores do editor de site após erro; restauração incorreta de campos repetidos no helper compartilhado.
5. CNPJ e tokens na fronteira de truncamento não removidos corretamente do contexto do Assist.
6. Escopo inválido consumindo tentativa do Assist e perda da pergunta após falha do provedor.
7. Paginação administrativa incompatível com 24 linhas e perda de filtros/páginas entre coleções.
8. Documento privado indisponível exibido como link sem destino.

## 7. Pendências reais e bloqueios

- **Banco remoto:** 200001–200004 continuam pendentes. As correções de frontend são locais; a falha SQL de sincronização permanece no ambiente remoto até a revisão/aplicação da 200004.
- **Identidade de contrato:** o fluxo validado vincula o evento antes de emitir o contrato. Contratos comerciais já emitidos sem evento não recebem vínculo retroativo automaticamente: `decpro_receipt_guard` torna `event_id` parte da identidade imutável. Alterar isso exigiria um desenho explícito de vínculo operacional separado da identidade/documento; não foi contornado um guard de histórico para simular integração.
- **Perfil incompleto:** a nova correção não cria fornecedor parceiro sem localização. Completar cidade/UF permite a projeção no próximo refresh de contrato; não foi instalado um job ou backfill de dados antigos.
- **Personalização de fontes/sites:** os quatro templates continuam usando suas fontes existentes. Não há novo seletor independente de fontes nem domínio próprio por evento; URLs existentes usam `/e/[slug]`. Esses pontos não foram apresentados como funcionalidades novas concluídas.
- **Homologação externa:** publicação/Storage/Reatime, entrega real de notificações, respostas do provedor de IA e configuração efetiva do Supabase precisam de validação no ambiente apropriado. Os testes isolados não confirmam essa configuração e não alteraram credenciais para ativá-la.

## 8. Riscos a resolver antes do lançamento

1. Conferir histórico e definições do banco real antes da aplicação ordenada; uma divergência da função de contratos deve ser revisada, não sobrescrita.
2. Homologar o ciclo completo com duas organizações reais de teste, cliente, assinatura, recebimento, convite privado e moderação. Validar concorrência e carga fora do PGlite serializado.
3. Medir busca e operações com volume real. A medição de 5 mil fornecedores da etapa 02 continua sendo local/WASM, não um SLA de produção. Não foram adicionados índices sem medição.
4. Resolver a cadeia de dependências de desenvolvimento já documentada na etapa 01 por atualização compatível. Não houve `audit fix --force`, downgrade de Next/ESLint ou alteração de dependências nesta etapa.
5. A minimização de texto do Assist é uma camada complementar; dados sensíveis devem continuar fora dos campos livres e das projeções autorizadas. Consentimento, limites e revisão humana permanecem necessários. Nenhuma autorização do modelo substitui autorização no servidor/banco.

O escopo foi concluído como evolução incremental local, com as dependências e limitações acima explicitadas. Não houve reconstrução de módulos ou mudança da identidade visual aprovada.
