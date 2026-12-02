# DecPro — Macrofase final 6 + 7

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Implementação local em 11/10/2026. As migrations anteriores, até `202610110005`, foram informadas como aplicadas pelo responsável. Nenhum SQL desta entrega foi executado remotamente, nenhum deploy foi realizado e nenhum dado real foi criado, removido ou alterado.

## Assist: arquitetura e autorização

`/assistente` e `/cliente/assistente` → Server Action `askAssist` → identidade autenticada → cota transacional → uma RPC de leitura escolhida explicitamente na interface → projeção mínima → `AIProvider` server-only → resposta em texto e evidência do contexto utilizado.

O modelo não escolhe ferramentas: cada interação consulta somente o assunto selecionado. Não recebe SQL, credenciais, identificadores de tenant, acesso à internet ou funções de escrita. Não há agente autônomo, histórico persistido, embeddings nem nova tabela de mensagens. Alterações continuam nas telas existentes com suas confirmações. A conta e a organização são resolvidas no banco; um evento informado pelo navegador nunca basta para autorizar uma leitura.

| Ferramenta | Contexto e limite | Autorização |
| --- | --- | --- |
| get_event_summary | Tipo/data/status e progresso | Equipe do evento, cliente vinculada ou profissional relacionado |
| get_pending_tasks | Totais e até 12 tarefas | Visibilidade e relação atuais; notas internas excluídas |
| get_budget_summary | Orçamento pessoal ou despesas contratadas do evento | Cliente própria; equipe do evento |
| get_upcoming_events | Até 5 eventos futuros | Organização ativa atual ou eventos relacionados |
| get_pending_followups | Contagens de contatos e propostas sem resposta | Equipe da organização atual |
| get_contract_summary | Contratado, recebido, saldo, atrasos e próximo vencimento | Contratos próprios ou gerenciáveis; agregação financeira em conjunto |
| get_inventory_conflicts | Contagem e até 12 itens | Equipe da organização atual |
| get_guest_summary | Somente contagens de RSVP/acompanhantes | Acesso privado ao evento; sem lista ou contato de convidados |
| search_available_providers | Até 3 empresas com motivos existentes | Cliente; categoria validada, data/região e orçamento autorizados |
| get_operation_summary | Unidades reservadas, não separadas e não retornadas | Equipe do evento |
| get_notification_summary | Total e não lidas | Caixa do próprio usuário |

As recomendações reutilizam o ranking determinístico existente. IA explica os motivos recebidos; não inventa disponibilidade, preço ou posição. Profissional independente tem apenas assuntos relacionados disponíveis na interface. Permissões são verificadas novamente no banco mesmo com requisição forjada.

## Fornecedor e limites

`src/lib/assist/provider.ts` define `AIProvider`; o adaptador inicial usa uma única chamada à API Responses da OpenAI em endereço fixo HTTPS, sem redirecionamento, ferramentas externas ou tentativas automáticas. `AI_PROVIDER=openai`, `AI_MODEL` e `AI_API_KEY` são exclusivamente de servidor. O modelo é configurado pelo operador, sem nome ou preço presumido. Se essas variáveis não estiverem configuradas, aparece “DecPro Assist ainda não configurado” e a aplicação permanece utilizável.

A cada pergunta, a pessoa confirma o envio ao fornecedor. Limites: pergunta 1.000 caracteres, textos de contexto 240 caracteres, arrays 12 entradas, contexto serializado 16.000 caracteres, saída 1.200 tokens / 6.000 caracteres e resposta HTTP 64 KiB. Timeout de quota 5 s, consulta 8 s e IA 20 s. O contexto passa por exclusão de IDs, caminhos, hashes, notas, documentos, contatos e tokens, com redação adicional de padrões pessoais nos textos. Essa redação é uma defesa complementar; não garante identificação de todo dado pessoal possível. Não enviar narrativas de convidados ou documentos.

Tratamento de prompt injection: instruções fixas, dados identificados como não confiáveis, ferramenta escolhida fora do modelo, nenhuma capacidade de escrita e resposta escapada por React. Testes verificam o request e a ausência de ferramentas/chaves; não alegam provar que um modelo real sempre segue todas as instruções.

Cotas persistentes: usuário 6 interações/10 min e 40/dia; organização 60/10 min e 600/dia. Locks transacionais serializam as cotas. Uma chamada externa que falha continua consumindo a tentativa, evitando repetição ilimitada. Contadores antigos são elegíveis à manutenção depois de dois dias. Não há histórico de conversa no DecPro. `store:false` reduz a persistência de estado da API, mas não significa Zero Data Retention nem elimina por si só todos os logs do fornecedor: conferir contrato, região e políticas antes de habilitar. [Documentação de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data).

## Migrations novas: aplicação manual, nesta ordem

1. `202610120001_decpro_assist.sql`: ferramentas de leitura e contadores privados.
2. `202610120002_decpro_privacy_hardening.sql`: solicitações/exportação e manutenção técnica; índices de notificações/mensagens.
3. `202610120003_decpro_bounded_jobs.sql`: estado privado e lote retomável do job.
4. `202610120004_decpro_read_performance.sql`: autorização uma vez por evento para equipe/cliente nas leituras de tarefas; profissionais preservam a autorização individual.
5. `202610120005_decpro_rpc_hardening.sql`: helpers internos fora do REST e whitelist de categorias de quota pública.

Tabelas novas: `decpro_private.assist_usage`, `public.privacy_requests`, `decpro_private.planning_job_state`. Todas com RLS; as privadas não têm acesso por anon, authenticated ou service_role. Não duplicam eventos, convidados, contratos, financeiro, CRM, acervo ou inbox. Nenhuma migration destrói registros de negócio. A manutenção de dados técnicos é separada e não está agendada remotamente.

## Verificações e limites da entrega

Artefatos reproduzíveis em [audits/phase-6-7](audits/phase-6-7/README.md). Testes usam PostgreSQL isolado e claims de fixture; não são uma certificação de Supabase Auth remoto. Concorrência usa conexões independentes de PostgreSQL nativo. A auditoria visual renderiza componentes reais com dados fictícios no Chrome; não autentica usuários no serviço gerenciado. Nenhuma chave de IA foi usada para testar um fornecedor externo.

O cenário de 100.000 tarefas entre duas organizações reduziu a consulta do Assist de aproximadamente 9.475 ms para 138 ms; a página indexada retornou em cerca de 0,6 ms nessa máquina. Isso não certifica latência de produção nem elimina os custos das demais métricas de acervo, ranking e contratos. Medir esses domínios em staging com volume e concorrência representativos antes de afirmar suporte global a 100 mil registros.

Documentação obrigatória: [auditoria](SECURITY-AUDIT.md), [mapa de dados](PRIVACY-DATA-MAP.md), [produção/recuperação](PRODUCTION-RUNBOOK.md), [staging e deploy](DEPLOYMENT.md).

**Status: NOT READY para produção.** O código e a validação local estão entregues. Bloqueios externos: staging separado e testes Auth/Storage/Realtime reais, comparação do schema remoto, aplicação manual das migrations, revisão jurídica e identificação do controlador, backups/restore de banco e objetos, domínio/Auth, confirmação da infraestrutura de limites, monitoramento e ativação manual do cron. Há um advisory alto sem correção publicada na cadeia de ferramentas de desenvolvimento. Push e WhatsApp continuam inativos; Assist pode permanecer desabilitado até completar a contratação e a validação do fornecedor.
