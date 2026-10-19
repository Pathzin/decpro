import "server-only";
import cities from "../../public/data/landing-cities.json";
import { resolveLandingRegion, type LandingCity } from "@/components/landing/catalog";

// Only city-level resolution. Coordinates are never persisted or logged.
export async function reverseLocation(latitude: number, longitude: number) {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.search = new URLSearchParams({ lat: latitude.toFixed(2), lon: longitude.toFixed(2), type: "city", format: "json", apiKey: key }).toString();
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const text = await response.text();
    if (text.length > 65536) return null;
    const item = JSON.parse(text)?.results?.[0];
    if (item?.country_code !== "br" || typeof item.city !== "string") return null;
    const state = String(item.state_code || "").replace(/^BR-/, "");
    return resolveLandingRegion(`${item.city} - ${state}`, cities as LandingCity[]);
  } catch { return null; }
}
