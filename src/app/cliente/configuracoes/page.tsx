import { clientIdentity } from "@/lib/marketplace/data";
import { PortalHeading } from "@/components/marketplace/providers";
import { ClientFields } from "@/components/marketplace/client-fields";
import { ActionForm } from "@/components/action-form";
import { saveClient } from "@/app/cliente/actions";
import s from "@/components/marketplace/portal.module.css";
export default async function ClientSettings(){const {profile}=await clientIdentity();return <><PortalHeading title="Suas preferências" description="Seu orçamento e sua região acompanham cada escolha."/><section className={s.card}><ActionForm action={saveClient} className={s.form} submitLabel="Salvar preferências"><label>Nome completo<input name="full_name" required minLength={2} maxLength={150} defaultValue={profile.full_name}/></label><ClientFields profile={profile}/></ActionForm></section></>;}
