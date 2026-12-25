/**
 * CERMAT's "Přijímačky nanečisto" practice tests as online answer sheets. The test booklets stay on CERMAT's site
 * (they are CERMAT's copyright, so the page opens them from there); here are only the answer keys (the correct
 * letters, numbers and words) and how many points each task gives, taken from CERMAT's published keys, so a student
 * can fill in the answers and get them scored.
 */

const CERMAT_FILES = "https://prijimacky.cermat.gov.cz/files/files/";
export const CERMAT_PRACTICE_PAGE =
  "https://prijimacky.cermat.gov.cz/menu/testova-zadani-k-procvicovani/testova-zadani-v-pdf/prijimacky-nanecisto-zadani-testu.html";

/** Pick one of the letters (closed tasks, ANO/NE statements, matching). */
export type ChoicePart = { kind: "choice"; id: string; points: number; options: readonly string[]; answer: string };
/** A short written answer; "(…)" marks an optional part ("(the) park"). Several accepted forms are allowed. */
export type TextPart = { kind: "text"; id: string; points: number; answers: readonly string[]; caseSensitive?: boolean };
/** A number, compared by value ("0,1", "5/18", "-50"); unit only shown. */
export type NumberPart = { kind: "number"; id: string; points: number; answer: string; unit?: string };
/** Two short answers (subject and predicate), both must be right. */
export type PairPart = { kind: "pair"; id: string; points: number; labels: readonly [string, string]; answers: readonly [string, string] };
/** Solved on paper (working, construction, expression): the student scores it against the key. */
export type SelfPart = { kind: "self"; id: string; points: number; solution: string };
export type Part = ChoicePart | TextPart | NumberPart | PairPart | SelfPart;

/**
 * A task: its parts and how they add up. "parts" sums the points of the right parts; "byCorrect" gives points by how
 * many parts are right (index = count); "all" gives the points only when every part is right.
 */
export type Task = {
  id: string;
  parts: readonly Part[];
  scoring?: { kind: "byCorrect"; points: readonly number[] } | { kind: "all"; points: number };
};
/** "Find the words" tasks: points by the number of errors (a missing word or a wrong one), index = errors. */
export type WordsTask = { id: string; words: readonly string[]; byErrors: readonly number[] };

export type PracticeTest = {
  slug: string;
  year: number;
  subject: "cestina" | "matematika" | "anglictina";
  title: string;
  code: string;
  /** Minutes the real exam allows, when the test is timed like it. */
  minutes?: number;
  booklet: string;
  key: string;
  answerSheet: string;
  listening?: string;
  tasks: readonly (Task | WordsTask)[];
};

export const isWordsTask = (task: Task | WordsTask): task is WordsTask => "words" in task;

// --- building blocks ----------------------------------------------------------------------------------------------

const ABCD = ["A", "B", "C", "D"] as const;
const ABC = ["A", "B", "C"] as const;
const AE = ["A", "B", "C", "D", "E"] as const;
const AF = ["A", "B", "C", "D", "E", "F"] as const;
const AH = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const YES_NO = ["ANO", "NE"] as const;
const A_N = ["A", "N"] as const;

const choice = (id: string, answer: string, points = 1, options: readonly string[] = ABCD): Task => ({
  id,
  parts: [{ kind: "choice", id, points, options, answer }],
});
const single = (part: Part): Task => ({ id: part.id, parts: [part] });
const text = (id: string, answers: string | readonly string[], points = 1): TextPart => ({
  kind: "text",
  id,
  points,
  answers: typeof answers === "string" ? [answers] : answers,
});
const num = (id: string, answer: string, points = 1, unit?: string): NumberPart => ({ kind: "number", id, points, answer, unit });
const self = (id: string, points: number, solution: string): SelfPart => ({ kind: "self", id, points, solution });
/** Letters for parts "<task>.1", "<task>.2", …, each worth the same points. */
const letters = (task: string, answers: string, options: readonly string[], points: number): Part[] =>
  [...answers].map((answer, index) => ({ kind: "choice", id: `${task}.${index + 1}`, points, options, answer }));
