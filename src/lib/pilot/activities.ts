import type { PictogramName } from "../pictograms";
/**
 * Pilot interest quiz: concrete activities, one per item, grouped into areas the student picks first.
 * Things the original quiz merged are separate here: cooking / travel services / languages; car repair / car
 * electronics / transport organisation; building apps / visual work / everyday computer use.
 * Wording follows O*NET Interest Profiler practice: short, specific, no job titles, no school names.
 */

export const ACTIVITY_IDS = [
  // Jídlo a služby
  "cooking",
  "baking",
  "meat",
  "serving",
  // Cestování a jazyky
  "tripPlanning",
  "languages",
  "guiding",
  // Auta a doprava
  "carRepair",
  "carElectronics",
  "transportPlanning",
  "driving",
  // Počítače
  "programming",
  "pcNetworks",
  "visualDigital",
  "officeWork",
  // Elektro
  "electronics",
  "electricalInstall",
  // Stroje a kov
  "metalwork",
  "machineCare",
  // Stavby a dřevo
  "building",
  "plumbing",
  "woodwork",
  "technicalDrawing",
  // Příroda a věda
  "labExperiments",
  "plants",
  "animals",
  "forestOutdoor",
  // Lidé, zdraví a bezpečnost
  "nursing",
  "kids",
  "socialHelp",
  "rescue",
  "beauty",
  "massage",
  "sport",
  // Obchod a úřad
  "selling",
  "money",
  "lawRules",
  // Umění a design
  "drawing",
  "productDesign",
  "sewing",
  "artCraft",
  "music",
  "stage",
  // Studium a teorie
  "reading",
  "mathPhysics",
] as const;

export type ActivityId = (typeof ACTIVITY_IDS)[number];

export const isActivityId = (value: string): value is ActivityId => (ACTIVITY_IDS as readonly string[]).includes(value);

/** One concrete activity; `short` is used inside explanations ("Baví tě: …"). */
export type Activity = { id: ActivityId; label: string; short: string };

export const ACTIVITIES: Record<ActivityId, Activity> = {
  cooking: { id: "cooking", label: "Vařit jídla a zkoušet nové recepty", short: "vaření" },
  baking: { id: "baking", label: "Péct a zdobit dorty, zákusky nebo cukroví", short: "pečení a zdobení" },
  meat: { id: "meat", label: "Zpracovávat maso a vyrábět uzeniny", short: "zpracování masa" },
  serving: { id: "serving", label: "Obsluhovat hosty v kavárně, restauraci nebo na recepci", short: "obsluha hostů" },
  tripPlanning: { id: "tripPlanning", label: "Plánovat výlet: trasu, ubytování a program", short: "plánování výletů" },
  languages: { id: "languages", label: "Domlouvat se v cizím jazyce", short: "cizí jazyky" },
  guiding: { id: "guiding", label: "Provádět lidi po městě nebo po památce a vyprávět jim o ní", short: "provázení lidí" },
  carRepair: { id: "carRepair", label: "Opravovat motor, brzdy nebo podvozek auta či motorky", short: "opravy aut" },
  carElectronics: {
    id: "carElectronics",
    label: "Hledat závadu v elektronice auta (světla, čidla, diagnostika)",
    short: "elektronika aut",
  },
  transportPlanning: {
    id: "transportPlanning",
    label: "Plánovat, jak a kdy se zboží nebo lidé dopraví na místo",
    short: "organizace dopravy",
  },
  driving: { id: "driving", label: "Řídit a obsluhovat velká vozidla, vlaky nebo lodě", short: "řízení vozidel" },
  programming: { id: "programming", label: "Programovat aplikaci, hru nebo web", short: "programování" },
  pcNetworks: { id: "pcNetworks", label: "Sestavit počítač, nastavit síť nebo opravit, co nejde", short: "počítače a sítě" },
  visualDigital: { id: "visualDigital", label: "Upravovat fotky, stříhat videa nebo dělat grafiku", short: "grafika a video" },
  officeWork: { id: "officeWork", label: "Psát dokumenty a dělat tabulky na počítači", short: "práce s dokumenty a tabulkami" },
  electronics: { id: "electronics", label: "Zapojit elektronický obvod nebo spájet součástky", short: "elektronika" },
  electricalInstall: {
    id: "electricalInstall",
    label: "Natáhnout elektroinstalaci a zapojit zásuvky nebo světla v domě",
    short: "elektroinstalace",
  },
  metalwork: { id: "metalwork", label: "Vyrábět součástky z kovu na soustruhu, frézce nebo svářet", short: "výroba z kovu" },
  machineCare: { id: "machineCare", label: "Seřídit nebo opravit stroj, který se porouchal", short: "opravy strojů" },
  building: { id: "building", label: "Zdít, betonovat nebo montovat stavbu", short: "stavění" },
  plumbing: { id: "plumbing", label: "Zapojit vodu, odpad nebo topení", short: "voda a topení" },
  woodwork: { id: "woodwork", label: "Vyrobit něco ze dřeva, třeba poličku nebo stůl", short: "práce se dřevem" },
  technicalDrawing: {
    id: "technicalDrawing",
    label: "Kreslit plán nebo technický výkres, třeba na počítači",
    short: "technické kreslení",
  },
  labExperiments: { id: "labExperiments", label: "Dělat pokusy a rozbory v laboratoři", short: "pokusy v laboratoři" },
  plants: { id: "plants", label: "Pěstovat rostliny a starat se o zahradu", short: "pěstování rostlin" },
  animals: { id: "animals", label: "Starat se o zvířata a pozorovat, jestli jsou zdravá", short: "péče o zvířata" },
  forestOutdoor: { id: "forestOutdoor", label: "Pracovat venku v lese nebo v krajině", short: "práce v přírodě" },
  nursing: { id: "nursing", label: "Pečovat o nemocného nebo zraněného člověka", short: "péče o nemocné" },
  kids: { id: "kids", label: "Vymýšlet program pro děti a učit je něco nového", short: "práce s dětmi" },
  socialHelp: { id: "socialHelp", label: "Pomáhat starším lidem nebo lidem v těžké situaci", short: "pomoc lidem" },
  rescue: { id: "rescue", label: "Zasahovat u požáru, nehody nebo chránit lidi", short: "záchrana a ochrana lidí" },
  beauty: { id: "beauty", label: "Stříhat a upravovat vlasy, nehty nebo líčit", short: "péče o vzhled" },
  massage: { id: "massage", label: "Masírovat a pomáhat lidem uvolnit se po námaze", short: "masáže" },
  sport: { id: "sport", label: "Sportovat a pravidelně trénovat", short: "sport" },
  selling: { id: "selling", label: "Prodávat a radit zákazníkům, co si vybrat", short: "prodej a zákazníci" },
  money: { id: "money", label: "Počítat rozpočet, ceny a hlídat, kam jdou peníze", short: "peníze a rozpočty" },
  lawRules: { id: "lawRules", label: "Zjišťovat, co říkají pravidla a zákony, a vyřizovat úřední věci", short: "pravidla a úřady" },
  drawing: { id: "drawing", label: "Kreslit nebo malovat", short: "kreslení" },
  productDesign: { id: "productDesign", label: "Navrhnout vzhled věci, nábytku nebo pokoje", short: "navrhování věcí a interiérů" },
  sewing: { id: "sewing", label: "Šít oblečení nebo navrhovat, jak bude vypadat", short: "šití a móda" },
  artCraft: { id: "artCraft", label: "Tvořit z keramiky, skla, kovu nebo kamene", short: "umělecká řemesla" },
  music: { id: "music", label: "Hrát na hudební nástroj nebo zpívat", short: "hudba" },
  stage: { id: "stage", label: "Tančit nebo hrát divadlo", short: "tanec a divadlo" },
  reading: { id: "reading", label: "Číst, psát texty a přemýšlet o dějinách a společnosti", short: "čtení a psaní" },
  mathPhysics: { id: "mathPhysics", label: "Řešit matematické nebo fyzikální úlohy", short: "matematika a fyzika" },
};

