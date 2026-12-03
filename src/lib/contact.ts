import { env } from "cloudflare:workers";
import type { ContactInput } from "./contact-input";

/**
 * "Napište nám" messages. Every message is stored in D1 (the admin lists them) and the operator gets a notification
 * e-mail through the CONTACT_EMAIL binding, which can only send to the operator's own verified address. A failed
 * e-mail never loses the message: it stays in the admin with emailed = 0.
 */

/** Messages are kept two years at most, like the visit statistics (see /ochrana-udaju/). */
const RETENTION_MS = 731 * 86_400_000;
const SENDER = "formular@jaknaskolu.cz";

let schemaReady: Promise<void> | null = null;

const ensureSchema = (db: D1Database) => {
  schemaReady ??= db
    .prepare(
      `CREATE TABLE IF NOT EXISTS contact_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts INTEGER NOT NULL,
        name TEXT NOT NULL,
        email TEXT,
        message TEXT NOT NULL,
        page TEXT NOT NULL,
        emailed INTEGER NOT NULL DEFAULT 0
      )`,
    )
    .run()
    .then(() => undefined)
    .catch((error: unknown) => {
      schemaReady = null;
      return Promise.reject(error);
    });
  return schemaReady;
};

const notificationText = (input: ContactInput) => [
  `Nová zpráva z formuláře „Napište nám“ na jaknaskolu.cz/vyberstredni`,
  "",
  `Jméno: ${input.name || "(neuvedeno)"}`,
  `E-mail: ${input.email ?? "(neuvedeno – nejde odpovědět)"}`,
  `Stránka: ${input.page || "(neznámá)"}`,
  "",
  input.message,
  "",
  "Všechny zprávy: https://jaknaskolu.cz/vyberstredni/admin/zpravy/",
].join("\n");

/** Stores the message and notifies the operator; resolves to the stored id. */
export const submitContact = async (input: ContactInput) => {
  const db = env.DB;
  await ensureSchema(db);
  const now = Date.now();
  const stored = await db
    .prepare("INSERT INTO contact_messages (ts, name, email, message, page) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id")
    .bind(now, input.name, input.email, input.message, input.page)
    .first<{ id: number }>();
  const id = stored?.id ?? 0;
  try {
    await env.CONTACT_EMAIL.send({
      from: { email: SENDER, name: "Vyber střední – formulář" },
      to: "kacirek.jiri@gmail.com",
      // Replying in Gmail answers the visitor directly.
      ...(input.email ? { replyTo: input.name ? { email: input.email, name: input.name } : input.email } : {}),
      subject: `Napište nám: ${input.name || input.email || "zpráva z webu"}`.slice(0, 200),
      text: notificationText(input),
    });
    await db.prepare("UPDATE contact_messages SET emailed = 1 WHERE id = ?1").bind(id).run();
  } catch (error) {
    console.error("Contact notification e-mail failed", error);
  }
  // Housekeeping, now and then: drop messages past the retention period.
  if (Math.random() < 0.05) {
    await db.prepare("DELETE FROM contact_messages WHERE ts < ?1").bind(now - RETENTION_MS).run();
  }
  return id;
};

export type ContactMessage = ContactInput & { id: number; ts: number; emailed: number };

export const listContactMessages = async (): Promise<ContactMessage[]> => {
  await ensureSchema(env.DB);
  const { results } = await env.DB
    .prepare("SELECT id, ts, name, email, message, page, emailed FROM contact_messages ORDER BY ts DESC LIMIT 500")
    .all<ContactMessage>();
  return results;
};

export const deleteContactMessage = async (id: number) => {
  await ensureSchema(env.DB);
  await env.DB.prepare("DELETE FROM contact_messages WHERE id = ?1").bind(id).run();
};
