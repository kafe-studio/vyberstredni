"""
Build src/data/school-extras.json: open days, admission details per program and social profiles of each school.

Sources:
  * Infoabsolvent.cz school card (https://www.infoabsolvent.cz/Skoly/Skola/<RED-IZO>), run by NPI ČR from what the
    schools report: "Den otevřených dveří" dates and, per program, the admission exams and "Jiná kritéria přijímání"
    (e.g. "body za prospěch" = points for school report grades).
    The card also lists each program's specializations (ŠVP).
  * CERMAT admission offers ("kapacity" per round, https://data.cermat.gov.cz/): the specializations each school opened
    for admission, merged with the card's after the same cleaning (both are typed in by the schools).
  * The school's own program pages, crawled by scripts/crawl-school-program-pages.py: specializations named next to
    one of the school's programs; only with strong evidence or a name known from the official sources.
  * The school's own website from the MŠMT register: links to its Facebook, Instagram, YouTube and TikTok profiles,
    and open-day dates for schools whose card announces none still to come (marked "source": "web").

Pages are fetched politely (Infoabsolvent one request per second; school websites a few at a time, each host once)
and cached in .cache/data-sources/. Only facts are stored; wording for the pages is in src/lib/school-extras.ts.

Usage:
  python scripts/build-school-extras.py [--refresh | --refresh-cards] [--skip-social]
"""

from __future__ import annotations

import argparse
import difflib
import html
import importlib.util
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHOOLS = ROOT / "src" / "data" / "official-schools.json"
OUT = ROOT / "src" / "data" / "school-extras.json"
CACHE = ROOT / ".cache" / "data-sources"
CARD_CACHE = CACHE / "infoabsolvent" / "schools"
WEB_CACHE = CACHE / "school-websites"
CARD_URL = "https://www.infoabsolvent.cz/Skoly/Skola/{red_izo}"
USER_AGENT = "vyberstredni-data-build/1.0"
REQUEST_DELAY = 1.0
MISSING = "<!-- not available -->"


def fetch(url: str, target: Path, *, refresh: bool, timeout: float = 30) -> str:
    """Cached GET. Failures are cached as MISSING so a re-run does not hammer a dead site."""
    if target.exists() and not refresh:
        return target.read_text(encoding="utf-8")
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "cs"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read(3_000_000)
            charset = response.headers.get_content_charset() or "utf-8"
        text = body.decode(charset, errors="replace")
    except (urllib.error.URLError, TimeoutError, ValueError, ConnectionError, OSError) as error:
        print(f"  {url}: {error}", file=sys.stderr)
        # A refresh that fails keeps the previous copy: a site that is down for a moment must not wipe its data.
        if target.exists():
            previous = target.read_text(encoding="utf-8")
            if previous != MISSING:
                return previous
        text = MISSING
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    return text


def clean(fragment: str) -> str:
    text = re.sub(r"<br\s*/?>", "\n", fragment)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"[ \t]+", " ", html.unescape(text)).strip()


# --- Infoabsolvent school card ------------------------------------------------------------------------------------

DATE = re.compile(r"\b(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\b")
PROGRAM_CODE = re.compile(r'<span class="kodOboru">\s*(\d{2}-\d{2}-[A-Z]/\d{2,3})\s*</span>')
ADMISSION_BLOCK = re.compile(r'id="prijimacky\d+"(.*?)Přihlášky podejte do', re.S)
ROW = re.compile(r'<td class="popisek"><span[^>]*>(.*?)</span></td>\s*<td class="info">(.*?)</td>', re.S)
EXAMS = {
    "Ústní zkouška:": "oral",
    "Písemná zkouška:": "written",
    "Talentová zkouška:": "talent",
    "Praktická zkouška:": "practical",
}


def parse_open_days(page: str) -> dict | None:
    match = re.search(r'Den otevřených dveří:\s*</span>\s*<span class="data">(.*?)</span>', page, re.S)
    if not match:
        return None
    text = clean(match.group(1))
    return {"text": text, "dates": card_dates(text, date.today())}


# "7. a 21. 1. 2027", "7., 14. 1.": a day whose month and year come with the next date.
SHARED_MONTH_DAY = re.compile(r"(?<![\d.])(?<!\d\.\s)(?<!\d\.\s\s)(\d{1,2})\.\s*(?:a|,|\+|&)\s*(?=(?:\d{1,2}\.\s*(?:a|,|\+|&)\s*)*\d{1,2}\.\s*(\d{1,2})\.(?:\s*(\d{4}))?)")


def card_dates(text: str, today: date) -> list[str]:
    """Dates in the card's text: full ones, ones without a year ("7. 1."), and days sharing the next date's month."""
    found: set[str] = set()
    candidates = [(int(d), int(m), int(y) if y else None) for d, m, y in WEB_DATE.findall(text)]
    candidates += [(int(d), int(m), int(y) if y else None) for d, m, y in SHARED_MONTH_DAY.findall(text)]
    # The plain full-date pattern also catches dates glued to a previous one ("6.2.17.2. 2027").
    candidates += [(int(d), int(m), int(y)) for d, m, y in DATE.findall(text)]
    for day, month, year in candidates:
        try:
            found.add(date(year or season_year(month, today), month, day).isoformat())
        except ValueError:
            continue
    return sorted(found)


SPECIALIZATION = re.compile(r'<span class="nazevOboruJeSvp">(.*?)</span>', re.S)


