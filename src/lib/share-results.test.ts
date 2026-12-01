import { describe, expect, it } from "vitest";
import { decodePilotShare, emptyPilotState, encodePilotShare } from "./pilot/storage";
import { decodeQuickAnswers, encodeQuickAnswers, shareUrl } from "./share-results";

describe("sharing a quick quiz result", () => {
  const answers = { interest: "cars", subject: "practical", workplace: "cars", activity: "cars", track: "vyucni", support: "physical" };

  it("round-trips the answers but never carries the support answer", () => {
    const encoded = encodeQuickAnswers(answers);
    expect(encoded).not.toContain("support");
    expect(encoded).not.toContain("physical");
    expect(decodeQuickAnswers(encoded)).toEqual({ ...answers, support: "none" });
  });

  it("rejects broken, incomplete or tampered links", () => {
    expect(decodeQuickAnswers("")).toBeNull();
    expect(decodeQuickAnswers("interest.cars")).toBeNull();
    expect(decodeQuickAnswers(encodeQuickAnswers({ ...answers, interest: "nonsense" }))).toBeNull();
    expect(decodeQuickAnswers(`${encodeQuickAnswers(answers)}~support.visual`)).toBeNull();
  });

  it("puts the result into one parameter of the page address and drops the rest", () => {
    const link = shareUrl("interest.cars~track.any", "https://jaknaskolu.cz/vyberstredni/test/?zajem=cars#x");
    expect(link).toBe("https://jaknaskolu.cz/vyberstredni/test/?vysledek=interest.cars~track.any");
    const url = new URL(link);
    expect(url.searchParams.get("vysledek")).toBe("interest.cars~track.any");
    expect([...url.searchParams.keys()]).toEqual(["vysledek"]);
    expect(url.hash).toBe("");
  });
});

describe("sharing a detailed quiz result", () => {
  const state = {
    ...emptyPilotState(),
    areas: ["cars", "machines"],
    ratings: { carRepair: 3, carElectronics: 2, driving: null, metalwork: 0 } as const,
    track: "vyucni" as const,
    stage: "vyucen" as const,
    refine: ["machineCare"],
    ending: "vyucni" as const,
    needs: ["physical" as const],
    home: { label: "Praha 1", latitude: 50.08, longitude: 14.42, region: "Praha", town: "Praha 1" },
    cermat: { czech: 30, math: 20 },
    skills: { reading1: "b" },
    skillsMode: "doing" as const,
    completed: true,
  };

  it("round-trips the answers as a finished quiz", () => {
    const shared = decodePilotShare(encodePilotShare(state));
    expect(shared?.areas).toEqual(state.areas);
    expect(shared?.ratings).toEqual(state.ratings);
    expect(shared?.track).toBe("vyucni");
    expect(shared?.stage).toBe("vyucen");
    expect(shared?.refine).toEqual(["machineCare"]);
    expect(shared?.ending).toBe("vyucni");
    expect(shared?.completed).toBe(true);
  });

  it("leaves out home, support needs, task answers and CERMAT points", () => {
    const encoded = encodePilotShare(state);
    expect(encoded).not.toMatch(/Praha|50\.08|physical|reading1|30/);
    const shared = decodePilotShare(encoded);
    expect(shared?.home).toBeNull();
    expect(shared?.needs).toEqual([]);
    expect(shared?.skills).toEqual({});
    expect(shared?.cermat).toEqual({ czech: null, math: null });
  });

  it("rejects a link without any rating and ignores unknown values", () => {
    expect(decodePilotShare("a.cars~t.any")).toBeNull();
    expect(decodePilotShare("r.drivingx")).toBeNull();
    expect(decodePilotShare("r.carRepair3.hacking3.metalwork9")?.ratings).toEqual({ carRepair: 3 });
  });
});
