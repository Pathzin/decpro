"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { categoryName, normalizeCategorySearch, type MarketplaceCategory } from "@/lib/marketplace/category-types";
import { findLandingCategories, publicRegionSlug, resolveLandingRegion, type LandingCity } from "./catalog";
import { categoryVisuals } from "./category-visuals";
import s from "@/app/landing.module.css";

let cityRequest: Promise<LandingCity[]> | undefined;
function loadCities() {
  return cityRequest ??= fetch("/data/landing-cities.json").then(async response => {
    if (!response.ok) throw Error("cities");
    return await response.json() as LandingCity[];
  }).catch(error => { cityRequest = undefined; throw error; });
}

export function LandingSearch({ categories, initialService = "", initialLocation = "" }: { categories: MarketplaceCategory[]; initialService?: string; initialLocation?: string }) {
  const router = useRouter(), form = useRef<HTMLFormElement>(null), busy = useRef(false);
  const [service, setService] = useState(initialService), [location, setLocation] = useState(initialLocation);
  const [cities, setCities] = useState<LandingCity[]>([]), [error, setError] = useState("");
  const [pending, start] = useTransition(), [preparing, setPreparing] = useState(false);
  const suggestions = location.length >= 2 ? cities.filter(([city, state]) => normalizeCategorySearch(`${city} - ${state}`).startsWith(normalizeCategorySearch(location))).slice(0, 10) : [];
  const labels = [...new Set([...categoryVisuals.filter(group => categories.some(category => category.active && group.ids.includes(category.id))).map(category => category.label), ...categories.filter(category => category.active).map(categoryName)])];
  async function prepareCities() { try { const rows = await loadCities(); setCities(rows); return rows; } catch { setError("Não foi possível carregar as cidades. Tente novamente."); return null; } }
  return <>
    <form ref={form} className={s.searchForm} action="/" role="search" aria-label="Buscar fornecedores" aria-busy={pending || preparing} onSubmit={async event => {
      event.preventDefault(); if (busy.current) return; setError("");
      const matches = service.trim() ? findLandingCategories(service, categories) : [];
      if (matches.length > 2) { setError("Escolha um serviço mais específico na lista para consultar a cidade."); form.current?.querySelector<HTMLInputElement>("[name=service]")?.focus(); return; }
      if (service.trim() && !matches.length && !location.trim()) { start(() => router.push(`/buscar?${new URLSearchParams({ q: service.trim() })}`)); return; }
      if (!location.trim()) { setError("Informe a cidade do evento para consultar os perfis públicos."); form.current?.querySelector<HTMLInputElement>("[name=location]")?.focus(); return; }
      busy.current = true; setPreparing(true);
      const rows = cities.length ? cities : await prepareCities();
      if (!rows) { busy.current = false; setPreparing(false); return; }
      const region = resolveLandingRegion(location, rows);
      if (!region) { setError("Selecione uma cidade com UF na lista, por exemplo: Assis - SP."); busy.current = false; setPreparing(false); form.current?.querySelector<HTMLInputElement>("[name=location]")?.focus(); return; }
      let href: string;
      if (service.trim() && !matches.length) href = `/buscar?${new URLSearchParams({ q: service.trim(), city: region.city, state: region.state })}`;
      else if (matches.length === 1) href = `/${matches[0].slug}/${publicRegionSlug(region)}`;
      else { const query = new URLSearchParams({ city: region.city, state: region.state }); if (service.trim()) query.set("service", service.trim()); href = `/?${query}#${matches.length ? "resultados" : "categorias"}`; }
      start(async () => { router.push(href); });
      setPreparing(false); busy.current = false;
    }}>
      <label className={s.searchField}><Icon name="search"/><span className="sr-only">Serviço, empresa ou profissional</span><input name="service" value={service} onChange={event => { setService(event.target.value); setError(""); }} list="landing-services" placeholder="Serviço, empresa ou profissional" maxLength={100} autoComplete="off"/></label>
      <label className={s.searchField}><Icon name="pin"/><span className="sr-only">Cidade ou região</span><input name="location" value={location} onFocus={() => { if (!cities.length) void prepareCities(); }} onChange={event => { setLocation(event.target.value); setError(""); }} list="landing-cities" placeholder="Cidade ou região" maxLength={110} autoComplete="off" aria-describedby={error ? "landing-search-error" : undefined}/></label>
      <datalist id="landing-services">{labels.map(label => <option key={label} value={label}/>)}</datalist>
      <datalist id="landing-cities">{suggestions.map(([city, state]) => <option key={`${city}-${state}`} value={`${city} - ${state}`}/>)}</datalist>
      <button className={s.searchSubmit} type="submit" aria-label={pending || preparing ? "Buscando fornecedores" : "Buscar fornecedores"} disabled={pending || preparing}><span className={s.mobileSubmitLabel}>{pending || preparing ? "Buscando…" : "Buscar fornecedores"}</span><span aria-hidden="true">{pending || preparing ? "…" : "→"}</span></button>
      {error && <p id="landing-search-error" className={s.searchFeedback} role="alert">{error}</p>}
      {(pending || preparing) && <span className="sr-only" role="status">Buscando fornecedores…</span>}
    </form>
    <p className={s.searchNotice}>Busque por serviço, empresa ou profissional. <Link href="/cliente/explorar">Entre para explorar o catálogo completo.</Link></p>
  </>;
}
