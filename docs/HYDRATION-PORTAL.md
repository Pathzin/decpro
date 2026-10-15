# Hidratação da navegação da cliente

A expressão anterior em `src/components/marketplace/portal-shell.tsx` era
`aria-current={path === href ? "page" : undefined}`, com `path` vindo diretamente
de `usePathname()`. O diff informado demonstra que a comparação foi verdadeira
no servidor e falsa no primeiro render do cliente. A expressão também deixava
subpáginas sem seção ativa porque comparava apenas URLs exatamente iguais.

Não existem rewrites em `next.config.ts` nem em `src/proxy.ts`, e não há Pages
Router neste projeto. Não foi possível identificar a origem dos snapshots
diferentes na sessão autenticada original. A reprodução local controla esses
snapshots para verificar exatamente a falha de atributo relatada, sem atribuir
a diferença a um rewrite inexistente.

O guia instalado de Next.js (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-pathname.md`)
recomenda um fallback estável para partes que dependem do pathname quando ele
pode divergir durante a hidratação. O portal usa `useSyncExternalStore` com
snapshot do servidor `false` e do cliente `true`: o React usa `false` tanto no
SSR quanto no primeiro render de hidratação e atualiza depois. Assim:

- SSR: nenhum `aria-current`.
- Primeiro render de hidratação: nenhum `aria-current`.
- Após hidratação: um item ativo em cada menu, conforme a rota do App Router.

O tratamento cobre também `data-chat`, os links com região e o formulário de
região. Não usa `window.location` na implementação nem `suppressHydrationWarning`.
`CompareProvider`, `Brand` e `Icon` não geram dados aleatórios ou consultam
armazenamento local durante o render inicial. Os acessos a `window`/`document`
do chat estão em efeitos ou callbacks; seu horário de mensagem agora usa
explicitamente `America/Sao_Paulo`, evitando diferenças de fuso no HTML inicial.

`src/lib/marketplace/portal-navigation.ts` centraliza o menu e a seleção:
Início exige `/cliente` exato; demais seções incluem seus descendentes com
limite de segmento. Categorias da rota existente `/cliente/[categoria]`, detalhes
de profissionais e comparação pertencem a Explorar. Não havia menu antigo por
categoria. A rota `/cliente/explorar/[categoria]` reutiliza a página existente,
incluindo autorização, resolução pelo catálogo e URLs canônicas.

Validação executada:

- `npm run test`: 400 testes passaram, incluindo quatro novos testes de rota,
  estabilidade de SSR e independência de fuso do chat. Nenhum teste removido.
- `node scripts/audit-portal-hydration.mjs`: 62 verificações no Chrome com
  `hydrateRoot` do React 19.2.8 instalado, em 19 estados de rota. O controle
  negativo reproduziu o mismatch de `aria-current`; o componente corrigido
  não gerou avisos de hidratação. Inclui URLs diretas, refresh, menus desktop
  e móvel, subpáginas e Voltar, com um item ativo por menu. Não encontrou
  links, botões ou formulários aninhados de maneira inválida. O navegador
  usou `Asia/Tokyo` e o chat manteve o horário de São Paulo.
- `npm run lint`: passou sem erros ou avisos.
- `npm run build`: passou, incluindo a nova rota interna. Permanece o aviso
  anterior sobre métricas de fallback da fonte Google Sans Flex.

Os testes de navegador usam os componentes reais do portal, mas adaptadores de
roteamento, links e autenticação para isolar a hidratação. Não constituem um
teste completo de sessão autenticada no Next.js/Supabase. Detalhes por rota
estão em `docs/audits/portal-hydration/browser.json`.

Nenhum deploy, alteração de banco ou edição de migrations foi realizado.
