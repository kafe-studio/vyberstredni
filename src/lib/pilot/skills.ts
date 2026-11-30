/**
 * Optional "Jak řešíš úlohy" block of the pilot quiz: 12 original tasks for 9th graders, three per skill area.
 * Every task has one checkable answer and an explanation shown after the block. Time is not scored and the result
 * is orientation feedback only: it never removes or reorders recommended programs (it has not been validated).
 */

export const SKILL_AREAS = ["reading", "math", "logic", "spatial"] as const;
export type SkillArea = (typeof SKILL_AREAS)[number];

export const skillAreaLabels: Record<SkillArea, string> = {
  reading: "Porozumění textu",
  math: "Matematika a práce s daty",
  logic: "Logika a hledání chyb",
  spatial: "Prostorová představivost",
};

/** Practice suggestions; free, no special software or paid courses. */
export const skillPractice: Record<SkillArea, string> = {
  reading:
    "Čti delší texty (článek, návod, jízdní řád) a po každém odstavci si jednou větou řekni, co v něm bylo. U testových úloh si podtrhni, na co se otázka přesně ptá.",
  math:
    "Procvičuj slovní úlohy s procenty, poměry a tabulkami – třeba z cvičných testů Cermatu. U tabulky si nejdřív přečti nadpisy sloupců a jednotky.",
  logic:
    "Řeš logické hádanky a u každého postupu si zkontroluj krok po kroku, jestli z předchozího kroku opravdu plyne ten další. Vysvětli postup někomu jinému.",
  spatial:
    "Skládej papírové modely, kresli předměty z různých stran nebo zkus stavebnici podle plánku. Pomáhá i Tangram a hry s otáčením tvarů.",
};

/** A grid figure: rows of cells; "#" = filled, "." = empty, digits = number of cubes in a column (top view). */
export type Grid = readonly string[];

export type SkillTask = {
  id: string;
  area: SkillArea;
  prompt: string;
  /** Extra material shown above the options (a short text, a table or a grid). */
  material?: { text?: string; table?: { head: readonly string[]; rows: readonly (readonly string[])[] }; grid?: Grid };
  options: readonly { value: string; label: string; grid?: Grid }[];
  correct: string;
  explanation: string;
};

