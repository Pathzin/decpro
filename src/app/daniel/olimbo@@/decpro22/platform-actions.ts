'use server';
import { requireAdmin } from '@/lib/admin';
import { revalidatePath } from 'next/cache';
import type { FormState } from '@/components/action-form';

export async function setPlatformSetting(_state: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const key = String(form.get('key') || '');
  const value = form.get('enabled');
  if (!['show_demo_profiles', 'manual_access_mode'].includes(key) || !['true', 'false'].includes(String(value)) || form.get('confirm') !== 'yes') return { error: 'Confirme a alteração da configuração.' };
  const { error } = await supabase.rpc('decpro_admin_set_platform_setting', { p_key: key, p_enabled: value === 'true' });
  if (error) return { error: 'Não foi possível alterar a configuração da plataforma.' };
  revalidatePath('/', 'layout');
  return { success: 'Configuração atualizada.' };
}
