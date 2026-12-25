import { handle } from "@astrojs/cloudflare/handler";
import { ONE_CLICK_UNSUBSCRIBE_PATH, handleOneClickUnsubscribe } from "./lib/unsubscribe";
import { movedPageRedirect } from "./lib/moved-pages";

const PRIMARY_HOST = "jaknaskolu.cz";
const BASE_PATH = "/vyberstredni";

/**
 * On jaknaskolu.cz the site lives under /vyberstredni/: www goes to the bare domain and anything outside the base
 * path (the root, typos) goes to the site's home. Prerendered pages are served from assets before this runs.
 */
const redirectFor = (url: URL): string | null => {
  if (url.hostname !== PRIMARY_HOST && url.hostname !== `www.${PRIMARY_HOST}`) return null;
  const insideBase = url.pathname === BASE_PATH || url.pathname.startsWith(`${BASE_PATH}/`);
  if (url.hostname === PRIMARY_HOST && insideBase) return null;
  const path = insideBase ? `${url.pathname}${url.search}` : `${BASE_PATH}/`;
  return `https://${PRIMARY_HOST}${path}`;
};

/**
 * Security headers for the responses the Worker renders (API, unsubscribe pages). Static pages get the same ones
 * from public/_headers, which does not apply to Worker responses — keep both in sync.
 */
const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["Strict-Transport-Security", "max-age=31536000"],
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "SAMEORIGIN"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)"],
  [
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.tile.openstreetmap.org; font-src 'self'; connect-src 'self'; frame-src https://prijimacky.cermat.gov.cz; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests",
  ],
];

const withSecurityHeaders = (response: Response) => {
  const secured = new Response(response.body, response);
  for (const [name, value] of SECURITY_HEADERS) {
    if (!secured.headers.has(name)) secured.headers.set(name, value);
  }
  return secured;
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const moved = movedPageRedirect(url);
    if (moved) return Response.redirect(moved, 301);
    const target = redirectFor(url);
    if (target) return Response.redirect(target, 301);
    if (url.pathname === ONE_CLICK_UNSUBSCRIBE_PATH) return withSecurityHeaders(await handleOneClickUnsubscribe(request));
    return withSecurityHeaders(await handle(request, env, ctx));
  },
} satisfies ExportedHandler<Env>;
