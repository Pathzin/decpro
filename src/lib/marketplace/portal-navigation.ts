import type { IconName } from "@/components/icon";

export const portalMenu: readonly [string, string, IconName][] = [
  ["/cliente", "Início", "dashboard"],
  ["/cliente/explorar", "Explorar", "suppliers"],
  ["/cliente/conversas", "Conversas", "chat"],
  ["/cliente/planejamento", "Planejamento", "calendar"],
  ["/cliente/gastos", "Gastos", "finance"],
  ["/cliente/favoritos", "Favoritos", "heart"],
  ["/cliente/configuracoes", "Configurações", "settings"],
  ["/cliente/assistente", "DecPro Assist", "chat"],
  ["/cliente/sites", "Site do evento", "events"],
  ["/cliente/propostas", "Orçamentos e propostas", "quotes"],
  ["/cliente/solicitacoes", "Solicitações enviadas", "envelope"],
  ["/notificacoes", "Notificações", "envelope"],
  ["/cliente/privacidade", "Seus dados", "settings"],
];

export function isActivePortalRoute(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (href === "/cliente") return path === href;
  if (path === href || path.startsWith(`${href}/`)) return true;
  if (href !== "/cliente/explorar") return false;

  // The existing /cliente/[categoria] route uses the database catalog, not
  // a fixed category list. Provider details and comparison also belong here.
  if (path === "/cliente/comparar" || path === "/cliente/profissionais" || path.startsWith("/cliente/profissionais/")) return true;
  return /^\/cliente\/[^/]+$/.test(path) && !portalMenu.some(([section]) => section === path);
}

export function isClientDiscoveryRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return ["/cliente/explorar", "/cliente/favoritos", "/cliente/comparar", "/cliente/profissionais"].some(root => pathname === root || pathname.startsWith(root + "/"))
    || (/^\/cliente\/[^/]+$/.test(pathname) && !portalMenu.some(([href]) => href === pathname));
}
export function clientRegionHref(href: string, city: string | null, state: string): string {
  return isClientDiscoveryRoute(href) && city ? `${href}?${new URLSearchParams({ city, state })}` : href;
}
export const discoveryRegionFields = ["q", "min", "max", "event_type", "event_date", "available", "budget", "sort", "rating", "verified", "ids"] as const;
