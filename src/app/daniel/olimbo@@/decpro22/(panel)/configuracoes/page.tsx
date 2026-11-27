import Link from 'next/link';
import { adminRpc } from '@/lib/admin-data';
import { AdminHeading } from '@/components/admin/admin-collection';
import { Modal } from '@/components/ui/modal';
import { ActionForm } from '@/components/action-form';
import { setPlatformSetting } from '../../platform-actions';
import s from '@/components/admin/admin.module.css';

export default async function PlatformSettingsPage() {
  const settings = await adminRpc<{ show_demo_profiles: boolean; manual_access_mode: boolean }>('decpro_admin_platform_settings');
  const controls = [
    { key: 'show_demo_profiles' as const, title: 'Perfis demonstrativos', label: 'Mostrar perfis demonstrativos', description: 'Exibe cinco perfis demonstrativos por categoria ativa.', confirmation: 'A alteração afeta as listagens públicas e o marketplace. Os profissionais reais permanecem disponíveis.' },
    { key: 'manual_access_mode' as const, title: 'Acesso e cobrança', label: 'Modo de acesso manual', description: 'Novos profissionais aguardam liberação administrativa e não passam pela etapa de cobrança.', confirmation: settings.manual_access_mode ? 'Novos cadastros voltarão ao fluxo de planos. Os acessos manuais existentes serão preservados. Deseja continuar?' : 'Novos cadastros profissionais deixarão de seguir para a etapa de pagamento e passarão a aguardar sua liberação. Deseja continuar?' },
  ];
  return <><AdminHeading title="Configurações da plataforma" description="Controles globais com confirmação e registro de auditoria."/>{controls.map(c => <section key={c.key} className={s.card}><h2>{c.title}</h2>{c.key==='manual_access_mode'&&<Link href="/daniel/olimbo@@/decpro22/liberacoes?queue=manual">Ver cadastros pendentes</Link>}<h3>{c.label}</h3><p>{c.description}</p><p role="status">{settings[c.key] ? 'ATIVO' : 'DESATIVADO'}</p><Modal title={c.label} trigger={settings[c.key] ? 'Desativar' : 'Ativar'}><p>{c.confirmation}</p><ActionForm action={setPlatformSetting} submitLabel="Confirmar alteração" className={s.form}><input type="hidden" name="key" value={c.key}/><input type="hidden" name="enabled" value={String(!settings[c.key])}/><label className={s.check}><input type="checkbox" name="confirm" value="yes" required/> Confirmo esta alteração global.</label></ActionForm></Modal></section>)}</>;
}
