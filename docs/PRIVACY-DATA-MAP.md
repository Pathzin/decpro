# Mapa técnico de dados e processo de privacidade

Minuta técnica em 11/10/2026, sujeita a revisão jurídica. O controlador deve definir identificação, canal de contato/encarregado, bases legais, operadores, transferências internacionais, retenção e procedimento de incidentes antes da publicação dos textos definitivos. As páginas `/privacidade` e `/termos` indicam explicitamente essa pendência; não constituem certificação de conformidade.

| Domínio / armazenamento | Dados / finalidade | Acesso e exposição | Retenção implementada ou pendência |
| --- | --- | --- | --- |
| Supabase Auth / profiles / accounts | Identidade, contato, sessão, perfil | Titular; administração validada | Exclusão revisada; nenhuma limpeza automática de Auth |
| organizations / memberships / subscriptions | Empresa, membros e liberação comercial | Equipe da própria empresa; admin autorizado | Prazo contratual/legal a definir |
| clients / client_profiles / events / intake | Cliente, CPF quando informado, evento, orçamento, endereço | Tenant e vínculos explícitos | CPF/contatos excluídos da IA; retenção de negócio a aprovar |
| leads / activities / quotes / versions | CRM, histórico, proposta e snapshot aceito | Empresa e destinatária explícita | Preservação auditável; definir prazo com jurídico |
| contracts / installments / payments / history / transactions | Contrato, valores, datas, conferência e comprovante externo | Membro/gerente autorizado | Não excluir automaticamente obrigações, recibos e auditoria |
| inventory / reservations / incidents / loads / crew | Acervo, separação, logística; contato de equipe externa | Tenant | Necessidade operacional e revisão de retenção |
| tasks / comments / attachments / schedules | Planejamento, responsáveis, imagens e comentários | Visibilidade por evento; notas internas só equipe | Anexos privados; descarte revisto após finalidade |
| guests / groups / tables | Nome, contato, presença, acompanhantes, faixa etária, restrição alimentar | Equipe e cliente vinculada; RSVP individual por token | Não expor lista pública ou ao Assist; restrições alimentares podem ser sensíveis; retenção jurídica pendente |
| event_sites / convite | Conteúdo publicado, fotos, token/hash/expiração | Publicação opt-in; privado por convite | Hash expira em 180 dias; manutenção revoga hashes vencidos, não apaga convidados |
| messages / conversations | Texto e participantes | RLS por conversa | Export só mensagens próprias; retenção deve ser aprovada |
| reviews / reports / trust_audit | Opinião, reply, denúncias e moderação | DTO público minimizado; raw privado | Manter finalidade/moderação; prazo aprovado pendente |
| verification_requests / bucket verification | Imagem de documento, decisão e snapshot | Profissional e admin com desafio | Privado; não enviar à IA; descarte de documento exige processo e revisão |
| reminders / receipts / preferences / push_subscriptions | Avisos, preferências, leitura e endpoint push | Pessoa/tenant autorizados | Push/WhatsApp inativos; avaliar prazo técnico e revogação |
| marketplace_search_daily | Contagens agregadas por data/região/categoria | Administração autorizada | Não armazena query, telefone, IP ou pessoa |
| assist_usage privado | IDs internos de usuário/empresa, dia e contadores | SQL interno; sem navegador/modelo | Elegível à limpeza após dois dias; nenhum histórico de conversa |
| privacy_requests | Pedido, observação curta, decisão e responsável | Titular e admin com desafio | Trilha do atendimento; retenção aprovada pendente |
| planning_job_state privado | Cursor técnico e último sucesso | SQL owner; health só admin | Uma linha; sem conteúdo de usuário |
| Vercel/infra/logs/backup | Execução, disponibilidade e recuperação | Operadores autorizados | Redigir query strings/tokens; definir prazo dos logs e backup |

## Direitos e atendimento

`/conta/privacidade` (também `/cliente/privacidade`) permite acesso ao estado do pedido e exportação paginada de conta, mensagens próprias, contratos da pessoa e avaliações de autoria própria. Até 50 registros por página; downloads privados sem cache. Para exportar todas as páginas, escolher a seção e repetir até completar o `total` retornado. Dados de terceiros e notas internas não entram automaticamente; organização, convidados e documentos exigem análise ampliada. O formato JSON fornece cópia dos registros disponíveis, sem prometer portabilidade entre qualquer produto.

