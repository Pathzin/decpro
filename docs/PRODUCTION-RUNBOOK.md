# Operação, diagnóstico e recuperação

> Para preparar a release regional DecPro 2.0, consulte o [checklist e procedimento atual](DECPRO2-04-LAUNCH-READINESS.md). Este runbook complementa a operação; não autoriza aplicação remota, deploy ou mudança de configuração por conta própria.

Documento preparado; nenhuma configuração remota foi executada. Aplicar somente ao ambiente identificado e autorizado. Responsáveis por operação, segurança, privacidade e incidentes devem ser definidos antes da abertura pública.

## Sinais de saúde e falhas

`GET /api/health` retorna somente `{"status":"ok"}`, sem cache e sem informações de configuração. É liveness do processo, não prova de conectividade com Supabase, saúde do cron, Storage ou fornecedor de IA. Complementar com monitoramento privado de autenticação e consultas de leitura de fixture em staging, alertas do Supabase/Vercel e health administrativo do job.

`instrumentation.register` valida ambiente na inicialização Node; falhas emitem nomes de variáveis, nunca valores. `onRequestError` produz apenas código de evento e categoria de rota. Não registrar pergunta/contexto/resposta de IA, documentos, emails, CPF, cookies, Authorization, URLs assinadas ou tokens RSVP. Configurar redaction de query strings e headers nos logs de infraestrutura; o código não controla logs externos da Vercel/Supabase. Não habilitar logging de bodies do provider.

Assist: erro amigável e sem retry automático; quota 5 s, contexto 8 s, fornecedor 20 s. Limites de resposta impedem buffering ilimitado. Export e solicitações têm timeout de 8 s. Recebimentos, propostas, convidados e movimentações preservam seus operation/request keys existentes. Em falha de rede após escrita, repetir com a mesma chave; não gerar chave nova cegamente. Confirmar o registro na tela antes de repetir pagamento ou movimento físico.

Se o fornecedor de IA falhar: manter os módulos principais disponíveis, retirar `AI_PROVIDER`/demais configurações do ambiente na próxima release autorizada e confirmar estado “ainda não configurado”. Não oferecer fallback com dados inventados. Para falha geral de banco, mostrar indisponibilidade sem ampliar permissões; investigar região, quotas, migrations e pool de conexões.

## Jobs definitivos, configuração separada

As migrations criam `decpro_planning_job_batch(25)` e estado privado; **não habilitam pg_cron nem agendam jobs**. O browser, anon, authenticated e service_role não executam o job ou a retenção. Usar SQL owner do banco somente após revisão do projeto correto.

1. Habilitar Supabase Cron/pg_cron pelo Dashboard no projeto de staging.
2. Aplicar as cinco migrations novas na ordem de PHASE-6-7.
3. Revisar e executar manualmente `supabase/ops/enable_planning_cron.sql`.
4. Verificar dois jobs nomeados: `decpro-planning-batch` a cada 2 min e `decpro-technical-retention` diariamente às 04:19 GMT/UTC, confirmar timezone real da extensão. Os horários de lembretes continuam São Paulo no SQL.
5. Verificar cron.job_run_details, última execução e ausência de erros. O batch tem `statement_timeout=45s`, até 25 organizações por execução, cursor persistente e lock contra concorrência. Por organização, a criação de tarefas periódicas existente continua limitada a 24 por passe; futuros passes completam o backlog.
6. Examinar `decpro_admin_job_health()` através de sessão com desafio administrativo: last_success_at, processed, cycles e continuidade. Não tornar esse diagnóstico público.

O ciclo depende de volume: 1.000 organizações em lotes de 25 a cada dois minutos levam aproximadamente 80 minutos para percorrer, além do fechamento do cursor. O batch mantém atomicidade: falha de uma organização faz rollback do lote e do cursor. Um tenant problemático pode repetir o erro e bloquear o avanço; investigar essa organização e corrigir a causa antes de tentar manualmente. Não pular registros sem registrar a decisão. Reduzir lote se duração se aproximar do timeout; dimensionar frequência e infraestrutura antes de prometer entrega imediata para todos.

