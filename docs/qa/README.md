# Rodar o QA do Romam

Os agentes de QA avaliam a interface, os fluxos, os painéis por categoria, a segurança, o desempenho e o código sem uso, usando dados fictícios no projeto Supabase de teste. Este documento explica a preparação, os modos de execução e as regras comuns dos agentes.

## Pré-requisitos

- Node 24, `npm ci` concluído e `psql` instalado (`brew install libpq`).
- `.env.local` apontando para o projeto Supabase de **teste**, com `SUPABASE_DB_URL` e as variáveis `ADMIN_*`.
- `.env.qa` com `QA_ADMIN_ANSWER` e `QA_ADMIN_SENSITIVE`. O seed acrescenta `QA_PASSWORD` na primeira execução.
- `agent-browser` instalado e a porta 3001 livre.

Os dois arquivos `.env*` são ignorados pelo git. Não imprima nem comite o conteúdo deles.

## Dados de teste

`node scripts/qa/seed.mjs` cria, pelos mesmos RPCs do app:

- 21 fornecedores publicados, um por categoria (`fornecedor-<categoria>@qa.test`), cada um com avatar, capa e de 6 a 10 imagens de portfólio geradas com sharp em 1:1, 4:5 e 16:9. A lista está em [categorias](categorias.md).
- 3 clientes (`cliente1..3@qa.test`) com evento, pedidos de orçamento, propostas enviadas e aceitas, conversas com mensagens dos dois lados e recibos de leitura do cliente.
- A empresa Couto Cerimonial com 2 membros (`fornecedor-ceremonial@qa.test` e `equipe-cerimonial@qa.test`).
- O administrador `admin@qa.test`.
- Contratos sinalizados: cliente1 com a cerimonialista (confirmado, `share_planning` ligado, 8 convidados no evento), cliente2 com o DJ (confirmado, desligado) e cliente3 com a floricultura (pendente).

O seed é idempotente: uma segunda execução não cria nada novo. `node scripts/qa/reset.mjs` apaga somente as contas `@qa.test`, as empresas em que todos os membros são de QA, os registros que apontam para elas e os arquivos no Storage. Ele dispara erro em vez de apagar quando uma conta de QA aparece como autora de uma ação em dados reais.

Para entrar no navegador com uma persona sem expor a senha, use `node scripts/qa/browser-login.mjs <email> <sessão>`. Com `admin@qa.test`, o script também responde à pergunta de segurança (`QA_ADMIN_ANSWER`) e libera a área sensível (`QA_ADMIN_SENSITIVE`) por 5 minutos, lendo os valores de `.env.qa` sem imprimi-los.

Os dados de QA permanecem no banco de teste depois de qualquer execução, para o dono inspecioná-los. Somente o modo limpar os apaga.

## Executar o modo teste

O modo teste prova que conexões, permissões e agentes funcionam, em poucos minutos. Em uma sessão do Claude Code na raiz do repositório, rode:

```
/QA MODO=teste
```

O orquestrador sobe o servidor na porta 3001, roda o seed, executa `qa-visual` e `qa-cliente-vitrine` com a persona cliente em `/`, `/buscar` e no perfil público de um fornecedor, em 390 e 1440 px. Em seguida, grava `docs/qa/teste-AAAA-MM-DD.md` e derruba o servidor. Os dados de QA continuam no banco.

## Executar o modo completo

O modo completo executa os sete agentes em todas as personas, rotas e viewports, com limite de 3 horas. Rode-o somente quando o dono pedir, em uma sessão do Claude Code na raiz do repositório:

```
/QA MODO=completo
```

1. Confirme que a porta 3001 está livre e que `.env.local` aponta para o projeto de teste.
2. Execute o comando acima. O orquestrador roda no máximo três agentes ao mesmo tempo.
3. Acompanhe os relatórios parciais em `docs/qa/AAAA-MM-DD/<agente>/`.
4. Ao final, leia `docs/qa/relatorio-AAAA-MM-DD.md` e `docs/qa/matriz-paineis.md`.
5. Confira que o servidor foi derrubado. Os dados de QA continuam no banco de teste.

O modo completo não corrige nada. As correções acontecem depois, em uma branch `qa/*`, e cada remoção entra no relatório diário com print antes e depois.

O login do administrador é automatizado pelo `browser-login.mjs`. A área sensível fica liberada por 5 minutos; repita o login quando ela expirar.

## Executar o modo limpar

O modo limpar é o único que apaga dados. Ele roda `node scripts/qa/reset.mjs` e confirma `restantes: 0`, sem subir servidor nem rodar agentes:

```
/QA MODO=limpar
```

## Regras comuns dos agentes

- Os agentes de diagnóstico não alteram código nem dados reais; escrevem somente em `docs/qa/`.
- Nenhum agente lê arquivos `.env*`. Os scripts de `scripts/qa/` carregam as variáveis sem imprimi-las.
- Consultas ao banco usam somente SELECT ou EXPLAIN, no projeto de teste.
- Cada agente usa a própria sessão do `agent-browser`. Escreva `agent-browser --session <nome> <comando>`: no fim do comando, `--session` vira parte do JavaScript de `eval`. Em zsh, separe largura e altura explicitamente em loops de viewport.
- `npm test` reescreve `docs/audits/account-provider/performance.json`. Restaure o arquivo antes de cada commit.

Cada achado segue este formato:

```
### <título curto>
- Severidade: alta | média | baixa
- Perfil: <persona>
- Rota: <caminho>
- Viewport: <largura> px
- Evidência: <caminho do print ou trecho de log>
- Causa provável: <arquivo:linha ou explicação>
- Correção sugerida: <mudança mínima>
```

## Permissões

`.claude/settings.json` libera npm, node, git (add, commit, branch, checkout e push para `qa/*`), `gh pr create`, psql, agent-browser e leitura do repositório. Ele bloqueia push para `main`, merge, `gh pr merge`, `git reset --hard`, `supabase db push`, `wget`, `curl` para HTTPS, a leitura de `.env*` e `rm -rf` dos diretórios do projeto. `rm -rf` fica liberado só para `docs/qa/` e `.next`. Os demais caminhos pedem confirmação. As regras valem para a sessão principal e para os subagentes.
