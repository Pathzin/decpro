import Link from "next/link";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {PortalHeading} from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";
export default async function ProfessionalHome(){const w=await managedProvider();return <><PortalHeading title={"Olá, "+w.fullName} description="Cuide da sua apresentação, dos clientes e das suas conexões."/><section className={s.card}><h2>{w.provider?.company_name||"Seu perfil profissional"}</h2><div className={s.actions}><Link href="/profissional/perfil">Editar perfil público</Link><Link href="/profissional/conversas">Atender clientes</Link><Link href="/profissional/navegar">Navegar profissionais</Link><Link href="/profissional/parcerias">Solicitações e parceiros</Link><Link href="/notificacoes">Notificações</Link><Link href="/assistente">DecPro Assist</Link></div></section></>;}
