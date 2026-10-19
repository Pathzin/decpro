"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { categoryName, type MarketplaceCategory } from "@/lib/marketplace/category-types";
import { landingAccess } from "@/lib/landing-destination";
import { Icon } from "@/components/icon";
import type { LandingRegion } from "./catalog";
import s from "./client-resources.module.css";

const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
export function ResourceSearch({ categories, initialCategory, initialRegion }: { categories: MarketplaceCategory[]; initialCategory?: string; initialRegion?: LandingRegion | null }) {
  const router = useRouter(), [error, setError] = useState(""), [pending, start] = useTransition();
  return <form action="/buscar" method="get" className={s.resourceSearch} aria-label="Encontrar profissionais no marketplace" onSubmit={event => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const category = categories.find(c => c.slug === data.get("category") && c.active);
    const city = String(data.get("city") || "").normalize("NFC").trim().replace(/\s+/g, " ");
    const state = String(data.get("state") || "");
    if (!category || !city || !states.includes(state)) { setError("Escolha a categoria, informe a cidade e selecione a UF."); return; }
    setError("");
    const query = new URLSearchParams({ city, state });
    const target = `/cliente/explorar/${category.slug}?${query}`;
    start(() => router.push(landingAccess(target)));
  }}>
    <h3><Icon name="search"/>Buscar profissionais</h3>
    <label>Categoria<select name="category" required defaultValue={initialCategory || ""}><option value="" disabled>Escolha uma categoria</option>{categories.filter(c => c.active).map(c => <option key={c.id} value={c.slug}>{categoryName(c)}</option>)}</select></label>
    <div className={s.cityFields}><label>Cidade<input name="city" placeholder="Ex.: Assis" defaultValue={initialRegion?.city || ""} required maxLength={100}/></label><label>UF<select name="state" required defaultValue={initialRegion?.state || ""}><option value="" disabled>UF</option>{states.map(state => <option key={state}>{state}</option>)}</select></label></div>
    <button type="submit" disabled={pending}><Icon name="search"/>{pending ? "Abrindo…" : "Encontrar profissionais"}</button>
    <p className={s.searchHelp}><Icon name="shield"/><span>Explore perfis e portfólios para escolher com confiança. Entre para ver o catálogo; sua busca será mantida.</span></p>
    {error && <p role="alert">{error}</p>}
  </form>;
}
