import { distanceKm, type SchoolProgramsById, type SchoolStatsById, type SchoolSummary } from "../school-data";
import { compareSchools, type SortableSchool, type SortKey } from "../school-sort";
import { isPlacementInstitution, type SupportType } from "../special-needs";
import { matchesEnding, type Ending } from "./recommend";
import { matchingSpecializations } from "./specializations";

export type { Ending };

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
  /** The school's specializations of the program that fit the student (see ProgramFit.specializations). */
  specializations: string[];
};

/** Per program code: specializations that fit the student, and whether a school must have one to be offered. */
export type SpecializationWish = { names: readonly string[]; required: boolean };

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
  specializationWishes?: Readonly<Record<string, SpecializationWish>>;
};

export type OfferResult = { offers: Offer[]; withoutLocation: number };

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
  specializationWishes = {},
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
      if (rank === undefined || program.isPhasingOut || seen.has(program.code) || !matchesEnding(program.code, ending)) continue;
      const wish = specializationWishes[program.code];
      const specializations = matchingSpecializations(program.specializations, wish?.names ?? []);
      // A program recommended only for a specialization is not worth a trip to a school without it.
      if (wish?.required && specializations.length === 0) continue;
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
        specializations,
      });
    }
  }

  // Within a program, schools with a fitting specialization come first, then the nearest.
  offers.sort((left, right) =>
    left.rank - right.rank ||
    Number(right.specializations.length > 0) - Number(left.specializations.length > 0) ||
    (left.distanceKm ?? Number.POSITIVE_INFINITY) - (right.distanceKm ?? Number.POSITIVE_INFINITY) ||
    left.school.name.localeCompare(right.school.name, "cs"));
  return { offers, withoutLocation };
};

/** One recommended program at a school, as listed on the school's card. */
export type SchoolOfferProgram = Pick<Offer, "code" | "programName" | "rank" | "admitted" | "specializations">;

/** A school with all its recommended programs: the result cards show one school once, like the quick quiz. */
export type SchoolOffers = {
  school: SchoolSummary;
  distanceKm: number | null;
  /** Best (lowest) program rank at this school. */
  rank: number;
  programs: SchoolOfferProgram[];
  support: SupportCheck[];
};

/**
 * Groups offers by school, keeping the offers' order: a school sits where its best program first appears, and its
 * programs follow the program ranking.
 */
export const groupOffersBySchool = (offers: readonly Offer[]): SchoolOffers[] => {
  const groups = new Map<string, SchoolOffers>();
  for (const offer of offers) {
    const program = {
      code: offer.code,
      programName: offer.programName,
      rank: offer.rank,
      admitted: offer.admitted,
      specializations: offer.specializations,
    };
    const group = groups.get(offer.school.id);
    if (group) {
      group.programs.push(program);
      group.rank = Math.min(group.rank, offer.rank);
    } else {
      groups.set(offer.school.id, { school: offer.school, distanceKm: offer.distanceKm, rank: offer.rank, programs: [program], support: offer.support });
    }
  }
  for (const group of groups.values()) group.programs.sort((left, right) => left.rank - right.rank);
  return [...groups.values()];
};

/** The sorts offered on the result list, the same as in the quick quiz. */
export const OFFER_SORTS: readonly SortKey[] = ["match", "distance", "maturita", "easiest", "popular"];

/** Sorting fields of a school card (the shared catalog sorting); a better program rank counts as a better match. */
export const sortableSchool = (group: SchoolOffers, statsById: Readonly<SchoolStatsById>, tipCount: number): SortableSchool => ({
  name: group.school.name,
  capacity: group.school.capacity,
  interestScore: tipCount - group.rank,
  distanceKm: group.distanceKm,
  stats: statsById[group.school.id] ?? null,
});

/** "match" keeps the program order; the other sorts work as in the catalog (no value last, ties by distance, name). */
export const sortSchoolOffers = (
  groups: readonly SchoolOffers[],
  key: SortKey,
  statsById: Readonly<SchoolStatsById>,
  tipCount: number,
): SchoolOffers[] => {
  if (key === "match") return [...groups];
  const compare = compareSchools(key);
  return [...groups].sort((left, right) => compare(sortableSchool(left, statsById, tipCount), sortableSchool(right, statsById, tipCount)));
};
