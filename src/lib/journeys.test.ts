import { describe, expect, it } from "vitest";
import { EXIT, buildJourneys, pageKindOf, summarizeJourneys, type JourneyRow } from "./journeys";

const row = (ts: number, type: string, path: string, data?: Record<string, string | number>, visitor = "a"): JourneyRow => ({
  ts,
  day: "2026-12-01",
  visitor,
  type,
  path: `/vyberstredni${path}`,
  data: data ? JSON.stringify(data) : null,
});

describe("pageKindOf", () => {
  it("knows the detailed quiz under its new and old address", () => {
    expect(pageKindOf("/vyberstredni/podrobnytest/")).toBe("detailedQuiz");
    expect(pageKindOf("/vyberstredni/test-pilot/")).toBe("detailedQuiz");
    expect(pageKindOf("/vyberstredni/test/")).toBe("quiz");
    expect(pageKindOf("/vyberstredni/skoly/123/")).toBe("school");
    expect(pageKindOf("/vyberstredni/")).toBe("home");
  });
});

describe("buildJourneys", () => {
  it("orders pages per visit and takes the time on each page from its leave event", () => {
    const journeys = buildJourneys([
      row(3000, "pageview", "/skoly/"),
      row(1000, "pageview", "/"),
      row(2900, "leave", "/", { seconds: 19, scroll: 40 }),
      row(9000, "leave", "/skoly/", { seconds: 60, scroll: 90 }),
      row(5000, "pageview", "/test/", undefined, "b"),
    ]);
    expect(journeys).toHaveLength(2);
    const first = journeys.find((journey) => journey.id.startsWith("a|"));
    expect(first?.pages.map((page) => [page.path, page.seconds])).toEqual([["/vyberstredni/", 19], ["/vyberstredni/skoly/", 60]]);
  });

  it("records detailed-quiz steps with their time, also when the first step arrives before the page view", () => {
    const [journey] = buildJourneys([
      row(990, "detail_step", "/podrobnytest/", { step: "areas", from: "" }),
      row(1000, "pageview", "/podrobnytest/"),
      row(20000, "detail_step", "/podrobnytest/", { step: "rate:cars", from: "areas", fromSeconds: 19 }),
      row(60000, "detail_step", "/podrobnytest/", { step: "results", from: "rate:cars", fromSeconds: 40 }),
      row(60001, "detail_complete", "/podrobnytest/", { tip1: "39-41-L/01 Autotronik" }),
    ]);
    const page = journey?.pages[0];
    expect(page?.steps).toEqual([{ label: "areas", seconds: 19 }, { label: "rate:cars", seconds: 40 }]);
    expect(page?.actions).toEqual([{ type: "detail_complete", detail: "39-41-L/01 Autotronik" }]);
  });
});

describe("summarizeJourneys", () => {
  it("counts common routes, moves between pages, page times and where the quiz was left", () => {
    const summary = summarizeJourneys(buildJourneys([
      row(1000, "pageview", "/"),
      row(2000, "leave", "/", { seconds: 10 }),
      row(3000, "pageview", "/skoly/1/"),
      row(4000, "leave", "/skoly/1/", { seconds: 30 }),
      row(1000, "pageview", "/", undefined, "b"),
      row(2000, "leave", "/", { seconds: 20 }, "b"),
      row(3000, "pageview", "/skoly/2/", undefined, "b"),
      row(1000, "pageview", "/podrobnytest/", undefined, "c"),
      row(1001, "detail_step", "/podrobnytest/", { step: "areas" }, "c"),
      row(9000, "detail_step", "/podrobnytest/", { step: "rate:cars", fromSeconds: 8 }, "c"),
    ]));
    expect(summary.visits).toBe(3);
    expect(summary.paths[0]).toEqual({ route: ["/vyberstredni/", "school"], visits: 2, seconds: 30 });
    expect(summary.transitions).toContainEqual({ from: "/vyberstredni/", to: "school", visits: 2 });
    expect(summary.transitions).toContainEqual({ from: "school", to: EXIT, visits: 2 });
    expect(summary.pageTimes.find((entry) => entry.path === "/vyberstredni/")).toMatchObject({ views: 2, timed: 2, average: 15, median: 15 });
    expect(summary.quizSteps).toEqual([
      { step: "areas", visits: 1, timed: 1, average: 8, median: 8, left: 0 },
      { step: "rate:cars", visits: 1, timed: 0, average: 0, median: 0, left: 1 },
    ]);
  });
});
