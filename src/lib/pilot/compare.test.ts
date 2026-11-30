import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogPrograms, schools as allSchools, toSchoolSummary } from "../../data/schools";
import { matchedInterests, rankInterests, rankSchools, recommendedPrograms } from "../interest-test";
import { computeTotals, primaryInterest, studyTrack, supportNeed } from "../quiz-questions";
import type { SchoolProgramsById } from "../school-data";
import type { Ratings } from "./activities";
import { recommendPrograms, type TrackPreference } from "./recommend";

/**
 * Old vs. new quiz on the same student profiles: the first five recommended programs of each version.
 * Run with PILOT_REPORT=1 to (re)write docs/pilot-test-zajmu/porovnani.md.
 */

const schools = allSchools.map(toSchoolSummary);
const programsById: SchoolProgramsById = Object.fromEntries(allSchools.map((school) => [school.id, catalogPrograms(school.programs)]));
const activeCodes = new Set(Object.values(programsById).flat().filter((program) => !program.isPhasingOut).map((program) => program.code));
const names = new Map(Object.values(programsById).flat().map((program) => [program.code, program.name]));

type Profile = {
  name: string;
  /** The same student in the old quiz (its single-choice questions). */
  old: Record<string, string>;
  ratings: Ratings;
  track: TrackPreference;
};

const PROFILES: Profile[] = [
  {
    name: "Cestování a jazyky, vaření ne",
    old: { interest: "hospitality", subject: "languages", workplace: "languages", activity: "business", track: "any", support: "none" },
    ratings: { tripPlanning: 3, languages: 3, guiding: 2, cooking: 0, baking: 0 },
    track: "any",
  },
  {
    name: "Opravy aut, výuční list",
    old: { interest: "cars", subject: "practical", workplace: "cars", activity: "cars", track: "vyucni", support: "none" },
    ratings: { carRepair: 3, carElectronics: 2, machineCare: 2, transportPlanning: 0, driving: null },
    track: "vyucni",
  },
  {
    name: "Programování a logika",
    old: { interest: "digital", subject: "science", workplace: "digital", activity: "digital", track: "any", support: "none" },
    ratings: { programming: 3, pcNetworks: 2, mathPhysics: 2, officeWork: 1, visualDigital: 1 },
    track: "any",
  },
  {
    name: "Péče o nemocné, maturita",
    old: { interest: "health", subject: "nature", workplace: "health", activity: "people", track: "maturita", support: "none" },
    ratings: { nursing: 3, socialHelp: 2, labExperiments: 1, kids: 1, massage: null },
    track: "maturita",
  },
  {
    name: "Kreslení a grafika",
    old: { interest: "design", subject: "design", workplace: "design", activity: "design", track: "any", support: "none" },
    ratings: { drawing: 3, visualDigital: 3, productDesign: 2, programming: 1, sewing: 0 },
    track: "any",
  },
  {
    name: "Neví, jakou školu; čte a jazyky",
    old: { interest: "languages", subject: "general", workplace: "languages", activity: "science", track: "any", support: "none" },
    ratings: { reading: 3, languages: 3, mathPhysics: 2, labExperiments: 1, tripPlanning: 1 },
    track: "any",
  },
];

const oldTop = (answers: Record<string, string>) => {
  const totals = computeTotals(answers);
  const primary = primaryInterest(answers);
  const interests = rankInterests(totals, primary);
  const { schools: ranked } = rankSchools({
    schools,
    programsById,
    totals,
    track: studyTrack(answers),
    primaryInterest: primary,
    support: supportNeed(answers),
  });
  // As on the old results page: only programs tied to an interest are listed as recommended programs.
  const fitting = ranked.map((school) => ({
    ...school,
    programs: school.programs.filter((program) => matchedInterests(program.categories, interests).length > 0),
  }));
  return recommendedPrograms(fitting, 5).map((program) => program.code);
};

const newTop = (profile: Profile) =>
  recommendPrograms({ ratings: profile.ratings, track: profile.track, stage: "zs", availableCodes: activeCodes }).tips.map((tip) => tip.code);

const label = (code: string) => `${names.get(code) ?? code} (${code})`;

describe("old vs. new quiz on the same profiles", () => {
  const rows = PROFILES.map((profile) => ({ profile, before: oldTop(profile.old), after: newTop(profile) }));

  it("fixes the known mismatches of the old version", () => {
    const travel = rows[0];
    const cars = rows[1];
    // The old merged "Vaření, jídlo a cestování" answer pulls food programs into a travel profile.
    expect(travel?.after[0]).toBe("65-42-M/02");
    expect(travel?.after).not.toContain("29-54-H/01");
    expect(cars?.after[0]).toBe("23-68-H/01");
    expect(cars?.after).not.toContain("37-52-H/01");
  });

  it("writes the comparison report on request", () => {
    if (!process.env.PILOT_REPORT) return;
    const lines = [
      "# Test zájmů – porovnání staré a pilotní verze",
      "",
      "Prvních pět doporučených oborů pro stejné profily žáků. Stará verze: současný test (6 otázek s jednou",
      "odpovědí, mapování podle kategorií oboru). Pilot: hodnocení konkrétních činností a mapování na kód oboru.",
      "Vygenerováno testem `src/lib/pilot/compare.test.ts` (`PILOT_REPORT=1 npx vitest run src/lib/pilot/compare.test.ts`).",
      "",
    ];
    for (const { profile, before, after } of rows) {
      lines.push(`## ${profile.name}`, "", "| # | Stará verze | Pilot |", "|---|---|---|");
      for (let index = 0; index < 5; index++) {
        lines.push(`| ${index + 1} | ${before[index] ? label(before[index]) : "–"} | ${after[index] ? label(after[index]) : "–"} |`);
      }
      lines.push("");
    }
    mkdirSync("docs/pilot-test-zajmu", { recursive: true });
    writeFileSync("docs/pilot-test-zajmu/porovnani.md", `${lines.join("\n")}\n`);
    expect(rows).toHaveLength(PROFILES.length);
  });
});
