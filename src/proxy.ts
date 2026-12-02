import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/security-headers";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  // Supplier discovery left the client portal; old links open the public specialty pages for anyone.
  const moved = /^\/cliente\/explorar(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?\/?$/.exec(request.nextUrl.pathname);
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = `/especialidades${moved[1] ? `/${moved[1]}` : ""}`;
    return NextResponse.redirect(url, 308);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce, process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NODE_ENV !== "production");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });
  let response = next();
  const path = request.nextUrl.pathname;
  const privateRoots = ["/conta", "/notificacoes", "/dashboard", "/comercial", "/contratos", "/clientes", "/eventos", "/acervo", "/fornecedores", "/orcamentos", "/financeiro", "/calendario", "/configuracoes", "/cliente", "/conversas", "/perfil-publico", "/profissional", "/planos", "/onboarding", "/aguardando-liberacao", "/acesso-bloqueado"];
  const protectedRoot = privateRoots.some(root => path === root || path.startsWith(root + "/"));
  const adminPage = path === "/daniel/olimbo@@/decpro22" || path.startsWith("/daniel/olimbo@@/decpro22/");
  const publicRegion = !protectedRoot && !adminPage && /^\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*-[a-z]{2}$/.test(path);
  // The public site has no session refresh/authentication requirement.
  const publicPage = publicRegion || /^\/cadastro(\/|$)/.test(path) || path === "/" || /^\/(e|p|c)(\/|$)/.test(path) || ["/buscar","/como-funciona","/offline","/offline.html","/sw.js","/manifest.webmanifest","/sitemap.xml","/robots.txt","/privacidade","/termos","/api/health","/api/location"].includes(path);
  if (!publicPage) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          requestHeaders.set("cookie", request.cookies.toString());
          response = next();
          values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  let authenticated = false;
  try {
    const { data: identity, error } = await supabase.auth.getClaims();
    authenticated = !error && !!identity?.claims?.sub;
  } catch (error) {
    if (!adminPage) throw error;
  }
  const privatePage = adminPage ? path !== "/daniel/olimbo@@/decpro22/entrar"
    : protectedRoot;
  // Reject before rendering so a streamed page cannot change a 307 into a
  // client-side redirect. Every authenticated page/action still uses getUser
  // and its own organization/admin checks; claims are not final authorization.
  if (privatePage && !authenticated) {
    const destination = NextResponse.redirect(new URL(adminPage ? "/daniel/olimbo@@/decpro22/entrar" : "/entrar", request.url));
    response.cookies.getAll().forEach(cookie => destination.cookies.set(cookie));
    response = destination;
  }
  }
  response.headers.set("Content-Security-Policy", policy);
  // A nonce must never be reused by a shared cache, including the public landing.
  response.headers.set("Cache-Control", "private, no-store");
  if (/^\/(conta|daniel|cliente|dashboard|comercial|eventos|acervo|contratos|financeiro|fornecedores|clientes|orcamentos|calendario|configuracoes|conversas|profissional|perfil-publico|auth|onboarding|planos|notificacoes|acesso-bloqueado|aguardando-liberacao)(\/|$)/.test(request.nextUrl.pathname)) response.headers.set("X-Robots-Tag","noindex, nofollow");
  if (/^\/(e|c)\//.test(request.nextUrl.pathname)) response.headers.set("Referrer-Policy","no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|branding/|images/).*)"],
};
