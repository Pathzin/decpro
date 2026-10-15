"use client";
import { useEffect, useState } from "react";
import { findRelations } from "@/app/relation-actions";
import { definitions, type Resource, type Row } from "@/lib/workspace/catalog";
export function RelationSelect({resource,name,label,value,required,initial,onChange}: {resource:Resource;name:string;label:string;value:string;required?:boolean;initial:Row[];onChange?:(id:string)=>void}) {
  const [term,setTerm] = useState(""), [rows,setRows] = useState(initial),[busy,setBusy] = useState(false),[error,setError] = useState(false);
  const [selected,setSelected] = useState(value);
  const [selection,setSelection] = useState(initial.find(row => row.id === value));
  useEffect(() => {
    if (!term.trim()) return;
    let active = true;
    const timer = setTimeout(async () => {
      setBusy(true); setError(false);
      try { const results = await findRelations(resource,term); if(active) setRows(results); }
      catch { if(active) setError(true); }
      finally { if(active) setBusy(false); }
    },300);
    return () => { active=false; clearTimeout(timer); };
  },[term,resource]);
  const options = [...new Map([...(selection ? [selection] : []),...(term ? rows : initial)].map(row => [row.id,row])).values()];
  return <span className="relation-control"><input type="search" aria-label={`Pesquisar ${definitions[resource].title}`} placeholder="Pesquisar para encontrar mais…" value={term} onChange={event => setTerm(event.target.value)} maxLength={100} autoComplete="off" /><select name={name} required={required} value={selected} aria-label={label} aria-busy={busy} onChange={event => {setSelected(event.target.value);setSelection(options.find(row => row.id === event.target.value));onChange?.(event.target.value);}}><option value="">Selecione</option>{options.map(row => <option key={row.id} value={row.id}>{String(row[definitions[resource].name])}</option>)}</select><small role="status">{busy ? "Pesquisando…" : error ? "Não foi possível pesquisar. Tente novamente." : "Pesquisa limitada a 30 resultados."}</small></span>;
}
