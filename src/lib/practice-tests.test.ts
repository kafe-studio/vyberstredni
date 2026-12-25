import { describe, expect, it } from "vitest";
import {
  PRACTICE_TESTS,
  answerVariants,
  numberMatches,
  parseNumber,
  practiceTest,
  scoreTask,
  scoreTest,
  taskMaxPoints,
  textMatches,
  wordErrors,
  type Adjustments,
} from "./practice-tests";

const none: Adjustments = { selfPoints: {}, accepted: [] };

describe("practice test keys", () => {
  it("add up to the published maximum of every test", () => {
    const totals = Object.fromEntries(PRACTICE_TESTS.map((test) => [test.slug, test.tasks.reduce((sum, task) => sum + taskMaxPoints(task), 0)]));
    expect(totals).toEqual({ "2026-cestina": 50, "2026-matematika": 50, "2026-anglictina": 80, "2025-cestina": 50, "2025-matematika": 50 });
  });

  it("have unique task and part ids within a test", () => {
    for (const test of PRACTICE_TESTS) {
      const ids = test.tasks.flatMap((task) => ("words" in task ? [task.id] : task.parts.map((part) => part.id)));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("only use answers that are among the options", () => {
    for (const test of PRACTICE_TESTS) {
      for (const task of test.tasks) {
        if ("words" in task) continue;
        for (const part of task.parts) if (part.kind === "choice") expect(part.options).toContain(part.answer);
      }
    }
  });
});

describe("answer matching", () => {
  it("expands optional parts", () => {
    expect(answerVariants("(the) park")).toEqual(["the park", "park"]);
    expect(answerVariants("(na) zahájení, (i) koncert")).toContain("zahájení, koncert");
  });

  it("compares text without case, spaces or a final full stop, but with diacritics", () => {
    expect(textMatches(" Chtěli  bychom. ", ["chtěli bychom"])).toBe(true);
    expect(textMatches("chteli bychom", ["chtěli bychom"])).toBe(false);
    expect(textMatches("PARK", ["(the) park"])).toBe(true);
    expect(textMatches("559000", ["559 000"])).toBe(true);
    expect(textMatches("", ["park"])).toBe(false);
  });

  it("reads Czech numbers and fractions", () => {
    expect(parseNumber("−50")).toBe(-50);
    expect(parseNumber("0,1")).toBe(0.1);
    expect(parseNumber("1 980 cm2")).toBe(1980);
    expect(numberMatches("10/36", "5/18")).toBe(true);
    expect(numberMatches("v 353. kroku", "353")).toBe(true);
    expect(numberMatches("", "5")).toBe(false);
  });

  it("counts missing and wrong words", () => {
    expect(wordErrors("nadvláda, předkrm, nádvoří", ["nadvláda", "podbradek", "nádvoří"])).toEqual({ missing: 1, wrong: 1 });
    expect(wordErrors("objednala jsem; skrývá", ["protagonista", "stejnojmenná", "objednala (jsem)", "skrývá (se)"])).toEqual({ missing: 2, wrong: 0 });
  });
});

describe("scoring", () => {
  const czech = practiceTest("2026-cestina");
  const math = practiceTest("2026-matematika");
  if (!czech || !math) throw new Error("test data missing");
  const task = (test: typeof czech, id: string) => {
    const found = test.tasks.find((item) => item.id === id);
    if (!found) throw new Error(`task ${id} missing`);
    return found;
  };

  it("scores ANO/NE groups by the number of right statements", () => {
    const answers = { "7.1": "NE", "7.2": "ANO", "7.3": "ANO", "7.4": "ANO" };
    expect(scoreTask(task(czech, "7"), answers, none).points).toBe(1);
    expect(scoreTask(task(czech, "7"), { ...answers, "7.4": "NE" }, none).points).toBe(2);
  });

  it("gives the ordering task points only when it is fully right", () => {
    const right = Object.fromEntries([..."DAFBEC"].map((letter, index) => [`14.${index + 1}`, letter]));
    expect(scoreTask(task(czech, "14"), right, none).points).toBe(3);
    expect(scoreTask(task(czech, "14"), { ...right, "14.6": "A" }, none).points).toBe(0);
  });

  it("scores find-the-words tasks by errors, like the key's example", () => {
    expect(scoreTask(task(czech, "15"), { "15": "nadvláda, předkrm, nádvoří" }, none).points).toBe(1);
    expect(scoreTask(task(czech, "18"), { "18": "děcké, neomrzý, objednala, skrývá" }, none).points).toBe(0);
  });

  it("uses the points students give themselves, capped at the maximum", () => {
    const result = scoreTask(task(math, "3"), { "3.1": "5/18" }, { selfPoints: { "3.2": 5 }, accepted: [] });
    expect(result.points).toBe(3);
  });

  it("lets a student accept an answer the key does not list", () => {
    expect(scoreTask(task(math, "1"), { "1": "sto" }, none).points).toBe(0);
    expect(scoreTask(task(math, "1"), { "1": "sto" }, { selfPoints: {}, accepted: ["1"] }).points).toBe(1);
  });

  it("scores a whole test", () => {
    const result = scoreTest(math, { "12": "B", "13": "A", "14": "C" }, none);
    expect(result.points).toBe(4);
    expect(result.maxPoints).toBe(50);
  });
});
