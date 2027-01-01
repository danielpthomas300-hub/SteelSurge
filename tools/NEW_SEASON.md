# Adding a new season's game

The manual job (`.github/workflows/refresh-manual.yml`) adds the new manual to `content/manuals/` by itself. Everything below needs someone to read and understand the game. The scheduled Claude task drafts it; a person checks and merges it.

**When:** `content/manuals/index.json` has a newer year than the top of `content/seasons.json`, **and** that manual has a scoring table with point values. FIRST sometimes posts a manual before kickoff without the game in it. If so, wait.

**Only source for facts:** the official manual. Text: `content/manuals/<year>.json`. The PDF link is in `index.json`. Download the PDF and look at the figures too (`pdftoppm -r 110 -png`), because the field's shape is only in the drawings. Never guess a number. If the manual doesn't say, leave it out.

## What to change

1. **`content/seasons.json`:** add the season at the top, with the same fields as the one below it. Write it for someone who has never seen FTC: what robots do, then why. Use the manual's capitalized names for game pieces. `endgame` is how many seconds are left when the endgame starts.
2. **`assets/js/calc-data.js`:** add the season at the top. The file's header explains each item type. Cover every row of the manual's point table, the maximum possible counts, fouls, and ranking points (regular-event thresholds).
3. **`assets/js/fields3d.js`:** add a `<year>(b)` builder at the top of `SEASONS`. Use the manual's dimensions in inches. Every game piece and structure gets a `b.part(name, detail, objects)` so people can hover over it.
4. **Scouting sheet:** it's built from `calc-data.js` by itself. Add the season to `EXTRAS` in `assets/js/sheet-model.js` with questions only this game needs, the same `endgame` seconds, and `flip` (whether the blue side of the field is the red side mirrored or rotated). Then draw its field map with `node tools/make_fields.mjs <year>`. The path planner's crash warnings come from the 3D field: `node tools/make_fields.mjs` also writes `assets/js/field-solids.js`. If a part is only tape or loose game pieces, add its name to `LOOSE` in `assets/js/fields3d.js`, so driving over it isn't called a crash.
5. **`assets/js/portfolio-rules.js`:** update `SEASON` and `AWARDS` from the judging sections. Update the matching test in `tools/test_features.js` to read the new manual.
6. **`assets/js/steel-ai.js`:** search for last season's label (like `2026–27`) and its game name. Check each award, portfolio, and rule-number answer against the new manual, then update the label. Add the game's name to the `alias` list, and add last season to the years in the portfolio answer's `named` test.
7. **Match timer voice:** add the season's lines to `SEASONS` in `assets/js/match-voice.js`. Leave `RECORDED` alone: until someone records the new lines with `tools/record_voice.py` (its first lines explain how), that season uses the device's own voice.
8. **Pre-match checklist:** check `START` in `assets/js/event-day.js` against the manual's rules for setting up before a match. Then check `CHECKS` in `assets/js/pit-crew.js` against the robot rules, and `BRACKETS`, `size`, and `fits` in `assets/js/pit-model.js` against the playoff tables and size limits.
9. **Kilovolt:** add the season's pieces to `kilovolt-facts.js` (`g-<year>`). In `kilovolt-more.js`, add two of them that no other season uses to `SEASONS`, and add the year to the list under `KilovoltOdd`.
10. **Everywhere else:** search `assets/js`, `tools/build_pages.py`, and `tools/ftc_page.html` for last season's label, game name, and any rule numbers. Arcade games themed on an older game can stay as they are.

## Check it

- Make a table of every point value: what it is, the points, the manual page, and where it is in `calc-data.js` and `seasons.json`. Read each one from the PDF again, separately from writing it. The tests can't tell a wrong number from a right one, so this step matters most.
- Work out two example matches by hand from the manual and enter them in the calculator.
- Open the field in a browser from above and from the audience side, and compare it with the manual's overview figure.
- Run `python tools/build_pages.py` and then every check listed in the README, including `node tools/browser_test.mjs`.

## Hand it over

Push to a branch named `claude/season-<year>`. A pull request opens by itself. The last commit's message becomes its description, so put the point-value table there, plus anything you weren't sure about. Never push this to `main`.
