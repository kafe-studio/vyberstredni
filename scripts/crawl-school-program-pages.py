"""
Crawl each school's own website for the pages about its programs ("Obory", "Studijní obory", "Pro uchazeče", one page
per program), so build-school-extras.py can read the specializations the school offers there.

From the cached homepage (.cache/data-sources/school-websites/<id>.html, written by build-school-extras.py) it follows
same-site links whose text or address speaks about programs or admissions, then one level deeper the links naming one
of the school's programs. Pages are fetched politely: one request at a time per website with a pause, a few websites
in parallel. Pages are cached in .cache/data-sources/school-websites-programs/<id>/ with an index.json; only the cache
is written, the data files are built by build-school-extras.py --update-specializations.

Usage:
  python scripts/crawl-school-program-pages.py [--refresh] [--limit N]
"""

from __future__ import annotations

import argparse
import hashlib
import html
import http.client
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHOOLS = ROOT / "src" / "data" / "official-schools.json"
CACHE = ROOT / ".cache" / "data-sources"
HOME_CACHE = CACHE / "school-websites"
OUT = CACHE / "school-websites-programs"
USER_AGENT = "vyberstredni-data-build/1.0"
MISSING = "<!-- not available -->"
DELAY = 0.7
WORKERS = 40
FIRST_LEVEL = 8
SECOND_LEVEL = 14
MAX_BYTES = 3_000_000

LINK = re.compile(r'<a\b[^>]*?href\s*=\s*["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', re.I | re.S)
SKIP_URL = re.compile(
    r"\.(?:pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|svg|webp|zip|rar|mp4|mp3)(?:$|\?)|^(?:mailto|tel|javascript):|"
    r"facebook|instagram|youtube|tiktok|twitter|linkedin|google|/wp-content/uploads/|[?&](?:print|share)=",
    re.I,
)
# Words that point to program pages, by weight.
HINTS = [
    (re.compile(r"obor|zaměřen|zamereni|ŠVP|svp\b|vzdělávací program|vzdelavaci-program", re.I), 5),
    (re.compile(r"nabídka stud|nabidka-stud|studijní|studijni|učební|ucebni|studium|studujte|maturitní|výuční", re.I), 4),
    (re.compile(r"uchazeč|uchazec|přijímac|prijimac|přijetí|prijeti|pro rodiče|deváťák|devatak|zájemc|zajemc", re.I), 3),
    (re.compile(r"o škole|o-skole|škola|skola|vzdělávání|vzdelavani", re.I), 1),
]
AVOID = re.compile(
    r"kontakt|galerie|fotogalerie|aktualit|novinky|jídeln|jidelna|rozvrh|suplov|kalendář|kalendar|archiv|dokumenty-skoly"
    r"|výroční|vyrocni|gdpr|cookies|login|přihlásit|prihlasit|e-?shop|kariér|kariera|volná místa|volna-mista|sponzor",
    re.I,
)


def comparable(name: str) -> str:
    plain = "".join(c for c in unicodedata.normalize("NFD", name.casefold()) if not unicodedata.combining(c))
    return " ".join(re.sub(r"[-–—]", " ", plain).split())


def decode(body: bytes, header_charset: str | None) -> str:
    charsets = [header_charset] if header_charset else []
    meta = re.search(rb'charset\s*=\s*["\']?([A-Za-z0-9_-]+)', body[:4096])
    if meta:
        charsets.append(meta.group(1).decode("ascii", "ignore"))
    for charset in [*charsets, "utf-8"]:
        try:
            return body.decode(charset)
        except (LookupError, UnicodeDecodeError):
            continue
    return body.decode("cp1250", errors="replace")


def fetch(url: str) -> tuple[str, str]:
    """(final url, html) or (url, MISSING). Any failure of one page (a broken link, a bad redirect) just skips it."""
    # Links with spaces or non-ASCII letters in the path (as some school sites write them) are encoded first.
    url = urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*~")
    try:
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "cs"})
        with urllib.request.urlopen(request, timeout=20) as response:
            if "html" not in (response.headers.get_content_type() or ""):
                return url, MISSING
            return response.geturl(), decode(response.read(MAX_BYTES), response.headers.get_content_charset())
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ValueError, ConnectionError, OSError, UnicodeError):
        return url, MISSING


def site_of(url: str) -> str:
    host = urllib.parse.urlsplit(url).hostname or ""
    return ".".join(host.removeprefix("www.").split(".")[-2:])


