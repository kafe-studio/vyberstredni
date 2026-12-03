import { describe, expect, it } from "vitest";
import type { CatalogProgram, SchoolProgramsById, SchoolSummary } from "./school-data";
import { bestProgramVariant, emptyTotals, rankSchools } from "./interest-test";
import { specializationActivities, specializationCategories } from "./specialization-interests";
import { buildOffers } from "./pilot/offers";
import { programFitWithSpecializations, recommendPrograms } from "./pilot/recommend";
import { PROGRAM_PROFILES } from "./pilot/program-activities";
import { matchingSpecializations, specializationVariants } from "./pilot/specializations";

const OA = "63-41-M/02";
const IT = "18-20-M/01";

const school = (id: string, name: string, latitude: number): SchoolSummary => ({
  id,
  name,
  region: "Hlavní město Praha",
  town: "Praha",
  district: "Hlavní město Praha",
  type: "střední škola",
  founder: "krajský",
  founderCode: "7",
  capacity: "",
  latitude,
  longitude: 14.4,
  support: null,
  dormitory: null,
  openDays: null,
} as unknown as SchoolSummary);

const program = (code: string, name: string, specializations?: string[]): CatalogProgram => ({
  code,
  name,
  isPhasingOut: false,
  ...(specializations ? { specializations } : {}),
} as unknown as CatalogProgram);

describe("specialization names", () => {
  it("reads what a specialization is about from its name", () => {
    expect(specializationActivities("Kybernetická bezpečnost")).toContain("pcNetworks");
    expect(specializationActivities("Pozemní stavby")).toContain("building");
    expect(specializationActivities("Hra na violoncello")).toEqual(["music"]);
    expect(specializationActivities("Cestovní ruch")).toContain("tripPlanning");
    expect(specializationActivities("Firemní finance")).toContain("money");
  });

  it("treats Czech letters as part of a word", () => {
    // "Užitá" must not contain the word "it", "výchova" not the word "chov".
    expect(specializationActivities("Užitá malba")).not.toContain("pcNetworks");
    expect(specializationActivities("Tělesná výchova a sport")).not.toContain("animals");
    expect(specializationActivities("Skladba")).not.toContain("transportPlanning");
    expect(specializationActivities("Správce informačních technologií")).not.toContain("lawRules");
  });

  it("leaves mottos and titles unrecognised", () => {
    expect(specializationActivities("Per aspera ad astra")).toEqual([]);
    expect(specializationCategories("Škola pro život")).toEqual([]);
  });

  it("maps activities to the quick quiz's categories", () => {
    expect(specializationCategories("Informatika")).toContain("digital");
    expect(specializationCategories("Floristika")).toContain("nature");
  });
});

describe("quick quiz with specializations", () => {
  it("scores a program by its best single specialization", () => {
    const totals = { ...emptyTotals(), digital: 3, business: 1 };
    const variant = bestProgramVariant(["business", "languages"], ["Cestovní ruch", "Informatika"], totals);
    expect(variant.specialization).toBe("Informatika");
    expect(variant.categories).toContain("digital");
    expect(variant.score).toBe(4);
    expect(bestProgramVariant(["business"], undefined, totals).specialization).toBeNull();
  });

  it("recommends an Obchodní akademie with Informatika to a student who likes computers", () => {
    const schools = [school("a", "OA s informatikou", 50), school("b", "OA bez zaměření", 50.01)];
    const programsById: SchoolProgramsById = {
      a: [program(OA, "Obchodní akademie", ["Informatika"])],
      b: [program(OA, "Obchodní akademie")],
    };
    const { schools: ranked } = rankSchools({
      schools,
      programsById,
      totals: { ...emptyTotals(), digital: 4 },
      track: "any",
      primaryInterest: "digital",
    });
    expect(ranked.map((item) => item.id)).toEqual(["a"]);
    expect(ranked[0]?.programs[0]?.specialization).toBe("Informatika");
  });
});

