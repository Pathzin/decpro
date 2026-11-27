import "server-only";
import cities from "../../public/data/landing-cities.json";
import { resolveLandingRegion, type LandingCity } from "@/components/landing/catalog";

const MAX_RESPONSE_BYTES = 65_536;

async function readGeocoderBody(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const bytes = new Uint8Array(MAX_RESPONSE_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(bytes.subarray(0, length));
      if (value.byteLength > MAX_RESPONSE_BYTES - length) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

// Only city-level resolution. Coordinates are never persisted or logged.
export async function reverseLocation(latitude: number, longitude: number) {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.search = new URLSearchParams({ lat: latitude.toFixed(2), lon: longitude.toFixed(2), type: "city", format: "json", apiKey: key }).toString();
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.body) return null;
    const text = await readGeocoderBody(response.body);
    if (text === null) return null;
    const item = JSON.parse(text)?.results?.[0];
    if (item?.country_code !== "br" || typeof item.city !== "string") return null;
    const state = String(item.state_code || "").replace(/^BR-/, "");
    return resolveLandingRegion(`${item.city} - ${state}`, cities as LandingCity[]);
  } catch { return null; }
}
