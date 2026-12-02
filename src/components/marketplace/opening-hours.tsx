"use client";
import {useState} from "react";
import s from "./opening-hours.module.css";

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

const morning: Range = ["08:00", "12:00"], afternoon: Range = ["14:00", "18:00"];
const same = (a: Range[], b: Range[]) => JSON.stringify(a) === JSON.stringify(b);
const describe = (ranges: Range[]) => ranges.map(([a, b]) => `${a} às ${b}`).join(" e ");

// Ranges for one schedule: one or two periods (e.g. morning and afternoon).
function Periods({ranges, onChange, label}: {ranges: Range[]; onChange: (ranges: Range[]) => void; label: string}) {
  const edit = (i: number, k: 0 | 1, v: string) => v && onChange(ranges.map((r, j) => j === i ? (k ? [r[0], v] : [v, r[1]]) as Range : r));
  return <div className={s.periods}>
    {ranges.map(([start, end], i) => <div className={s.period} key={i}>
      <span className={s.periodName}>{ranges.length > 1 ? (i ? "2º período" : "1º período") : "Horário"}</span>
      <label><span className="sr-only">{label}: início do {i + 1}º período</span><input type="time" value={start} onChange={e => edit(i, 0, e.target.value)}/></label>
      <span className={s.until} aria-hidden="true">às</span>
      <label><span className="sr-only">{label}: fim do {i + 1}º período</span><input type="time" value={end} min={start} onChange={e => edit(i, 1, e.target.value)}/></label>
      {ranges.length > 1 && <button type="button" className={s.remove} onClick={() => onChange(ranges.filter((_, j) => j !== i))} aria-label={`Remover ${i + 1}º período de ${label}`}>×</button>}
    </div>)}
    {ranges.length < 2 && <button type="button" className={s.link} onClick={() => onChange([...ranges, ranges[0][1] <= "12:00" ? afternoon : morning])}>+ Adicionar outro período (ex.: manhã e tarde)</button>}
  </div>;
}

export function OpeningHours({value, onChange}: {value: string; onChange: (value: string) => void}) {
  const parsed = parseHours(value), week = parsed || {};
  const open = weekDays.filter(d => week[d]?.length);
  const base = open.length ? week[open[0]] : [morning, afternoon];
  const [perDay, setPerDay] = useState(() => open.some(d => !same(week[d], base)));
  const emit = (next: Week) => onChange(formatHours(next));
  const toggle = (day: string) => emit({...week, [day]: week[day]?.length ? [] : base});
  const setAll = (ranges: Range[]) => emit(Object.fromEntries(open.map(d => [d, ranges])));
  // Group consecutive days with the same hours for a one-line summary.
  const groups: {days: string[]; ranges: Range[]}[] = [];
  for (const d of open) { const last = groups.at(-1); if (last && same(last.ranges, week[d]) && weekDays.indexOf(d as typeof weekDays[number]) === weekDays.indexOf(last.days.at(-1) as typeof weekDays[number]) + 1) last.days.push(d); else groups.push({days: [d], ranges: week[d]}); }
  const summary = groups.map(g => `${g.days.length > 2 ? `${g.days[0]} a ${g.days.at(-1)}` : g.days.join(" e ")}: ${describe(g.ranges)}`);

  return <div className={s.hours}>
    <fieldset className={s.step}>
      <legend><span className={s.number} aria-hidden="true">1</span>Em quais dias você atende?</legend>
      {!parsed && <p className={s.hint}>Horário informado antes: “{value}”. Escolha os dias abaixo para substituí-lo.</p>}
      <div className={s.days}>{weekDays.map(d => <button type="button" key={d} aria-pressed={!!week[d]?.length} onClick={() => toggle(d)} title={names[d]}><span aria-hidden="true">{d}</span><span className="sr-only">{names[d]}</span></button>)}</div>
    </fieldset>
    {open.length > 0 && <fieldset className={s.step}>
      <legend><span className={s.number} aria-hidden="true">2</span>Qual é o seu horário?</legend>
      {perDay ? <div className={s.dayList}>{open.map(d => <div className={s.dayRow} key={d}><strong>{names[d]}</strong><Periods ranges={week[d]} label={names[d]} onChange={ranges => emit({...week, [d]: ranges})}/></div>)}</div>
        : <Periods ranges={base} label="Todos os dias marcados" onChange={setAll}/>}
      <button type="button" className={s.link} onClick={() => { if (perDay) setAll(base); setPerDay(!perDay); }}>{perDay ? "Usar o mesmo horário em todos os dias" : "Tem um dia com horário diferente? Ajustar por dia"}</button>
    </fieldset>}
    <div className={s.summary} role="status"><strong>Como o cliente vê</strong>{summary.length ? <ul>{summary.map(line => <li key={line}>{line}</li>)}</ul> : <p>Nenhum dia marcado ainda.</p>}</div>
  </div>;
}
