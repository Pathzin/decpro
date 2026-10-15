import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ActionForm } from "@/components/action-form";
import { requestVerification, saveSchedule, setDateBlock } from "@/app/trust-actions";
import { rpc, date, page, text, type Search } from "@/lib/marketplace/data";
import { availabilityLabel, verificationLabels, type Review, type Trust } from "@/lib/marketplace/trust-types";
import { PortalPager } from "./providers";
import { Reviews, TrustSummary } from "./trust";
import s from "./portal.module.css";

export async function ProviderTrustSettings({ supabase, id, search = {}, path }: { supabase: SupabaseClient; id: string; search?: Search; path: string }) {
  const [{ data: profile, error }, t, { data: verification, error: ve }, { data: reviews, count, error: re }] = await Promise.all([
    supabase.from("provider_profiles").select("schedule_enabled,daily_capacity,minimum_notice_days,off_weekdays,organization_id").eq("id", id).single(),
    rpc<Trust>(supabase, "decpro_provider_trust", { p_provider: id }),
    supabase.from("provider_verification_requests").select("id,status,document_path,created_at,review_note").eq("provider_id", id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("provider_reviews").select("id,rating,comment,reply,reply_hidden,created_at,status", { count: "exact" }).eq("provider_id", id).order("created_at", { ascending: false }).order("id").range((page({ page: search.reviews_page }) - 1) * 12, page({ page: search.reviews_page }) * 12 - 1),
  ]);
  if (error || !profile || ve || re) throw new Error("Não foi possível consultar sua agenda e reputação.");
  let documentUrl: string | undefined;
  if (verification?.document_path) {
    const { data, error: se } = await supabase.storage.from("decpro-verification").createSignedUrl(verification.document_path, 300);
    if (se) throw new Error("Não foi possível carregar seu documento privado."); documentUrl = data?.signedUrl;
  }
  const hidden = <input name="provider_id" type="hidden" value={id}/>;
  return <>
    <section className={s.card}><h2>Confiança e verificação</h2><TrustSummary trust={t}/><p className={s.muted}>Verificação: {verificationLabels[t.verification_status]}. Experiência declarada no perfil não equivale a trabalhos comprovados.</p>
      {verification && <p>Última solicitação: {date(verification.created_at)}{verification.review_note && ` · ${verification.review_note}`}</p>}
      {documentUrl && <p><a href={documentUrl} target="_blank" rel="noopener noreferrer">Ver meu documento privado ↗</a></p>}
      {verification?.status !== "pending" && <ActionForm action={requestVerification} className={s.form} submitLabel="Solicitar verificação">{hidden}<label>Documento de identidade / empresa · imagem opcional<input name="document" type="file" accept="image/jpeg,image/png,image/webp"/></label><label>Observação para a administração<textarea name="note" maxLength={1000}/></label><p className={s.muted}>JPG, PNG ou WebP até 3 MB. Documento privado, acessível somente ao responsável e à administração. Sem documento, somente o perfil poderá ser analisado.</p></ActionForm>}
    </section>
    <section className={s.card}><h2>Disponibilidade por data</h2><p className={s.muted}>Eventos confirmados e contratos ativos usam sua agenda existente. Uma data sem configuração permanece não informada. Contratos ativos sem evento precisam de uma data de serviço para informar datas livres.</p><ActionForm action={saveSchedule} className={s.form} submitLabel="Salvar disponibilidade">{hidden}
      <label className={s.check}><input type="checkbox" name="enabled" defaultChecked={profile.schedule_enabled}/>Informar disponibilidade das datas livres</label>
      <div className={s.row}><label>Capacidade diária<input type="number" name="capacity" min={1} max={100} required defaultValue={profile.daily_capacity}/></label><label>Antecedência mínima · dias<input type="number" name="notice" min={0} max={365} required defaultValue={profile.minimum_notice_days}/></label></div>
      <fieldset className={s.weekdays}><legend>Dias da semana sem atendimento</legend>{["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"].map((label,n) => <label className={s.check} key={n}><input type="checkbox" name="off" value={n} defaultChecked={profile.off_weekdays.includes(n)}/>{label}</label>)}</fieldset>
    </ActionForm>{profile.organization_id ? <p><Link href="/calendario">Ver agenda e bloquear uma data →</Link></p> : <ProviderCalendar supabase={supabase} id={id} search={search} path={path}/>}</section>
    <section className={s.card}><Reviews rows={reviews as Review[] || []} owner/><PortalPager total={count || 0} search={search} path={path} param="reviews_page"/></section>
  </>;
}
export async function ProviderCalendar({ supabase, id, search = {}, path }: { supabase: SupabaseClient; id: string; search?: Search; path: string }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const from = /^\d{4}-\d{2}-\d{2}$/.test(text(search,"availability_from")) ? text(search,"availability_from") : today;
  const end = new Date(`${from}T12:00:00Z`); end.setUTCDate(end.getUTCDate()+30);
  const data = await rpc<{ total: number; rows: { date: string; occupied: number; availability: string; reason: string | null; note: string | null }[] }>(supabase, "decpro_provider_schedule_page", { p_provider: id, p_from: from, p_until: end.toISOString().slice(0,10) });
  return <section className={s.calendar}><h2>Agenda do perfil público</h2><form className={s.form}><label>Consultar a partir de<input name="availability_from" type="date" defaultValue={from} required/></label><button className="outline-button">Consultar datas</button></form>
    <details><summary>＋ Bloquear uma data</summary><ActionForm action={setDateBlock} className={s.form} submitLabel="Bloquear data"><input type="hidden" name="provider_id" value={id}/><label>Data<input type="date" name="date" required/></label><label>Motivo privado<select name="reason">{[["external_event","Evento externo"],["personal","Indisponibilidade pessoal"],["vacation","Férias"],["maintenance","Manutenção"],["other","Outro"]].map(([k,l]) => <option key={k} value={k}>{l}</option>)}</select></label><label>Observação privada<textarea name="note" maxLength={1000}/></label></ActionForm></details>
    <div className={s.calendarDays}>{data.rows.map(row => <article key={row.date}><strong>{date(row.date)}</strong><p>{row.occupied} {row.occupied === 1 ? "evento confirmado" : "eventos confirmados"}</p><p>{availabilityLabel(row.availability).replace("na sua data", "nesta data")}</p>{row.reason && <><p>Bloqueio privado · {({ external_event:"Evento externo",personal:"Pessoal",vacation:"Férias",maintenance:"Manutenção",other:"Outro" } as Record<string,string>)[row.reason]}</p>{row.note && <p>{row.note}</p>}<ActionForm action={setDateBlock} className={s.form} submitLabel="Desbloquear"><input type="hidden" name="provider_id" value={id}/><input type="hidden" name="date" value={row.date}/><input type="hidden" name="remove" value="yes"/></ActionForm></>}</article>)}</div><p className={s.muted}>Dados privados da agenda. A cliente vê apenas a situação da data. <Link href={path}>Voltar ao início da consulta</Link></p>
  </section>;
}
