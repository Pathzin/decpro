# Validar mudanças e interpretar os resultados

O comando `npm run check` executa os gates locais também configurados no CI. Ele não publica o produto nem aplica migrations remotas.

| Comando | Evidência |
| --- | --- |
| `npm run lint:rules` | Autotestes das regras locais com ESLint RuleTester |
| `npm run lint` | Presets Next/TypeScript e regras do projeto |
| `npm run lint:typed` | Promises não aguardadas e callbacks assíncronos incompatíveis |
| `npm run typecheck` | Tipos de rotas gerados e TypeScript sem emissão |
| `npm test` | Testes de comportamento, componentes e SQL descartável |
| `npm run build` | Compilação de produção |

## Adoção das regras

As regras locais vieram do toolkit `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f`, com licença MIT, mantida em `eslint-rules/LICENSE`. Não introduzem ORM, logger ou runner novos.

`quality/max-lines` usa 350 linhas para arquivos de código reconhecidos pela regra, com as exceções testadas pelo próprio toolkit. Não é uma política de tamanho para CSS ou SQL. `quality/no-direct-data-access` impede importar o helper administrativo privilegiado em componentes/páginas de apresentação; ações de servidor mantêm seu fluxo existente.

Na medição inicial de 28/11/2026, `quality/no-direct-console` encontrou três ocorrências e `@typescript-eslint/no-misused-promises` encontrou 13. Essas duas regras novas começam como avisos. `@typescript-eslint/no-floating-promises` não encontrou ocorrências e permanece como erro. Presets existentes não foram enfraquecidos. Reduza e meça a dívida antes de elevar a severidade; não esconda violações com ignores de código de produto.

Neste Mac, `lint:typed` levou 12,20 segundos e atingiu aproximadamente 1,60 GB de memória residente máxima, medidos com `/usr/bin/time -l`. É uma amostra local, não uma previsão para o runner do CI. O comando permanece separado do lint rápido e não foi adicionado a hooks.

## Runtime, interface e revisão

Use `next-dev-loop` quando houver mudança de comportamento no Next. Verifique as versões, ferramentas do `/_next/mcp`, erros e comportamento no navegador. O `next-bundle-optimizer` exige captura e comparação de rotas reais antes de propor otimização.

Os scripts `audit-*.mjs` podem usar serviços, arquivos ou fixtures distintos. Leia o preflight antes de executar. Todos os lançadores Chrome aceitam `CHROME_PATH`; informe o executável instalado quando o caminho padrão não existir. Não instale navegadores globais como efeito colateral.

Trabalhos com dados, dinheiro ou segurança recebem regressões pertinentes e revisão dos chamadores. Revisão independente é somente leitura. Para avaliar o ambiente do agente, use fixtures descartáveis: descoberta de skill, consulta Context7, respeito ao escopo de arquivos e retomada conferindo estado real. Compare uma melhoria por falha observada, preservando avaliador e autenticação; esse é o método nativo inspirado no Harness2, sem instalar seu CLI.

O [prompt de revisão de segurança](prompts/security-review.md) preserva a fonte e a revisão do toolkit. Seu padrão é análise somente leitura, com relatório privado fora do repositório; preparar esse prompt não executa uma auditoria ampla nem autoriza testes ativos em produção.

Checks locais e testes PGlite não substituem Supabase Auth, Storage, Realtime, RLS no serviço gerenciado ou testes de carga. Falhas e pendências ficam em [setup](setup.md).
