# Baseline de QA

Medição de 02/12/2026 na branch `qa-agents-2` (commit `11a8650`), com a árvore limpa e sem alterações de código. Ambiente: Node 24.22.1, npm 11.19.1, `.env.local` apontando para o projeto Supabase de teste.

## `npm run check`

Resultado: **passou** (código de saída 0).

| Etapa | Resultado |
| --- | --- |
| `lint:rules` | OK |
| `lint` | 0 erros, 4 avisos |
| `lint:typed` | 0 erros, 19 avisos |
| `typecheck` | OK |
| `test` | 739 testes, 739 aprovados, 0 falhas |
| `build` | OK |

## Avisos existentes (fora do escopo)

Todos os avisos abaixo já existiam no commit medido. Nenhum foi introduzido por esta preparação.

- `@typescript-eslint/no-misused-promises`: 15 ocorrências em `lint:typed`. A medição de `docs/quality.md` (28/11/2026) registrou 13, portanto a dívida cresceu em 2.
- `quality/no-direct-console`: 3 ocorrências, nos arquivos `src/app/daniel/olimbo@@/decpro22/actions.ts`, `src/app/orcamentos/[id]/imprimir/route.ts` e `src/lib/admin.ts`. O número é igual ao da medição inicial.
- `@typescript-eslint/no-unused-vars`: 1 ocorrência, `CSSProperties` não usado em `src/components/landing/showcase.tsx`.
- Aviso do Node durante `npm test` sobre o `"type"` do módulo em `package.json`.

## Observações

- `npm test` reescreve os tempos em `docs/audits/account-provider/performance.json`. Restaure o arquivo depois de rodar o check se a medição não fizer parte da mudança.
- `npm ci` registrou 1 vulnerabilidade crítica (`npm audit`), além de `eslint@9.39.5` marcado como sem suporte. O script `postinstall` de `unrs-resolver@1.12.2` não foi aprovado em `allowScripts`.
- A home (`http://127.0.0.1:3001`) carregou com `npm run dev`, sem erro de ambiente e sem erros no console.

## Migrations

O histórico `supabase_migrations.schema_migrations` do banco de teste tem um único registro (`romam_rebrand`) e não reflete as 62 migrations locais. A comparação foi feita pela existência dos objetos que cada migration cria.

- Pendente: `202611300001_romam_legal_acceptances.sql`. A tabela `public.legal_acceptances` e as funções `public.decpro_record_legal_acceptance` e `decpro_private.prevent_legal_acceptance_mutation` não existem no banco.
- Os objetos de `202610120001_decpro_assist.sql` também não existem, mas isso é esperado: `202611280004_romam_remove_assist.sql` os remove.
- Limitação: migrations que só fazem `create or replace` ou alteram dados não podem ser confirmadas pela existência de objetos. A comparação dos corpos das funções foi inconclusiva, porque `202611280001_romam_rebrand` reescreve os corpos no banco.
