/** Pure helpers of the help assistant API (no runtime bindings), unit-tested in assistant.test.ts. */

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** Only the last few turns go to the model: enough context, bounded cost. */
export const MAX_HISTORY = 8;
export const MAX_MESSAGE_CHARS = 600;
const MAX_PATH = 200;

/**
 * Validates the client's conversation: alternating user/assistant turns ending with the user's question.
 * Returns null for anything malformed, so the endpoint answers 400 without calling the model.
 */
export const parseChatRequest = (body: unknown): { messages: ChatMessage[]; page: string } | null => {
  if (typeof body !== "object" || body === null) return null;
  const { messages, page } = body as { messages?: unknown; page?: unknown };
  if (!Array.isArray(messages) || messages.length === 0) return null;

  const cleaned: ChatMessage[] = [];
  for (const item of messages.slice(-MAX_HISTORY)) {
    if (typeof item !== "object" || item === null) return null;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim();
    if (!text) return null;
    // The user's own turns are capped; earlier assistant replies are trimmed rather than rejected.
    if (role === "user" && text.length > MAX_MESSAGE_CHARS) return null;
    cleaned.push({ role, content: text.slice(0, MAX_MESSAGE_CHARS * 2) });
  }
  while (cleaned[0]?.role === "assistant") cleaned.shift();
  if (cleaned.at(-1)?.role !== "user") return null;

  const path = typeof page === "string" && page.startsWith("/") ? page.slice(0, MAX_PATH) : "";
  return { messages: cleaned, page: path };
};

/** Workers AI text models answer either { response } or an OpenAI-style { choices: [{ message: { content } }] }. */
export const extractReply = (result: unknown): string => {
  if (typeof result !== "object" || result === null) return "";
  const { response, choices } = result as { response?: unknown; choices?: unknown };
  if (typeof response === "string") return response.trim();
  if (Array.isArray(choices)) {
    const first: unknown = choices[0];
    if (typeof first === "object" && first !== null) {
      const message = (first as { message?: unknown }).message;
      if (typeof message === "object" && message !== null) {
        const content = (message as { content?: unknown }).content;
        if (typeof content === "string") return content.trim();
      }
    }
  }
  return "";
};
