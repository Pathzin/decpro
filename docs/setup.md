# Conferir o ambiente de desenvolvimento

Esta configuração adapta o Vibe Coding Toolkit ao Romam sem trocar a stack, o runner, a autenticação ou a identidade visual. A referência é a revisão `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f` do [toolkit](https://github.com/soumatheusgomes/vibe-coding-toolkit/tree/7ef68dd7b00ddfc5cd464458855e4ab66dd2128f), verificada em 28/11/2026.

## Skills e descoberta

As oito skills foram instaladas em `.agents/skills/` com o CLI `skills` 1.9.1, para Codex, sem instalação global. O arquivo `skills-lock.json` registra origem, commit e hash de cada skill.

| Skill | Fonte oficial |
| --- | --- |
| frontend-design | anthropics/skills |
| vercel-react-best-practices | vercel-labs/agent-skills |
| vercel-composition-patterns | vercel-labs/agent-skills |
| web-design-guidelines | vercel-labs/agent-skills |
| writing-guidelines | vercel-labs/agent-skills |
| find-skills | vercel-labs/skills |
| next-dev-loop | vercel/next.js, branch canary |
| next-bundle-optimizer | vercel/next.js, branch canary |

A instalação não altera o framework para canary. O Codex CLI 0.169.0 confirmou as oito skills por `app-server` → `skills/list`, com `forceReload:true`, todas habilitadas com escopo `repo`. A listagem do Skills CLI também foi conferida. Isso comprova descoberta pelo Codex consultado, sem afirmar que toda sessão já aberta recarregou seus metadados.

Atualizações são tarefas explícitas. Confira `npx --yes skills@1.9.1 --help`, atualize somente o escopo do projeto, revise o lockfile e repita a descoberta. Não instale todo o catálogo.

## Integrações reutilizadas

Context7 respondeu a `resolve-library-id` e `query-docs` sobre Next.js. A conexão é disponibilizada pelo ambiente atual; não foi criado outro servidor em `.codex/config.toml`.

RTK 1.0.1, Graphify 0.9.95 e agent-browser 0.39.2 já estavam instalados. As capacidades Ponytail, Caveman, Superpowers e Supabase/PostgreSQL já eram disponibilizadas pela sessão. Não foram reinstaladas, nem foram criados hooks ou proxies. As ferramentas de documentação e artefatos existentes continuam disponíveis sob demanda.

O Next 16.4.6 expõe MCP local na porta 3001, incluindo `get_routes` e `get_compilation_issues`. O CLI também oferece `next analyze` e `next analyze export`. O navegador de verificação usa uma sessão própria. O grafo é limitado à análise estática local de código; `.graphifyignore` exclui segredos, dependências e artefatos, e `graphify-out/` não é versionado. Recrie-o após mudanças com `graphify extract . --code-only --max-workers 2`.

Foi capturada a baseline `romam-toolkit` do analyzer e exportado seu grafo. A captura representa atribuição de saída do compilador, não medições de transferência ou latência do navegador. Os dados brutos ficam fora do versionamento; não foram feitas otimizações de comportamento a partir dessa captura.

A extração local gerou 2.713 nós e 9.181 relações; a consulta `ChatWindow` encontrou seus chamadores. Há limites explícitos: 53 arquivos SQL não foram extraídos porque o parser SQL opcional não está instalado, 34 arquivos não produziram símbolos e `tokens.css` foi excluído pela heurística de sensibilidade. Não foi instalado um pacote Python global para ampliar essa cobertura. O grafo não substitui a leitura das migrations ou as fontes de identidade visual.

## Migrations preparadas

Aplicadas no projeto Supabase em 28/11/2026, conferidas por consulta somente leitura: `202611280002` (recibos do chat), `202611280003` (propostas aceitas no orçamento), `202611280004` (remoção do Assist), `202611280005` (lista de presentes) e `202611280006` (evento próprio do cliente e orçamento opcional).

As migrations `202611280007` a `202611290010` foram aplicadas pelo responsável em 29/11/2026 (0009 e 0010 conferidas por consulta somente leitura).

Pendente de aplicação: `202611300001` (registro de aceite dos Termos e da Política, só de inclusão; veja [LGPD-COMPLIANCE-PLAN.md](LGPD-COMPLIANCE-PLAN.md)). Os cadastros passam a gravar o aceite por essa RPC; aplique a migration antes de publicar o código, senão o cadastro informa que não foi possível registrar o aceite.

A `202611290011_romam_shared_invite_volatile.sql` também foi aplicada (conferida em 29/11/2026: `decpro_public_share_event` responde sem erro de transação somente leitura).

Conferido em 01/12/2026: `202611300012` (`event_guests.guest_message`) e `202611300013` (`decpro_client_event_place`) já respondem no banco remoto; os itens 1 e 2 abaixo ficam só como registro.

Ainda não aplicada remotamente:

1. `202611300012_romam_rsvp_message.sql`: recado opcional do convidado para o anfitrião (`event_guests.guest_message`, até 500 caracteres) no lugar da pergunta de restrição alimentar; o convite devolve o recado para o convidado editar.
2. `202611300013_romam_client_event_place.sql`: o cliente informa nome do local, endereço e horário do próprio evento (Convites e presentes → Local e horário). Uma edição sem uma chave mantém o valor atual (antes, editar zerava orçamento e convidados). Cria `decpro_client_event_place` para preencher o formulário; sem ela o formulário fica oculto.
3. `202611300014_romam_family_invite.sql`: convite por família (convidados no mesmo grupo compartilham o convite e cada um responde se vai) com `decpro_public_family` e `decpro_public_rsvp_family`. Também volta os convites de eventos pessoais para a página padrão (seções, cores e capa); os textos continuam guardados.
4. `202612010001_romam_contract_planning_access.sql`: com contrato confirmado, o profissional contratado vê o evento pessoal do cliente no Planejamento (checklist e cronograma sempre; convidados e mesas somente depois que o cliente compartilhar naquele contrato, `client_contracts.share_planning`, padrão não) e acompanha a lista de presentes sem editar. O cliente liga ou desliga o compartilhamento no contrato (`decpro_client_share_planning`). Teste: `tests/contract-planning-access.test.mjs`.

Confira as migrations anteriores, incluindo o rebrand `202611280001`, antes de aplicar estas no ambiente autorizado. Use transações e revise backup/recuperação conforme o runbook. O CLI Supabase não estava instalado; os arquivos seguem a convenção existente e não houve instalação global ou comando remoto como efeito colateral.

O frontend de gastos depende das novas funções SQL. Aplique as migrations antes de publicar esse código. A mudança de tarefas vale para novas automações; tarefas antigas permanecem integrais, inclusive atribuições a ex-membros e descrições históricas. O recibo profissional antigo sem lado comprovável não é reconstruído por inferência.

## Quality gates e decisões de escopo

O CI em `.github/workflows/check.yml` usa Node 24, instalação pelo lockfile e o mesmo `npm run check` local. As actions oficiais estão fixadas pelos commits das versões v6 verificadas. O workflow usa valores fictícios de desenvolvimento e não recebe credenciais do banco remoto. Sua execução no GitHub depende de publicação autorizada; criar o arquivo não comprova um run remoto.

As regras locais e sua dívida estão em [qualidade](quality.md). O método de avaliação do ambiente usa casos descartáveis e revisão por risco, sem instalar o CLI Harness2. A configuração preserva o modelo, provedor e autenticação da sessão.

Sentry, Obsidian, shadcn, plugins de deploy, React Native, revisão diferencial e laboratório Harness2 não foram instalados: não há requisito atual que justifique novos serviços, contas, design system ou ferramentas redundantes. A orientação PostgreSQL já disponível foi reutilizada. O grafo estático não contém extração semântica por modelos.

## Evidências e limites

Os resultados finais desta entrega ficam em [report.json](audits/toolkit-2026-11-28/report.json). Relatórios antigos não comprovam o estado atual. As verificações locais cobrem comportamento, segurança entre contas, tipos, compilação e interface com fixtures.

Permanecem dependentes de ambiente autorizado: aplicar e conferir migrations remotas, Auth/Storage/Realtime com contas reais, entrega de notificações ao celular, backups/restore, domínio e monitoramento. Não houve commit, push, merge, deploy ou ativação de IA.
