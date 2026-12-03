# qa-visual — modo completo (2026-12-02)

Origem: http://127.0.0.1:3001. Sessões `visual-<persona>` no agent-browser. Prints em `docs/qa/2026-12-02/completo/visual/<persona>-<rota-slug>-<w>.png` (página inteira) e prints de dobra/foco com sufixo descritivo.

Checagens automáticas em todas as combinações: overflow horizontal (`scrollWidth > innerWidth`), elementos que passam da borda, texto cortado, alvos de toque < 44 px (390/320), botões por tela e menor espaçamento entre botões adjacentes, cor de fundo de `body` e `main`, fundo dominante por área dentro de `main`, quantidade de elementos com degradê, e axe `wcag2aa` (390 e 1440). Foco por Tab em `/cliente` 1440; movimento reduzido em `/` 390 e `/cliente`.

Resultado geral: nenhuma rota tem overflow horizontal em 320, 390, 768 ou 1440 px. Movimento reduzido respeitado (nenhuma animação em execução em `/` e `/cliente` com `prefers-reduced-motion: reduce`; o carrossel não trocou em 9 s).

## Comparação painéis x landing

| Tela (1440 px) | body / main | Fundo dominante em main | Degradês | Botões | Menor espaço entre botões |
|---|---|---|---|---|---|
| `/` (landing) | #2E3128 (rodapé) / transparente | #F7F5EF, #2E3128, #FFFFFF | 9 (verdes e neutros) | 25 | 4 px (alternador "Para quem vai celebrar"), demais 6 px |
| `/cliente` | #F7F5EF / transparente | #FFFFFF (cards) | 1 (bege→branco no card do evento) | 22 | 6 px (sidebar) |
| `/cliente/gastos` | #F7F5EF / transparente | #FFFFFF | 4 (botões) | 15 | 6 px |
| `/cliente/notificacoes` | #F7F5EF / transparente | #FFFFFF, moss 5% | 0 | 36 | 6 px (Abrir / Dispensar) |
| `/profissional` | #F7F5EF / transparente | #FFFFFF | 1 (bege→branco) | 8 | 12 px; 3 px na tabbar em 320–768 |
| `/perfil-publico` (editor) | #F7F5EF / #F7F5EF + imagem | #F7F5EF, #FFFFFF | 25 (cinza-taupe) | 22 | 5–8 px (dias da semana) |
| `/profissional/contratos`, `/profissional/conversas` | #F7F5EF / transparente | #EEE9E0 / #F9F8F4 | 0–2 | 3–4 | — |
| `/dashboard` | #F7F5EF / transparente | #FFFFFF | 1 | 9 | 12 px |
| admin `/empresas` | #F7F5EF / transparente | #FFFFFF, #F7F5EF | 64 (linhas da tabela) | 73 | 8 px |

As métricas brutas por rota e viewport (incluindo 320 e 768) foram coletadas por script; os números acima são os de 1440 px, que representam a tendência de cada painel.

