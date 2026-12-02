# Perfil público — implementação da referência

14/10/2026. Referência principal: imagem fornecida pelo usuário, 1536 × 1024. Implementação nas páginas reais `/perfil-publico` e `/profissional/perfil`, sem seed de fotos/perfis, deploy ou aplicação remota de SQL. O editor administrativo anterior continua disponível, com seus controles de vínculo e responsável.

## Arquivos e composição

A entrada da página é `src/app/(workspace)/perfil-publico/page.tsx`. `ProviderEditor` continua sendo a interface utilizada pelas páginas; encaminha para `provider-editor-data.tsx`, que busca dados reais no servidor. `public-profile-editor.tsx` organiza as abas e seus painéis. `profile-fields.tsx` controla os campos e o salvamento. `profile-media.tsx` utiliza as ações existentes de upload, edição e remoção. `profile-heading.tsx` oferece cabeçalhos reutilizáveis. O módulo `profile-editor.module.css` restringe a composição à tela de perfil e usa os tokens/tipografia existentes.

Reutilizados: WorkspaceShell/WorkspaceFrame/Sidebar persistentes, Brand original, Icon, RegistrationInput e máscaras, ActionForm, ProviderPresentationEditor, PublicSettings, ProviderTrustSettings, PortalPager, helper de imagens e Server Actions/RPCs existentes. O editor administrativo foi preservado em `provider-editor-legacy.tsx`.

A composição reproduz sidebar escura, título e dica champagne, cinco abas, foto circular e galeria horizontal, informações à esquerda, tipos/disponibilidade à direita e apresentação/região/visibilidade abaixo. Fundo botânico em SVG decorativo, sem fotografia falsa. A sidebar existente recebe ajustes visuais somente quando a página de perfil está presente; não foi criada outra sidebar. A marca original é reutilizada com wordmark claro no fundo escuro.

As imagens de trabalhos e os dados apresentados em produção vêm do perfil real. Fotos, textos e quantidade de imagens naturalmente alteram a aparência frente à referência. Não se afirma igualdade pixel a pixel de conteúdo. As screenshots de QA usam registros e ações sintéticos em memória e imagens locais do projeto para exercitar a galeria, nunca para preencher o marketplace real.

## Foto, portfólio e Storage

- Foto circular abre o seletor nativo; JPG/PNG/WebP até **5 MiB**. Mostra uma URL de objeto local e permite publicar ou cancelar. A URL é revogada quando deixa de ser usada.
- `uploadProviderImage` mantém a identidade autorizada, UUID de provider, quota e RPC existentes. Arquivo válido passa pelo decoder Sharp: formato real, limite de pixels, recusa de animação, rotação e remoção de metadados. Upload da versão WebP e thumbnail, seguido de `decpro_save_provider_image`.
- Bucket **`decpro-providers` permanece privado**. Objetos de saída continuam até 3 MiB, compatíveis com o bucket atual, original até 1600px e thumbnail até 640px. Apenas a entrada do perfil aceita 5 MiB; o decoder mantém 3 MiB por padrão para os demais usos. Envelope de Server Actions é 6 MiB para comportar multipart; origem/CSRF, quotas e limites das ações não foram retirados.
- Imagens exibidas usam thumbnails e assinatura em lote, com TTL existente. Não há URL externa para foto de perfil nem cache público das assinaturas.
- Avatar substitui a referência no perfil através da RPC existente. Objetos antigos não são apagados indiscriminadamente, pois podem ser capa/portfólio; não se remove uma imagem compartilhada apenas por trocar o avatar.
- Galeria lê o portfólio real, por `position,id`, em páginas de **12**. Limite total e permissões existentes permanecem. Não havendo imagens, mostra galeria vazia e adicionar foto, sem inserir fotos fictícias.
- X abre diálogo de confirmação; `decpro_remove_provider_image` remove a referência e limpa a capa quando aplicável; a ação remove original/thumbnail do Storage pelo mecanismo existente.
- Reordenação utiliza o recurso existente de movimentos por posição, com controles esquerda/direita acessíveis também por toque. Não foi anunciado drag-and-drop inexistente. Legenda e definição de capa usam `decpro_edit_portfolio`. Upload separado de capa continua disponível na aba de fotos.
- Fotos são publicadas separadamente do formulário principal. Erro de upload conserva seleção e preview para nova tentativa. Sucesso, erro e pending aparecem no card correspondente.

## Campos, abas, persistência e preview

Cinco abas reais, com `tablist`, `tab`, `tabpanel`, `aria-selected`, relação de IDs estável, foco e ArrowLeft/ArrowRight/Home/End. Painéis ficam montados e ocultos, preservando entradas ao trocar de aba. No celular, as abas rolam dentro do próprio componente. Equipe/contatos, permissões públicas, agenda, verificação, avaliações e parcerias continuam usando os componentes/dados existentes.

