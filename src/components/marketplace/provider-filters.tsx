"use client";
import Form from "next/form";

import Link from "next/link";
import { useRef,useState,useEffect } from "react";
import { discoveryFilters } from "@/lib/marketplace/discovery-filters";
import type { Search } from "@/lib/marketplace/data";
import { DateFilter } from "./date-filter";
import { BudgetFilter } from "./budget-filter";
import s from "./portal.module.css";

const text = (search: Search, key: string) => typeof search[key] === "string" ? search[key] as string : "";

export function ProviderFilters({ search, city, state, eventDate, path }: { search: Search; city: string; state: string; eventDate?: string | null; path?: string }) {
  const filters = discoveryFilters(search, { city, state });
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened,setOpened]=useState(false);
  useEffect(()=>{if(opened)dialog.current?.showModal();},[opened]);
  const fields = <>
    {text(search, "tab") && <input type="hidden" name="tab" value={text(search, "tab")}/>}
    <label className={s.search}>Profissional, empresa ou serviço<input name="q" defaultValue={text(search,"q")} placeholder="Buscar profissionais ou serviços..." maxLength={100}/></label>
    <label>Cidade<input name="city" defaultValue={filters.city} maxLength={100}/></label>
    <label>UF<input name="state" defaultValue={filters.state} maxLength={2}/></label>
    <DateFilter key={`${text(search,"event_date")}:${text(search,"available")}`} initialDate={text(search,"event_date") || eventDate || ""} onlyAvailable={filters.onlyAvailable}/>
    <details className={s.advanced} open={['event_type','min','max','rating','verified','sort'].some(key=>!!text(search,key))}>
      <summary>Mais filtros</summary><div className={s.advancedContent}>
        <label>Tipo de evento<input name="event_type" defaultValue={text(search,"event_type")} placeholder="Todos" maxLength={100}/></label>
        <label>Preço mínimo<input name="min" type="number" min="0" step="0.01" defaultValue={text(search,"min")}/></label>
        <label>Preço máximo<input name="max" type="number" min="0" step="0.01" defaultValue={text(search,"max")}/></label>
        <label>Avaliação mínima<select name="rating" defaultValue={text(search,"rating")}><option value="">Todas as notas</option>{[3,4,4.5,5].map(value=><option key={value} value={value}>{value} estrelas ou mais</option>)}</select></label>
        <label className={s.check}><input type="checkbox" name="verified" value="on" defaultChecked={text(search,"verified") === "on"}/>Somente perfis verificados</label>
        <label>Ordenar por<select name="sort" defaultValue={text(search,"sort") || "recommended"}><option value="recommended">Recomendados</option><option value="price">Menor preço</option><option value="newest">Mais recentes</option><option value="name">Nome</option></select></label>
      </div>
    </details>
    <BudgetFilter key={text(search,"budget")} enabled={filters.budget}/>
    <button type="submit">Aplicar filtros</button><Link href={path ? path + (text(search,"tab") ? "?tab=profissionais" : "") : "?"}>Limpar filtros</Link>
  </>;
  return <>
    <div className={s.desktopFilters}><Form action={path||""} prefetch={false} scroll={false} className={s.filters}>{fields}</Form></div>
    <button type="button" className={s.mobileFilterButton} onClick={()=>setOpened(true)}>Filtros →</button>
    <dialog ref={dialog} className={`ui-dialog ${s.filterDialog}`} aria-labelledby="provider-filter-title" onClose={()=>setOpened(false)}>
      <div className="ui-dialog-header"><h2 id="provider-filter-title">Filtros de profissionais</h2><button type="button" aria-label="Fechar filtros" onClick={()=>dialog.current?.close()}>×</button></div>
      {opened&&<Form action={path||""} prefetch={false} scroll={false} className={s.filters}>{fields}</Form>}
    </dialog>
  </>;
}
