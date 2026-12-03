import type { ActivityId } from "./pilot/activities";
import type { Category } from "./interest-test";

/**
 * What a school's specialization (zaměření / ŠVP) is about, read from its name: "Kybernetická bezpečnost" is about
 * computers and networks, "Pozemní stavby" about building. Both interest tests use it, so an Obchodní akademie with
 * the specialization "Informatika" can come up for a student who likes programming.
 *
 * The names are typed in by the schools (Infoabsolvent, CERMAT, their websites), so the rules look for word stems,
 * not exact names. A name no rule recognises adds nothing: the program's own profile still applies.
 */
const RULES: ReadonlyArray<readonly [RegExp, readonly ActivityId[]]> = [
  // Počítače
  [/program|vývoj(?:ář)? (?:aplikac|softw|her|it)|softwar|aplikac|\bweb|herní|\bgame|informatik|umělá inteligence|\bai\b/, ["programming"]],
  [/počítač|výpočetn|\bsít[ěí]|\bsítí|\bsíť|hardware|kyber|\bit\b|\bict\b|informační (?:techn|systém)|informatik|internet věcí|\biot\b|digitáln/, ["pcNetworks"]],
  [/grafi|multimédi|fotograf|\bvideo|animac|audiovizu|motion|\bfilm|médi[aíu]|mediální/, ["visualDigital"]],
  [/administrativ|kancelář|sekretář|asistent(?!.*(?:prodej|pedagog|zubn))/, ["officeWork"]],
  // Elektro
  [/elektronik|slaboproud|automatiz|robot|mechatron|internet věcí|\biot\b|zabezpečovac|sdělovac|telekomunik|řídic|číslicov|\bsmart\b|inteligentní|elektrotechn|avioni|bezpilot|dron/, ["electronics"]],
  [/silnoproud|elektroinstal|elektroenerget|energeti|fotovolt|obnoviteln|výtah|elektromobil|elektrikář|rozvod|elektrotechn|jadern|elektroinstalac|instalací/, ["electricalInstall"]],
  // Stroje a kov
  [/\bcnc\b|obráb|svař|zámečn|kovář|nástrojař|soustruž|frézov|strojírensk|strojírenstv|strojní výrob|lisů|\bkovo|formař|slévár/, ["metalwork"]],
  [/údržb|opravář|seřiz|servisní|mechanizac|letadel|\bstroj(?!ír)|strojů|montáž(?! suchých)/, ["machineCare"]],
  // Auta a doprava
  [/\bauto(?!mat)|vozid|motor|karos|autoklemp|pneu|cyklo|\bmoto|jednostop|kamion|nákladní/, ["carRepair"]],
  [/diagnost|autoelektr|autotronik|alternativní pohon|hybrid/, ["carElectronics"]],
  [/logisti|doprav(?!ních staveb)|zasilatel|spedic|sklad(?!b)|přeprav|e-?commerce/, ["transportPlanning"]],
  [/řidič|železni|lodn|plavb/, ["driving"]],
  // Stavby a dřevo
  [/stavb|staveb|stavit|stavební|pozemní|zedn|obklad|beton|sádrokart|suchých staveb|tesař|krov|dřevostav|pokrývač|\bbim\b/, ["building"]],
  [/vodovod|vodohosp|topen|instalat|plyn|tepeln|kanaliz|vytápě|klimatiz|chladic|tepelná čerpadla/, ["plumbing"]],
  [/dřev|truhl|nábyt|řezb|čalou|tesař|parket/, ["woodwork"]],
  [/\bcad\b|\bbim\b|projekt|konstruk|architekt|3d model|modelování|geodéz|kreslení/, ["technicalDrawing"]],
  // Příroda a laboratoř
  [/chemi|laborato|analý|farmac|forenz|biotechnolog|kvalit[ay] potravin|polymer|biolog|ekolog|přírodověd|medicín/, ["labExperiments"]],
  [/zahrad|florist|květin|vinař|vinohrad|zeleň|ovoc|pěstit|rostlin|agro|sadovn|krajinář|zeměděl|farmář|včel/, ["plants"]],
  [/\bchov(?!a)|koní|\bkůň|kynolog|zvíř|veterin|jezd|dostih|akvarist|včel/, ["animals"]],
  [/\blesn(?!í roh)|\blesy\b|\blesů|myslivost|ochran[ayu] přírody|rybář/, ["forestOutdoor"]],
  // Lidé a zdraví
  [/zdravot|medic|ošetřov|sestr|nutri|výživ|lékař|záchranář|zubní|optik/, ["nursing"]],
  [/pedagog|předškol|vychovatel|\bdět|mateřsk|učitel|volnočas|animátor/, ["kids"]],
  [/sociál|pečovat|senior|charit|teolog|diakon|psycholog/, ["socialHelp"]],
  [/požár|krizov|záchran|polic|hasič|\bbozp\b|vojen|kriminal|ochran[ay] obyvatel|bezpečnostní (?:služb|systém)|bezpečnostně|ochrana osob/, ["rescue"]],
  [/kadeř|kosmet|vizáž|stylist|vlasov|\bvlas[yů]\b|nehet|manikúr|pedikúr|maskér|líčen|holič|barber/, ["beauty"]],
  [/masér|masáž|wellness|lázeň|rekondič|fyzioter/, ["massage"]],
  [/sport|tělesn|volejbal|fotbal|hokej|atlet|plavání|tenis|basketbal|judo|lyž|trenér|golf|triatlon|gymnastik|házen|florbal|veslov|kanoist|fitness|olympij/, ["sport"]],
  // Obchod a úřad
  [/prodej|prodavač|obchod|zboží|marketing|reklam|e-?commerce|propagac|nákup|merchandis/, ["selling"]],
  [/finan|účet|firm|daň|daně|ekonom|bank|pojišť|podnikání|podnik|management|manažer|manager|kalkulac|investic|business|byznys/, ["money"]],
  [/(?<!s)práv|veřejn[áé] správ|státní služb|úřed|personál|lidských zdrojů|mzd|diplomac|mezinárodní vztahy|kriminal/, ["lawRules"]],
  // Umění a design
  [/malb|ilustrac|kresb|výtvar|malířstv/, ["drawing"]],
  [/design|interiér|\bobal|produktov|dekoratér|aranž|scénograf|výstav/, ["productDesign"]],
  [/oděv|\bmód|krejč|textil|\bšit|kostým|obuv|kloboučn/, ["sewing"]],
  [/keramik|porcelán|\bskl[oaá]\b|sklen|sklář|šperk|kámen|kamen|vitráž|rytin|rytec|kovářstv|sochař|bižuter|restaur|zlatn|štuk|pozlac|umělecké řemesl|kov a/, ["artCraft"]],
  [
    /hra na|zpěv|hudb|dirig|skladb|jazz|kytar|klavír|varhan|housle|violoncell|flétn|bicí|smyčc|dechov|cembal|akordeon|trubk|pozoun|trombon|hoboj|fagot|klarinet|saxofon|kontrabas|\bviol|\btub|lesní roh|harf|muzik/,
    ["music"],
  ],
  [/tanec|taneč|herect|herec|divad|muzikál|drama|balet/, ["stage"]],
  // Cestování a jazyky
  [/jazyk|anglič|němč|francouz|španěl|ruštin|italšt|polsk|bilingv|dvojjazyč|\baj\b|\bnj\b|worldwide|international|english/, ["languages"]],
  [/cestovní ruch|turis|hotel|\bevent|lázeň|rekreolog|cestování|stevard/, ["tripPlanning"]],
  [/průvod|animátor|delegát/, ["guiding"]],
  // Jídlo a služby
  [/kuchař|pivovar|sladovn|sýrař|mlékař|potravin|gastronom|kuchyň|kulinář|vaření|pokrm|stravov|lahůd|catering|fastfood/, ["cooking"]],
  [/cukrář|pekař|cukrov|dort|pečiv/, ["baking"]],
  [/řezn|uzenář|\bmas[oa]\b/, ["meat"]],
  [/číšník|barman|servír|someli|barist|restaurac|nápoj|stevard/, ["serving"]],
  // Učení a teorie
  [/humani|společensk|žurnalist|knižní|\bknih|literatur|histori|filozof|redak|nakladatel/, ["reading"]],
  [/přírodověd|matemat|fyzik|\bvěd[ay]\b|výzkum|akademick/, ["mathPhysics"]],
];

