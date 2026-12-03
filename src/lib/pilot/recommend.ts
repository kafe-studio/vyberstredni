import { ACTIVITIES, ACTIVITY_IDS, areaOfActivity, type ActivityId, type Rating, type Ratings } from "./activities";
import { ACTIVITY_SKILL_USE, FOLLOW_UP_GROUPS, PROGRAM_PROFILES, type ProgramProfile } from "./program-activities";
import type { SkillArea } from "./skills";

/**
 * Pilot recommendation: programs are matched by the activities they really teach (program-activities.ts).
 * Defaults for the pilot, to be tuned after testing with students:
 *  - weights: core activity 2, extra activity 1,
 *  - score: weighted average of the answered activities (0–1); unanswered and "Nevím" do not count, so a program
 *    with many mapped activities is not favoured just for having them,
 *  - a main tip needs at least two different liked activities ("Spíš ano" or "Moc"), at least one of them core,
 *    and a score of at least 0.5,
 *  - tips are ordered by the share of core activities the student likes, then by how much they like that core and
 *    how many core activities they confirmed, then by the score.
 * Special support never enters this module: it only filters and labels schools later.
 */

export const MAIN_WEIGHT = 2;
export const EXTRA_WEIGHT = 1;
export const LIKED_FROM: Rating = 2;
export const MIN_TIP_SCORE = 0.5;
export const MIN_LIKED_ACTIVITIES = 2;
export const MAX_TIPS = 5;

/** Where the student is now: in 8th/9th grade of a basic school, or already holding a výuční list. */
export type Stage = "zs" | "vyucen";
/** Preferred kind of school; "any" keeps every path open, including gymnázium and lycea. */
export type TrackPreference = "general" | "maturita" | "vyucni" | "any";

export const programLevel = (code: string) => /^\d{2}-\d{2}-([A-Z])/.exec(code)?.[1] ?? "";
/** Follow-up study for apprentices (nástavba), e.g. Autotronik 39-41-L/51. */
export const isFollowUpStudy = (code: string) => /-L\/5\d+$/.test(code);
const isLyceum = (code: string) => code.startsWith("78-42-M");
/** 6- and 8-year gymnázia start in 7th or 5th grade. */
const isLongGymnasium = (code: string) => /-K\/[68]\d+$/.test(code);

/** Programs a student can enter now: after basic school no nástavby, with a výuční list only nástavby. */
export const isOpenForStage = (code: string, stage: Stage) => {
  const level = programLevel(code);
  if (stage === "vyucen") return isFollowUpStudy(code);
  if (isFollowUpStudy(code) || isLongGymnasium(code)) return false;
  return ["K", "M", "L", "P", "H"].includes(level);
};

export const matchesTrackPreference = (code: string, track: TrackPreference) => {
  const level = programLevel(code);
  if (track === "any") return true;
  if (track === "general") return level === "K" || isLyceum(code);
  if (track === "maturita") return ["M", "L", "P"].includes(level);
  return level === "H";
};

/** The "Zakončení" filter of the offers: every program, only maturita (incl. absolutorium), only výuční list. */
export type Ending = "all" | "maturita" | "vyucni";

export const matchesEnding = (code: string, ending: Ending) => {
  if (ending === "all") return true;
  const level = programLevel(code);
  return ending === "maturita" ? ["K", "M", "L", "P"].includes(level) : level === "H";
};

/** How the program ends, in plain words. */
export const endingLabel = (code: string) => {
  const level = programLevel(code);
  if (level === "K") return "maturita (gymnázium)";
  if (isLyceum(code)) return "maturita (lyceum)";
  if (level === "L") return isFollowUpStudy(code) ? "maturita – nástavba po vyučení" : "maturita s odborným výcvikem";
  if (level === "M") return "maturita";
  if (level === "P") return "absolutorium (konzervatoř)";
  if (level === "H") return "výuční list";
  return "";
};

