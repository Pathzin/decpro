import { ActionForm } from "@/components/action-form";
import { decideVerification, moderateReview } from "@/app/trust-actions";
import { adminPageHref } from "@/lib/admin-pagination";
import { requireAdmin } from "@/lib/admin";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import { adminRpc, pageNumber, value, type AdminParams } from "@/lib/admin-data";
import { date } from "@/lib/marketplace/data";
import { AdminHeading, Pager } from "./admin-collection";
import s from "./admin.module.css";
import p from "@/components/marketplace/portal.module.css";
type Verification = { id: string; professional_name: string; company_name: string; category_name: string; document_path: string | null; status: string; private_note: string | null; created_at: string; review_note: string | null };
type Report = { id: string; review_id: string; rating: number; comment: string; reply: string | null; company_name: string; target: string; reason: string; note: string | null; created_at: string };
export async function TrustConsole({ kind, params }: { kind: "verification" | "reviews"; params: AdminParams }) {
  const w = await requireAdmin(), path = kind === "verification" ? "/daniel/olimbo@@/decpro22/verificacoes" : "/daniel/olimbo@@/decpro22/avaliacoes";
  if (kind === "verification") await requireSensitiveAdmin(`${path}?${new URLSearchParams({ status: value(params, "status"), page: String(pageNumber(params)), audit_page: String(pageNumber({ page: params.audit_page })) })}`);
  const data = await adminRpc<{ total: number; rows: (Verification | Report)[] }>("decpro_admin_trust_page", { p_kind: kind, p_page: pageNumber(params), p_status: value(params,"status") || "pending" });
  const paths = kind === "verification" ? (data.rows as Verification[]).flatMap(row => row.document_path ? [row.document_path] : []) : [];
  const urls = new Map<string,string>();
  if (paths.length) {
    const { data: images, error } = await w.supabase.storage.from("decpro-verification").createSignedUrls(paths, 300);
    if (error) throw new Error("Não foi possível carregar documentos privados.");
    for (const image of images || []) if (image.path && image.signedUrl) urls.set(image.path,image.signedUrl);
  }
  type AuditRow = { id: string; action: string; actor_id: string; created_at: string; details?: { note?: string } };
  const audit = kind === "reviews"
    ? await adminRpc<AuditRow[]>("decpro_admin_moderation_audit", { p_page: pageNumber({ page: params.audit_page }) })
    : await (async () => {
      const { data, error } = await w.supabase.from("provider_trust_audit").select("id,action,actor_id,created_at,details").order("created_at", { ascending: false }).order("id").range((pageNumber({ page: params.audit_page }) - 1) * 24, pageNumber({ page: params.audit_page }) * 24 - 1);
      if (error) throw new Error("Não foi possível carregar a auditoria.");
      return data as AuditRow[];
    })();
  return <><AdminHeading title={kind === "verification" ? "Verificações profissionais" : "Avaliações denunciadas"} description="Análise com autorização administrativa e histórico de decisões."/>
    <section className={s.card}>{kind === "verification" && <form className={s.filters}><label>Situação<select name="status" defaultValue={value(params,"status") || "pending"}><option value="pending">Pendentes</option><option value="verified">Aprovadas</option><option value="rejected">Rejeitadas</option><option value="unverified">Nova documentação solicitada</option></select></label><button>Consultar</button></form>}
      {data.rows.map(row => kind === "verification" ? <VerificationCard key={row.id} row={row as Verification} urls={urls}/> : <ReportCard key={row.id} row={row as Report}/>)}
      {!data.rows.length && <p className={s.empty}>Nenhum registro nesta fila.</p>}<Pager total={data.total} params={params} path={path} pageSize={24}/>
    </section><section className={s.card}><h2>Auditoria de confiança</h2>{(audit || []).map(row => <article className={p.review} key={row.id}><p>{date(row.created_at)} · {row.action}</p><p className={p.muted}>Responsável: {row.actor_id}</p>{row.details?.note && <p>{row.details.note}</p>}</article>)}{!audit?.length && <p>Nenhuma ação registrada.</p>}<div className={s.filters}><a href={adminPageHref(path,params,"audit_page",pageNumber({page:params.audit_page})-1)}>Anterior</a><a href={adminPageHref(path,params,"audit_page",pageNumber({page:params.audit_page})+1)}>Próxima</a></div></section></>;
}
function VerificationCard({ row, urls }: { row: Verification; urls: Map<string,string> }) {
  return <article className={p.review}><h2>{row.professional_name}</h2><p>{row.company_name} · {row.category_name} · {date(row.created_at)}</p>{row.private_note && <p>{row.private_note}</p>}{row.document_path && urls.has(row.document_path) ? <p><a href={urls.get(row.document_path)} target="_blank" rel="noopener noreferrer">Analisar documento privado ↗</a></p> : row.document_path ? <p role="status">Documento indisponível. Atualize a página para tentar novamente.</p> : <p>Sem documento enviado. Não conceder selo de documento.</p>}{row.review_note && <p>{row.review_note}</p>}
    {row.status === "pending" && <ActionForm action={decideVerification} className={p.form} submitLabel="Registrar análise"><input type="hidden" name="request_id" value={row.id}/><label>Decisão<select name="status"><option value="verified">Aprovar</option><option value="rejected">Rejeitar</option><option value="unverified">Solicitar nova documentação</option></select></label><label className={p.check}><input type="checkbox" name="profile_checked"/>Conferi a identidade e a relação com este perfil.</label>{row.document_path && urls.has(row.document_path) && <label className={p.check}><input type="checkbox" name="document_checked"/>Conferi a autenticidade e titularidade do documento.</label>}<label>Fundamento da decisão<textarea name="note" maxLength={2000} required/></label></ActionForm>}
  </article>;
}
function ReportCard({ row }: { row: Report }) { return <article className={p.review}><h2>{row.company_name} · ★ {row.rating}</h2><p>Avaliação: {row.comment}</p>{row.reply && <p>Resposta: {row.reply}</p>}<p>Denúncia de {row.target === "reply" ? "resposta" : "avaliação"} · {({offensive:"Conteúdo ofensivo",false_information:"Informação falsa",personal_data:"Dados pessoais",spam:"Spam",other:"Outro"} as Record<string,string>)[row.reason]} · {date(row.created_at)}</p>{row.note && <p>{row.note}</p>}<ActionForm action={moderateReview} className={p.form} submitLabel="Registrar moderação"><input type="hidden" name="review_id" value={row.review_id}/><input type="hidden" name="target" value={row.target}/><label>Ação<select name="decision"><option value="keep">Manter</option><option value="hide">Ocultar</option><option value="remove">Remover administrativamente</option></select></label><label>Justificativa<textarea name="note" maxLength={2000} required/></label></ActionForm></article>; }
