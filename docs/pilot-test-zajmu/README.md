# Pilotní verze testu zájmů

Neveřejná stránka `/vyberstredni/test-pilot/` (noindex, mimo sitemapu, nikde neodkázaná). Veřejný test
`/vyberstredni/test/` zůstává beze změny. Logika je v `src/lib/pilot/`, stránka v `src/pages/test-pilot.astro`.

## Co se oproti současné verzi mění

| Oblast | Současný test | Pilot |
|---|---|---|
| Otázky | 4 otázky s jednou odpovědí, odpovědi slučují činnosti („Vaření, jídlo a cestování“) | Žák vybere oblasti a hodnotí 45 konkrétních činností na škále Vůbec / Spíš ne / Spíš ano / Moc + zvlášť „Nevím / nezkoušel(a) jsem“ (nezapočítává se) |
| Doplňkové otázky | – | Až 4 upřesňující činnosti, které rozliší podobně vycházející obory (jen dosud nezodpovězené) |
| Mapování | Kategorie podle prvních dvou číslic kódu a slov v názvu | Ruční mapování na kód oboru: hlavní činnosti (váha 2), doplňkové (váha 1), zdroj (karta Infoabsolventu, u gymnázií a lyceí RVP) |
| Skóre | Součet bodů kategorií | Vážený průměr jen zodpovězených činností; hlavní tip = aspoň 2 různé oblíbené činnosti, z toho 1 hlavní, skóre ≥ 0,5 |
| Pořadí tipů | Podle škol | Podíl potvrzených hlavních činností → jak moc žáka baví jádro oboru → počet potvrzených hlavních činností → průměr; preferovaný typ školy jen řadí, nic neskrývá |
| Výsledek | Seznam škol | 1–5 hlavních tipů s důvodem, zakončením, ukázkou výuky, odkazem do katalogu a zdroje; při slabém výsledku „Máme málo podkladů“ a nabídka upřesnění nebo katalogu |
| Ročník | Nástavby a víceletá gymnázia vyřazená napevno | Volba „8./9. třída“ vs. „Už mám výuční list“; nástavby (L/5x) se deváťákovi ukazují jen jako možnost po vyučení u učebního oboru |
| Úlohy | – | Nepovinný blok 12 původních úloh (3× porozumění textu, 3× matematika a data, 3× logika a chyby v postupu, 3× prostorová představivost); každou i celý blok lze přeskočit, čas se neměří, výsledek je jen zpětná vazba a pořadí oborů nemění |
| Cermat | – | Nepovinné body z cvičného testu zvlášť za češtinu a matematiku, jen pro tipy k přípravě |
| Školy | Řazené podle zájmů s bonusem pro školy pro žáky s postižením | Dvojice škola + obor až po doporučení oborů; filtry dojezd (vzdušnou čarou), zakončení a podpora; podpora pořadí nemění |
| Otevření oboru | – | „V roce 2026 přijímal (1. kolo, CERMAT)“ vs. „Jen zápis v rejstříku – otevření ověř u školy“ |
| Podpora | Jedna otázka, posouvá speciální školy nahoru | Nepovinné konkrétní potřeby; ověřeno jen tam, kde to rejstřík umí (škola určená pro dané postižení), jinak „neověřeno – zeptej se školy“; bezbariérovost v datech není, je vždy neověřená |

## Rozsah mapování

- **97 oborů** z 235, které připadají v úvahu po ZŠ nebo po vyučení (K/41, M, L, P, H). Vybrány jsou nejčastější
  obory a obory z regresních případů. Pokrývají **85 % nabídek škola + obor** (4 564 z 5 365).
- Zdroj: popis uplatnění absolventů z karty oboru na Infoabsolventu (data v `src/data/program-outlook.json`);
  u gymnázií, lyceí a uměleckých oborů bez popisu RVP.
