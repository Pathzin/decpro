// Preserve the deterministic RPC order. Never sort or randomize preview rows.
export const PROVIDER_PREVIEW_LIMIT = 2;
export function providerPreview<T>(rows: readonly T[]): T[] {
  return rows.slice(0, PROVIDER_PREVIEW_LIMIT);
}