export type Area = { id: string; label: string; icon: PictogramName; activities: ActivityId[] };

/** The student first picks areas; only their activities are rated, so a pass stays short. */
export const AREAS: readonly Area[] = [
  { id: "food", label: "Jídlo a služby hostům", icon: "fork-and-knife-with-plate", activities: ["cooking", "baking", "meat", "serving"] },
  { id: "travel", label: "Cestování a jazyky", icon: "globe-showing-europe-africa", activities: ["tripPlanning", "languages", "guiding"] },
  { id: "cars", label: "Auta a doprava", icon: "automobile", activities: ["carRepair", "carElectronics", "transportPlanning", "driving"] },
  { id: "computers", label: "Počítače", icon: "laptop", activities: ["programming", "pcNetworks", "visualDigital", "officeWork"] },
  { id: "electro", label: "Elektro", icon: "high-voltage", activities: ["electronics", "electricalInstall"] },
  { id: "machines", label: "Stroje a kov", icon: "gear", activities: ["metalwork", "machineCare"] },
  { id: "building", label: "Stavby a dřevo", icon: "brick", activities: ["building", "plumbing", "woodwork", "technicalDrawing"] },
  { id: "nature", label: "Příroda a laboratoř", icon: "seedling", activities: ["labExperiments", "plants", "animals", "forestOutdoor"] },
  { id: "people", label: "Lidé a zdraví", icon: "handshake", activities: ["nursing", "kids", "socialHelp", "rescue", "beauty", "massage", "sport"] },
  { id: "business", label: "Obchod a úřad", icon: "briefcase", activities: ["selling", "money", "lawRules"] },
  { id: "art", label: "Umění a design", icon: "artist-palette", activities: ["drawing", "productDesign", "sewing", "artCraft", "music", "stage"] },
  { id: "study", label: "Učení a teorie", icon: "books", activities: ["reading", "mathPhysics"] },
];

/** Every activity sits in exactly one area (checked by the tests). */
export const areaOfActivity = (activity: ActivityId) => AREAS.find((area) => area.activities.includes(activity));

/**
 * One scale for every activity. "Nevím / nezkoušel(a) jsem" is a separate answer that does not count:
 * it is stored as null and left out of every average.
 */
export const RATING_SCALE = [
  { value: 0, label: "Vůbec" },
  { value: 1, label: "Spíš ne" },
  { value: 2, label: "Spíš ano" },
  { value: 3, label: "Moc" },
] as const;
export type Rating = 0 | 1 | 2 | 3;
export const UNKNOWN_LABEL = "Nevím / nezkoušel(a) jsem";

/** Ratings: a number on the scale, null = "Nevím", missing = not asked. */
export type Ratings = Partial<Record<ActivityId, Rating | null>>;

export const isRating = (value: unknown): value is Rating => value === 0 || value === 1 || value === 2 || value === 3;
