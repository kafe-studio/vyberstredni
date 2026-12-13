import { icon } from "./icons";
/** Open days, admission details and social profiles of a school, from src/data/school-extras.json. */

export type ExamKind = "oral" | "written" | "talent" | "practical";
export type SocialNetwork = "facebook" | "instagram" | "youtube" | "tiktok";

export type AdmissionInfo = {
  /** "ČJ a M" when the unified entrance exam is part of the admission, null when the card does not say. */
  unifiedExam: string | null;
  /** The school's own exams on top of the unified one. */
  exams: ExamKind[];
  /** "Jiná kritéria přijímání" as the school reported them; null when the card has no such row. */
  criteria: string[] | null;
};

export type OpenDays = {
  text: string;
  dates: string[];
  /** "web" when the dates come from the school's own website (its card announced none still to come). */
  source?: string;
  /** The page on the school's website where the dates were found. */
  url?: string;
};

export type SchoolExtras = {
  redIzo: string;
  openDays: OpenDays | null;
  admissions: Record<string, AdmissionInfo>;
  social: Partial<Record<SocialNetwork, string>>;
  /** Program code → the school's own specializations (ŠVP / zaměření) from its Infoabsolvent card. */
  specializations: Record<string, string[]>;
};

export type SchoolExtrasSource = {
  fetchedAt: string;
  sources: {
    infoabsolvent: { label: string; url: string; cardUrl: string };
    /** CERMAT's published admission offers: the specializations schools opened, merged into `specializations`. */
    cermatOffers: { label: string; url: string };
    /** The schools' own program pages: specializations named there, merged into `specializations` too. */
    schoolWebsites: { label: string };
  };
  schools: Record<string, SchoolExtras>;
};

/** The JSON file as TypeScript infers it from an import: enum-like fields are plain strings. */
export type SchoolExtrasJson = Omit<SchoolExtrasSource, "schools"> & {
  schools: Record<string, {
    redIzo: string;
    openDays: OpenDays | null;
    admissions: Record<string, { unifiedExam: string | null; exams: string[]; criteria: string[] | null }>;
    social: Record<string, string>;
    specializations?: Record<string, string[]>;
  }>;
};

const EXAM_KINDS: readonly ExamKind[] = ["oral", "written", "talent", "practical"];
export const SOCIAL_NETWORKS: readonly SocialNetwork[] = ["facebook", "instagram", "youtube", "tiktok"];

const isExamKind = (value: string): value is ExamKind => (EXAM_KINDS as readonly string[]).includes(value);
const isSocialNetwork = (value: string): value is SocialNetwork => (SOCIAL_NETWORKS as readonly string[]).includes(value);

export const extrasSourceFrom = (json: SchoolExtrasJson): SchoolExtrasSource => ({
  ...json,
  schools: Object.fromEntries(Object.entries(json.schools).map(([id, school]) => [id, {
    ...school,
    admissions: Object.fromEntries(Object.entries(school.admissions).map(([code, admission]) => [
      code,
      { ...admission, exams: admission.exams.filter(isExamKind) },
    ])),
    social: Object.fromEntries(Object.entries(school.social).filter(([network]) => isSocialNetwork(network))),
    specializations: school.specializations ?? {},
  }])),
});

const comparable = (value: string) =>
  value.toLocaleLowerCase("cs").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();

/**
 * The specializations worth showing for a program: a ŠVP named just like the program ("Gymnázium" in 79-41-K/41)
 * adds nothing, so only the others are kept.
 */
export const programSpecializations = (extras: Pick<SchoolExtras, "specializations"> | undefined, code: string, programName: string) =>
  (extras?.specializations[code] ?? []).filter((name) => comparable(name) !== comparable(programName));

/** One specialization of a program with the schools that offer it. */
export type SpecializationSchools = { name: string; schoolIds: string[] };

/**
 * A program's specializations across the given schools, most common first: names differing only in case, accents
 * or dashes are one specialization (the first spelling is kept).
 */
export const specializationsAcrossSchools = (
  extrasById: Readonly<Record<string, Pick<SchoolExtras, "specializations">>>,
  code: string,
  programName: string,
  schoolIds: Iterable<string>,
): SpecializationSchools[] => {
  const byKey = new Map<string, SpecializationSchools>();
  for (const schoolId of schoolIds) {
    for (const name of programSpecializations(extrasById[schoolId], code, programName)) {
      const key = comparable(name);
      const entry = byKey.get(key) ?? { name, schoolIds: [] };
      byKey.set(key, entry);
      if (!entry.schoolIds.includes(schoolId)) entry.schoolIds.push(schoolId);
    }
  }
  return [...byKey.values()].sort((left, right) => right.schoolIds.length - left.schoolIds.length || left.name.localeCompare(right.name, "cs"));
};

