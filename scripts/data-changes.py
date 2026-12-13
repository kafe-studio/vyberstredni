"""
Compare the site's school data before and after an update: schools, their programs and the programs'
specializations (zaměření). Prints a Czech summary in Markdown and can write the same as JSON for the admin.

Usage:
  python scripts/data-changes.py --before git:HEAD [--after src/data] [--json src/data/data-update.json]
  python scripts/data-changes.py --before path/to/old/data/dir

--before is a directory with the old official-schools.json and school-extras.json, or git:<ref> to read them from git.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ("official-schools.json", "school-extras.json")
LIST_LIMIT = 300


def load(source: str) -> dict[str, dict]:
    data = {}
    for name in FILES:
        if source.startswith("git:"):
            ref = source[4:]
            text = subprocess.run(
                ["git", "show", f"{ref}:src/data/{name}"], cwd=ROOT, capture_output=True, encoding="utf-8", check=True,
            ).stdout
        else:
            text = (Path(source) / name).read_text(encoding="utf-8")
        data[name] = json.loads(text)
    return data


def comparable(name: str) -> str:
    return " ".join(name.casefold().split())


def snapshot(data: dict[str, dict]) -> dict:
    schools = {school["id"]: school for school in data["official-schools.json"]["schools"]}
    extras = data["school-extras.json"]["schools"]
    programs = {
        (school_id, program["code"]): program["name"]
        for school_id, school in schools.items()
        for program in school["programs"]
        if not program["isPhasingOut"]
    }
    specializations = {
        (school_id, code, comparable(name)): name
        for school_id, entry in extras.items()
        if school_id in schools
        for code, names in (entry.get("specializations") or {}).items()
        for name in names
    }
    return {"schools": schools, "programs": programs, "specializations": specializations}


def compare(before: dict, after: dict) -> dict:
    old_schools, new_schools = before["schools"], after["schools"]
    school_label = lambda school_id: (new_schools.get(school_id) or old_schools.get(school_id) or {}).get("name", school_id)
    school_town = lambda school_id: (new_schools.get(school_id) or old_schools.get(school_id) or {}).get("town", "")

    def school_item(school_id: str) -> dict:
        return {"id": school_id, "name": school_label(school_id), "town": school_town(school_id)}

    added_schools = sorted(set(new_schools) - set(old_schools))
    removed_schools = sorted(set(old_schools) - set(new_schools))
    renamed = [
        {"id": school_id, "from": old_schools[school_id]["name"], "to": new_schools[school_id]["name"]}
        for school_id in sorted(set(new_schools) & set(old_schools))
        if old_schools[school_id]["name"] != new_schools[school_id]["name"]
    ]
    # Programs and specializations of schools that came or went are counted with the school, not listed again.
    stayed = set(new_schools) & set(old_schools)

    def program_items(keys: set) -> list[dict]:
        programs = {**before["programs"], **after["programs"]}
        return [
            {"school": school_item(school_id), "code": code, "name": programs[(school_id, code)]}
            for school_id, code in sorted(keys, key=lambda key: (school_label(key[0]), key[1]))
            if school_id in stayed
        ]

    def specialization_items(keys: set) -> list[dict]:
        names = {**before["specializations"], **after["specializations"]}
        return [
            {"school": school_item(school_id), "code": code, "name": names[(school_id, code, key)]}
            for school_id, code, key in sorted(keys, key=lambda key: (school_label(key[0]), key[1], key[2]))
            if school_id in stayed
        ]

    added_programs = program_items(set(after["programs"]) - set(before["programs"]))
    removed_programs = program_items(set(before["programs"]) - set(after["programs"]))
    added_specializations = specialization_items(set(after["specializations"]) - set(before["specializations"]))
    removed_specializations = specialization_items(set(before["specializations"]) - set(after["specializations"]))
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "totals": {
            "before": {key: len(before[key]) for key in ("schools", "programs", "specializations")},
            "after": {key: len(after[key]) for key in ("schools", "programs", "specializations")},
        },
        "schools": {
            "added": [school_item(school_id) for school_id in added_schools],
            "removed": [school_item(school_id) for school_id in removed_schools],
            "renamed": renamed,
        },
        "programs": {
            "addedCount": len(added_programs),
            "removedCount": len(removed_programs),
            "added": added_programs[:LIST_LIMIT],
            "removed": removed_programs[:LIST_LIMIT],
        },
        "specializations": {
            "addedCount": len(added_specializations),
            "removedCount": len(removed_specializations),
            "added": added_specializations[:LIST_LIMIT],
            "removed": removed_specializations[:LIST_LIMIT],
        },
    }


def markdown(report: dict, examples: int = 15) -> str:
    totals = report["totals"]
    lines = ["## Změny v datech", ""]
    labels = {"schools": "Školy", "programs": "Obory u škol", "specializations": "Zaměření u škol"}
    lines += ["| | Před | Po | Rozdíl |", "|---|---:|---:|---:|"]
    for key, label in labels.items():
        old, new = totals["before"][key], totals["after"][key]
        lines.append(f"| {label} | {old} | {new} | {new - old:+d} |")
    lines.append("")

    def section(title: str, items: list[dict], count: int, render) -> None:
        if not count:
            return
        lines.append(f"**{title}: {count}**")
        lines.extend(f"- {render(item)}" for item in items[:examples])
        if count > examples:
            lines.append(f"- … a dalších {count - examples}")
        lines.append("")

    schools = report["schools"]
    section("Nové školy", schools["added"], len(schools["added"]), lambda item: f"{item['name']} ({item['town']})")
    section("Zrušené školy", schools["removed"], len(schools["removed"]), lambda item: f"{item['name']} ({item['town']})")
    section("Přejmenované školy", schools["renamed"], len(schools["renamed"]), lambda item: f"{item['from']} → {item['to']}")
    programs = report["programs"]
    render_program = lambda item: f"{item['school']['name']}: {item['code']} {item['name']}"
    section("Nové obory u škol", programs["added"], programs["addedCount"], render_program)
    section("Zrušené obory u škol", programs["removed"], programs["removedCount"], render_program)
    specializations = report["specializations"]
    render_specialization = lambda item: f"{item['school']['name']}: {item['code']} – {item['name']}"
    section("Nová zaměření", specializations["added"], specializations["addedCount"], render_specialization)
    section("Zrušená zaměření", specializations["removed"], specializations["removedCount"], render_specialization)
    if all(totals["before"][key] == totals["after"][key] for key in labels) and not any(
        (schools["added"], schools["removed"], schools["renamed"], programs["addedCount"], programs["removedCount"],
         specializations["addedCount"], specializations["removedCount"])
    ):
        lines.append("Beze změn.")
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--before", required=True)
    parser.add_argument("--after", default=str(ROOT / "src" / "data"))
    parser.add_argument("--json", help="write the report as JSON to this file")
    args = parser.parse_args()
    report = compare(snapshot(load(args.before)), snapshot(load(args.after)))
    if args.json:
        Path(args.json).write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    print(markdown(report))


if __name__ == "__main__":
    main()
