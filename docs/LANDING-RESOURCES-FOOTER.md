# Landing: Recursos e footer

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Alteração limitada à seção Para clientes, ao rodapé e aos ajustes de navegação necessários aos seus destinos. Hero, demais seções, autenticação, RPCs, banco e migrations foram preservados. Não há deploy nem execução no Supabase remoto.

## Arquivos de implementação

| Arquivo | Alteração |
| --- | --- |
| `src/components/landing/client-resources.tsx` | Nova composição da seção e os seis atalhos funcionais, com Convidados em segundo lugar. |
| `src/components/landing/client-resources.module.css` | Layout desktop/tablet/mobile, sobreposição da busca, cenário e faixa de ferramentas. |
| `src/components/landing/footer.tsx` | Footer com logo, fotos laterais, cinco links internos e somente Instagram/WhatsApp. |
| `src/components/landing/footer.module.css` | Recortes curvos, creme/dourado, botânicos, divisória e responsividade. |
| `src/components/landing/resource-search.tsx` | Busca real com categoria/cidade/UF, valores iniciais da landing e fallback HTML em `/buscar`. |
| `src/components/landing/continuation.tsx` | Substitui o componente visual anterior pela nova seção, mantendo demais exports existentes. |
| `src/components/landing/sections.tsx` | Reexporta o novo footer no lugar do componente anterior. |
| `src/app/landing.module.css` | Remove estilos do footer antigo. |
| `src/components/planning/panels.tsx` | Preserva `tab=guests`/`tab=tables` ao escolher um evento e apresenta a ferramenta solicitada. |
| `src/app/buscar/page.tsx` | Mantém a categoria selecionada quando recebida pelo slug no fallback da busca. A RPC e seus filtros não foram alterados. |
| `public/branding/landing-botanicals.svg` | Variante em traço dourado do botânico existente, sem alterar o asset usado nas outras páginas. |
| `public/images/landing/garden-ceremony.webp` | Cenário ilustrativo de cerimônia ao pôr do sol. |
| `public/images/landing/footer-reception.webp` | Fotografia ilustrativa de recepção noturna para as laterais do footer. |

Validação: `tests/landing-resources-footer.test.mjs`, `scripts/audit-landing-resources-footer.mjs` e evidências em `docs/audits/landing-resources-footer/`.

## Layout e links

A seção segue a segunda referência: título à esquerda com destaque dourado em “facilidade”, CTA, formulário sobre o cenário, duas fotos de inspiração e faixa inferior integrada. No mobile, texto, busca e cenário ficam em coluna; a faixa vira uma grade de duas colunas. As fotografias são inspiração, identificadas como ilustrativas no texto acessível, e não são apresentadas como trabalhos de fornecedores reais.

O footer segue a primeira referência: logo central, frase com filetes, navegação horizontal, duas redes, fotos recortadas nas laterais e copyright separado por ornamento. Em telas menores, os links quebram linha e as fotos laterais ficam suaves para preservar a leitura. Foram reutilizados logo e fotografias auxiliares existentes.

| Item | Destino |
| --- | --- |
| Encontrar profissionais | Categoria real em `/cliente/explorar/[slug]?city=...&state=...`, passando por `/entrar?next=...` quando necessário. Categoria, cidade e UF são mantidas. |
| Fallback nativo do formulário | `/buscar?category=[slug]&city=...&state=...`, usando a busca pública existente. Não exige um novo endpoint. |
| Explorar profissionais / Portfólio | `/cliente/explorar`; escolha um profissional para abrir seu portfólio real. |
| Convidados | `/cliente/planejamento?tab=guests` → escolha de evento → `/cliente/planejamento/[id]?tab=guests`. |
| Mesas | `/cliente/planejamento?tab=tables` → escolha de evento → `/cliente/planejamento/[id]?tab=tables`. |
| Site do evento | `/cliente/sites`, fluxo existente de seleção/configuração do site do evento. |
| Controle de gastos | `/cliente/gastos`. |
| DecPro Assist | `/cliente/assistente`, respeitando a configuração/permissões existentes do assistente. |
| Fotos e Inspire-se | `#inspiracao`, seção real da landing. Corações são decorativos, não simulam favoritos salvos. |
| Fornecedores | `/#categorias`. |
| Como funciona | `/#como-funciona`. |
| Inspiração | `/#inspiracao`. |
| Privacidade | `/privacidade`. |
| Termos de uso | `/termos`. |
| Instagram | `https://www.instagram.com/danizin07._/`, confirmado pelo usuário. |
| WhatsApp | `https://wa.me/5518996716753`, confirmado pelo usuário. |

Sem evento vinculado, o planejamento mantém seu estado vazio verdadeiro. Não se cria um evento fictício e não se escolhe um evento silenciosamente. O visitante faz login antes de acessar ferramentas privadas; o cliente autenticado segue para o destino preservado. Nenhuma nova rota, migration ou configuração manual é necessária.

## Assets e geração

Foram gerados apenas dois assets fotográficos com a ferramenta integrada `image_gen`, sem CLI/API key: `public/images/landing/garden-ceremony.webp` e `public/images/landing/footer-reception.webp`. O conteúdo interativo foi implementado em JSX/CSS, sem usar uma captura da referência como página. Os assets foram convertidos para WebP para consumo local por `next/image`. Os prompts completos estão em [image-prompts.json](audits/landing-resources-footer/image-prompts.json).

## Testes

`npm test`: **551 testes aprovados**, incluindo os quatro novos testes de ferramentas/destinos, filtros iniciais, footer e preservação das abas de convidados/mesas. `npm run lint`: aprovado. `npm run build`: aprovado com código 0; permanece o aviso existente sobre métricas de fallback da fonte Google Sans Flex.

O ensaio em Chrome usa o build de produção e transporte Supabase interceptado para PostgreSQL local com identidades de teste. Não autentica em contas reais nem modifica Supabase remoto. As URLs sociais são verificadas como as confirmadas pelo usuário; nenhum contato/mensagem foi enviado.

Capturas e métricas: **2048, 1440, 1280, 1024, 768, 430, 390, 375 e 360 px**. Verifica seis atalhos, controles de pelo menos 44 px, ausência de overflow, nesting inválido e âncoras inexistentes, além dos destinos após login e do fallback nativo. [Relatório de navegador](audits/landing-resources-footer/report.json).
