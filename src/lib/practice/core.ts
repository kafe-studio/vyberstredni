/**
 * Topic practice ("Procvičování"): the shape of one exercise and how an answer is checked. Exercises are plain data so
 * a missed one can be stored in the mistake log (localStorage) and practised again.
 */

/** How the student answers and what counts as right. */
export type AnswerSpec =
  /** A number or fraction; "reduced" asks for a fraction in lowest terms. */
  | { kind: "number"; value: string; unit?: string; reduced?: boolean }
  /** A short text; several accepted forms, compared without case and spaces. */
  | { kind: "text"; accepted: readonly string[]; placeholder?: string }
  /** One of the offered options. */
  | { kind: "choice"; options: readonly string[]; correct: string };

export type Exercise = {
  /** Stable id: the same task gets the same id (mistake log, no repeats in one round). */
  id: string;
  topic: string;
  /** The task, plain text (new lines allowed). */
  prompt: string;
  answer: AnswerSpec;
  /** The worked solution, step by step. */
  steps: readonly string[];
};

export type Check = { correct: boolean; note?: string };

// --- numbers ------------------------------------------------------------------------------------------------------

export type Fraction = { num: number; den: number };

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

export const reduce = ({ num, den }: Fraction): Fraction => {
  const divisor = gcd(num, den) || 1;
  const sign = den < 0 ? -1 : 1;
  return { num: (sign * num) / divisor, den: (sign * den) / divisor };
};

/** "3/4", "−2", "0,25", "1 500", "-7/3" → an exact fraction; undefined when it is not a number. */
export const parseFraction = (input: string): Fraction | undefined => {
  const cleaned = input
    .trim()
    .replace(/[−–]/g, "-")
    .replace(/(\d)[\s\u00a0]+(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, "");
  const fraction = /^(-?\d+)\/(-?\d+)$/.exec(cleaned);
  if (fraction) {
    const den = Number(fraction[2]);
    return den === 0 ? undefined : { num: Number(fraction[1]), den };
  }
  const decimal = /^(-?)(\d+)(?:[.,](\d+))?$/.exec(cleaned);
  if (!decimal) return undefined;
  const places = decimal[3]?.length ?? 0;
  const digits = Number(`${decimal[2]}${decimal[3] ?? ""}`);
  return { num: (decimal[1] ? -1 : 1) * digits, den: 10 ** places };
};

const sameValue = (a: Fraction, b: Fraction) => a.num * b.den === b.num * a.den;

/** The student's text with a unit or "Kč" written after the number is still read as the number. */
const stripUnit = (input: string, unit?: string) => {
  let text = input.trim();
  if (unit && text.toLowerCase().endsWith(unit.toLowerCase())) text = text.slice(0, -unit.length);
  // "12 cm²", "8 dní", "90 km/h", "45 °": everything after the number that is not part of it.
  return text.replace(/\s*[\p{L}°%²³]+[23]?(?:\/[\p{L}]+)?\.?$/u, "").trim();
};

/** A fraction as a Czech student writes it: "3/4", "−2", "1,25" for a terminating decimal stays a fraction here. */
export const formatFraction = (value: Fraction) => {
  const { num, den } = reduce(value);
  const sign = num < 0 ? "−" : "";
  return den === 1 ? `${sign}${Math.abs(num)}` : `${sign}${Math.abs(num)}/${den}`;
};

/** A number with a Czech decimal comma and thin grouping of thousands. */
export const formatNumber = (value: number, maxPlaces = 4) => {
  const rounded = Number(value.toFixed(maxPlaces));
  const [whole, part] = Math.abs(rounded).toString().split(".");
  const grouped = (whole ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${rounded < 0 ? "−" : ""}${grouped}${part ? `,${part}` : ""}`;
};

// --- checking -----------------------------------------------------------------------------------------------------

const comparableText = (value: string) =>
  value.normalize("NFC").toLocaleLowerCase("cs").replace(/[„“"”.]/g, "").replace(/\s+/g, "");

export const checkAnswer = (spec: AnswerSpec, input: string): Check => {
  if (spec.kind === "choice") return { correct: input === spec.correct };
  if (spec.kind === "text") {
    const given = comparableText(input);
    return { correct: given !== "" && spec.accepted.some((accepted) => comparableText(accepted) === given) };
  }
  const given = parseFraction(stripUnit(input, spec.unit));
  const expected = parseFraction(spec.value);
  if (!given || !expected) return { correct: false, note: given ? undefined : "Odpověď napiš jako číslo (např. 12, −3, 0,5 nebo 3/4)." };
  if (!sameValue(given, expected)) return { correct: false };
  if (spec.reduced && gcd(given.num, given.den) !== 1) return { correct: false, note: "Hodnota sedí, ale zlomek ještě zkrať na základní tvar." };
  return { correct: true };
};

/** The right answer as shown after checking. */
export const answerText = (spec: AnswerSpec) => {
  if (spec.kind === "choice") return spec.correct;
  if (spec.kind === "text") return spec.accepted[0] ?? "";
  const value = parseFraction(spec.value);
  const shown = value ? (value.den === 1 || !spec.reduced ? formatNumber(value.num / value.den) : formatFraction(value)) : spec.value;
  return `${shown}${spec.unit ? ` ${spec.unit}` : ""}`;
};

// --- randomness ---------------------------------------------------------------------------------------------------

export type Random = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (probability: number) => boolean;
  shuffle: <T>(items: readonly T[]) => T[];
};

/** A small seeded generator (mulberry32), so tests can repeat an exercise. */
export const createRandom = (seed: number): Random => {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => {
    const item = items[Math.floor(next() * items.length)];
    if (item === undefined) throw new RangeError("pick from an empty list");
    return item;
  };
  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const other = Math.floor(next() * (index + 1));
      const swap = copy[index] as T;
      copy[index] = copy[other] as T;
      copy[other] = swap;
    }
    return copy;
  };
  return { next, int, pick, chance: (probability) => next() < probability, shuffle };
};
