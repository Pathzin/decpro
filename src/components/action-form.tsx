"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { Feedback } from "@/components/ui/primitives";
import { restoreFormValues } from "@/lib/forms/restore-values";

export type FormState = { error?: string; success?: string };
export type FormAction = (state: FormState, data: FormData) => Promise<FormState>;

export function ActionForm({ action, children, submitLabel, pendingLabel, className = "auth-form", preserveValues=false }: {
  action: FormAction; children?: ReactNode; submitLabel: string; pendingLabel?:string; className?: string;preserveValues?:boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const submitting = useRef(false);
  const form=useRef<HTMLFormElement>(null),snapshot=useRef<FormData|null>(null);
  useEffect(()=>{if(preserveValues&&state.error&&snapshot.current&&form.current)restoreFormValues(form.current,snapshot.current);},[state,preserveValues]);
  const pendingText=pendingLabel||(submitLabel.startsWith("Salvar")?"Salvando…":submitLabel.startsWith("Remover")?"Removendo…":submitLabel.startsWith("Criar")?"Criando…":"Aguarde…");
  useEffect(() => { if(!pending) submitting.current=false; },[pending,state]);
  // A long form ends far below its first field: bring the result into view so
  // the visitor never submits and sees "nothing happen".
  useEffect(()=>{if(!state.error&&!state.success)return;const box=form.current?.querySelector<HTMLElement>(".form-error,.form-success");box?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});},[state]);
  return <form ref={form} action={formAction} className={className} onSubmit={event => {if(submitting.current) event.preventDefault(); else {submitting.current=true;if(preserveValues)snapshot.current=new FormData(event.currentTarget);}}} aria-busy={pending}>
    {children}
    {state.error && <Feedback error message={state.error} />}
    {state.success && <Feedback message={state.success} />}
    <button className="primary-button" type="submit" disabled={pending}>{pending ? pendingText : submitLabel}</button>
  </form>;
}
