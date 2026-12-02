# Continuação da landing pública — 14/10/2026

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Implementação da referência anexada, abaixo do conteúdo público existente.
Ordem: header/hero → categorias/resultados → inspiração existente → Recursos →
Como funciona → Diferenciais → CTA final escuro → rodapé existente.

Não foram implementados a faixa profissional escura com notebook nem os planos.
Hero, header, fotos existentes, painéis, marketplace, RLS e Storage foram preservados.
Nenhuma migration, aplicação remota ou deploy.

## Arquivos desta etapa

- `src/app/page.tsx`: integração das seções.
- `src/components/landing/sections.tsx`: troca das antigas jornadas/CTA por exports das novas versões; hero e demais seções preservados.
- `src/components/landing/continuation.tsx`: Recursos, preview público, demonstração de checklist, jornadas, diferenciais e CTA.
- `src/components/landing/continuation.module.css`: estilos exclusivos das novas seções.
- `src/components/landing/resource-search.tsx`: única ilha interativa nova, busca estruturada.
- `src/lib/landing-destination.ts`: destinos internos permitidos e URL de acesso com intenção.
- `src/app/entrar/page.tsx`, `src/app/entrar/login-form.tsx`, `src/app/auth/actions.ts`: retorno opcional após entrada de conta cliente; mesmas credenciais, validações, sessões e autorização. Outros tipos de conta conservam seus destinos anteriores.
- `tests/landing-continuation.test.mjs`: sete testes novos de comportamento, integração, DTO e segurança do retorno.
- `tests/auth.test.mjs`: loader do teste reconhece o novo helper real; cenários existentes mantidos.
- `tests/landing-reference.test.mjs`: expectativa da jornada atualizada de 4 para 16 passos; cenários existentes mantidos.
- `scripts/audit-landing-continuation.mjs`: produção Next + Chrome, evidências e navegação.

## Inventário funcional

Links de ferramentas usam `/entrar?next=<destino>`. Visitante vê login com intenção
preservada; cliente com sessão válida segue diretamente para o destino. Após login,
apenas uma conta cliente pode retomar a intenção. O helper recusa origens externas,
URLs relativas a protocolo, barras invertidas, controles e destinos fora da lista.

| Elemento | Destino/função real | Validação |
| --- | --- | --- |
| Explorar profissionais | `/cliente/explorar` | Visitante + cliente no Chrome |
| Busca por cidade e região | `/cliente/explorar` | Visitante + cliente no Chrome |
| Categorias de fornecedores | `/cliente/explorar` | Visitante + cliente no Chrome |
| Favoritos | `/cliente/favoritos` | Visitante + cliente no Chrome |
| Comparação de profissionais | `/cliente/comparar` | Visitante + cliente no Chrome |
| Portfólio dos profissionais | `/cliente/explorar`, escolha do perfil | Visitante + cliente no Chrome |
| Conversas | `/cliente/conversas` | Visitante + cliente no Chrome |
| Solicitação/acompanhamento de propostas | `/cliente/propostas` | Visitante + cliente no Chrome |
| Contratos | `/cliente/gastos`, contratos existentes | Visitante + cliente no Chrome |
| Controle de gastos | `/cliente/gastos` | Visitante + cliente no Chrome |
| Planejamento | `/cliente/planejamento`, escolha do evento | Visitante + cliente no Chrome |
| Checklist | `/cliente/planejamento`, escolha do evento | Visitante + cliente no Chrome |
| Convidados | `/cliente/planejamento`, escolha do evento | Visitante + cliente no Chrome |
| Mesas | `/cliente/planejamento`, escolha do evento | Visitante + cliente no Chrome |
| Site do evento | `/cliente/sites`, escolha do evento | Visitante + cliente no Chrome |
| RSVP | `/cliente/sites`, escolha do evento | Visitante + cliente no Chrome |
| DecPro Assist | `/cliente/assistente` | Visitante + cliente no Chrome |
| Seletor Categoria | Catálogo existente, somente categorias ativas | Teste unitário + Chrome |
| Campo Cidade | Cidade estruturada e normalizada, máximo 100 caracteres | Teste unitário + Chrome |
| Seletor UF | 27 UFs brasileiras, seleção obrigatória | Teste unitário + Chrome |
| Encontrar profissionais | `/cliente/explorar/<slug>?city=Assis&state=SP` | Busca → login/intenção → sessão cliente → RPC real local |
| Ver perfil, quando há resultado público | `/p/<slug>` do DTO real | Chrome + teste DTO |
| Buscar perfis públicos, no estado neutro/vazio | `#busca`, busca principal existente | Âncora verificada nos 8 tamanhos |
| Ver todas as tarefas | `/cliente/planejamento` | Visitante + cliente no Chrome |
| Card Portfólio | `/cliente/explorar` | Visitante + cliente no Chrome |
| Card Convidados | `/cliente/planejamento` | Visitante + cliente no Chrome |
| Card Mesas | `/cliente/planejamento` | Visitante + cliente no Chrome |
| Card Site do evento | `/cliente/sites` | Visitante + cliente no Chrome |
| Card Controle de gastos | `/cliente/gastos` | Visitante + cliente no Chrome |
| Card DecPro Assist | `/cliente/assistente` | Visitante + cliente no Chrome |
| Começar agora, após as jornadas | `/cadastro` | Chrome |
| Quero organizar meu evento | `/cadastro/cliente` | Chrome |
| Quero divulgar meus serviços | `/cadastro/decoradora` | Chrome |
| Header/menu existente | Logo, categorias, como funciona, inspiração, entrar e criar conta | Chrome desktop/mobile, teclado e Escape |
| Categorias existentes | Busca pública por categoria/região | Chrome, estados vazio/erro e resultado local real |