def parse_specializations(page: str) -> dict[str, list[str]]:
    """
    Per program code: the school's own specializations ("Zaměření nebo školní vzdělávací program (ŠVP)"), e.g.
    Obchodní akademie 63-41-M/02 → Cestovní ruch, Firemní finance. The register lists only the code; the card lists
    each ŠVP once per study form, so names are deduplicated in card order.
    """
    codes = [(match.start(), match.group(1)) for match in PROGRAM_CODE.finditer(page)]
    found: dict[str, list[str]] = {}
    for index, (start, code) in enumerate(codes):
        end = codes[index + 1][0] if index + 1 < len(codes) else len(page)
        for raw in SPECIALIZATION.findall(page, start, end):
            name = " ".join(clean(raw).split())
            names = found.setdefault(code, [])
            if name and name not in names:
                names.append(name)
    return found


# --- Specializations: Infoabsolvent cards + CERMAT admission offers ----------------------------------------------

# What schools opened for admission (one row per program, specialization and study form), published by CERMAT after
# each round; a round's file appears once the round is announced (konzervatoře in autumn, the rest in winter).
CERMAT_CAPACITY_URL = "https://data.cermat.gov.cz/files/files/JPZ/agregovana_data_skoly/{name}.xlsx"
CERMAT_CAPACITY_PAGE = "https://data.cermat.gov.cz/data-a-analyticke-vystupy-jednotna-prijimaci-zkouska/agregovana-data-jpz.html"
CERMAT_CAPACITY_CACHE = CACHE / "cermat-capacities"
CERMAT_SOURCE = {"label": "CERMAT – nabídka oborů v přijímacím řízení", "url": CERMAT_CAPACITY_PAGE}

SPEC_CODE = re.compile(r"(\d{2})\s*[-–/]\s*(\d{2})\s*[-–]?\s*([A-Z](?:\s*,\s*[A-Z])*)(?:\s*/\s*\d{2})?")
SPEC_PREFIX = re.compile(r"^(?:ŠVP|zaměření(?:\s+na)?|se\s+zaměřením(?:\s+na)?)\s*[:\-–]?\s*", re.I)
# "Programování CNC (L0+H)": the program is combined with an apprenticeship; the mark itself is not a name.
SPEC_COMBINED_MARK = re.compile(r"\(?\s*\bL0?\s*\+\s*H\b\s*\)?")
# Not a specialization: the ŠVP's own title ("Škola pro život"), length of study, places of teaching, shortened or
# follow-up study for adults, combinations with another program, descriptions and similar notes schools type in.
SPEC_NOISE = re.compile(
    r"(?<!mateřské )(?<!mateřská )\bškol|gymnázia\b|\d\s*-?\s*let|\b(?:čtyř|šesti|osmi|dvou|tří|jedno|více)let|pracoviště\b|středisk|§|zkrácen"
    r"|nástavb|dálkov|kombinac|kombinov|\+|\bs\s+oborem|ročník|učíme se pro život|pastelk|\bŠVP\b|studium|vyučení"
    r"|výuční|obor určen|postižen|\d{4}|druhá šance|absolvent|volí žák|dle volby|doplňující obor|denní|forma vzdělávání"
    r"|č\.\s?j\.|\bvšeobecn|^\d+[.)]?\s|^gymnázium\s+\w\.|zaměření(?:m)?$|s\.\s?r\.\s?o|o\.\s?p\.\s?s|z\.\s?ú\.",
    re.I,
)
SPEC_GENERIC = re.compile(
    r"^(?:(?:gymnazium|vseobecn\w*|obecne|bezna( trida)?|gymnazium [a-z0-9]{1,3}|klasick\w*( trida)?|standardni|akademicke|bez zamereni|x|ne|ano)"
    r"(?: (?:gymnazium|vzdelavani|gymnazialni vzdelavani|lyceum|cesky program|zamereni|trida))*)$"
)
SPEC_EDGE = " ,;.:-–/"
SPEC_MAX_LENGTH = 90
# "Pekař 2025", "Podnikání (2021)": the year the ŠVP was issued.
SPEC_YEAR = re.compile(r"[\s,]*\(?(?:19|20)\d{2}\)?$")


def comparable(name: str) -> str:
    """Case, diacritics, dashes and spacing ignored, like comparable() in src/lib/school-extras.ts."""
    plain = "".join(c for c in unicodedata.normalize("NFD", name.casefold()) if not unicodedata.combining(c))
    return " ".join(re.sub(r"[-–—]", " ", plain).split())


def tidy_specialization(value: str, towns: set[str]) -> str:
    text = " ".join(value.replace("\t", " ").split()).strip(SPEC_EDGE)
    if text.startswith("(") and text.endswith(")"):
        text = text[1:-1].strip(SPEC_EDGE)
    if text.count("(") > text.count(")"):
        text += ")"
    # A place of teaching before or after the name: "Péče o zeleň, Šluknov", "Ostrava - Fotbalová akademie".
    parts = [part for part in re.split(r"\s*[,;]\s*|\s+[-–]\s+", text) if part]
    if len(parts) > 1 and comparable(parts[-1]) in towns:
        text = text[: text.rfind(parts[-1])].strip(SPEC_EDGE)
    if len(parts) > 1 and comparable(parts[0]) in towns:
        text = text[len(parts[0]):].strip(SPEC_EDGE)
    # "Obchodní akademie Praha 6", "Agropodnikání Plasy": a capitalised town name closing the entry.
    words = text.split(" ")
    for count in (3, 2, 1):
        tail = words[-count:]
        if len(words) > count and tail[0][:1].isupper() and len(" ".join(tail)) >= 4 and comparable(" ".join(tail)) in towns:
            text = " ".join(words[:-count]).strip(SPEC_EDGE)
            break
    return text


