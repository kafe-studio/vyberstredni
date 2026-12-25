/**
 * Practice progress kept in the browser (no account): per topic answers and a level, days practised (for the streak
 * and today's goal) and a log of missed exercises to try again.
 */
import type { Exercise } from "./core";
import type { Level } from "./math";

export type TopicProgress = { answered: number; correct: number; recent: boolean[] };
export type Mistake = { exercise: Exercise; given: string; at: number };
export type Progress = {
  version: 1;
  topics: Record<string, TopicProgress | undefined>;
  /** Answers per local day ("2026-12-25" → 14). */
  days: Record<string, number | undefined>;
  mistakes: Mistake[];
};

export const STORAGE_KEY = "practice-progress";
export const DAILY_GOAL = 20;
const RECENT = 20;
const MISTAKES = 60;
const DAYS_KEPT = 120;

export const emptyProgress = (): Progress => ({ version: 1, topics: {}, days: {}, mistakes: [] });

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Whatever localStorage holds, turned into valid progress (anything broken starts over). */
export const parseProgress = (raw: string | null): Progress => {
  if (!raw) return emptyProgress();
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 1 || !isRecord(value.topics) || !isRecord(value.days) || !Array.isArray(value.mistakes)) return emptyProgress();
    const topics: Progress["topics"] = {};
    for (const [id, topic] of Object.entries(value.topics)) {
      if (isRecord(topic) && typeof topic.answered === "number" && typeof topic.correct === "number" && Array.isArray(topic.recent)) {
        topics[id] = { answered: topic.answered, correct: topic.correct, recent: topic.recent.filter((item): item is boolean => typeof item === "boolean") };
      }
    }
    const days: Progress["days"] = {};
    for (const [day, count] of Object.entries(value.days)) if (typeof count === "number") days[day] = count;
    const mistakes = value.mistakes.filter(
      (item): item is Mistake => isRecord(item) && isRecord(item.exercise) && typeof item.given === "string" && typeof item.at === "number",
    );
    return { version: 1, topics, days, mistakes };
  } catch {
    return emptyProgress();
  }
};

/** Local date as "YYYY-MM-DD". */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const previousDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return dayKey(new Date(year ?? 2000, (month ?? 1) - 1, (date ?? 1) - 1));
};

export const recordAnswer = (progress: Progress, exercise: Exercise, correct: boolean, given: string, today: string, now: number): Progress => {
  const topic = progress.topics[exercise.topic] ?? { answered: 0, correct: 0, recent: [] };
  const days = { ...progress.days, [today]: (progress.days[today] ?? 0) + 1 };
  const keptDays = Object.keys(days).sort().slice(-DAYS_KEPT);
  const withoutThis = progress.mistakes.filter((mistake) => mistake.exercise.id !== exercise.id);
  return {
    version: 1,
    topics: {
      ...progress.topics,
      [exercise.topic]: { answered: topic.answered + 1, correct: topic.correct + (correct ? 1 : 0), recent: [...topic.recent, correct].slice(-RECENT) },
    },
    days: Object.fromEntries(keptDays.map((day) => [day, days[day]])),
    // A miss goes to the top of the log; a right answer clears that exercise from it.
    mistakes: correct ? withoutThis : [{ exercise, given, at: now }, ...withoutThis].slice(0, MISTAKES),
  };
};

/** Days in a row with practice, ending today (or yesterday, so the streak survives until today's first answer). */
export const streak = (progress: Progress, today: string) => {
  let day = (progress.days[today] ?? 0) > 0 ? today : previousDay(today);
  let count = 0;
  while ((progress.days[day] ?? 0) > 0) {
    count += 1;
    day = previousDay(day);
  }
  return count;
};

/** Share of right answers among the last ones, 0–1 (undefined before any answer). */
export const accuracy = (topic: TopicProgress | undefined) =>
  topic && topic.recent.length ? topic.recent.filter(Boolean).length / topic.recent.length : undefined;

/** The level a topic is practised at: harder numbers once the recent answers are mostly right. */
export const topicLevel = (topic: TopicProgress | undefined): Level => {
  const share = accuracy(topic) ?? 0;
  const answered = topic?.answered ?? 0;
  if (answered >= 25 && share >= 0.85) return 3;
  if (answered >= 10 && share >= 0.7) return 2;
  return 1;
};

export const LEVEL_LABELS: Record<Level, string> = { 1: "Začátečník", 2: "Pokročilý", 3: "Mistr" };
