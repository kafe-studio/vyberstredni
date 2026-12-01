/**
 * Visitor journeys rebuilt from the stored events: the order of pages within one visit (one daily visitor hash),
 * how long each page stayed open (its "leave" event) and, on the detailed quiz, how long each quiz step took.
 * Pure functions, so the server can run them over the raw rows and tests can check them.
 */

export type JourneyRow = {
  ts: number;
  day: string;
  visitor: string;
  type: string;
  path: string;
  data: string | null;
  device?: string | null;
  city?: string | null;
  referrer?: string | null;
};

export type PageKind = "home" | "catalog" | "school" | "programs" | "quiz" | "detailedQuiz" | "favorites" | "blog" | "other";

/** Which part of the site a path belongs to (the base path /vyberstredni is optional). */
export const pageKindOf = (path: string): PageKind => {
  const local = path.replace(/^\/vyberstredni/, "") || "/";
  if (/^\/skoly\/[^/]+\/?$/.test(local)) return "school";
  const kinds: Array<[RegExp, PageKind]> = [
    [/^\/?$/, "home"],
    [/^\/skoly\/?$/, "catalog"],
    [/^\/obory\/?/, "programs"],
    [/^\/test(\/|$)/, "quiz"],
    [/^\/(podrobnytest|test-pilot)\/?/, "detailedQuiz"],
    [/^\/oblibene\/?/, "favorites"],
    [/^\/blog\/?/, "blog"],
  ];
  return kinds.find(([pattern]) => pattern.test(local))?.[1] ?? "other";
};

/** Actions shown inside a journey next to the page they happened on. */
const JOURNEY_ACTIONS = new Set([
  "quiz_start", "quiz_complete", "quiz_reset", "detail_start", "detail_complete", "detail_reset",
  "share", "print", "shared_open", "calendar", "search", "directions", "favorite", "outbound", "program_view",
]);

const MAX_SECONDS = 3600;

const parseData = (raw: string | null): Record<string, string | number> => {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string | number] =>
      typeof entry[1] === "string" || typeof entry[1] === "number"));
  } catch {
    return {};
  }
};

const seconds = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_SECONDS ? Math.round(value) : null;

export type JourneyStep = { label: string; seconds: number | null };
export type JourneyAction = { type: string; detail: string };
export type JourneyPage = {
  ts: number;
  path: string;
  kind: PageKind;
  /** Time the page stayed open, from its leave event; null when the visitor closed it without one arriving. */
  seconds: number | null;
  scroll: number | null;
  /** Detailed-quiz steps in the order they were shown, with the time spent on each. */
  steps: JourneyStep[];
  actions: JourneyAction[];
};
export type Journey = {
  id: string;
  day: string;
  start: number;
  end: number;
  device: string | null;
  city: string | null;
  referrer: string | null;
  pages: JourneyPage[];
};

const actionDetail = (type: string, data: Record<string, string | number>) => {
  switch (type) {
    case "search": return String(data.q ?? "");
    case "outbound": return String(data.host ?? "");
    case "program_view": return String(data.program ?? "");
    case "quiz_complete": return String(data.interest ?? "");
    case "detail_complete": return String(data.tip1 ?? "");
    default: return "";
  }
};

/** Events sent on page load can reach the server just before their page view; they wait this long for it. */
const EARLY_EVENT_MS = 10_000;

const applyEvent = (page: JourneyPage, row: JourneyRow) => {
  const data = parseData(row.data);
  if (row.type === "leave") {
    if (page.seconds === null) {
      page.seconds = seconds(data.seconds);
      page.scroll = typeof data.scroll === "number" ? data.scroll : null;
    }
  } else if (row.type === "detail_step") {
    const previous = page.steps.at(-1);
    if (previous && previous.seconds === null) previous.seconds = seconds(data.fromSeconds);
    if (typeof data.step === "string" && data.step !== "results") page.steps.push({ label: data.step, seconds: null });
  } else if (JOURNEY_ACTIONS.has(row.type)) {
    page.actions.push({ type: row.type, detail: actionDetail(row.type, data) });
  }
};

/** Groups rows (any order) into visits, oldest page first. */
export const buildJourneys = (rows: JourneyRow[]): Journey[] => {
  const sorted = [...rows].sort((a, b) => a.ts - b.ts);
  const journeys = new Map<string, Journey>();
  const early = new Map<string, JourneyRow[]>();
  for (const row of sorted) {
    const id = `${row.visitor}|${row.day}`;
    let journey = journeys.get(id);
    if (row.type !== "pageview") {
      // Events belong to the latest page with the same path (client-side navigation keeps them in order).
      const page = journey ? [...journey.pages].reverse().find((item) => item.path === row.path) : undefined;
      if (journey && page) {
        journey.end = Math.max(journey.end, row.ts);
        applyEvent(page, row);
      } else {
        early.set(id, [...(early.get(id) ?? []), row]);
      }
      continue;
    }
    if (!journey) {
      journey = { id, day: row.day, start: row.ts, end: row.ts, device: row.device ?? null, city: row.city ?? null, referrer: row.referrer ?? null, pages: [] };
      journeys.set(id, journey);
    }
    journey.end = Math.max(journey.end, row.ts);
    const page: JourneyPage = { ts: row.ts, path: row.path, kind: pageKindOf(row.path), seconds: null, scroll: null, steps: [], actions: [] };
    journey.pages.push(page);
    const waiting = early.get(id) ?? [];
    const mine = waiting.filter((event) => event.path === row.path && row.ts - event.ts <= EARLY_EVENT_MS);
    if (mine.length) {
      early.set(id, waiting.filter((event) => !mine.includes(event)));
      for (const event of mine) applyEvent(page, event);
    }
  }
  return [...journeys.values()];
};

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};
const average = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

