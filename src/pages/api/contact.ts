import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { submitContact } from "../../lib/contact";
import { parseContact } from "../../lib/contact-input";

const MAX_BODY_BYTES = 12_000;
const headers = { "cache-control": "no-store" };
const answer = (body: { ok: true } | { error: string }, status = 200) => Response.json(body, { status, headers });

/** "Napište nám": stores a message from the site's own form and notifies the operator by e-mail. */
export const POST: APIRoute = async ({ request }) => {
  // Only the site's own pages may post (a missing Origin is a same-origin request in some browsers).
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host)) {
    return answer({ error: "Zprávu jde poslat jen z našeho webu." }, 403);
  }
  const limiter = env.CONTACT_RATE_LIMITER;
  if (limiter) {
    const { success } = await limiter.limit({ key: `contact:${request.headers.get("cf-connecting-ip") ?? "unknown"}` });
    if (!success) return answer({ error: "Poslal(a) jsi teď víc zpráv za sebou. Zkus to prosím za minutu." }, 429);
  }
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return answer({ error: "Zpráva je moc dlouhá." }, 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return answer({ error: "Zprávu se nepodařilo přečíst." }, 400);
  }
  const parsed = parseContact(body);
  // A bot that filled the hidden field gets the same answer as a person, so it learns nothing.
  if (parsed === "bot") return answer({ ok: true });
  if (typeof parsed === "string") return answer({ error: parsed }, 400);
  try {
    await submitContact(parsed);
    return answer({ ok: true });
  } catch (error) {
    console.error("Failed to store a contact message", error);
    return answer({ error: "Zprávu se nepodařilo uložit. Zkus to prosím znovu, nebo napiš na e-mail v patičce." }, 500);
  }
};
