import type { CategoryCapabilities, ServiceField } from "@/lib/category-capabilities";

export type PublicOffering = { kind: "service" | "package"; name: string; description: string; price: number | null };
export type PublicServices = { offerings: PublicOffering[]; details: Record<string, string>; config: CategoryCapabilities };
export type PublishedServices = { offerings?: PublicOffering[]; service_details?: Record<string, string>; service_fields?: ServiceField[]; quote_enabled?: boolean };