Monitoramento operacional recomendado: alertar último sucesso >10 min, erros consecutivos, crescimento do backlog, duração >30 s e ciclo fora do intervalo esperado para a quantidade de tenants. Essas são metas iniciais propostas, não alertas já configurados. Revisar retenção dos registros cron.job_run_details com operação; nenhuma limpeza de histórico cron foi ativada nesta entrega. [Supabase Cron — documentação oficial](https://supabase.com/docs/guides/cron/quickstart).

Para interromper somente estes dois jobs, revisar e executar `supabase/ops/disable_planning_cron.sql`. Não remover extensão, reiniciar banco ou cancelar sessões indiscriminadamente. Reativação usa nomes estáveis e mantém idempotência/cursor. Após restore, confirmar jobs e cursor antes de reativar para evitar disparos indevidos.

## Backup e recuperação

Antes de qualquer migration em staging/produção: confirmar backup recente, restore testado e escopo de Storage. Verificar no Dashboard o plano e a disponibilidade efetiva de backups/PITR; não presumir que o projeto atual tem esses recursos. **Backup do banco não contém os binários Storage**. Manter estratégia separada de objetos, thumbnails, manifest de caminhos e criptografia/acesso. [Fonte oficial — backups Supabase](https://supabase.com/docs/guides/platform/backups).

Metas propostas para aprovação: RPO de até 24 h com backup diário, ou menor com PITR contratado; RTO só pode ser aceito depois de medir restore com tamanho representativo. Não anunciar RPO/RTO garantidos antes desse ensaio.

Ensaio de restore, em projeto descartável separado e autorizado:

1. Exportar schema, dados e objetos pelo processo aprovado; não gravar credenciais no comando, Git ou relatório. Proteger o backup fora do repositório e restringir quem pode lê-lo.
2. Restaurar no projeto de ensaio, nunca sobre o projeto real. Reconfigurar secrets de servidor, Auth callbacks e policies de Storage do ambiente de ensaio.
3. Reaplicar grants, schema exposto, publicação Realtime e configurações que não forem carregadas automaticamente. Verificar RLS de todas as tabelas e EXECUTE dos helpers.
4. Conferir contagens, referências, totals de snapshots/contratos, pagamentos confirmados versus ledger, parcelas abertas, reservas/movimentos e estados do RSVP.
5. Confirmar arquivos originais e thumbnails, documento privado e anexos de contratos/tarefas; validar que A não lê B e que URLs privadas permanecem privadas.
6. Reaplicar exclusões/revogações aprovadas depois da data do snapshot; restaurar não pode reativar consentimento, convite revogado ou perfil bloqueado.
7. Rodar o roteiro de staging, registrar duração/perda potencial/erros e aprovar RPO/RTO. Reativar cron apenas depois da conferência.

Rollback de release: restaurar o deploy anterior autorizado quando compatível com schema aditivo. Não apagar tabelas, snapshots ou recibos para voltar versão. Correção de migration aplicada deve ser outra migration forward. Em restore destrutivo, exigir plano concreto, escopo, backup e aprovação específica antes da execução; isso não faz parte desta entrega.

## Incidentes e checklist diário

Se suspeitar de vazamento: conter o recurso atingido, preservar evidência sem divulgar dados, revogar credenciais/sessões afetadas, revisar Storage/publicação e acionar responsável por privacidade para avaliar comunicação e obrigações. Não desligar RLS para diagnosticar. Se somente um tenant falha, tratar seu vínculo/status/schema sem conceder acesso global.

Conferir disponibilidade do app, Auth, falhas de ações, jobs, saldo dos contratos versus ledger, pendências de confirmação, capacidade e acervo, fila de privacidade, moderação, custos de IA e eventuais limites da infraestrutura. Logs úteis devem conter códigos, duração agregada e identificadores técnicos aprovados, não dados sensíveis. Runbooks e acessos administrativos devem estar disponíveis a pelo menos dois responsáveis designados, com acesso mínimo.
