export const demoNotice = 'Este é um perfil demonstrativo criado para apresentar os recursos do DecPro.';

export function isDemoProfile(value: unknown): value is { is_demo: true } {
  return !!value && typeof value === 'object' && 'is_demo' in value && value.is_demo === true;
}

// The submitted flag can only DENY an action, never authorize one. Real IDs still
// pass through the unchanged database identity/relationship/tenant checks.
export function demoMutationError(input: FormData | Record<string, unknown>, depth = 0): { error: string } | null {
  if (depth > 20) return { error: demoNotice };
  const form = typeof (input as FormData).get === 'function';
  const flag = form ? (input as FormData).get('is_demo') : (input as Record<string, unknown>).is_demo;
  if (isDemoProfile({ is_demo: flag === true || flag === 'true' || flag === 'on' })) return { error: demoNotice };
  const entries = form ? [...(input as FormData).entries()] : Object.entries(input);
  if (entries.some(([key, value]) => /(^id$|_id$|^p_(provider|partner|contract|conversation|payment|review)$)/.test(key) && typeof value === 'string' && value.startsWith('demo-'))) return { error: demoNotice };
  for (const [, value] of entries) if (value && typeof value === 'object' && demoMutationError(value as Record<string, unknown>, depth + 1)) return { error: demoNotice };
  return null;
}

export function publicProviderImage(provider: { is_demo?: boolean; slug: string }, image?: string | null) {
  if (!image) return null;
  return isDemoProfile(provider) ? image : `/p/${provider.slug}/imagem/${image}`;
}

export function publicProviderThumbnail(provider: { is_demo?: boolean; slug: string }, image?: string | null) {
  const path = publicProviderImage(provider, image);
  return path && !isDemoProfile(provider) ? path.replace(/\.optimized\.webp$/, ".thumb.webp") : path;
}
