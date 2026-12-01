import { describe, expect, it } from "vitest";
import { googleCalendarUrl, icsCalendar, openDayEvents, type CalendarSchool } from "./calendar";

const school: CalendarSchool = {
  id: "600012345",
  name: "Střední průmyslová škola, Praha 1, Na Příkopě 16",
  address: "Na Příkopě 16, 110 00 Praha 1",
  website: "www.spspraha.cz",
  openDays: ["2026-11-20", "2026-12-03", "2027-01-16"],
  openDaysNote: "3.12.2026 od 15 do 18 h; 16.1.2027, registrace na webu",
};

describe("openDayEvents", () => {
  it("keeps upcoming days only and describes the school with its website and jaknaskolu page", () => {
    const events = openDayEvents([school], "2026-12-01");
    expect(events.map((event) => event.date)).toEqual(["2026-12-03", "2027-01-16"]);
    const [first] = events;
    expect(first?.title).toBe("Den otevřených dveří: Střední průmyslová škola, Praha 1, Na Příkopě 16");
    expect(first?.description).toContain("Web školy: https://www.spspraha.cz");
    expect(first?.description).toContain("Škola na jaknaskolu.cz: https://jaknaskolu.cz/vyberstredni/skoly/600012345/");
    expect(first?.description).toContain("Škola uvádí: 3.12.2026 od 15 do 18 h");
    expect(first?.uid).toBe("open-day-600012345-2026-12-03@jaknaskolu.cz");
  });

  it("sorts several schools by date", () => {
    const other = { ...school, id: "2", name: "Gymnázium", openDays: ["2026-12-02"], openDaysNote: undefined };
    expect(openDayEvents([school, other], "2026-12-01").map((event) => event.date)).toEqual(["2026-12-02", "2026-12-03", "2027-01-16"]);
  });
});

describe("icsCalendar", () => {
  const ics = icsCalendar(openDayEvents([school], "2026-12-01"), "Dny otevřených dveří", new Date("2026-12-01T10:00:00Z"));

  it("writes all-day events with an exclusive end date and CRLF lines", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261203\r\nDTEND;VALUE=DATE:20261204");
    expect(ics).toContain("DTSTAMP:20261201T100000Z");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("escapes commas, semicolons and new lines and folds long lines within 75 octets", () => {
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("SUMMARY:Den otevřených dveří: Střední průmyslová škola\\, Praha 1\\, Na Příkopě 16");
    expect(unfolded).toContain("od 15 do 18 h\\; 16.1.2027\\, registrace na webu\\n");
    const encoder = new TextEncoder();
    for (const line of ics.split("\r\n")) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("googleCalendarUrl", () => {
  it("prefills an all-day event", () => {
    const [event] = openDayEvents([school], "2026-12-01");
    if (!event) throw new Error("no event");
    const url = new URL(googleCalendarUrl(event));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20261203/20261204");
    expect(url.searchParams.get("location")).toBe("Na Příkopě 16, 110 00 Praha 1");
    expect(url.searchParams.get("details")).toContain("https://jaknaskolu.cz/vyberstredni/skoly/600012345/");
  });
});
