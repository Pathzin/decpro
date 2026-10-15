# Perfil público: correções de upload, navegação e disponibilidade

## Causas e alterações

- `PhotoUpload`, em `profile-media.tsx`, desabilitava o input e o botão quando não havia `provider.id`. O CSS tratava todo botão desabilitado como carregamento (`cursor: wait`). O seletor agora fica disponível mesmo sem perfil; apenas uma operação em andamento o desabilita. O envio mostra `Enviando...`, e erros de seleção, decodificação, autorização e Storage são exibidos.
- A Server Action `uploadProviderImage` valida JPG/PNG/WebP de até 5 MiB, decodifica a imagem e, quando necessário, obtém/cria o perfil privado por `decpro_ensure_workspace_provider`. A organização vem da sessão autorizada, não do formulário. A RPC usa o mesmo lock de organização da primeira gravação do perfil e a unicidade existente de `organization_id`. Perfis existentes são reutilizados sem alterar sua apresentação. O draft recebe o nome real da organização e, quando válido, o nome real do usuário; categoria e localização desconhecidas ficam nulas. A publicação exige os campos anteriormente obrigatórios. Não há dados fictícios nem alteração das regras de capacidade/reservas.
- O Storage privado `decpro-providers`, suas policies, a gravação por `decpro_save_provider_image` e a remoção por `decpro_remove_provider_image` continuam em uso. As imagens são convertidas em WebP e thumbnail, cada uma com limite existente de 3 MiB, sem aumentar o limite do bucket. A gravação do perfil conserva o ID e as fotos criadas pelo upload.
- `/perfil-publico` já estava no layout compartilhado `WorkspaceFrame`/`Sidebar`. Seletores de CSS com `:has(.heading)` alteravam sidebar, logo, header e área do usuário. Foram removidos esses overrides e o wordmark extra. O estilo do conteúdo do perfil continua local à página.
- A constraint de disponibilidade foi criada como `provider_profiles_availability_check`, com `available` e `unavailable` (nulo permitido). A migration pendente agora descobre checks pela dependência do campo, suporta nome diferente, constraint ausente e reaplicação, e aceita também `limited`. Uma constraint composta inesperada interrompe a transação para revisão, sem enfraquecer outras regras. O editor administrativo também passou a oferecer `limited`. A disponibilidade calculada por data continua distinta da disponibilidade declarada.

## Aplicação manual

Após `202610130002_decpro_preview_performance.sql`, aplicar nesta ordem:

1. `202610140001_decpro_profile_availability.sql` — disponibilidade declarada.
2. `202610140002_decpro_profile_upload_draft.sql` — perfil privado incompleto para primeiro upload e serialização com a primeira gravação.

A primeira imagem de um usuário sem perfil depende da segunda migration. Nenhuma foi executada remotamente. Nenhuma migration antiga foi editada; nenhum deploy foi feito.

## Validação local

- PGlite executa todas as migrations e as RPCs reais. Testes cobrem constraint renomeada/ausente/reaplicada, proteção de constraint composta, três valores de disponibilidade, funções de capacidade intactas, obtenção sem duplicação, rejeição de usuário estrangeiro/cliente, draft invisível e impedimento de publicação incompleta.
- A Server Action real foi testada com decodificador Sharp real e Storage em memória: primeira imagem sem perfil, persistência do vínculo, posterior gravação reutilizando o ID e preservando fotos, JPG/PNG/WebP, limite de 5 MiB, conteúdo inválido, MIME incorreto e quota/permissão negada.
- Chrome: 17 grupos de interação e quatro capturas de apresentação (1440 e 390 px, perfil vazio/completo), sem erros de hidratação ou nesting inválido. Cliques de mouse reais abriram os dois seletores nativos antes de salvar o perfil. Testados avatar vazio, troca, galeria vazia, múltiplas imagens, remoção, refresh, preview, erro de tamanho/formato, estado de envio e os três valores de disponibilidade.
- Next/App Router real: `/dashboard`, `/eventos`, `/perfil-publico`, `/comercial`, por URL direta e cinco transições em cada viewport (1440 e 390 px). Dimensões, padding, logo, header e área inferior idênticos. O mesmo nó da sidebar permanece nas transições; apenas o item ativo muda. Sem erros de runtime/hidratação.
- Os testes de browser usam transporte Supabase e registros sintéticos locais; não comprovam o estado ou as policies de uma instalação remota. As policies e RPCs versionadas foram exercitadas no banco local.
- `npm run test`: 458 testes aprovados, sem falhas; 13 casos específicos de perfil incluídos. `npm run lint`: aprovado. `npm run build`: aprovado, com o aviso já existente de métricas de fallback da fonte Google Sans Flex. `git diff --check`: aprovado.

Evidências em `docs/audits/profile-urgent/`: `report.json`, `profile-fix-production.json`, `profile-fix-mobile-production.json`, capturas e logs de validação.
