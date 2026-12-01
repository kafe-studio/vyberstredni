/**
 * Open days as calendar events: an iCalendar file (RFC 5545) that Google Calendar, Apple Calendar and Outlook import,
 * and a one-click "add to Google Calendar" link per event. Dates only: the times are rarely published, so the
 * events are all-day and the description tells the student to check the time on the school's website.
 */

export type CalendarSchool = {
  id: string;
  name: string;
  address: string;
  website: string;
  openDays: readonly string[];
  /** The school's own wording when it says more than the dates (times, places, registration). */
  openDaysNote?: string;
  /** Where the dates come from: the national register of school cards, or the school's website. */
  openDaysSource?: string;
};

export type OpenDayEvent = {
  uid: string;
  schoolId: string;
  date: string;
  title: string;
  description: string;
  location: string;
  url: string;
};

const SITE = "https://jaknaskolu.cz/vyberstredni";

export const schoolPageUrl = (id: string) => `${SITE}/skoly/${encodeURIComponent(id)}/`;

const websiteUrl = (website: string) => {
  const raw = website.trim().split(/\s+/)[0] ?? "";
  if (!raw) return "";
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
};

/** Upcoming open days (from `today`, ISO) of the given schools, earliest first. */
export const openDayEvents = (schools: readonly CalendarSchool[], today: string): OpenDayEvent[] =>
  schools
    .flatMap((school) => school.openDays.filter((day) => day >= today).map((date) => {
      const web = websiteUrl(school.website);
      const page = schoolPageUrl(school.id);
      const source = school.openDaysSource === "web" ? "Termín je z webu školy." : "Termín nahlásila škola na Infoabsolvent.cz.";
      const description = [
        `Den otevřených dveří – ${school.name}`,
        school.openDaysNote ? `Škola uvádí: ${school.openDaysNote}` : "",
        school.address ? `Adresa: ${school.address}` : "",
        web ? `Web školy: ${web}` : "",
        `Škola na jaknaskolu.cz: ${page}`,
        "",
        `${source} Čas a případnou registraci ověř na webu školy.`,
      ].filter((line, index, lines) => line !== "" || lines[index - 1] !== "").join("\n");
      return {
        uid: `open-day-${school.id}-${date}@jaknaskolu.cz`,
        schoolId: school.id,
        date,
        title: `Den otevřených dveří: ${school.name}`,
        description,
        location: school.address,
        url: page,
      };
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "cs"));

const compactDate = (iso: string) => iso.replace(/-/g, "");

const nextDay = (iso: string) => {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

/** TEXT value escaping (RFC 5545 3.3.11). */
const escapeText = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines longer than 75 octets continue on the next line after a space (RFC 5545 3.1), never inside a character. */
const fold = (line: string) => {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const length = encoder.encode(character).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (size + length > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += length;
  }
  parts.push(current);
  return parts.join("\r\n ");
};

const stamp = (now: Date) => `${now.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;

/** A complete .ics file with one all-day event per open day. */
export const icsCalendar = (events: readonly OpenDayEvent[], name: string, now = new Date()) => {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//jaknaskolu.cz//Vyber stredni//CS",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:Europe/Prague",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compactDate(event.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(event.date))}`,
      `SUMMARY:${escapeText(event.title)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
      `URL:${event.url}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
};

/** Google Calendar's "create event" page, pre-filled with one open day. */
export const googleCalendarUrl = (event: OpenDayEvent) => {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${compactDate(event.date)}/${compactDate(nextDay(event.date))}`,
    details: event.description,
    location: event.location,
    ctz: "Europe/Prague",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

/** Lets the browser save the calendar as a file. */
export const downloadIcs = (content: string, fileName: string) => {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
