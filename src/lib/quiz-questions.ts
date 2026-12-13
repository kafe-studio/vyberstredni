import type { IconName } from "./icons";
import { emptyTotals, isCategory, isStudyTrack, type Category, type StudyTrack } from "./interest-test";
import { isSupportType, type SupportType } from "./special-needs";

export type QuizOption = { value: string; label: string; icon: IconName };
export type Question = { id: string; prompt: string; hint?: string; weight: number; options: QuizOption[] };

/** The first question names the student's main interest; it breaks ties between equally strong interests. */
export const PRIMARY_QUESTION_ID = "interest";
/** Picks the study track instead of an interest. */
export const TRACK_QUESTION_ID = "track";
/** Optional special support (disability or special educational needs); never stored or sent anywhere. */
export const SUPPORT_QUESTION_ID = "support";

/** Option values are interest categories (see interest-test.ts), except the study track question. */
export const QUESTIONS: readonly Question[] = [
  {
    id: "interest",
    prompt: "Co tě fakt baví?",
    hint: "Vyber jednu věc, u které zapomeneš na čas.",
    weight: 2,
    options: [
      { value: "digital", label: "Hry, apky a programování", icon: "device-laptop" },
      { value: "electro", label: "Elektronika a všechno s dráty", icon: "bolt" },
      { value: "engineering", label: "Stroje, kov a svařování", icon: "settings" },
      { value: "cars", label: "Auta, motorky a všechno, co jezdí", icon: "car" },
      { value: "building", label: "Stavění a baráky", icon: "wall" },
      { value: "wood", label: "Dřevo a výroba nábytku", icon: "axe" },
      { value: "science", label: "Chemie a pokusy v laborce", icon: "flask" },
      { value: "nature", label: "Zvířata a příroda", icon: "leaf" },
      { value: "health", label: "Zdravotnictví a první pomoc", icon: "stethoscope" },
      { value: "beauty", label: "Vlasy, nehty a make-up", icon: "scissors" },
      { value: "safety", label: "Hasiči, policie a armáda", icon: "firetruck" },
      { value: "design", label: "Kreslení, foto, editování a design", icon: "palette" },
      { value: "music", label: "Hudba, tanec a herectví", icon: "music" },
      { value: "fashion", label: "Móda, outfity a šití", icon: "needle-thread" },
      { value: "business", label: "Byznys a peníze", icon: "briefcase" },
      { value: "languages", label: "Angličtina a další jazyky", icon: "world" },
      { value: "hospitality", label: "Vaření, jídlo a cestování", icon: "tools-kitchen-2" },
      { value: "people", label: "Lidi a práce s dětmi", icon: "heart-handshake" },
      { value: "sport", label: "Sport, posilka a pohyb", icon: "run" },
    ],
  },
  {
    id: "subject",
    prompt: "Na který předmět se ve škole aspoň trochu těšíš?",
    hint: "Klidně i na ten nejmíň otravný.",
    weight: 1,
    options: [
      { value: "science", label: "Matika, fyzika, chemie", icon: "math" },
      { value: "nature", label: "Přírodopis", icon: "bug" },
      { value: "digital", label: "Informatika", icon: "mouse" },
      { value: "design", label: "Výtvarka", icon: "brush" },
      { value: "music", label: "Hudebka", icon: "music" },
      { value: "languages", label: "Angličtina nebo jiný jazyk", icon: "message-language" },
      { value: "general", label: "Čeština, děják, občanka", icon: "books" },
      { value: "practical", label: "Pracovky a dílny", icon: "hammer" },
      { value: "sport", label: "Tělák", icon: "run" },
    ],
  },
  {
    id: "workplace",
    prompt: "Kde by ses viděl/a za pár let v práci?",
    weight: 1,
    options: [
      { value: "digital", label: "U počítače, klidně z domova", icon: "device-desktop" },
      { value: "engineering", label: "V dílně nebo ve fabrice", icon: "building-factory" },
      { value: "building", label: "Na stavbě", icon: "crane" },
      { value: "cars", label: "V servisu nebo za volantem", icon: "truck" },
      { value: "science", label: "V laborce", icon: "microscope" },
      { value: "health", label: "V nemocnici nebo na záchrance", icon: "building-hospital" },
      { value: "beauty", label: "Ve vlastním salonu", icon: "sparkles" },
      { value: "design", label: "V ateliéru nebo studiu", icon: "camera" },
      { value: "music", label: "Na pódiu", icon: "masks-theater" },
      { value: "business", label: "V kanclu nebo v obchodě", icon: "building-skyscraper" },
      { value: "languages", label: "Někde v zahraničí", icon: "plane" },
      { value: "hospitality", label: "V restauraci nebo hotelu", icon: "bed" },
      { value: "safety", label: "U hasičů, policie nebo v armádě", icon: "firetruck" },
      { value: "people", label: "Ve škole, školce nebo na táboře", icon: "building-community" },
      { value: "nature", label: "Venku, hlavně ne zavřený/á uvnitř", icon: "tree" },
    ],
  },
  {
    id: "activity",
    prompt: "Co bys klidně dělal/a celé odpoledne?",
    weight: 1,
    options: [
      { value: "practical", label: "Vyrobit něco vlastníma rukama", icon: "tools" },
      { value: "wood", label: "Vyrobit něco ze dřeva", icon: "axe" },
      { value: "design", label: "Vymyslet design, logo nebo plakát", icon: "pencil" },
      { value: "fashion", label: "Předělat si oblečení nebo něco ušít", icon: "needle" },
      { value: "beauty", label: "Udělat někomu vlasy, nehty nebo make-up", icon: "brush" },
      { value: "science", label: "Vyřešit těžkou úlohu nebo hádanku", icon: "brain" },
      { value: "business", label: "Zorganizovat akci nebo výlet pro partu", icon: "clipboard" },
      { value: "people", label: "Pomoct někomu, kdo to zrovna potřebuje", icon: "message-circle" },
      { value: "nature", label: "Starat se o zvíře", icon: "dog" },
      { value: "electro", label: "Rozebrat a zapojit nějakou elektroniku", icon: "plug" },
      { value: "cars", label: "Vrtat se v autě nebo motorce", icon: "motorbike" },
      { value: "engineering", label: "Opravit něco, co nejde", icon: "tool" },
      { value: "languages", label: "Pokecat s někým anglicky", icon: "world-www" },
      { value: "music", label: "Hrát, zpívat nebo tancovat", icon: "guitar-pick" },
      { value: "digital", label: "Udělat vlastní hru nebo apku", icon: "device-gamepad-2" },
    ],
  },
  {
    id: "track",
    prompt: "Jakou školu bys chtěl/a?",
    hint: "Ještě to nevíš? V pohodě, to má spousta lidí.",
    weight: 0,
    options: [
      { value: "general", label: "Gympl a potom vejška", icon: "school" },
      { value: "maturita", label: "Obor s maturitou, kde se naučím něco konkrétního", icon: "book" },
      { value: "vyucni", label: "Učňák s výučním listem, hlavně prakticky", icon: "tools" },
      { value: "any", label: "Fakt nevím", icon: "help-circle" },
    ],
  },
  {
    id: "support",
    prompt: "Potřebuješ ve škole nějakou podporu navíc?",
    hint: "Třeba kvůli zdravotnímu postižení. Odpověď zůstane jen v tvém prohlížeči, nikam ji neposíláme.",
    weight: 0,
    options: [
      { value: "none", label: "Ne, nepotřebuji", icon: "mood-smile" },
      { value: "visual", label: "Ano – mám zrakové postižení", icon: "eyeglass" },
      { value: "hearing", label: "Ano – mám sluchové postižení", icon: "ear" },
      { value: "physical", label: "Ano – mám tělesné postižení", icon: "wheelchair" },
      { value: "svp", label: "Ano – jiné speciální vzdělávací potřeby", icon: "puzzle" },
    ],
  },
];

export type QuizAnswers = Readonly<Record<string, string | undefined>>;

/** Sums the weighted interest answers. */
export const computeTotals = (answers: QuizAnswers): Record<Category, number> => {
  const totals = emptyTotals();
  for (const question of QUESTIONS) {
    const value = answers[question.id];
    if (value && isCategory(value)) totals[value] += question.weight;
  }
  return totals;
};

export const primaryInterest = (answers: QuizAnswers): Category | null => {
  const value = answers[PRIMARY_QUESTION_ID];
  return value && isCategory(value) ? value : null;
};

export const studyTrack = (answers: QuizAnswers): StudyTrack => {
  const value = answers[TRACK_QUESTION_ID] ?? "any";
  return isStudyTrack(value) ? value : "any";
};

export const supportNeed = (answers: QuizAnswers): SupportType | null => {
  const value = answers[SUPPORT_QUESTION_ID];
  return value && isSupportType(value) ? value : null;
};
