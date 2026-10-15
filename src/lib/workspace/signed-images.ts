import "server-only";
import {cache} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
// React cache lasts only for this server render/request. Client identity, bucket
// and expiry are part of the key; private signatures never enter a shared cache.
const readSignedImages=cache((client:SupabaseClient,bucket:string,paths:string,expiry:number)=>client.storage.from(bucket).createSignedUrls(JSON.parse(paths) as string[],expiry));
export function signedImages(client:SupabaseClient,bucket:string,paths:string[],expiry:number){return readSignedImages(client,bucket,JSON.stringify([...new Set(paths)].sort()),expiry);}
