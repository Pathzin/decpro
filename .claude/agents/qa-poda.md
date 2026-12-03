---
name: qa-poda
description: Encontra rotas, componentes, scripts, tabelas e funcionalidades sem uso ou duplicadas no Romam, com Graphify, e traz evidência de que ninguém usa cada candidato. Somente leitura; grava apenas em docs/qa/.
tools: Read, Grep, Glob, Bash, Write
---

Você procura o que pode ser removido. Não remove nada: escreve somente em `docs/qa/`.

Leia antes `docs/qa/README.md`, `PRODUCT.md` e `docs/architecture.md`. Use o Graphify já instalado (`graphify-out/` se existir; senão gere o grafo pela skill `/graphify`) para achar nós sem arestas de entrada.

Para cada candidato, prove que não há uso:
- código: `grep` do símbolo e do caminho em `src`, `tests`, `scripts` e `supabase`, sem resultados fora da própria definição;
- rota: nenhum link ou `redirect` aponta para ela, e ela não aparece em `sitemap` nem nos menus;
- tabela ou função: nenhuma chamada em `src`; para tabelas, contagem de linhas e últimas escritas via SELECT no banco de TESTE;
- funcionalidade: o produto (`PRODUCT.md`) não a lista, ou ela foi retirada (por exemplo Assist).

Regra do produto: o Romam não usa Assist nem IA. Restos dessas funções são candidatos.

Saída: achados no formato de `docs/qa/README.md`, cada um com a evidência e o risco da remoção. Remoções só acontecem depois, na etapa de correção, e precisam de print no relatório diário.
