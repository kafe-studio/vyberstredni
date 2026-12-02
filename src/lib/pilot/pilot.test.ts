import { describe, expect, it } from "vitest";
import { catalogPrograms, schools as allSchools, toSchoolSummary } from "../../data/schools";
import type { SchoolProgramsById } from "../school-data";
import { ACTIVITIES, ACTIVITY_IDS, AREAS, areaOfActivity, type Ratings } from "./activities";
import { buildOffers, groupOffersBySchool, sortSchoolOffers, type SupportNeed } from "./offers";
import { FOLLOW_UP_GROUPS, PROGRAM_PROFILES, programSourceUrl } from "./program-activities";
import {
  endingAlternatives,
  endingLabel,
  followUpOptions,
  isFollowUpStudy,
  matchesEnding,
  MAX_TIPS,
  programFit,
  programPriority,
  programSkillUse,
  recommendPrograms,
  refinementActivities,
  tipReason,
  type RecommendInput,
} from "./recommend";
import { SKILL_AREAS, SKILL_TASKS, skillResults } from "./skills";

const schools = allSchools.map(toSchoolSummary);
const programsById: SchoolProgramsById = Object.fromEntries(allSchools.map((school) => [school.id, catalogPrograms(school.programs)]));
const activeCodes = new Set(Object.values(programsById).flat().filter((program) => !program.isPhasingOut).map((program) => program.code));

const run = (ratings: Ratings, overrides: Partial<RecommendInput> = {}) =>
  recommendPrograms({ ratings, track: "any", stage: "zs", availableCodes: activeCodes, ...overrides });
const tipCodes = (ratings: Ratings, overrides: Partial<RecommendInput> = {}) => run(ratings, overrides).tips.map((tip) => tip.code);

const CUKRAR = "29-54-H/01";
const PEKAR = "29-53-H/01";
const REZNIK = "29-56-H/01";
const CESTOVNI_RUCH = "65-42-M/02";
const AUTOMECHANIK = "23-68-H/01";
const AUTOELEKTRIKAR = "26-57-H/01";
const ZELEZNICAR = "37-52-H/01";
const LODNIK = "23-65-H/02";
const IT = "18-20-M/01";
const AUTOTRONIK = "39-41-L/01";
const AUTOTRONIK_NASTAVBA = "39-41-L/51";

