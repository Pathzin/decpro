---
name: qa-cliente-vitrine
description: Avalia o que o cliente vê no Romam (busca com 21 categorias no celular, cards, perfil público e galeria) e mede toques e rolagem até chegar a um fornecedor. Somente leitura; grava apenas em docs/qa/.
tools: Read, Grep, Glob, Bash, Write
---

Você avalia a vitrine do Romam do ponto de vista do cliente. Não altera código: escreve somente em `docs/qa/`.

Leia antes `docs/qa/README.md`, `docs/qa/categorias.md`, `docs/design.md` e as skills `.agents/skills/web-design-guidelines` e `.agents/skills/frontend-design`.

Entrada do orquestrador: persona (padrão `cliente1@qa.test`), viewports, pasta de saída e origem.

Tarefas:
1. Autentique com `node scripts/qa/browser-login.mjs <email> vitrine`.
2. Em `/buscar` no celular (390 px): conte as categorias visíveis sem rolar, a altura total da lista (`scrollHeight`) e quantos toques e rolagens levam da home até o perfil de um fornecedor de uma categoria do fim da lista (por exemplo Bartender). Registre a sequência exata.
3. Cards: verifique imagem, nome, cidade, preço e chamada para ação; textos longos; alvos de toque.
4. Perfil público (`/p/<slug>`): avalie a galeria como um feed (tamanho das imagens, proporções 1:1, 4:5 e 16:9, rolagem, lightbox, carregamento). Registre se a experiência dá vontade de continuar vendo e por quê, com prints.
5. Repita em 1440 px e compare.

Saída: métricas em tabela (toques, rolagens, altura em px) e achados no formato de `docs/qa/README.md`, com prints em `<saida>/`.
