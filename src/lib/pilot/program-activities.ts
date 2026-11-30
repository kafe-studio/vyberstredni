import type { ActivityId } from "./activities";
import type { SkillArea } from "./skills";

/**
 * Pilot mapping: which concrete activities a program is about, by official program code.
 * main = core of the program (weight 2), extra = also taught or common in the job (weight 1).
 * Source: the program card on Infoabsolvent.cz (NPI ČR, "uplatnění absolventů", read 2026-11) or, for gymnázia,
 * lycea and art programs without a card text, the framework curriculum (RVP, MŠMT).
 *
 * Mapped by hand for the pilot and still to be reviewed by career counsellors. Programs that are not listed are
 * left to the catalog: the pilot quiz never guesses them from the code group.
 */

export type ProgramSource = "infoabsolvent" | "rvp";

export type ProgramProfile = {
  main: readonly ActivityId[];
  extra: readonly ActivityId[];
  /** A short look at what the students actually do. */
  sample: string;
  source: ProgramSource;
};

const P = (main: ActivityId[], extra: ActivityId[], sample: string, source: ProgramSource = "infoabsolvent"): ProgramProfile => ({
  main,
  extra,
  sample,
  source,
});

export const PROGRAM_PROFILES: Readonly<Record<string, ProgramProfile>> = {
  // Gastronomie, potraviny, cestovní ruch
  "65-51-H/01": P(["cooking", "serving"], ["selling"], "Příprava teplých i studených jídel, obsluha hostů a odborný výcvik přímo v kuchyni a v restauraci."),
  "29-54-H/01": P(["baking"], ["cooking", "selling"], "Výroba dortů, zákusků a cukrovinek, jejich zdobení a prodej; praxe v cukrářské dílně."),
  "29-53-H/01": P(["baking"], ["machineCare", "selling"], "Výroba chleba a pečiva, obsluha a základní údržba pekárenských strojů."),
  "29-56-H/01": P(["meat"], ["cooking", "machineCare", "selling"], "Zpracování masa, výroba uzenin a masných výrobků, obsluha strojů v masné výrobě."),
  "65-41-L/01": P(["cooking", "serving"], ["money", "languages", "selling"], "Odborný výcvik v kuchyni a restauraci doplněný o řízení provozu, kalkulace a cizí jazyk; končí maturitou."),
  "65-41-L/51": P(["cooking", "serving"], ["money", "languages", "selling"], "Nástavba pro vyučené kuchaře a číšníky: řízení gastronomického provozu, ekonomika, maturita."),
  "65-42-M/01": P(["serving", "languages"], ["cooking", "money", "tripPlanning"], "Hotelový provoz, recepce, stravovací služby, ekonomika a dva cizí jazyky."),
  "65-42-M/02": P(["tripPlanning", "languages"], ["guiding", "money", "selling"], "Sestavování zájezdů, práce cestovní kanceláře a průvodce, zeměpis cestovního ruchu a cizí jazyky."),
  "53-41-M/02": P(["nursing", "cooking"], ["labExperiments"], "Výživa a dietetika, příprava diet, péče o pacienty a praxe ve zdravotnických zařízeních."),

  // Auta a doprava
  "23-68-H/01": P(["carRepair"], ["carElectronics", "machineCare", "driving"], "Seřizování, údržba a opravy motorových vozidel v dílně; součástí bývá řidičský průkaz."),
  "26-57-H/01": P(["carElectronics", "electronics"], ["carRepair", "driving"], "Montáž, diagnostika a opravy elektrických a elektronických částí vozidel; příprava na řidičský průkaz skupiny C."),
  "39-41-L/01": P(["carElectronics", "carRepair"], ["electronics", "selling"], "Diagnostika a opravy vozidel včetně elektroniky, jednání se zákazníkem v servisu; končí maturitou."),
  "39-41-L/51": P(["carElectronics", "carRepair"], ["electronics", "selling"], "Nástavba pro vyučené: diagnostika vozidel, posuzování oprav a příjem zakázek v servisu, maturita."),
  "23-55-H/02": P(["carRepair", "metalwork"], ["machineCare"], "Opravy karosérií silničních i kolejových vozidel, práce s plechem, svařování a montáž příslušenství."),
  "23-61-H/01": P(["carRepair"], ["metalwork"], "Příprava povrchu a lakování karosérií a dalších výrobků, míchání barev."),
  "23-45-M/01": P(["carRepair", "machineCare"], ["technicalDrawing", "mathPhysics", "carElectronics"], "Konstrukce, údržba a diagnostika dopravních prostředků, technické výkresy a technická kontrola."),
  "37-41-M/01": P(["transportPlanning"], ["money", "languages", "lawRules"], "Organizace silniční, železniční i letecké dopravy, přepravní předpisy, ekonomika dopravy a jazyky."),
  "37-42-M/01": P(["transportPlanning", "money"], ["officeWork", "selling"], "Logistika, skladování a přeprava zboží, bankovní a pojišťovací služby."),
  "37-52-H/01": P(["driving", "transportPlanning"], ["lawRules"], "Obsluha železniční dopravní cesty, řízení posunu a provoz osobní i nákladní dopravy."),
  "23-65-H/02": P(["driving", "machineCare"], [], "Provoz plavidla, obsluha a údržba lodních strojů, práce lodníka na palubě."),
  "66-53-H/01": P(["transportPlanning"], ["officeWork", "selling"], "Příjem, uskladnění a výdej zboží, evidence zásob v obchodě nebo logistickém centru."),
  "23-45-L/02": P(["machineCare"], ["electronics", "mathPhysics", "technicalDrawing"], "Údržba a opravy letadel, jejich motorů a avioniky; končí maturitou."),
  "23-65-H/03": P(["driving", "machineCare"], ["building", "carRepair"], "Obsluha silničních a stavebních strojů při stavbě a údržbě silnic, jejich údržba a servis."),
  "37-51-H/01": P(["transportPlanning"], ["selling", "officeWork"], "Příjem, třídění a doručování zásilek, práce na poštovní přepážce a s pokladnou."),

  // Počítače a média
  "18-20-M/01": P(["programming", "pcNetworks"], ["mathPhysics", "visualDigital", "officeWork"], "Programování, počítačové sítě, správa systémů a hardware; podle školy i grafika nebo kybernetická bezpečnost."),
  "26-45-M/01": P(["pcNetworks", "electronics"], ["programming", "mathPhysics"], "Telekomunikační a datové sítě, jejich montáž, oživování a správa, základy elektroniky."),
  "82-41-M/17": P(["visualDigital", "drawing"], ["programming", "productDesign"], "Animace, video, webová a herní grafika, 3D a interaktivní média."),
  "82-41-M/05": P(["drawing", "visualDigital"], ["productDesign"], "Grafický design, typografie, plakáty, logotypy a příprava tiskovin."),
  "34-53-L/01": P(["visualDigital"], ["drawing", "officeWork"], "Příprava grafických dat pro tisk a web, zpracování obrazu a sazba; končí maturitou."),
  "34-53-H/01": P(["visualDigital"], ["drawing", "officeWork"], "Zpracování textu a obrazu pro tisk, retuše, sazba a příprava tiskových forem."),
  "34-52-H/01": P(["machineCare"], ["visualDigital"], "Obsluha a seřizování tiskových strojů, příprava tiskových forem a kontrola kvality tisku."),
  "34-52-L/01": P(["machineCare", "visualDigital"], ["mathPhysics"], "Moderní tiskové technologie, příprava dat pro tisk a posouzení kvality tiskovin; končí maturitou."),
  "34-41-M/01": P(["visualDigital"], ["money", "selling", "machineCare"], "Technologie tisku a příprava tiskovin, ekonomika a obchod polygrafické výroby."),
  "34-42-M/01": P(["productDesign", "machineCare"], ["visualDigital", "programming"], "Návrh a grafická úprava obalů, obsluha, seřizování a programování linek na jejich výrobu."),
  "72-41-M/01": P(["reading", "officeWork"], ["languages", "lawRules"], "Práce knihovny a archivu, informační systémy, vyhledávání a zpracování informací."),
  "63-41-M/02": P(["money", "officeWork"], ["languages", "selling", "lawRules"], "Účetnictví, ekonomika, písemná komunikace na počítači a dva cizí jazyky."),

  // Elektro
  "26-41-M/01": P(["electronics", "mathPhysics"], ["electricalInstall", "programming", "technicalDrawing"], "Elektrotechnika, elektronika, automatizace a měření; projekty a programování řídicích systémů."),
  "26-41-L/01": P(["electronics", "electricalInstall"], ["programming", "machineCare"], "Montáž, oživování a servis elektrických zařízení a automatizace, praxe v dílnách; končí maturitou."),
  "26-41-L/52": P(["electronics", "electricalInstall"], ["machineCare"], "Nástavba pro vyučené elektrikáře: provozní elektrotechnika, měření a servis, maturita."),
  "26-51-H/01": P(["electricalInstall"], ["electronics", "machineCare"], "Elektroinstalace, montáž a údržba elektrických zařízení, odborný výcvik."),
  "26-51-H/02": P(["electricalInstall"], ["machineCare", "building"], "Silnoproudé rozvody a instalace v budovách i v průmyslu, údržba elektrických zařízení."),
  "26-52-H/01": P(["electronics", "machineCare"], ["electricalInstall"], "Servis a opravy elektrických přístrojů a zařízení, včetně automatizovaných linek."),
  "26-41-L/51": P(["electronics", "electricalInstall"], ["programming", "machineCare"], "Nástavba pro vyučené v elektrooborech: elektrotechnika, automatizace, měření a servis, maturita."),
  "39-41-L/02": P(["plumbing", "electricalInstall"], ["machineCare", "technicalDrawing"], "Rozvody vody, topení a plynu i elektroinstalace v budovách, měření a regulace; končí maturitou."),
  "26-59-H/01": P(["pcNetworks", "electricalInstall"], ["electronics"], "Montáž a údržba telekomunikačních a datových sítí, kabelových tras a zabezpečovacích zařízení."),

  // Stroje a kov
  "23-41-M/01": P(["technicalDrawing", "mathPhysics"], ["metalwork", "machineCare", "programming"], "Konstruování ve CAD, technologie výroby, mechanika a programování CNC strojů."),
  "23-56-H/01": P(["metalwork"], ["machineCare", "technicalDrawing"], "Soustružení, frézování a broušení kovových součástí na klasických i CNC strojích."),
  "23-51-H/01": P(["metalwork", "machineCare"], ["technicalDrawing"], "Výroba, montáž a opravy strojních dílů, zámečnické práce, svařování."),
  "23-45-L/01": P(["machineCare", "metalwork"], ["programming", "technicalDrawing"], "Seřizování a obsluha CNC obráběcích strojů a výrobních linek; končí maturitou."),
  "23-52-H/01": P(["metalwork"], ["machineCare", "technicalDrawing"], "Přesná výroba a údržba nástrojů, forem a měřidel."),
  "23-43-L/51": P(["machineCare", "technicalDrawing"], ["metalwork", "officeWork"], "Nástavba pro vyučené ve strojírenství: řízení provozu, technologie a kontrola výroby, maturita."),
  "41-55-H/01": P(["machineCare", "carRepair"], ["metalwork", "driving"], "Opravy a seřizování traktorů a zemědělských strojů, diagnostika, svařování."),
  "23-55-H/01": P(["metalwork", "building"], ["technicalDrawing"], "Zpracování plechu, výroba a montáž okapů, oplechování střech a vzduchotechniky."),
  "23-44-L/01": P(["machineCare", "metalwork"], ["technicalDrawing", "electronics", "programming"], "Montáž, seřizování, kontrola a servis strojů a zařízení včetně CNC; končí maturitou."),
  "23-62-H/01": P(["machineCare"], ["metalwork", "electronics"], "Sestavování, seřizování a opravy přesných přístrojů a mechanismů, například vah nebo optiky."),
  "21-55-H/01": P(["metalwork"], ["machineCare"], "Tavení kovů, výroba forem a jader a odlévání kovových součástí ve slévárně."),
  "23-65-H/01": P(["machineCare"], [], "Obsluha a údržba energetických zařízení a strojů v elektrárnách, teplárnách a dolech."),
  "21-53-H/01": P(["woodwork", "technicalDrawing"], ["metalwork"], "Výroba dřevěných modelů pro slévárny podle výkresů, práce na dřevoobráběcích strojích."),
  "41-56-H/02": P(["machineCare"], ["forestOutdoor", "metalwork", "driving"], "Opravy, údržba a seřizování lesnických strojů, výroba a renovace náhradních dílů."),
  "41-54-H/01": P(["metalwork", "animals"], ["machineCare"], "Kování koní a úprava paznehtů, kovářské práce a opravy zemědělské techniky."),

  // Stavby a dřevo
  "36-47-M/01": P(["technicalDrawing", "building"], ["mathPhysics", "money"], "Stavební konstrukce, kreslení projektů ve CAD, rozpočty a řízení stavby."),
  "36-44-L/51": P(["building", "technicalDrawing"], ["money"], "Nástavba pro vyučené ve stavebnictví: příprava a vedení staveb, maturita."),
  "36-67-H/01": P(["building"], ["technicalDrawing"], "Zdění, omítky, obklady a zateplování, čtení stavebních výkresů."),
  "36-52-H/01": P(["plumbing"], ["building", "metalwork"], "Montáž rozvodů vody, kanalizace a topení, svařování a pájení potrubí."),
  "36-64-H/01": P(["woodwork", "building"], ["technicalDrawing"], "Výroba a montáž tesařských konstrukcí, krovů a dřevostaveb."),
  "33-56-H/01": P(["woodwork"], ["productDesign", "technicalDrawing"], "Výroba nábytku a dřevěných výrobků, práce na dřevoobráběcích strojích."),
  "33-42-M/01": P(["woodwork", "technicalDrawing"], ["productDesign", "mathPhysics"], "Konstrukce nábytku, technologie zpracování dřeva a řízení výroby."),
  "36-45-M/01": P(["plumbing", "technicalDrawing"], ["electricalInstall", "mathPhysics"], "Projektování vytápění, vzduchotechniky, vody a plynu v budovách."),
  "39-41-H/01": P(["building"], ["drawing", "productDesign"], "Malování interiérů, natírání a lakování, dekorativní techniky."),
  "36-46-M/01": P(["technicalDrawing", "mathPhysics"], ["forestOutdoor", "officeWork"], "Měření v terénu, tvorba map a práce s geografickými systémy a katastrem."),
  "36-69-H/01": P(["building"], ["woodwork"], "Montáž, údržba a opravy střešních krytin, práce ve výškách."),
  "36-66-H/01": P(["building"], ["technicalDrawing"], "Montáž sádrokartonových příček, podhledů a podkroví, čtení stavebních výkresů."),
  "36-56-H/01": P(["building"], ["plumbing", "lawRules"], "Čištění, kontrola a revize komínů a spalinových cest podle předpisů."),
  "36-59-H/01": P(["building"], ["woodwork"], "Pokládka a renovace podlah ze dřeva, PVC, koberců a dalších materiálů."),
  "36-62-H/01": P(["building"], [], "Řezání a osazování skla do oken a dveří, výroba zrcadel a skleněných stěn."),
  "36-52-H/02": P(["plumbing"], ["metalwork", "lawRules"], "Montáž a údržba plynovodů a domovních rozvodů plynu, revize a bezpečnost."),
  "36-58-H/01": P(["plumbing"], ["building", "machineCare"], "Montáž a opravy vodovodů a kanalizací, obsluha vodárenských zařízení."),
  "33-42-L/51": P(["woodwork", "technicalDrawing"], ["money", "productDesign"], "Nástavba pro vyučené: technická příprava a řízení výroby nábytku a dřevěných konstrukcí, maturita."),
  "33-41-L/01": P(["woodwork", "machineCare"], ["technicalDrawing", "programming"], "Obsluha, seřizování a údržba strojů a linek na výrobu nábytku, řízení výroby; končí maturitou."),
  "33-59-H/01": P(["sewing", "woodwork"], ["productDesign"], "Výroba a opravy čalouněného nábytku a potahů, dekoratérské práce."),

  // Příroda a laboratoř
  "28-44-M/01": P(["labExperiments"], ["mathPhysics", "officeWork"], "Chemické rozbory a laboratorní technika, analytická chemie, ochrana prostředí."),
  "16-01-M/01": P(["forestOutdoor", "labExperiments"], ["plants", "animals", "lawRules"], "Ochrana přírody, rozbory vody a půdy, práce v terénu a ekologické předpisy."),
  "41-41-M/01": P(["plants", "animals"], ["money", "machineCare", "driving"], "Pěstování rostlin, chov zvířat, zemědělská technika a ekonomika farmy."),
  "41-44-M/01": P(["plants"], ["productDesign", "selling"], "Pěstování květin, ovoce a zeleniny, sadovnické úpravy a floristika."),
  "41-52-H/01": P(["plants"], ["forestOutdoor", "productDesign"], "Pěstování rostlin, zakládání a údržba zahrad, floristika."),
  "43-41-M/01": P(["animals"], ["labExperiments"], "Veterinární péče o zvířata, laboratorní rozbory, hygiena potravin živočišného původu."),
  "41-46-M/01": P(["forestOutdoor"], ["animals", "plants", "driving"], "Pěstování a ochrana lesa, myslivost, těžba dřeva a lesnická technika."),
  "41-51-H/01": P(["plants", "animals"], ["machineCare", "driving"], "Pěstování plodin, chov hospodářských zvířat a obsluha zemědělské techniky."),
  "41-43-M/02": P(["animals"], ["labExperiments", "money"], "Chov a výživa zvířat, plemenitba, podle zaměření i chov koní a jezdectví."),
  "29-42-M/01": P(["labExperiments"], ["cooking", "mathPhysics"], "Laboratorní rozbory potravin – chemické i mikrobiologické, kontrola jakosti."),
  "53-43-M/01": P(["labExperiments"], ["nursing", "mathPhysics"], "Vyšetření krve a dalších vzorků v klinické laboratoři, mikrobiologie, biochemie."),
  "41-56-H/01": P(["forestOutdoor", "machineCare"], ["driving"], "Těžba dřeva, obsluha a údržba lesnických strojů a motorových pil, pěstování lesa."),
  "41-53-H/02": P(["animals", "sport"], [], "Chov, ošetřování a výcvik koní, jezdectví a dostihový sport."),
  "41-45-M/01": P(["machineCare", "driving"], ["carRepair", "selling", "plants"], "Zemědělská a dopravní technika, její provoz, diagnostika a opravy; služby a prodej techniky."),
  "41-45-L/51": P(["machineCare"], ["driving", "forestOutdoor", "plants"], "Nástavba pro vyučené: provoz a opravy zemědělské a lesnické techniky, maturita."),
  "41-51-H/02": P(["animals"], ["plants", "selling"], "Chov včelstev, získávání a zpracování medu a dalších včelích produktů."),
  "41-44-L/51": P(["plants"], ["money", "selling"], "Nástavba pro vyučené zahradníky: pěstování, sadovnictví, ekonomika a poradenství, maturita."),
  "28-52-H/01": P(["labExperiments"], ["machineCare"], "Laboratorní rozbory a obsluha zařízení v chemické a farmaceutické výrobě."),
  "28-42-L/01": P(["labExperiments", "machineCare"], ["mathPhysics"], "Řízení chemické výroby, obsluha zařízení a laboratorní kontrola; končí maturitou."),
  "28-42-L/51": P(["labExperiments", "machineCare"], ["mathPhysics"], "Nástavba pro vyučené: chemické výroby a jejich laboratorní kontrola, maturita."),
  "16-02-M/01": P(["labExperiments", "lawRules"], ["forestOutdoor", "officeWork"], "Ochrana životního prostředí v podnicích, rozbory, odpady a ekologické předpisy."),
  "29-51-H/01": P(["machineCare"], ["cooking", "labExperiments"], "Obsluha výrobních linek v mlékárně, pivovaru nebo konzervárně a hodnocení kvality potravin."),
  "29-41-M/01": P(["labExperiments"], ["cooking", "machineCare", "money"], "Technologie výroby potravin, rozbory a kontrola jakosti, řízení provozu."),
  "29-41-L/51": P(["labExperiments"], ["cooking", "machineCare", "money"], "Nástavba pro vyučené: technologie výroby potravin, kontrola jakosti a řízení provozu, maturita."),

  // Lidé, zdraví, bezpečnost, péče o vzhled
  "53-41-M/03": P(["nursing"], ["socialHelp"], "Ošetřovatelská péče o pacienty, první pomoc, anatomie a praxe v nemocnici."),
  "53-41-H/01": P(["nursing"], ["socialHelp"], "Základní ošetřovatelská péče o nemocné a seniory, praxe ve zdravotnických a sociálních zařízeních."),
  "75-31-M/01": P(["kids"], ["music", "drawing", "sport", "stage"], "Pedagogika a psychologie, hry s dětmi, hudební, výtvarná a pohybová výchova, praxe ve školce."),
  "75-41-M/01": P(["socialHelp"], ["nursing", "lawRules", "kids"], "Sociální služby, péče o klienty, psychologie a sociální právo, praxe v zařízeních."),
  "68-42-M/01": P(["rescue", "lawRules"], ["sport"], "Právo, kriminalistika, bezpečnostní služby, sebeobrana a tělesná příprava."),
  "39-08-M/01": P(["rescue"], ["machineCare", "sport"], "Požární taktika a prevence, požární technika, chemie a fyzická příprava."),
  "69-51-H/01": P(["beauty"], ["selling", "drawing"], "Stříhání, barvení a úprava vlasů, účesová tvorba, praxe v salonu."),
  "69-41-L/01": P(["beauty"], ["massage", "selling"], "Kosmetické ošetření pleti, líčení, manikúra a pedikúra; končí maturitou."),
  "69-41-L/02": P(["massage"], ["sport", "nursing"], "Sportovní a rekondiční masáže, anatomie a regenerace; končí maturitou."),
  "53-41-M/04": P(["massage", "nursing"], ["sport"], "Léčebné a rehabilitační masáže, anatomie a fyziologie, praxe ve zdravotnictví."),
  "69-53-H/01": P(["massage"], ["sport"], "Sportovní a rekondiční masáže, anatomie a regenerace, praxe s klienty."),
  "68-42-L/51": P(["rescue", "lawRules"], ["sport"], "Nástavba pro vyučené: právo, veřejný pořádek, bezpečnostní služby a tělesná příprava, maturita."),
  "53-44-M/03": P(["artCraft"], ["nursing", "labExperiments"], "Výroba zubních náhrad z kovu, keramiky a plastů v zubní laboratoři, anatomie zubů."),
  "69-41-L/52": P(["beauty"], ["selling", "money"], "Nástavba pro vyučené kadeřníky: účesová tvorba, poradenství a vedení salonu, maturita."),
  "75-41-L/51": P(["socialHelp"], ["nursing", "lawRules"], "Nástavba pro vyučené: přímá péče o klienty sociálních služeb, osobní asistence a sociální právo, maturita."),
  "82-51-H/05": P(["beauty"], ["drawing", "stage"], "Výroba paruk a masek podle výtvarných návrhů a líčení herců pro divadlo a film."),

  // Obchod a úřad
  "63-41-M/01": P(["money", "selling"], ["officeWork", "lawRules"], "Ekonomika, účetnictví, marketing a podnikání, práce na počítači."),
  "66-51-H/01": P(["selling"], ["money"], "Prodej a poradenství zákazníkům, zbožíznalství, práce s pokladnou."),
  "66-41-L/01": P(["selling", "money"], ["officeWork", "languages"], "Nákup a prodej zboží, marketing, obchodní jednání; končí maturitou."),
  "68-43-M/01": P(["lawRules", "officeWork"], ["money", "reading"], "Právo, veřejná správa a úřední korespondence, ekonomika."),
  "64-41-L/51": P(["money", "selling"], ["lawRules", "officeWork"], "Nástavba pro vyučené: jak vést vlastní firmu, účetnictví a marketing, maturita."),

  // Umění a design
  "82-41-M/07": P(["sewing", "drawing"], ["productDesign", "stage"], "Navrhování a šití modelů oděvů a kostýmů, kresba a modelování."),
  "31-58-H/01": P(["sewing"], ["productDesign"], "Šití dámských i pánských oděvů, střihy a úpravy oblečení."),
  "82-41-M/11": P(["productDesign", "drawing"], ["woodwork", "technicalDrawing"], "Navrhování nábytku a interiérů, kresba, modelování a technické výkresy."),
  "82-41-M/04": P(["productDesign", "drawing"], ["technicalDrawing", "visualDigital"], "Design výrobků od skici přes model po 3D návrh na počítači."),
  "82-41-M/02": P(["visualDigital"], ["drawing", "productDesign"], "Výtvarná a reportážní fotografie, práce ve studiu a úprava fotografií."),
  "34-56-L/01": P(["visualDigital"], ["selling", "drawing"], "Zakázková a reklamní fotografie, technika fotografování a zpracování obrazu; končí maturitou."),
  "66-52-H/01": P(["productDesign"], ["drawing", "selling"], "Aranžování výloh a prodejních prostor, propagace, výroba dekorací."),
  "82-51-H/01": P(["artCraft", "metalwork"], ["drawing"], "Ruční výroba uměleckých předmětů z kovu, kování a opravy historických prací."),
  "82-44-M/01": P(["music"], ["stage", "kids"], "Hra na nástroj, hudební teorie a souhra; přijímačky obsahují talentovou zkoušku.", "rvp"),
  "82-46-M/01": P(["stage"], ["music", "sport"], "Klasický a současný tanec, taneční průprava a jevištní praxe; talentová zkouška.", "rvp"),
  "82-47-M/01": P(["stage", "music"], ["reading"], "Herectví, zpěv a pohyb na jevišti, práce s textem; talentová zkouška.", "rvp"),
  "66-42-L/51": P(["drawing", "productDesign"], ["visualDigital", "selling"], "Nástavba pro vyučené: užitá grafika, aranžérská tvorba a propagační práce, maturita."),
  "82-45-P/01": P(["music"], ["stage"], "Klasický nebo populární zpěv, hudební teorie a jevištní pohyb; talentová zkouška.", "rvp"),
  "82-45-M/01": P(["music"], ["stage"], "Pěvecká průprava, hudební teorie a jevištní pohyb; talentová zkouška.", "rvp"),
  "82-44-P/01": P(["music"], ["stage", "kids"], "Hra na nástroj, hudební teorie, komorní a orchestrální hra; talentová zkouška.", "rvp"),
  "82-47-P/01": P(["stage"], ["music", "reading"], "Herectví, práce s hlasem a pohybem, divadelní praxe; talentová zkouška.", "rvp"),
  "82-46-P/01": P(["stage", "sport"], ["music"], "Klasický, současný nebo lidový tanec, taneční průprava a jevištní praxe; talentová zkouška.", "rvp"),
  "82-41-M/01": P(["drawing"], ["productDesign", "artCraft"], "Malba v interiérech a architektuře, kresba a malba, podle zaměření i scénografie."),
  "82-41-M/03": P(["productDesign", "drawing"], ["stage", "woodwork"], "Návrh a realizace divadelních scén, výstav a expozic, modely a výtvarná příprava."),
  "82-41-M/06": P(["artCraft", "productDesign"], ["drawing", "metalwork"], "Návrh a výroba šperků a předmětů z kovu a drahých kamenů."),
  "82-41-M/12": P(["artCraft", "productDesign"], ["drawing"], "Návrh a výroba užitkové a dekorativní keramiky a porcelánu, modelování a glazování."),
  "82-41-M/13": P(["artCraft", "productDesign"], ["drawing"], "Návrh a realizace skleněných předmětů a světelných objektů, kresba a modelování."),
  "82-41-M/14": P(["sewing", "drawing"], ["productDesign"], "Návrh a realizace textilií, tkaní, potisk a textilní design."),
  "82-41-M/16": P(["artCraft"], ["drawing", "productDesign"], "Sochařské práce z kamene, kopie soch, architektonické prvky a modelování."),
  "82-42-M/01": P(["artCraft"], ["labExperiments", "reading", "drawing"], "Restaurování uměleckořemeslných předmětů a památek, dějiny umění, materiály a chemie."),
  "82-51-H/02": P(["woodwork"], ["drawing", "productDesign"], "Ruční výroba a opravy stylového nábytku a řezbářské práce podle návrhů."),
  "82-51-H/03": P(["artCraft"], ["metalwork", "drawing"], "Výroba a opravy šperků z drahých kovů a kamenů podle předloh i vlastních návrhů."),
  "82-51-H/04": P(["artCraft"], ["drawing"], "Ruční výroba užitkové i dekorativní keramiky na kruhu i do forem, glazování a pálení."),
  "82-51-L/01": P(["artCraft", "metalwork"], ["drawing"], "Umělecké kovářství, zámečnictví, pasířství nebo rytectví, obnova historických předmětů; končí maturitou."),
  "82-51-L/02": P(["woodwork"], ["drawing", "productDesign", "sewing"], "Náročné truhlářské a řezbářské výrobky, čalounění a obnova historického nábytku; končí maturitou."),
  "82-51-L/06": P(["woodwork", "music"], ["artCraft"], "Ruční stavba a opravy strunných, klávesových nebo dechových nástrojů; končí maturitou."),
  "82-51-L/51": P(["artCraft"], ["woodwork", "drawing"], "Nástavba pro vyučené v uměleckých řemeslech: náročnější práce podle návrhů výtvarníka, maturita."),
  "28-57-H/01": P(["artCraft"], ["drawing", "machineCare"], "Výroba keramiky a porcelánu, modelování a ruční dekorování."),
  "28-58-H/01": P(["artCraft"], ["drawing", "machineCare"], "Tavení, foukání, broušení, malování a rytí skla."),
  "32-52-H/01": P(["sewing"], ["artCraft", "productDesign"], "Ruční i strojní výroba tašek, opasků, rukavic a sedlářských výrobků z kůže."),
  "31-43-M/01": P(["sewing", "technicalDrawing"], ["productDesign", "money"], "Konstrukce a modelování oděvů, technologie a řízení oděvní výroby."),
  "31-57-H/01": P(["machineCare"], ["sewing"], "Obsluha a seřizování strojů na výrobu přízí, tkanin a pletenin."),

  // Všeobecné studium
  "79-41-K/41": P(["reading", "mathPhysics"], ["languages", "labExperiments"], "Široký základ ze všech předmětů a dva cizí jazyky; příprava na vysokou školu.", "rvp"),
  "79-42-K/41": P(["sport"], ["reading", "mathPhysics", "languages"], "Všeobecné gymnaziální studium s rozšířenou sportovní přípravou.", "rvp"),
  "78-42-M/01": P(["mathPhysics", "technicalDrawing"], ["programming", "languages"], "Matematika, fyzika, technické kreslení a programování; příprava na technickou vysokou školu.", "rvp"),
  "78-42-M/02": P(["money"], ["languages", "officeWork", "lawRules"], "Všeobecné vzdělání s ekonomikou, účetnictvím a právem; příprava na vysokou školu.", "rvp"),
  "78-42-M/03": P(["kids", "reading"], ["music", "drawing", "sport"], "Pedagogika a psychologie se všeobecným základem; příprava na studium učitelství.", "rvp"),
  "78-42-M/04": P(["nursing", "labExperiments"], ["reading", "languages"], "Biologie, chemie a základy zdravotnictví; příprava na studium medicíny a zdravotnických oborů.", "rvp"),
  "78-42-M/05": P(["labExperiments", "mathPhysics"], ["plants", "animals", "languages"], "Chemie, biologie a ekologie s laboratorní praxí; příprava na přírodovědnou vysokou školu.", "rvp"),
  "78-42-M/06": P(["reading", "languages"], ["mathPhysics", "socialHelp"], "Všeobecné vzdělání se zaměřením podle školy (humanitní nebo přírodovědné), dva cizí jazyky.", "rvp"),
  "78-42-M/08": P(["reading", "mathPhysics"], ["languages", "labExperiments", "programming"], "Lyceum v pokusném ověřování: všeobecný základ a rozšířená výuka podle zaměření školy; příprava na vysokou školu.", "rvp"),
};

