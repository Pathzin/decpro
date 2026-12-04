# QA de fluxos: modo completo, 02/12/2026

Agente: qa-fluxos. Servidor local `http://127.0.0.1:3001`, banco de teste, dados do seed. Sessões `fluxos-*` (c1, c2, c3, cer, eq, dj, flo, anon). Viewport principal de 390 px; 1440 px onde o layout muda (gastos, chat, dashboard, planejamento). Prints e logs ficam nesta pasta.

Ações gravadas no banco de teste pelo navegador: uma solicitação de orçamento de cliente1 para a floricultura, a proposta v1 da floricultura (R$ 4.000), o aceite dessa proposta por cliente1 e três mensagens de chat. Nenhum dado do seed foi apagado. O contrato pendente de cliente3 continua pendente.

## Fluxos percorridos

| Fluxo | Esperado | Observado | Resultado |
|---|---|---|---|
| Busca anônima até o perfil | `/buscar` lista os fornecedores; o perfil abre, e conversar ou pedir orçamento leva a `/entrar?next=...` | Igual ao esperado; landing de categoria `/cerimonialista/sao-paulo-sp` abre; sem erros de console nem requisições com falha | OK (`anon-buscar-390.png`, `anon-perfil-cerimonial-390.png`) |
| `/planos` anônimo | Suspeita: redireciona para `/entrar` | Redireciona. A página é a escolha de plano da empresa pendente (`requirePendingWorkspace`) e está em `privateRoots` de `src/proxy.ts:24`; nenhum link público aponta para ela | Por design, sem achado (`anon-planos-390.png`) |
| Cliente1 pede orçamento | O pedido é enviado e aparece para o fornecedor | Enviado; aparece em `/cliente/solicitacoes` e no `/comercial/propostas` da floricultura com o aviso "Novo lead" | OK (`c1-solicitacao-enviada-390.png`, `flo-propostas-390.png`) |
| Fornecedor responde com proposta | A proposta é enviada e aparece para a cliente | Enviada, com aviso "Proposta recebida" para a cliente. Logo após salvar, a tela mostra "Rascunho · v1" junto de "Proposta salva e enviada"; depois do reload, mostra "Enviada" | OK com achado baixo |
| Aceite e orçamento | O aceite compromete o valor da versão aceita | Disponível de R$ 39.350 para R$ 35.350 (-R$ 4.000); o fornecedor vê "Aceita · v1" e recebe o aviso "Proposta aceita" | OK (`c1-proposta-aceita-390.png`, `flo-proposta-aceita-390.png`) |
| Dupla contagem em `/cliente/gastos` | O registro ativo substitui a proposta na soma (PRODUCT.md) | A proposta aceita da Couto (R$ 23.000) e o contrato ativo da Couto (R$ 22.650) entram juntos na soma: R$ 45.650 | QUEBRADO, alta |
| Chat e recibos | O destinatário lê, o remetente vê "Lida", e a abertura reconhece só os avisos pessoais | Cliente para cerimonialista: ao abrir, os 3 avisos de mensagem da titular (5 para 2) são reconhecidos, e os 5 da equipe continuam não lidos. Cliente1 vê "· Lida". Floricultura para cliente1: 8 para 7, e "Proposta recebida" continua não lida | OK nos avisos; QUEBRADO na atribuição de lado para a equipe (alta) |
| Sinalização de contrato | O site não gera contrato; o contrato só fica ativo depois da confirmação das duas partes | O texto "O Romam não gera nem assina contratos" aparece. O contrato de cliente3 aparece como "Aguardando sua confirmação" ou "Rascunho" para a cliente e "Rascunho" para a floricultura, nunca como confirmado | OK; achados baixos de texto e data |
| Planejamento compartilhado com `share_planning` ligado | A cerimonialista vê os convidados de cliente1 | Vê 8 convidados (2 confirmados, 11 lugares), mesas e presentes; o cliente1 não tem presentes, e a lista aparece vazia dos dois lados | OK (`cer-c1-guests-390.png`) |
| Planejamento compartilhado com `share_planning` desligado | O DJ não vê os convidados de cliente2 | Não vê: as abas ficam ocultas e nenhum dado vaza. Pela URL direta `?tab=guests` ou `?tab=tables`, a tela mostra o erro genérico com o texto sobre migration | OK na permissão; achado médio no tratamento |
| Dashboard da cerimonialista | Suspeita: agenda livre e 0 eventos com contrato confirmado | Confirmado | QUEBRADO, média |
| Notificações | Recibos individuais | Comportamento correto, como descrito em Chat | OK |

