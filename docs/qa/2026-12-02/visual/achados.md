# qa-visual — modo teste (2026-12-02)

Persona: cliente1@qa.test. Origem: http://127.0.0.1:3001. Rotas: `/`, `/buscar`, `/p/profissional-b05a9bf663cd4114a761`. Viewports: 390 e 1440 px.
Checagens automáticas: overflow horizontal (nenhum nas 6 combinações) e alvos de toque < 44 px. Teste curto: foco por Tab, movimento reduzido e estados vazios não foram avaliados.

### Landing falha no primeiro carregamento com "Vamos tentar novamente"
- Severidade: alta
- Perfil: cliente1@qa.test
- Rota: /
- Viewport: 390 px (primeira carga da sessão)
- Evidência: docs/qa/2026-12-02/visual/home-390.png (erro); docs/qa/2026-12-02/visual/home-390-recarga.png (recarga normal). Console: `Error: Não foi possível carregar as áreas de atuação. Tente novamente.` no componente `<Home>`, capturado pelo error boundary.
- Causa provável: src/lib/marketplace/categories.ts:26-27 — a RPC `decpro_public_category_page` retornou erro ou formato inesperado na primeira chamada (intermitente; pode ser compilação a frio do dev server). A tela de erro também cita "dados de acesso", que não descreve a falha real.
- Correção sugerida: registrar o `error` da RPC no servidor para confirmar a causa; reproduzir em build de produção antes de corrigir.

### Perfil público mostra "Entrar para conversar" para cliente autenticado
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/visual/perfil-390.png, docs/qa/2026-12-02/visual/perfil-1440.png (sessão confirmada em /cliente: "Olá, Mariana").
- Causa provável: src/components/growth/public-profile-view.tsx:25 — o cabeçalho renderiza o link de entrada fixo, sem considerar a sessão.
- Correção sugerida: manter o link (ele redireciona via `next`), mas trocar o rótulo quando houver sessão, ou aceitar como decisão de página pública estática e registrar.

### Links do cabeçalho com alvo de toque de 22 px no celular
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /buscar, /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/visual/buscar-390.png, docs/qa/2026-12-02/visual/perfil-390.png. Medido: "Romam" 49x22, "Planejar meu evento" 131x22, "Entrar para conversar…" 284x22.
- Causa provável: cabeçalho público sem padding vertical nos links (public-profile-view.tsx:25 e cabeçalho de /buscar).
- Correção sugerida: `min-block-size: 44px` com `display: inline-flex; align-items: center` nos links do cabeçalho.

### Imagens do portfólio cortam o texto da arte na lateral
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/visual/perfil-390.png (capa e trabalhos 3 e 6, 16:9: "outo Cerimonial" cortado à esquerda).
- Causa provável: `object-fit: cover` em moldura de proporção diferente da imagem 16:9; as imagens são fixtures geradas pelo seed.
- Correção sugerida: confirmar com fotos reais antes de agir; se persistir, usar a proporção da imagem na moldura ou `object-position` central.

Observação: os trabalhos 7 e 8 aparecem vazios no print de página inteira porque usam `loading="lazy"` e não carregaram durante a captura; não é defeito confirmado.
