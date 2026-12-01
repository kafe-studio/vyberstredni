# Pilotní verze testu zájmů

Stránka `/vyberstredni/podrobnytest/` (dříve `/test-pilot/`, přesměrováno; veřejná od 1. 12. 2026: v sitemapě, indexovaná, odkázaná z menu). Veřejný test
`/vyberstredni/test/` zůstává beze změny. Logika je v `src/lib/pilot/`, stránka v `src/pages/podrobnytest.astro`.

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
| Školy | Řazené podle zájmů s bonusem pro školy pro žáky s postižením | Až po doporučení oborů; jedna karta = škola s doporučenými obory a se stejnými údaji jako rychlý test (školné, internát, den otevřených dveří, vzdálenost, maturity, přihlášky na místo) a stejným řazením; filtry dojezd (vzdušnou čarou, i podle polohy), zakončení a podpora; podpora pořadí nemění |
| Otevření oboru | – | „V roce 2026 přijímal (1. kolo, CERMAT)“ vs. „Jen zápis v rejstříku – otevření ověř u školy“ |
| Podpora | Jedna otázka, posouvá speciální školy nahoru | Nepovinné konkrétní potřeby; ověřeno jen tam, kde to rejstřík umí (škola určená pro dané postižení), jinak „neověřeno – zeptej se školy“; bezbariérovost v datech není, je vždy neověřená |

## Rozsah mapování

- **171 oborů** z 234, které připadají v úvahu po ZŠ nebo po vyučení (K/41, M, L, P, H). Pokrývají **98 % nabídek
  škola + obor** (5 249 z 5 363). Druhá várka (74 oborů, 30. 11. 2026) doplnila všechny obory s aspoň 4 nabídkami.
- Zdroj: popis uplatnění absolventů z karty oboru na Infoabsolventu (data v `src/data/program-outlook.json`);
  u gymnázií, lyceí a uměleckých oborů bez popisu RVP.
- Mapování dělal jeden člověk podle popisů oborů. **Dosud ho nekontroloval kariérový poradce.**
- Nezmapované obory test nedoporučuje (nehádá je podle kódu) a odkazuje na katalog oborů. Zbývá 63 oborů, každý
  nejvýš na 6 školách, např. Knihař (34-57-H/01; žádná z činností mu neodpovídá, proto vynechán), Pedagogika pro
  asistenty ve školství, Starožitník, Kamnář, Oční optik, Rybář. Seznam = aktivní kódy mimo `PROGRAM_PROFILES`.
- Nástavby (L/5x) se po učebním oboru nabízejí, jen když sdílejí hlavní činnosti **a** učební obor patří do oborové
  skupiny, na kterou nástavba navazuje (`FOLLOW_UP_GROUPS`, první dvojčíslí kódu). Bez toho by obecná činnost
  „opravy strojů“ nabízela třeba tiskaři nástavbu Chemik operátor. Skupiny jsou návrh a patří ke kontrole poradců.

## Regresní testy

`src/lib/pilot/pilot.test.ts` a `src/lib/pilot/compare.test.ts` (spouští se s ostatními testy přes `npx vitest run`):

- Plánování výletů a jazyky bez vaření → první je Cestovní ruch; Cukrář, Pekař ani Řezník–uzenář mezi tipy nejsou.
- Opravy aut + výuční list → první Mechanik opravář motorových vozidel, Autoelektrikář mezi tipy a podle odpovědí
  i před ním; Železničář ani Lodník kvůli společné „dopravě“ nevyjdou.
- Programování a hledání chyb → Informační technologie; slabší úloha s tabulkou dá návrh na procvičení a obor zůstane.
- Změna potřeby podpory nemění pořadí oborů ani relativní pořadí škol a speciální školy nedá na začátek.
- Deváťák nedostane nástavbu jako přímou volbu; Autotronik 39-41-L/01 po ZŠ, 39-41-L/51 až po vyučení.
- Nástavba jen po oboru ze své skupiny: Chemik → Chemik operátor (28-42-L/51), Tiskař ani Lodník ne.
- Přeskočené úlohy a „Nevím“ stále dají doporučení podle zájmů; „Nevím“ se do průměru nepočítá.
- Počet namapovaných činností obor nezvýhodní; „Nevím, jakou školu“ nechá ve hře gymnázium i lycea.

Porovnání prvních pěti výsledků staré a nové verze na 6 profilech: [porovnani.md](porovnani.md)
(přegenerovat: `PILOT_REPORT=1 npx vitest run src/lib/pilot/compare.test.ts`).

## Návrh ověření před vydáním

1. **Odborná kontrola mapování (2 nezávislí kariérní poradci).** Každý projde všech 171 profilů (hlavní a doplňkové
   činnosti, ukázka výuky) i skupiny navázání nástaveb a označí nesouhlas. Sporné obory dořešit společně, shodu mezi poradci zapsat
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