Passos das timelines e cards de diferenciais são conteúdo estático: não apresentam
botões, radios, hover de ação ou controles sem função. O checklist é explicitamente
“APRESENTAÇÃO DA INTERFACE”; seus marcadores não são inputs nem estados do visitante.
Convidados, mesas e checklist requerem selecionar um evento existente; não se inventa
um identificador de evento para abrir uma aba específica.

## Dados, privacidade e performance

A busca pequena encaminha à rota de categoria já existente, que resolve o catálogo e
executa `decpro_discover_catalog_providers`. Não há segundo motor nem filtro local de
profissionais. Orçamento e disponibilidade não são ativados implicitamente.

O preview da landing reutiliza `decpro_public_local_page` por meio de `localProviders`,
com a categoria/região já escolhidas na busca pública principal. A autorização existente
exige `decpro_visible_provider` e consentimento `public_discovery` para acesso anônimo.
Sem seleção, resultado ou acesso, apresenta um estado neutro e uma ação real de busca;
não consulta tabelas privadas nem inventa fotógrafo, avaliações ou disponibilidade.
O card recebe somente o DTO público e exibe preço/avaliação/verificação apenas se
fornecidos. Fotos passam pela rota pública de imagem existente.

O RPC regional tem cache React por requisição, compartilhado com os resultados da
busca principal. Nenhuma consulta por profissional, nenhuma chave privilegiada, nenhum
cache global de sessão/dados privados. Sem seleção regional, o preview não faz request.
Componentes são Server Components, exceto o formulário; as imagens abaixo da dobra
usam `next/image` com carregamento lazy, dimensões/sizes reservados e WebP local.

## Imagens

Nenhuma imagem nova ou download nesta etapa. Reutilizados os assets locais:

| Asset | Origem já registrada | Uso novo |
| --- | --- | --- |
| `photography.webp` | Ryan Peck / Pexels | Apresentação neutra, sem fingir portfólio |
| `decoration.webp` | Alex Kad / Pexels | Diferencial marketplace/gestão |
| `ceremony.webp` | Luiz Lorencetti / Pexels | Diferencial região |
| `flowers.webp` | Leeloo The First / Pexels | Diferencial primeiro contato/evento |
| `music.webp` | Yan Krukau / Pexels | Diferencial rede profissional |
| `lighting.webp` | Amar Preciado / Pexels | Fotografia do CTA final |
| `profile-botanicals.svg` | Asset existente do projeto | Ornamentos suaves |

URLs originais, autoria e tamanhos estão em [LANDING-REFERENCE.md](LANDING-REFERENCE.md#fotografias-baixadas).
Fotos são institucionais, nunca apresentadas como trabalho de um profissional real.

## Layout e validação

Desktop: composição creme/dourada, lista em duas colunas, busca + card + checklist,
seis ferramentas em linha, duas jornadas horizontais, quatro diferenciais e CTA escuro.
Tablet reorganiza a composição sem eliminar ferramentas. Mobile: listas em duas colunas,
mockups empilhados, seis ferramentas em grade de três, jornadas verticais, diferenciais
em coluna e CTAs largos. Sem novos frameworks de animação.

Evidências em `docs/audits/landing-continuation/`. Chrome e Next de produção locais;
transporte Supabase interceptado, autenticação sintética e RPCs/RLS reais em PostgreSQL
local com fixtures isoladas. Não equivale a validação de contas/dados em produção.

Resultado final: **487 testes aprovados**, incluindo sete novos cen?rios;
**63 verifica??es no Chrome**, **8 viewports**, **0 erros de console**,
**0 overflow horizontal**. Maior CLS medido: 0.0005833.
Nenhuma imagem externa ou consulta an?nima ? tabela privada de categorias.
Lint e build de produ??o aprovados. O Next mant?m o aviso anterior de fallback
da fonte Google Sans Flex, sem impedir o build.

[Galeria de capturas](audits/landing-continuation/index.html) ?
[Relat?rio funcional/Network](audits/landing-continuation/report.json).