def clean_specialization(value: str, code: str, program_name: str, towns: set[str]) -> str | None:
    """
    A specialization name fit to show next to the program, or None. Both sources are typed in by the schools, so
    besides real specializations ("Cestovní ruch") they hold ŠVP titles, notes and other programs' codes.
    """
    text = tidy_specialization(value, towns)
    # "ŠVP pro gymnaziální vzdělávání", "ŠVP oboru nástrojař": the document's title, not a specialization.
    if re.match(r"ŠVP\s+(?:pro|oboru|dle|podle)\b", text, re.I):
        return None
    text = tidy_specialization(strip_prefixes(text), towns)
    # Another program's code ("23-56-H/01 Obráběč kovů" under a maturita program) names a combination, not a
    # specialization; the program's own code is just dropped ("hra na bicí nástroje 82-44-M,P/01").
    for match in SPEC_CODE.finditer(text):
        if f"{match.group(1)}-{match.group(2)}" != code[:5] or code[6] not in re.sub(r"[\s,]", "", match.group(3)):
            return None
    text = SPEC_YEAR.sub("", SPEC_COMBINED_MARK.sub("", SPEC_CODE.sub("", text)))
    text = tidy_specialization(re.sub(r"\(\s*\)", "", text), towns)
    # "Gymnázium se sportovní přípravou - atletika", "Hotelnictví se zaměřením na wellness", "HUDBA Hra na loutnu":
    # the program's name in front adds nothing. Not before a plain word: "Hotelnictví a turismus" is a name of its own.
    end = program_name_end(text, program_name)
    if end is not None and end < len(text):
        rest = text[end:].lstrip()
        if SPEC_PREFIX.match(rest) and rest[:1].casefold() in {"z", "s"} or rest[:1] in {"-", "–", ":", ",", "("} or text[:end].isupper():
            rest = strip_prefixes(rest.lstrip(SPEC_EDGE + "("))
            if rest.endswith(")") and rest.count(")") > rest.count("("):
                rest = rest[:-1]
            if len(rest) >= 3:
                text = rest
    if len(text) < 3 or len(text) > SPEC_MAX_LENGTH or SPEC_NOISE.search(text) or not re.search(r"[^\W\d_]{3}", text):
        return None
    key = comparable(text)
    if SPEC_GENERIC.match(key) or key in towns or key == comparable(program_name):
        return None
    # "POS, DOS, VES": the school's internal abbreviations, the full names come separately.
    if re.fullmatch(r"[A-ZÁ-Ž]{2,4}", text):
        return None
    if text.isupper() and " " in text:
        text = text.capitalize()
    return text[0].upper() + text[1:]


def strip_prefixes(text: str) -> str:
    """ "ŠVP se zaměřením na mezinárodní vztahy" → "mezinárodní vztahy"."""
    previous = None
    while previous != text:
        previous = text
        text = SPEC_PREFIX.sub("", text).strip(SPEC_EDGE)
    return text


def program_name_end(text: str, program_name: str) -> int | None:
    """Where the program's name ends at the start of the text ("Kuchař-číšník" for "Kuchař - číšník"), or None."""
    target = comparable(program_name)
    if not target:
        return None
    for end in range(max(1, len(program_name) - 4), min(len(text), len(program_name) + 4) + 1):
        if (end == len(text) or not text[end].isalnum()) and comparable(text[:end]) == target:
            return end
    return None


def fetch_binary(url: str, target: Path, *, refresh: bool) -> Path | None:
    """Cached GET of a file; a file not (yet) published is not cached, so a later run picks it up."""
    if target.exists() and not refresh:
        return target
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            body = response.read()
    except (urllib.error.URLError, TimeoutError, ValueError, ConnectionError, OSError) as error:
        print(f"  {url}: {error}", file=sys.stderr)
        return None
    if not body.startswith(b"PK"):
        return None
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(body)
    return target


def load_cermat_offers(today: date, refresh: bool) -> dict[str, list[dict[str, str]]]:
    """
    Per school IZO: the day-study rows (program code, name, specialization) of the newest admission year that has any
    for that school, so specializations a school stopped offering drop out once it publishes a newer offer.
    """
    registry = importlib.util.spec_from_file_location("build_schools_data", ROOT / "scripts" / "build-schools-data.py")
    schools_data = importlib.util.module_from_spec(registry)
    registry.loader.exec_module(schools_data)
    by_school: dict[str, dict[int, list[dict[str, str]]]] = {}
    for year in range(today.year - 1, today.year + 2):
        for name in (f"PZ{year}_kolo1_skolobory_kapacity", f"PZ{year}_kolo2_skolobory_kapacity", f"PZ{year}_kolo1_konzervatore_kapacity"):
            path = fetch_binary(CERMAT_CAPACITY_URL.format(name=name), CERMAT_CAPACITY_CACHE / f"{name}.xlsx", refresh=refresh)
            if path is None:
                continue
            for row in schools_data.by_header(schools_data.read_xlsx(path), 0):
                # Day study for pupils leaving primary school; shortened study is for adults with a qualification.
                if not (row.get("FORMA VZDĚLÁVÁNÍ") or "").startswith("den") or row.get("ZKRÁCENÉ STUDIUM") == "ano":
                    continue
                izo = (row.get("IZO") or "").removeprefix("izo_")
                if izo and row.get("KKOV"):
                    by_school.setdefault(izo, {}).setdefault(int(row.get("ROK") or year), []).append(row)
    return {izo: years[max(years)] for izo, years in by_school.items()}


def split_specializations(value: str) -> list[str]:
    """
    Several specializations in one entry: "A; B", or "Farmaceutické substance, Forenzní analýza, Výroba polymerů"
    (only when every part starts with a capital, so "Kuchař, kuchař-číšník" or "Malíř, lakýrník" stay one name).
    """
    parts: list[str] = []
    for chunk in re.split(r"\s*;\s*", value):
        pieces = [piece.strip() for piece in chunk.split(",")]
        if len(pieces) > 1 and "(" not in chunk and all(len(piece) >= 3 and piece[0].isupper() for piece in pieces):
            parts.extend(pieces)
        else:
            parts.append(chunk)
    return parts


# --- Specializations from the schools' own program pages (scripts/crawl-school-program-pages.py) -----------------

