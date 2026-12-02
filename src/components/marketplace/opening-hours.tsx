"use client";
import s from "./profile-editor.module.css";

export const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
const names: Record<string, string> = {Seg: "Segunda", Ter: "Terça", Qua: "Quarta", Qui: "Quinta", Sex: "Sexta", "Sáb": "Sábado", Dom: "Domingo"};
type Range = [string, string];
export type Week = Record<string, Range[]>;

// Stored as readable text in opening_hours, e.g. "Seg 08:00-12:00, 14:00-18:00; Sáb 08:00-12:00".
export function parseHours(text: string): Week | null {
  const week: Week = {};
  if (!text.trim()) return week;
  for (const part of text.split(";").map(p => p.trim()).filter(Boolean)) {
    const match = part.match(/^(Seg|Ter|Qua|Qui|Sex|Sáb|Dom) (.+)$/);
    if (!match) return null;
    const ranges = match[2].split(",").map(r => r.trim().match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/));
    if (ranges.some(r => !r)) return null;
    week[match[1]] = ranges.map(r => [r![1], r![2]]);
  }
  return week;
}
export const formatHours = (week: Week) => weekDays.filter(d => week[d]?.length).map(d => `${d} ${week[d].map(([a, b]) => `${a}-${b}`).join(", ")}`).join("; ");

export function OpeningHours({value, onChange}: {value: string; onChange: (value: string) => void}) {
  const parsed = parseHours(value), week = parsed || {};
  const set = (day: string, ranges: Range[]) => onChange(formatHours({...week, [day]: ranges}));
  return <fieldset className={s.hours}>
    <legend>Horário de atendimento</legend>
    <p className={s.note}>Marque os dias em que você atende e informe o horário. Use “Adicionar intervalo” para manhã e tarde separadas.</p>
    {!parsed && <p className={s.note}>Horário anterior: “{value}”. Ao marcar os dias abaixo, ele será substituído.</p>}
    {weekDays.map(day => {
      const ranges = week[day] || [], open = ranges.length > 0;
      return <div className={s.hoursDay} key={day}>
        <label className={s.hoursToggle}><input type="checkbox" checked={open} onChange={event => set(day, event.target.checked ? [["08:00", "12:00"]] : [])}/><span>{names[day]}</span></label>
        {open ? <div className={s.hoursRanges}>
          {ranges.map(([start, end], i) => <div className={s.hoursRange} key={i}>
            <label><span className="sr-only">{names[day]}, início do intervalo {i + 1}</span><input type="time" value={start} required onChange={event => set(day, ranges.map((r, j) => j === i ? [event.target.value || r[0], r[1]] : r))}/></label>
            <span aria-hidden="true">até</span>
            <label><span className="sr-only">{names[day]}, fim do intervalo {i + 1}</span><input type="time" value={end} min={start} required onChange={event => set(day, ranges.map((r, j) => j === i ? [r[0], event.target.value || r[1]] : r))}/></label>
            {ranges.length > 1 && <button type="button" className={s.hoursRemove} onClick={() => set(day, ranges.filter((_, j) => j !== i))} aria-label={`Remover intervalo ${i + 1} de ${names[day]}`}>Remover</button>}
          </div>)}
          {ranges.length < 2 && <button type="button" className={s.hoursAdd} onClick={() => set(day, [...ranges, ["14:00", "18:00"]])}>Adicionar intervalo</button>}
        </div> : <span className={s.hoursClosed}>Não atende</span>}
      </div>;
    })}
  </fieldset>;
}