/**
 * Nástavby (L/5x): the field groups (first two digits of the code) of the apprenticeship programs each one builds
 * on. A nástavba is offered after an apprenticeship only when its group is listed here and the two share core
 * activities; a generic activity such as fixing machines alone would otherwise offer chemistry after printing.
 * Missing = open after any apprenticeship (only the shared activities decide).
 */
export const FOLLOW_UP_GROUPS: Readonly<Record<string, readonly string[]>> = {
  "65-41-L/51": ["65", "29"],
  "39-41-L/51": ["23", "26", "39", "41"],
  "26-41-L/52": ["26"],
  "26-41-L/51": ["26"],
  "23-43-L/51": ["21", "23", "41"],
  "36-44-L/51": ["36", "39"],
  "33-42-L/51": ["33", "36", "82"],
  "41-45-L/51": ["41"],
  "41-44-L/51": ["41"],
  "28-42-L/51": ["28"],
  "29-41-L/51": ["29"],
  "69-41-L/52": ["69", "82"],
  "75-41-L/51": ["53", "75"],
  "66-42-L/51": ["34", "66", "82"],
  "82-51-L/51": ["28", "82"],
};

/** Infoabsolvent program card: "65-42-M/02" → …/KartaOboru/6542M02. */
export const programSourceUrl = (code: string, source: ProgramSource) =>
  source === "infoabsolvent"
    ? `https://www.infoabsolvent.cz/Obory/KartaOboru/${code.replace(/[-/]/g, "")}`
    : "https://edu.gov.cz/dokumenty/rvp-ramcove-vzdelavaci-programy/";

