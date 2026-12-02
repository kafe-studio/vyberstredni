import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { isAuthorizedAdminRequest } from "../../lib/admin";
import { recordEvent } from "../../lib/analytics-server";

const MAX_BODY_BYTES = 4096;
const noContent = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/** Receives anonymous page views and events from the site's own pages (navigator.sendBeacon). */
export const POST: APIRoute = async ({ request }) => {
  const origin = request.headers.get("origin");
  // "null" (sandboxed or privacy contexts) and other unparsable origins are not ours either.
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host)) return noContent();
  // A script flooding the endpoint is dropped quietly (beacons ignore the answer anyway).
  const limiter = env.COLLECT_RATE_LIMITER;
  if (limiter) {
    const { success } = await limiter.limit({ key: `collect:${request.headers.get("cf-connecting-ip") ?? "unknown"}` });
    if (!success) return noContent();
  }
  // The admin's own browsing would skew the numbers.
  if (await isAuthorizedAdminRequest(request)) return noContent();

  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return noContent();
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return noContent();
  }
  if (typeof body !== "object" || body === null) return noContent();
  const input: Record<string, unknown> = { ...body };

  try {
    await recordEvent(request, request.cf, {
      type: input.type,
      path: input.path,
      referrer: input.referrer,
      utmSource: input.utmSource,
      utmCampaign: input.utmCampaign,
      screen: input.screen,
      lang: input.lang,
      data: input.data,
    });
  } catch (error) {
    console.error("Failed to record a visit", error);
  }
  return noContent();
};
