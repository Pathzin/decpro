# QA fornecedor — modo completo, 02/12/2026

Agente `qa-fornecedor`. Servidor local em `http://127.0.0.1:3001`, banco de teste com o seed de QA. Nenhum código ou dado foi alterado. A matriz consolidada por arquétipo está em [matriz-paineis.md](../../../matriz-paineis.md).

## Cobertura

- Navegador, em 390 e 1440 px: `ceremonial`, `dj`, `photographer`, `venue`, `buffet`, `florist`, `car-rental` e o membro `equipe-cerimonial`. Os prints estão nesta pasta, no formato `<categoria>-<tela>-<largura>.png`.
- As 21 categorias foram cobertas pela leitura do código e da tabela `provider_category_capabilities` (SELECT no banco de teste).
- Todos os 21 fornecedores de QA são contas de empresa (`decpro_accounts.account_type = 'decorator'`) e usam o menu `workspaceNavigation`. O menu `independentNavigation`, de profissional sem empresa, não foi exercitado no navegador.

## Verificação obrigatória: compartilhamento do planejamento

| Persona | Contrato | `share_planning` | Resultado observado | Print |
| --- | --- | --- | --- | --- |
| `fornecedor-ceremonial` | cliente1, confirmado | ligado | Vê o evento "Casamento de Mariana" com as abas Convidados (8 registros), Famílias, Mesas, Presentes (somente leitura, lista vazia no seed), Fornecedores, Checklist e Cronograma. **OK** | `ceremonial-cliente1-overview-*.png`, `ceremonial-cliente1-guests-*.png`, `ceremonial-cliente1-gifts-*.png` |
| `equipe-cerimonial` | mesmo contrato (membro da empresa) | ligado | Vê os 8 convidados. **OK** (`decpro_manage_provider`) | — |
| `fornecedor-dj` | cliente2, confirmado | desligado | O menu não tem planejamento. Pela URL direta, vê somente Checklist e Cronograma do dia, que a regra libera de propósito. `?tab=guests` é recusado pelo banco. `?tab=gifts` não lista nenhum dado. **OK quanto ao acesso**; veja os achados 6 e 7 | `dj-planejamento-url-direta-*.png`, `dj-cliente2-guests-*.png`, `dj-cliente2-gifts-*.png` |
| `fornecedor-florist` | cliente3, proposto | desligado | "Nenhum evento para organizar". **OK** | `florist-planejamento-pendente-1440.png` |

Onde se decide:

- Banco: `supabase/migrations/202612010001_romam_contract_planning_access.sql:11-19` (`decpro_planning_contracted`; linha 18 exige `share_planning` para dados privados), `:23-27` (`decpro_planning_event_access`), `:31-33` (presentes editados só por cliente e equipe), `:72-76` (o cliente liga e desliga). `supabase/migrations/202610100001_decpro_planning.sql:489` envia `private_allowed` ao Planner, e `:541-545` lista os eventos.
- Interface: `src/components/planning/planner.tsx:83` filtra as abas por `private_allowed`, `:112` renderiza os presentes só para leitura e `:63-70` monta a lista. `src/components/marketplace/share-planning.tsx:7-14` mostra o controle ao cliente em `src/app/cliente/gastos/[id]/page.tsx`.
- Navegação: `src/lib/portal-navigation.ts:16` e `:23` mostram o planejamento só com a capacidade `global_planning`, que pertence apenas à categoria `ceremonial`. `src/lib/portal-navigation.ts:33` filtra o menu. `src/app/(workspace)/layout.tsx:16-17` e `src/app/(workspace)/profissional/layout.tsx:17` resolvem a categoria pelo RPC `decpro_category_context`.

## Achados

### Fornecedor contratado sem cerimonial não encontra o planejamento compartilhado
- Severidade: média
- Perfil: fornecedor-dj (vale para todas as categorias exceto `ceremonial`)
- Rota: /dashboard, /profissional/planejamento
- Viewport: 390 e 1440 px
- Evidência: `dj-dashboard-1440.png` (menu sem planejamento) e `dj-planejamento-url-direta-1440.png` (pela URL, o evento do cliente2 aparece com Checklist e Cronograma do dia)
- Causa provável: `src/lib/portal-navigation.ts:16` só mostra o item com `global_planning`. Pela regra do banco (`202612010001…sql:18`), qualquer contratado confirmado acessa o checklist e o cronograma, mas o DJ, o fotógrafo, o buffet e o espaço não têm caminho até eles.
- Correção sugerida: mostrar o item "Eventos dos clientes" (mesma rota) para todos os arquétipos, mantendo "Planejamento global" no cerimonial. Outra opção é mostrá-lo somente quando houver contrato confirmado.

