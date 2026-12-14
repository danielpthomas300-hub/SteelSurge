"""Keeps Steel AI's copy of this season's Competition Manual current.

    python tools/refresh_manual.py report.md [manual.pdf]

FIRST changes the manual during the season ("Team Updates"). This downloads the current
PDF, and if its version (TU12, TU13...) is newer than ours, rebuilds content/manuals/<year>.json
and writes a list of the rules that changed to report.md. It writes nothing and changes nothing
when we're up to date. Run by .github/workflows/refresh-manual.yml. Needs pdftotext (poppler).

When the PDF is a newer season's, it adds that season: the game's name and year come from the
cover page. It refuses to save when the result looks wrong (no name on the cover, few rules),
and says so in the report instead.
"""
import glob, json, os, re, subprocess, sys, tempfile, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_manuals as bm

out = sys.argv[1] if len(sys.argv) > 1 else "report.md"
LIVE = f"{bm.FR}/ftc/game/manual"                                  # always this season's manual
year = max(bm.SOURCES)
name = bm.SOURCES[year][0]
path = os.path.join(bm.OUT, f"{year}.json")
ipath = os.path.join(bm.OUT, "index.json")
label = lambda y: f"{y}–{(y + 1) % 100:02d}"


def report(title, body):
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(f"{title}\n\n{body}\n")
    print(title)


def mentions(rule):
    """Site files that name this rule in hand-written text, which can't update by itself."""
    hits = []
    for f in glob.glob(os.path.join(bm.ROOT, "assets/js/**/*.js"), recursive=True) + [os.path.join(bm.ROOT, p) for p in ("content/seasons.json", "tools/ftc_page.html", "tools/build_pages.py")]:
        if re.search(rf"\b{rule}\b", open(f, encoding="utf-8").read()):
            hits.append(os.path.relpath(f, bm.ROOT).replace(os.sep, "/"))
    return hits


def cover(text):
    """Year, game name, and version from the manual's first page. Any of them can be None."""
    page = text.split("\f")[0]
    y = re.search(r"\b(20\d\d)\s?[-–]\s?(20\d\d)\b", page)
    y = int(y[1]) if y and int(y[2]) == int(y[1]) + 1 else None
    v = re.search(r"Version:\s*(TU\s?\d+|V?\d[\w.]*)", page, re.I) or re.search(r"Team Update\s*(\d+)", page, re.I)
    v = re.sub(r"\s", "", v[1]).upper() if v else None
    if v and v.isdigit() and "Version" not in page:
        v = f"TU{int(v):02d}"
    game = None
    for l in (bm.clean(x) for x in page.split("\n")):
        l = re.sub(r"\s*presented by.*", "", l, flags=re.I)
        l = re.sub(r"(?<=\w)(TM|SM)$|[™®℠]", "", l).strip()
        if re.search(r"[A-Z]{3}", l) and l == l.upper() and len(l) <= 40 and not re.search(r"FIRST|MANUAL|VERSION|CONTENTS|UPDATE|CHALLENGE", l):
            game = l
            break
    return y, game, v


def source(y):
    """The season's own permanent link if it's up, so last year's answers keep opening last year's manual."""
    url = f"{bm.FR}/ftc/archive/{y + 1}/game/manual"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (site manual refresh)"}), timeout=60) as r:
            if r.read(5) == b"%PDF-":
                return [{"label": "Competition Manual", "url": url}]
    except OSError:
        pass
    return [{"label": "Competition Manual", "url": LIVE}]