/** Four ANO/NE statements: 4 right = 2 b., 3 right = 1 b. */
const yesNo = (id: string, answers: readonly ("ANO" | "NE")[]): Task => ({
  id,
  parts: answers.map((answer, index) => ({ kind: "choice", id: `${id}.${index + 1}`, points: 0, options: YES_NO, answer })),
  scoring: { kind: "byCorrect", points: [0, 0, 0, 1, 2] },
});
/** Three A/N statements in maths: 3 right = 4 b., 2 right = 2 b. */
const trueFalse = (id: string, answers: string): Task => ({
  id,
  parts: letters(id, answers, A_N, 0),
  scoring: { kind: "byCorrect", points: [0, 0, 2, 4] },
});
/** Put six parts of a text in order: 3 b. only when all are right. */
const order = (id: string, answers: string): Task => ({
  id,
  parts: letters(id, answers, AF, 0),
  scoring: { kind: "all", points: 3 },
});
const words = (id: string, list: readonly string[]): WordsTask => ({
  id,
  words: list,
  // 3 words: 0 errors = 3 b., 1 = 2 b., 2 = 1 b.; 4 words: 0 errors = 4 b. … 3 = 1 b.
  byErrors: Array.from({ length: list.length + 1 }, (_, errors) => list.length - errors),
});

// --- the tests ----------------------------------------------------------------------------------------------------

const MATH_2026: PracticeTest["tasks"] = [
  single(num("1", "100")),
  { id: "2", parts: [num("2.1", "-50"), num("2.2", "0,1")] },
  { id: "3", parts: [num("3.1", "5/18"), self("3.2", 2, "−1/6 a správný postup řešení")] },
  {
    id: "4",
    parts: [self("4.1", 1, "y · (3x + 9y − 1)"), self("4.2", 1, "(3n − 2) · (3n + 2)"), self("4.3", 2, "−2x a postup řešení")],
  },
  { id: "5", parts: [self("5.1", 2, "rovnice nemá řešení a správný postup řešení"), self("5.2", 2, "x = 1, y = −5 a správný postup řešení")] },
  {
    id: "6",
    parts: [self("6.1", 1, "2h − 6"), self("6.2", 1, "(2h − 6) / 3, nebo jakýkoli ekvivalentní výraz"), num("6.3", "9", 2, "korun")],
  },
  { id: "7", parts: [num("7.1", "36", 1, "hodin"), num("7.2", "1/6", 1, "zakázky"), num("7.3", "42", 2, "hodin")] },
  { id: "8", parts: [num("8.1", "5"), self("8.2", 2, "trojúhelníky 3 a 14")] },
  single(self("9", 2, "konstrukce šestiúhelníku ABCDEF (porovnej s obrázkem v klíči)")),
  single(self("10", 3, "konstrukce obou rovnoběžníků (porovnej s obrázkem v klíči)")),
  trueFalse("11", "ANN"),
  choice("12", "B", 2, AE),
  choice("13", "A", 2, AE),
  choice("14", "E", 2, AE),
  { id: "15", parts: letters("15", "DCB", AF, 2) },
  { id: "16", parts: [num("16.1", "6", 1, ". krok"), num("16.2", "55", 1, "cm"), num("16.3", "353", 2, ". krok")] },
];

