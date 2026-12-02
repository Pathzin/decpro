# Cadastro, identidade, perfil, parcerias e sessão — 13/10/2026

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

## Escopo e limites

Inspecionados Auth/SSR cookies, proxy, layouts, ações de cadastro/login/convites/liberação, `profiles`, `decpro_accounts`, organizações/membros, providers, imagens, descoberta, parcerias, notificações e testes locais. Não houve deploy nem aplicação remota. Migrations anteriores foram preservadas.

As definições remotas originais de `create_organization` e do trigger de criação de perfil Auth não estão no repositório. Os testes PostgreSQL possuem modelos explícitos dessas funções. Não existe acesso a contas afetadas ou ao Dashboard remoto neste trabalho. Portanto não é possível afirmar onde um **e-mail diferente efetivamente gravado no Auth remoto** surgiu. Não foi encontrado gerador de e-mail temporário para usuários autenticados nem alteração de `auth.users.email` na liberação administrativa.

## Achados e correções

| Fluxo | Achado confirmado no código | Correção |
|---|---|---|
| Abrir cadastro | Proxy executava `getClaims()` antes de entregar inclusive o formulário profissional estático | `/cadastro` e descendentes públicos dispensam a consulta; retomada de cadastro mantém `requireIdentity` na página/ação. CSP/nonce/no-store preservados; `loading.tsx` dá feedback à transição |
| Escolha de conta | Duas chamadas com aparência de botão primário, sem estado de seleção | Radios nativos com seleção dourada, borda neutra transparente, foco e troca para o formulário correspondente |
| Nome | Cadastro profissional salvava somente metadata, dependendo de trigger externo; helpers convertiam e-mail em nome | RPC `decpro_save_identity` grava exclusivamente `auth.uid()` após criação da empresa; cliente também grava o perfil real. Helpers não usam e-mail como nome. Retomada profissional repete gravação do nome válido |
| E-mail | Lista administrativa usa Auth UUID do membro; login já verifica ID **e e-mail** da sessão criada | Essa proteção foi mantida. E-mail comercial é campo separado, nunca altera login, metadata, conta ou empresa |
| Provider independente | Helper usava metadata/e-mail em vez de ler `profiles` | Nome da pessoa vem de `profiles`; metadata legítima apenas serve como compatibilidade para contas antigas, sem fallback de e-mail |
| Consultas de identidade | Layout/página/helpers podiam repetir Auth, account e workspace | React `cache` restrito ao render/request; parâmetros estáveis. Membros/perfil em paralelo. Mutação de organização usa leitura fresca explícita |
| Parceiros | Par de IDs unilateral, sem solicitação/aceite | Estados pending/accepted/declined/cancelled na mesma tabela, identidade de solicitação, índices e RPCs autorizadas |
| Sessão | Chat limpava mensagens; outros layouts/contextos não tinham fronteira global | Fronteira por UID nos portais, workspace, admin, planos, onboarding e status. Oculta conteúdo, remove canais e faz navegação de documento ao detectar troca |

A reparação da migration só usa metadata válida do **mesmo UUID Auth** quando o perfil está ausente/vazio ou igual ao e-mail daquele Auth. Não procura usuário por nome/e-mail e não modifica Auth, membership ou perfis de clientes externos. Casos remotos com UUID incorreto devem ser investigados antes de qualquer reparação de vínculo.

## Validação e máscaras

Nome pessoal: Unicode, acentos, espaços, hífen e apóstrofos; rejeita números, e-mail e símbolos arbitrários. Cidade aceita texto, acentos, espaços e pontuação coerente. Nome de empresa continua permitindo nomes comerciais com números. Endereço aceita letras/números. E-mail usa validação própria e limite 254; senhas mantêm 8–1024 caracteres e confirmação.

CPF/CNPJ: máscara visual e dígitos verificadores, rejeitando repetições; valor enviado à RPC empresarial contém apenas dígitos, conforme pedido. Telefone: DDD, tamanho brasileiro, caracteres de apresentação permitidos, prefixo 55 opcional; banco recebe dígitos. UF: duas letras e uppercase. Moeda: apresentação pt-BR, conversão numérica no servidor; nomes/contatos/regiões também são verificados na retomada e edição. Máscara de CEP está no helper compartilhado; o cadastro atual tem endereço completo em um campo e não possui coluna/input de CEP separado, portanto não se inventou armazenamento paralelo.

As máscaras aceitam colagem e preservam a posição lógica do cursor. Não é feita limpeza silenciosa de um documento/telefone contendo letras no servidor. Nomes e cidades legítimos não são reduzidos a ASCII.

## Navegação e perfil público

