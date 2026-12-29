#!/usr/bin/env python3
"""
build_data.py — parse the markdown docs into structured JSON for the site.

Source of truth stays the markdown tables. This reads every docs/*.md file,
extracts category/section/country structure + each offer row, and emits
site/data.json consumed by the static explorer.

Run from the repo root:  python build_data.py
"""
import json
import re
from datetime import datetime, timezone
import os
from pathlib import Path

REPO = Path(__file__).resolve().parent
DOCS = REPO / "docs"
OUT = REPO / "assets" / "data.json"

# Category metadata: file -> (id, label, icon, tagline, order, force_kind)
# force_kind overrides section detection: the whole GitHub Pack requires student
# verification, and scholarships are inherently student-only.
CATEGORIES = {
    "ai.md":            ("ai",            "AI & coding assistants",       "sparkles", "Copilot, Cursor, free LLM tiers", 1, None),
    "github-pack.md":   ("github-pack",   "GitHub Student Developer Pack","package", "70+ tools with one signup", 2, "student"),
    "dev.md":           ("dev",           "Dev tools, cloud & free tiers","cloud", "Cloud credits, hosting at $0", 3, None),
    "design.md":        ("design",        "Design, 3D, gamedev & audio",  "palette", "Figma, Autodesk, music software", 4, None),
    "learning.md":      ("learning",      "Learning, courses & textbooks","book-open", "Free courses & certificates", 5, None),
    "career.md":        ("career",        "Career & internships",         "briefcase", "CV builders, fellowships, jobs", 6, None),
    "productivity.md":  ("productivity",  "Study tools & useful sites",   "brain", "Anki, Obsidian, everyday tools", 7, None),
    "entertainment.md": ("entertainment", "Streaming, media & gaming",    "tv", "Spotify, YouTube, free games", 8, None),
    "money.md":         ("money",         "Money, banking & budgeting",   "piggy-bank", "No-fee accounts, budgeting", 9, None),
    "scholarships.md":  ("scholarships",  "Scholarships & grants",        "graduation-cap", "Erasmus, Fulbright, DAAD", 10, "student"),
    "countries.md":     ("countries",     "Offers by country",            "globe", "Transport, banking, gov aid", 11, None),
}

LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
BOLD_RE = re.compile(r"\*\*([^*]+)\*\*")
STAR_RE = re.compile(r"^⭐\s*")


EMOJI_RE = re.compile(
    r"[\U0001F000-\U0001FAFF☀-➿\U0001F1E6-\U0001F1FF←-⇿⬀-⯿\uFE0F]"
)


def strip_md(text: str) -> str:
    """Remove markdown formatting and emojis, keep readable text.

    The site UI is emoji-free by design (icons are SVG); emojis stay in the
    markdown source for GitHub rendering but never leak into the JSON.
    """
    text = LINK_RE.sub(lambda m: m.group(1), text)
    text = BOLD_RE.sub(r"\1", text)
    text = EMOJI_RE.sub("", text)
    # tidy up artifacts: double spaces, leading punctuation junk
    text = re.sub(r"\s{2,}", " ", text)
    text = re.sub(r"^[\s\-–—·,]+", "", text)
    return text.strip()


def parse_links(cell: str):
    """Return list of {label, url} from a cell."""
    return [{"label": m.group(1), "url": m.group(2)} for m in LINK_RE.finditer(cell)]


def parse_row(cells):
    """Parse a table row into an offer dict. Returns None if malformed."""
    if len(cells) < 2:
        return None
    name_cell = cells[0].strip()
    if name_cell.lower() in ("offer", "") or name_cell.startswith("---"):
        return None
    starred = bool(STAR_RE.match(name_cell))
    name_clean = STAR_RE.sub("", name_cell)
    name_clean = BOLD_RE.sub(r"\1", name_clean).strip()

    what = strip_md(cells[1]) if len(cells) > 1 else ""

    offer = {
        "name": name_clean,
        "what": what,
        "starred": starred,
    }

    # Column 3 = verify or limits; column 4 = links. Some tables only have 3 cols.
    if len(cells) >= 4:
        offer["verify"] = strip_md(cells[2])
        links = parse_links(cells[3])
    elif len(cells) == 3:
        # 3-col tables: might be verify+link combined or limit+link
        links = parse_links(cells[2])
        leftover = LINK_RE.sub("", cells[2]).replace("·", " ").strip()
        if leftover:
            offer["verify"] = strip_md(leftover)
    else:
        links = parse_links(cells[-1])

    if links:
        offer["links"] = links
        offer["url"] = links[0]["url"]
    return offer


