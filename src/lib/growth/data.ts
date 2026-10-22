import 'server-only';import {cache} from 'react';import {anonymousClient} from '@/lib/public-data';import type {PublicProvider,LocalPage} from './types';
export const publicProfile=cache(async(slug:string,page=1):Promise<PublicProvider|null>=>{if(slug.length>100||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))return null;const{data,error}=await anonymousClient().rpc('decpro_public_profile',{p_slug:slug,p_page:page});if(error)throw Error('Perfil indisponível.');return data;});
export const localProviders=cache(async(category:string,region:string,page=1):Promise<LocalPage|null>=>{const{data,error}=await anonymousClient().rpc('decpro_public_local_page',{p_category:category,p_region:region,p_page:page});if(error)throw Error('Descoberta indisponível.');
 // The public profile DTO uses seo_slug, also used by the sitemap. Older local
 // page RPCs return slug; prefer the actual real result's canonical category.
 const canonical=(data as LocalPage|null)?.rows.find(row=>!row.is_demo)?.category_slug;
 return data&&canonical?{...data,category_slug:canonical}:data;
});