## Achados

### Proposta aceita e contrato do mesmo fornecedor somados em dobro no orçamento
- Severidade: alta
- Perfil: cliente1@qa.test
- Rota: /cliente/gastos
- Viewport: 390 e 1440 px
- Evidência: `c1-gastos-390.png`, `c1-gastos-apos-aceite-390.png` e `c1-gastos-1440.png`. A proposta aceita "Couto Cerimonial — Casamento" (R$ 23.000) e o contrato "Ativo" da Couto (R$ 22.650) aparecem juntos. Com orçamento de R$ 85.000, o disponível ficou em R$ 39.350 = 85.000 - 23.000 - 22.650; depois do aceite da floricultura, em R$ 35.350. Pelo banco, os três contratos do seed têm `quote_id` nulo (`client_contracts.quote_id`).
- Causa provável: a deduplicação só reconhece contratos ligados por `quote_id`. Veja `supabase/migrations/202611280003_romam_proposal_expenses.sql:16`: `not exists(... c.quote_id=q.id ... status in ('confirmed','completed','breached','cancelled'))`. Nenhum dos fluxos que criam o registro grava `quote_id`: `decpro_create_contract` em `202610070007_decpro_marketplace.sql:104`, usado pelo seed e por `createContract` em `src/app/provider-actions.ts:54`, que hoje não tem UI, e `decpro_client_register_contract` em `202611280009_romam_contract_recognition.sql:44`, usado por "Registrar um contrato que fechei". Assim, a cliente que registra o contrato de um fornecedor com proposta aceita duplica o compromisso.
- Correção sugerida: vincular `quote_id` ao registrar ou confirmar o contrato quando houver proposta aceita do mesmo fornecedor e cliente (escolha explícita no formulário ou vínculo automático no RPC), em migration nova. Corrigir também o seed para criar o contrato a partir da proposta aceita.

### Na conversa da equipe, mensagens da própria empresa aparecem como enviadas pela cliente
- Severidade: alta
- Perfil: equipe-cerimonial@qa.test
- Rota: /conversas/9e0411c4-ac3a-44df-a1f6-cf2186610a43
- Viewport: 390 e 1440 px
- Evidência: `eq-chat-equipe-390.png` e `eq-chat-equipe-1440.png`. Todas as bolhas têm `data-own=false` e o rótulo "Mariana Costa:", inclusive "Que bom, Mariana! Vamos marcar uma conversa?" e "Combinado. Envio a proposta hoje.", escritas pela Couto. A titular vê essas mensagens como "Você" e com "· Lida".
- Causa provável: `src/components/marketplace/chat-window.tsx:115-116` decide o lado e o recibo por `m.sender_user_id === userId`. Em equipes, isso trata o colega como a outra parte e esconde o recibo "Lida" das mensagens da empresa. A arquitetura determina que mensagens novas registrem o fornecedor remetente para preservar o lado; esse dado não chega ao `ChatMessage` em `src/app/conversation-actions.ts:6`.
- Correção sugerida: incluir em `ChatMessage` o lado (`sender_provider_id` ou o equivalente) e usar "lado do usuário" em `data-own`, no rótulo e no recibo, mostrando o nome do colega quando o remetente for outro membro.

