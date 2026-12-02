# Procedimento de incidente com dados pessoais

Base: art. 48 da LGPD e Resolução CD/ANPD nº 15/2024. Este é um modelo preparatório: os responsáveis precisam ser nomeados antes do lançamento (veja [LGPD-COMPLIANCE-PLAN.md](LGPD-COMPLIANCE-PLAN.md)).

## Responsáveis

| Papel | Pessoa | Contato |
| --- | --- | --- |
| Encarregado ou canal de privacidade | A definir | A definir |
| Engenharia e segurança | A definir | A definir |
| Jurídico | A definir | A definir |

## Prazos

| Obrigação | Padrão | Agente de pequeno porte |
| --- | --- | --- |
| Comunicar a ANPD (art. 6º) | 3 dias úteis a partir da ciência | 6 dias úteis, salvo risco à integridade física ou moral ou à segurança pública, quando volta a 3 |
| Comunicar os titulares (art. 9º) | 3 dias úteis | 6 dias úteis, com a mesma exceção |
| Complementar comunicação preliminar | 20 dias úteis | 40 dias úteis |
| Registro interno de todos os incidentes (art. 10) | Mínimo de 5 anos | Mínimo de 5 anos |

## Quando comunicar

Comunique quando houver **as duas condições** (art. 5º):

- **A:** potencial de afetar significativamente direitos dos titulares, como fraude, discriminação, dano material ou moral ou perda de controle dos dados.
- **B:** ao menos uma destas categorias. No Romam, a coluna da direita mostra onde cada uma aparece:

| Categoria | Onde aparece no Romam |
| --- | --- |
| Dados sensíveis | Restrições alimentares de convidados |
| Crianças, adolescentes ou idosos | Convidados com faixa etária "Criança" |
| Dados financeiros | Contratos, parcelas e comprovantes registrados |
| Dados de autenticação | Sessões, tokens de convite e segredos administrativos |
| Dados sob sigilo | Não há hoje |
| Larga escala | Avaliar no caso concreto (número de titulares, volume, duração, alcance) |

## Passo a passo

1. **Ciência (T+0).** Anote data, hora e fuso do momento em que se soube que dados pessoais foram afetados. Esse é o início do prazo. Acione os responsáveis.
2. **Contenção (até 4 h).**
   - Revogue sessões e chaves: Supabase (service role, chave publicável), `ADMIN_CHALLENGE_SECRET` e `GEOAPIFY_API_KEY`.
   - Bloqueie a rota ou o bucket afetado e revogue os tokens de convite expostos.
   - Preserve logs (Vercel, Supabase Auth e banco) **antes** de reiniciar ou corrigir.
   - Se o incidente ocorreu num operador, peça o relatório técnico.
3. **Escopo (até 24 h).** Levante:
   - quais dados foram afetados e se estavam criptografados com a chave a salvo;
   - quantos titulares, separando crianças;
   - a decisão do art. 5º, que é do encarregado com o jurídico.
4. **Comunicação.**
   - **À ANPD:** pelo peticionamento eletrônico, com os 12 itens do art. 6º, § 2º.
   - **Aos titulares:** linguagem simples, com os 7 itens do art. 9º, individualmente ou por aviso público por no mínimo 3 meses quando não der para individualizar.
5. **Pós-incidente.** Investigue a causa raiz, corrija com teste de regressão e registre abaixo, inclusive quando não houver comunicação, com o motivo.

## Registro interno (manter por no mínimo 5 anos)

Copie o bloco abaixo para cada incidente. Não coloque dados pessoais dos titulares no registro: descreva categorias e quantidades.

```markdown
## INC-AAAA-NNN
- Data/hora do incidente:
- Data/hora da ciência de dados pessoais afetados:
- Descrição e causa:
- Categorias de dados e número de titulares (crianças: N):
- Avaliação do art. 5º (A + B) e decisão:
- Comunicação à ANPD (data, protocolo) ou motivo de não comunicar:
- Comunicação aos titulares (data, meio):
- Medidas adotadas:
- Guardar até (mínimo 5 anos):
```

Nenhum incidente registrado até 30/11/2026.