export const socialLabels: Record<SocialNetwork, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
};

const examLabels: Record<ExamKind, string> = {
  oral: "ústní",
  written: "písemná",
  talent: "talentová",
  practical: "praktická",
};

/**
 * Criteria wording schools use for what is on the report card: grades ("body za prospěch", "průměr do 2,8",
 * "bez špatných známek") and the conduct mark ("známka z chování").
 */
const GRADES = /prospěch|vysvědčen|znám(?:k|e)|klasifikac|průměr|chování/i;

/**
 * Whether the school counts the report card in the admission for this program:
 * "counted" when one of its criteria is about grades, "not-counted" when it lists other criteria but none about grades,
 * "unknown" when it reported no other criteria at all.
 */
export type GradesRule = "counted" | "not-counted" | "unknown";

export const gradesRule = (admission: AdmissionInfo | undefined): GradesRule => {
  if (!admission?.criteria) return "unknown";
  return admission.criteria.some((criterion) => GRADES.test(criterion)) ? "counted" : "not-counted";
};

export const gradesLabels: Record<GradesRule, string> = {
  counted: "Vysvědčení se započítává",
  "not-counted": "Vysvědčení se nezapočítává",
  unknown: "Jestli se počítá vysvědčení, škola neuvedla",
};

/** "ČJ a M" -> "čeština a matematika"; other wordings are shown as the card has them. */
const unifiedExamText = (value: string) =>
  value.replace(/ČJ/g, "čeština").replace(/(^|\s)M(?=\s|,|$)/g, "$1matematika");

/** Plain-language lines about the admission of one program. */
export const admissionLines = (admission: AdmissionInfo | undefined): string[] => {
  if (!admission) return [];
  const lines: string[] = [];
  if (admission.unifiedExam && !/nekoná/i.test(admission.unifiedExam)) {
    lines.push(`Jednotná přijímací zkouška: ${unifiedExamText(admission.unifiedExam)}`);
  } else if (admission.unifiedExam) {
    lines.push("Jednotná přijímací zkouška se nekoná");
  }
  if (admission.exams.length) {
    const kinds = admission.exams.map((kind) => examLabels[kind]);
    lines.push(`Vlastní zkouška školy: ${kinds.join(", ")}`);
  }
  if (admission.criteria?.length) {
    lines.push(`Další kritéria: ${admission.criteria.join(", ")}`);
  }
  return lines;
};

/**
 * The school's own wording when it says more than the dates ("viz web školy", times, a registration link);
 * null when the text is only the dates shown in the list.
 */
export const openDaysNote = (openDays: OpenDays | null): string | null => {
  if (!openDays) return null;
  const rest = openDays.text.replace(/\d{1,2}\.\s*\d{1,2}\.\s*\d{4}/g, "").replace(/[\s,;.–-]+/g, "");
  return /\p{L}{3,}|\d/u.test(rest) ? openDays.text : null;
};

/** Open days from `today` (ISO date) on. */
export const upcomingOpenDays = (openDays: OpenDays | null, today: string) =>
  (openDays?.dates ?? []).filter((day) => day >= today);

/** "2027-01-15" -> "pá 15. 1. 2027", or "pá 15. 1." without the year. */
export const formatOpenDay = (isoDate: string, withYear = true) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const weekday = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("cs-CZ", { weekday: "short", timeZone: "UTC" });
  return withYear ? `${weekday} ${day}. ${month}. ${year}` : `${weekday} ${day}. ${month}.`;
};

/** Today in the visitor's time zone as an ISO date, to compare with open days. */
export const localToday = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

/** Card chip with the next open day, "" when none is announced from today on. */
export const openDayChipHtml = (dates: readonly string[], today: string) => {
  const next = dates.find((day) => day >= today);
  return next
    ? `<span class="rounded-full bg-sun/40 px-2.5 py-1 font-semibold text-ink">${icon("calendar")} Den otevřených dveří: ${formatOpenDay(next, false)}</span>`
    : "";
};

/** Where the law says how report cards may count (school act § 60i, in force from 1. 9. 2026). */
export const ADMISSION_LAW_URL = "https://www.zakonyprolidi.cz/cs/2004-561#p60i";