export const SKILL_TASKS: readonly SkillTask[] = [
  // Porozumění textu
  {
    id: "read-1",
    area: "reading",
    prompt: "Co z textu vyplývá?",
    material: {
      text:
        "Knihovna má od září nové hodiny. Ve všední dny otevírá v 9:00 a zavírá v 18:00, jen ve středu zavírá už ve 12:00. O víkendu je zavřeno. Vrátit knihy můžeš kdykoli do schránky u vchodu.",
    },
    options: [
      { value: "a", label: "Ve středu odpoledne si knihu nevypůjčíš." },
      { value: "b", label: "Knihu nemůžeš vrátit v sobotu." },
      { value: "c", label: "Knihovna je ve středu zavřená celý den." },
      { value: "d", label: "Knihovna otevírá každý den v 9:00." },
    ],
    correct: "a",
    explanation:
      "Ve středu knihovna zavírá ve 12:00, odpoledne je tedy zavřeno. Vrátit knihu jde kdykoli do schránky (i v sobotu), ve středu dopoledne je otevřeno a o víkendu se neotevírá vůbec.",
  },
  {
    id: "read-2",
    area: "reading",
    prompt: "Které tvrzení text NEpodporuje?",
    material: {
      text:
        "Včely medonosné žijí ve společenstvech, kde má každá skupina svůj úkol. Mladé dělnice nejprve uklízejí buňky a krmí larvy, starší dělnice létají pro nektar a pyl. Královna klade vajíčka, trubci se o potravu nestarají.",
    },
    options: [
      { value: "a", label: "Úkol dělnice se mění s jejím věkem." },
      { value: "b", label: "Pro nektar létají hlavně starší dělnice." },
      { value: "c", label: "Trubci krmí larvy." },
      { value: "d", label: "Ve společenstvu mají různé skupiny různé úkoly." },
    ],
    correct: "c",
    explanation:
      "Larvy podle textu krmí mladé dělnice; o trubcích text říká, že se o potravu nestarají. Ostatní tvrzení v textu přímo stojí.",
  },
  {
    id: "read-3",
    area: "reading",
    prompt: "Jaký je hlavní účel tohoto oznámení?",
    material: {
      text:
        "Milí sousedé, v sobotu od 8 do 14 hodin bude kvůli opravě potrubí v celém domě vypnutá teplá voda. Studená voda poteče bez omezení. Omlouváme se za komplikace a děkujeme za pochopení. Výbor SVJ",
    },
    options: [
      { value: "a", label: "Pozvat sousedy na schůzi výboru." },
      { value: "b", label: "Upozornit na dočasné vypnutí teplé vody." },
      { value: "c", label: "Požádat sousedy, aby šetřili vodou." },
      { value: "d", label: "Oznámit, že v domě nepoteče žádná voda." },
    ],
    correct: "b",
    explanation:
      "Oznámení říká, kdy a proč bude vypnutá teplá voda. Studená voda poteče, o schůzi ani o šetření se v textu nepíše.",
  },
  // Matematika a práce s daty
  {
    id: "math-1",
    area: "math",
    prompt: "Kolik korun stojí mikina po slevě?",
    material: { text: "Mikina stojí 800 Kč. V obchodě je na ni sleva 25 %." },
    options: [
      { value: "a", label: "200 Kč" },
      { value: "b", label: "575 Kč" },
      { value: "c", label: "600 Kč" },
      { value: "d", label: "775 Kč" },
    ],
    correct: "c",
    explanation: "25 % z 800 Kč je 200 Kč (čtvrtina). Po slevě tedy zaplatíš 800 − 200 = 600 Kč.",
  },
  {
    id: "math-2",
    area: "math",
    prompt: "Ve kterém měsíci třída vybrala nejvíc peněz na jednoho žáka?",
    material: {
      table: {
        head: ["Měsíc", "Vybráno celkem", "Počet žáků, kteří přispěli"],
        rows: [
          ["září", "1 200 Kč", "24"],
          ["říjen", "1 000 Kč", "25"],
          ["listopad", "900 Kč", "15"],
          ["prosinec", "1 400 Kč", "28"],
        ],
      },
    },
    options: [
      { value: "a", label: "září" },
      { value: "b", label: "říjen" },
      { value: "c", label: "listopad" },
      { value: "d", label: "prosinec" },
    ],
    correct: "c",
    explanation:
      "Na jednoho žáka: září 1 200 : 24 = 50 Kč, říjen 1 000 : 25 = 40 Kč, listopad 900 : 15 = 60 Kč, prosinec 1 400 : 28 = 50 Kč. Nejvíc je v listopadu, i když celkem tam vybrali nejméně.",
  },
  {
    id: "math-3",
    area: "math",
    prompt: "Kolik hrnků mouky potřebuješ na 18 palačinek?",
    material: { text: "Recept na 12 palačinek potřebuje 2 hrnky mouky." },
    options: [
      { value: "a", label: "2,5 hrnku" },
      { value: "b", label: "3 hrnky" },
      { value: "c", label: "3,5 hrnku" },
      { value: "d", label: "4 hrnky" },
    ],
    correct: "b",
    explanation: "18 palačinek je 1,5krát víc než 12. Mouky tedy potřebuješ 1,5 × 2 = 3 hrnky.",
  },
  // Logika a hledání chyb
  {
    id: "logic-1",
    area: "logic",
    prompt: "Ve kterém kroku je v postupu chyba?",
    material: {
      text:
        "Úloha: 3 · (x + 4) = 27\nKrok 1: 3x + 4 = 27\nKrok 2: 3x = 23\nKrok 3: x = 23 : 3",
    },
    options: [
      { value: "a", label: "V kroku 1" },
      { value: "b", label: "V kroku 2" },
      { value: "c", label: "V kroku 3" },
      { value: "d", label: "Postup je správně" },
    ],
    correct: "a",
    explanation:
      "Při roznásobení závorky se násobí i čtyřka: 3 · (x + 4) = 3x + 12. Správně je 3x + 12 = 27, takže 3x = 15 a x = 5.",
  },
  {
    id: "logic-2",
    area: "logic",
    prompt: "Které číslo patří na místo otazníku?",
    material: { text: "2, 5, 11, 23, 47, ?" },
    options: [
      { value: "a", label: "71" },
      { value: "b", label: "94" },
      { value: "c", label: "95" },
      { value: "d", label: "96" },
    ],
    correct: "c",
    explanation: "Každé číslo je dvojnásobek předchozího plus 1: 2·2+1 = 5, 5·2+1 = 11 … 47·2+1 = 95.",
  },
  {
    id: "logic-3",
    area: "logic",
    prompt: "Kdo sedí uprostřed?",
    material: {
      text:
        "Tři kamarádi – Adam, Bára a Cyril – sedí vedle sebe v řadě. Adam nesedí na kraji vlevo. Bára sedí hned vpravo od Cyrila. Cyril nesedí uprostřed.",
    },
    options: [
      { value: "a", label: "Adam" },
      { value: "b", label: "Bára" },
      { value: "c", label: "Cyril" },
      { value: "d", label: "Nedá se to určit" },
    ],
    correct: "b",
    explanation:
      "Cyril není uprostřed a Bára sedí hned vpravo od něj, takže Cyril musí sedět vlevo a Bára uprostřed. Adamovi zbývá kraj vpravo – to odpovídá i podmínce, že nesedí vlevo.",
  },
  // Prostorová představivost
  {
    id: "spatial-1",
    area: "spatial",
    prompt: "Jak bude tvar vypadat po otočení o 90° doprava (po směru hodinových ručiček)?",
    material: { grid: ["##.", "#..", "#.."] },
    options: [
      { value: "a", label: "Možnost A", grid: ["###", "..#", "..."] },
      { value: "b", label: "Možnost B", grid: ["###", "#..", "..."] },
      { value: "c", label: "Možnost C", grid: ["...", "#..", "###"] },
      { value: "d", label: "Možnost D", grid: ["##.", ".#.", ".#."] },
    ],
    correct: "a",
    explanation:
      "Svislý sloupec vlevo se po otočení doprava stane vodorovným řádkem nahoře a výběžek, který byl vpravo nahoře, se přesune vpravo dolů pod tento řádek – to je možnost A.",
  },
  {
    id: "spatial-2",
    area: "spatial",
    prompt: "Kolik kostek je ve stavbě celkem?",
    material: {
      text: "Plánek ukazuje stavbu z kostek shora. Číslo v políčku říká, kolik kostek stojí na sobě.",
      grid: ["21", "31"],
    },
    options: [
      { value: "a", label: "4" },
      { value: "b", label: "6" },
      { value: "c", label: "7" },
      { value: "d", label: "8" },
    ],
    correct: "c",
    explanation: "Sečti čísla ve všech políčkách: 2 + 1 + 3 + 1 = 7 kostek.",
  },
  {
    id: "spatial-3",
    area: "spatial",
    prompt: "Jak vypadá stejná stavba zepředu (díváš se od spodního okraje plánku)?",
    material: {
      text: "Stejný plánek: číslo v políčku říká, kolik kostek stojí na sobě. Zepředu vidíš v každém sloupci tu nejvyšší věž.",
      grid: ["21", "31"],
    },
    options: [
      { value: "a", label: "Vlevo 2 kostky, vpravo 1", grid: ["..", "#.", "##"] },
      { value: "b", label: "Vlevo 3 kostky, vpravo 1", grid: ["#.", "#.", "##"] },
      { value: "c", label: "Vlevo 3 kostky, vpravo 2", grid: ["#.", "##", "##"] },
      { value: "d", label: "Vlevo 5 kostek, vpravo 2", grid: ["#.", "#.", "#.", "##", "##"] },
    ],
    correct: "b",
    explanation:
      "Zepředu nevidíš součet, ale nejvyšší věž v každém sloupci: vlevo jsou věže 2 a 3 → vidíš 3, vpravo 1 a 1 → vidíš 1.",
  },
];