/** How each activity uses the skills of the optional task block (shown with programs whose core it is). */
export const ACTIVITY_SKILL_USE: Partial<Record<ActivityId, Partial<Record<SkillArea, string>>>> = {
  cooking: { math: "Přepočítáváš receptury podle počtu porcí a hlídáš ceny surovin." },
  baking: { math: "Přepočítáváš suroviny v recepturách a odměřuješ přesná množství." },
  meat: { math: "Vážíš a přepočítáváš suroviny podle receptur a norem." },
  serving: { math: "Počítáš účty a vracíš peníze.", reading: "Domlouváš se s hosty a čteš objednávky." },
  tripPlanning: {
    math: "Skládáš rozpočet zájezdu a porovnáváš ceny.",
    reading: "Čteš podmínky dopravců, jízdní řády a nabídky ubytování.",
  },
  languages: { reading: "Pracuješ s texty v cizím jazyce a musíš jim rozumět přesně." },
  guiding: { reading: "Zpracováváš informace o místech a vyprávíš je srozumitelně." },
  carRepair: {
    logic: "Diagnostika je postupné vylučování možných příčin závady.",
    spatial: "Rozebíráš a skládáš díly podle nákresů a schémat.",
  },
  carElectronics: {
    logic: "Hledáš závadu v elektrickém obvodu krok za krokem.",
    math: "Měříš napětí a proud a porovnáváš je s předepsanými hodnotami.",
  },
  transportPlanning: {
    math: "Počítáš trasy, časy a náklady a čteš data v tabulkách.",
    logic: "Skládáš plán tak, aby na sebe jednotlivé kroky navazovaly.",
  },
  driving: { spatial: "Odhaduješ vzdálenosti a rozměry vozidla v prostoru." },
  programming: {
    logic: "Při programování hledáš chyby v kódu krok za krokem.",
    math: "Pracuješ s daty, tabulkami a algoritmy.",
  },
  pcNetworks: { logic: "Při hledání závady v síti postupně vylučuješ možné příčiny." },
  visualDigital: { spatial: "Pracuješ s kompozicí, perspektivou a prostorem v obraze." },
  officeWork: { math: "Pracuješ s tabulkami, vzorci a grafy.", reading: "Píšeš a kontroluješ úřední texty." },
  electronics: {
    logic: "Čteš schémata a hledáš, kde obvod nefunguje.",
    math: "Počítáš s Ohmovým zákonem a jednotkami.",
  },
  electricalInstall: { math: "Počítáš průřezy vodičů a zatížení obvodů.", spatial: "Plánuješ vedení kabelů v prostoru budovy." },
  metalwork: { spatial: "Čteš technické výkresy a představuješ si součást ze všech stran.", math: "Měříš s přesností na setiny milimetru." },
  machineCare: { logic: "Hledáš příčinu poruchy a ověřuješ ji měřením.", spatial: "Rozumíš sestavám a výkresům strojů." },
  building: { spatial: "Čteš stavební výkresy a převádíš je do skutečnosti.", math: "Počítáš plochy, objemy a spotřebu materiálu." },
  plumbing: { spatial: "Plánuješ vedení trubek v prostoru.", math: "Počítáš spády, délky a průtoky." },
  woodwork: { spatial: "Kreslíš a čteš výkresy nábytku a představuješ si spoje.", math: "Počítáš rozměry a spotřebu materiálu." },
  technicalDrawing: { spatial: "Kreslíš pohledy a řezy a představuješ si těleso v prostoru.", math: "Počítáš rozměry a měřítka." },
  labExperiments: {
    math: "Počítáš koncentrace a zpracováváš naměřená data.",
    reading: "Postupuješ přesně podle psaného postupu (pracovní návod).",
  },
  plants: { reading: "Čteš odborné návody k pěstování a ochraně rostlin." },
  animals: { reading: "Čteš odborné texty o výživě a zdraví zvířat." },
  forestOutdoor: { spatial: "Orientuješ se v mapě a v terénu." },
  nursing: { reading: "Čteš zdravotnickou dokumentaci a přesně dodržuješ postupy.", math: "Počítáš dávky léků a sleduješ hodnoty." },
  kids: { reading: "Připravuješ program a vysvětluješ srozumitelně." },
  socialHelp: { reading: "Pracuješ s pravidly sociálních služeb a dokumentací klientů." },
  rescue: { logic: "Rychle vyhodnocuješ situaci a volíš postup.", reading: "Učíš se a používáš právní předpisy." },
  beauty: { spatial: "Představuješ si tvar účesu nebo úpravy z různých stran." },
  massage: { reading: "Učíš se anatomii a dodržuješ postupy." },
  sport: {},
  selling: { math: "Počítáš ceny, slevy a marže." },
  money: { math: "Účtuješ, počítáš rozpočty, procenta a úroky.", logic: "Kontroluješ, jestli čísla v účetnictví sedí." },
  lawRules: { reading: "Čteš zákony a úřední texty a musíš jim rozumět přesně.", logic: "Posuzuješ, které pravidlo se na situaci vztahuje." },
  drawing: { spatial: "Pracuješ s tvarem, kompozicí a perspektivou." },
  productDesign: { spatial: "Navrhuješ předměty a prostory ve 3D." },
  sewing: { spatial: "Převádíš střih z plochy na tvar postavy.", math: "Měříš a přepočítáváš míry." },
  artCraft: { spatial: "Tvaruješ předměty a představuješ si je ze všech stran." },
  music: {},
  stage: { reading: "Pracuješ s textem role nebo s choreografií." },
  reading: { reading: "Hodně čteš a píšeš, rozbor textu je základ většiny předmětů." },
  mathPhysics: {
    math: "Matematika a fyzika patří k hlavním předmětům.",
    logic: "Řešíš úlohy, kde je potřeba postupovat krok za krokem.",
  },
};
