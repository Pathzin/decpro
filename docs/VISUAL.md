# Revisão visual DecPro

A identidade compartilha tokens em `src/styles/tokens.css`, Rufina para títulos e Google Sans Flex para interface e números. O logo em `public/branding/decpro-logo.png` é uma cópia intacta do arquivo fornecido, com proporção natural e sem filtros. Sobre fundos escuros, usa uma superfície clara para preservar a legibilidade.

Componentes reutilizáveis cobrem marca, cabeçalhos, formulários, cartões, badges, filtros, pesquisa, feedback, skeletons e confirmação por dialog nativo. Os estilos foram separados em base, estrutura privada, autenticação, administração, componentes e módulos públicos. Declarações substituídas e a decoração de folhas dos planos foram removidas.

Conferência no Chrome: landing, login, cadastro e estrutura privada de acervo em 1440, 1280, 1024, 768 e 390 pixels, sem overflow horizontal do documento. Foram inspecionadas capturas desktop/mobile. A estrutura privada foi renderizada com fixtures dos testes, sem credenciais reais; essa conferência não substitui uma validação autenticada de todas as telas no Supabase de produção.

O painel administrativo apresenta empresas como linhas no desktop e registros em duas colunas no mobile. Fotografias editoriais ficam nas áreas de apresentação e estados vazios; fotos dos registros continuam vindo do armazenamento privado existente. Conteúdo, permissões, server actions, contratos RPC e cálculos permanecem nos fluxos existentes.