def links(page: str, base: str) -> list[tuple[str, str]]:
    found = []
    site = site_of(base)
    for href, inner in LINK.findall(page):
        href = html.unescape(href.strip())
        if SKIP_URL.search(href):
            continue
        url = urllib.parse.urljoin(base, href).split("#")[0]
        if urllib.parse.urlsplit(url).scheme not in ("http", "https") or site_of(url) != site:
            continue
        text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", inner)).split())
        found.append((url, text))
    return found


def score(url: str, text: str, program_names: list[str]) -> int:
    haystack = f"{text} {urllib.parse.unquote(url)}"
    if AVOID.search(text) or re.search(r"/20\d\d/|\d{4}-\d{2}-\d{2}", url):
        return 0
    points = sum(weight for pattern, weight in HINTS if pattern.search(haystack))
    plain = comparable(haystack.replace("-", " ").replace("_", " ").replace("/", " "))
    points += 6 * sum(1 for name in program_names if len(name) > 4 and name in plain)
    return points


def crawl(school: dict, refresh: bool) -> tuple[str, int]:
    target = OUT / school["id"]
    index_path = target / "index.json"
    if index_path.exists() and not refresh:
        return school["id"], -1
    home_path = HOME_CACHE / f"{school['id']}.html"
    raw = (school.get("website") or "").strip()
    if not raw or not home_path.exists():
        return school["id"], 0
    home = home_path.read_text(encoding="utf-8")
    base = raw if raw.startswith("http") else f"https://{raw}"
    if home == MISSING:
        base, home = fetch(base)
        if home == MISSING:
            return school["id"], 0
    program_names = sorted({comparable(p["name"]) for p in school["programs"]})
    target.mkdir(parents=True, exist_ok=True)
    index: list[dict] = []
    seen = {base.rstrip("/")}

    def take(candidates: list[tuple[str, str]], count: int) -> list[tuple[str, str]]:
        ranked: dict[str, tuple[int, str]] = {}
        for url, text in candidates:
            key = url.rstrip("/")
            if key in seen:
                continue
            points = score(url, text, program_names)
            if points >= 3 and points > ranked.get(key, (0, ""))[0]:
                ranked[key] = (points, url)
        chosen = sorted(ranked.values(), key=lambda item: -item[0])[:count]
        return [(url, next((t for u, t in candidates if u == url), "")) for _, url in chosen]

    def get(url: str, anchor: str, level: int) -> str:
        seen.add(url.rstrip("/"))
        time.sleep(DELAY)
        final, page = fetch(url)
        if page == MISSING:
            return MISSING
        name = hashlib.sha1(final.encode()).hexdigest()[:12] + ".html"
        (target / name).write_text(page, encoding="utf-8")
        index.append({"url": final, "anchor": anchor, "level": level, "file": name})
        return page

    first_pages = []
    for url, anchor in take(links(home, base), FIRST_LEVEL):
        page = get(url, anchor, 1)
        if page != MISSING:
            first_pages.append((url, page))
    second = [link for url, page in first_pages for link in links(page, url)]
    for url, anchor in take(second, SECOND_LEVEL):
        get(url, anchor, 2)
    index_path.write_text(json.dumps({"home": base, "pages": index}, ensure_ascii=False, indent=1), encoding="utf-8")
    return school["id"], len(index)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--limit", type=int, default=0)
    args = parser.parse_args()
    schools = json.loads(SCHOOLS.read_text(encoding="utf-8"))["schools"]
    if args.limit:
        schools = schools[: args.limit]
    # Schools sharing a website are crawled one after another, so a site never gets parallel requests from us.
    by_site: dict[str, list[dict]] = defaultdict(list)
    for school in schools:
        raw = (school.get("website") or "").strip()
        by_site[site_of(raw if raw.startswith("http") else f"https://{raw}") if raw else school["id"]].append(school)

    done = 0
    pages = 0

    def run(group: list[dict]) -> list[tuple[str, int]]:
        results = []
        for school in group:
            try:
                results.append(crawl(school, args.refresh))
            except Exception as error:  # one broken website must not stop the crawl of the others
                print(f"  {school['id']}: {error!r}", file=sys.stderr, flush=True)
                results.append((school["id"], 0))
        return results

    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        for results in pool.map(run, by_site.values()):
            for _, count in results:
                done += 1
                pages += max(count, 0)
            if done % 50 < len(results):
                print(f"{done}/{len(schools)} schools, {pages} pages", flush=True)
    print(f"done: {done} schools, {pages} new pages -> {OUT.relative_to(ROOT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