### Painéis de cliente e fornecedor sem a linguagem visual da landing
- Severidade: média
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test, fornecedor-dj@qa.test
- Rota: /cliente, /cliente/*, /profissional, /profissional/contratos, /profissional/conversas, /dashboard, /eventos
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/visual/cliente1-cliente-1440.png, cerimonial-profissional-1440.png, cerimonial-profissional-conversas-1440.png, cerimonial-profissional-contratos-1440.png comparados a anonimo-home-1440.png. Os painéis usam fundo #F7F5EF chapado com cards brancos e no máximo um degradê bege→branco; a landing alterna faixas ivory, forest e degradês sage (`.heroVeil`, seção "Seu evento inteiro" escura, faixa "Planeje tudo" bege-sage). Em `/profissional`, `/profissional/conversas` e `/profissional/contratos` mais de metade da área útil a 1440 px fica vazia, sem faixa de destaque.
- Causa provável: src/components/marketplace/dashboard.module.css:29 (`.event` usa `linear-gradient(135deg,var(--background)…)` bege); o shell do painel não aplica os degradês sage usados em src/app/planejamento/page.module.css:4 e src/components/home/how-it-works.module.css:153.
- Correção sugerida: reutilizar o degradê radial sage já existente (`radial-gradient(… rgba(199,208,190,.55) …)` de `.guideHero`) no cabeçalho de cada painel e no card de destaque (`.event`), mantendo --willow/--sage dos tokens; sem novos tokens.

### Botão de ação colado ao texto nos cards de contrato
- Severidade: média
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test
- Rota: /cliente/gastos, /profissional/contratos
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/visual/cerimonial-profissional-contratos-390-fim.png, cliente1-cliente-gastos-1440.png ("Ver contrato e pagamentos" e "Ver proposta aceita" encostam na linha "Vencimento final…" / "Valor da versão aceita…", cerca de 4 px).
- Causa provável: src/components/marketplace/contracts.tsx:13 renderiza `<p className={s.muted}>` seguido de `<Link className={s.button}>` sem gap; src/components/marketplace/portal.module.css:46 (`.button`) não tem margem.
- Correção sugerida: `margin-top: var(--space-4)` no link do card (ou `display:grid; gap: var(--space-3)` no `.card`).

### Mobile do cliente abre com grade de 7 atalhos antes da saudação
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /cliente
- Viewport: 390 px (também 320)
- Evidência: docs/qa/2026-12-02/completo/visual/cliente1-cliente-390-dobra.png. A primeira dobra inteira é a grade "Atalhos do painel" (Planejamento, Orçamentos, Conversas, Notificações, Gastos, Convites, Favoritos), que repete a tabbar inferior; "Olá, Mariana" e o card do evento ficam abaixo da dobra. As tiles alternam forest, sage e branco sem relação com estado.
- Causa provável: src/components/ui/mobile-portal.tsx:26 (`MobileQuickGrid`) renderizado antes do conteúdo da página.
- Correção sugerida: mostrar a saudação e o card do evento primeiro; mover a grade para depois do resumo ou removê-la quando a tabbar estiver visível; usar uma única cor de tile.

### Três estilos diferentes de botão primário entre painéis
- Severidade: média
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test
- Rota: /cliente, /cliente/gastos, /perfil-publico (via /profissional/perfil)
- Viewport: 1440 px
- Evidência: cliente1-cliente-1440.png ("Organizar meu evento" em moss sólido), cliente1-cliente-gastos-1440.png ("Ver contrato e pagamentos" em degradê forest), cerimonial-profissional-perfil-1440.png ("Salvar perfil", "Publicar perfil", aba ativa em degradê cinza-taupe `#747068→#65645A`).
- Causa provável: src/components/marketplace/profile-editor.module.css:57 (`.tabs button[aria-selected=true]` e `.goldButton` com hex fixos fora dos tokens; o arquivo tem 25 linhas com hex fixos); src/components/marketplace/portal.module.css:381.
- Correção sugerida: primário = `var(--accent)` / `var(--accent-dark)` como em `.primaryAction` do dashboard; trocar os hex do editor pelos tokens.

### Texto secundário abaixo de AA sobre linen e verde-suave
- Severidade: média
- Perfil: anonimo, cliente1@qa.test, admin@qa.test
- Rota: /, /como-funciona, /cadastro, /cliente/gastos, /daniel/olimbo@@/decpro22/empresas, /daniel/olimbo@@/decpro22/providers
- Viewport: 390 e 1440 px
- Evidência: axe `color-contrast`: `--ink-2` #6F6B63 sobre `--linen` #EEE9E0 = 4.38 (home `.categoryMore p`, como-funciona `.professionalPanel p`); #6F6B63 sobre #E9EDE3 = 4.46 (gastos "Pago"); #736F67 sobre #F1F4EC = 4.49 (cadastro, opção selecionada); pill "Aguardando" #7A6854 sobre #F1E8DB = 4.39; admin `.eyebrow` #8E887E sobre #F7F5EF = 3.22 e KPI #747068 sobre #E9EDE3 = 4.15. Prints: anonimo-home-1440.png, anonimo-como-funciona-390.png, anonimo-cadastro-390.png, cliente1-cliente-gastos-1440.png, admin-daniel-olimbo-decpro22-providers-1440.png.
- Causa provável: `--ink-2` em src/styles/tokens.css:11 fica no limite em fundos não brancos; src/components/admin/admin.module.css usa hex fixos (#8E887E, #747068).
- Correção sugerida: nesses fundos usar `var(--forest)` ou `var(--moss-deep)` para o texto secundário; no admin trocar os hex por `var(--text-secondary)`.

### Data do evento quebra no meio do ano a 1440 px
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /cliente
- Viewport: 1440 px (também 768)
- Evidência: docs/qa/2026-12-02/completo/visual/cliente1-cliente-1440.png ("02/05/202" e "7" em linhas separadas no card "Data").
- Causa provável: src/components/marketplace/dashboard.module.css:37 (`.facts dd{overflow-wrap:anywhere}`) com três colunas estreitas na grade `.event` (linha 29).
- Correção sugerida: `white-space: nowrap` no valor de data (ou `overflow-wrap: normal` em `.facts dd`) e `font-variant-numeric: tabular-nums`.

### Anel de foco com contraste baixo na sidebar escura
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /cliente (mesma sidebar em /profissional)
- Viewport: 1440 px
- Evidência: docs/qa/2026-12-02/completo/visual/cliente1-cliente-1440-foco-sidebar.png. Contorno 2 px `--moss` #667255 sobre `--forest` #2E3128 = 2.59:1 (mínimo 3:1 para indicador de foco). No item ativo (fundo moss) o contorno some e só a sombra aparece. Nos campos cidade/UF o foco usa só `box-shadow`, sem outline.
- Causa provável: regra global de `:focus-visible` com `outline-color: var(--accent)` aplicada também sobre fundo escuro.
- Correção sugerida: na sidebar usar `outline-color: var(--willow)` ou `var(--ivory)`.

### Rótulos da tabbar inferior truncados
- Severidade: baixa
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test
- Rota: /cliente/*, /profissional/*
- Viewport: 390 px (pior em 320)
- Evidência: cliente1-cliente-390-dobra.png ("Planejamen…", "Orçamentos…"), cerimonial-profissional-390.png ("Serviços e e…"). Na tabbar do fornecedor o botão anterior a "Mais" fica a 3 px dele (320–768).
- Causa provável: src/components/ui/mobile-portal.tsx:20 (`.mobile-tabbar`) com cinco itens de largura igual e rótulos longos.
- Correção sugerida: rótulos curtos na tabbar ("Planejar", "Propostas", "Serviços") mantendo o nome completo em `aria-label`.

### Links de ação com alvo de toque menor que 44 px nos painéis
- Severidade: baixa
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test, admin@qa.test
- Rota: /cliente, /cliente/notificacoes, /cliente/sites, /profissional, /dashboard, /daniel/olimbo@@/decpro22/providers
- Viewport: 390 px
- Evidência: cliente1-cliente-390.png ("Ver gastos →" 74x19, "Conversar" 65x22, "Editar preferências" 212x21, "Ver todas as conversas →" 167x18); cliente1-cliente-notificacoes-390.png ("Abrir"/"Dispensar"/"Marcar como lida" 36 px de altura, 6 px entre si); cerimonial-profissional-390.png ("Ver perfil público" 118x21); cerimonial-dashboard-390.png ("Ver todos" 53x19, "Ver contratos" 74x19); admin-daniel-olimbo-decpro22-providers-390.png ("Configurar perfil →" 188x19).
- Causa provável: links de texto sem `min-block-size` nos módulos de dashboard/portal; botões de notificação com altura 36 px.
- Correção sugerida: `min-block-size: 44px; display: inline-flex; align-items: center` nesses links e nos botões de notificação, com `gap: var(--space-2)` mínimo.

### Card "Solicitações enviadas" com ações sem aparência de botão e vazios grandes
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /cliente
- Viewport: 390 e 1440 px
- Evidência: cliente1-cliente-1440.png. "Conversar" e "Ver proposta" são texto simples a 12 px um do outro; cada item tem ~80 px de espaço vazio acima; o card vizinho "Conversas recentes" estica até a altura dele e deixa ~400 px vazios.
- Causa provável: grade `.columns` em src/components/marketplace/dashboard.module.css com `align-items: stretch` e espaçamento interno grande nos itens de solicitação.
- Correção sugerida: `align-items: start` na grade e aplicar o estilo `.secondaryAction` existente às ações.

### Botão "Instalar Romam" solto ao fim de todas as telas do painel
- Severidade: baixa
- Perfil: cliente1@qa.test, fornecedor-ceremonial@qa.test
- Rota: todas as rotas de painel
- Viewport: 390 e 1440 px
- Evidência: cerimonial-profissional-conversas-1440.png, cliente1-cliente-notificacoes-390.png (botão contornado centralizado abaixo do conteúdo, sem contexto).
- Causa provável: src/components/growth/pwa.tsx (`PWAInstall` com `className="outline-button"` renderizado no layout).
- Correção sugerida: mover para Configurações ou para o menu "Mais"; não exibir como último elemento de cada página.

## Observações para outros agentes (fora do escopo visual)

- `/cliente/gastos` lista "Couto Cerimonial — Casamento" (proposta aceita, R$ 23.000) e "Couto Cerimonial para casamento de Mariana" (contrato, R$ 22.650) e o comprometido é R$ 45.650 = soma dos dois. Possível dupla contagem do mesmo fornecedor (qa-fluxos). Print: cliente1-cliente-gastos-1440.png.
- `/dashboard` da cerimonialista mostra "Sua agenda está livre" e "Eventos ativos 0" apesar do contrato confirmado com cliente1 (qa-fornecedor). Print: cerimonial-dashboard-1440.png.
- `/planos` redireciona o visitante anônimo para `/entrar` (prints anonimo-planos-*.png mostram o login). `/profissional/perfil` redireciona para `/perfil-publico`.

## Não coberto

- Estado de erro: nenhum foi provocado (exigiria alterar dados ou derrubar serviços). Estado de carregamento: não capturado; existe `src/styles/loading.css`.
- Foco por Tab somente em `/cliente` 1440; demais painéis não percorridos com teclado.
- Prints de 320 e 768 coletados e medidos, mas só inspecionados visualmente em `/profissional` 390 e `/cliente` 390.
- Prints de página inteira da landing deixam seções com revelação no scroll e imagens lazy em branco (anonimo-home-1440.png); não é defeito confirmado.
- Sidebars aparecem cortadas a 900 px nos prints de página inteira por serem fixas; artefato da captura.
- Rotas do admin vistas só por métricas e axe; prints gravados sem revisão visual detalhada.
