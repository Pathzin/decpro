# DecPro — MVP operacional

## Aplicação da migration

Não havia configuração/vínculo do Supabase CLI nem histórico de migrations no projeto. Nenhuma operação foi executada no banco remoto.

**Passo manual obrigatório:** no SQL Editor do projeto Supabase existente, executar integralmente `supabase/migrations/202610050001_decpro_operations.sql`. Depois, recarregar a aplicação. A migration executa em uma transação: qualquer conflito causa rollback, sem aplicação parcial.

O contrato existente esperado é:

- `organizations`: `id` UUID, `name`, `status`, `document_number`, `phone`, `office_address`.
- `organization_members`: `organization_id`, `user_id`.
- `profiles`: `id` (ID do usuário), `full_name`.
- Auth, assinaturas e RPCs comerciais/administrativas existentes permanecem intactos.

A migration cria apenas os 15 novos cadastros operacionais, funções auxiliares com prefixo `decpro_`, índices, triggers, policies e o bucket privado `decpro-assets`. Se algum desses objetos já existir no remoto, o script interrompe; compare o contrato existente antes de aplicar, em vez de duplicar estruturas.

## Segurança e comportamento

- Todas as páginas e Server Actions operacionais exigem sessão, vínculo e organização `active`.
- Todos os cadastros têm `organization_id`, RLS e relações com chaves estrangeiras compostas; IDs e empresa são imutáveis.
- Cada reserva usa período inclusivo e calcula o pico simultâneo de unidades. Um lock transacional por item serializa alterações de capacidade/reservas. Reduzir o total abaixo das reservas existentes também é bloqueado.
- Cancelar um evento não apaga dados financeiros nem reservas silenciosamente: remova explicitamente as reservas que não serão utilizadas.
- Orçamentos têm total de item calculado e subtotal/total recalculados por triggers. Alterações dos itens travam a proposta durante o cálculo. O desconto reduz o total até zero; não produz valores negativos.
- Transações da decoradora não alteram assinaturas. O atraso é apresentado quando um lançamento pendente passa do vencimento.
- Uploads aceitam JPG/PNG/WebP de até 3 MB, com validação de assinatura do arquivo. Os caminhos começam pelo ID da empresa; a visualização usa URLs assinadas por 10 minutos. Remover ou substituir uma imagem remove o arquivo correspondente. Exclusões em cascata deixam eventuais arquivos órfãos privados no Storage, sem referências visíveis; não há limpeza automática de objetos órfãos neste MVP.
- A edição da empresa usa uma RPC específica que modifica somente os campos permitidos e o nome do próprio usuário.
- Cadastros novos começam vazios. Não existe seed automático nem fornecedor global fictício.
- Listas exibem 12 registros por página. A leitura em lotes permite agregações corretas sem o limite padrão de 1.000 registros do PostgREST; para volumes maiores, a próxima evolução é paginação/agregação diretamente no banco.

## Validação local

```sh
npm run lint
npm run build
npm test
```

`@electric-sql/pglite` é usado exclusivamente como dependência de desenvolvimento para testar a migration em PostgreSQL isolado em memória. Os testes modelam os contratos existentes de Auth/Storage, exercitam SQL/RLS reais e não usam credenciais remotas. Esse engine roda uma conexão; os testes de capacidade não reproduzem a disputa entre conexões de um servidor Supabase. Os locks da migration fazem a proteção transacional no PostgreSQL de produção.

Não foram feitos commit, push ou deploy. Nenhum segredo ou nova variável de ambiente foi introduzido.