export type SkillAnswers = Readonly<Record<string, string | null | undefined>>;

export type SkillResult = {
  area: SkillArea;
  answered: number;
  correct: number;
  /** null = too few answers for feedback ("Máme málo podkladů"). */
  level: "strong" | "solid" | "practice" | null;
};

/** Fewer answered tasks in an area than this give no feedback for it. */
export const MIN_ANSWERED_FOR_FEEDBACK = 2;

/** Orientation feedback per skill area. Skipped tasks (null/undefined) do not count either way. */
export const skillResults = (answers: SkillAnswers): SkillResult[] =>
  SKILL_AREAS.map((area) => {
    const tasks = SKILL_TASKS.filter((task) => task.area === area);
    const answeredTasks = tasks.filter((task) => typeof answers[task.id] === "string");
    const correct = answeredTasks.filter((task) => answers[task.id] === task.correct).length;
    const answered = answeredTasks.length;
    let level: SkillResult["level"] = null;
    if (answered >= MIN_ANSWERED_FOR_FEEDBACK) {
      const share = correct / answered;
      level = share === 1 ? "strong" : share >= 0.5 ? "solid" : "practice";
    }
    return { area, answered, correct, level };
  });

export const skillLevelLabels: Record<NonNullable<SkillResult["level"]>, string> = {
  strong: "Tohle ti jde",
  solid: "Solidní základ",
  practice: "Vyplatí se procvičit",
};

/** Optional practice-test points from the Cermat exercise tests; kept apart, used only for feedback. */
export type CermatPoints = { czech: number | null; math: number | null };
export const CERMAT_MAX_POINTS = 50;

export const cermatFeedback = (points: number | null): string | null => {
  if (points === null) return null;
  if (points >= 35) return "Silný výsledek – udržuj formu dalšími cvičnými testy.";
  if (points >= 20) return "Dobrý základ – projdi typy úloh, kde ztrácíš nejvíc bodů.";
  return "Je na čem pracovat – pravidelně řeš cvičné testy a po každém si projdi chyby.";
};
