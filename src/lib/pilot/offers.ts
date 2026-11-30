import { distanceKm, type SchoolProgramsById, type SchoolSummary } from "../school-data";
import { isPlacementInstitution, type SupportType } from "../special-needs";
import { programLevel } from "./recommend";

/**
 * Concrete offers (school + program) for the recommended programs, built only after the programs are ranked.
 * Order: the program's place among the tips, then distance, then name. Commute, ending and support are separate
 * filters; support never changes the order and never puts special schools first.
 */

/** Concrete needs a student may tick (all optional). Only some can be checked against the data. */
export const SUPPORT_NEEDS = ["barrierFree", "visual", "hearing", "physical", "svp"] as const;
export type SupportNeed = (typeof SUPPORT_NEEDS)[number];

export const supportNeedLabels: Record<SupportNeed, string> = {
  barrierFree: "Bezbariérový přístup",
  visual: "Podpora při zrakovém postižení",
  hearing: "Podpora při sluchovém postižení",
  physical: "Podpora při tělesném postižení",
  svp: "Jiné speciální vzdělávací potřeby (např. asistent pedagoga)",
};

export const isSupportNeed = (value: string): value is SupportNeed => (SUPPORT_NEEDS as readonly string[]).includes(value);

/** The register only tells which schools are meant for a kind of disability; barrier-free access is not in it. */
const VERIFIABLE: Partial<Record<SupportNeed, SupportType>> = {
  visual: "visual",
  hearing: "hearing",
  physical: "physical",
  svp: "svp",
};

/** Payload of /data/program-admissions.json (src/pages/data/program-admissions.json.ts). */
export type ProgramAdmissionsData = {
  /** Admission year of the CERMAT data (1st round). */
  year: number;
  source: string;
  /** schoolId → program codes that admitted at least one applicant in the 1st round of that year. */
  admitted: Record<string, string[]>;
};

export type SupportCheck = { need: SupportNeed; verified: boolean };

export type Ending = "all" | "maturita" | "vyucni";

export type Offer = {
  school: SchoolSummary;
  code: string;
  programName: string;
  /** Index of the program among the tips (0 = best). */
  rank: number;
  /** As the crow flies; null without a home or without the school's coordinates. */
  distanceKm: number | null;
  /** The program admitted students in the last admission round (CERMAT); false = only registered. */
  admitted: boolean;
  support: SupportCheck[];
};

export type OfferInput = {
  tipCodes: readonly string[];
  schools: readonly SchoolSummary[];
  programsById: SchoolProgramsById;
  /** schoolId → program codes with admissions in the last round. */
  admissions: Readonly<Record<string, readonly string[]>>;
  home?: { latitude: number; longitude: number } | null;
  maxDistanceKm?: number | null;
  ending?: Ending;
  needs?: readonly SupportNeed[];
  /** Keep only schools where every ticked need is verified. Off by default: needs only label the offers. */
  onlyVerifiedSupport?: boolean;
};

export type OfferResult = { offers: Offer[]; withoutLocation: number };

const endingMatches = (code: string, ending: Ending) => {
  if (ending === "all") return true;
  const level = programLevel(code);
  return ending === "maturita" ? ["K", "M", "L", "P"].includes(level) : level === "H";
};

export const buildOffers = ({
  tipCodes,
  schools,
  programsById,
  admissions,
  home = null,
  maxDistanceKm = null,
  ending = "all",
  needs = [],
  onlyVerifiedSupport = false,
}: OfferInput): OfferResult => {
  const rankOf = new Map(tipCodes.map((code, index) => [code, index]));
  const offers: Offer[] = [];
  let withoutLocation = 0;

  for (const school of schools) {
    if (isPlacementInstitution(school.name)) continue;
    // A school meant for one kind of disability is offered only to a student who ticked that need (no boost).
    if (school.support !== null && !needs.some((need) => VERIFIABLE[need] === school.support)) continue;
    const support = needs.map((need) => ({ need, verified: VERIFIABLE[need] !== undefined && VERIFIABLE[need] === school.support }));
    if (onlyVerifiedSupport && needs.length > 0 && !support.every((check) => check.verified)) continue;

    const distance = home && school.latitude !== null && school.longitude !== null
      ? distanceKm(home.latitude, home.longitude, school.latitude, school.longitude)
      : null;
    const seen = new Set<string>();
    for (const program of programsById[school.id] ?? []) {
      const rank = rankOf.get(program.code);
      if (rank === undefined || program.isPhasingOut || seen.has(program.code) || !endingMatches(program.code, ending)) continue;
      seen.add(program.code);
      if (maxDistanceKm !== null && home) {
        if (distance === null) {
          withoutLocation += 1;
          continue;
        }
        if (distance > maxDistanceKm) continue;
      }
      offers.push({
        school,
        code: program.code,
        programName: program.name,
        rank,
        distanceKm: distance,
        admitted: admissions[school.id]?.includes(program.code) ?? false,
        support,
      });
    }
  }

  offers.sort((left, right) =>
    left.rank - right.rank ||
    (left.distanceKm ?? Number.POSITIVE_INFINITY) - (right.distanceKm ?? Number.POSITIVE_INFINITY) ||
    left.school.name.localeCompare(right.school.name, "cs"));
  return { offers, withoutLocation };
};
