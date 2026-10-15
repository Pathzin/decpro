# Painel administrativo

Aplicar **somente a nova migration `202610070006_decpro_admin_console.sql`**, após as migrations anteriores, pelo editor SQL do Supabase. Ela adiciona consultas protegidas, índices e histórico de mudanças; não modifica as migrations anteriores. Não foi executada no banco remoto.

As rotas internas validam sessão, `platform_admins` e o cookie da segunda verificação no servidor. Cada RPC global também exige `auth.uid()` e permissão administrativa. A view interna e o histórico não têm acesso direto para `anon` ou `authenticated`. Somente os campos necessários de `auth.users` são retornados. Assinaturas são lidas exclusivamente de `subscriptions`.

As consultas paginam 25 resultados no PostgreSQL. Busca e filtros são parâmetros de RPC; contagens e relatórios são agregações SQL. Não há dados fictícios no frontend. Clientes globais são somente leitura. Pagamento e liberação continuam ações independentes, usando as RPCs comerciais existentes.

O gráfico de crescimento limita a visualização aos últimos 24 meses do período escolhido; os totais financeiros e de empresas consideram todo o período informado. As larguras 1440, 1280, 1024, 768 e 390 são verificadas por `scripts/audit-admin-ui.mjs`, com componentes reais e fixtures locais isoladas, sem overflow da página. O mesmo script verifica redirects das rotas administrativas sem sessão contra o servidor de produção local.

## Convites de nova empresa

Configurar `SUPABASE_SERVICE_ROLE_KEY` e `DECPRO_SITE_URL` **somente no servidor**, sem prefixo `NEXT_PUBLIC_`. A primeira é necessária apenas para a API administrativa de convite; nunca chega ao navegador. A segunda é a origem HTTPS da aplicação.

Configurar SMTP e permitir a URL `/auth/convite` nas URLs de redirecionamento do Supabase Auth. No template de convite usar `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite`. O responsável abre o convite e define sua própria senha. Não existe senha fixa; a sessão do administrador não é substituída.

O convite cria uma identidade Auth independente. A RPC subsequente cria empresa, vínculo, perfil e assinatura opcional em uma transação. Se falhar, não existe empresa parcialmente criada: o formulário informa o problema e o responsável pode concluir no onboarding existente. Não há remoção automática destrutiva de usuários Auth. Convites para e-mails já cadastrados podem ser recusados pelo Supabase.

## Histórico e valores

O histórico começa na implantação: não se inventam eventos retroativos. Confirmações anteriores continuam disponíveis através de `subscriptions.approved_at`. Receita é a soma das assinaturas atualmente `paid`, aos preços de R$ 49,90, R$ 139,99 e R$ 579,90; não representa um livro de recebimentos recorrentes. Filtros de receita usam a data real de aprovação. Contagens de clientes/eventos nos relatórios indicam o total da plataforma, explicitamente.

Validar na homologação os contratos das tabelas comerciais já existentes, o SMTP e um convite real. A suíte local usa PostgreSQL isolado e não envia mensagens nem altera o projeto Supabase.
