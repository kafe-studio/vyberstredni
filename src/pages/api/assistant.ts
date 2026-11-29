import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { extractReply, parseChatRequest } from "../../lib/assistant";
import { ASSISTANT_SYSTEM_PROMPT } from "../../lib/assistant-prompt";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_BODY_BYTES = 16 * 1024;
const MAX_REPLY_TOKENS = 400;

const headers = { "cache-control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

const isRateLimited = async (request: Request) => {
  const limiter = env.ASSISTANT_RATE_LIMITER;
  if (!limiter) return false;
  const { success } = await limiter.limit({ key: `assistant:${request.headers.get("cf-connecting-ip") ?? "unknown"}` });
  return !success;
};

/** Help chat: the site's own pages send the conversation, Workers AI answers with the site map as its context. */
export const POST: APIRoute = async ({ request }) => {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return fail("Forbidden", 403);
  if (await isRateLimited(request)) return fail("rate_limited", 429);

  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return fail("invalid", 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("invalid", 400);
  }
  const chat = parseChatRequest(body);
  if (!chat) return fail("invalid", 400);

  const context = chat.page ? `\n\nUživatel je právě na stránce ${chat.page}.` : "";
  try {
    const result: unknown = await env.AI.run(MODEL, {
      messages: [{ role: "system", content: ASSISTANT_SYSTEM_PROMPT + context }, ...chat.messages],
      max_tokens: MAX_REPLY_TOKENS,
      temperature: 0.3,
      chat_template_kwargs: { enable_thinking: false },
    });
    const reply = extractReply(result);
    if (!reply) return fail("empty", 502);
    return Response.json({ reply }, { headers });
  } catch (error) {
    console.error("Assistant request failed", error);
    return fail("unavailable", 503);
  }
};
