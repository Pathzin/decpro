// The product was renamed from DecPro to Romam. Some database functions and
// existing rows still carry the old name in user-visible text (default review
// author, lead source, lead notification title). Rewrite it when displayed
// until a migration updates those functions and rows.
export function rebrand<T extends string | null | undefined>(text: T): T {
  return (typeof text === "string" ? text.replace(/\bDecPro\b/g, "Romam") : text) as T;
}
