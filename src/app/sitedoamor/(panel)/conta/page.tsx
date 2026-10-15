import { adminIdentity } from "@/lib/admin-data";
import { AdminHeading } from "@/components/admin/admin-collection";
import s from "@/components/admin/admin.module.css";
export default async function AccountPage() { const { user, supabase } = await adminIdentity(); const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(); return <><AdminHeading title="Minha conta" description="Identidade administrativa autenticada."/><section className={s.card}><dl className={s.details}><div><dt>Nome</dt><dd>{data?.full_name || user.user_metadata.full_name || "—"}</dd></div><div><dt>E-mail</dt><dd>{user.email}</dd></div><div><dt>Papel</dt><dd>Administrador da plataforma</dd></div></dl></section></>; }