Correção normal continua nas telas existentes. Pedidos `access`, `correction`, `export`, `deletion` e `revocation` são registrados com identidade derivada da sessão (sem parâmetro de titular) e limite de cinco/dia. Não solicitar CPF, senha, token ou documento no campo de observação. Administração recebe fila privada com barreiras completas; a ação exige confirmação e resposta antes de registrar `in_review`, `fulfilled` ou `rejected`. Marcar fulfilled não executa exclusão: o responsável deve primeiro realizar o tratamento aprovado, verificar e registrar a justificativa.

Procedimento operacional:

1. Receber e registrar; usar sessão autenticada para confirmar a pessoa. Reforçar identificação proporcional se houver risco de exposição, sem coletar documentos desnecessários.
2. Delimitar dados próprios, registros compartilhados e obrigações de preservação. Identificar controlador/operador responsável e prazo aplicável ao pedido.
3. Exportar/corrigir somente o escopo aprovado. Entregar de forma privada; não usar link público ou chamado com segredo.
4. Para exclusão, listar previamente referências/FKs, contratos vigentes, recibos, auditoria, arquivos Storage, mensagens e dados de terceiros. Preferir anonimização ou restrição quando legalmente adequada. Não executar cascatas ou SQL genérico sem revisão.
5. Para revogação, interromper a finalidade baseada em consentimento quando aplicável. Desabilitar IA/preferências, revogar convites/canais e reavaliar publicação de site/perfil. Outras finalidades devem ter fundamento próprio.
6. Após aprovação específica, usar APIs de Auth/Storage apropriadas em ambiente administrativo protegido. Remover objetos pelo Storage API, não apenas linhas de storage.objects; confirmar thumbnails e URLs assinadas. Registrar resultado sem dados sensíveis.
7. Responder com o resultado e justificativa, inclusive limites de terceiros/preservação. Cumprir os prazos validados pelo controlador; não interpretar a fila técnica como extensão automática do prazo legal.

A ANPD descreve os direitos e diferenças de prazo para confirmação/acesso detalhado; o responsável jurídico deve integrar essas condições ao atendimento. [Fonte oficial — direitos dos titulares](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares).

## IA, consentimento e terceiros

Por padrão, Assist desconfigurado não faz request externo. Cada envio exige confirmação explícita e pergunta até 1.000 caracteres; uma RPC autorizada fornece somente resumo mínimo. Não há histórico local. Cotas identificam a pessoa internamente, mas IDs, documentos, contatos e hashes não entram no contexto externo. O usuário ainda pode digitar texto pessoal: redação por regex não detecta tudo, e o fluxo orienta evitá-lo. Não tratar esse checkbox isoladamente como solução completa de base legal, transparência, transferência ou contratação.

O fornecedor OpenAI recebe pergunta minimizada e contexto com `store:false`; retenção de segurança do fornecedor pode existir. Contrato/DPA, país/região de processamento e política aplicável devem ser revisados antes de habilitar. [Documentação oficial de dados da API](https://developers.openai.com/api/docs/guides/your-data). Supabase e Vercel também são operadores de infraestrutura a mapear contratualmente; configurações comerciais concretas não foram verificadas nesta entrega.

## Retenção e backups

Rotina owner-only `decpro_technical_retention(1000)` remove lotes de contadores Assist antigos e revoga hashes de convites vencidos. Não há retenção automática de mensagens, convidados, documentos, contratos ou solicitações. Essa ausência de política aprovada é uma pendência de produção, não uma declaração de retenção ilimitada autorizada.

Definir prazos por finalidade, obrigações e risco; documentar responsáveis e revisão periódica. Backups têm acesso restrito, prazo aprovado e restauração auditada; após restore, reaplicar restrições/exclusões aprovadas desde o snapshot. O restore não deve republicar convites revogados ou perfis desativados. Planejar descarte dos backups ao fim do prazo e evitar guardar exports pessoais em Git ou artefatos de CI.