### O dashboard da cerimonialista mostra a agenda livre e 0 eventos com contrato confirmado
- Severidade: média
- Perfil: fornecedor-ceremonial@qa.test
- Rota: /dashboard
- Viewport: 390 e 1440 px
- Evidência: `cer-dashboard-390.png` e `cer-dashboard-1440.png`: "Sua agenda está livre", "Eventos ativos 0" e "Nenhum evento agendado". No mesmo dashboard aparecem "R$ 22.650,00 a receber" e o contrato ativo com cliente1, que tem casamento em 02/05/2027 visível em `/profissional/planejamento`. O contrato não tem data de serviço (`cer-contrato-cliente1-390.png` exibe "Definir data do serviço") e tem `event_id` nulo.
- Causa provável: `src/app/(workspace)/dashboard/page.tsx:22-25` conta e lista somente a tabela `events` da organização. Contratos do portal e eventos compartilhados pela cliente não entram.
- Correção sugerida: incluir no próximo evento e na contagem os contratos ativos (`service_date`, ou a data do evento da cliente como fallback) ou, no mínimo, trocar "agenda livre" por um aviso "1 contrato ativo sem data de serviço" com link para defini-la.

### A URL direta de convidados e mesas sem compartilhamento abre o erro genérico de migration
- Severidade: média
- Perfil: fornecedor-dj@qa.test
- Rota: /profissional/planejamento/104eeab8-bb30-494d-90b8-9ec96f129626?tab=guests (também `?tab=tables`)
- Viewport: 390 e 1440 px
- Evidência: `dj-c2-guests-url-direta-390.png` e `dj-c2-guests-url-direta-1440.png` mostram "Vamos tentar novamente. Não foi possível carregar estes dados... confira se a migration operacional foi aplicada". O console do servidor registra "Não foi possível concluir esta operação" (`dj-c2-guests-console.log`). Nenhum dado vaza, e as abas ficam ocultas na navegação (`dj-c2-overview-390.png`).
- Causa provável: `src/components/planning/planner.tsx:77` aceita qualquer `tab` da lista fixa antes de saber `private_allowed`; o RPC `decpro_planning_page` recusa a consulta, e o erro sobe até o boundary `src/components/workspace/error.tsx:6`.
- Correção sugerida: depois de ler `header.private_allowed`, cair para `overview` quando a aba pedida não estiver em `visibleTabs`, com o texto já existente "Convidados e mesas aparecem quando o cliente liberar o acesso." Uma alternativa é pedir `p_kind` só para abas permitidas.

### O composer do chat do fornecedor fica sob a barra inferior em 390 px
- Severidade: média
- Perfil: fornecedor-florist@qa.test (o layout é o mesmo de `/conversas/[id]`)
- Rota: /conversas/09431410-74d2-4cf6-9c01-05670bb59c1c
- Viewport: 390 px
- Evidência: `flo-chat-botao-enviar-coberto-390.png`. Ao abrir a conversa, o campo e o botão "Enviar" ficam atrás da navegação inferior: `elementFromPoint` no centro de "Enviar" retorna o botão "Abrir menu completo". Depois de rolar, o composer fica utilizável (`flo-chat-apos-rolar-390.png`). No chat da cliente, o botão não fica coberto.
- Causa provável: a altura do chat no workspace não desconta a barra inferior fixa. Os candidatos são o CSS do chat (`portal-module` em `src/components/marketplace/`) e o layout de `src/app/(workspace)/conversas/[id]/page.tsx`.
- Correção sugerida: reservar `padding-bottom` ou `scroll-margin` com a altura da barra inferior no layout do chat do workspace em telas pequenas.

### O texto de Orçamentos do fornecedor diz que o site gera contrato
- Severidade: baixa
- Perfil: fornecedor-florist@qa.test
- Rota: /comercial/propostas
- Viewport: 390 px
- Evidência: `flo-propostas-390.png`: "Quando o cliente aceitar, gere o contrato." e "Solicitação → proposta → aceite → contrato." O produto não exige nem gera contrato, e o detalhe do contrato diz "O Romam não gera nem assina contratos".
- Causa provável: o texto fixo em `src/app/(workspace)/comercial/propostas/page.tsx:11` e/ou em `src/components/commercial/quote-requests.tsx`.
- Correção sugerida: trocar por "Quando o cliente aceitar, o valor entra no orçamento dele. Se fecharem contrato fora do Romam, registre-o em Contratos."