describe("activity catalog and mapping", () => {
  it("puts every activity into exactly one area", () => {
    for (const activity of ACTIVITY_IDS) {
      expect(AREAS.filter((area) => area.activities.includes(activity))).toHaveLength(1);
      expect(areaOfActivity(activity)).toBeDefined();
      expect(ACTIVITIES[activity].id).toBe(activity);
    }
  });

  it("maps only programs that exist in the catalog, with valid and distinct activities", () => {
    for (const [code, profile] of Object.entries(PROGRAM_PROFILES)) {
      expect(activeCodes.has(code), code).toBe(true);
      expect(profile.main.length, code).toBeGreaterThan(0);
      expect(profile.main.filter((activity) => profile.extra.includes(activity)), code).toEqual([]);
      for (const activity of [...profile.main, ...profile.extra]) expect(ACTIVITY_IDS, code).toContain(activity);
      expect(profile.sample.length, code).toBeGreaterThan(20);
      expect(programSourceUrl(code, profile.source)).toMatch(/^https:\/\//);
    }
    expect(programSourceUrl(CESTOVNI_RUCH, "infoabsolvent")).toBe("https://www.infoabsolvent.cz/Obory/KartaOboru/6542M02");
  });

  it("has 12 tasks, three per skill area, each with its correct answer among the options", () => {
    expect(SKILL_TASKS).toHaveLength(12);
    for (const area of SKILL_AREAS) expect(SKILL_TASKS.filter((task) => task.area === area)).toHaveLength(3);
    for (const task of SKILL_TASKS) {
      expect(task.options.map((option) => option.value)).toContain(task.correct);
      expect(task.explanation.length).toBeGreaterThan(20);
    }
  });
});

describe("travel and languages without cooking", () => {
  const travel: Ratings = { tripPlanning: 3, languages: 3, guiding: 2, cooking: 0 };

  it("recommends Cestovní ruch first", () => {
    expect(tipCodes(travel)[0]).toBe(CESTOVNI_RUCH);
  });

  it("never lifts Cukrář, Pekař or Řezník–uzenář into the tips just for travelling", () => {
    for (const ratings of [travel, { tripPlanning: 3, languages: 3 } satisfies Ratings]) {
      const codes = tipCodes(ratings);
      expect(codes).not.toContain(CUKRAR);
      expect(codes).not.toContain(PEKAR);
      expect(codes).not.toContain(REZNIK);
    }
  });

  it("explains the tip with the student's own answers", () => {
    const tip = run(travel).tips[0];
    expect(tip && tipReason(tip)).toMatch(/plánování výletů/);
    expect(tip && tipReason(tip)).toMatch(/cizí jazyky/);
  });
});

describe("car repair with a preference for the výuční list", () => {
  const cars: Ratings = { carRepair: 3, carElectronics: 2, machineCare: 2, transportPlanning: 0, driving: null };

  it("ranks Mechanik opravář motorových vozidel first and keeps Autoelektrikář among the tips", () => {
    const codes = tipCodes(cars, { track: "vyucni" });
    expect(codes[0]).toBe(AUTOMECHANIK);
    expect(codes).toContain(AUTOELEKTRIKAR);
  });

  it("does not show Železničář or Lodník just because they share the transport field", () => {
    for (const track of ["vyucni", "any"] as const) {
      const codes = tipCodes(cars, { track });
      expect(codes).not.toContain(ZELEZNICAR);
      expect(codes).not.toContain(LODNIK);
    }
  });

  it("follows the answers: liking car electronics more puts Autoelektrikář ahead of Mechanik opravář", () => {
    const electronicsFan: Ratings = { carRepair: 2, carElectronics: 3, electronics: 3, transportPlanning: 0 };
    const codes = tipCodes(electronicsFan, { track: "vyucni" });
    expect(codes.indexOf(AUTOELEKTRIKAR)).toBeLessThan(codes.indexOf(AUTOMECHANIK));
  });
});

describe("programming, bug hunting and a weaker table task", () => {
  const programmer: Ratings = { programming: 3, pcNetworks: 2, mathPhysics: 2, officeWork: 1 };
  const skills = {
    "logic-1": "a",
    "logic-2": "c",
    "logic-3": "b",
    "math-1": "a",
    "math-2": "b",
    "math-3": "b",
  };

  it("supports Informační technologie", () => {
    expect(tipCodes(programmer)[0]).toBe(IT);
  });

  it("gives practice feedback for data work and keeps the program in the result", () => {
    const results = skillResults(skills);
    expect(results.find((result) => result.area === "logic")?.level).toBe("strong");
    expect(results.find((result) => result.area === "math")?.level).toBe("practice");
    expect(programSkillUse(IT).math).toBeDefined();
    // The task block is not an input of the ranking at all: the same answers give the same tips.
    expect(tipCodes(programmer)).toContain(IT);
  });
});

describe("special support", () => {
  const profile: Ratings = { carRepair: 3, carElectronics: 2, metalwork: 2, machineCare: 2 };
  const tips = tipCodes(profile);
  const home = { latitude: 50.08, longitude: 14.43 };
  const offersFor = (needs: SupportNeed[]) =>
    buildOffers({ tipCodes: tips, schools, programsById, admissions: {}, home, needs }).offers;

  it("does not change the order of programs (support is no input of the ranking)", () => {
    expect(tips.length).toBeGreaterThan(0);
    expect(tipCodes(profile)).toEqual(tips);
  });

  it("keeps the order of the offers; ticking a need only labels them, it never moves special schools first", () => {
    const plain = offersFor([]).map((offer) => `${offer.school.id}|${offer.code}`);
    for (const needs of [["barrierFree"], ["physical"], ["visual", "svp"]] satisfies SupportNeed[][]) {
      const withNeeds = offersFor(needs);
      const common = withNeeds.map((offer) => `${offer.school.id}|${offer.code}`).filter((key) => plain.includes(key));
      expect(common).toEqual(plain.filter((key) => common.includes(key)));
      expect(withNeeds[0]?.school.support ?? null).toBe(null);
    }
  });

  it("marks barrier-free access as unverified (it is not in the register)", () => {
    const offer = offersFor(["barrierFree"])[0];
    expect(offer?.support).toEqual([{ need: "barrierFree", verified: false }]);
  });
});

describe("school cards like the quick quiz", () => {
  const tips = tipCodes({ carRepair: 3, carElectronics: 2, metalwork: 2, machineCare: 2 });
  const home = { latitude: 50.08, longitude: 14.43 };
  const offers = buildOffers({ tipCodes: tips, schools, programsById, admissions: {}, home }).offers;
  const groups = groupOffersBySchool(offers);

  it("shows each school once with all its recommended programs, best program first", () => {
    expect(new Set(groups.map((group) => group.school.id)).size).toBe(groups.length);
    expect(groups.flatMap((group) => group.programs)).toHaveLength(offers.length);
    expect(groups.some((group) => group.programs.length > 1)).toBe(true);
    for (const group of groups) {
      expect(group.rank).toBe(group.programs[0]?.rank);
      expect(group.programs.map((program) => program.rank)).toEqual([...group.programs.map((program) => program.rank)].sort((a, b) => a - b));
    }
  });

  it("keeps the program order for the match sort and orders by distance or CERMAT figures otherwise", () => {
    expect(sortSchoolOffers(groups, "match", {}, tips.length)).toEqual(groups);
    const byDistance = sortSchoolOffers(groups, "distance", {}, tips.length).map((group) => group.distanceKm ?? Infinity);
    expect(byDistance).toEqual([...byDistance].sort((a, b) => a - b));
    const [first, second] = groups;
    if (!first || !second) throw new Error("expected at least two schools");
    const stats = {
      [first.school.id]: { maturita: 60, applicationsPerPlace: 1.2, percentile: null },
      [second.school.id]: { maturita: 90, applicationsPerPlace: 3.5, percentile: null },
    };
    expect(sortSchoolOffers(groups, "maturita", stats, tips.length).slice(0, 2).map((group) => group.school.id)).toEqual([second.school.id, first.school.id]);
    expect(sortSchoolOffers(groups, "popular", stats, tips.length)[0]?.school.id).toBe(second.school.id);
    expect(sortSchoolOffers(groups, "easiest", stats, tips.length)[0]?.school.id).toBe(first.school.id);
  });
});

describe("ninth graders and follow-up studies", () => {
  it("never offers a nástavba as a direct choice after basic school", () => {
    const profiles: Ratings[] = [
      { carRepair: 3, carElectronics: 3, electronics: 2 },
      { cooking: 3, serving: 3, money: 2 },
      { selling: 3, money: 3 },
      { building: 3, technicalDrawing: 3 },
    ];
    for (const ratings of profiles) {
      for (const track of ["any", "maturita", "vyucni", "general"] as const) {
        const { tips, partial } = run(ratings, { track });
        expect([...tips, ...partial].filter((fit) => isFollowUpStudy(fit.code))).toEqual([]);
      }
    }
  });

  it("treats Autotronik 39-41-L/01 as an option after basic school and 39-41-L/51 as study after the výuční list", () => {
    expect(tipCodes({ carRepair: 3, carElectronics: 3, electronics: 2 }, { track: "maturita" })).toContain(AUTOTRONIK);
    expect(endingLabel(AUTOTRONIK)).toBe("maturita s odborným výcvikem");
    expect(endingLabel(AUTOTRONIK_NASTAVBA)).toBe("maturita – nástavba po vyučení");
    expect(followUpOptions(AUTOMECHANIK)).toContain(AUTOTRONIK_NASTAVBA);
    expect(tipCodes({ carRepair: 3, carElectronics: 3 }, { stage: "vyucen" })).toEqual([AUTOTRONIK_NASTAVBA]);
  });

  it("offers a nástavba only after apprenticeships of its own field, not for a shared generic activity", () => {
    const TISKAR = "34-52-H/01";
    const CHEMIK = "28-52-H/01";
    const CHEMIK_OPERATOR_NASTAVBA = "28-42-L/51";
    const MECHANIZACE_NASTAVBA = "41-45-L/51";
    expect(followUpOptions(CHEMIK)).toContain(CHEMIK_OPERATOR_NASTAVBA);
    expect(followUpOptions(TISKAR)).not.toContain(CHEMIK_OPERATOR_NASTAVBA);
    expect(followUpOptions(TISKAR)).not.toContain(MECHANIZACE_NASTAVBA);
    expect(followUpOptions(LODNIK)).not.toContain(CHEMIK_OPERATOR_NASTAVBA);
    expect(followUpOptions("41-55-H/01")).toContain(MECHANIZACE_NASTAVBA);
  });

  it("lists follow-up field groups only for mapped nástavby", () => {
    for (const code of Object.keys(FOLLOW_UP_GROUPS)) {
      expect(isFollowUpStudy(code), code).toBe(true);
      expect(PROGRAM_PROFILES[code], code).toBeDefined();
    }
  });
});

describe("skipping tasks and answering Nevím", () => {
  it("still recommends programs by interests", () => {
    const ratings: Ratings = { animals: 3, plants: 2, labExperiments: null, forestOutdoor: null, kids: null };
    const result = run(ratings);
    expect(result.tips.length).toBeGreaterThan(0);
    expect(skillResults({}).every((item) => item.level === null)).toBe(true);
  });

  it("leaves Nevím out of the averages", () => {
    const profile = PROGRAM_PROFILES[CESTOVNI_RUCH];
    if (!profile) throw new Error("missing profile");
    const withUnknown = programFit(CESTOVNI_RUCH, profile, { tripPlanning: 3, languages: 3, money: null, selling: null });
    expect(withUnknown?.score).toBe(1);
  });

  it("does not favour programs for having more mapped activities", () => {
    const ratings: Ratings = { cooking: 3, baking: 3, serving: 3, selling: 3 };
    const kuchar = PROGRAM_PROFILES["65-51-H/01"];
    const cukrar = PROGRAM_PROFILES[CUKRAR];
    if (!kuchar || !cukrar) throw new Error("missing profile");
    expect(programFit("65-51-H/01", kuchar, ratings)?.score).toBe(1);
    expect(programFit(CUKRAR, cukrar, ratings)?.score).toBe(1);
  });

  it("reports a missing result and offers follow-up questions instead of guessing", () => {
    const thin = run({ carRepair: 3 });
    expect(thin.status).toBe("none");
    const refine = refinementActivities({ ratings: { carRepair: 3 }, track: "any", stage: "zs", availableCodes: activeCodes });
    expect(refine.length).toBeGreaterThan(0);
    expect(refine).not.toContain("carRepair");
  });
});

describe("open paths for undecided students", () => {
  it("keeps gymnázium and lycea among the tips when the student does not know the kind of school", () => {
    const codes = tipCodes({ reading: 3, mathPhysics: 3, languages: 2, labExperiments: 2 });
    expect(codes).toContain("79-41-K/41");
    expect(codes.some((code) => code.startsWith("78-42-M"))).toBe(true);
  });
});

describe("switching the ending to výuční list when the tips end with maturita", () => {
  const computers: Ratings = { programming: 3, pcNetworks: 3, mathPhysics: 2 };
  const input: RecommendInput = { ratings: computers, track: "any", stage: "zs", availableCodes: activeCodes };
  const { tips } = recommendPrograms(input);

  it("starts from tips that all end with maturita", () => {
    expect(tips.length).toBeGreaterThan(0);
    expect(tips.every((tip) => !matchesEnding(tip.code, "vyucni"))).toBe(true);
  });

  it("offers close programs with a výuční list instead, the liked ones first, and schools for them", () => {
    const alternatives = endingAlternatives(input, tips, "vyucni");
    expect(alternatives.length).toBeGreaterThan(0);
    expect(alternatives.length).toBeLessThanOrEqual(MAX_TIPS);
    expect(alternatives.every((item) => matchesEnding(item.code, "vyucni"))).toBe(true);
    expect(alternatives[0]?.fit?.likedCore.length).toBeGreaterThan(0);
    const { offers } = buildOffers({
      tipCodes: [...tips.map((tip) => tip.code), ...alternatives.map((item) => item.code)],
      schools,
      programsById,
      admissions: {},
      ending: "vyucni",
    });
    expect(offers.length).toBeGreaterThan(0);
  });

  it("adds nothing for every ending, or when the tips already fill the list with the chosen ending", () => {
    expect(endingAlternatives(input, tips, "all")).toEqual([]);
    const cars: Ratings = { carRepair: 3, carElectronics: 3, machineCare: 3, metalwork: 3, electronics: 3 };
    const carInput: RecommendInput = { ratings: cars, track: "vyucni", stage: "zs", availableCodes: activeCodes };
    const carTips = recommendPrograms(carInput).tips;
    const matching = carTips.filter((tip) => matchesEnding(tip.code, "vyucni")).length;
    expect(endingAlternatives(carInput, carTips, "vyucni")).toHaveLength(Math.max(0, MAX_TIPS - matching));
  });
});

describe("areas chosen by priority", () => {
  const ratings: Ratings = { programming: 3, pcNetworks: 3, carRepair: 3, carElectronics: 3, machineCare: 2 };
  const ranked = (areaPriority: string[]) => run(ratings, { areaPriority }).tips.map((tip) => programPriority(tip.code, areaPriority));

  it("puts the programs of priority 1 first, then priority 2", () => {
    for (const areaPriority of [["cars", "computers"], ["computers", "cars"]]) {
      const priorities = ranked(areaPriority);
      expect(priorities[0]).toBe(0);
      expect(priorities).toEqual([...priorities].sort((left, right) => left - right));
      expect(priorities).toContain(1);
    }
  });

  it("keeps the same tips in fit order without a priority", () => {
    expect(run(ratings).tips.map((tip) => tip.code)).toEqual(run(ratings, { areaPriority: [] }).tips.map((tip) => tip.code));
  });

  it("rates a program by the best priority among its core areas", () => {
    expect(programPriority(AUTOELEKTRIKAR, ["electro", "cars"])).toBe(0);
    expect(programPriority(AUTOELEKTRIKAR, ["food"])).toBe(1);
  });
});