export type ProgramFit = {
  code: string;
  score: number;
  /** Total weight of the answered mapped activities. */
  answeredWeight: number;
  /** Liked activities, core ones first, then by rating. */
  liked: ActivityId[];
  likedCore: ActivityId[];
  /** Share of the program's core activities the student likes (unanswered core counts as not confirmed). */
  coreShare: number;
  /** Average rating of the answered core activities (0–1): how much the student likes what the program is about. */
  coreScore: number;
  qualifies: boolean;
  matchesTrack: boolean;
  /** Core activities of the profile behind this fit: the program's own, or those of a specialization variant. */
  core: ActivityId[];
  /**
   * Schools' specializations of this program that serve an activity the student likes, best first (e.g.
   * "Informatika" of an Obchodní akademie for a student who likes programming). Offers prefer schools with them.
   */
  specializations: string[];
  /** The program fits only through such a specialization: offers then list only schools that have one. */
  viaSpecialization: boolean;
};

/**
 * Specializations of one program across schools, grouped by what they are about (specialization-interests.ts):
 * "Informatika" and "Aplikace IT" of an Obchodní akademie are one variant with the activities programming and networks.
 */
export type SpecializationVariant = { names: readonly string[]; activities: readonly ActivityId[] };
export type SpecializationVariants = Readonly<Record<string, readonly SpecializationVariant[]>>;

const ratingOf = (ratings: Ratings, activity: ActivityId): Rating | null => {
  const value = ratings[activity];
  return value === undefined ? null : value;
};

/** Fit of one mapped program; null when none of its activities was answered on the scale. */
export const programFit = (
  code: string,
  profile: ProgramProfile,
  ratings: Ratings,
  track: TrackPreference = "any",
): ProgramFit | null => {
  let weighted = 0;
  let answeredWeight = 0;
  let coreSum = 0;
  let coreAnswered = 0;
  const liked: Array<{ activity: ActivityId; rating: Rating; core: boolean }> = [];
  const visit = (activity: ActivityId, weight: number, core: boolean) => {
    const rating = ratingOf(ratings, activity);
    if (rating === null) return;
    weighted += weight * (rating / 3);
    answeredWeight += weight;
    if (core) {
      coreSum += rating / 3;
      coreAnswered += 1;
    }
    if (rating >= LIKED_FROM) liked.push({ activity, rating, core });
  };
  profile.main.forEach((activity) => visit(activity, MAIN_WEIGHT, true));
  profile.extra.forEach((activity) => visit(activity, EXTRA_WEIGHT, false));
  if (answeredWeight === 0) return null;

  const score = weighted / answeredWeight;
  const sortedLiked = liked
    .sort((left, right) => Number(right.core) - Number(left.core) || right.rating - left.rating)
    .map((item) => item.activity);
  const likedCore = liked.filter((item) => item.core).map((item) => item.activity);
  return {
    code,
    score,
    answeredWeight,
    liked: sortedLiked,
    likedCore,
    coreShare: likedCore.length / profile.main.length,
    coreScore: coreAnswered > 0 ? coreSum / coreAnswered : 0,
    qualifies: new Set(sortedLiked).size >= MIN_LIKED_ACTIVITIES && likedCore.length >= 1 && score >= MIN_TIP_SCORE,
    matchesTrack: matchesTrackPreference(code, track),
    core: [...profile.main],
    specializations: [],
    viaSpecialization: false,
  };
};

/**
 * Fit of a program with the schools' specializations: each variant is the program with the specialization's
 * activities as its core and the program's own activities as extra, so it still needs two liked activities (the
 * specialization alone is not enough). The best of the program and its variants counts; a variant only wins when
 * it fits better. Every variant serving a liked activity is listed, so offers can prefer schools that have it.
 */
