import { describe, expect, it } from "vitest";
import { answerText, checkAnswer, createRandom, formatNumber, parseFraction, type Exercise } from "./core";
import { CZECH_BANKS } from "./czech";
import { MATH_GENERATORS, type Level } from "./math";
import { accuracy, emptyProgress, parseProgress, recordAnswer, streak, topicLevel } from "./progress";
import { buildRound, TOPICS } from "./topics";

const LEVELS: readonly Level[] = [1, 2, 3];

describe("answers", () => {
  it("reads numbers the way pupils write them", () => {
    expect(parseFraction("3/4")).toEqual({ num: 3, den: 4 });
    expect(parseFraction("−2")).toEqual({ num: -2, den: 1 });
    expect(parseFraction("0,25")).toEqual({ num: 25, den: 100 });
    expect(parseFraction("1 500")).toEqual({ num: 1500, den: 1 });
    expect(parseFraction("abc")).toBeUndefined();
    expect(formatNumber(1500.5)).toBe("1 500,5");
  });

  it("checks numbers, units, reduced fractions, texts and choices", () => {
    expect(checkAnswer({ kind: "number", value: "0.5" }, "1/2").correct).toBe(true);
    expect(checkAnswer({ kind: "number", value: "12", unit: "cm" }, "12 cm").correct).toBe(true);
    expect(checkAnswer({ kind: "number", value: "12", unit: "cm" }, "13").correct).toBe(false);
    const unreduced = checkAnswer({ kind: "number", value: "1/2", reduced: true }, "2/4");
    expect(unreduced.correct).toBe(false);
    expect(unreduced.note).toContain("zkrať");
    expect(checkAnswer({ kind: "text", accepted: ["Praha"] }, " praha. ").correct).toBe(true);
    expect(checkAnswer({ kind: "text", accepted: ["Praha"] }, "").correct).toBe(false);
    expect(checkAnswer({ kind: "choice", options: ["a", "b"], correct: "b" }, "b").correct).toBe(true);
    expect(checkAnswer({ kind: "choice", options: ["a", "b"], correct: "b" }, "a").correct).toBe(false);
  });

  it("repeats the same tasks for the same seed", () => {
    const first = createRandom(42);
    const second = createRandom(42);
    expect(Array.from({ length: 5 }, () => first.int(1, 100))).toEqual(Array.from({ length: 5 }, () => second.int(1, 100)));
  });
});

const checkExercise = (exercise: Omit<Exercise, "topic">) => {
  expect(exercise.id).not.toBe("");
  expect(exercise.prompt.trim()).not.toBe("");
  expect(exercise.steps.length).toBeGreaterThan(0);
  for (const step of exercise.steps) expect(step.trim()).not.toBe("");
  expect(exercise.prompt).not.toMatch(/NaN|undefined|Infinity/);
  expect(exercise.steps.join(" ")).not.toMatch(/NaN|undefined|Infinity/);
  const { answer } = exercise;
  if (answer.kind === "choice") {
    expect(answer.options).toContain(answer.correct);
    expect(new Set(answer.options).size).toBe(answer.options.length);
  }
  // The answer we show as right must itself be accepted.
  expect(checkAnswer(answer, answerText(answer)).correct, `${exercise.prompt} → ${answerText(answer)}`).toBe(true);
};

describe("maths generators", () => {
  for (const [topic, generator] of Object.entries(MATH_GENERATORS)) {
    it(`${topic} gives solvable tasks at every level`, () => {
      for (const level of LEVELS) {
        const random = createRandom(level * 1000 + topic.length);
        for (let index = 0; index < 300; index += 1) checkExercise(generator(random, level));
      }
    });
  }
});

describe("Czech banks", () => {
  it("have valid items with unique ids", () => {
    const ids = new Set<string>();
    for (const [topic, items] of Object.entries(CZECH_BANKS)) {
      expect(items.length, topic).toBeGreaterThanOrEqual(10);
      for (const item of items) {
        expect(item.topic).toBe(topic);
        expect(ids.has(item.id), item.id).toBe(false);
        ids.add(item.id);
        checkExercise(item);
      }
    }
  });
});

describe("topics", () => {
  it("every topic has exercises and a round has no repeats", () => {
    for (const topic of TOPICS) {
      for (const level of LEVELS) {
        for (let seed = 1; seed <= 40; seed += 1) {
        const round = buildRound(topic.id, level, seed);
        expect(round.length, topic.id).toBe(10);
        expect(new Set(round.map((exercise) => exercise.id)).size).toBe(round.length);
        for (const exercise of round) expect(exercise.topic).toBe(topic.id);
        }
      }
    }
  });

  it("covers every generator and bank", () => {
    const ids = TOPICS.map((topic) => topic.id).sort();
    expect(ids).toEqual([...Object.keys(MATH_GENERATORS), ...Object.keys(CZECH_BANKS)].sort());
  });
});

describe("progress", () => {
  const exercise: Exercise = { id: "x1", topic: "zlomky", prompt: "1/2 + 1/2", answer: { kind: "number", value: "1" }, steps: ["1"] };

  it("counts answers, logs and clears mistakes", () => {
    let progress = recordAnswer(emptyProgress(), exercise, false, "2", "2026-12-25", 1);
    expect(progress.topics.zlomky).toEqual({ answered: 1, correct: 0, recent: [false] });
    expect(progress.mistakes).toHaveLength(1);
    progress = recordAnswer(progress, exercise, true, "1", "2026-12-25", 2);
    expect(progress.mistakes).toHaveLength(0);
    expect(progress.days["2026-12-25"]).toBe(2);
    expect(accuracy(progress.topics.zlomky)).toBe(0.5);
  });

  it("counts the streak across months and keeps it until today's first answer", () => {
    let progress = emptyProgress();
    for (const day of ["2026-11-29", "2026-11-30", "2026-12-01"]) progress = recordAnswer(progress, exercise, true, "1", day, 0);
    expect(streak(progress, "2026-12-01")).toBe(3);
    expect(streak(progress, "2026-12-02")).toBe(3);
    expect(streak(progress, "2026-12-03")).toBe(0);
  });

  it("raises the level once most recent answers are right", () => {
    expect(topicLevel(undefined)).toBe(1);
    expect(topicLevel({ answered: 12, correct: 10, recent: Array.from({ length: 12 }, (_, i) => i < 10) })).toBe(2);
    expect(topicLevel({ answered: 30, correct: 29, recent: Array.from({ length: 20 }, (_, i) => i < 19) })).toBe(3);
  });

  it("survives broken storage", () => {
    expect(parseProgress("{nope")).toEqual(emptyProgress());
    expect(parseProgress(JSON.stringify({ version: 2 }))).toEqual(emptyProgress());
    const stored = recordAnswer(emptyProgress(), exercise, false, "2", "2026-12-25", 1);
    expect(parseProgress(JSON.stringify(stored))).toEqual(stored);
  });
});