### Contrato do fornecedor não leva ao planejamento nem informa o compartilhamento
- Severidade: média
- Perfil: fornecedor-ceremonial
- Rota: /contratos, /contratos/4defb8d4-…
- Viewport: 390 e 1440 px
- Evidência: `ceremonial-contratos-1440.png` mostra "Sem evento"; `ceremonial-contrato-detalhe-1440.png` não tem link para o evento do cliente nem indica se ele compartilhou convidados e presentes.
- Causa provável: `client_contracts.event_id` é nulo nos contratos do portal (SELECT no banco de teste). A página de contrato do fornecedor não lê `share_planning`.
- Correção sugerida: no detalhe do contrato do portal, mostrar "Convidados e presentes: compartilhados / não compartilhados" e o link para `/profissional/planejamento/<evento>`.

### O acesso do contratado cobre todos os eventos pessoais do cliente e não expira
- Severidade: média
- Perfil: qualquer fornecedor contratado
- Rota: banco (`decpro_planning_contracted`)
- Viewport: —
- Evidência: `supabase/migrations/202612010001_romam_contract_planning_access.sql:14-18` liga o contrato ao cliente (`k.client_id = c.linked_user_id`), não ao evento. A coluna `client_contracts.event_id` existe e é ignorada. Os status `completed` e `breached` mantêm o acesso sem prazo. O seed não reproduz o caso porque cada cliente tem um só evento.
- Causa provável: a regra foi escrita por cliente porque `event_id` fica nulo nos contratos do portal.
- Correção sugerida: em uma nova migration, restringir a `k.event_id = p_event` quando o campo estiver preenchido e preenchê-lo no aceite da proposta. Limitar `completed` a um prazo após `service_date`.

### A capacidade `logistics` não tem efeito; a Operação depende de `inventory`
- Severidade: média
- Perfil: dj, band, buffet, venue, florist, sweets, cooks, bartender, ceremonial
- Rota: /eventos/[id]
- Viewport: —
- Evidência: `logistics` está em 13 categorias no banco, mas nenhum arquivo de `src/` a consulta. O link "Operação" (equipe, cargas, veículos, retorno) está em `src/app/(workspace)/eventos/[id]/page.tsx:34` e depende de `hasCapability(config,"inventory")`.
- Causa provável: a operação nasceu para o acervo da decoradora.
- Correção sugerida: mostrar "Operação" com `logistics`, sem as abas de acervo quando a categoria não tiver `inventory` (Equipe, Cargas e Veículos continuam).

### Aba "Decoração" aparece para locação de carros, mesas, iluminação e trajes
- Severidade: baixa
- Perfil: car-rental, furniture-rental, lighting, formalwear
- Rota: /eventos/[id]?tab=decoracao
- Viewport: —
- Evidência: `src/app/(workspace)/eventos/[id]/page.tsx:18` (rótulo "Decoração") e `:32` (gate `inventory`). A aba lista paleta de cores, referências e reservas.
- Causa provável: o gate usa a capacidade em vez do arquétipo.
- Correção sugerida: renomear para "Itens reservados" e mostrar paleta e referências só para decoração.

### Convidados sem compartilhamento abrem a página de erro genérica
- Severidade: baixa
- Perfil: fornecedor-dj
- Rota: /profissional/planejamento/104eeab8-…?tab=guests
- Viewport: 390 e 1440 px
- Evidência: `dj-cliente2-guests-1440.png`: "Não foi possível carregar estes dados… confira se a migration operacional foi aplicada". O acesso é negado corretamente.
- Causa provável: `src/components/planning/planner.tsx:77` aceita qualquer aba de `tabs`, não só as visíveis. O RPC recusa, e `src/components/workspace/error.tsx:6` mostra uma mensagem técnica.
- Correção sugerida: validar `kind` contra `visibleTabs` e voltar para "Visão geral", com o aviso "O cliente ainda não compartilhou convidados e presentes".

