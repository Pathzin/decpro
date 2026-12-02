import Link from "next/link";
import s from "@/components/privacy/privacy.module.css";
import { requireIdentity } from "@/lib/auth";
import { accountType } from "@/lib/marketplace/account";
import { ActionForm } from "@/components/action-form";
import { requestPrivacy } from "@/app/privacy-actions";

const sections = [["account", "Conta", "Nome, contato e preferências"], ["messages", "Mensagens", "Conversas com profissionais"], ["contracts", "Contratos", "Contratos e pagamentos registrados"], ["reviews", "Avaliações", "Avaliações que você escreveu"], ["legal", "Aceites", "Versões dos Termos e da Política que você aceitou"]] as const;
const requestLabel: Record<string, string> = { access: "Acesso aos dados", correction: "Correção", export: "Exportação ampliada", deletion: "Exclusão", revocation: "Revogação" };
const statusLabel: Record<string, string> = { pending: "Recebida", in_review: "Em análise", fulfilled: "Concluída", rejected: "Não atendida" };

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, user } = await requireIdentity();
  const home = await accountType(supabase, user.id) === "client" ? "/cliente" : "/dashboard";
  const p = Math.max(1, Math.min(100000, Math.floor(Number((await searchParams).page)) || 1));
  const { data, error, count } = await supabase.from("privacy_requests").select("id,request_type,status,response,created_at", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).order("id").range((p - 1) * 24, p * 24 - 1);
  return <main className={s.page}>
    <Link className={s.back} href={home}>← Meu espaço</Link>
    <header className={s.hero}><h1>Seus dados e sua privacidade</h1><p>Baixe uma cópia dos seus registros ou peça acesso, correção, exclusão ou revogação. Pedidos que envolvem contratos, documentos ou dados de outras pessoas passam por análise.</p><p className={s.links}><Link href="/privacidade">Política de Privacidade</Link><Link href="/termos">Termos de uso</Link></p></header>
    <div className={s.columns}>
      <section className={s.panel} aria-labelledby="export-title"><h2 id="export-title">Baixar meus dados</h2><p>Cada arquivo traz até 50 registros. Ele contém dados pessoais: guarde-o com cuidado.</p>
        <ul className={s.downloads}>{sections.map(([kind, label, text]) => <li key={kind}><span><strong>{label}</strong><small>{text}</small></span><Link prefetch={false} href={`/conta/privacidade/exportar?kind=${kind}&page=1`}>Baixar</Link></li>)}</ul>
        <details className={s.more}><summary>Tenho mais de 50 registros</summary><form action="/conta/privacidade/exportar" method="get"><label>Seção<select name="kind">{sections.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select></label><label>Parte do arquivo<input name="page" type="number" min={1} max={100000} defaultValue={2} required /></label><button>Baixar esta parte</button></form></details>
      </section>
      <section className={s.panel} aria-labelledby="request-title"><h2 id="request-title">Fazer uma solicitação</h2><p>A equipe Romam responde por aqui.</p>
        <ActionForm action={requestPrivacy} submitLabel="Enviar solicitação"><label>O que você precisa?<select name="type">{Object.entries(requestLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label><span>Detalhes <small className="optional">opcional</small></span><textarea name="note" maxLength={500} placeholder="Descreva o pedido sem incluir senhas, códigos ou documentos." /></label><label><input type="checkbox" name="confirm" required /> Confirmo o envio deste pedido para análise.</label></ActionForm>
      </section>
    </div>
    <section aria-labelledby="requests-title"><h2 id="requests-title">Suas solicitações</h2>
      {error ? <p>Não foi possível consultar suas solicitações.</p> : !data?.length ? <p className={s.empty}>Você ainda não fez nenhuma solicitação.</p> : <ul className={s.requests}>{data.map(row => <li key={row.id}><div><strong>{requestLabel[row.request_type] || row.request_type}</strong>{row.created_at && !Number.isNaN(Date.parse(row.created_at)) && <small>{new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(row.created_at))}</small>}</div><span className={s.status} data-status={row.status}>{statusLabel[row.status] || row.status}</span>{row.response && <p>{row.response}</p>}</li>)}</ul>}
      <nav aria-label="Solicitações" className={s.pager}>{p > 1 && <Link href={`?page=${p - 1}`}>Página anterior</Link>}{(count || 0) > p * 24 && <Link href={`?page=${p + 1}`}>Próxima página</Link>}</nav>
    </section>
  </main>;
}