WEB_PROGRAM_CACHE = CACHE / "school-websites-programs"
WEB_SOURCE = {"label": "weby škol (stránky o oborech)"}
WEB_DASH = "[-–—]"
WEB_CODE = re.compile(r"(\d{2})\s*" + WEB_DASH + r"\s*(\d{2})\s*" + WEB_DASH + r"\s*([A-Z])\s*/\s*(\d{2})")
# A web candidate is a few words naming a specialization, not a note, a date, a document or a sales line.
WEB_NOISE = re.compile(
    r"\d|maturit|výuční|vyučen|\bobor|studi|absolvent|uplatn|přihláš|přijím|příjím|přijetí|kapacit|délka|forma\b|více"
    r"|informac|\bkód|zde\b|klikn|stáh|termín|zkouš|\bpdf\b|\bdocx?\b|formát|učební plán|ročník|předmět|\bžá(?:k|ci)|student"
    r"|praxe u|možnost|nabízí|budeš|naučí|\bje\b|\bjsou\b|\bse\s+(?:naučí|učí)|dodat|platn|dobíh|akredit|kritéri|\bkol[oa]\b"
    r"|volných|video|foto\b|prezentac|podrobnost|formulář|beseda|prohlídk|vyučující|literatur|prima|sekund|tercie|kvart"
    r"|kvint|sext|septim|oktáv|nižší|vyšší|leden|únor|březen|duben|květen|červen|srpen|září|říjen|listopad|prosinec|okruh"
    r"|materiál|rozhovor|zájem|průměr|zveřejn|otev|pilotní|ověřován|europass|nástavb|ukázk|galerie|aktualit|ke stažení"
    r"|zaměstnání|\bS[OŠ]?[ŠU]\b|\bvolba\b|\btvé?\b|\btvoj|\btvá\b|určen|dříve|chlapce i dívky|!",
    re.I,
)
# Lines that only mention a program: news, job offers, graduates' stories, exam and admission notices.
WEB_LINE_NOISE = re.compile(
    r"výběrov|učitel|absolvent|vystudoval|maturitní zkouš|závěrečn|kritéri|okruh|přijímac|přihlášk|termín|\bkolo\b"
    r"|fotografie oboru|vybereš",
    re.I,
)
WEB_GENERIC_ANCHOR = re.compile(
    r"více|detail|info|přihlášk|zde|číst|obor|studium|nabídka|program|uchazeč|rodič|žák|termín|úvod|domů|zpět|europass"
    r"|stažení|proč|^jak\b|dotaz|kontakt|často|\?|výuka|výuky|vzdělávání|údaje|otázk|organizace|specializace|harmonogram",
    re.I,
)
# After the program's name: "– zaměření X", "(ŠVP X)", "se zaměřením na X" (marked) or just "– X", "(X)" (plain).
WEB_MARKER = re.compile(r"^\s*\(?\s*(?:[-–:,]\s*)?(?:(?:se\s+)?zaměření(?:m)?(?:\s+na)?|ŠVP)\s*[:\-–]?\s*(.+)$", re.I)
WEB_PLAIN = re.compile(r"^\s*(?:[-–:]\s*(.+)|\(\s*([^()]+)\s*\))\s*$")
WEB_MAX_LINE = 140


