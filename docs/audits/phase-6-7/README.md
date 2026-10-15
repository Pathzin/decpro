# Evidências locais — 11/10/2026

Arquivos nesta pasta contêm somente fixtures e metadados técnicos sanitizados. Nenhum dump, usuário real, senha, chave, token de convite ou documento foi incluído.

| Artefato | Escopo |
| --- | --- |
| tests.txt | Suíte Node/PostgreSQL isolado; Auth claims de fixture |
| concurrency.json | 15 cenários com backends independentes de PostgreSQL nativo |
| rpc-catalog.json | Cada função/assinatura/privilégio/delegação e tabelas/RLS do catálogo local |
| scale.json | 100.000 tarefas sintéticas; EXPLAIN ANALYZE BUFFERS e tempos locais |
| http.json | Headers/CSP/CSRF/rotas privadas no build local; sem login real |
| visual.json | 264 combinações, 44 estados/telas em seis larguras; dados fictícios |
| security-scan.json | Varredura de arquivos/Git index/bundle sem imprimir valores |
| dependencies.json / dependencies-runtime.json | Audit npm completo / omit=dev na data |
| lint.txt / build.txt | Resultado dos comandos locais |
| migration-checksums.json | SHA-256 dos cinco arquivos novos para conferência antes da aplicação manual |

Screenshots selecionados mostram os componentes novos em desktop/mobile. Não são prova de navegação autenticada real nem validação de Firefox/Safari. Os scripts correspondentes em `scripts/` permitem reproduzir os checks. Ler limitações em SECURITY-AUDIT e executar DEPLOYMENT/staging antes de atestar produção.

Resultados consolidados: 380 testes de suíte aprovados, 15 cenários concorrentes nativos aprovados, 264 combinações visuais sem overflow (42 repetidas depois dos ajustes das telas novas), 38 rotas privadas verificadas no HTTP e zero violações CSP nas cinco páginas de navegador. Lint sem erros/avisos e build aprovado. Catálogo local: 274 funções, 14 executáveis por anon (DTOs/helpers mínimos autorizados), 199 por authenticated, nenhum DEFINER público com search_path inseguro e nenhuma tabela do catálogo sem RLS. Varredura sem segredo encontrado no escopo analisado. Audit runtime zero; audit completo cinco classificações altas na cadeia dev sem release corrigida disponível.