/** Page path that stands for a whole section in the common-path list (every school detail counts as one). */
const routeKey = (page: JourneyPage) => (page.kind === "school" ? "school" : page.path);

export type JourneySummary = {
  /** Most frequent page orders (consecutive repeats of the same page merged), with their average visit length. */
  paths: Array<{ route: string[]; visits: number; seconds: number }>;
  /** Most frequent moves from one page to the next; "(odchod)" marks the last page of a visit. */
  transitions: Array<{ from: string; to: string; visits: number }>;
  /** Time on each page across all visits. */
  pageTimes: Array<{ path: string; views: number; timed: number; average: number; median: number }>;
  /** Detailed quiz: how many visits reached each step and how long it took. */
  quizSteps: Array<{ step: string; visits: number; timed: number; average: number; median: number; left: number }>;
  /** Latest visits in full, newest first. */
  recent: Journey[];
  visits: number;
};

/** Checks the shape of a summary that came back as JSON from the stats API. */
export const isJourneySummary = (value: unknown): value is JourneySummary =>
  typeof value === "object" && value !== null &&
  ["paths", "transitions", "pageTimes", "quizSteps", "recent"].every((key) => Array.isArray(Reflect.get(value, key)));

export const EXIT = "(odchod)";

/** Detailed-quiz step ids ("rate:cars", "skill:grid", …) in the order the quiz shows them. */
const STEP_ORDER = ["areas", "rate", "school", "refine", "skillsIntro", "skill", "extras"];
const stepRank = (step: string) => {
  const rank = STEP_ORDER.indexOf(step.split(":")[0] ?? "");
  return rank < 0 ? STEP_ORDER.length : rank;
};

export const summarizeJourneys = (journeys: Journey[], recentLimit = 80): JourneySummary => {
  const paths = new Map<string, { route: string[]; visits: number; durations: number[] }>();
  const transitions = new Map<string, { from: string; to: string; visits: number }>();
  const pageTimes = new Map<string, { views: number; times: number[] }>();
  const quizSteps = new Map<string, { order: number; visits: number; times: number[]; left: number }>();

  for (const journey of journeys) {
    const route: string[] = [];
    for (const page of journey.pages) {
      const key = routeKey(page);
      if (route.at(-1) !== key) route.push(key);
      const times = pageTimes.get(page.path) ?? { views: 0, times: [] };
      times.views += 1;
      if (page.seconds !== null) times.times.push(page.seconds);
      pageTimes.set(page.path, times);
    }
    const duration = journey.pages.reduce((sum, page) => sum + (page.seconds ?? 0), 0);
    const routeId = route.join(" → ");
    const pathEntry = paths.get(routeId) ?? { route, visits: 0, durations: [] };
    pathEntry.visits += 1;
    pathEntry.durations.push(duration);
    paths.set(routeId, pathEntry);
    [...route, EXIT].forEach((to, index) => {
      const from = route[index - 1];
      if (from === undefined) return;
      const id = `${from}→${to}`;
      const move = transitions.get(id) ?? { from, to, visits: 0 };
      move.visits += 1;
      transitions.set(id, move);
    });

    // Each step counts once per visit; the last step shown on the quiz page is where the visitor stopped.
    const seen = new Set<string>();
    for (const page of journey.pages) {
      page.steps.forEach((step, index) => {
        const entry = quizSteps.get(step.label) ?? { order: quizSteps.size, visits: 0, times: [], left: 0 };
        if (!seen.has(step.label)) {
          entry.visits += 1;
          seen.add(step.label);
        }
        if (step.seconds !== null) entry.times.push(step.seconds);
        const finished = page.actions.some((action) => action.type === "detail_complete");
        if (index === page.steps.length - 1 && !finished) entry.left += 1;
        quizSteps.set(step.label, entry);
      });
    }
  }

  return {
    paths: [...paths.values()]
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 30)
      .map((entry) => ({ route: entry.route, visits: entry.visits, seconds: Math.round(average(entry.durations)) })),
    transitions: [...transitions.values()].sort((a, b) => b.visits - a.visits).slice(0, 40),
    pageTimes: [...pageTimes.entries()]
      .map(([path, entry]) => ({ path, views: entry.views, timed: entry.times.length, average: Math.round(average(entry.times)), median: Math.round(median(entry.times)) }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 50),
    quizSteps: [...quizSteps.entries()]
      .sort((a, b) => stepRank(a[0]) - stepRank(b[0]) || b[1].visits - a[1].visits || a[1].order - b[1].order)
      .map(([step, entry]) => ({ step, visits: entry.visits, timed: entry.times.length, average: Math.round(average(entry.times)), median: Math.round(median(entry.times)), left: entry.left })),
    recent: [...journeys].sort((a, b) => b.start - a.start).slice(0, recentLimit),
    visits: journeys.length,
  };
};
