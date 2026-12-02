import type { IconName } from "@/components/icon";

export const portalMenu: readonly [string, string, IconName][] = [
  ["/cliente", "Início", "dashboard"],
  ["/cliente/conversas", "Conversas", "chat"],
  ["/cliente/planejamento", "Planejamento", "calendar"],
  ["/cliente/gastos", "Gastos", "finance"],
  ["/cliente/favoritos", "Favoritos", "heart"],
  ["/cliente/configuracoes", "Configurações", "settings"],
  ["/cliente/sites", "Convites e presentes", "envelope"],
  ["/cliente/propostas", "Orçamentos e propostas", "quotes"],
  ["/cliente/solicitacoes", "Solicitações enviadas", "envelope"],
  ["/cliente/notificacoes", "Notificações", "envelope"],
  ["/cliente/privacidade", "Seus dados", "settings"],
];

export function isActivePortalRoute(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (href === "/cliente") return path === href;
  if (path === href || path.startsWith(`${href}/`)) return true;
  if (href !== "/cliente/favoritos") return false;

  // Supplier discovery moved to the public /especialidades pages; provider
  // details and comparison opened from the portal belong with Favoritos.
  if (path === "/cliente/comparar" || path === "/cliente/profissionais" || path.startsWith("/cliente/profissionais/")) return true;
  return /^\/cliente\/[^/]+$/.test(path) && !portalMenu.some(([section]) => section === path);
}

export function isClientDiscoveryRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return ["/cliente/favoritos", "/cliente/comparar", "/cliente/profissionais"].some(root => pathname === root || pathname.startsWith(root + "/"))
    || (/^\/cliente\/[^/]+$/.test(pathname) && !portalMenu.some(([href]) => href === pathname));
}
export function clientRegionHref(href: string, city: string | null, state: string): string {
  return isClientDiscoveryRoute(href) && city ? `${href}?${new URLSearchParams({ city, state })}` : href;
}
export const discoveryRegionFields = ["q", "min", "max", "event_type", "event_date", "available", "budget", "sort", "rating", "verified", "ids"] as const;