- Mapování dělal jeden člověk podle popisů oborů. **Dosud ho nekontroloval kariérový poradce.**
- Nezmapované obory test nedoporučuje (nehádá je podle kódu) a odkazuje na katalog oborů.
- Největší nezmapované obory: Lyceum v režimu pokusného ověřování (78-42-M/08), Klempíř (23-55-H/01),
  Mechanik strojů a zařízení (23-44-L/01), Bezpečnostní služby (68-42-L/51, nástavba), Mechanik instalatérských
  a elektrotechnických zařízení (39-41-L/02), Rekondiční a sportovní masér (69-53-H/01), Pokrývač, Reprodukční
  grafik (H), Montér suchých staveb, Lesní mechanizátor a konzervatoře (82-4x-P). Kompletní seznam dá skript
  ve zprávě k vývoji (nezmapované kódy = aktivní kódy mimo `PROGRAM_PROFILES`).

## Regresní testy

`src/lib/pilot/pilot.test.ts` a `src/lib/pilot/compare.test.ts` (spouští se s ostatními testy přes `npx vitest run`):

- Plánování výletů a jazyky bez vaření → první je Cestovní ruch; Cukrář, Pekař ani Řezník–uzenář mezi tipy nejsou.
- Opravy aut + výuční list → první Mechanik opravář motorových vozidel, Autoelektrikář mezi tipy a podle odpovědí
  i před ním; Železničář ani Lodník kvůli společné „dopravě“ nevyjdou.
- Programování a hledání chyb → Informační technologie; slabší úloha s tabulkou dá návrh na procvičení a obor zůstane.
- Změna potřeby podpory nemění pořadí oborů ani relativní pořadí škol a speciální školy nedá na začátek.
- Deváťák nedostane nástavbu jako přímou volbu; Autotronik 39-41-L/01 po ZŠ, 39-41-L/51 až po vyučení.
- Přeskočené úlohy a „Nevím“ stále dají doporučení podle zájmů; „Nevím“ se do průměru nepočítá.
- Počet namapovaných činností obor nezvýhodní; „Nevím, jakou školu“ nechá ve hře gymnázium i lycea.

Porovnání prvních pěti výsledků staré a nové verze na 6 profilech: [porovnani.md](porovnani.md)
(přegenerovat: `PILOT_REPORT=1 npx vitest run src/lib/pilot/compare.test.ts`).

## Návrh ověření před vydáním

1. **Odborná kontrola mapování (2 nezávislí kariérní poradci).** Každý projde všech 97 profilů (hlavní a doplňkové
   činnosti, ukázka výuky) a označí nesouhlas. Sporné obory dořešit společně, shodu mezi poradci zapsat
   (např. podíl shodně hodnocených činností). Stejný postup pro další várku oborů.
2. **Pilot s deváťáky (2–3 třídy, cca 50 žáků, různé typy ZŠ).**
   - Každý žák projde starou i novou verzi (pořadí prostřídat), na konci krátký dotazník.
   - Srozumitelnost: u každé činnosti možnost „nerozumím“ (sledovat, které položky ji dostávají nejčastěji).
   - Vysvětlitelnost: žák vlastními slovy řekne, proč mu vyšel první obor; posoudit, zda odpovídá důvodu na kartě.
   - Porovnat prvních pět výsledků obou verzí na stejných žácích; poradce u každého žáka posoudí, který seznam
     je vhodnější (bez informace, ze které verze je).
   - Délka průchodu (cíl do 5 minut bez bloku úloh) a podíl odpovědí „Nevím“.
3. **Blok úloh.** Ověřit stabilitu: polovina žáků dostane obdobnou paralelní sadu (stejný typ úloh, jiné hodnoty)
   a porovná se zařazení do úrovní. Přístupnost: ovládání jen klávesnicí a čtečkou obrazovky (mřížky mají
   textový popis), čitelnost zadání pro žáky se SVP. Dokud není ověřeno, výsledek úloh obory nevyřazuje ani
   nepřerovnává (tak je to i naprogramované).
4. **Ladění vah.** Výchozí váhy 2/1, práh 0,5 a podmínka „2 činnosti, z toho 1 hlavní“ jsou návrh; upravit podle
   výsledků pilotu a znovu spustit regresní testy.
