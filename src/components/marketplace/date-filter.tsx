"use client";
import { useState } from "react";
import s from "./portal.module.css";
export function DateFilter({ initialDate = "", onlyAvailable = false }: { initialDate?: string; onlyAvailable?: boolean }) {
  const [date,setDate] = useState(initialDate), [checked,setChecked] = useState(onlyAvailable && !!initialDate);
  return <><label>Data do evento<input name="event_date" type="date" value={date} onChange={event => { setDate(event.target.value); setChecked(!!event.target.value); }}/></label>
    <label className={s.budget}><input type="hidden" name="available" value={checked && date ? "on" : "off"}/><input type="checkbox" checked={checked} disabled={!date} onChange={event => setChecked(event.target.checked)}/>Disponíveis na minha data</label>
  </>;
}
