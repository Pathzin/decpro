"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { Feedback } from "@/components/ui/primitives";

export type FormState = { error?: string; success?: string };
export type FormAction = (state: FormState, data: FormData) => Promise<FormState>;

export function ActionForm({ action, children, submitLabel, pendingLabel, className = "auth-form", preserveValues=false }: {
  action: FormAction; children?: ReactNode; submitLabel: string; pendingLabel?:string; className?: string;preserveValues?:boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const submitting = useRef(false);
  const form=useRef<HTMLFormElement>(null),snapshot=useRef<FormData|null>(null);
  useEffect(()=>{if(preserveValues&&state.error&&snapshot.current&&form.current){for(const element of Array.from(form.current.elements)){if(element instanceof HTMLInputElement){if(element.type==="file")continue;if(element.type==="checkbox"||element.type==="radio")element.checked=snapshot.current.getAll(element.name).includes(element.value);else element.value=String(snapshot.current.get(element.name)||"");}else if(element instanceof HTMLTextAreaElement||element instanceof HTMLSelectElement)element.value=String(snapshot.current.get(element.name)||"");}}},[state,preserveValues]);
  const pendingText=pendingLabel||(submitLabel.startsWith("Salvar")?"Salvando…":submitLabel.startsWith("Remover")?"Removendo…":submitLabel.startsWith("Criar")?"Criando…":"Aguarde…");
  useEffect(() => { if(!pending) submitting.current=false; },[pending,state]);
  return <form ref={form} action={formAction} className={className} onSubmit={event => {if(submitting.current) event.preventDefault(); else {submitting.current=true;if(preserveValues)snapshot.current=new FormData(event.currentTarget);}}} aria-busy={pending}>
    {children}
    {state.error && <Feedback error message={state.error} />}
    {state.success && <Feedback message={state.success} />}
    <button className="primary-button" type="submit" disabled={pending}>{pending ? pendingText : submitLabel}</button>
  </form>;
}