def web_lines(page: str) -> list[str]:
    page = re.sub(r"<(head|script|style|noscript|nav|footer|header|form|select)\b.*?</\1>", " ", page, flags=re.S | re.I)
    page = re.sub(r"</?(?:br|p|div|li|h[1-6]|tr|td|th|dt|dd|section|article|ul|ol|table)\b[^>]*>", "\n", page, flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", " ", page)).replace("\xad", "").replace("\u200b", "")
    return [" ".join(line.split()) for line in text.split("\n") if line.strip()]


def web_headings(page: str) -> list[str]:
    found = re.findall(r"<(?:title|h1|h2)\b[^>]*>(.*?)</(?:title|h1|h2)>", page, flags=re.S | re.I)
    return [" ".join(html.unescape(re.sub(r"<[^>]+>", " ", heading)).split()) for heading in found]


def web_codes(text: str) -> set[str]:
    return {f"{m.group(1)}-{m.group(2)}-{m.group(3)}/{m.group(4)}" for m in WEB_CODE.finditer(text)}


def program_name_regex(name: str) -> re.Pattern[str]:
    words = [re.escape(word) for word in re.split(r"\s*[-–]\s*|\s+", name) if word]
    return re.compile(r"(?<![\w])" + r"\s*[-–]?\s*".join(words) + r"(?![\w])", re.I)


def restates_program(name: str, program: str) -> bool:
    """ "Mechanik instalatérských a elektrotech. zařízení", "Autotronička": the program's own name, shortened or gendered."""
    def same(word: str, target: str) -> bool:
        return target.startswith(word) or word.startswith(target) or (len(word) >= 7 and len(target) >= 7 and word[:7] == target[:7])

    words = [word.rstrip(".") for word in comparable(name).split() if len(word) > 1]
    targets = [word for word in comparable(program).split() if len(word) > 1]
    if words and sum(1 for word in words if any(same(word, target) for target in targets)) >= 0.8 * len(words):
        return True
    # "Geodézie a katastr nemovistostí": a typo in the program's name.
    return difflib.SequenceMatcher(None, comparable(name), comparable(program)).ratio() >= 0.9


def web_names(raw: str, code: str, program: str, school: dict, towns: set[str], program_names: dict[str, str]) -> list[str]:
    # "Finanční služby (FIS)", "Ekonomické lyceum – EL", "Řeznické práce *": the school's own short marks.
    raw = re.sub(r"\s*(?:\([A-Z]{2,5}\)|[-–]\s*[A-Z]{1,4}|\*+)\s*$", "", re.sub(r"[„“”\"]", "", raw).strip(" '*"))
    if raw.endswith(("..", "…")) or WEB_NOISE.search(raw) or len(raw.split()) > 8 or re.match(r"(?:a|i|nebo|či)\s", raw, re.I):
        return []
    if re.fullmatch(r"[A-ZÁ-Ž]{2,6}", raw) or re.match(r"RVP\b", raw) or re.search(r"\bnebo na\b|nemoc|poruch", raw, re.I):
        return []
    # "Strojní mechanik / zámečník", "Pedagogické lyceum Tělesná výchova a sport": the program's name in front.
    end = program_name_end(raw, program)
    if end is not None and end < len(raw):
        rest = raw[end:].strip(" /–-")
        if rest and (raw[end:].lstrip()[:1] == "/" or rest[:1].isupper()):
            raw = rest
    other_programs = {comparable(name) for other, name in program_names.items() if other != code and comparable(name) != comparable(program)}
    names = []
    for part in split_specializations(raw):
        name = clean_specialization(part, code, program, towns)
        if not name or re.search(r"\(\w{0,2}\)", name) or comparable(name) in comparable(school["name"]) or restates_program(name, program):
            continue
        # "Pekař – Cukrář", "Elektrotechnika – Informační technologie": a list of two programs, not a specialization.
        key = comparable(name)
        if key in other_programs or any(key.startswith(other + " ") for other in other_programs if len(other) >= 8):
            continue
        names.append(name.capitalize() if name.isupper() else name)
    return names


def web_candidates(school: dict, towns: set[str], program_names: dict[str, str]) -> list[tuple[str, str, str]]:
    """
    (program code, name, evidence) from the school's crawled program pages. Evidence: "marker" (named a specialization
    or ŠVP), "code" (the program's code on the same line), "plain" (just after the name) or "page" (a page about one
    program, linked under another name that is also its heading).
    """
    folder = WEB_PROGRAM_CACHE / school["id"]
    index_path = folder / "index.json"
    if not index_path.exists():
        return []
    programs = {program["code"]: program["name"] for program in school["programs"] if not program["isPhasingOut"]}
    patterns = {code: program_name_regex(name) for code, name in programs.items()}
    shared_names = Counter(programs.values())
    found: list[tuple[str, str, str]] = []
    for entry in json.loads(index_path.read_text(encoding="utf-8"))["pages"]:
        page = (folder / entry["file"]).read_text(encoding="utf-8")
        lines = web_lines(page)
        for line in lines:
            if len(line) > WEB_MAX_LINE or WEB_LINE_NOISE.search(line):
                continue
            line_codes = web_codes(line)
            named = {code for code, pattern in patterns.items() if pattern.search(line)}
            # A line naming several programs ("ŠVP Kuchař, ŠVP Číšník, …") cannot say whose specialization follows.
            if len({comparable(programs[code]) for code in named}) > 1:
                continue
            for code in named:
                # Gymnázium K/41, K/61 and K/81 share a name: only the code tells them apart.
                if (shared_names[programs[code]] > 1 and code not in line_codes) or (line_codes - {code}) & set(programs):
                    continue
                for match in patterns[code].finditer(line):
                    rest = re.sub(r"^\s*\(?\s*" + re.escape(code) + r"\s*\)?", "", line[match.end():])
                    marked = WEB_MARKER.match(rest)
                    plain = None if marked else WEB_PLAIN.match(rest)
                    raw = marked.group(1) if marked else (plain.group(1) or plain.group(2)) if plain else None
                    # "(ŠVP Kuchařské p ...)": the site shortened the name.
                    if not raw or raw.rstrip(" )").endswith(("..", "…")):
                        continue
                    pieces = re.split(r"[.;!?]\s|\s\|\s", raw.rstrip(").!?"))
                    # Cut at an abbreviation ("pro el. stroje", "konst. nábytku"): the name would be truncated.
                    after = raw[len(pieces[0]) + 2:] if len(pieces) > 1 else ""
                    if len(pieces) > 1 and (re.search(r"\b\w{1,3}$", pieces[0]) or after[:1].islower()):
                        continue
                    evidence = "marker" if marked else "code" if code in line_codes else "plain"
                    # "se zaměřením na mechatroniku": the name is in another case than its own form.
                    if marked and re.search(r"zaměřením\s+na", rest, re.I):
                        evidence = "plain"
                    found += [(code, name, evidence) for name in web_names(pieces[0], code, programs[code], school, towns, program_names)]
        page_codes = web_codes(" ".join(lines))
        own = page_codes & set(programs)
        anchor = entry["anchor"].strip()
        if len(own) == 1 and len(page_codes) <= 2 and anchor and len(anchor.split()) <= 6 and not WEB_GENERIC_ANCHOR.search(anchor):
            if any(comparable(anchor) in comparable(heading) for heading in web_headings(page)):
                code = own.pop()
                found += [(code, name, "page") for name in web_names(anchor, code, programs[code], school, towns, program_names)]
    return found


def build_specializations(schools: list[dict], cards: dict[str, dict[str, list[str]]], offers: dict[str, list[dict[str, str]]]) -> dict[str, dict[str, list[str]]]:
    """
    Per school id and program code: the card's specializations, then those only the admission offer names, then those
    only the school's website names. A website name without strong evidence (a marker or the program's code next to it)
    is kept only when it is a known specialization name elsewhere, or, for a program page, at least two words.
    """
    towns = {comparable(school["town"]) for school in schools} | {comparable(school["town"].split(" ")[0]) for school in schools}
    official = official_specializations(schools, cards, offers, towns)
    vocabulary = {comparable(name) for found in official.values() for names in found.values() for name in names}
    # Programs taught today; old names ("Zámečník", "Automechanik") live on as specializations of their successors.
    national_names = {program["code"]: program["name"] for school in schools for program in school["programs"] if not program["isPhasingOut"]}
    for school in schools:
        found = official[school["id"]]
        seen = {(code, comparable(name)) for code, names in found.items() for name in names}
        for code, name, evidence in web_candidates(school, towns, national_names):
            key = comparable(name)
            if evidence in ("plain", "page") and key not in vocabulary and not (evidence == "page" and len(name.split()) >= 2):
                continue
            if (code, key) not in seen:
                seen.add((code, key))
                found.setdefault(code, []).append(name)
    return official


def official_specializations(schools: list[dict], cards: dict[str, dict[str, list[str]]], offers: dict[str, list[dict[str, str]]], towns: set[str]) -> dict[str, dict[str, list[str]]]:
    """Per school id and program code: the card's specializations, then those only the admission offer names."""
    result: dict[str, dict[str, list[str]]] = {}
    # A code has one name nationwide; the card covers all components of a legal entity, not just this one's programs.
    national_names = {program["code"]: program["name"] for school in schools for program in school["programs"]}
    for school in schools:
        program_names = national_names | {program["code"]: program["name"] for program in school["programs"]}
        raw: list[tuple[str, str, str]] = [
            (code, name, program_names.get(code, "")) for code, names in cards.get(school["id"], {}).items() for name in names
        ]
        raw += [(row["KKOV"], row.get("ZAMĚŘENÍ OBORU") or "", row.get("OBOR - NÁZEV") or program_names.get(row["KKOV"], "")) for row in offers.get(school["izo"], [])]
        found: dict[str, list[str]] = {}
        seen: set[tuple[str, str]] = set()
        for code, value, program_name in raw:
            for part in split_specializations(value):
                name = clean_specialization(part, code, program_name, towns)
                if name and (code, comparable(name)) not in seen:
                    seen.add((code, comparable(name)))
                    found.setdefault(code, []).append(name)
        result[school["id"]] = found
    return result


def parse_admissions(page: str) -> dict[str, dict]:
    """Per program code: the school's own exams and other criteria (several study variants are merged)."""
    codes = [(match.start(), match.group(1)) for match in PROGRAM_CODE.finditer(page)]
    programs: dict[str, dict] = {}
    for block in ADMISSION_BLOCK.finditer(page):
        preceding = [code for position, code in codes if position < block.start()]
        if not preceding:
            continue
        code = preceding[-1]
        # criteria stays None when the card has no "Jiná kritéria" row: then nothing is known about grades.
        entry = programs.setdefault(code, {"unifiedExam": None, "exams": [], "criteria": None})
        for label, value in ROW.findall(block.group(1)):
            label = clean(label)
            text = clean(value)
            if label.startswith("Jednotná"):
                entry["unifiedExam"] = text or None
            elif label in EXAMS and text and text != "nekoná se" and EXAMS[label] not in entry["exams"]:
                entry["exams"].append(EXAMS[label])
            elif label.startswith("Jiná kritéria"):
                criteria = entry["criteria"] if entry["criteria"] is not None else []
                for item in (part.strip(" ;,") for part in text.split("\n")):
                    if item and item not in criteria:
                        criteria.append(item)
                entry["criteria"] = criteria
    return programs


# --- social profiles from school websites -------------------------------------------------------------------------

SOCIAL = {
    "facebook": re.compile(r"https?://(?:www\.|m\.|cs-cz\.)?facebook\.com/(?!sharer|share|plugins|dialog|tr\b|login|groups/?$|events|watch|photo|permalink)[^\s\"'<>?#]+", re.I),
    "instagram": re.compile(r"https?://(?:www\.)?instagram\.com/(?!p/|reel/|explore|accounts|share)[A-Za-z0-9_.]+/?", re.I),
    "youtube": re.compile(r"https?://(?:www\.)?youtube\.com/(?:@[^\s\"'<>/?#]+|channel/[^\s\"'<>/?#]+|c/[^\s\"'<>/?#]+|user/[^\s\"'<>/?#]+)", re.I),
    "tiktok": re.compile(r"https?://(?:www\.)?tiktok\.com/@[A-Za-z0-9_.]+", re.I),
}


def website_url(raw: str) -> str | None:
    raw = raw.strip().split()[0] if raw.strip() else ""
    if not raw:
        return None
    url = raw if raw.startswith("http") else f"https://{raw}"
    parsed = urllib.parse.urlparse(url)
    return url if parsed.netloc and "." in parsed.netloc else None


def social_links(page: str) -> dict[str, str]:
    found: dict[str, str] = {}
    for network, pattern in SOCIAL.items():
        for match in pattern.finditer(html.unescape(page)):
            url = match.group(0).rstrip("/").replace("http://", "https://")
            if network == "facebook" and re.search(r"facebook\.com/(?:pages/?$|profile\.php$|people/?$)", url):
                continue
            found.setdefault(network, url)
            break
    return found


def fetch_socials(schools: list[dict], refresh: bool) -> dict[str, dict[str, str]]:
    def one(school: dict) -> tuple[str, dict[str, str]]:
        url = website_url(school.get("website", ""))
        if not url:
            return school["id"], {}
        page = fetch(url, WEB_CACHE / f"{school['id']}.html", refresh=refresh, timeout=20)
        return school["id"], {} if page == MISSING else social_links(page)

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = dict(pool.map(one, schools))
    # A profile linked from many schools belongs to their founder (a region, a church), not to the school.
    counts = Counter(url for links in results.values() for url in links.values())
    shared = {url for url, count in counts.items() if count > 2}
    return {school_id: {network: url for network, url in links.items() if url not in shared} for school_id, links in results.items()}


# --- open days from school websites -------------------------------------------------------------------------------

OPEN_DAY_WEB_CACHE = CACHE / "school-websites-open-days"
OPEN_DAY_PHRASE = re.compile(r"\b(?:dn[yíeů]|den|dnech|dni)\s+otev[řr]en[ýyé]ch\s+dve[řr][ií]|\bDOD\b", re.I)
OPEN_DAY_LINK = re.compile(r'<a\b[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', re.I | re.S)
OPEN_DAY_LINK_HINT = re.compile(r"otev[řr]en|\bdod\b|den-otevrenych|dny-otevrenych", re.I)
MONTH_NAMES = {
    "ledna": 1, "února": 2, "března": 3, "dubna": 4, "května": 5, "června": 6,
    "července": 7, "srpna": 8, "září": 9, "října": 10, "listopadu": 11, "prosince": 12,
}
WEB_DATE = re.compile(r"(?<![\d.])(\d{1,2})\.\s*(\d{1,2})\.(?:\s*(\d{4}))?(?![\d])")
WEB_DATE_WORD = re.compile(r"(?<![\d.])(\d{1,2})\.\s*(" + "|".join(MONTH_NAMES) + r")(?:\s+(\d{4}))?", re.I)
# Text after the phrase that still belongs to it; dates further away are usually other events.
PHRASE_WINDOW = 220
# Where the text moves on to another event, the window ends.
OTHER_EVENT = re.compile(
    r"přijíma[cč]|nanečisto|zkouš|maturit|absolutori|opravn|ples|zápis|prázdnin|vysvědčen|třídní schůz|konzultac|jarmark|"
    r"soutěž|pokračovat ve čtení|číst dál|dnes je|svátek",
    re.I,
)


def page_text(page: str) -> str:
    page = re.sub(r"<(script|style|noscript)\b.*?</\1>", " ", page, flags=re.S | re.I)
    return re.sub(r"\s+", " ", clean(page))


def season_year(month: int, today: date) -> int:
    """Dates without a year belong to the current admissions season (September to August)."""
    start = today.year if today.month >= 9 else today.year - 1
    return start if month >= 9 else start + 1


def open_day_dates(text: str, today: date) -> list[str]:
    # Open days run from autumn to early spring; later dates near the phrase are mostly exams.
    last = date(season_year(4, today), 4, 30)
    found: set[str] = set()
    for phrase in OPEN_DAY_PHRASE.finditer(text):
        window = text[phrase.start(): phrase.end() + PHRASE_WINDOW]
        other = OTHER_EVENT.search(window, phrase.end() - phrase.start())
        if other:
            window = window[: other.start()]
        candidates = [(int(d), int(m), int(y) if y else None) for d, m, y in WEB_DATE.findall(window)]
        candidates += [(int(d), MONTH_NAMES[m.lower()], int(y) if y else None) for d, m, y in WEB_DATE_WORD.findall(window)]
        for day, month, year in candidates:
            if not (1 <= month <= 12 and 1 <= day <= 31):
                continue
            try:
                value = date(year or season_year(month, today), month, day)
            except ValueError:
                continue
            # Today's date on a website is mostly a "today is…" widget or the date of a news post.
            if today < value <= last:
                found.add(value.isoformat())
    return sorted(found)


def open_day_links(page: str, base_url: str) -> list[str]:
    host = urllib.parse.urlparse(base_url).netloc.removeprefix("www.")
    links: list[str] = []
    for href, label in OPEN_DAY_LINK.findall(page):
        if not (OPEN_DAY_LINK_HINT.search(href) or OPEN_DAY_LINK_HINT.search(clean(label))):
            continue
        url = urllib.parse.urljoin(base_url, html.unescape(href))
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme not in ("http", "https") or parsed.netloc.removeprefix("www.") != host:
            continue
        if re.search(r"\.(pdf|jpe?g|png|docx?)$", parsed.path, re.I) or url in links:
            continue
        links.append(url)
    return links[:3]


def fetch_web_open_days(schools: list[dict], cards: dict[str, dict], refresh: bool) -> dict[str, dict]:
    """Open days from the school's website for schools whose card has no date from today on."""
    today = date.today()

    def needs(school: dict) -> bool:
        open_days = (cards.get(school["id"]) or {}).get("openDays") or {}
        return not any(day >= today.isoformat() for day in open_days.get("dates", []))

    def one(school: dict) -> tuple[str, dict | None]:
        url = website_url(school.get("website", ""))
        if not url:
            return school["id"], None
        folder = OPEN_DAY_WEB_CACHE / school["id"]
        home = fetch(url, folder / "home.html", refresh=refresh, timeout=20)
        if home == MISSING:
            return school["id"], None
        pages = [(url, home)]
        for index, link in enumerate(open_day_links(home, url)):
            page = fetch(link, folder / f"link-{index}.html", refresh=refresh, timeout=20)
            if page != MISSING:
                pages.append((link, page))
        for page_url, page in reversed(pages):
            dates = open_day_dates(page_text(page), today)
            if dates:
                return school["id"], {"dates": dates[:6], "url": page_url}
        return school["id"], None

    todo = [school for school in schools if needs(school)]
    print(f"{len(todo)} schools without an upcoming open day on Infoabsolvent; checking their websites", flush=True)
    with ThreadPoolExecutor(max_workers=8) as pool:
        return {school_id: found for school_id, found in pool.map(one, todo) if found}


# --- main ------------------------------------------------------------------------------------------------------------


def keep_previous(payload: dict, previous_path: Path, schools: list[dict]) -> None:
    """
    An update never loses data: whatever the previous school-extras.json knew and today's sources no longer give (a
    site that did not answer, a page that changed its layout, stricter extraction) is kept, as long as the school and
    its program still exist in the register. Removals are left to a person who checks them.
    """
    if not previous_path.exists():
        return
    previous = json.loads(previous_path.read_text(encoding="utf-8"))["schools"]
    kept = Counter()
    for school in schools:
        old = previous.get(school["id"])
        entry = payload["schools"].get(school["id"])
        if not old or entry is None:
            continue
        codes = {program["code"] for program in school["programs"]}
        specializations = entry.setdefault("specializations", {})
        for code, names in (old.get("specializations") or {}).items():
            if code not in codes:
                continue
            current = specializations.setdefault(code, [])
            known = {comparable(name) for name in current}
            for name in names:
                if comparable(name) not in known:
                    current.append(name)
                    known.add(comparable(name))
                    kept["specializations"] += 1
        admissions = entry.setdefault("admissions", {})
        for code, admission in (old.get("admissions") or {}).items():
            if code in codes and code not in admissions:
                admissions[code] = admission
                kept["admissions"] += 1
        new_days = entry.get("openDays")
        if old.get("openDays") and not (new_days and (new_days.get("dates") or new_days.get("text"))):
            entry["openDays"] = old["openDays"]
            kept["openDays"] += 1
        social = entry.setdefault("social", {})
        for network, url in (old.get("social") or {}).items():
            if network not in social:
                social[network] = url
                kept["social"] += 1
    if kept:
        print("kept from the previous data: " + ", ".join(f"{count} {key}" for key, count in sorted(kept.items())))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--skip-social", action="store_true")
    parser.add_argument("--refresh-cards", action="store_true", help="re-download only the Infoabsolvent cards")
    parser.add_argument("--skip-web-open-days", action="store_true")
    parser.add_argument("--keep-from", help="previous school-extras.json whose data is kept (default: the current output)")
    parser.add_argument(
        "--update-specializations",
        action="store_true",
        help="only rebuild the specializations from the cached cards and the CERMAT admission offers in the existing "
        "output (downloads only CERMAT files not cached yet)",
    )
    args = parser.parse_args()
    keep_from = Path(args.keep_from) if args.keep_from else OUT
    register = json.loads(SCHOOLS.read_text(encoding="utf-8"))
    schools = register["schools"]
    offers = load_cermat_offers(date.today(), args.refresh)

    if args.update_specializations:
        payload = json.loads(OUT.read_text(encoding="utf-8"))
        card_specializations = {}
        for school in schools:
            target = CARD_CACHE / f"{school['redIzo']}.html"
            page = target.read_text(encoding="utf-8") if target.exists() else MISSING
            card_specializations[school["id"]] = {} if page == MISSING else parse_specializations(page)
        merged = build_specializations(schools, card_specializations, offers)
        for school in schools:
            entry = payload["schools"].setdefault(school["id"], {"redIzo": school["redIzo"], "openDays": None, "admissions": {}, "social": {}})
            entry["specializations"] = merged[school["id"]]
        payload["sources"]["cermatOffers"] = CERMAT_SOURCE
        payload["sources"]["schoolWebsites"] = WEB_SOURCE
        keep_previous(payload, keep_from, schools)
        OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        with_any = sum(1 for entry in payload["schools"].values() if entry.get("specializations"))
        total = sum(len(names) for entry in payload["schools"].values() for names in entry.get("specializations", {}).values())
        print(f"{with_any} schools with specializations, {total} specializations -> {OUT.relative_to(ROOT)}")
        return

    cards: dict[str, dict] = {}
    for index, school in enumerate(schools, start=1):
        target = CARD_CACHE / f"{school['redIzo']}.html"
        refresh_card = args.refresh or args.refresh_cards
        cached = target.exists() and not refresh_card
        page = fetch(CARD_URL.format(red_izo=school["redIzo"]), target, refresh=refresh_card)
        if not cached:
            time.sleep(REQUEST_DELAY)
        if index % 100 == 0:
            print(f"{index}/{len(schools)} school cards", flush=True)
        if page == MISSING:
            continue
        cards[school["id"]] = {
            "openDays": parse_open_days(page),
            "admissions": parse_admissions(page),
            "specializations": parse_specializations(page),
        }

    socials = {} if args.skip_social else fetch_socials(schools, args.refresh)
    web_open_days = {} if args.skip_web_open_days else fetch_web_open_days(schools, cards, args.refresh)
    for school_id, found in web_open_days.items():
        card = cards.setdefault(school_id, {"openDays": None, "admissions": {}, "specializations": {}})
        card["openDays"] = {"text": "", "dates": found["dates"], "source": "web", "url": found["url"]}
    merged = build_specializations(schools, {school_id: card["specializations"] for school_id, card in cards.items()}, offers)
    for school_id, specializations in merged.items():
        if specializations:
            cards.setdefault(school_id, {"openDays": None, "admissions": {}, "specializations": {}})["specializations"] = specializations
        elif school_id in cards:
            cards[school_id]["specializations"] = {}

    payload = {
        "fetchedAt": date.today().isoformat(),
        "sources": {
            "infoabsolvent": {"label": "Infoabsolvent.cz (NPI ČR)", "url": "https://www.infoabsolvent.cz/", "cardUrl": CARD_URL},
            "cermatOffers": CERMAT_SOURCE,
            "schoolWebsites": WEB_SOURCE,
        },
        "schools": {
            school["id"]: {
                "redIzo": school["redIzo"],
                **cards.get(school["id"], {"openDays": None, "admissions": {}, "specializations": {}}),
                "social": socials.get(school["id"], {}),
            }
            for school in schools
        },
    }
    keep_previous(payload, keep_from, schools)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    values = payload["schools"].values()
    print(
        f"{len(cards)} cards, {sum(1 for s in values if s['openDays'] and s['openDays']['dates'])} with open-day dates "
        f"({len(web_open_days)} from school websites), "
        f"{sum(1 for s in values if any('prospěch' in c for a in s['admissions'].values() for c in (a['criteria'] or [])))} counting grades, "
        f"{sum(1 for s in values if s['social'])} with social profiles -> {OUT.relative_to(ROOT)}"
    )


if __name__ == "__main__":
    main()
