"use client";
import { useState } from "react";
import s from "./portal.module.css";

export function BudgetFilter({ enabled = false, name = "budget", label = "Respeitar meu orçamento" }: { enabled?: boolean; name?: string; label?: string }) {
  const [checked, setChecked] = useState(enabled);
  return <label className={s.budget}>
    <input type="hidden" name={name} value={checked ? "on" : "off"} />
    <input type="checkbox" role="switch" checked={checked} onChange={event => setChecked(event.target.checked)} />
    {label}
  </label>;
}
