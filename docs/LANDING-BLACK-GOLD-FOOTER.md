# Footer preto e dourado — 20/10/2026

Adaptação da referência “Rodapé Luxuoso DecPro em Ouro e Preto”, preservando o
limite compacto da tarefa anterior. Somente o footer da aplicação foi alterado.

- Fundo preto, logo original com acabamento dourado, slogan em itálico.
- Arabescos vetoriais espelhados, linhas curvas duplas, florões e divisórias.
- Cinco links existentes em duas colunas; somente Instagram e WhatsApp.
- Nenhuma imagem com texto embutido, biblioteca ou requisição adicional.
- Desktop: **304–312 px**, incluindo **312 px em 1440×900**.
- Tablet 768: **304 px**, com a decoração afastada do copyright.
- Mobile: **488 px**, com composição em coluna e menu em duas colunas.

Arquivos de aplicação: `src/components/landing/footer.tsx` e `footer.module.css`.
Auditoria: `scripts/audit-landing-black-gold-footer.mjs` e
`docs/audits/landing-black-gold-footer/`.

Capturas inspecionadas: [desktop](audits/landing-black-gold-footer/footer-1440.png),
[tablet](audits/landing-black-gold-footer/footer-768.png) e
[mobile](audits/landing-black-gold-footer/footer-390.png).

Validação: oito larguras (1920, 1440, 1280, 1024, 768, 430, 390, 360), sem overflow
horizontal, erros no console ou mudança nos links do footer. Geometria, conteúdo
e links de todo o `main` comparados à etapa anterior: nenhuma diferença.
Onze testes relacionados passaram; lint e build passaram, incluindo TypeScript.
O build mantém o aviso preexistente de fallback da fonte Google Sans Flex.
`git diff --check` passou. Sem commit, push ou deploy.
