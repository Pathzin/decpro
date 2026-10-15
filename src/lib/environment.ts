import "server-only";
type Environment = Record<string, string | undefined>;
export function validateEnvironment(env: Environment): void {
  const fail = (name: string): never => { throw new Error(`Configuração inválida ou ausente: ${name}. Nenhum valor foi registrado.`); };
  const mode = env.DECPRO_ENV || (env.VERCEL_ENV === "production" ? "production" : env.VERCEL_ENV === "preview" ? "staging" : "development");
  if (!["development", "staging", "production"].includes(mode)) fail("DECPRO_ENV");
  if ((env.VERCEL_ENV === "production" && mode !== "production") || (env.VERCEL_ENV === "preview" && mode !== "staging")) fail("DECPRO_ENV / VERCEL_ENV");
  const backend = env.NEXT_PUBLIC_SUPABASE_URL;
  let backendUrl: URL;
  try { backendUrl = new URL(backend || ""); } catch { fail("NEXT_PUBLIC_SUPABASE_URL"); }
  if (backendUrl!.username || backendUrl!.password || backendUrl!.search || backendUrl!.hash || (backendUrl!.protocol !== "https:" && !(mode === "development" && ["localhost", "127.0.0.1"].includes(backendUrl!.hostname)))) fail("NEXT_PUBLIC_SUPABASE_URL");
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key || key.startsWith("sb_secret_")) fail("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (key!.startsWith("eyJ")) { try { if (JSON.parse(Buffer.from(key!.split(".")[1], "base64url").toString("utf8")).role !== "anon") fail("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"); } catch { fail("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"); } }
  if (Object.keys(env).some(name => name.startsWith("NEXT_PUBLIC_") && /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|API_KEY|ANSWER_HASH/.test(name) && !!env[name])) fail("variável privada com prefixo público");
  if (mode !== "development") {
    if (!env.DECPRO_SUPABASE_HOST || backendUrl!.hostname !== env.DECPRO_SUPABASE_HOST) fail("DECPRO_SUPABASE_HOST");
    let origin: URL;
    try { origin = new URL(env.DECPRO_SITE_URL || ""); } catch { fail("DECPRO_SITE_URL"); }
    if (origin!.protocol !== "https:" || origin!.username || origin!.password || origin!.pathname !== "/" || origin!.search || origin!.hash || ["localhost", "127.0.0.1"].includes(origin!.hostname)) fail("DECPRO_SITE_URL");
    if (env.NEXT_PUBLIC_SITE_URL) {
      let alias: URL;
      try { alias = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { fail("NEXT_PUBLIC_SITE_URL"); }
      if (alias!.origin !== origin!.origin || alias!.username || alias!.password || alias!.pathname !== "/" || alias!.search || alias!.hash) fail("NEXT_PUBLIC_SITE_URL");
    }
    if (!env.ADMIN_SECURITY_QUESTION || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(env.ADMIN_SECURITY_ANSWER_HASH || "") || Buffer.byteLength(env.ADMIN_CHALLENGE_SECRET || "") < 32 || !env.SUPABASE_SERVICE_ROLE_KEY) fail("configuração administrativa server-only");
  }
  if (env.AI_PROVIDER && env.AI_PROVIDER !== "openai") fail("AI_PROVIDER");
  if (env.AI_PROVIDER && (!env.AI_MODEL || !/^[a-zA-Z0-9._-]{1,100}$/.test(env.AI_MODEL) || !env.AI_API_KEY)) fail("AI_MODEL / AI_API_KEY");
  if (env.VAPID_PRIVATE_KEY && !env.VAPID_PUBLIC_KEY) fail("VAPID_PUBLIC_KEY");
}