const MATH_2025: PracticeTest["tasks"] = [
  single(num("1", "1980", 1, "cm²")),
  { id: "2", parts: [num("2.1", "0,36"), num("2.2", "2")] },
  { id: "3", parts: [self("3.1", 2, "7/20 a správný postup řešení"), self("3.2", 2, "5/4 a správný postup řešení")] },
  {
    id: "4",
    parts: [self("4.1", 1, "4y²"), self("4.2", 1, "n² + 9"), self("4.3", 2, "(3a − 11) · (3a − 11), též (3a − 11)², a správný postup řešení")],
  },
  { id: "5", parts: [self("5.1", 2, "y = 0 a správný postup řešení"), self("5.2", 2, "x = −1/6, y = 2 a správný postup řešení")] },
  {
    id: "6",
    parts: [num("6.1", "40", 0, "sazenic salátů"), num("6.2", "30", 0, "sazenic okurek")],
    scoring: { kind: "byCorrect", points: [0, 2, 3] },
  },
  { id: "7", parts: [num("7.1", "760", 2, "g"), num("7.2", "56", 1, "g"), num("7.3", "88", 1, "g")] },
  { id: "8", parts: [num("8.1", "84", 2, "cm"), num("8.2", "432", 1, "cm²")] },
  single(self("9", 2, "konstrukce trojúhelníku A′B′C′ (porovnej s obrázkem v klíči)")),
  single(self("10", 3, "konstrukce obou lichoběžníků (porovnej s obrázkem v klíči)")),
  trueFalse("11", "ANA"),
  choice("12", "D", 2, AE),
  choice("13", "A", 2, AE),
  choice("14", "B", 2, AE),
  { id: "15", parts: letters("15", "CED", AF, 2) },
  { id: "16", parts: [num("16.1", "420", 2), num("16.2", "11", 2)] },
];

const CZECH_2026: PracticeTest["tasks"] = [
  choice("1", "D"),
  choice("2", "B"),
  choice("3", "A"),
  choice("4", "A"),
  { id: "5", parts: letters("5", "CAE", AE, 1) },
  { id: "6", parts: [text("6.1", "chtěli bychom"), text("6.2", "odpovězte")] },
  yesNo("7", ["NE", "ANO", "ANO", "NE"]),
  { id: "8", parts: [text("8.1", "pokud"), text("8.2", "či")] },
  choice("9", "C"),
  choice("10", "D"),
  choice("11", "D"),
  choice("12", "D"),
  yesNo("13", ["ANO", "ANO", "NE", "ANO"]),
  order("14", "DAFBEC"),
  words("15", ["nadvláda", "podbradek", "nádvoří"]),
  choice("16", "A"),
  choice("17", "C"),
  words("18", ["protagonista", "stejnojmenná", "objednala (jsem)", "skrývá (se)"]),
  yesNo("19", ["NE", "ANO", "ANO", "NE"]),
  choice("20", "B"),
  choice("21", "C"),
  choice("22", "B"),
  words("23", ["bestiemi", "džungli", "vůle"]),
  choice("24", "A"),
  single(text("25", ["(na) zahájení, (i) koncert", "(i) koncert, (na) zahájení"])),
  yesNo("26", ["NE", "NE", "NE", "ANO"]),
  choice("27", "C"),
  choice("28", "A"),
  choice("29", "B"),
  { id: "30", parts: letters("30", "BDFE", AF, 1) },
];

const CZECH_2025: PracticeTest["tasks"] = [
  choice("1", "D"),
  choice("2", "D"),
  choice("3", "C"),
  choice("4", "C"),
  { id: "5", parts: letters("5", "FDEC", AF, 1) },
  yesNo("6", ["NE", "NE", "NE", "NE"]),
  words("7", ["oceánu", "místech", "diskusích"]),
  choice("8", "C"),
  choice("9", "D"),
  choice("10", "A"),
  choice("11", "A"),
  yesNo("12", ["ANO", "ANO", "NE", "ANO"]),
  {
    id: "13",
    parts: [
      { kind: "pair", id: "13.1", points: 1, labels: ["podmět", "přísudek"], answers: ["příležitost", "se naskytla"] },
      { kind: "pair", id: "13.2", points: 1, labels: ["podmět", "přísudek"], answers: ["úroda", "bude menší"] },
    ],
  },
  order("14", "CFDBEA"),
  words("15", ["oblíbeným", "zběhlý", "sebevědomě", "probrali"]),
  choice("16", "B"),
  { id: "17", parts: [text("17.1", "provaz"), text("17.2", "stébla")] },
  yesNo("18", ["NE", "ANO", "ANO", "NE"]),
  { id: "19", parts: [text("19.1", "malý"), text("19.2", "raněných")] },
  choice("20", "A"),
  choice("21", "A"),
  choice("22", "D"),
  choice("23", "D"),
  choice("24", "B"),
  yesNo("25", ["ANO", "ANO", "ANO", "NE"]),
  choice("26", "B"),
  choice("27", "A"),
  choice("28", "A"),
  { id: "29", parts: [text("29.1", "kategoriích"), text("29.2", "závodícími")] },
  { id: "30", parts: letters("30", "BEA", AE, 1) },
];

