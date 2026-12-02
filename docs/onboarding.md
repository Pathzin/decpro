# Preparar e executar o projeto

Use Node 24 e npm. O lockfile versionado é a referência para instalar dependências sem atualizar versões.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 3001 --hostname 127.0.0.1
```

Preencha somente as credenciais do ambiente autorizado. Configure `DECPRO_SITE_URL` para a mesma origem usada no navegador. Cookies de `localhost` não são compartilhados com `127.0.0.1`. Nunca versione `.env.local` ou segredos.

O console administrativo e convites precisam da configuração administrativa de servidor. Fora de development, a validação de boot também exige origem HTTPS, host esperado do Supabase e configuração completa. O produto não utiliza variáveis de IA.

Execute `npm run check` para validar regras, lint, tipos, testes e build. A instalação das skills pode ser conferida com `npx --yes skills@1.9.1 list --agent codex`; as revisões estão em `skills-lock.json`. Atualizações são uma tarefa explícita, com revisão do diff.

Migrations são aplicadas em ordem somente ao ambiente autorizado. Os testes locais usam banco descartável; não aplicam SQL ao projeto remoto. Veja [setup](setup.md) antes de usar as novas funções no servidor real.
