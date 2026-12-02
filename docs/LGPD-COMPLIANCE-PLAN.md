# LGPD: status, lacunas e plano de adequação

Diagnóstico de 30/11/2026 sobre o código deste repositório, conduzido com as skills [goul4rt/lgpd-skills](https://github.com/goul4rt/lgpd-skills): `lgpd-audit`, `lgpd-legacy-retrofit`, `lgpd-legal-basis`, `lgpd-consent-schema`, `lgpd-retention-erasure`, `lgpd-vendor-audit`, `lgpd-privacy-policy`, `lgpd-incident-response` e `lgpd-eca-digital-minors`.

O diagnóstico não é parecer jurídico. A política, os termos, as bases legais e os prazos dependem de revisão por advogado(a) de proteção de dados. Também dependem de validação externa os contratos com fornecedores, a configuração de produção (regiões, logs, backups) e os processos humanos. O inventário de tabelas está em [PRIVACY-DATA-MAP.md](PRIVACY-DATA-MAP.md). O procedimento de incidentes está em [LGPD-INCIDENT-RUNBOOK.md](LGPD-INCIDENT-RUNBOOK.md).

## Enquadramento

| Item | Situação |
| --- | --- |
| Cenário | Híbrido: base existente com novas funcionalidades antes do lançamento (Pipeline C). |
| Porte | Pendente. Se a empresa for startup com receita de até R$ 16 milhões por ano, pode ser agente de pequeno porte (ATPP, Res. CD/ANPD nº 2/2022). Nesse caso, dispensa o encarregado formal, mas mantém o canal obrigatório (art. 11). Os prazos ao titular passam a ser 15 dias para a resposta simplificada e 30 dias para a completa (art. 14). O prazo de comunicação de incidente passa a 6 dias úteis. |
| Alto risco (Res. 2/2022, art. 4º) | Há critério específico: dados sensíveis (restrição alimentar) e dados de crianças (faixa etária de convidados). Ainda falta critério geral: larga escala ou impacto significativo. Hoje não é alto risco pelo teste cumulativo. Revisar com o crescimento da base. Recomenda-se, como boa prática e não como obrigação, um RIPD preventivo para convidados. |
| ECA Digital (Lei 15.211/2025) | Não se aplica, conforme análise abaixo. |

### ECA Digital: teste de acesso provável (art. 1º, parágrafo único)

O Romam não está entre as 8 categorias presumidas do Guia da ANPD de outubro de 2026: não é rede social, loja, sistema operacional, jogo, IA generativa nem comércio de itens proibidos a menores. O teste cumulativo fica assim:

| Critério | Avaliação |
| --- | --- |
| I. Atratividade para menores | Ausente: planejamento de eventos e contratação de fornecedores, sem gamificação nem conteúdo infantil. |
| II. Facilidade de acesso | Presente: cadastro aberto e gratuito. |
| III. Risco relevante | Baixo: as conversas são só entre cliente e profissional ligados a um pedido, e não há feed público nem contato aberto com desconhecidos. |

**Conclusão:** falta o critério I, então o ECA Digital não se aplica. A exigência de 18 anos ou mais nos Termos não afasta a lei sozinha (Decreto 12.880/2026, art. 19, § 2º). Reavaliar se surgirem recursos sociais, jogos ou IA.

Os dados de crianças como convidados continuam sujeitos ao art. 14 da LGPD: melhor interesse, base legal dos arts. 7º ou 11 (Enunciado CD/ANPD nº 1/2023), coleta mínima e nenhuma exposição pública.

## Matriz de lacunas

Legenda: `OK` verificado no código, `PARCIAL`, `GAP` e `EXTERNO` (depende de validação fora do repositório).

| Dimensão | Status | Evidência |
| --- | --- | --- |
| Inventário de dados e cookies | OK | [PRIVACY-DATA-MAP.md](PRIVACY-DATA-MAP.md). Só cookies essenciais: `sb-*`, `decpro-invite-*` (30 dias, SameSite=Strict) e `decpro-admin-*` (10 min). Sem analytics, pixel ou `localStorage` com dados pessoais. |
| Base legal por atividade | PARCIAL | Tabela publicada em `/privacidade`. Falta a avaliação de legítimo interesse (LIA, arts. 7º, IX e 10) da análise de fornecedores e dos registros de segurança. |
| Encarregado ou canal | GAP | Sem nome ou contato publicado (Res. 18/2024, ou canal ATPP pelo art. 11 da Res. 2/2022). O portal `/conta/privacidade` só atende quem tem conta. |
| Atendimento ao titular | OK com ressalva | Pedidos e exportação JSON em `/conta/privacidade`, agora incluindo os aceites. Exclusão por revisão humana. Falta publicar os prazos ao confirmar o porte. |
| Registro de aceite dos Termos | OK | Implementado em 30/11/2026 (veja abaixo). |
| Consentimento | OK (não se aplica hoje) | O único tratamento por consentimento é a localização, revogável na permissão do navegador e sem armazenamento. Não há marketing nem cookie opcional. Se surgirem, usar o padrão de registro de eventos da `lgpd-consent-schema`, separado dos Termos. |
| Criptografia | PARCIAL / EXTERNO | HTTPS e HSTS no código. Em repouso, depende do provedor (Supabase) e precisa ser confirmado no plano contratado. CPF e documentos sem criptografia por coluna. |
| Trilha de auditoria | PARCIAL | Aceites só de inclusão, `trust_audit` e `privacy_requests`. Sem trilha encadeada (P2). |
| Retenção e eliminação | GAP | Só `decpro_technical_retention` (convites). Sem matriz de retenção, sem descarte de documentos de verificação e sem bloqueio de backup após restauração. |
| Fornecedores e contratos de tratamento (art. 39) | EXTERNO | Supabase, Vercel e Geoapify são operadores. Confirmar os contratos (DPAs) vigentes. |
| Transferência internacional | EXTERNO | Região do projeto Supabase e da Vercel não versionada. EUA exigem as cláusulas-padrão do Anexo II da Res. 19/2024, sem alteração. Geoapify (Alemanha) fica coberta pela Res. 32/2026, que reconhece a UE como adequada. |
| Incidentes (Res. 15/2024) | PARCIAL | Procedimento e modelo de registro de 5 anos criados em [LGPD-INCIDENT-RUNBOOK.md](LGPD-INCIDENT-RUNBOOK.md). Falta nomear os responsáveis e fazer um exercício simulado. |
| Registros de acesso (Marco Civil, art. 15) | EXTERNO | Confirmar se Vercel e Supabase Auth guardam IP, data e hora por 6 meses. Senão, criar a guarda com acesso restrito. |
| Identificação do fornecedor (Decreto 7.962/2013) | GAP | Rodapé e política sem razão social e CNPJ. |
| ECA Digital | OK (não se aplica) | Análise acima. |

## Implementado nesta rodada

1. **Aceite com versão nos cadastros.** Caixa obrigatória e desmarcada: "Tenho 18 anos ou mais, li e aceito os Termos de uso e estou ciente da Política de Privacidade".
   - Validada no servidor (`acceptedLegal`) nos três fluxos: cadastro de cliente, "Concluir cadastro" (que cobre a confirmação por e-mail) e cadastro de profissional.
   - É prova de aceite de contrato (art. 7º, V), não consentimento, como manda a `lgpd-consent-schema`.
   - Versões em `src/lib/legal.ts`.
2. **Tabela `legal_acceptances` só de inclusão** (migration `202611300001_romam_legal_acceptances.sql`).
   - Gatilhos bloqueiam alteração, exclusão e esvaziamento da tabela. RLS deixa cada pessoa ler só os próprios aceites.
   - Inclusão apenas pela RPC `decpro_record_legal_acceptance`, com a identidade da sessão. Sem chave estrangeira para `auth.users`, para a prova sobreviver à exclusão da conta.
   - Coberto por `tests/legal-acceptances.test.mjs`.
3. **Exportação do titular** ganhou a seção "Aceites" (`/conta/privacidade/exportar?kind=legal`).
4. **Política de Privacidade reescrita** pelos elementos do art. 9º: finalidades e bases legais, papel de controlador ou operador, tabela de cookies, operadores, transferência internacional, retenção, segurança, direitos e prazos, dado sensível e crianças, idade mínima. Os pontos que dependem da empresa estão sinalizados.
5. **Termos de uso** com idade mínima, aceite com versão, cláusula de operador para dados que a empresa cadastra (art. 39), suspensão com contestação e encerramento.
6. **Impressão de proposta sem Google Fonts.** O IP do leitor não vai mais ao Google, e a CSP deixou de liberar `fonts.googleapis.com` e `fonts.gstatic.com`.
7. **Aviso de dado sensível** no campo de restrição alimentar do convidado.

## Pendências priorizadas

### P0: antes do lançamento

| # | Ação | Tipo |
| --- | --- | --- |
| 1 | Confirmar o porte (ATPP ou padrão) e publicar o encarregado, ou o canal ATPP, com e-mail de privacidade aberto também a quem não tem conta. | Organizacional + web |
| 2 | Publicar razão social, CNPJ e endereço na política, nos termos e no rodapé. | Organizacional + web |
| 3 | Revisão jurídica da política e dos termos. Ao publicar a versão final, atualizar `LEGAL_VERSIONS`. | Jurídica |
| 4 | Verificar a região Supabase e Vercel e formalizar os contratos de tratamento e as cláusulas-padrão da Res. 19/2024 com os provedores fora da UE. | Contratual + infra |
| 5 | Guardar os registros de acesso por 6 meses (Marco Civil, art. 15). | Infra |
| 6 | Nomear os responsáveis do procedimento de incidente. | Organizacional |

### P1: logo após o lançamento

| # | Ação | Tipo |
| --- | --- | --- |
| 1 | Pedir novo aceite quando `LEGAL_VERSIONS` mudar: comparar o último aceite com a versão atual no login e mostrar a tela de aceite (`channel='reacceptance'`, já previsto no banco). | Engenharia |
| 2 | Matriz de retenção por documento, com fundamento, prazo e marco inicial, e job de eliminação ou anonimização. Descartar documentos de verificação pelo Storage API após a decisão. Bloquear o reaparecimento de dados após restaurar um backup. | Engenharia + jurídico |
| 3 | Avaliações de legítimo interesse (LIA) da análise de fornecedores e dos registros de segurança. | Jurídica |
| 4 | Registro das operações (ROPA, art. 37) a partir do mapa de dados, com base legal, papel e prazo por linha. | Governança |
| 5 | Mostrar o CPF mascarado na interface e revisar onde ele é realmente necessário. | Engenharia |
| 6 | Exercício simulado anual de incidente. | Operacional |

### P2: maturidade

- RIPD preventivo de convidados (dado sensível e de crianças).
- Criptografia por coluna de CPF e documentos, com chave fora do banco, se o risco justificar.
- Trilha de auditoria encadeada.
- Banner de consentimento só se entrar analytics ou marketing: scripts carregados depois do aceite, "Aceitar" e "Recusar" com o mesmo peso e registro de eventos.