export const programFitWithSpecializations = (
  code: string,
  profile: ProgramProfile,
  ratings: Ratings,
  track: TrackPreference = "any",
  variants: readonly SpecializationVariant[] = [],
): ProgramFit | null => {
  const base = programFit(code, profile, ratings, track);
  const own = new Set<ActivityId>([...profile.main, ...profile.extra]);
  const variantFits: Array<{ fit: ProgramFit; variant: SpecializationVariant }> = [];
  const isLiked = (activity: ActivityId) => {
    const rating = ratings[activity];
    return typeof rating === "number" && rating >= LIKED_FROM;
  };
  // The program stays the program: a student who rated its core "Vůbec" is not sent there for a specialization.
  if (profile.main.some((activity) => ratings[activity] === 0)) return base;
  for (const variant of variants) {
    if (variant.activities.every((activity) => profile.main.includes(activity))) continue;
    // Something of the program itself must appeal too, not only the specialization.
    if (![...own].some((activity) => !variant.activities.includes(activity) && isLiked(activity))) continue;
    const fit = programFit(code, {
      ...profile,
      main: variant.activities,
      extra: [...own].filter((activity) => !variant.activities.includes(activity)),
    }, ratings, track);
    if (fit) variantFits.push({ fit, variant });
  }
  const serving = variantFits
    .filter(({ variant, fit }) => fit.likedCore.length > 0 && variant.activities.some(isLiked))
    .sort((left, right) => Number(right.fit.qualifies) - Number(left.fit.qualifies) || byFit(left.fit, right.fit));
  const better = (left: ProgramFit, right: ProgramFit) => Number(right.qualifies) - Number(left.qualifies) || byFit(left, right);
  const candidates = [...(base ? [base] : []), ...serving.map(({ fit }) => fit)].sort(better);
  const chosen = candidates[0];
  if (!chosen) return base;
  return {
    ...chosen,
    specializations: serving.flatMap(({ variant }) => variant.names),
    viaSpecialization: chosen !== base && !(base?.qualifies ?? false),
  };
};

export type RecommendationStatus =
  /** Enough answers, clear tips. */
  | "ok"
  /** Many programs fit about equally; refining would help. */
  | "ambiguous"
  /** Tips exist but rest on few answers. */
  | "thin"
  /** No program reached a main tip. */
  | "none";

export type ProgramRecommendation = {
  tips: ProgramFit[];
  /** Programs with a liked core activity that did not make it to a main tip (shown as "Možná tě zaujme i"). */
  partial: ProgramFit[];
  status: RecommendationStatus;
  /** Activities answered on the scale (not "Nevím"). */
  answeredCount: number;
};

export type RecommendInput = {
  ratings: Ratings;
  track: TrackPreference;
  stage: Stage;
  /** Mapped programs to consider; defaults to the whole pilot mapping. Pass the catalog's codes to skip closed ones. */
  availableCodes?: ReadonlySet<string>;
  /** Chosen areas in the order of priority (first = priority 1); empty or missing = no priority. */
  areaPriority?: readonly string[];
  /** Specializations the schools offer, per program code; without them only the programs themselves count. */
  specializationVariants?: SpecializationVariants;
};

const AMBIGUITY_GAP = 0.1;
const THIN_ANSWERS = 4;

/**
 * Programs whose whole core the student confirmed come first, then the average. Without the first key a program
 * with an unanswered core activity would win just because its average rests on fewer, stronger answers.
 */
const byFit = (left: ProgramFit, right: ProgramFit) =>
  right.coreShare - left.coreShare ||
  right.coreScore - left.coreScore ||
  right.likedCore.length - left.likedCore.length ||
  right.score - left.score ||
  right.liked.length - left.liked.length ||
  left.code.localeCompare(right.code);

/**
 * Priority of a program: the best (lowest) priority among the areas of its core activities. Programs whose core lies
 * outside the chosen areas come after all of them.
 */
export const programPriority = (
  code: string,
  areaPriority: readonly string[] = [],
  core: readonly ActivityId[] = PROGRAM_PROFILES[code]?.main ?? [],
) => {
  let best = areaPriority.length;
  for (const activity of core) {
    const index = areaPriority.indexOf(areaOfActivity(activity)?.id ?? "");
    if (index !== -1 && index < best) best = index;
  }
  return best;
};

/**
 * Ranks the mapped programs. The study track orders the tips first (preferred kind first, it hides nothing), then the
 * priority of the areas: each chosen area gets a place for its best program, in the order of priority, and the free
 * places go to the best remaining fits. Within one priority the fit decides.
 */
