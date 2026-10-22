import { reverseLocation } from "@/lib/reverse-location";
import { anonymousClient } from "@/lib/public-data";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") || 0) > 256) return Response.json(null, { status: 400, headers });
  try {
    const body = await request.text();
    if (body.length > 256) return Response.json(null, { status: 400, headers });
    const { latitude, longitude } = JSON.parse(body);
    if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return Response.json(null, { status: 400, headers });
    const { data, error } = await anonymousClient().rpc("decpro_location_attempt");
    if (error || data !== true) return Response.json(null, { status: 429, headers });
    return Response.json(await reverseLocation(latitude, longitude), { headers });
  } catch { return Response.json(null, { status: 400, headers }); }
}