describe("detailed quiz with specializations", () => {
  const programsById: SchoolProgramsById = {
    a: [program(OA, "Obchodní akademie", ["Informatika", "Cestovní ruch"])],
    b: [program(OA, "Obchodní akademie", ["Aplikace IT"])],
    c: [program(OA, "Obchodní akademie")],
  };
  const variants = specializationVariants(programsById);

  it("groups names about the same activities into one variant", () => {
    const it = variants[OA]?.find((variant) => variant.names.includes("Informatika"));
    expect(it?.names).toEqual(["Informatika", "Aplikace IT"]);
    expect(variants[OA]?.length).toBe(2);
  });

  it("needs a liked program activity besides the specialization", () => {
    const profile = PROGRAM_PROFILES[OA];
    if (!profile) throw new Error("missing profile");
    const onlyComputers = programFitWithSpecializations(OA, profile, { programming: 3, pcNetworks: 3, money: 1, officeWork: 1 }, "any", variants[OA]);
    expect(onlyComputers?.qualifies).toBe(false);
    const hatesCore = programFitWithSpecializations(OA, profile, { programming: 3, pcNetworks: 3, officeWork: 2, money: 0 }, "any", variants[OA]);
    expect(hatesCore?.viaSpecialization).toBe(false);
    const withOffice = programFitWithSpecializations(OA, profile, { programming: 3, pcNetworks: 3, officeWork: 2, money: 1 }, "any", variants[OA]);
    expect(withOffice?.qualifies).toBe(true);
    expect(withOffice?.viaSpecialization).toBe(true);
    expect(withOffice?.specializations).toEqual(["Informatika", "Aplikace IT"]);
  });

  it("keeps the program itself when it fits better than any specialization", () => {
    const profile = PROGRAM_PROFILES[OA];
    if (!profile) throw new Error("missing profile");
    const fit = programFitWithSpecializations(OA, profile, { money: 3, officeWork: 3, programming: 2, pcNetworks: 1 }, "any", variants[OA]);
    expect(fit?.viaSpecialization).toBe(false);
    expect(fit?.core).toEqual(profile.main);
    expect(fit?.specializations).toContain("Informatika");
  });

  it("ranks the IT program above an Obchodní akademie with IT", () => {
    const ratings = { programming: 3, pcNetworks: 3, officeWork: 2, money: 1, mathPhysics: 2 } as const;
    const tips = recommendPrograms({ ratings, track: "any", stage: "zs", availableCodes: new Set([OA, IT]), specializationVariants: variants }).tips;
    expect(tips.map((tip) => tip.code)).toEqual([IT, OA]);
  });

  it("offers schools with a fitting specialization first, or only them when the program fits through it", () => {
    const schools = [school("c", "OA bez zaměření", 50), school("a", "OA Informatika", 50.2), school("b", "OA Aplikace IT", 50.3)];
    const wish = { names: ["Informatika", "Aplikace IT"], required: false };
    const home = { latitude: 50, longitude: 14.4 };
    const preferred = buildOffers({ tipCodes: [OA], schools, programsById, admissions: {}, home, specializationWishes: { [OA]: wish } }).offers;
    expect(preferred.map((offer) => offer.school.id)).toEqual(["a", "b", "c"]);
    expect(preferred[0]?.specializations).toEqual(["Informatika"]);
    const required = buildOffers({ tipCodes: [OA], schools, programsById, admissions: {}, home, specializationWishes: { [OA]: { ...wish, required: true } } }).offers;
    expect(required.map((offer) => offer.school.id)).toEqual(["a", "b"]);
  });

  it("matches the school's own names regardless of case", () => {
    expect(matchingSpecializations(["Cestovní ruch", "INFORMATIKA"], ["informatika"])).toEqual(["INFORMATIKA"]);
    expect(matchingSpecializations(undefined, ["Informatika"])).toEqual([]);
  });
});

describe("tips through a specialization", () => {
  it("come after programs that fit on their own", () => {
    const GEODEZIE = "36-46-M/01";
    const programsById: SchoolProgramsById = {
      a: [program(GEODEZIE, "Geodézie a katastr nemovitostí", ["Geoinformatika"])],
      b: [program(IT, "Informační technologie")],
    };
    const ratings = { programming: 3, pcNetworks: 3, visualDigital: 1, officeWork: 2, money: 1 } as const;
    const tips = recommendPrograms({
      ratings,
      track: "any",
      stage: "zs",
      availableCodes: new Set([GEODEZIE, IT]),
      areaPriority: ["computers"],
      specializationVariants: specializationVariants(programsById),
    }).tips;
    expect(tips[0]?.code).toBe(IT);
  });
});
