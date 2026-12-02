-- Clients run the planning of their personal events themselves.
-- 1. The linked client manages checklist, day schedule and templates of their
--    own personal event (the system organization has no staff to do it).
--    Provider-led events keep the original rule: only the organization's team.
-- 2. Two global starter templates for any event type, with guidance in each
--    item, so an empty event can start from a ready plan.
begin;

create or replace function public.decpro_planning_staff(p_event uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.events where id=p_event and (public.decpro_can_operate(organization_id)
  or (organization_id=public.decpro_personal_organization() and public.decpro_planning_client(id))));
$$;

insert into public.planning_templates(kind,name,event_type,auto_apply,items)
select v.kind,v.name,v.event_type,v.auto_apply,v.items::jsonb from (values
 ('checklist','Planejamento essencial — qualquer evento','Evento',false,'[
  {"title":"Definir data, horário e número de convidados","detail":"Essas três informações orientam todos os orçamentos.","days_before":180,"priority":"alta"},
  {"title":"Definir o orçamento total","detail":"Registre os valores em Gastos para acompanhar quanto ainda pode gastar.","days_before":170},
  {"title":"Escolher e reservar o local","detail":"Confira capacidade, estacionamento, acessibilidade e horário de montagem.","days_before":150,"priority":"alta"},
  {"title":"Contratar buffet ou gastronomia","detail":"Peça degustação e confirme o que está incluso por convidado.","days_before":120},
  {"title":"Contratar decoração","detail":"Envie referências e confirme horário de montagem e desmontagem.","days_before":120},
  {"title":"Contratar foto e vídeo","detail":"Combine os momentos que não podem faltar e o prazo de entrega.","days_before":110},
  {"title":"Contratar música, DJ ou banda","detail":"Confirme repertório, equipamento de som e tempo de apresentação.","days_before":100},
  {"title":"Montar a lista de convidados","detail":"Cadastre em Convidados; famílias ajudam a organizar mesas depois.","days_before":90},
  {"title":"Criar o site do evento e enviar os convites","detail":"O site reúne local, horário, confirmação de presença e lista de presentes.","days_before":60},
  {"title":"Montar a lista de presentes","detail":"Adicione itens com foto e link da loja no Site do evento.","days_before":60},
  {"title":"Definir roupa e acessórios","detail":"Reserve tempo para provas e ajustes.","days_before":60},
  {"title":"Acompanhar as confirmações de presença","detail":"Lembre quem ainda não respondeu e atualize a contagem final.","days_before":20},
  {"title":"Organizar as mesas","detail":"Crie as mesas e distribua os convidados confirmados.","days_before":15},
  {"title":"Montar o cronograma do dia","detail":"Use o Cronograma do dia e compartilhe os horários com os fornecedores.","days_before":10},
  {"title":"Confirmar horários com todos os fornecedores","detail":"Confira chegada, montagem, contato de emergência e pagamentos pendentes.","days_before":5,"priority":"alta"},
  {"title":"Separar pagamentos finais","detail":"Deixe combinados os valores e a forma de pagamento de cada fornecedor.","days_before":3}
 ]'),
 ('schedule','Cronograma base — festa','Evento',false,'[
  {"title":"Chegada dos fornecedores e montagem","time":"14:00"},
  {"title":"Preparação e fotos antes da festa","time":"17:00"},
  {"title":"Recepção dos convidados","time":"19:00"},
  {"title":"Momento principal (entrada, cerimônia ou homenagem)","time":"20:00"},
  {"title":"Jantar ou serviço de buffet","time":"21:00"},
  {"title":"Bolo, brinde ou parabéns","time":"22:30"},
  {"title":"Pista de dança","time":"23:00"},
  {"title":"Encerramento e saída dos convidados","time":"02:00","day_offset":1},
  {"title":"Desmontagem","time":"02:30","day_offset":1}
 ]')) v(kind,name,event_type,auto_apply,items)
where not exists(select 1 from public.planning_templates t where t.organization_id is null and t.name=v.name);

notify pgrst,'reload schema';
commit;
