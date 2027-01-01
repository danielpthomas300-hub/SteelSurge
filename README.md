# Steel Surge — FTC Team 27254 website

**Live:** https://danielpthomas300-hub.github.io/SteelSurge/ (GitHub Pages) · https://steelsurge-27254.netlify.app (Netlify)

A static site: plain HTML, CSS, and JavaScript. No server, no database, no monthly cost. This file is for whoever maintains it.

---

## Updating the site (no code)

1. Open **/editor.html** (or press **Ctrl + Shift + E** on any page) and enter the team passcode.
2. Make changes. Drafts save on your device as you type. **Live preview** shows the real page beside the form.
3. Click **Publish** → review the list of changes and any warnings → copy → open `content.json` on GitHub → paste → **Commit changes**. GitHub Pages updates in about a minute.

**Handy editor features:** the **Overview** page shows what needs attention and has quick actions (log outreach, post an update, add a member or sponsor). **Ctrl + K** searches everything. **Ctrl + Z** undoes any change, even a deleted item. Back up or restore a draft under **Editor settings**. **Site sweep** (Site → Site sweep, or the Overview's quick actions) checks every page, internal link, picture, and data refresh on the live site in seconds, with a Fix button for each problem. Run it after publishing and before turning maintenance mode off (the editor offers to).

**Photos and logos:** use **Prepare a new image** on the photo field. It crops, shrinks, and downloads the file; then upload it to `assets/img/team/`, `projects/`, or `sponsors/` on GitHub (the Publish dialog links there).

**Master controls** (Site → Master controls) switch things for the whole site:
- **Maintenance mode:** a "We'll be right back" page for visitors. It hides the site but isn't real security.
- **Announcement banner:** a strip on every page, with an optional link and an end date so it hides itself.
- **Features:** turn off the Arcade, Match tools, scouting, Code Lab, weekly challenge, Media page, trophies, Steel AI, or the contact form. Their links disappear everywhere.
- **Search engines:** off asks Google not to list the site.

**More site options** (also under Site):
- **Appearance:** the accent color (presets or any custom color), the theme first-time visitors see, and animations on or off.
- **Home page:** show or hide each home section, rewrite the "what we do" cards and season steps, and pick the three featured arcade games.
- **Steel AI answers:** write your own question-and-answer pairs (meeting times, how to join). Steel AI gives these first.
- The Overview's **Systems** switches flip features on or off in one click, and its health score drops as to-dos pile up.

**Good to know:**
- **Outreach log** (Season → Outreach): log team hours per event (4 people × 3 hours = 12). The home and sponsor pages add up this season's hours (seasons start September 1).
- **Alumni:** tick "Alumni" on a member to move them to a small Alumni list on the Team page.
- Everything editable lives in `content/content.json`, if you'd rather edit it directly.

---

## What runs by itself

| Thing | Source |
|---|---|
| Events, matches, awards, "Up next" countdown | [FTCScout](https://ftcscout.org/teams/27254), live in visitors' browsers |
| Latest videos, backup FTC stats | Daily GitHub Action → `content/videos.json`, `content/ftc.json` |
| Every FTC team (for Kilovolt) | Same Action, once a week, retrying daily if FTCScout is busy → `content/teams.json` |
| Outreach hours, season label, team size | Calculated from the content |
| Steel AI's game manual | Daily GitHub Action → `content/manuals/` |
| Event results in Updates (our three latest events) | Written from FTCScout. If you post your own update around an event's date, yours replaces it |
| Team and event lookup, record scores on the FTC page | FTCScout, live in visitors' browsers |
| FTC game quizzes and scouting sheets | Built from the point values in `assets/js/calc-data.js` |
| Weekly arcade challenge | Rotates every Monday 00:00 UTC |

**GitHub Actions** (the repo's Actions tab, where you can also run each by hand):
- **Refresh site data:** daily. Needs **Settings → Actions → General → Workflow permissions → Read and write** (already set).
- **Refresh game manual:** daily. When FIRST posts a new Team Update, it updates the manual Steel AI answers from and opens an issue listing the rules that changed. After kickoff, it adds the new season's manual.
- **Daily live check:** opens every page of both live sites in a real browser, and opens an issue if something is broken. It closes the issue once it's fixed.
- **Site check:** every push. Rebuilds the HTML pages on `main` if someone forgot. Also runs a full browser test (every button, all games, accessibility, phone layout, Steel AI's tour, the editor; `tools/browser_test.mjs`). Checks scripts, content, links, puzzle levels, the Code Lab, and Kilovolt, scouting, calendar, portfolio, and robot calculator logic, and emails whoever pushed if something breaks.
- **Weekly link check:** Mondays. Opens an issue listing broken outside links or deleted videos, and closes it once they work again.
- **Sunday maintenance:** every Sunday. Runs every test, opens both live sites, checks links and the daily jobs, and looks for stale content. Posts the result as an issue, so you get one email a week even when everything is fine.
- **Open draft pull request:** when a Claude task below pushes a `claude/...` branch, this turns it into a pull request for the team to check and merge.

**Netlify** has no copy of its own. It shows whatever GitHub Pages is showing, so it updates itself. The whole Netlify site is the one file in `tools/netlify/`; don't deploy anything else there. `netlify.toml` tells Netlify to use that file and skip rebuilding for other changes, because each rebuild uses some of the free plan's monthly credits.

**Two scheduled Claude tasks** (on the computer where they were set up; they run when the Claude app is open, and catch up the next time it opens):
- **Steel Surge Sunday maintenance:** Sundays at about 5 PM. Runs every check, opens both live sites, reads the issues the jobs above open, and fixes what it can.
- **Steel Surge new season:** every day in September. Once FIRST releases the new game, updates the whole site for it ([instructions](tools/NEW_SEASON.md)).

They only suggest changes in pull requests. Nothing goes live until someone merges them.

**One thing to set up once:**
- **Contact form:** messages go to the team email through [FormSubmit](https://formsubmit.co). The first message ever sent triggers an "Activate Form" email (check spam); messages arrive only after someone clicks it. If sending fails, visitors get a pre-filled email instead.

---

## What's on the site, and where it lives

| Feature | Page | Change it in |
|---|---|---|
| **Code Lab**: coding, CAD, and outreach lessons; debug questions; drills; robot challenges with a simulated field (autonomous + TeleOp) | `codelab.html` | `assets/js/codelab-data.js`, then run `node tools/test_codelab.js` |
| **Match tools**: score calculator for every game since 2017–18 (one alliance or both, and the quickest ways to win or earn a ranking point), plus event scouting (FTCScout stats, notes, pick list) | `calculator.html` | Point values: `assets/js/calc-data.js`. Math: `assets/js/match-model.js`. Scouting: `assets/js/scouting.js` |
| **Explanations** that pop up over the match tools and online match buttons (point, Tab key, or press and hold) | `calculator.html` and the games | The words: `assets/js/tips.js` |
| **Match timer**: the real match clock with sounds, cycle counting, and a practice log | `calculator.html#timer` | Screen: `assets/js/match-timer.js`. Timing: `plan` in `assets/js/match-model.js`. Voice lines for each season: `assets/js/match-voice.js`. Recordings: `assets/audio/`, made with `tools/record_voice.py` |
| **Team room**: a 6-letter code that keeps scouting sheets, event notes, picks, and the checklist the same on every device. Devices connect straight to the host's (nothing is stored on a server), and anyone can take over if the host leaves | above the tools on `calculator.html` | Screen and connection: `assets/js/team-room.js`. Rules for who has the newest copy: `assets/js/room-model.js`. Connecting browsers (shared with the arcade): `assets/js/connect.js` |
| **Scrimmage mode**: a scoreboard with the match clock, scoring from helpers' phones, and standings | `calculator.html#timer` | `assets/js/scrimmage.js`. Winner and standings: `result` and `standings` in `assets/js/match-model.js` |
| **Path planner checks**: warns about walls, the field, and the partner's robot, and writes Pedro Pathing 3 or Road Runner 1.0 code | `calculator.html#planner` | `assets/js/path-model.js`. What's solid on each field: `assets/js/field-solids.js`, made by `node tools/make_fields.mjs` from the 3D fields |
| **Event day**: next match, partners and opponents, the day's schedule, and a pre-match checklist | `calculator.html#day` | `assets/js/event-day.js` (the checklist everyone starts with is `START` at the top). The event comes from `assets/js/scouting.js`. Math: `day` in `assets/js/scout-model.js` |
| **Pit, inspection, and playoffs**: battery tracker, repair log, the robot rules to check, a size checker, and the live double elimination bracket | `calculator.html#day-pit`, `#day-inspection`, `#day-playoffs` | Screens and the inspection list (`CHECKS`): `assets/js/pit-crew.js`. Bracket, battery, and size rules: `assets/js/pit-model.js` |
| **Robot calculators**: drivetrain, encoder ticks, mecanum, arm & lift, and a flywheel shooter (speed for a distance, shooting table, spin-up), a motor finder, servos, battery and current, belt/chain/gear spacing, and an autonomous timer. Saved robots stay on each person's device. Link to one with `calculator.html#robot-shooter` (or `-motor`, `-drivetrain`, `-arm`, `-servo`, `-mecanum`, `-encoder`, `-auto`, `-belts`, `-battery`) | `calculator.html#robot` | Screens: `assets/js/robot-calc.js` and `robot-tools.js`. Math and motor specs: `assets/js/robot-math.js` |
| **Scouting sheets**: match and pit sheets for every game, results, pick list, match plans, mistake checks, path planner, QR sharing, printing. Saved on each person's device, and shared only through a team room, QR code, or file | `calculator.html#sheets` | Questions: `assets/js/sheet-model.js`. Pick list, predictions, and checks: `assets/js/sheet-insight.js`. Screens: `assets/js/sheets.js`. Drawing: `assets/js/auto-sketch.js`. Field maps: run `node tools/make_fields.mjs` |
| **Arcade**: 15 games with 5 difficulty levels, trophies, and a weekly challenge | `arcade.html`, `arcade/` | `assets/js/arcade/` (shared engine: `kit.js`) |
| **Online play**: room codes for all 15 arcade games, up to 8 players (puzzle games race through the same puzzles). Browsers connect to each other; PeerJS's free public service introduces them. Players pick a nickname (checked by a word filter) and build a robot picture. No accounts, chat, or photos. Very strict school networks can block it. Turn it off in the editor under Master controls | the menu of each game | `assets/js/arcade/online.js`, `profile.js` (names and pictures), and `ONLINE_GAMES` in `tools/build_pages.py` |
| **FTC page**: every game since 2017–18 with a 3D field, quiz, and comparison; rule finder; team and event lookup | `ftc.html` | `assets/js/pages/ftc-tools.js`, `content/seasons.json`, `assets/js/fields3d.js`, `tools/ftc_page.html` |
| **Steel AI**: answers questions from the site's content and the official game manuals | every page | `assets/js/steel-ai.js` (`BASICS` list), `content/manuals/` |
| **Find anything**: Ctrl+K, `/`, or the search button jumps to any page, tool, game, or setting; the 404 page suggests matches for the address typed | every page | `findItems()` in `assets/js/site.js` |
| **Ways to play**: nine arcade games have a second mode with its own best score and trophy; Gridlock and Wire Up have a daily board that's the same for everyone, with a streak | `arcade/` | `game.modes`, `dailySeed()`, and `dailyDone()` in `assets/js/arcade/kit.js`. Online matches always use Classic |
| **Puzzle levels**: Gridlock 40, Autonomous 30, Echo 18, Mecanum Rush 12 courses | `arcade/` | `tools/gridlock_levels.js`, `tools/autonomous_levels.js`, and `tools/echo_levels.js` make levels; `node tools/check_levels.js` replays the solutions |
| **Kilovolt**: 245 lists with about 12,300 answers, and six solo or same-device ways to play | `arcade/kilovolt.html` | Lists: `kilovolt-facts.js` (FTC, engineering, science) and `kilovolt-more.js` (everything else) in `assets/js/arcade/`. Short Circuit, A to Z, Pass and Play: `kilovolt-modes.js`. Add a list with one `L(...)` line, most obvious answer first |
| **Offline play**: all 15 games are saved on the device, and the Arcade page says when it's ready | `arcade.html` | `offlineCard()` in `assets/js/pages/arcade.js`. What gets saved: `_core` in `tools/build_pages.py` |
| **Install as an app**: "Install the app" in the footer (or Share → Add to Home Screen on iPhone). Works offline; long-press the icon for shortcuts | every page | `manifest.webmanifest`, `installApp()` in `assets/js/site.js` |
| **Subteam quiz**: "Which subteam are you?" on the Team page. Twelve questions and six types (Builder, Designer, Coder, Driver, Connector, Storyteller), each with a full profile (a build day, a growth path, things to try on the site, who it works best with). Share links carry your answers so a friend can compare; results can be saved as an image. Results always point to a subteam that's in the member list (types like CAD or Drive team count toward Mechanical unless the team has that subteam) | `team.html#quiz` (a shared result: `#quiz=builder`) | `TYPES` and `QUIZ` in `assets/js/pages/subteam-quiz.js`; `node tools/test_features.js` checks the balance |
| **Trophies**: 115 trophies, saved per browser | `trophies.html` | `assets/js/trophies.js` |

How the Code Lab works: `minijava.js` runs a simplified Java in the browser with real Java rules and beginner-friendly errors; `codelab-sim.js` is the field and robot. Its test suite checks every answer and drives every challenge to prove it can be finished.

---

## Once a year, after kickoff

1. Steel AI gets the new game manual by itself, within a day.
2. The new season task drafts the FTC page, 3D field, score calculator, scouting sheet, and portfolio rules, and opens a pull request. **Check the point values against the manual, then merge it.** To do it by hand, follow [tools/NEW_SEASON.md](tools/NEW_SEASON.md).
3. **Outreach:** update the "hours to show" caption in the editor if you aren't logging events yet.

---

## Developer notes

```
*.html, arcade/*.html     Generated pages. Edit tools/build_pages.py, not these.
content/                  content.json (editable) + auto-refreshed data
assets/js/site.js         Shared by every page: header, footer, theme, content, FTCScout, accessibility
assets/js/pages/          One file per page (home, team, ftc, media…), loaded only on that page
assets/js/*-model.js etc. Logic without page code (scouting math, scouting sheets, quizzes, rule search, calendar files, Kilovolt matching,
                          portfolio rules, robot calculator math), tested by tools/test_features.js
assets/js/editor.js       Team editor
assets/css/               site.css (design tokens at the top) + page styles
tools/                    Page builder, checks, tests, image generators, data refresh
.github/workflows/        Data refresh, site check, link check, Sunday maintenance
```

| Task | Command |
|---|---|
| Run locally | `python tools/serve.py`, then open http://localhost:5173 |
| Rebuild pages after changing HTML, CSS, or JS | `python tools/build_pages.py` (stamps a new version so visitors get updates) |
| Run every check | `python tools/check_content.py`, `python tools/check_links.py`, `node tools/check_levels.js`, `node tools/test_codelab.js`, `node tools/test_features.js` |
| Check outside links | `node tools/check_external.mjs` |
| New logo or icons | Replace `assets/img/brand/logo-source.png`, then `python tools/make_images.py`, `python tools/make_og.py` (link previews), and `python tools/make_merch.py` (needs `pip install pillow`) |
| Publish code changes | Commit and push to `main`; GitHub Pages updates itself. Netlify follows by itself. |

- **Editor passcode:** only a SHA-256 hash is stored. It keeps visitors out of the editor, but publishing always needs the team's GitHub login.
- **Privacy:** members show names, roles, and photos only. All contact goes through the team email.
- **Custom domain later:** add a `CNAME` file and change `SITE` in `tools/build_pages.py`.
- **Easter egg:** ↑ ↑ ↓ ↓ ← → ← → B A on any page.