const englishWord = (id: string, answers: string | readonly string[]) => single(text(id, answers, 2));
const ENGLISH_2026: PracticeTest["tasks"] = [
  ...[..."DABC"].map((answer, index) => choice(String(index + 1), answer, 2)),
  englishWord("5", "559 000"),
  englishWord("6", "holey"),
  englishWord("7", "(the) park"),
  englishWord("8", "London"),
  englishWord("9", ["gold", "golden"]),
  englishWord("10", "10 (pm)"),
  ...[..."BBA"].map((answer, index) => choice(String(index + 11), answer, 2, ABC)),
  ...[..."DCCC"].map((answer, index) => choice(String(index + 14), answer, 2)),
  englishWord("18", "1988"),
  englishWord("19", "guitar"),
  englishWord("20", "£17"),
  englishWord("21", "(Daniel) Seed"),
  englishWord("22", ["14th December", "14.12."]),
  ...[..."FGCA"].map((answer, index) => choice(String(index + 23), answer, 2, AH)),
  ...["place", "from", "exciting", "come", "enjoy", "to", "see"].map((answer, index) => englishWord(String(index + 27), answer)),
  ...["ago", "in", "to", "not", "like", "have", "the"].map((answer, index) => englishWord(String(index + 34), answer)),
];

export const PRACTICE_TESTS: readonly PracticeTest[] = [
  {
    slug: "2026-cestina",
    year: 2026,
    subject: "cestina",
    title: "Český jazyk a literatura",
    code: "C9PND26C0T01",
    minutes: 60,
    booklet: `${CERMAT_FILES}CJ_TestovySesit.pdf`,
    key: `${CERMAT_FILES}CJ_klic.pdf`,
    answerSheet: `${CERMAT_FILES}CJ_ZaznamovyArch.pdf`,
    tasks: CZECH_2026,
  },
  {
    slug: "2026-matematika",
    year: 2026,
    subject: "matematika",
    title: "Matematika",
    code: "M9PND26C0T01",
    minutes: 70,
    booklet: `${CERMAT_FILES}MA_TestovySesit.pdf`,
    key: `${CERMAT_FILES}MA_klic.pdf`,
    answerSheet: `${CERMAT_FILES}MA_ZaznamovyArch.pdf`,
    tasks: MATH_2026,
  },
  {
    slug: "2026-anglictina",
    year: 2026,
    subject: "anglictina",
    title: "Anglický jazyk",
    code: "A9PND26C0T01",
    booklet: `${CERMAT_FILES}AJ_TestovySesit.pdf`,
    key: `${CERMAT_FILES}AJ_klic.pdf`,
    answerSheet: `${CERMAT_FILES}AJ_ZaznamovyArch.pdf`,
    listening: `${CERMAT_FILES}AJ_poslech.zip`,
    tasks: ENGLISH_2026,
  },
  {
    slug: "2025-cestina",
    year: 2025,
    subject: "cestina",
    title: "Český jazyk a literatura",
    code: "C9PND25C0T01",
    minutes: 60,
    booklet: `${CERMAT_FILES}C9PND25C0T01_testov%C3%BD_se%C5%A1it.pdf`,
    key: `${CERMAT_FILES}C9PND25C0K01_kl%C3%AD%C4%8D.pdf`,
    answerSheet: `${CERMAT_FILES}C9PND25C0Z01_z%C3%A1znamov%C3%BD_arch.pdf`,
    tasks: CZECH_2025,
  },
  {
    slug: "2025-matematika",
    year: 2025,
    subject: "matematika",
    title: "Matematika",
    code: "M9PND25C0T01",
    minutes: 70,
    booklet: `${CERMAT_FILES}M9PND25C0T01_testov%C3%BD_se%C5%A1it.pdf`,
    key: `${CERMAT_FILES}M9PND25C0K01_kl%C3%AD%C4%8D.pdf`,
    answerSheet: `${CERMAT_FILES}M9PND25C0Z01_z%C3%A1znamov%C3%BD_arch.pdf`,
    tasks: MATH_2025,
  },
];

