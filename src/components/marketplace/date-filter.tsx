"use client";
import { useState, type ReactNode } from "react";
import s from "./portal.module.css";
/** Event date plus the "only available on my date" switch. With a render
 *  function the caller places each part; the switch stays tied to the date. */
export function DateFilter({ initialDate = "", onlyAvailable = false, fieldClass, children }: { initialDate?: string; onlyAvailable?: boolean; fieldClass?: string; children?: (field: ReactNode, toggle: ReactNode) => ReactNode }) {
  const [date,setDate] = useState(initialDate), [checked,setChecked] = useState(onlyAvailable && !!initialDate);
  const field = <label className={fieldClass}><span>Data do evento</span><input name="event_date" type="date" value={date} onChange={event => { setDate(event.target.value); setChecked(!!event.target.value); }}/></label>;
  const toggle = <label className={s.budget}><input type="hidden" name="available" value={checked && date ? "on" : "off"}/><input type="checkbox" role="switch" checked={checked} disabled={!date} onChange={event => setChecked(event.target.checked)}/>Disponíveis na minha data</label>;
  return <>{children ? children(field, toggle) : <>{field}{toggle}</>}</>;
}