export const recommendPrograms = ({
  ratings,
  track,
  stage,
  availableCodes,
  areaPriority = [],
  specializationVariants = {},
}: RecommendInput): ProgramRecommendation => {
  const fits = Object.entries(PROGRAM_PROFILES)
    .filter(([code]) => isOpenForStage(code, stage) && (!availableCodes || availableCodes.has(code)))
    .map(([code, profile]) => programFitWithSpecializations(code, profile, ratings, track, specializationVariants[code]))
    .filter((fit): fit is ProgramFit => fit !== null);

  const byTrack = (left: ProgramFit, right: ProgramFit) =>
    track === "any" ? 0 : Number(right.matchesTrack) - Number(left.matchesTrack);
  const priority = (fit: ProgramFit) => programPriority(fit.code, areaPriority, fit.core);
  // A program that fits on its own comes before one that fits only through some schools' specialization: the
  // specialization variant's average rests on fewer answers, so it would otherwise beat the real thing.
  const bySpecialization = (left: ProgramFit, right: ProgramFit) => Number(left.viaSpecialization) - Number(right.viaSpecialization);
  const qualified = fits
    .filter((fit) => fit.qualifies)
    .sort((left, right) => byTrack(left, right) || bySpecialization(left, right) || byFit(left, right));

  const picked = new Set<ProgramFit>();
  areaPriority.forEach((_, index) => {
    const best = qualified.find((fit) => !picked.has(fit) && priority(fit) === index);
    if (best && picked.size < MAX_TIPS) picked.add(best);
  });
  for (const fit of qualified) if (picked.size < MAX_TIPS) picked.add(fit);
  const tips = [...picked].sort((left, right) =>
    byTrack(left, right) || priority(left) - priority(right) || bySpecialization(left, right) || byFit(left, right));

  const tipCodes = new Set(tips.map((tip) => tip.code));
  const partial = fits
    .filter((fit) => !tipCodes.has(fit.code) && fit.likedCore.length > 0 && fit.score >= MIN_TIP_SCORE / 2)
    .sort((left, right) => priority(left) - priority(right) || byFit(left, right))
    .slice(0, MAX_TIPS);

  const answeredCount = ACTIVITY_IDS.filter((activity) => typeof ratings[activity] === "number").length;
  const best = qualified[0]?.score ?? 0;
  const nearBest = qualified.filter((fit) => best - fit.score <= AMBIGUITY_GAP).length;
  const status: RecommendationStatus = tips.length === 0
    ? "none"
    : answeredCount < THIN_ANSWERS
      ? "thin"
      : nearBest > MAX_TIPS
        ? "ambiguous"
        : "ok";
  return { tips, partial, status, answeredCount };
};

/**
 * Follow-up questions: activities not asked yet that tell the leading candidates apart. An activity mapped to every
 * candidate (or to none) does not help and is skipped; "Nevím" answers are not asked again.
 */
export const refinementActivities = (input: RecommendInput, limit = 4): ActivityId[] => {
  const { ratings, stage, availableCodes } = input;
  const candidates = Object.entries(PROGRAM_PROFILES)
    .filter(([code]) => isOpenForStage(code, stage) && (!availableCodes || availableCodes.has(code)))
    .map(([code, profile]) => ({ profile, fit: programFit(code, profile, ratings, input.track) }))
    .filter((item): item is { profile: ProgramProfile; fit: ProgramFit } => item.fit !== null && item.fit.likedCore.length > 0)
    .sort((left, right) => byFit(left.fit, right.fit))
    .slice(0, 10);
  if (candidates.length < 2) return [];

  const weight = new Map<ActivityId, number>();
  const presence = new Map<ActivityId, number>();
  for (const { profile } of candidates) {
    const add = (activity: ActivityId, value: number) => {
      if (ratings[activity] !== undefined) return;
      weight.set(activity, (weight.get(activity) ?? 0) + value);
      presence.set(activity, (presence.get(activity) ?? 0) + 1);
    };
    profile.main.forEach((activity) => add(activity, MAIN_WEIGHT));
    profile.extra.forEach((activity) => add(activity, EXTRA_WEIGHT));
  }
  return [...weight.entries()]
    .filter(([activity]) => (presence.get(activity) ?? 0) < candidates.length)
    .sort((left, right) => right[1] - left[1] || ACTIVITY_IDS.indexOf(left[0]) - ACTIVITY_IDS.indexOf(right[0]))
    .slice(0, limit)
    .map(([activity]) => activity);
};

/**
 * "Baví tě: plánování výletů, cizí jazyky." – the reason for a tip, from the student's own answers. Commas, not "a":
 * the activity names themselves contain "a" ("peníze a rozpočty").
 */
export const tipReason = (fit: ProgramFit) => {
  const names = fit.liked.slice(0, 3).map((activity) => ACTIVITIES[activity].short);
  return names.length ? `Baví tě: ${names.join(", ")}.` : "";
};

