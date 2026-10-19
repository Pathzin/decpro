import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/auth";
import type { SupabaseClient } from "@supabase/supabase-js";

export const ADMIN_COOKIE = "decpro-admin-challenge";
// Proof of an explicit password login, not authorization to read admin data.
export const ADMIN_LOGIN_COOKIE = "decpro-admin-login";
export const CHALLENGE_TTL = 10 * 60;
export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

function secret() {
  const value = process.env.ADMIN_CHALLENGE_SECRET;
  if (!value || Buffer.byteLength(value) < 32) throw new Error("Configure ADMIN_CHALLENGE_SECRET com pelo menos 32 bytes.");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function findPlatformAdmin(supabase: SupabaseClient, userId: string, accessToken?: string) {
  const query = supabase.schema("public").from("platform_admins")
    .select("user_id,is_admin").eq("user_id", userId).eq("is_admin", true);
  // The login response is server-verified. Use its fresh token, never a previous session.
  if (accessToken) query.setHeader("Authorization", `Bearer ${accessToken}`);
  const result = await query.maybeSingle();
  if (result.error && process.env.NODE_ENV === "development") {
    const { code, message, details, hint } = result.error;
    console.error({ code, message, details, hint });
  }
  return result;
}

export async function requirePlatformAdmin() {
  const identity = await requireIdentity("/sitedoamor/entrar");
  const { data, error } = await findPlatformAdmin(identity.supabase, identity.user.id);
  if (error) throw new Error("Não foi possível verificar a permissão administrativa.");
  if (!data) redirect("/sitedoamor/entrar?error=forbidden");
  let sessionId: string | undefined;
  try {
    const { data: claims, error: claimsError } = await identity.supabase.auth.getClaims();
    if (!claimsError && typeof claims?.claims.session_id === "string") sessionId = claims.claims.session_id;
  } catch { /* An unreadable session never authorizes administrative access. */ }
  if (!sessionId) redirect("/sitedoamor/entrar");
  return { ...identity, sessionId };
}

export function createChallengeToken(userId: string, sessionId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, sessionId, expires: Date.now() + CHALLENGE_TTL * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function createAdminLoginToken(userId: string, sessionId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, sessionId, expires: Date.now() + CHALLENGE_TTL * 1000 })).toString("base64url");
  return `${payload}.${sign(`admin-login:${payload}`)}`;
}

async function validCookie(name: string, userId: string, sessionId: string, purpose = "") {
  const token = (await cookies()).get(name)?.value;
  if (!token || token.length > 2048) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expected = Buffer.from(sign(purpose + payload));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.userId === userId && data.sessionId === sessionId && typeof data.expires === "number"
      && data.expires > Date.now() && data.expires <= Date.now() + CHALLENGE_TTL * 1000;
  } catch {
    return false;
  }
}

export async function hasAdminChallenge(userId: string, sessionId: string) {
  return validCookie(ADMIN_COOKIE, userId, sessionId);
}

export async function hasAdminLogin(userId: string, sessionId: string) {
  return validCookie(ADMIN_LOGIN_COOKIE, userId, sessionId, "admin-login:");
}

export async function requireAdminLogin() {
  const identity = await requirePlatformAdmin();
  if (!await hasAdminLogin(identity.user.id, identity.sessionId)) redirect("/sitedoamor/entrar");
  return identity;
}

export async function requireAdmin() {
  const identity = await requirePlatformAdmin();
  if (!await hasAdminChallenge(identity.user.id, identity.sessionId)) redirect("/sitedoamor/verificacao");
  if (!await hasDatabaseChallenge(identity.supabase)) redirect("/sitedoamor/verificacao");
  return identity;
}

export async function hasDatabaseChallenge(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("decpro_has_admin_challenge");
  return !error && data === true;
}
