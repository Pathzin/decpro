import "server-only";
import {cache} from "react";
import {providerIdentity} from "./provider-access";
export const managedProvider = cache(async () => {
  const w = await providerIdentity();
  let query = w.supabase.from("provider_profiles").select("id,professional_name,company_name,city,state,public_slug,public_discovery");
  query = w.organization ? query.eq("organization_id",w.organization.id) : query.eq("owner_user_id",w.user.id);
  const {data,error} = await query.order("id").limit(1).maybeSingle();
  if (error) throw Error("Não foi possível carregar seu perfil profissional.");
  return {...w, provider:data};
});