/** JavaScript's \b treats "ž" or "á" as a word break ("Užitá" would contain the word "it"), so use letters. */
const WORD_BOUNDARY = String.raw`(?:(?<![\p{L}\d])(?=[\p{L}\d])|(?<=[\p{L}\d])(?![\p{L}\d]))`;
const COMPILED: ReadonlyArray<readonly [RegExp, readonly ActivityId[]]> = RULES.map(([pattern, activities]) => [
  new RegExp(pattern.source.replaceAll(String.raw`\b`, WORD_BOUNDARY), "u"),
  activities,
]);

const cache = new Map<string, ActivityId[]>();

/** Activities a specialization name points to, in the order of the rules; empty when no rule recognises it. */
export const specializationActivities = (name: string): ActivityId[] => {
  const key = name.toLocaleLowerCase("cs");
  const cached = cache.get(key);
  if (cached) return cached;
  const found: ActivityId[] = [];
  for (const [pattern, activities] of COMPILED) {
    if (pattern.test(key)) for (const activity of activities) if (!found.includes(activity)) found.push(activity);
  }
  cache.set(key, found);
  return found;
};

/** The quick quiz's categories for each activity of the detailed one. */
export const ACTIVITY_CATEGORIES: Readonly<Record<ActivityId, readonly Category[]>> = {
  cooking: ["hospitality"],
  baking: ["hospitality"],
  meat: ["hospitality"],
  serving: ["hospitality"],
  tripPlanning: ["hospitality"],
  languages: ["languages"],
  guiding: ["hospitality", "languages"],
  carRepair: ["cars"],
  carElectronics: ["cars", "electro"],
  transportPlanning: ["cars", "business"],
  driving: ["cars"],
  programming: ["digital"],
  pcNetworks: ["digital"],
  visualDigital: ["design", "digital"],
  officeWork: ["digital", "business"],
  electronics: ["electro"],
  electricalInstall: ["electro"],
  metalwork: ["engineering"],
  machineCare: ["engineering"],
  building: ["building"],
  plumbing: ["building"],
  woodwork: ["wood"],
  technicalDrawing: ["building", "engineering"],
  labExperiments: ["science"],
  plants: ["nature"],
  animals: ["nature"],
  forestOutdoor: ["nature"],
  nursing: ["health"],
  kids: ["people"],
  socialHelp: ["people"],
  rescue: ["safety"],
  beauty: ["beauty"],
  massage: ["health", "beauty"],
  sport: ["sport"],
  selling: ["business"],
  money: ["business"],
  lawRules: ["business", "safety"],
  drawing: ["design"],
  productDesign: ["design"],
  sewing: ["fashion"],
  artCraft: ["design"],
  music: ["music"],
  stage: ["music"],
  reading: ["general"],
  mathPhysics: ["general"],
};

/** Quick-quiz categories of a specialization name. */
export const specializationCategories = (name: string): Category[] => {
  const found = new Set<Category>();
  for (const activity of specializationActivities(name)) ACTIVITY_CATEGORIES[activity].forEach((category) => found.add(category));
  return [...found];
};
