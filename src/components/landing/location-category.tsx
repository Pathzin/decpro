"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ComponentProps } from "react";
import { landingCategoryHref, resolveLandingRegion, type LandingCity, type LandingRegion } from "./catalog";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";

export async function locateCity(): Promise<LandingRegion | null> {
  if (!navigator.geolocation) return null;
  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }));
    const response = await fetch("/api/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: Number(position.coords.latitude.toFixed(2)), longitude: Number(position.coords.longitude.toFixed(2)) }), signal: AbortSignal.timeout(6500) });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

export function LocationCategory({ categoryKey, categories, region, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { categoryKey: string; categories: MarketplaceCategory[]; region?: LandingRegion | null }) {
  const router = useRouter(), busy = useRef(false), [pending, setPending] = useState(false);
  const href = landingCategoryHref(categoryKey, categories, region || null);
  return <Link {...props} href={href} prefetch={false} aria-busy={pending} onClick={async event => {
    const input = document.querySelector<HTMLInputElement>('#busca input[name="location"]');
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || region || !input?.value.trim()) return;
    // A city typed in the hero search filters the feed; an invalid one is ignored.
    event.preventDefault(); if (busy.current) return; busy.current = true; setPending(true);
    let selected: LandingRegion | null = null;
    try { const response = await fetch("/data/landing-cities.json"); if (response.ok) selected = resolveLandingRegion(input.value, await response.json() as LandingCity[]); } catch { /* Open the feed without a region. */ }
    router.push(landingCategoryHref(categoryKey, categories, selected));
    busy.current = false; setPending(false);
  }}/>;
}
