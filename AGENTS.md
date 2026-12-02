<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Projeto e execução

- Romam é um SaaS multiempresa de eventos. Leia `PRODUCT.md` para escopo, `docs/architecture.md` para fronteiras e `docs/setup.md` para ferramentas e pendências.
- Use npm, Node 24 e o lockfile existente. Não atualize dependências ou troque framework, banco, runner ou autenticação como efeito colateral.
- Preserve alterações locais. Reutilize componentes e utilitários; mantenha Server Components como padrão e limite `use client` às interações necessárias.
- Preserve autorização, isolamento entre empresas, histórico financeiro e limites de cache/sessão. Valide entradas no servidor. Não exponha segredos em consultas, logs ou variáveis públicas.
- Escreva migrations novas; não reescreva as anteriores. Aplicação remota, commit, push, merge e deploy exigem autorização específica para a operação.

## Produto e interface

- O produto não utiliza Assist nem integração de IA. As ferramentas de desenvolvimento dos agentes são independentes dessa decisão.
- Propostas aceitas comprometem o orçamento pela versão publicada aceita. Aceite não registra pagamento nem exige assinatura. Preserve os registros financeiros históricos e evite duplicação.
- Recibos do chat distinguem os lados da conversa. Abrir o chat reconhece somente os avisos pessoais correspondentes; leitura na central não equivale a leitura da mensagem.
- Preserve a identidade Romam, os tokens em `src/styles/tokens.css`, fontes e componentes existentes. Não faça redesign sem escopo.
- Verifique interfaces afetadas em 320/390, 768 e 1440 px, com teclado, foco, textos longos e movimento reduzido. Confira estados vazio, erro, carregamento e sucesso.

## Skills e integrações

- Skills do projeto ficam em `.agents/skills/`; fontes e revisões estão em `skills-lock.json`.
- Use React best practices para React/Next, composition patterns para APIs de componentes, frontend-design para trabalho visual autorizado e web-design-guidelines para revisão da interface. Use writing-guidelines para documentação e find-skills somente quando faltar uma capacidade concreta.
- Use a orientação Supabase/PostgreSQL já disponível antes de SQL, schema ou RLS. Preserve os vínculos e guardas atuais.
- Context7 já está conectado nesta sessão: resolva a biblioteca e consulte a documentação relevante sem enviar código privado ou segredos. Para Next, priorize a documentação local indicada acima. Registre indisponibilidade; não crie MCPs duplicados.
- Reutilize RTK, Graphify e navegador já instalados. Não instale ferramentas globais, proxies, hooks ou serviços pagos como parte de uma tarefa local.
- Delegue trabalhos independentes com objetivo, arquivos permitidos e checks. Um escritor por arquivo; o coordenador controla lockfiles, builds e integração. Revisões independentes são somente leitura.

## Validação e entrega

- Execute `npm run check`: regras, lint, lint de promises, tipos, testes e build. Não desative verificações para obter resultado verde; registre falhas anteriores fora do escopo.
- A dívida inicial de regras novas está em `docs/quality.md`. Reduza os avisos antes de torná-los erros; preserve severidades existentes.
- Use `next-dev-loop` para verificar runtime quando aplicável; `next-bundle-optimizer` exige medição antes de otimizações. Consulte os pré-requisitos instalados.
- Os scripts de auditoria usam fixtures e portas próprias. Confira destino, navegador e serviços antes de executar; evidência histórica não prova o estado atual.
- Preserve o servidor de desenvolvimento. Para build paralelo use `DECPRO_AUDIT_DIST=development npm run build`; não versione inclusões temporárias de tipos adicionadas pelo Next.
- Revise o diff, atualize o documento responsável e relate checks, limitações e migrations pendentes. Não prometa execução em background sem processo verificável.