Workspace: Início, Perfil público, Eventos, Comercial, Operação, Navegar, Parcerias, Financeiro, Agenda, Configurações. Saíram do menu principal os acessos isolados de Clientes, Contratos, Acervo, Fornecedores, Orçamentos, Assist, Conversas, Notificações e Seus dados. **Todos permanecem funcionais** nas áreas contextuais ou no Início.

Comercial reúne leads, pipeline, clientes, propostas, follow-ups, contratos e orçamentos. Operação dá acesso ao acervo, fornecedores internos e separação/cargas/equipe pelo evento existente. Os módulos por evento permanecem no contexto daquele evento. Profissional independente recebe navegação adequada às suas permissões: Início, Perfil público, Eventos e planejamento, Navegar, Parcerias, Conversas, Gastos e contratos, Configurações. O antigo inbox de `/profissional` foi movido para `/profissional/conversas`; o início continua dando acesso às conversas.

Perfil público reúne apresentação/serviços/categoria/regiões, equipe e contatos, permissões de descoberta, fotos/portfólio, disponibilidade/confiança/avaliações e acesso a parcerias. A equipe é texto público com nomes/funções/descrições, sem criar usuários ou expor telefones privados; fotos individuais não eram suportadas pelo schema e não foi criado pipeline paralelo.

Portfólio reutiliza decoder/otimização WebP/thumbnail/bucket privado: upload, remoção confirmada, legenda, movimento anterior/próximo e usar foto existente como capa. Remover essa foto limpa a referência de capa. A ordenação se aplica à edição, perfil cliente e página pública. “Visualizar como cliente” abre o **mesmo `ProviderProfile`** usado no marketplace, com ações profissionais adaptadas, incluindo perfil ainda não publicado acessível ao seu responsável.

Navegar reutiliza categorias, áreas, confiança e o único motor `decpro_rank_catalog_providers`. Região inicial vem da declaração do perfil; cidade/UF vazias permitem explorar outras regiões. Não usa geolocalização. Cards e imagens compactos recentes foram preservados, sem comparação de cliente no catálogo profissional.

## Consentimento de parceria

O servidor resolve o perfil remetente pelo usuário/organização atual; não usa `provider_id` enviado pelo formulário de solicitação. O banco também verifica gestão do remetente, visibilidade de ambos e bloqueia convidar a si/um perfil que o solicitante gerencia. Lock de par não ordenado + índice único parcial garantem no máximo um pending/accepted por par. Somente gestor do destinatário aceita/recusa; um remetente cancela pendência e qualquer lado pode encerrar relação aceita.

Recebidas, enviadas e aceitas têm paginação de 12, identidade/categoria/região/reputação e ações. Uma única linha accepted é consultada nas duas direções; cliente/perfil público/ranking só consideram accepted. RLS impede leitura de pending/declined por clientes. Contatos privados continuam fora dos SELECTs genéricos e de DTOs públicos.

Notificações internas existentes recebem nova solicitação, aceite e recusa, com IDs e permissão de participação reavaliada ao ler. Não há WhatsApp automático. A API legada `decpro_set_partner` agora solicita/cancela e não publica unilateralmente. Nenhuma função privada recebe EXECUTE de browser/anon/service_role.

## Sessões e QA

Abas no mesmo perfil e origin compartilham cookies Supabase. Não são três sessões independentes. QA correto:

- Chrome perfil 1: Cliente.
- Edge/Firefox ou outro perfil: Profissional.
- Outro perfil/browser: Admin (Auth + platform_admins + segundo desafio).

Para testar **troca** de usuário, use propositalmente o mesmo perfil: cliente → sair → profissional; profissional → sair → cliente; admin → sair → cliente. Confirme nome/menu/dados novos e que a aba anterior não conserva conteúdo. A fronteira escuta Auth, BroadcastChannel (somente UID, nenhum token), foco/visibilidade/pageshow. Broadcast anuncia a identidade já resolvida pelo servidor após login/logout, evitando anúncio de sessão que ainda não foi concluída. Navegação de documento descarta Router Cache, CompareProvider e closures de dados; canais são removidos. Não há Zustand/query-cache/localStorage com dados de usuário neste código.

Não se criaram cookies por papel, sessão paralela ou autorização por URL. `getUser`, account type, vínculo/status da empresa e guards de segundo desafio continuam próximos das leituras/escritas. Um cookie alterado externamente sem evento de Auth/broadcast é verificado quando a aba ganha foco/volta à visibilidade; o app não pode detectar instantaneamente uma mutação silenciosa externa sem polling.

## Aplicação manual

Aplicar **`supabase/migrations/202610130001_decpro_provider_partnerships.sql`**, após `202610120006_decpro_marketplace_categories.sql`, antes de disponibilizar estas telas. Revisar em staging com backup e contas de QA separadas. Nenhuma migration anterior foi editada e nenhuma foi aplicada remotamente.

