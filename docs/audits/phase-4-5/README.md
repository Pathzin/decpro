# Validação local — Macrofase 4 + 5

Concluída em 11/10/2026. Nenhuma migration remota, deploy ou envio externo foi executado.

- [Suíte completa](tests.txt): 352 testes, 352 passaram, zero falhas, testes anteriores preservados.
- [Concorrência](concurrency.json): 11 cenários com backends PostgreSQL independentes e espera de lock observada.
- [Telas novas](macrophase-ui.json): 114 verificações, 19 cenários em seis larguras; nove rotas privadas sem sessão redirecionaram.
- [Regressão do planejamento](planning-ui.json): 108 verificações, 18 cenários em seis larguras; seis rotas privadas sem sessão redirecionaram.
- [Resumo](validation.json): resultados de testes, lint, build e limites da validação.

Larguras: 1440, 1280, 1024, 768, 390 e 360 pixels. Nenhuma apresentou overflow horizontal. As telas foram renderizadas a partir dos componentes reais, com fixtures sintéticas isoladas e CSS/fontes da aplicação; a auditoria não usa sessão de produção ou dados remotos.

Capturas representativas:

- [Operação mobile](operations-mobile.png)
- [Site romântico mobile](event-site-mobile.png)
- [Comparação desktop](comparison-desktop.png)

Lint e build passaram. O build apresentou o aviso preexistente da tabela de fallback da Google Sans Flex. A validação manual de câmera, impressão, instalação da PWA e Auth/Storage com contas reais está descrita em [PHASE-4-5.md](../../PHASE-4-5.md).
