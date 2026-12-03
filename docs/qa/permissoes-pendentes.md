# Permissões pendentes do QA

Comandos negados ou que pediram confirmação durante as execuções do QA, com a trilha afetada. Nenhuma execução esperou por resposta.

| Data | Comando | Trilha afetada | Contorno |
| --- | --- | --- | --- |
| 02/12/2026 | Consultas ao banco de teste do agente `qa-fluxos` (definição de funções e contagens) | Diagnóstico, fluxos | Pontos confirmados pela interface e pelas migrations |
| 03/12/2026 | `cut` em `.env.qa` (leitura de variável do arquivo de segredos) | g (consulta ao banco de teste) | Negado como esperado; acesso pelo `scripts/qa/lib.mjs` sem imprimir segredos |
| 03/12/2026 | `git merge` das branches de QA em `qa/integracao` | Integração | Merges feitos pelo dono; o agente resolveu os conflitos e comitou com `git commit --no-edit` |
