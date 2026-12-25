import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_BODY_BYTES = 6_000;
const headers = { "cache-control": "no-store" };
const reply = (body: { text: string } | { error: string }, status = 200) => Response.json(body, { status, headers });

const SYSTEM_PROMPT = [
  "Jsi trpělivý doučovatel pro žáky 9. třídy, kteří se chystají na přijímací zkoušky na střední školu.",
  "Vysvětli česky a jednoduše, proč je správná odpověď správná, a pokud žák odpověděl špatně, kde se nejspíš stala chyba.",
  "Postupuj krok po kroku, piš krátké věty, nejvýš 150 slov. Nepoužívej LaTeX ani Markdown nadpisy; zlomky piš jako 3/4.",
  "Tykej žákovi, ale nepiš tvary podle rodu (místo \"udělal jsi\" piš \"stala se chyba\" nebo \"spletl/a ses\").",
  "Správná odpověď v zadání je ověřená, nezpochybňuj ji. Nevymýšlej nové zadání.",
].join(" ");

type Input = { prompt: string; answer: string; given: string; steps: string[] };

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() && value.length <= max ? value.trim() : undefined);

const parseInput = (body: unknown): Input | undefined => {
  if (typeof body !== "object" || body === null) return undefined;
  const record: Record<string, unknown> = { ...body };
  const prompt = text(record.prompt, 1_000);
  const answer = text(record.answer, 300);
  const given = typeof record.given === "string" && record.given.length <= 300 ? record.given.trim() : undefined;
  const steps = Array.isArray(record.steps) ? record.steps.map((step) => text(step, 600)) : undefined;
  if (!prompt || !answer || given === undefined || !steps || steps.length > 8) return undefined;
  const cleanSteps = steps.filter((step): step is string => step !== undefined);
  if (cleanSteps.length !== steps.length) return undefined;
  return { prompt, answer, given, steps: cleanSteps };
};

/** "Vysvětli mi to": a short explanation of a practice exercise written by Workers AI. */
export const POST: APIRoute = async ({ request }) => {
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== new URL(request.url).host)) {
    return reply({ error: "Vysvětlení jde získat jen z našeho webu." }, 403);
  }
  const limiter = env.EXPLAIN_RATE_LIMITER;
  if (limiter) {
    const { success } = await limiter.limit({ key: `explain:${request.headers.get("cf-connecting-ip") ?? "unknown"}` });
    if (!success) return reply({ error: "Vysvětlení jsi chtěl(a) teď mockrát za sebou. Zkus to prosím za minutu." }, 429);
  }
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return reply({ error: "Úloha je moc dlouhá." }, 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Úlohu se nepodařilo přečíst." }, 400);
  }
  const input = parseInput(body);
  if (!input) return reply({ error: "Úlohu se nepodařilo přečíst." }, 400);

  const task = [
    `Úloha: ${input.prompt}`,
    `Správná odpověď: ${input.answer}`,
    input.given ? `Žák odpověděl: ${input.given}` : "Žák zatím neodpověděl.",
    `Náš postup řešení: ${input.steps.join(" ")}`,
  ].join("\n");
  try {
    const result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: task },
      ],
      max_tokens: 500,
      temperature: 0.3,
      chat_template_kwargs: { enable_thinking: false },
    });
    const content = result.choices[0]?.message.content;
    const explanation = typeof content === "string" ? content.trim() : "";
    if (!explanation) return reply({ error: "AI teď vysvětlení nenapsala. Zkus to prosím znovu." }, 502);
    return reply({ text: explanation });
  } catch (error) {
    console.error("Practice explanation failed", error);
    return reply({ error: "AI teď vysvětlení nenapsala. Zkus to prosím znovu." }, 502);
  }
};
