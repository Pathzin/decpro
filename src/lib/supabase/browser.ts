"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
let browser:SupabaseClient|undefined;
export function browserClient(){return browser??=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{cookieOptions:{secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"}});}