def save(y, game, version, docs):
    srcs = source(y)
    with open(os.path.join(bm.OUT, f"{y}.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"year": y, "name": game, "version": version, "sources": srcs, "docs": docs}, f, ensure_ascii=False, separators=(",", ":"))
    rules = sum(1 for d in docs if d["r"])
    index = [e for e in json.load(open(ipath, encoding="utf-8")) if e["year"] != y]
    index.append({"year": y, "name": game, "rules": rules, "sections": len(docs) - rules, "sources": srcs, "version": version})
    index.sort(key=lambda e: -e["year"])
    with open(ipath, "w", encoding="utf-8", newline="\n") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)


def new_season(y, game, version, pdf):
    title = f"The {label(y)} game manual is out"
    docs = bm.parse(pdf, 0)
    rules = sum(1 for d in docs if d["r"])
    if not game or rules < 100:
        return report(f"{title}, but it couldn't be read", f"The cover's game name read as \"{game}\" and {rules} rules were found. FIRST may have changed the PDF's layout. Steel AI is still using {name}. `tools/refresh_manual.py` needs a look.")
    save(y, game, version or "V1", docs)
    report(f"New season: {game} ({label(y)})", f"""Steel AI now answers rules questions from the **{game}** manual ({rules} rules). That part is done.

Still on last season's game: the FTC page, the 3D field, the score calculator, and the portfolio check. The scheduled Claude task drafts those and puts them in a pull request for the team to check and merge. To do it by hand, follow `tools/NEW_SEASON.md`.

Official manual: {LIVE}""")


def main():
    pdf = sys.argv[2] if len(sys.argv) > 2 else os.path.join(tempfile.mkdtemp(), "manual.pdf")
    if len(sys.argv) <= 2:
        req = urllib.request.Request(LIVE, headers={"User-Agent": "Mozilla/5.0 (site manual refresh)"})
        with urllib.request.urlopen(req, timeout=120) as r, open(pdf, "wb") as f:
            f.write(r.read())
    if open(pdf, "rb").read(5) != b"%PDF-":
        sys.exit("The download isn't a PDF. Leaving our copy alone.")
    text = subprocess.run(["pdftotext", "-enc", "UTF-8", pdf, "-"], capture_output=True, check=True).stdout.decode("utf-8", "replace")
    y, game, version = cover(text)
    if not y:
        sys.exit("Couldn't find the season on the manual's cover. Leaving our copy alone.")
    if y > year:
        return new_season(y, game, version, pdf)
    if y < year:
        sys.exit(f"That's the {label(y)} manual, older than ours. Leaving our copy alone.")
    if not version:
        sys.exit("Couldn't find the manual's version. Leaving our copy alone.")
    old = json.load(open(path, encoding="utf-8"))
    if old.get("version") == version:
        return print(f"Already on {version}.")
    docs = bm.parse(pdf, 0)
    O = {d["r"]: d for d in old["docs"] if d["r"]}
    N = {d["r"]: d for d in docs if d["r"]}
    if len(N) < 0.9 * len(O) or len(docs) < 0.8 * len(old["docs"]):
        return report(f"The {version} manual couldn't be read properly", f"Only {len(N)} rules were found, and our copy has {len(O)}. FIRST may have changed the PDF's layout. Steel AI is still using {old.get('version', 'the older copy')}. `tools/build_manuals.py` needs a look.")
    # Page headers and table order vary between PDF readers, so compare the words, not the exact text
    words = lambda d: sorted(re.findall(r"[\w.%-]+", re.sub(r"Section \d+ [A-Z][\w ]+\([A-Z]\)", "", d["x"]).lower()))
    changed = [r for r in N if r in O and words(N[r]) != words(O[r])]
    added, gone = [r for r in N if r not in O], [r for r in O if r not in N]
    # Text outside numbered rules (the point table, field, awards, schedule), grouped by section name
    def sections(ds):
        g = {}
        for d in ds:
            if not d["r"] and d["s"]:
                g.setdefault(re.sub(r"^[\d.]+\s+", "", d["s"]), []).append(d)
        return g
    so, sn = sections(old["docs"]), sections(docs)
    # Long sections are stored in overlapping pieces, so compare which words appear, not how often
    joined = lambda ds: set(words({"x": re.sub(r"Section \d+ (Introduction|Advancement|ARENA|Glossary|Game Details|Tournament)", "", " ".join(d["x"] for d in ds))}))
    secs = [f"{ds[0]['s']} (p. {ds[0]['p']})" for k, ds in sn.items() if k not in so or joined(so[k]) != joined(ds)]
    save(year, name, version, docs)
    lines = [f"Steel AI now answers from **{version}** of the {name} manual. That part is done.", ""]
    look = []
    for kind, rules in (("Changed", changed), ("New", added), ("Removed", gone)):
        if rules:
            lines.append(f"**{kind}:** " + ", ".join(f"{r} (p. {N[r]['p']})" if r in N else r for r in rules))
            look += [f"- {r}: {', '.join(f'`{h}`' for h in mentions(r))}" for r in rules if mentions(r)]
    if secs:
        lines += ["", "**Sections with new wording:** " + ", ".join(secs[:25]) + (f", and {len(secs) - 25} more" if len(secs) > 25 else "")]
    if not (changed or added or gone):
        lines.append("No numbered rules changed wording.")
    if look:
        lines += ["", "**Please check these by hand.** The site mentions these rules in its own words, so the text may need a small edit:", *look]
    lines += ["", f"If a scoring section is listed above, check the point values too (score calculator, `assets/js/calc-data.js`). Official manual: {LIVE}", "", "The weekly Claude task checks these against the site and puts any edits in a pull request. Close this issue when it's dealt with."]
    report(f"Game manual updated to {version}", "\n".join(lines))


main()
