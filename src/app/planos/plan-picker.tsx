"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { plans, type PlanId } from "@/lib/plans";
import { WhatsAppCheckout } from "@/components/whatsapp-checkout";
import { selectPlan } from "./actions";
import styles from "./plans.module.css";

const features = ["Gestão de eventos e clientes", "Controle de acervo e reservas", "Rede de fornecedores", "Orçamentos e financeiro", "Calendário de eventos"];

export function PlanPicker({ initialPlan, initialUrl, locked = false }: { initialPlan: PlanId | null; initialUrl: string | null; locked?: boolean }) {
  const [selected, setSelected] = useState(initialPlan);
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState("");
  const [saving, startTransition] = useTransition();
  function choose(plan: PlanId) {
    if (saving || locked) return;
    setError("");
    startTransition(async () => {
      try {
        const result = await selectPlan(plan);
        if (result.error) { setError(result.error); return; }
        setSelected(plan);
        setUrl(result.whatsappUrl || null);
      } catch {
        setError("Não foi possível salvar o plano. Atualize a página e tente novamente.");
      }
    });
  }
  return <>
    <div className={styles.grid}>{plans.map(plan => <article className={`${styles.card} ${plan.id === "quarterly" ? styles.featured : ""} ${selected === plan.id ? styles.selected : ""}`} key={plan.id}>
      {plan.id === "quarterly" && <span className={styles.badge}><span aria-hidden="true">★</span> Melhor custo-benefício</span>}
      <header className={styles.cardHeading}><span className={styles.planIcon}><Icon name={plan.id === "annual" ? "inventory" : "calendar"} /></span><div><h2>{plan.name}</h2><p>{plan.subtitle}</p></div></header>
      <p className={styles.description}>{plan.description}</p><p className={styles.duration}>{plan.duration}</p><p className={styles.price}><span>R$</span>{plan.amount}</p><p className={styles.billing}>{plan.billing}</p>
      <ul className={styles.features}>{features.map(feature => <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>)}</ul>
      <button className={styles.choose} onClick={() => choose(plan.id)} disabled={saving || locked} aria-pressed={selected === plan.id}>{selected === plan.id ? "Plano selecionado ✓" : "Escolher plano →"}</button>
    </article>)}</div>
    <div className={styles.checkout}>{error && <p className="form-error" role="alert">{error}</p>}<p className={styles.selectionStatus} aria-live="polite">{saving ? "Salvando sua escolha…" : selected ? `${plans.find(plan => plan.id === selected)?.name} selecionado${locked ? " · Pagamento confirmado" : ""}` : "Escolha um plano para continuar."}</p>
      <WhatsAppCheckout url={url} disabled={saving || !selected} className={styles.whatsapp} /><p>Tire dúvidas e finalize seu plano com o nosso time.</p>
    </div>
  </>;
}
