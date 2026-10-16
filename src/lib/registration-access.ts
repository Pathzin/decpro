import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export async function registrationAccess(supabase: SupabaseClient, organizationId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId || '')) throw new Error('Organização inválida para consultar o acesso.');
  const { data, error } = await supabase.rpc('decpro_registration_access', { p_organization_id: organizationId });
  if (error || !['saas', 'manual'].includes(data)) throw new Error('Não foi possível consultar o modo de acesso da sua empresa.');
  return data as 'saas' | 'manual';
}
