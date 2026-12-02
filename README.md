# Romam

SaaS multiempresa para eventos (antes DecPro). Reúne marketplace de profissionais, portal do cliente, gestão para empresas e profissionais independentes e um console administrativo. Usa Next.js (App Router), React, TypeScript e Supabase.

**Status de produção: NOT READY.** A validação local não substitui staging de Auth/Storage/Realtime, revisão jurídica, backups/restore, domínio, limites de infraestrutura e monitoramento.

## Desenvolvimento local

Requer Node 24.

```sh
npm ci
cp .env.example .env.local   # preencha somente os valores do seu ambiente
npm run dev -- --port 3001 --hostname 127.0.0.1
```

Use a mesma origem de `DECPRO_SITE_URL` no navegador (por exemplo, `http://127.0.0.1:3001`). Os cookies de sessão são por host: `localhost` e `127.0.0.1` não compartilham login.

Sem `ADMIN_*` e `SUPABASE_SERVICE_ROLE_KEY`, o console administrativo e os convites não funcionam. O produto não utiliza Assist ou serviço de IA. Fora de `development`, a aplicação recusa iniciar se a configuração obrigatória estiver ausente (`src/lib/environment.ts`).

## Validação

```sh
npm run check
```

## Banco de dados

As migrations em `supabase/migrations/` são aplicadas manualmente, em ordem, no Supabase. Confira no projeto remoto quais já foram aplicadas antes de testar uma funcionalidade nova. O contrato inicial está em [docs/MVP.md](docs/MVP.md).

## Documentação

- Escopo atual: [PRODUCT.md](PRODUCT.md)
- Estrutura e fronteiras: [arquitetura](docs/architecture.md)
- Identidade e acessibilidade: [design](docs/design.md)
- Preparação local: [onboarding](docs/onboarding.md)
- Comandos e dívida de regras: [qualidade](docs/quality.md)
- Ferramentas, evidências e migrations pendentes: [setup](docs/setup.md)

- Fases e módulos: [docs/PHASE-4-5.md](docs/PHASE-4-5.md), [docs/PHASE-6-7.md](docs/PHASE-6-7.md)
- Segurança e privacidade: [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md), [docs/PRIVACY-DATA-MAP.md](docs/PRIVACY-DATA-MAP.md)
- Produção: [docs/PRODUCTION-RUNBOOK.md](docs/PRODUCTION-RUNBOOK.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
