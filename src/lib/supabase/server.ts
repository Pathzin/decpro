import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient({ requireCookieWrites = false }: { requireCookieWrites?: boolean } = {}) {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
      cookies: {
        getAll: () => store.getAll(),
        setAll(values) {
          // Rendering cannot write cookies; proxy refreshes them before rendering.
          try {
            values.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch (error) {
            // Login actions must not silently succeed without persisting the session.
            if (requireCookieWrites) throw error;
          }
        },
      },
    },
  );
}