### Logo após "Salvar e enviar", a proposta continua marcada como Rascunho
- Severidade: baixa
- Perfil: fornecedor-florist@qa.test
- Rota: /comercial/propostas/554f0bef-5df1-4381-8e63-e25a360b7ae7
- Viewport: 390 px
- Evidência: `flo-proposta-enviada-390.png`. A tela mostra "Rascunho · v1" com "Proposta salva e enviada." e "A cliente receberá acesso... ao marcar como enviada"; depois do reload, mostra "Enviada · v1".
- Causa provável: `saveAndSendProposal` em `src/app/comercial/actions.ts:41` não atualiza o estado exibido (falta `revalidatePath` ou `router.refresh`) depois do envio.
- Correção sugerida: revalidar a rota da proposta depois do envio, ou redirecionar para ela.

### A data do contrato aparece como o dia seguinte à noite em São Paulo
- Severidade: baixa
- Perfil: cliente3@qa.test
- Rota: /cliente/gastos/f675ea0d-194d-4275-a040-9b4a0227829e
- Viewport: 390 px
- Evidência: `c3-contrato-pendente-390.png`: "Data do contrato 03/12/2026", enquanto o histórico do mesmo contrato mostra "02/12/2026 Proposta criada". O registro foi criado às 22:4x de 02/12 no horário de Brasília.
- Causa provável: `client_contracts.contract_date` usa o padrão `CURRENT_DATE`, que segue o fuso UTC do banco; `decpro_create_contract` (`202610070007_decpro_marketplace.sql:104`) não informa a data.
- Correção sugerida: em migration nova, usar `(now() at time zone 'America/Sao_Paulo')::date` como padrão ou no RPC.

### Textos da aba de convidados e da visão geral voltados à cliente aparecem para o fornecedor
- Severidade: baixa
- Perfil: fornecedor-ceremonial@qa.test
- Rota: /profissional/planejamento/e37d4d15-dcef-491c-b5ea-151094588d22?tab=guests e /profissional/planejamento
- Viewport: 390 px
- Evidência: `cer-c1-guests-390.png` mostra "Lista privada: só você e quem organiza o evento veem.", "Ativar convites" e "Você não precisa montar site", textos escritos para a dona do evento. `cer-planejamento-global-390.png` e `cer-c1-checklist-390.png` mostram "Checklist: Nenhuma tarefa ainda", enquanto a cliente tem 6 tarefas (`c1-checklist-390.png`). As tarefas privadas da cliente podem estar ocultas de propósito, mas o card não deixa isso claro.
- Causa provável: `src/components/planning/planner.tsx:46` e `:135` não variam o texto por `role`.
- Correção sugerida: usar textos específicos para `role==="provider"` ("Lista compartilhada pela cliente") e ocultar "Ativar convites" para o fornecedor se ele não puder ativá-los. No checklist, usar "Nenhuma tarefa compartilhada com você".

## Console e rede

Sem erros de página (`agent-browser errors`) e sem requisições 4xx ou 5xx nas rotas percorridas. A única exceção é o erro de servidor esperado no caso do DJ (`dj-c2-guests-console.log`).

## Não coberto

- Cadastro de uma conta nova de cliente ou fornecedor: evitei criar contas fora do seed.
- Confirmação do contrato de cliente3 pela cliente: o contrato foi mantido pendente para o caso obrigatório.
- Anexo do contrato assinado, data de serviço, pagamentos, parcelas e disputa.
- Realtime do chat entre duas abas abertas ao mesmo tempo; a verificação foi feita com reload.
- 320 e 768 px, teclado e movimento reduzido.
- Leitura de funções pelo banco: as consultas a `pg_proc` e as contagens foram bloqueadas pela política de permissões, e a confirmação foi feita pela UI e pelas migrations.
