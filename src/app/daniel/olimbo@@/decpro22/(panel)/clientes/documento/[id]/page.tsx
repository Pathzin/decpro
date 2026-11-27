import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import s from "@/components/admin/admin.module.css";
export default async function DocumentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { id } = await params, { kind } = await searchParams;
  const { supabase } = await requireSensitiveAdmin(`/daniel/olimbo@@/decpro22/clientes/documento/${id}?kind=${kind === "user" ? "user" : "organization"}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data, error } = kind === "user"
    ? await supabase.rpc("decpro_admin_reveal_user_document", { p_user: id })
    : await supabase.rpc("decpro_admin_reveal_document", { p_organization: id });
  if (error || !data) notFound();
  return <section className={s.card}><h1>Documento cadastrado</h1><p>Visualização registrada na auditoria.</p><p>{String(data)}</p><Link href="/daniel/olimbo@@/decpro22/clientes">Voltar aos cadastros</Link></section>;
}
