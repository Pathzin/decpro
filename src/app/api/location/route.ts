import { reverseLocation } from "@/lib/reverse-location";
import { anonymousClient } from "@/lib/public-data";

const MAX_BODY_BYTES = 256;

async function readLocationBody(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const bytes = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new TextDecoder().decode(bytes.subarray(0, length));
      if (value.byteLength > MAX_BODY_BYTES - length) {
        // Cancellation can wait on the underlying source. Return the rejection promptly.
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

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!request.body || request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") || 0) > MAX_BODY_BYTES) return Response.json(null, { status: 400, headers });
  try {
    const body = await readLocationBody(request.body);
    if (body === null) return Response.json(null, { status: 400, headers });
    const { latitude, longitude } = JSON.parse(body);
    if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return Response.json(null, { status: 400, headers });
    const { data, error } = await anonymousClient().rpc("decpro_location_attempt");
    if (error || data !== true) return Response.json(null, { status: 429, headers });
    return Response.json(await reverseLocation(latitude, longitude), { headers });
  } catch { return Response.json(null, { status: 400, headers }); }
}
