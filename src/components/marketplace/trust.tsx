import { ActionForm } from "@/components/action-form";
import { submitReview, reportReview, replyReview } from "@/app/trust-actions";
import { date } from "@/lib/marketplace/data";
import { availabilityLabel, type Review, type Trust } from "@/lib/marketplace/trust-types";
import s from "./portal.module.css";

export function TrustSummary({ trust: t, compact = false, hideVerified = false }: { trust: Trust; compact?: boolean; hideVerified?: boolean }) {
  return <div className={s.trust}>
    {t.review_count > 0 && t.rating !== null ? <p>★ {Number(t.rating).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} <span>· {t.review_count} avaliações verificadas</span></p> : <p>Ainda não possui avaliações</p>}
    {t.verified && !hideVerified && <p>✓ Perfil verificado</p>}
    {t.date && <p>{availabilityLabel(t.availability)} · {date(t.date)}</p>}
    {!compact && <>
      {t.document_verified && <p>✓ Documento verificado</p>}
      {t.email_verified && <p>✓ E-mail da conta confirmado</p>}
      {t.phone_verified && <p>✓ Telefone da conta confirmado</p>}
      {t.completed_events > 0 && <p>{t.completed_events} trabalhos concluídos pelo Romam</p>}
      {t.response_rate !== null && <p>Respondeu {Number(t.response_rate).toLocaleString("pt-BR")}% das conversas iniciadas por clientes</p>}
      {t.response_hours !== null && <p>Tempo médio até a primeira resposta: {Number(t.response_hours).toLocaleString("pt-BR")} horas</p>}
    </>}
  </div>;
}
export function ReviewForm({ contractId }: { contractId: string }) {
  return <section className={s.card}><h2>Avaliar este profissional</h2><p className={s.muted}>Sua contratação e a realização registrada permitem uma avaliação verificada. Evite dados pessoais e detalhes privados.</p>
    <ActionForm action={submitReview} className={s.form} submitLabel="Publicar avaliação"><input type="hidden" name="contract_id" value={contractId}/>
      <Score name="rating" label="Nota geral" required/>
      <details><summary>Notas adicionais · opcionais</summary><div className={s.row}>{[["service", "Atendimento"], ["quality", "Qualidade"], ["punctuality", "Pontualidade"], ["value", "Custo-benefício"]].map(([name, label]) => <Score key={name} name={name} label={label}/>)}</div></details>
      <label>Conte como foi sua experiência<textarea name="comment" maxLength={2000} rows={4}/></label>
    </ActionForm>
  </section>;
}
function Score({ name, label, required = false }: { name: string; label: string; required?: boolean }) { return <label>{label}<select name={name} defaultValue="" required={required}><option value="">{required ? "Selecione uma nota" : "Não avaliar"}</option>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} {n === 1 ? "estrela" : "estrelas"}</option>)}</select></label>; }
export function Reviews({ rows, owner = false }: { rows: Review[]; owner?: boolean }) {
  return <section className={s.reviews}><h2>Avaliações {owner ? "recebidas" : "verificadas"}</h2>{!rows.length && <p className={s.muted}>Ainda não possui avaliações.</p>}
    {rows.map(r => <article className={s.review} key={r.id}><p className={s.company}>★ {r.rating} · {date(r.created_at)}{r.verified && " · ✓ Avaliação verificada"}</p><p>Cliente Romam</p><p>{r.comment || "A cliente compartilhou sua nota."}</p>
      {owner && r.status && r.status !== "active" && <p className={s.muted}>Situação: {({ reported: "Denunciada, em análise", hidden: "Ocultada pela administração", removed: "Removida pela administração" } as Record<string,string>)[r.status]}</p>}
      {r.reply && !r.reply_hidden && <blockquote><strong>Resposta do profissional</strong><p>{r.reply}</p></blockquote>}
      {owner && !r.reply_hidden && !["hidden","removed"].includes(r.status || "") && <details><summary>{r.reply ? "Atualizar resposta" : "Responder avaliação"}</summary><ActionForm action={replyReview} className={s.form} submitLabel="Publicar resposta"><input type="hidden" name="review_id" value={r.id}/><label>Resposta pública<textarea name="reply" maxLength={2000} defaultValue={r.reply || ""} required/></label></ActionForm></details>}
      <details><summary>Denunciar conteúdo</summary><ActionForm action={reportReview} className={s.form} submitLabel="Enviar denúncia"><input type="hidden" name="review_id" value={r.id}/><label>Conteúdo<select name="target"><option value="review">Avaliação</option>{r.reply && <option value="reply">Resposta</option>}</select></label><label>Motivo<select name="reason">{[["offensive","Conteúdo ofensivo"],["false_information","Informação falsa"],["personal_data","Dados pessoais"],["spam","Spam"],["other","Outro"]].map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Observação privada<textarea name="note" maxLength={1000}/></label></ActionForm></details>
    </article>)}
  </section>;
}