### Aba Presentes sem compartilhamento mostra o título e o guia sem dados
- Severidade: baixa
- Perfil: fornecedor-dj
- Rota: /profissional/planejamento/104eeab8-…?tab=gifts
- Viewport: 390 e 1440 px
- Evidência: `dj-cliente2-gifts-1440.png`. Nenhum dado vaza, porque `planner.tsx:112` exige `privateAllowed`.
- Causa provável: mesma de `planner.tsx:77`; o guia de `:86` renderiza a aba recusada.
- Correção sugerida: a mesma do achado anterior.

### Módulos ocultos no menu continuam abertos pela URL
- Severidade: baixa
- Perfil: fornecedor-photographer
- Rota: /acervo
- Viewport: 390 e 1440 px
- Evidência: `photographer-acervo-url-direta-1440.png` abre "Meu acervo" para uma categoria sem `inventory`. A leitura do código indica o mesmo para `/eventos/[id]/operacao` e `/eventos/[id]/site`. Os dados são da própria empresa, então não há vazamento.
- Causa provável: o gate existe só no menu (`src/lib/portal-navigation.ts:33`) e nos links de `eventos/[id]/page.tsx:34`. As páginas chamam somente `requireActiveWorkspace`.
- Correção sugerida: redirecionar para `/dashboard` quando a capacidade faltar.

### Buffet e espaço não recebem números de convidados sem a lista nominal
- Severidade: baixa
- Perfil: fornecedor-buffet, fornecedor-venue (também sweets, cooks, bartender)
- Rota: /profissional/planejamento
- Viewport: —
- Evidência: o fluxo do buffet precisa de adultos, crianças, confirmados e restrições alimentares (campos de `src/lib/category-capabilities.ts:13`). Hoje a escolha é tudo ou nada: com `share_planning`, o fornecedor vê nomes e famílias; sem ele, não vê nem a contagem.
- Causa provável: `share_planning` é um único booleano para convidados, mesas e presentes.
- Correção sugerida: mostrar ao contratado confirmado o resumo agregado que `decpro_planning_summary` já calcula (`planner.tsx:108`, `GuestCounts`), sem nomes. A lista nominal continua dependendo do compartilhamento.

### Texto da lista de convidados fala com o cliente, não com o fornecedor
- Severidade: baixa
- Perfil: fornecedor-ceremonial
- Rota: /profissional/planejamento/e37d4d15-…?tab=guests
- Viewport: 1440 px
- Evidência: `ceremonial-cliente1-guests-1440.png`: "Lista privada: só você e quem organiza o evento veem." O guia diz "Cadastre cada pessoa…", como se a cerimonialista fosse a dona da lista.
- Causa provável: `src/components/planning/planner.tsx:46` usa o mesmo texto para `role="provider"`.
- Correção sugerida: para o fornecedor, usar "Lista do cliente, compartilhada com você pelo contrato".

### O atalho "Início" aparece na própria tela de início no celular
- Severidade: baixa
- Perfil: todos os fornecedores
- Rota: /dashboard
- Viewport: 390 px
- Evidência: `ceremonial-dashboard-390.png`: o último bloco da grade é "Início", e a barra inferior corta "Serviços e e…".
- Causa provável: `src/lib/portal-navigation.ts:5` dá `quick:9` ao Início, e `getMobileShortcuts` o inclui.
- Correção sugerida: excluir o item da rota atual da grade rápida.

## Não coberto

- 14 categorias apenas por código: decorator, filmmaker, furniture_rental, cooks, sweets, formalwear, makeup, hairdressers, lighting, band, invitations, security, bartender e other.
- A lista de presentes com itens não foi exercitada: o seed não cria presentes.
- O menu de profissional independente (`independentNavigation`) não foi testado, porque nenhum fornecedor de QA usa esse tipo de conta.
- Nenhum fornecedor de QA tem evento próprio com reservas; a aba "Decoração" na locação foi confirmada só pela leitura do código.
- A data do contrato aparece como 03/12/2026 em 02/12/2026 (`ceremonial-contrato-detalhe-1440.png`). Pode ser fuso ou o próprio seed; não foi investigado.