Informações principais mantêm nome, empresa, categoria dinâmica do banco, cidade, UF, telefone/WhatsApp com máscaras, experiência e preço. Categoria inativa já usada permanece como opção de edição. Tipos de evento usam o array existente: opções usuais, preservação de valores antigos/plurais e tipos personalizados; selecionar Outros permite adicionar outro tipo. Os valores de tipos são enviados como array, preservando nomes que contêm vírgulas. Mais de 20 tipos ou regiões malformadas retornam erro em vez de serem descartados silenciosamente. Não existe tabela duplicada de tipos ou categorias.

Disponibilidade declarada oferece Disponível e Indisponível, com uma seleção. O valor antigo `limited` é tratado como Disponível no editor e não exibe selo no perfil visto pelo cliente. Horário e opção de não informar continuam acessíveis nas opções do card. Essa declaração não altera capacidade diária, bloqueios ou disponibilidade calculada por data. O perfil de marketplace informa o estado declarado separadamente da consulta de data.

Apresentação tem contador e limite de 1000 caracteres para textos novos. Textos antigos maiores não são cortados: conservam limite de 4000. Regiões continuam em `provider_service_areas`, até 100, no formato Cidade | UF. Cidade base exibida na região acompanha os campos de informações, sem segunda fonte de verdade. O toggle `active` controla o marketplace autenticado; descoberta anônima/telefone/WhatsApp públicos continuam opt-in na seção existente de permissões.

Não há autosave fictício. Formulário informa Perfil carregado, Alterações não salvas, Salvando ou Alterações salvas conforme o resultado real. Usa Server Action existente em transição, guarda imediata contra duplo submit e campos controlados. Não sofre o reset nativo que devolvia radios à seleção anterior. Edições feitas durante uma requisição continuam pendentes; sucesso daquela requisição não confirma valores ainda não enviados. Erro conserva os campos. Os formulários de equipe/permissões também preservam seus valores quando uma ação retorna erro.

Visualizar como cliente abre `/profissional/navegar/<id>`, que reutiliza o **mesmo ProviderProfile real** do marketplace com os mesmos dados e regras de publicação. É a rota acessível à identidade profissional: não simula login de cliente nem cria preview falso. Botões de contratação/favorito continuam dependentes do papel, e perfis ocultos não se tornam públicos por causa do preview.

## Desktop, tablet, mobile e evidência

[Galeria de screenshots e comparação](audits/profile-reference/index.html), [relatório bruto](audits/profile-reference/report.json).

**18 combinações**: perfil com seis fotos e perfil vazio, em 1536 (largura exata da referência), 1440, 1280, 1024, 768, 430, 390, 375 e 360px. Desktop mantém composição em colunas, galeria horizontal e avatar grande. Em tablet os cards se reorganizam para evitar compressão/overflow. Mobile mantém foto/galeria, duas fotos por linha, campos em uma coluna, alvos de toque, abas roláveis e botão de salvar largo. Não se depende de hover.

As imagens foram inspecionadas visualmente para proporção, espaçamento, hierarquia, cards, galeria, foto e abas. Encontrado e corrigido overflow em 1024px. Ações adicionais/estados reais permanecem disponíveis em opções discretas, preservando funcionalidade além do desenho de referência.

**11 grupos de interação** no Chrome: abas retêm edição; erro de equipe conserva campos; erro principal conserva campos; salvar; refresh com dados persistidos na fixture; perfil oculto; upload de avatar; troca de avatar; upload de portfólio; reordenação/remoção confirmada; teclado. O relatório separa cada verificação. File picker foi exercitado via protocolo do navegador com arquivo local válido. Estes são testes do componente e transporte local, não uploads em contas reais.

## Performance e validação

Leituras de áreas, portfólio e categorias em paralelo; imagem assinada em batch, sem request por thumbnail. Dados ficam em Server Components. Estado interativo do editor fica local; SDK/credenciais não são enviados ao navegador. Seções de equipe/confiança têm Suspense e consultas internas independentes em paralelo. O shell autorizado e o cabeçalho aparecem antes dos dados do formulário.

Rota Next real, build local, Chrome, transporte Supabase sintético com 120ms de atraso por request: **17 requests principais** (Auth, autorização, PostgREST e RPCs), **20 incluindo prefetch/background**; zero runtime errors/hydration issues. [Evidência](audits/global-performance/profile-reference-production.json). A amostra não tinha fotos/documento privado: fotos reais acrescentam uma chamada de assinatura em lote, e documento de verificação pode acrescentar outra assinatura privada. O número principal permanece igual ao editor anterior; não foram introduzidos 20 requests sequenciais nem N+1 por foto. A amostra fria registrou shell 1375ms e título/conteúdo 1981ms; não se atribui ganho de latência a esta refatoração visual nem se compara esse cold start único com uma rodada de servidor aquecido. JS observado: 249745 bytes transferidos, incluindo compartilhados; novas interações têm custo restrito à rota. Latência real de Auth/RPC/Storage requer staging.

