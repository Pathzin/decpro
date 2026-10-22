"use client";
import { useActionState, useEffect, useRef } from "react";
import { restoreFormValues } from "@/lib/forms/restore-values";
import { askAssist } from "@/app/assist-actions";
import { assistTools, clientTools, staffTools, independentTools, type AssistState } from "@/lib/assist/types";
import s from "./assist.module.css";

export function AssistPanel({ configured, client, independent = false, events, categories }: { configured: boolean; client: boolean; independent?: boolean; events: { id: string; name: string; event_date: string }[]; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AssistState, FormData>(askAssist, {});
  const form = useRef<HTMLFormElement>(null), snapshot = useRef<FormData | null>(null), submitting = useRef(false);
  useEffect(() => {
    if (!pending) submitting.current = false;
    if (state.error && snapshot.current && form.current) restoreFormValues(form.current, snapshot.current);
  }, [pending, state]);
  return <section className={s.panel} aria-label="DecPro Assist">
    <div className={s.intro}><span className={s.mark} aria-hidden="true">✦</span><div><p className={s.eyebrow}>{client ? "Seu planejamento, com clareza" : "Sua gestão, com clareza"}</p><h2>Como posso ajudar hoje?</h2><p>{client ? "Entenda suas pendências, seu orçamento e os próximos passos do seu evento." : "Confira urgências, propostas, recebimentos e a operação dos seus eventos."}</p></div></div>
    {!configured && <p className={s.notice} role="status">DecPro Assist ainda não configurado. Seus eventos e os demais recursos continuam disponíveis.</p>}
    <form ref={form} action={action} className={s.form} aria-busy={pending} onSubmit={event => {
      if (submitting.current) event.preventDefault();
      else { submitting.current = true; snapshot.current = new FormData(event.currentTarget); }
    }}>
      <div className={s.fields}><label>Assunto<select name="tool">{(client ? clientTools : independent ? independentTools : staffTools).map(tool => <option key={tool} value={tool}>{assistTools[tool]}</option>)}</select></label><label>Evento<select name="event"><option value="">Sem evento específico</option>{events.map(event => <option key={event.id} value={event.id}>{event.name} · {event.event_date}</option>)}</select></label><label>Categoria para recomendações<select name="category"><option value="">Selecione para buscar profissionais</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>
      <label>Sua pergunta<textarea name="question" required maxLength={1000} rows={4} placeholder={client ? "Tenho alguma tarefa atrasada?" : "O que falta separar para este evento?"} /></label>
      <label className={s.consent}><input type="checkbox" name="consent" required /><span>Autorizo enviar esta pergunta e um resumo mínimo dos dados que posso acessar ao fornecedor de IA. Evite dados pessoais e credenciais.</span></label>
      <button disabled={!configured || pending}>{pending ? "Consultando seus dados…" : "Perguntar ao Assist"}</button>
    </form>
    {state.error && <p className={s.notice} role="alert">{state.error}</p>}
    {state.answer && <article className={s.answer} aria-live="polite"><h3>DecPro Assist</h3><p>{state.answer}</p><small>Orientação baseada nos dados consultados. Confira os fatos abaixo antes de tomar decisões. Nenhuma alteração foi executada.</small></article>}
    {state.context && <details className={s.evidence}><summary>Dados usados nesta resposta · {state.context.as_of}</summary><pre>{JSON.stringify(state.context.data, null, 2)}</pre><p>Listas são limitadas. Para ver todos os registros e realizar alterações, use as telas do DecPro.</p></details>}
    <p className={s.footnote}>Esta conversa não é salva pelo DecPro. O Assist orienta; alterações continuam nas telas existentes, sob sua confirmação.</p>
  </section>;
}