A migration mantém parcerias legadas publicadas como accepted. Se existiam A→B e B→A, preserva ambas as linhas, marca a reversa como cancelled e mantém uma relação ativa. Essa compatibilidade preserva o histórico/publicação anterior; novas relações exigem aceite. Não há DELETE de dados na migração. Novos campos de equipe/contatos, ordem do portfólio e índices são aditivos. RPCs/policies existentes são estendidas para consentimento e leitura profissional; não há RLS desativada.

Validação local e evidências: `docs/audits/account-provider/`. Os testes com adapters sintéticos não representam login real em staging nem medem latência da internet/Supabase remoto. A checagem de identidades remotas afetadas e carga com múltiplas conexões é parte do QA de staging.

## Validação final

- Testes existentes + novos: **434/434 passaram**. Nenhum teste foi removido; fixtures de CPF e loaders foram atualizados mantendo as verificações de segurança.
- Os 14 testes novos cobrem nomes/documentos/máscaras, identidade após liberação, remetente forjado, auto-parceria, duplicação, recusa/cancelamento, aceite por terceiro bloqueado, bilateralidade, exposição apenas accepted, notificações, contatos públicos, portfólio e performance.
- Lint: zero erros e zero avisos. Build: aprovado, com aviso de fallback da fonte Google Sans Flex do Next.
- Browser: **90 combinações** de 10 telas com 360, 375, 390, 412, 430, 768, 1024, 1280 e 1440 px. Cadastro profissional/cliente, escolha da conta, editor público, Navegar, perfil de outro provider, recebidas/enviadas/aceitas e estado vazio. Sem overflow, controles fora da tela ou nesting de links/botões/forms. Capturas foram inspecionadas.
- **32 verificações de interação/sessão**: radios exclusivos + teclado, CPF/CNPJ/DDD/CEP/UF/moeda por colagem, moeda digitada tecla a tecla/backspace, validade dos nomes, 12 destinos da sidebar (incluindo perfil interno), limpeza de canais e recarga completa em cliente↔profissional, admin↔profissional, logout e broadcast de outra aba. Zero hydration warnings nessas fixtures.
- PortalShell mantido: 74 verificações em 19 rotas, acesso direto, refresh e navegação, zero hydration warnings.
- Moeda na retomada do cadastro também é convertida no servidor (25.000,50 → 25000.50); logout exige gravação real dos cookies. Preview omite telefone sem autorização pública mesmo para gestores.

Evidência detalhada: [browser.json](audits/account-provider/browser.json), [tests-final.log](audits/account-provider/tests-final.log), [lint.log](audits/account-provider/lint.log), [build.log](audits/account-provider/build.log), [portal-hydration.log](audits/account-provider/portal-hydration.log). Dados/Auth/Storage nas fixtures são sintéticos. Cadastro, upload e login **reais no remoto**, alteração de sessão com cookies reais em múltiplos perfis e definição do trigger Auth remoto continuam sendo verificações de staging após aplicação manual.

## Investigar o e-mail remoto relatado

A correção elimina a perda de nome comprovada no cadastro e o fallback de e-mail. Não foi comprovado que a liberação troca o e-mail Auth: o código disponível não escreve esse campo. Compartilhamento de cookies pode explicar mostrar outra identidade em abas de QA, mas isso não comprova a causa específica da conta relatada. Antes de corrigir vínculos remotos, compare sempre o UUID antes/depois da liberação. No SQL Editor autorizado, estas leituras são suficientes para começar (substitua o UUID; não executar UPDATE):

```sql
select u.id,u.email,u.raw_user_meta_data->>'full_name' as signup_name,
 p.full_name as saved_name,m.organization_id,m.role,o.name as company,
 provider.id as provider_id,provider.owner_user_id
from auth.users u
left join public.profiles p on p.id=u.id
left join public.organization_members m on m.user_id=u.id
left join public.organizations o on o.id=m.organization_id
left join public.provider_profiles provider
 on provider.organization_id=o.id or provider.owner_user_id=u.id
where u.id='<UUID afetado>'::uuid;

select pg_get_functiondef('public.create_organization(text,text,text,text)'::regprocedure);
select t.tgname,p.oid::regprocedure,pg_get_functiondef(p.oid)
from pg_trigger t join pg_proc p on p.oid=t.tgfoid
where t.tgrelid='auth.users'::regclass and not t.tgisinternal;
```

Compare também o UUID do membro escolhido como responsável na tela administrativa com o Auth correspondente. E-mail comercial/cliente externo não substitui o login. Nenhuma identidade foi reparada remotamente neste trabalho.
