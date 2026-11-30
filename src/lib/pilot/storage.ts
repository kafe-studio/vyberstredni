import { AREAS, isActivityId, isRating, type Ratings } from "./activities";
import type { SortKey } from "../school-sort";
import { isSupportNeed, OFFER_SORTS, type Ending, type SupportNeed } from "./offers";
import type { Stage, TrackPreference } from "./recommend";
import { SKILL_TASKS, type CermatPoints } from "./skills";

/** Pilot quiz state, kept in this browser only (separate from the public quiz). */
const STORAGE_KEY = "vyberstredni-quiz-pilot";

export type PilotHome = { label: string; latitude: number; longitude: number; region: string; town: string };

export type PilotState = {
  areas: string[];
  ratings: Ratings;
  track: TrackPreference;
  stage: Stage;
  /** Activities asked as follow-up questions (kept so going back shows the same ones). */
  refine: string[];
  /** "skipped" = the whole task block was skipped. */
  skillsMode: "pending" | "doing" | "skipped";
  skills: Record<string, string | null>;
  cermat: CermatPoints;
  needs: SupportNeed[];
  home: PilotHome | null;
  maxDistance: string;
  ending: Ending;
  onlyVerifiedSupport: boolean;
  /** Order of the school list (one of OFFER_SORTS). */
  sort: SortKey;
  completed: boolean;
};

export const emptyPilotState = (): PilotState => ({
  areas: [],
  ratings: {},
  track: "any",
  stage: "zs",
  refine: [],
  skillsMode: "pending",
  skills: {},
  cermat: { czech: null, math: null },
  needs: [],
  home: null,
  maxDistance: "",
  ending: "all",
  onlyVerifiedSupport: false,
  sort: "match",
  completed: false,
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const TRACKS: readonly TrackPreference[] = ["general", "maturita", "vyucni", "any"];
const ENDINGS: readonly Ending[] = ["all", "maturita", "vyucni"];
const points = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 50 ? value : null);

export const loadPilotState = (): PilotState | null => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!isRecord(parsed)) return null;
    const state = emptyPilotState();
    const areaIds = new Set(AREAS.map((area) => area.id));
    if (Array.isArray(parsed.areas)) state.areas = parsed.areas.filter((id): id is string => typeof id === "string" && areaIds.has(id));
    if (isRecord(parsed.ratings)) {
      for (const [activity, rating] of Object.entries(parsed.ratings)) {
        if (isActivityId(activity) && (rating === null || isRating(rating))) state.ratings[activity] = rating;
      }
    }
    const track = TRACKS.find((item) => item === parsed.track);
    if (track) state.track = track;
    if (parsed.stage === "vyucen") state.stage = "vyucen";
    if (Array.isArray(parsed.refine)) state.refine = parsed.refine.filter((id): id is string => typeof id === "string" && isActivityId(id));
    if (parsed.skillsMode === "doing" || parsed.skillsMode === "skipped") state.skillsMode = parsed.skillsMode;
    if (isRecord(parsed.skills)) {
      for (const task of SKILL_TASKS) {
        const answer = parsed.skills[task.id];
        if (answer === null || (typeof answer === "string" && task.options.some((option) => option.value === answer))) {
          state.skills[task.id] = answer;
        }
      }
    }
    if (isRecord(parsed.cermat)) state.cermat = { czech: points(parsed.cermat.czech), math: points(parsed.cermat.math) };
    if (Array.isArray(parsed.needs)) state.needs = parsed.needs.filter((need): need is SupportNeed => typeof need === "string" && isSupportNeed(need));
    if (isRecord(parsed.home)) {
      const { label, latitude, longitude, region, town } = parsed.home;
      if (typeof label === "string" && typeof latitude === "number" && typeof longitude === "number") {
        state.home = { label, latitude, longitude, region: typeof region === "string" ? region : "", town: typeof town === "string" ? town : "" };
      }
    }
    if (typeof parsed.maxDistance === "string") state.maxDistance = parsed.maxDistance;
    const ending = ENDINGS.find((item) => item === parsed.ending);
    if (ending) state.ending = ending;
    state.onlyVerifiedSupport = parsed.onlyVerifiedSupport === true;
    const sort = OFFER_SORTS.find((item) => item === parsed.sort);
    if (sort) state.sort = sort;
    state.completed = parsed.completed === true;
    return state;
  } catch {
    return null;
  }
};

export const savePilotState = (state: PilotState) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the pilot simply starts over on reload.
  }
};

export const clearPilotState = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
};
