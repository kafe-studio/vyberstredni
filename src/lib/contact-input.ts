/** The "Napište nám" form's fields: limits shared by the form page and the server, and input checking. */
export const CONTACT_LIMITS = { name: 100, email: 254, message: 5000, minMessage: 5 } as const;

const MAX_EMAIL = 254;
/** A plausible e-mail address in lower case, or null. */
export const normalizeContactEmail = (value: string): string | null => {
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
};

export type ContactInput = { name: string; email: string | null; message: string; page: string };

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").trim().slice(0, max) : "";

/**
 * The cleaned message, or the reason it cannot be sent (in Czech, shown in the form). A filled "website" field is
 * a bot (the field is hidden from people), reported as "bot" so the caller can pretend success.
 */
export const parseContact = (body: unknown): ContactInput | "bot" | string => {
  if (typeof body !== "object" || body === null) return "Zprávu se nepodařilo přečíst.";
  const input: Record<string, unknown> = { ...body };
  if (typeof input.website === "string" && input.website.trim()) return "bot";
  const message = text(input.message, CONTACT_LIMITS.message + 1);
  if (message.length < CONTACT_LIMITS.minMessage) return "Napiš prosím zprávu.";
  if (message.length > CONTACT_LIMITS.message) return `Zpráva je moc dlouhá (nejvýš ${CONTACT_LIMITS.message} znaků).`;
  const rawEmail = text(input.email, CONTACT_LIMITS.email + 1);
  const email = rawEmail ? normalizeContactEmail(rawEmail) : null;
  if (rawEmail && !email) return "E-mail nevypadá správně. Oprav ho, nebo pole nech prázdné.";
  return { name: text(input.name, CONTACT_LIMITS.name), email, message, page: text(input.page, 300) };
};