def split_row(line: str):
    """Split a markdown table row into cells."""
    line = line.strip()
    if not line.startswith("|"):
        return []
    # strip leading/trailing pipe, split on unescaped pipes
    body = line[1:]
    if body.endswith("|"):
        body = body[:-1]
    return [c.strip() for c in re.split(r"(?<!\\)\|", body)]


def is_sep(cells):
    return all(re.fullmatch(r":?-{2,}:?", c.strip()) for c in cells if c.strip())


def parse_category_file(path: Path):
    """Parse a category doc into sections with offers."""
    lines = path.read_text(encoding="utf-8").splitlines()
    sections = []
    cur_section = None
    cur_subsection = None

    for line in lines:
        h = re.match(r"^(#{2,4})\s+(.*)", line)
        if h:
            raw_title = h.group(2)
            title = strip_md(raw_title)
            lvl = len(h.group(1))
            if lvl == 2:
                kind = "free"
                if "🎓" in raw_title or "Student offers" in title or "verification required" in title:
                    kind = "student"
                elif "🆓" in raw_title or "Free for everyone" in title or "no student status" in title:
                    kind = "free"
                elif "⚠️" in raw_title or "Watch out" in title:
                    cur_section = None
                    cur_subsection = None
                    continue
                cur_section = {"title": title, "kind": kind, "offers": [], "subsections": {}}
                sections.append(cur_section)
                cur_subsection = None
            elif lvl in (3, 4) and cur_section is not None:
                cur_subsection = title
                cur_section["subsections"].setdefault(title, [])
            continue

        if line.strip().startswith("|") and cur_section is not None:
            cells = split_row(line)
            if not cells or is_sep(cells):
                continue
            offer = parse_row(cells)
            if offer:
                if cur_subsection:
                    offer["sub"] = cur_subsection
                    cur_section["subsections"][cur_subsection].append(offer)
                cur_section["offers"].append(offer)

    return sections


def parse_countries(path: Path):
    """Parse countries.md into country sections."""
    lines = path.read_text(encoding="utf-8").splitlines()
    countries = []
    cur = None
    for line in lines:
        h = re.match(r"^##\s+(.*)", line)
        if h:
            title = h.group(1).strip()
            # extract leading flag/emoji as its own field
            fm = re.match(r"^([^\w\s][^\s]*)\s+(.*)", title)
            if fm and not fm.group(1)[0].isalnum():
                flag, rest = fm.group(1), fm.group(2)
            else:
                flag, rest = "", title
            cur = {"name": strip_md(rest), "flag": flag, "raw": title, "offers": []}
            countries.append(cur)
            continue
        if cur is not None and line.strip().startswith("|"):
            cells = split_row(line)
            if not cells or is_sep(cells):
                continue
            offer = parse_row(cells)
            if offer:
                cur["offers"].append(offer)
    return countries


def main():
    data = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "site": "https://atsdopi.github.io/TheStudentRepo/",
        "repo": "https://github.com/ATSDopi/TheStudentRepo",
        "categories": [],
        "countries": [],
        "stats": {},
    }

    total = 0
    for fname, (cid, label, icon, tagline, order, force_kind) in sorted(
        CATEGORIES.items(), key=lambda kv: kv[1][4]
    ):
        path = DOCS / fname
        if not path.exists():
            continue
        if fname == "countries.md":
            countries = parse_countries(path)
            data["countries"] = countries
            ccount = sum(len(c["offers"]) for c in countries)
            data["categories"].append({
                "id": cid, "label": label, "icon": icon, "tagline": tagline,
                "order": order, "count": ccount, "isCountries": True,
            })
            total += ccount
            continue

        sections = parse_category_file(path)
        if force_kind:
            for sec in sections:
                sec["kind"] = force_kind
        count = sum(len(s["offers"]) for s in sections)
        data["categories"].append({
            "id": cid, "label": label, "icon": icon, "tagline": tagline,
            "order": order, "count": count, "sections": sections,
        })
        total += count

    data["stats"] = {
        "offers": total,
        "countries": len([c for c in data["countries"] if c["offers"]]),
        "categories": len(data["categories"]),
    }

    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"data.json written: {total} offers, {data['stats']['countries']} countries, {len(data['categories'])} categories")
    for c in data["categories"]:
        print(f"  {c['icon']} {c['label']}: {c['count']}")


if __name__ == "__main__":
    main()
