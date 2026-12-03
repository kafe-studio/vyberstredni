import { describe, expect, it } from "vitest";
import { CONTACT_LIMITS, parseContact } from "./contact-input";

describe("Napište nám input", () => {
  it("cleans a message and keeps an optional name and e-mail", () => {
    expect(parseContact({ name: "  Jana  ", email: " Jana@Example.CZ ", message: "Ahoj,\r\n  chyba   u školy.", page: "/skoly/x/" })).toEqual({
      name: "Jana",
      email: "jana@example.cz",
      message: "Ahoj,\n chyba u školy.",
      page: "/skoly/x/",
    });
    expect(parseContact({ message: "Díky za web!" })).toEqual({ name: "", email: null, message: "Díky za web!", page: "" });
  });

  it("refuses an empty or too long message and a broken e-mail", () => {
    expect(parseContact({ message: "  " })).toBe("Napiš prosím zprávu.");
    expect(parseContact({ message: "x".repeat(CONTACT_LIMITS.message + 1) })).toMatch(/moc dlouhá/);
    expect(parseContact({ message: "Ahoj, mám dotaz.", email: "neni-email" })).toMatch(/E-mail/);
    expect(parseContact(null)).toMatch(/přečíst/);
  });

  it("recognises a bot by the hidden field", () => {
    expect(parseContact({ message: "Buy now", website: "https://spam.example" })).toBe("bot");
  });
});
