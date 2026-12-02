import {Suspense} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {categoryOptions} from "@/lib/marketplace/categories";
import {images,page,type Search,type Provider} from "@/lib/marketplace/data";
import {thumbnailPath} from "@/lib/workspace/images";
import {PublicProfileEditor} from "./public-profile-editor";
import {LegacyProviderEditor} from "./provider-editor-legacy";
import {ProviderPresentationEditor} from "./provider-presentation-editor";
import {PublicServicesEditor} from "./public-services-editor";
import {ProviderTrustSettings} from "./provider-trust-settings";
import {PublicSettings} from "@/components/growth/public-settings";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import {PortalPager} from "./providers";
type Editable=Provider&{owner_user_id?:string|null};
export async function ProviderEditor({supabase,provider,admin=false,search={},path="/perfil-publico",heading=true}:{supabase:SupabaseClient;provider:Editable|null;admin?:boolean;search?:Search;path?:string;heading?:boolean}){
 if(admin)return <LegacyProviderEditor supabase={supabase} provider={provider} admin search={search} path={path}/>;
 const id=provider?.id,p=page({page:search.portfolio_page});
 const [areaResult,portfolioResult,categories,scheduleResult]=await Promise.all([
  id?supabase.from("provider_service_areas").select("city,state").eq("provider_id",id).limit(101):Promise.resolve({data:[],error:null}),
  id?supabase.from("provider_portfolio").select("id,image_path,caption",{count:"exact"}).eq("provider_id",id).order("position").order("id").range((p-1)*12,p*12-1):Promise.resolve({data:[],count:0,error:null}),
  categoryOptions(supabase,true),
  id?supabase.from("provider_profiles").select("schedule_enabled,daily_capacity,minimum_notice_days,off_weekdays").eq("id",id).single():Promise.resolve({data:null,error:null}),
 ]);
 if(areaResult.error||portfolioResult.error||scheduleResult.error)throw Error("Não foi possível carregar suas regiões e fotos.");
 const photos=portfolioResult.data||[],urls=await images(supabase,[provider?.avatar_path,provider?.cover_path,...photos.map(photo=>photo.image_path)]);
 return <PublicProfileEditor provider={provider} schedule={scheduleResult.data} categories={categories.filter(c=>c.active||c.id===provider?.category_id)} areas={areaResult.data||[]} photos={photos.map(photo=>({...photo,url:urls.get(thumbnailPath(photo.image_path))||null}))} avatarUrl={provider?.avatar_path?urls.get(thumbnailPath(provider.avatar_path))||null:null} coverUrl={provider?.cover_path?urls.get(thumbnailPath(provider.cover_path))||null:null} heading={heading}
  portfolioPager={<PortalPager total={portfolioResult.count||0} search={search} path={path} param="portfolio_page"/>}
  services={id?<Suspense fallback={<RouteSkeleton kind="form"/>}><PublicServicesEditor supabase={supabase} id={id}/></Suspense>:null}
  team={id?<Suspense fallback={<RouteSkeleton kind="form"/>}><ProviderPresentationEditor supabase={supabase} id={id}/><PublicSettings supabase={supabase} id={id}/></Suspense>:null}
  trust={id?<Suspense fallback={<RouteSkeleton kind="planning"/>}><ProviderTrustSettings supabase={supabase} id={id} search={search} path={path}/></Suspense>:null}/>;
}
