import Link from "next/link";
import s from "@/components/privacy/privacy.module.css";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import { resolvePrivacy } from "@/app/daniel/olimbo@@/decpro22/privacy-actions";
import { ActionForm } from "@/components/action-form";
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Math.min(100000, Math.floor(Number((await searchParams).page)) || 1));
  const { supabase } = await requireSensitiveAdmin(`/daniel/olimbo@@/decpro22/privacidade?page=${page}`);
  const { data, error, count } = await supabase.from("privacy_requests").select("id,user_id,request_type,status,note,response,created_at", { count: "exact" }).order("created_at").order("id").range((page - 1) * 24, page * 24 - 1);
  return <section className={s.page}><h1>Solicitações de privacidade</h1><p>Confirme identidade, escopo, retenção e direitos de terceiros antes de executar qualquer tratamento. Registrar uma decisão não exclui dados.</p>{error ? <p>Consulta indisponível.</p> : !data?.length ? <p>Nenhuma solicitação registrada.</p> : data.map(row => <details key={row.id}><summary>{row.request_type} · {row.status} · {row.created_at.slice(0, 10)}</summary><p>Conta: {row.user_id}</p><p>{row.note}</p>{row.response && <p>{row.response}</p>}<ActionForm action={resolvePrivacy} submitLabel="Registrar decisão"><input type="hidden" name="id" value={row.id} /><label>Estado<select name="status"><option value="in_review">Em análise</option><option value="fulfilled">Atendida após execução e verificação</option><option value="rejected">Não atendida, com justificativa</option></select></label><label>Resposta ao solicitante<textarea name="response" maxLength={1000} required /></label><label><input type="checkbox" name="confirm" required /> Confirmo a decisão e o tratamento efetivamente realizado.</label></ActionForm></details>)}<nav aria-label="Solicitações de privacidade">{page > 1 && <Link href={`?page=${page - 1}`}>Anterior</Link>}{(count || 0) > page * 24 && <Link href={`?page=${page + 1}`}>Próxima</Link>}</nav></section>;
}
