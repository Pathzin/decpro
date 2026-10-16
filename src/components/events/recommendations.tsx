"use client";
import { ProviderPreviewSection } from "@/components/ui/provider-preview-section";
import { useEffect, useState, useTransition } from "react";
import { intakeRecommendations } from "@/app/eventos/novo/actions";
import { money, supplierWhatsappUrl } from "@/lib/workspace/catalog";
import { availabilityLabel } from "@/lib/marketplace/trust-types";
import type { Recommendation } from "@/lib/events/intake";
import s from "./wizard.module.css";
import Link from 'next/link';
import { isDemoProfile, demoNotice } from '@/lib/marketplace/demo';
export function Recommendations({ category, city, state, budget, eventDate = "", onSelect, preview = false }: { category: string; city: string; state: string; budget: string; eventDate?: string; onSelect?: (provider: Recommendation) => void; preview?: boolean }) {
  const [expanded, setExpanded] = useState(!preview);
  const [result, setResult] = useState<{ rows: Recommendation[]; total: number; error?: string }>({ rows: [], total: 0 });
  const [page, setPage] = useState(1), [search, setSearch] = useState(""), [term, setTerm] = useState("");
  const [pending, startTransition] = useTransition();
  useEffect(() => { let active = true; startTransition(async () => { const next = await intakeRecommendations(category, city, state, budget, page, term, eventDate, !expanded); if (active) setResult(next); }); return () => { active = false; }; }, [category, city, state, budget, page, term, eventDate, expanded]);
  const renderCard = (provider: Recommendation) => { if(isDemoProfile(provider)) return <article key={provider.id}><p>Perfil demonstrativo</p><h5>{provider.company_name}</h5><p>{provider.city}, {provider.state}</p><p>{demoNotice}</p><Link href={'/p/'+provider.public_slug}>Ver apresentação</Link></article>;const contact = supplierWhatsappUrl(provider.whatsapp); return <article key={provider.id}>
      <h5>{provider.company_name}</h5><p>{provider.professional_name} · {provider.city}, {provider.state}</p>{provider.partner && <p>Parceiro da sua empresa</p>}{eventDate && <p>{availabilityLabel(provider.date_availability)}</p>}
      {provider.trust && <p>{provider.trust.review_count > 0 ? `★ ${Number(provider.trust.rating).toLocaleString("pt-BR")} · ${provider.trust.review_count} avaliações verificadas` : "Ainda não possui avaliações"}{provider.trust.verified && " · Perfil verificado"}</p>}
      <p>{provider.description.slice(0,240)}</p>{provider.starting_price !== null && <p>A partir de {money(provider.starting_price)}</p>}
      <div className={s.actions}>{onSelect && <button type="button" className="outline-button" disabled={provider.date_availability === "unavailable"} onClick={() => onSelect(provider)}>Selecionar profissional</button>}{contact && <a href={contact} target="_blank" rel="noopener noreferrer" className="text-button">Conversar →</a>}</div>
    </article>; };
  return <section className={s.recommendations} aria-label="Sugestões de profissionais">
    <form onSubmit={event => { event.preventDefault(); setPage(1); setTerm(search); }} className={s.search}><label>Buscar profissional<input value={search} onChange={event => setSearch(event.target.value)} maxLength={100} placeholder="Nome ou empresa"/></label><button className="outline-button" disabled={pending}>Buscar</button></form>
    {pending && <p role="status">Buscando profissionais…</p>}{result.error && <p role="alert">{result.error}</p>}
    {expanded ? <div className={s.suggestionGrid}>{result.rows.map(renderCard)}</div> : <ProviderPreviewSection providers={result.rows} renderCard={renderCard} moreAction={()=>setExpanded(true)}/>}
    {!pending && !result.rows.length && <p className="subtle-note">Nenhum profissional nesta página para os filtros informados.</p>}
    <p className="subtle-note">Ordem por região, disponibilidade, orçamento, parceria e reputação comprovada. Datas não informadas precisam ser combinadas com o profissional.</p>
    {expanded && result.total > 12 && <div className={s.actions}><button type="button" disabled={page === 1 || pending} onClick={() => setPage(page-1)} className="outline-button">Anterior</button><span>Página {page}</span><button type="button" disabled={page*12 >= result.total || pending} onClick={() => setPage(page+1)} className="outline-button">Próxima</button></div>}
  </section>;
}
