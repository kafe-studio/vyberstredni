"""
Build src/data/school-extras.json: open days, admission details per program and social profiles of each school.

Sources:
  * Infoabsolvent.cz school card (https://www.infoabsolvent.cz/Skoly/Skola/<RED-IZO>), run by NPI ČR from what the
    schools report: "Den otevřených dveří" dates and, per program, the admission exams and "Jiná kritéria přijímání"
    (e.g. "body za prospěch" = points for school report grades).
  * The school's own website from the MŠMT register: links to its Facebook, Instagram, YouTube and TikTok profiles,
    and open-day dates for schools whose card announces none still to come (marked "source": "web").

Pages are fetched politely (Infoabsolvent one request per second; school websites a few at a time, each host once)
and cached in .cache/data-sources/. Only facts are stored; wording for the pages is in src/lib/school-extras.ts.

Usage:
  python scripts/build-school-extras.py [--refresh | --refresh-cards] [--skip-social]
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--skip-social", action="store_true")
    parser.add_argument("--refresh-cards", action="store_true", help="re-download only the Infoabsolvent cards")
    parser.add_argument("--skip-web-open-days", action="store_true")
    parser.add_argument(
        "--update-specializations",
        action="store_true",
        help="only add the ŠVP specializations from the cached cards to the existing output (no downloads)",
    )
    args = parser.parse_args()
    register = json.loads(SCHOOLS.read_text(encoding="utf-8"))
    schools = register["schools"]

    if args.update_specializations:
        payload = json.loads(OUT.read_text(encoding="utf-8"))
        for school in schools:
            target = CARD_CACHE / f"{school['redIzo']}.html"
            page = target.read_text(encoding="utf-8") if target.exists() else MISSING
            entry = payload["schools"].setdefault(school["id"], {"redIzo": school["redIzo"], "openDays": None, "admissions": {}, "social": {}})
            entry["specializations"] = {} if page == MISSING else parse_specializations(page)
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

    payload = {
        "fetchedAt": date.today().isoformat(),
        "sources": {
            "infoabsolvent": {"label": "Infoabsolvent.cz (NPI ČR)", "url": "https://www.infoabsolvent.cz/", "cardUrl": CARD_URL},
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
