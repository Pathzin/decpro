"use client";
import { useRef, useState, useTransition } from "react";
import { ServiceFields } from "@/components/events/service-wizard";
import { savePublicServices } from "@/app/public-services-actions";
import type { PublicOffering, PublicServices } from "@/lib/marketplace/public-services";
import type { FormState } from "@/components/action-form";
import { Icon } from "@/components/icon";
import s from "./profile-editor.module.css";

export function PublicServicesForm({ id, initial }: { id: string; initial: PublicServices }) {
  const [offerings, setOfferings] = useState(initial.offerings), [details, setDetails] = useState(initial.details);
  const [feedback, setFeedback] = useState<FormState>({}), [pending, start] = useTransition(), busy = useRef(false);
  function update(index: number, values: Partial<PublicOffering>) { setOfferings(current => current.map((item, i) => i === index ? { ...item, ...values } : item)); }
  return <section className={`${s.card} ${s.services}`} aria-labelledby="public-offerings-editor-title"><header className={s.cardHeading}><span className={s.cardIcon}><Icon name="quotes"/></span><div><h2 id="public-offerings-editor-title">Serviços e pacotes públicos</h2><p>Opcional. Publique só o que você autoriza. Dados de eventos e propostas continuam nos atendimentos.</p></div></header>
    <form aria-busy={pending} onSubmit={event => { event.preventDefault(); if (busy.current) return; busy.current = true; setFeedback({}); start(async () => { try { setFeedback(await savePublicServices(id, initial.config.category, offerings, details)); } catch { setFeedback({ error: "Não foi possível salvar. Seus dados continuam preenchidos." }); } finally { busy.current = false; } }); }}>
      <fieldset disabled={pending} className={`${s.secondary} ${s.offeringFields}`}><legend>Até 12 serviços ou pacotes</legend>{offerings.map((item, index) => <div key={index} className={s.card}><label>Tipo<select value={item.kind} onChange={e => update(index, { kind: e.target.value as PublicOffering["kind"] })}><option value="service">Serviço</option><option value="package">Pacote</option></select></label><label>Nome<input value={item.name} required maxLength={100} onChange={e => update(index, { name: e.target.value })}/></label><label>Descrição<textarea value={item.description} maxLength={1000} onChange={e => update(index, { description: e.target.value })}/></label><label>Preço opcional (R$)<input type="number" min="0" max="100000000" step="0.01" value={item.price ?? ""} onChange={e => update(index, { price: e.target.value === "" ? null : Number(e.target.value) })}/></label><button type="button" className="outline-button" onClick={() => setOfferings(current => current.filter((_, i) => i !== index))}>Remover {item.name || "item"}</button></div>)}
        <button type="button" className="outline-button" disabled={offerings.length >= 12} onClick={() => setOfferings(current => [...current, { kind: "service", name: "", description: "", price: null }])}>Adicionar serviço ou pacote</button>
        <details><summary>Detalhes públicos da categoria (opcional)</summary><ServiceFields config={initial.config} value={details} onChange={(key, value) => setDetails(current => ({ ...current, [key]: value }))}/></details>
      </fieldset>
      {feedback.error && <p className={s.error} role="alert">{feedback.error}</p>}{feedback.success && <p className={s.success} role="status">{feedback.success}</p>}
      <button type="submit" className={s.goldButton} disabled={pending}>{pending ? "Salvando…" : "Salvar serviços públicos"}</button>
    </form>
  </section>;
}