Validação: **453 testes passaram**, incluindo oito regressões novas de SSR, SQL, tipos existentes, lote/paginação, decoder 5 MiB e ação real de upload com autorização/quota/paths privados. Lint sem erros/avisos. Build de produção aprovado; aviso conhecido de métricas de fallback da Google Sans Flex permanece. Nenhum teste antigo foi removido. Auditoria de hidratação anterior do PortalShell foi repetida, com 74 checks/19 rotas e controle negativo. A rota real de Visualizar como cliente também foi aberta no build local com a identidade profissional, sem erros de runtime/hidratação.

Reproduzir: `npm.cmd test`; `npm.cmd run lint`; `npm.cmd run build`; `node scripts/audit-profile-reference.mjs`; `node scripts/audit-portal-hydration.mjs`. Os auditores iniciam/encerram somente seus próprios processos de QA e não escrevem no Supabase remoto.

## Migration e entrega dos 27 pontos

Nova migration: `supabase/migrations/202610140001_decpro_profile_availability.sql`, aplicação **manual após 202610130002**. Amplia apenas a constraint existente para aceitar `limited`. Não cria tabela, RPC paralela, índice, dados ou reserva. **Aplicar antes de salvar Agenda limitada**. Não houve aplicação remota ou edição de migrations anteriores. Upload de 5 MiB não exige alteração do bucket: a saída permanece até 3 MiB.

1. Página principal: `/perfil-publico`, entrada e componentes indicados acima.
2. Reutilizados: shell, sidebar, marca, ícones, masks, ações/RPCs, seção de confiança/equipe/permissões e pager.
3. Novos: editor de composição, campos, mídia, cabeçalhos, opções e CSS/SVG decorativo.
4. Foto: seletor circular, preview local, decoder e persistência real.
5. Galeria: provider_portfolio real, vazia/cheia, thumbnail e limite por página.
6. Storage: decpro-providers privado, WebP/original/thumb, mesmas políticas.
7. Remoção: confirmação e ação/RPC existente, sem delete arbitrário.
8. Ordem: movimentos por posição, teclado/toque; sem drag falso.
9. Persistência: mesmas tabelas, RPCs e revalidação.
10. Abas: cinco painéis ARIA, entradas preservadas, teclado e scroll interno.
11. Informações: todos os campos existentes e categorias reais.
12. Eventos: opções usuais mais valores existentes/personalizados.
13. Disponibilidade: três declarações, consulta por data preservada.
14. Região: service areas existentes, sem duplicar cidade base.
15. Marketplace: active e opt-in público continuam distintos.
16. Preview: mesmo perfil real por rota acessível ao profissional.
17. Desktop: colunas/proporções da referência, sidebar existente.
18. Tablet: reorganização sem encolher todos os controles.
19. Mobile: foto/galeria presentes, duas fotos por linha e controles de toque.
20. Fidelidade: comparação visual em 1536px; conteúdo real pode diferir da imagem.
21. Performance: RSC, leituras paralelas e assinatura em batch.
22. Requests: 17 principais, 20 com background na amostra isolada.
23. Testes: 453 aprovados, oito novos, sem remover anteriores.
24. Hydration: zero erros nas fixtures e na rota Next; sem suppressHydrationWarning.
25. Lint: aprovado sem erros/avisos.
26. Build: aprovado; aviso de fonte separado.
27. SQL: constraint nova/aditiva para limited, aplicação manual, nada remoto.

## Perfil visto pelo cliente

`ProviderProfile` organiza a página em blocos: trilha (Especialidades › Categoria › Nome), faixa de prévia para o próprio fornecedor, topo com capa, avatar sobreposto, categoria, nome, cidade e selo de verificado (só quando `trust.verified`), barra de ação (Solicitar orçamento, Conversar, WhatsApp e Favoritar para o cliente; Conversar e Fazer parceria para o profissional), resumo com preço inicial, disponibilidade, horário, experiência e consulta por data, contatos públicos, parceiros, sobre e regiões, portfólio e avaliações. Até 768 px a barra de ação fica presa ao rodapé, acima da navegação inferior. A galeria abre em `<dialog>` modal com foco preso, Esc, setas e contador anunciado; a animação respeita movimento reduzido. Consultas, ações e regras de visibilidade são as mesmas de antes.