/** A program offered in place of tips that do not end the chosen way. */
export type EndingAlternative = {
  code: string;
  /** Null when the student answered none of the program's activities (it is only related to a tip). */
  fit: ProgramFit | null;
  /** The best tip sharing a core activity with this program, e.g. Telekomunikace → Elektromechanik. */
  relatedTip: string | null;
};

/**
 * Close programs with the chosen ending, so the "Zakončení" filter never leaves the student with nothing: when fewer
 * than MAX_TIPS tips end that way, the free places go to programs of that ending whose core activities the student
 * likes, or which share a core activity with a tip (the same field number alone is not enough: Klempíř is no
 * alternative to Strojírenství for a student who likes CAD and maths). Main-tip fits first, then other liked core,
 * each by the priority of its areas, then programs related to a better tip; core activities the student rated low rule a program out.
 */
export const endingAlternatives = (input: RecommendInput, tips: readonly ProgramFit[], ending: Ending): EndingAlternative[] => {
  if (ending === "all") return [];
  const free = MAX_TIPS - tips.filter((tip) => matchesEnding(tip.code, ending)).length;
  if (free <= 0) return [];
  const tipCodes = new Set(tips.map((tip) => tip.code));
  const relatedTipOf = (profile: ProgramProfile) =>
    tips.find((tip) => PROGRAM_PROFILES[tip.code]?.main.some((activity) => profile.main.includes(activity)))?.code ?? null;
  const tipRank = (code: string | null) => (code === null ? tips.length : tips.findIndex((tip) => tip.code === code));
  const dislikesCore = (profile: ProgramProfile) =>
    profile.main.some((activity) => {
      const rating = ratingOf(input.ratings, activity);
      return rating !== null && rating < LIKED_FROM - 1;
    });
  const liked = (item: EndingAlternative) => (item.fit?.qualifies ? 2 : item.fit && item.fit.likedCore.length > 0 ? 1 : 0);

  return Object.entries(PROGRAM_PROFILES)
    .filter(([code, profile]) =>
      !tipCodes.has(code) &&
      matchesEnding(code, ending) &&
      isOpenForStage(code, input.stage) &&
      (!input.availableCodes || input.availableCodes.has(code)) &&
      !dislikesCore(profile))
    .map(([code, profile]): EndingAlternative => ({
      code,
      fit: programFit(code, profile, input.ratings, input.track),
      relatedTip: relatedTipOf(profile),
    }))
    .filter((item) => liked(item) > 0 || item.relatedTip !== null)
    .sort((left, right) =>
      liked(right) - liked(left) ||
      programPriority(left.code, input.areaPriority) - programPriority(right.code, input.areaPriority) ||
      tipRank(left.relatedTip) - tipRank(right.relatedTip) ||
      (left.fit && right.fit ? byFit(left.fit, right.fit) : Number(right.fit !== null) - Number(left.fit !== null)) ||
      left.code.localeCompare(right.code))
    .slice(0, free);
};

/** Nástavby that build on an apprenticeship program (shared activities), as options after the výuční list. */
export const followUpOptions = (code: string, availableCodes?: ReadonlySet<string>): string[] => {
  const profile = PROGRAM_PROFILES[code];
  if (!profile || programLevel(code) !== "H") return [];
  const own = new Set<ActivityId>([...profile.main, ...profile.extra]);
  const group = code.slice(0, 2);
  return Object.entries(PROGRAM_PROFILES)
    .filter(([other, otherProfile]) =>
      isFollowUpStudy(other) &&
      (!availableCodes || availableCodes.has(other)) &&
      (FOLLOW_UP_GROUPS[other]?.includes(group) ?? true) &&
      otherProfile.main.some((activity) => own.has(activity)) &&
      profile.main.some((activity) => otherProfile.main.includes(activity) || otherProfile.extra.includes(activity)))
    .map(([other]) => other);
};

/** How the program uses the skill areas of the task block, from its core activities. */
export const programSkillUse = (code: string): Partial<Record<SkillArea, string>> => {
  const profile = PROGRAM_PROFILES[code];
  const use: Partial<Record<SkillArea, string>> = {};
  for (const activity of profile?.main ?? []) {
    for (const [area, text] of Object.entries(ACTIVITY_SKILL_USE[activity] ?? {}) as Array<[SkillArea, string]>) {
      use[area] ??= text;
    }
  }
  return use;
};
