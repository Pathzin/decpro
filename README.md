# DecPro

SaaS multiempresa para gestão de eventos. O contrato dos módulos operacionais, a migration que deve ser aplicada no Supabase e as instruções de validação estão em [docs/MVP.md](docs/MVP.md).

Validação: `npm run lint`, `npm run build` e `npm test`.

Macrofase 4 + 5: operação avançada, site do evento/RSVP, SEO, comparação, PWA e notificações estão documentados em [docs/PHASE-4-5.md](docs/PHASE-4-5.md). O responsável informou que as migrations até `202610110005_decpro_notifications.sql` foram aplicadas.

Macrofase final 6 + 7: [DecPro Assist e validações](docs/PHASE-6-7.md), [auditoria de segurança](docs/SECURITY-AUDIT.md), [mapa de privacidade](docs/PRIVACY-DATA-MAP.md), [runbook de produção](docs/PRODUCTION-RUNBOOK.md) e [staging/deployment](docs/DEPLOYMENT.md). Há cinco novas migrations `202610120001`–`202610120005`, para aplicação manual em ordem; nenhuma foi executada remotamente. Assist é opcional, server-only e somente leitura; não há histórico de conversas ou processamento de pagamentos.

**Status de produção: NOT READY.** Validação local não substitui staging Auth/Storage/Realtime, revisão jurídica, backups/restore, domínio/Auth, limites de infraestrutura e agendamento/monitoramento manual. Evidências em [docs/audits/phase-6-7](docs/audits/phase-6-7/README.md). Node 24 foi usado; copie somente os nomes de `.env.example` para configurar o ambiente protegido, sem commitar valores.

As instruções abaixo descrevem o desenvolvimento local com Next.js.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
