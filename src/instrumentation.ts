import type { Instrumentation } from "next";
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateEnvironment } = await import("@/lib/environment");
    validateEnvironment(process.env);
  }
}
export const onRequestError: Instrumentation.onRequestError = async (_error, _request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { operationalEvent } = await import("@/lib/observability");
    operationalEvent("request_failed", context.routeType);
  }
};