export const practiceTest = (slug: string) => PRACTICE_TESTS.find((test) => test.slug === slug);

// --- scoring ------------------------------------------------------------------------------------------------------

/** What the student entered: per part id a letter or text; pairs as two values; words tasks as one text. */
export type Answers = Record<string, string | readonly [string, string] | undefined>;
/** Points the student gave themselves for "self" parts, and the parts they marked as right despite the key. */
export type Adjustments = { selfPoints: Record<string, number | undefined>; accepted: readonly string[] };

const normalize = (value: string, caseSensitive = false) => {
  const cleaned = value.normalize("NFC").replace(/[„“"”]/g, "").replace(/\s+/g, " ").trim().replace(/[.,;]+$/, "");
  return caseSensitive ? cleaned : cleaned.toLocaleLowerCase("cs");
};

/** "(the) park" → ["the park", "park"]; nested optional parts are not used in the keys. */
export const answerVariants = (pattern: string): string[] => {
  const match = /\(([^()]*)\)/.exec(pattern);
  if (!match) return [pattern.replace(/\s+/g, " ").replace(/\s+,/g, ",").trim()];
  const before = pattern.slice(0, match.index);
  const after = pattern.slice(match.index + match[0].length);
  return [...answerVariants(before + match[1] + after), ...answerVariants(before + after)];
};

const comparable = (value: string, caseSensitive = false) =>
  normalize(value, caseSensitive).replace(/\s*([,;])\s*/g, "$1 ").replace(/\s+/g, "");

export const textMatches = (input: string, answers: readonly string[], caseSensitive = false) => {
  const given = comparable(input, caseSensitive);
  return given !== "" && answers.some((answer) => answerVariants(answer).some((variant) => comparable(variant, caseSensitive) === given));
};

/** A number as written in Czech schools: "−50", "0,1", "1 980", "5/18", "−1/6". Units and words around it are ignored. */
export const parseNumber = (input: string): number | undefined => {
  const cleaned = input.replace(/[−–]/g, "-").replace(/(\d)\s+(?=\d)/g, "$1").replace(",", ".");
  const match = /(-?\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?/.exec(cleaned);
  if (!match) return undefined;
  const value = Number(match[1]) / (match[2] ? Number(match[2]) : 1);
  return Number.isFinite(value) ? value : undefined;
};

export const numberMatches = (input: string, answer: string) => {
  const given = parseNumber(input);
  const expected = parseNumber(answer);
  return given !== undefined && expected !== undefined && Math.abs(given - expected) < 1e-9;
};

/** Words the student wrote, split on commas, semicolons or new lines. */
const splitWords = (input: string) =>
  input.split(/[,;\n]+/).map((word) => normalize(word)).filter(Boolean);

/** Errors in a "find the words" task: each expected word missing plus each written word that is not expected. */
export const wordErrors = (input: string, expected: readonly string[]) => {
  const given = splitWords(input);
  const used = new Set<number>();
  let wrong = 0;
  for (const word of given) {
    const hit = expected.findIndex((pattern, index) => !used.has(index) && textMatches(word, [pattern]));
    if (hit === -1) wrong += 1;
    else used.add(hit);
  }
  return { missing: expected.length - used.size, wrong };
};

export type PartResult = { id: string; correct: boolean; points: number; maxPoints: number; self: boolean };
export type TaskResult = { id: string; points: number; maxPoints: number; parts: PartResult[]; errors?: number };

const partCorrect = (part: Part, answers: Answers, accepted: readonly string[]) => {
  const value = answers[part.id];
  if (accepted.includes(part.id)) return true;
  if (part.kind === "choice") return value === part.answer;
  if (part.kind === "text") return typeof value === "string" && textMatches(value, part.answers, part.caseSensitive);
  if (part.kind === "number") return typeof value === "string" && numberMatches(value, part.answer);
  if (part.kind === "pair") {
    return Array.isArray(value) && textMatches(value[0] ?? "", [part.answers[0]]) && textMatches(value[1] ?? "", [part.answers[1]]);
  }
  return false;
};

export const taskMaxPoints = (task: Task | WordsTask) => {
  if (isWordsTask(task)) return task.byErrors[0] ?? 0;
  if (task.scoring?.kind === "byCorrect") return task.scoring.points[task.scoring.points.length - 1] ?? 0;
  if (task.scoring?.kind === "all") return task.scoring.points;
  return task.parts.reduce((sum, part) => sum + part.points, 0);
};

export const scoreTask = (task: Task | WordsTask, answers: Answers, adjustments: Adjustments): TaskResult => {
  const maxPoints = taskMaxPoints(task);
  if (isWordsTask(task)) {
    const value = answers[task.id];
    const { missing, wrong } = wordErrors(typeof value === "string" ? value : "", task.words);
    const errors = missing + wrong;
    const points = task.byErrors[errors] ?? 0;
    return { id: task.id, points, maxPoints, errors, parts: [{ id: task.id, correct: errors === 0, points, maxPoints, self: false }] };
  }
  const parts = task.parts.map((part): PartResult => {
    if (part.kind === "self") {
      const given = adjustments.selfPoints[part.id] ?? 0;
      const points = Math.max(0, Math.min(part.points, given));
      return { id: part.id, correct: points === part.points, points, maxPoints: part.points, self: true };
    }
    const correct = partCorrect(part, answers, adjustments.accepted);
    return { id: part.id, correct, points: correct ? part.points : 0, maxPoints: part.points, self: false };
  });
  const rightCount = parts.filter((part) => part.correct).length;
  const points = task.scoring?.kind === "byCorrect"
    ? task.scoring.points[rightCount] ?? 0
    : task.scoring?.kind === "all"
      ? (rightCount === parts.length ? task.scoring.points : 0)
      : parts.reduce((sum, part) => sum + part.points, 0);
  return { id: task.id, points, maxPoints, parts };
};

export const scoreTest = (test: PracticeTest, answers: Answers, adjustments: Adjustments) => {
  const tasks = test.tasks.map((task) => scoreTask(task, answers, adjustments));
  return {
    tasks,
    points: tasks.reduce((sum, task) => sum + task.points, 0),
    maxPoints: tasks.reduce((sum, task) => sum + task.maxPoints, 0),
  };
};

/** The key's answer of a part, as shown after scoring. */
export const partSolution = (part: Part) => {
  if (part.kind === "choice") return part.answer;
  if (part.kind === "text") return part.answers.join(" / ");
  if (part.kind === "number") return `${part.answer.replace("-", "−")}${part.unit ? ` ${part.unit}` : ""}`;
  if (part.kind === "pair") return `${part.labels[0]}: ${part.answers[0]}; ${part.labels[1]}: ${part.answers[1]}`;
  return part.solution;
};
