#!/usr/bin/env node
/* Tests for the site's newer features (run on every push by the Site check workflow):
     Kilovolt answer matching and prompt lists   assets/js/arcade/kilovolt-match.js, kilovolt-facts.js, kilovolt-more.js
     Scouting predictions and rank projection    assets/js/scout-model.js
     Calendar files and Google links             assets/js/ics.js
     Portfolio check scoring                     assets/js/portfolio-rules.js
     Arcade wiring (pages, trophies, counts)     assets/js/site.js, trophies.js, tools/build_pages.py
     Scouting sheets, paths, QR codes            assets/js/sheet-model.js, qr.js
     Season quiz and rule finder                 assets/js/ftc-model.js
     Robot calculators (drivetrain, encoders,    assets/js/robot-math.js
       mecanum, arm and lift)
   Usage: node tools/test_features.js */
"use strict";
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
global.window = global.window || {};
const KM = require(path.join(ROOT, "assets/js/arcade/kilovolt-match.js"));
require(path.join(ROOT, "assets/js/arcade/kilovolt-facts.js")); // sets window.KilovoltFacts
require(path.join(ROOT, "assets/js/arcade/kilovolt-more.js")); // adds more lists, and window.KilovoltOdd
const SM = require(path.join(ROOT, "assets/js/scout-model.js"));
const CAL = require(path.join(ROOT, "assets/js/ics.js"));
const PR = require(path.join(ROOT, "assets/js/portfolio-rules.js"));

let passed = 0; const failures = [];
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failures.push(`${name}\n    ${e.message}`); } };
const eq = (a, b, msg = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg || "expected true"); };
const near = (a, b, tol, msg = "") => { if (Math.abs(a - b) > tol) throw new Error(`${msg} expected ${b} ± ${tol}, got ${a}`); };

/* ---------------- Kilovolt ---------------- */
const FACTS = window.KilovoltFacts;
const READ = new Map(); // each list is read once: there are thousands of answers to check
const itemsOf = (id) => { if (!READ.has(id)) READ.set(id, KM.readList(FACTS.find((x) => x.id === id).items)); return READ.get(id); };
const answer = (id, raw) => { const r = KM.matchList(itemsOf(id), raw); return !r ? "none" : r.ambiguous ? "ambiguous" : `${r.item.name}${r.fuzzy ? " (typo)" : ""}`; };

test("Kilovolt: every prompt has a unique id, a type, and text", () => {
  const ids = new Set();
  for (const f of FACTS) { ok(!ids.has(f.id), `duplicate id ${f.id}`); ids.add(f.id); ok(["game", "ftc", "stem", "gen"].includes(f.type), `${f.id} has type ${f.type}`); ok(f.type !== "stem" || ["build", "science", "math", "people"].includes(f.topic), `${f.id} needs a topic`); ok(f.type !== "gen" || ["world", "nature", "culture", "past", "everyday"].includes(f.topic), `${f.id} needs a topic`); ok(/^Name /.test(f.text), `${f.id} text should start with "Name"`); }
});
test("Kilovolt: every prompt has at least 3 distinct answers", () => {
  for (const f of FACTS) { const n = itemsOf(f.id).length; ok(n >= 3, `${f.id} has only ${n} usable answers`); }
});
test("Kilovolt: no answer is a duplicate of another in the same prompt", () => {
  for (const f of FACTS) { const names = f.items.split("|").map((n) => n.trim()).filter(Boolean); ok(itemsOf(f.id).length === names.length, `${f.id}: ${names.length - itemsOf(f.id).length} answer(s) repeat another`); }
});
test("Kilovolt: exact answers, capitals, plurals, and 'the' are accepted", () => {
  eq(answer("g-2022", "cone"), "Cone"); eq(answer("g-2022", "Cones"), "Cone");
  eq(answer("g-2022", "the signal sleeves"), "Signal sleeve"); eq(answer("f-awards", "inspire"), "Inspire Award");
});
test("Kilovolt: short forms count (tank, omni, color, net)", () => {
  eq(answer("f-drive", "tank"), "Tank drive"); eq(answer("f-drive", "omni"), "Omni wheel");
  eq(answer("f-elec", "color"), "Color sensor"); eq(answer("g-2024", "net"), "Net zone");
});
test("Kilovolt: other names, last names, and C++ and C# count", () => {
  eq(answer("b-tools", "allen wrench"), "Hex key"); eq(answer("p-people", "Einstein"), "Albert Einstein"); eq(answer("p-people", "schrodinger"), "Erwin Schrödinger"); eq(answer("b-engineer", "electrical engineering"), "Electrical");
  eq(["C", "c++", "C#", "c sharp"].map((x) => answer("m-langs", x)), ["C", "C++", "C#", "C#"]); eq(itemsOf("s-elements").length, 118); eq(itemsOf("s-planets").length, 8);
});
test("Kilovolt: every answer on every list is accepted as itself", () => { for (const f of FACTS) for (const it of itemsOf(f.id)) eq(answer(f.id, it.name), it.name); });
test("Kilovolt: lists that should be complete are", () => {
  for (const [id, n] of Object.entries({ "w-states": 50, "w-statecaps": 50, "w-parks": 63, "w-continents": 7, "w-africa": 54, "w-samerica": 12, "w-canada": 13, "h-presidents": 45, "h-colonies": 13, "h-wonders": 7, "c-nfl": 32, "c-nba": 30, "c-mlb": 30, "c-nhl": 32, "s-constell": 88, "s-dwarf": 5, "s-noble": 7, "m-greek": 24, "n-senses": 5 })) eq(itemsOf(id).length, n, `${id}:`);
  const world = itemsOf("w-countries"); for (const id of ["w-africa", "w-europe", "w-asia", "w-samerica", "w-landlocked"]) for (const it of itemsOf(id)) ok(world.some((x) => x.name === it.name), `${it.name} (${id}) isn't on the list of countries`);
});
test("Kilovolt: Short Circuit only uses real lists, and hand-picked odd ones are never right answers", () => {
  for (const [id, src] of Object.entries(window.KilovoltOdd)) {
    const keys = new Set(itemsOf(id).flatMap((it) => it.keys)), free = (list) => list.filter((it) => !it.keys.some((x) => keys.has(x)));
    if (src[0] === "=") { const odd = KM.readList(src.slice(1)), left = free(odd); ok(id.startsWith("g-") ? left.length >= 10 : left.length === odd.length, `${id}: an odd one is on the list`); }
    else for (const from of src.split(" ")) ok(free(itemsOf(from)).length >= 3, `${id}: too few odd ones from ${from}`);
  }
});
test("Kilovolt: one typo is forgiven from 4 letters, swapped letters count as one", () => {
  eq(answer("g-2022", "cnoe"), "Cone (typo)"); eq(answer("f-drive", "tnak"), "Tank drive (typo)");
  eq(answer("f-drive", "mechanum"), "Mecanum (typo)"); eq(answer("f-drive", "mecahnum"), "Mecanum (typo)");
  eq(answer("f-awards", "inspyre"), "Inspire Award (typo)");
});
test("Kilovolt: too many typos, wrong first letters, and short misspellings are rejected", () => {
  eq(answer("f-parts", "amr"), "none"); eq(answer("g-2022", "xyzzy"), "none"); eq(answer("g-2022", "zone"), "none");
});
test("Kilovolt: everyday answers a player would really type are accepted", () => {
  const typed = {
    "f-parts": "chassis,camera,control hub,grabber,hood,bucket,standoff", "f-programs": "ftc,frc,fll,worlds", "f-events": "states,worlds,awards ceremony", "f-code": "github,vs code,vuforia",
    "f-sdk": "public,void,class,int,return,true", "b-make": "cut,drill,weld,glue,3d print,saw", "b-tools": "sandpaper,glue gun,mill", "c-breakfast": "coffee,milk,orange juice,fried egg", "c-sandwich": "breakfast sandwich,chicken parm,steak",
    "n-animals": "boar,seal", "n-bugs": "stick bug,inchworm", "n-weather": "hot,cold,windy,snowstorm", "m-files": "word,c,php", "m-os": "mac,mint", "m-keys": "up,power,hashtag", "e-school": "lunch,recess,us history", "e-feelings": "hungry,good,sick",
    "g-2025": "ball,purple ball,pattern", "g-2018": "gold,silver", "g-2022": "pole", "m-topics": "ratios,integrals,pythagorean theorem", "s-units": "day,year,cup",
  };
  for (const [id, list] of Object.entries(typed)) for (const a of list.split(",")) ok(!/none|typo/.test(answer(id, a)), `${id}: "${a}" should count`);
});
test("Kilovolt: a typo equally close to two answers isn't guessed", () => {
  const items = ["Rover", "Roves"].map((name, rank) => ({ name, rank, keys: KM.answerKeys(name) }));
  eq(KM.matchList(items, "rovee"), { ambiguous: true });
});
test("Kilovolt: team names ignore 'the', 'robotics', and punctuation", () => {
  eq(KM.key2("The Steel Surge Robotics"), "steelsurge"); eq(KM.key1("Steel-Surge!"), "steelsurge");
});
test("Kilovolt: typo limits by length", () => { eq([3, 4, 12, 13].map(KM.slack), [0, 1, 1, 2]); eq(KM.lev("cone", "cnoe", 2), 1); });

/* ---------------- Scouting ---------------- */
// A small made-up event: 8 teams with known strength, every team in 6 qualification matches
const TEAMS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n, name: `Team ${n}`, opr: 10 * n, rp: null, played: 0 }));
const oprOf = (n) => TEAMS.find((t) => t.n === n)?.opr ?? 0;
function schedule(scoreFor = (side) => side.reduce((s, n) => s + oprOf(n), 0)) {
  const out = []; let k = 1;
  for (let r = 0; r < 6; r++) for (let i = 0; i < 2; i++) {
    const order = [...TEAMS.map((t) => t.n)].sort((a, b) => ((a * 7 + r * 3 + i) % 8) - ((b * 7 + r * 3 + i) % 8));
    const red = order.slice(i * 4, i * 4 + 2), blue = order.slice(i * 4 + 2, i * 4 + 4);
    out.push({ n: k++, level: "Quals", red, blue, rs: scoreFor(red, k), bs: scoreFor(blue, k) });
  }
  return out;
}
test("Scouting: equal alliances are a coin flip, a stronger one is favored", () => {
  const a = { mean: 100, sd: 20 };
  near(SM.winChance(a, a), 0.5, 1e-6, "equal");
  ok(SM.winChance({ mean: 140, sd: 20 }, a) > 0.85, "much stronger should be > 85%");
  ok(SM.winChance({ mean: 105, sd: 20 }, a) > 0.5 && SM.winChance({ mean: 105, sd: 20 }, a) < 0.65, "slightly stronger is a small edge");
  near(SM.winChance({ mean: 120, sd: 20 }, a) + SM.winChance(a, { mean: 120, sd: 20 }), 1, 1e-6, "both sides add to 100%");
});
test("Scouting: a team that scores the same every match rates steady", () => {
  const cons = SM.consistency(TEAMS, schedule(), oprOf);
  for (const t of TEAMS) { const c = cons.get(t.n); ok(c && c.n >= 3, `team ${t.n} should have matches`); ok(c.score >= 95, `team ${t.n} steady score ${c.score}`); near(c.mean, t.opr, 0.01, `team ${t.n} share`); }
});
test("Scouting: a team whose scores swing rates lower", () => {
  const wild = (side, k) => side.reduce((s, n) => s + oprOf(n), 0) + (side.includes(3) ? (k % 2 ? 40 : -25) : 0);
  const cons = SM.consistency(TEAMS, schedule(wild), oprOf);
  ok(cons.get(3).score < 60, `team 3 should swing, got ${cons.get(3).score}`);
  ok(cons.get(8).score > cons.get(3).score, "a steady team rates higher than a swinging one");
});
test("Scouting: with every match played, the projection is the official ranking", () => {
  const teams = TEAMS.map((t, i) => ({ ...t, rp: 3 - i * 0.2, tb1: 0, tb2: 0, played: 6, w: 6 - i % 6, l: i % 6, t: 0, rank: 8 - i }));
  const res = SM.project({ teams, matches: schedule(), team: 1, K: 4, oprOf });
  eq(res.left, 0); eq(res.rows.map((r) => r.n), [8, 7, 6, 5, 4, 3, 2, 1]);
  eq(res.rows.map((r) => r.mid), [1, 2, 3, 4, 5, 6, 7, 8]);
});
test("Scouting: mid-event projection is sensible and repeatable", () => {
  const ms = schedule(); ms.slice(6).forEach((m) => { m.rs = null; m.bs = null; });
  const a = SM.project({ teams: TEAMS, matches: ms, team: 8, K: 4, seed: 42, runs: 1500, oprOf });
  const b = SM.project({ teams: TEAMS, matches: ms, team: 8, K: 4, seed: 42, runs: 1500, oprOf });
  eq(a.rows.map((r) => r.n), b.rows.map((r) => r.n), "same seed gives same answer");
  eq(a.left, 6); near(a.rows.reduce((s, r) => s + r.top, 0), 4, 1e-6, "top-4 chances add up to 4");
  ok(a.rows[0].n === 8 || a.rows[0].n === 7, `strongest teams should lead, got ${a.rows[0].n}`);
  ok(a.rows.at(-1).n <= 2, `weakest teams should trail, got ${a.rows.at(-1).n}`);
  for (const k of a.keys) { ok(k.pWin >= 0 && k.pWin <= 1, "win chance between 0 and 1"); ok(k.m.red.includes(8) || k.m.blue.includes(8), "key matches are ours"); }
});

test("Alliances: captains are the top teams, picking the best available in order", () => {
  const order = [8, 7, 6, 5, 4, 3, 2, 1];
  eq(SM.draft({ order, K: 2, size: 2, value: oprOf }), [[8, 6], [7, 5]]);
});
test("Alliances: 3-team alliances pick in a snake (round 2 reversed)", () => {
  eq(SM.draft({ order: [8, 7, 6, 5, 4, 3, 2, 1], K: 2, size: 3, value: oprOf }), [[8, 6, 3], [7, 5, 4]]);
});
test("Alliances: a forced pick is used, and crossed-off teams are skipped", () => {
  const order = [8, 7, 6, 5, 4, 3, 2, 1];
  eq(SM.draft({ order, K: 2, size: 2, value: oprOf, forced: { 8: [2] } }), [[8, 2], [7, 6]]);
  eq(SM.draft({ order, K: 2, size: 2, value: oprOf, taken: new Set([6]) }), [[8, 5], [7, 4]]);
});
test("Alliances: first-pick suggestions are ranked by win chance, and only for captains", () => {
  const order = [8, 7, 6, 5, 4, 3, 2, 1], cons = SM.consistency(TEAMS, schedule(), oprOf);
  const picks = SM.firstPicks({ order, K: 2, size: 2, us: 8, oprOf, cons });
  eq(picks[0].n, 6, "the strongest non-captain is the best pick");
  ok(picks.every((p, i) => i === 0 || Math.round(p.avg * 100) <= Math.round(picks[i - 1].avg * 100)), "sorted by win chance");
  ok(picks.every((p) => p.ours[0] === 8 && p.ours[1] === p.n), "our alliance includes the pick");
  eq(SM.firstPicks({ order, K: 2, size: 2, us: 3, oprOf, cons }), null, "not a captain");
});

/* ---------------- Calendar ---------------- */
const lines = (ics) => ics.split("\r\n");
test("Calendar: an all-day event ends the day after its last day", () => {
  const ics = CAL.icsFile([{ id: "a", title: "Qualifier", start: "2026-12-05", end: "2026-12-06" }], new Date("2026-11-01T00:00:00Z"));
  ok(lines(ics).includes("DTSTART;VALUE=DATE:20261205")); ok(lines(ics).includes("DTEND;VALUE=DATE:20261207"));
});
test("Calendar: dates roll over months and years", () => { eq(CAL.nextDay("2026-12-31"), "20270101"); eq(CAL.nextDay("2028-02-28"), "20280229"); eq(CAL.nextDay("2026-04-30"), "20260501"); });
test("Calendar: timed events use the start and end times", () => {
  const ics = CAL.icsFile([{ id: "b", title: "Demo", start: "2026-12-05", time: "18:00", endTime: "19:30" }]);
  ok(lines(ics).includes("DTSTART:20261205T180000")); ok(lines(ics).includes("DTEND:20261205T193000"));
});
test("Calendar: commas, semicolons, and line breaks are escaped; lines are folded", () => {
  const ics = CAL.icsFile([{ id: "c", title: "Demo, robots; fun", start: "2026-12-05", detail: "Line one\nLine two " + "x".repeat(120) }]);
  ok(ics.includes("SUMMARY:Demo\\, robots\\; fun"), "summary escaped"); ok(ics.includes("Line one\\nLine two"), "line break escaped");
  ok(lines(ics).every((l) => l.length <= 75), "lines folded to 75 characters"); ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
});
test("Calendar: Google link has the event's dates", () => {
  const u = new URL(CAL.googleCal({ title: "Qualifier", start: "2026-12-05" })); eq(u.searchParams.get("dates"), "20261205/20261206"); eq(u.searchParams.get("text"), "Qualifier");
});

/* ---------------- Portfolio check ---------------- */
const PAGES = [
  "About us\nSteel Surge is FTC team 27254. Our team has 7 members with roles in mechanical and programming.",
  "Engineering process\nRequirements: the intake had to collect game pieces in under 2 seconds. We brainstormed four ideas and compared them in a decision matrix. Our first prototype was tested in 20 trials and the data showed a 60% success rate. Version 2 fixed it. Lesson learned: test early.",
  "Outreach\nWe ran robot demos at the library, reaching 150\nstudents. We completed 64 outreach hours.",
];
const area = (id) => PR.scoreArea(PR.AREAS.find((a) => a.id === id), PAGES, PAGES);
test("Portfolio: every area has signals with tips and judge questions", () => {
  for (const a of PR.AREAS) { ok(a.signals.length >= 3, `${a.id} needs signals`); ok(a.signals.every(([label, re, w, tip]) => label && re instanceof RegExp && w > 0 && tip), `${a.id} has an incomplete signal`); ok(a.ask.length >= 2, `${a.id} needs questions`); }
});
test("Portfolio: finds engineering evidence with page numbers and clean quotes", () => {
  const e = area("eng"), labels = e.found.map((f) => f.label);
  for (const l of ["Goals or requirements", "Ideas compared", "Prototypes", "Iterations", "Testing", "Data and measurements", "Failures and lessons"]) ok(labels.includes(l), `missing ${l}`);
  ok(e.found.every((f) => f.pages.includes(2)), "all on page 2"); ok(!e.found.some((f) => /^Engineering process/.test(f.quote)), "quotes don't start with the heading");
  ok(e.missing.some((m) => m.label === "Math and science"), "math is missing"); ok(e.score > 50 && e.score <= 100, `score ${e.score}`);
});
test("Portfolio: matches across line breaks (\"150\" + newline + \"students\")", () => { ok(area("outreach").found.some((f) => f.label === "People reached"), "people reached found"); });
test("Portfolio: an empty portfolio scores zero with every tip listed", () => {
  const a = PR.scoreArea(PR.AREAS[0], ["", ""], ["", ""]); eq(a.score, 0); eq(a.missing.length, PR.AREAS[0].signals.length);
});
test("Portfolio: word counts and sentences", () => {
  eq(PR.words("We built 2 robots, quickly."), 5);
  eq(PR.sentences("Our Robot\nThe intake grabs pixels fast. It never jams in testing."), ["Our Robot.", "The intake grabs pixels fast.", "It never jams in testing."].filter((s) => s.length > 20));
});

const DOC = ["Team 27254 Steel Surge\nEngineering Portfolio", ...PAGES.slice(1)], kinds = (d, re) => PR.formatChecks({ pages: DOC, team: "27254", ...d }).filter(([, t]) => re.test(t)).map(([k]) => k);
test("Portfolio: the cover doesn't count, and 15 content pages is the limit (A201)", () => {
  const pages = (n) => ["Team 27254", ...Array(n).fill("We tested the intake.")];
  eq(kinds({ pages: pages(15) }, /content page/), ["ok"]); eq(kinds({ pages: pages(16) }, /content page/), ["bad"]);
  const j = PR.judgedPages(pages(17)); eq([j[0], j[15] !== "", j[16], j[17]], ["", true, "", ""]);
  eq(PR.hasCover(["word ".repeat(300), "x"]), false); eq(PR.hasCover(["Only page"]), false);
});
test("Portfolio: team number is needed on the cover only", () => { eq(kinds({}, /Team number/), ["ok"]); eq(kinds({ team: "11111" }, /team number/), ["bad"]); });
test("Portfolio: paper size, file size, small text, links, and names", () => {
  const sz = (w, h) => DOC.map(() => ({ w, h }));
  eq(kinds({ sizes: sz(612, 792) }, /Letter/), ["ok"]); eq(kinds({ sizes: sz(842, 595) }, /Letter/), ["ok"]); eq(kinds({ sizes: sz(1440, 810) }, /Letter/), ["bad"]);
  eq(kinds({ bytes: 16e6 }, /MB/), ["bad"]); eq(kinds({ bytes: 9e6 }, /MB/), ["ok"]);
  eq(kinds({ fonts: DOC.map(() => ({ small: 200, total: 900 })) }, /10 pt/), ["warn"]);
  const add = (t) => ({ pages: [...DOC, t] });
  eq(kinds(add("See www.example.com for our video."), /links/), ["warn"]); eq(kinds({}, /links/), []);
  eq(kinds(add("Alex Smith - Captain"), /full names/), ["warn"]); eq(kinds(add("Alex S. - Captain"), /full names/), []); eq(kinds(add("Drive Team: Captain and coach"), /full names/), []);
  eq(kinds({ ...add("Alex Smith ran the demo."), roster: ["Alex Smith"] }, /full names/), ["bad"]);
  eq(kinds(add("In 2024 we were rookies."), /before 2026/), ["info"]); eq(kinds(add("Our 2025–26 season."), /before 2026/), []);
});
test("Portfolio: award criteria match this season's manual", () => {
  eq(PR.AWARDS.map((a) => a.name).sort(), ["Connect", "Control", "Design", "Innovate", "Reach", "Sustain", "Think"]);
  eq(PR.AWARDS.filter((a) => a.portfolio).map((a) => a.id), ["think", "control"]);
  const man = JSON.stringify(require(path.join(ROOT, "content/manuals/2026.json")));
  for (const a of PR.AWARDS) ok(man.includes(`${a.sec} ${a.name} Award`), `${a.name} isn't section ${a.sec} in the manual`);
  ok(man.includes("no more than 15 pages of content") && man.includes("less than 15MB") && man.includes("since January 1, 2026"), "A201 changed: update SEASON in portfolio-rules.js");
  const { awards, inspire } = PR.checkAwards(DOC), think = awards.find((a) => a.id === "think"); eq([think.met, think.required], [1, 1]); ok(inspire[2].got.length === 1, "Think counts toward Inspire");
  const blank = PR.checkAwards(["", ""]); ok(blank.awards.every((a) => a.met === 0), "a blank portfolio meets nothing");
});
test("Portfolio: the control table needs a challenge and a function for each part", () => {
  const t = PR.controlTable(["", "Odometry tracks our position, which solves the problem of drifting. We have a color sensor."]);
  eq(t.map((x) => [x.name, x.challenge.length, x.does.length]), [["Odometry", 1, 1], ["Color sensor", 0, 0]]);
});
test("Portfolio: vague claims and the fix-first order", () => {
  const p = ["", "Our intake is really reliable and strong. We love it a lot as a team. The lift is much faster than before, at 2 seconds."]; eq(PR.vagueClaims(p).map((v) => v.page), [2]);
  const { awards } = PR.checkAwards(p), todo = PR.priorities([["warn", "w"], ["bad", "b"]], awards, PR.AREAS.map((a) => PR.scoreArea(a, p, p)), PR.vagueClaims(p));
  eq([todo[0].level, todo[0].text], ["Must fix", "b"]); ok(todo.some((x) => x.level === "Big win") && todo.length <= 6, "has award fixes and stays short");
});

/* ---------------- Robot calculators ---------------- */
const RM = require(path.join(ROOT, "assets/js/robot-math.js"));
test("Robot: motor specs match the makers' pages", () => {
  const ids = new Set();
  for (const m of RM.MOTORS) { ok(!ids.has(m.id), `duplicate motor ${m.id}`); ids.add(m.id); ok(m.rpm > 0 && m.stallNm > 0 && m.cpr > 0 && m.stallA > 0, `${m.id} is missing a spec`); }
  const y312 = RM.motor("gb-312"); eq([y312.ratio, y312.rpm, y312.cpr], [19.2, 312, 537.7]); near(y312.stallNm, 24.3 * 0.0980665, 1e-9);
  eq(RM.motor("gb-435").cpr, 384.5); eq(RM.motor("rev-core").cpr, 288); near(RM.motor("rev-up20").cpr, 529.2, 1e-9);
  // Free speed falls as the ratio rises, and torque grows (within a brand's planetary line)
  const gbs = RM.MOTORS.filter((m) => m.brand === "goBILDA");
  for (let i = 1; i < gbs.length; i++) ok(gbs[i].rpm < gbs[i - 1].rpm && gbs[i].stallNm > gbs[i - 1].stallNm, `${gbs[i].id} out of order`);
});
test("Robot: gear stages multiply, and bad stages count as 1:1", () => {
  eq(RM.gearRatio([]), 1); eq(RM.gearRatio([{ driver: 20, driven: 40 }]), 2);
  near(RM.gearRatio([{ driver: 20, driven: 40 }, { driver: 15, driven: 45 }]), 6, 1e-12);
  eq(RM.gearRatio([{ driver: 0, driven: 40 }, null]), 1); eq(RM.gearRatio([{ driver: 40, driven: 20 }]), 0.5);
});
test("Robot: drivetrain speed, force, and times", () => {
  const m = RM.motor("gb-312"), r = RM.drivetrain({ m, wheelD: 0.096, motors: 4, mass: 14, mu: 0.7 });
  near(r.wheelRpm, 312, 1e-9); near(r.free, (312 / 60) * Math.PI * 0.096, 1e-9); near(r.top, r.free * 0.8, 1e-9);
  near(r.motorForce, (4 * m.stallNm * 0.85) / 0.048, 1e-6); near(r.grip, 0.7 * 14 * 9.80665, 1e-9);
  eq(r.slips, true); near(r.push, r.grip, 1e-9);
  ok(r.tile > 0 && r.tile < r.twoTiles && r.twoTiles < r.field, "times should grow with distance");
  ok(r.field > 3.6576 / r.top, "can't beat crossing the field at top speed the whole way");
  const geared = RM.drivetrain({ m, ext: 2, wheelD: 0.096, motors: 4, mass: 14 });
  near(geared.wheelRpm, 156, 1e-9); near(geared.motorForce, r.motorForce * 2, 1e-6);
  eq(RM.drivetrain({ m, wheelD: 0 }), null);
  eq(RM.timeTo(1, { top: 1, force: 0, grip: 10, mass: 10 }), Infinity);
});
test("Robot: encoder ticks per inch and per degree", () => {
  const r = RM.encoder({ cpr: 537.7, wheelD: 0.096 });
  near(r.perRev, 537.7, 1e-9); near(r.perM * 0.0254, 45.29, 0.01); near(r.perDeg, 537.7 / 360, 1e-12);
  near(RM.encoder({ cpr: 288, ext: 3 }).perDeg, 2.4, 1e-12); eq(RM.encoder({ cpr: 288 }).perM, null); eq(RM.encoder({ cpr: 0 }), null);
});
test("Robot: mecanum wheel powers and the reverse", () => {
  eq(RM.mecanum(1, 0, 0), { fl: 1, fr: 1, bl: 1, br: 1 });
  eq(RM.mecanum(0, 1, 0), { fl: 1, fr: -1, bl: -1, br: 1 });
  eq(RM.mecanum(0, 0, 1), { fl: 1, fr: -1, bl: 1, br: -1 });
  eq(RM.mecanum(1, 1, 0), { fl: 1, fr: 0, bl: 0, br: 1 }); // diagonal: scaled so nothing passes 1
  for (const [d, s, t] of [[0.5, 0.2, 0], [0.3, -0.4, 0.2], [-0.2, 0.1, -0.3]]) {
    const mo = RM.mecanumMotion(RM.mecanum(d, s, t)); near(mo.drive, d, 1e-12); near(mo.strafe, s, 1e-12); near(mo.turn, t, 1e-12);
  }
  const w = RM.mecanum(1, 1, 1); ok(Math.max(...Object.values(w).map(Math.abs)) <= 1 + 1e-12, "no wheel past full power");
});
test("Robot: arm and lift torque", () => {
  const m = RM.motor("gb-117"), a = RM.arm({ m, length: 0.3, loadKg: 1, armKg: 0 });
  near(a.need, 9.80665 * 0.3, 1e-9); near(a.have, m.stallNm * 0.85, 1e-9); near(a.share, a.need / a.have, 1e-12);
  eq(a.verdict, "ok"); ok(a.rpm < 117 && a.rpm > 0, "slower under load"); ok(a.amps > 0.25 && a.amps < 9.2, "current between free and stall");
  near(RM.arm({ m, length: 0.3, loadKg: 0, armKg: 2 }).need, 9.80665 * 2 * 0.15, 1e-9); // arm weight acts at half its length
  eq(RM.arm({ m, length: 1, loadKg: 5 }).verdict, "stall"); eq(RM.arm({ m, length: 1, loadKg: 5 }).rpm, 0);
  near(RM.arm({ m, motors: 2, length: 0.3, loadKg: 1 }).share, a.share / 2, 1e-12); // two motors halve the share
  const l = RM.lift({ m: RM.motor("gb-312"), spoolD: 0.038, massKg: 2 });
  near(l.need, 2 * 9.80665 * 0.019, 1e-9); eq(l.verdict, "easy"); ok(l.speed > 0 && l.speed < (312 / 60) * Math.PI * 0.038, "lift speed under load");
});

test("Robot: field-centric turns field directions into robot directions", () => {
  eq(RM.fieldCentric(1, 0, 0), { drive: 1, strafe: 0 });
  const left = RM.fieldCentric(1, 0, 90); near(left.drive, 0, 1e-12); near(left.strafe, 1, 1e-12); // facing left: field-forward is the robot's right
  const back = RM.fieldCentric(1, 0, 180); near(back.drive, -1, 1e-12); near(back.strafe, 0, 1e-12);
  const any = RM.fieldCentric(0.6, -0.3, 37); near(Math.hypot(any.drive, any.strafe), Math.hypot(0.6, 0.3), 1e-12, "same stick strength");
});
test("Robot: arm torque at an angle and hold power", () => {
  const m = RM.motor("gb-117"), flat = RM.arm({ m, length: 0.3, loadKg: 1 }), up = RM.arm({ m, length: 0.3, loadKg: 1, angle: 60 });
  near(up.need, flat.need * 0.5, 1e-9); near(up.flat, flat.need, 1e-12); near(flat.kG, flat.share, 1e-12);
  near(RM.arm({ m, length: 0.3, loadKg: 1, angle: 90 }).need, 0, 1e-9); near(RM.arm({ m, length: 0.3, loadKg: 1, angle: -60 }).need, up.need, 1e-9);
});
test("Robot: shooter launch speed, wheel speed, spin-up", () => {
  // Level shot: lands where it started at range v² sin(2θ) / g
  const v = RM.launchSpeed(3, 0, 45); near(v * v / 9.80665, 3, 1e-9);
  eq(RM.launchSpeed(1, 2, 45), null); // aiming below a goal that high
  ok(RM.launchSpeed(3, 1, 45) > v, "a higher goal needs more speed");
  const m = RM.motor("gb-6000"), base = { m, wheelD: 0.096, wheelKg: 0.3, dist: 2.5, rise: 0.6, angle: 45 };
  const hood = RM.shooter(base), two = RM.shooter({ ...base, type: "double" });
  near(hood.needRpm * Math.PI * 0.096 / 60 * 0.5, hood.exit, 1e-9); // hood: half the surface speed
  ok(two.needRpm < hood.needRpm, "two wheels need less wheel speed");
  near(hood.ticksPerSec, hood.needRpm / 60 * 28, 1e-9); // bare motor: 28 ticks a turn
  near(hood.spinUp, -hood.tau * Math.log(1 - hood.share), 1e-12);
  ok(hood.drop > 0 && hood.drop < 1 && hood.recover > 0 && hood.recover < hood.spinUp, "a shot slows the wheel and it recovers");
  const geared = RM.shooter({ ...base, ext: 2 }); ok(geared.spinUp < hood.spinUp, "gearing down spins up faster when there's speed to spare");
  near(geared.ticksPerSec, hood.ticksPerSec * 2, 1e-9); // same wheel speed, but the motor (and its encoder) turns twice as fast
  eq(RM.shooter({ ...base, m: RM.motor("gb-312") }).spinUp, Infinity); // too slow to reach
});
test("Team: the subteam quiz is complete and balanced", () => {
  const Q = require(path.join(ROOT, "assets/js/pages/subteam-quiz.js"));
  for (const [k, t] of Object.entries(Q.TYPES)) {
    ok(t.name && t.dept && t.color && t.icon && t.tagline && t.blurb && t.first && t.watch && t.does.length >= 3 && t.strengths.length >= 3, `type ${k} is missing something`);
    ok(t.day.length === 3 && t.grow.length === 3 && t.try.length === 3, `type ${k} needs 3 day steps, 3 growth steps, and 3 things to try`);
    for (const [, href] of t.try) ok(fs.existsSync(path.join(ROOT, href.split("#")[0])), `type ${k} links to a missing page: ${href}`);
    ok(Object.keys(t.pairs).length >= 2 && Object.keys(t.pairs).every((x) => Q.TYPES[x] && x !== k), `type ${k} needs 2 real teammates to pair with`);
  }
  for (const [q, opts] of Q.QUIZ) { ok(q && opts.length === 4, `"${q}" needs 4 answers`); for (const [a, w] of opts) ok(a && Object.keys(w).every((k) => Q.TYPES[k]) && Object.values(w).reduce((x, y) => x + y, 0) === 2, `"${a}" should give 2 points to real types`); }
  // Every type can reach about the same top score…
  const max = Q.ORDER.map((k) => Q.QUIZ.reduce((a, [, o]) => a + Math.max(...o.map(([, w]) => w[k] || 0)), 0));
  ok(Math.max(...max) - Math.min(...max) <= 2, `top scores are uneven: ${max}`);
  // …and wins a fair share of all possible answer sets (ties go to the most recent pick)
  // (Every answer set, scored the same way as rank(): points, then the most recent pick, then type order.)
  const n = Q.QUIZ.length, K = Q.ORDER, W = Q.QUIZ.map(([, o]) => o.map(([, w]) => Object.entries(w).map(([k, v]) => [K.indexOf(k), v])));
  const wins = new Array(K.length).fill(0), pts = new Int32Array(K.length), last = new Int32Array(K.length), all = 4 ** n;
  for (let c = 0; c < all; c++) {
    pts.fill(0); last.fill(-1);
    for (let i = 0, x = c; i < n; i++, x >>= 2) for (const [k, v] of W[i][x & 3]) { pts[k] += v; last[k] = i; }
    let best = 0; for (let k = 1; k < K.length; k++) if (pts[k] > pts[best] || (pts[k] === pts[best] && last[k] > last[best])) best = k;
    wins[best]++;
  }
  K.forEach((k, i) => ok(wins[i] / all > 0.08 && wins[i] / all < 0.3, `${k} wins ${((100 * wins[i]) / all).toFixed(1)}% of the time`));
  for (let t = 0; t < 2000; t++) { const p = Array.from({ length: n }, () => (Math.random() * 4) | 0); const r = Q.rank(Q.score(p))[0]; const pt = Q.score(p); ok(K.every((k) => pt[k] <= pt[r]), "rank() should put the top score first"); }
  eq(Q.rank(Q.score(Array(n).fill(0)))[0], "builder");
  // Friend compare: answers pack into a link and back; likeness is 100 for the same answers
  const p = Array.from({ length: n }, (_, i) => i % 4);
  eq(Q.unpackPicks(Q.packPicks(p)).join(""), p.join("")); eq(Q.unpackPicks("0123"), null); eq(Q.unpackPicks("4".repeat(n)), null);
  eq(Q.likeness(p, p), 100); ok(Q.likeness(Array(n).fill(0), Array(n).fill(2)) < 50, "very different answers should be less alike");
});

/* ---------------- Arcade: every game is fully wired up ---------------- */
{
  const fs = require("fs"), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  const site = read("assets/js/site.js"), troph = read("assets/js/trophies.js"), build = read("tools/build_pages.py");
  const games = [...site.slice(site.indexOf("const GAMES = ["), site.indexOf("];", site.indexOf("const GAMES = ["))).matchAll(/\{ id: "([a-z]+)"/g)].map((m) => m[1]);
  const ids = JSON.parse(troph.match(/const GAME_IDS = (\[[^\]]*\])/)[1]);
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  test("Arcade: every game has a page, a script, card art, trophies, and a 'more games' link", () => {
    ok(games.length >= 13, `found only ${games.length} games in site.js`);
    eq([...ids].sort(), [...games].sort(), "trophies.js GAME_IDS vs site.js GAMES:");
    const noArt = games.filter((g) => !site.includes(`id === "${g}"`));
    ok(noArt.length <= 1, `only one game can use the default card art; these have none: ${noArt.join(", ")}`);
    for (const g of games) {
      ok(fs.existsSync(path.join(ROOT, "arcade", `${g}.html`)), `arcade/${g}.html is missing (run tools/build_pages.py)`);
      ok(fs.existsSync(path.join(ROOT, "assets/js/arcade", `${g}.js`)), `assets/js/arcade/${g}.js is missing`);
      ok(new RegExp(`\\["[a-z0-9-]+", "${g}", "(bronze|silver|gold)"`).test(troph), `${g} has no trophies`);
      ok(build.includes(`("${g}", "`), `${g} is missing from ALL_GAMES in build_pages.py`);
    }
  });
  test("Arcade: page text and the Arcade Regular trophy use the right number of games", () => {
    const n = words[games.length];
    ok(troph.includes(`Play all ${n} arcade games`), `trophies.js should say "Play all ${n} arcade games"`);
    ok(new RegExp(`${n[0].toUpperCase() + n.slice(1)} original`).test(build), `build_pages.py should say "${n[0].toUpperCase() + n.slice(1)} original"`);
  });
  test("Arcade: every extra way to play has a name, an explanation, a trophy, and a line on the page", () => {
    let n = 0;
    for (const g of games) {
      const m = read(`assets/js/arcade/${g}.js`).match(/game\.modes = (\[\[.*\]\]);/); if (!m) continue; n++;
      const list = JSON.parse(m[1]); eq(list[0][0], "classic", `${g}: the first mode:`);
      for (const [id, name, text] of list) { ok(/^[a-z]+$/.test(id) && name && text.length > 20, `${g}: mode "${id}" needs a name and an explanation`); if (id !== "classic") ok(read(`arcade/${g}.html`).includes(`<b>${name}</b>`), `${g}: the page doesn't explain ${name}`); }
      const src = read(`assets/js/arcade/${g}.js`), id = (src.match(/trophy\("([a-z]+-mode)"\)/) || [])[1]; ok(id && troph.includes(`["${id}", "${g}"`), `${g} needs a trophy ending in -mode`);
    }
    ok(n >= 9, `only ${n} games have a second way to play`);
  });
  test("Arcade: level counts match on the page, the card, and in the game", () => {
    const had = global.window; delete global.window; const echo = require(path.join(ROOT, "assets/js/arcade/echo.js")).LEVELS.length; global.window = had;
    const auto = (read("assets/js/arcade/autonomous-levels.js").match(/\[".*?",".*?",\d+,[01],".*?"\]/g) || []).length;
    for (const [g, n, unit] of [["echo", echo, "levels"], ["autonomous", auto, "levels"], ["gridlock", 40, "levels"], ["mecanum", courses().COURSES.length, "courses"]]) { ok(site.includes(`${n} ${unit}`), `${g}: site.js should say ${n} ${unit}`); ok(read(`arcade/${g}.html`).includes(`>1/${n}<`), `${g}: the page should start at 1/${n}`); }
  });
  /** Loads just the course list from mecanum.js. */
  function courses() { const had = global.window; global.window = { MECANUM_TEST: true, Arcade: { COLORS: {}, store: {} } }; const f = path.join(ROOT, "assets/js/arcade/mecanum.js"); delete require.cache[f]; require(f); const out = global.window.MECANUM_TEST; global.window = had; return out; }
  test("Mecanum Rush: every course can be driven through every gate without touching a cone", () => {
    const { COURSES, crossed, ROBOT, CONE_R } = courses(), G = 10, min = ROBOT * 0.55 + CONE_R + 1, lo = 40 + ROBOT / 2;
    COURSES.forEach((c, n) => {
      const free = (x, y) => x >= lo && y >= lo && x <= 960 - lo && y <= 600 - lo && c.cones.every(([a, b]) => Math.hypot(x - a, y - b) > min);
      let at = [Math.round(c.start[0] / G) * G, Math.round(c.start[1] / G) * G], total = 0, straight = 0, prev = c.start; ok(free(...at), `${c.name}: the robot starts on a cone`);
      if (n >= 8) c.gates.forEach(([x, y, a, w], i) => ok(a ? y - w / 2 >= 40 && y + w / 2 <= 560 : x - w / 2 >= 40 && x + w / 2 <= 920, `${c.name}: gate ${i + 1} sticks out of the field`));
      c.gates.forEach((g, gi) => { // shortest way from here through the next gate
        const dist = new Map([[at.join(), 0]]), q = [[0, at]]; let hit = null;
        while (q.length && !hit) { let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i; const [d, [x, y]] = q.splice(bi, 1)[0]; if (d > dist.get(`${x},${y}`)) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const nx = x + dx * G, ny = y + dy * G, nd = d + Math.hypot(dx, dy) * G; if (!free(nx, ny)) continue; if (crossed(x, y, nx + 0.01, ny + 0.013, g)) { hit = [nd, [nx, ny]]; break; } const k = `${nx},${ny}`; if (!(dist.get(k) <= nd)) { dist.set(k, nd); q.push([nd, [nx, ny]]); } } }
        ok(hit, `Course ${n + 1} (${c.name}): no clean way through gate ${gi + 1}`); total += hit[0]; at = hit[1]; straight += Math.hypot(g[0] - prev[0], g[1] - prev[1]); prev = g;
      });
      ok(total / 300 < c.medals.gold * 0.95, `Course ${n + 1} (${c.name}): gold (${c.medals.gold}s) is too fast; the shortest clean route takes ${(total / 300).toFixed(1)}s at full speed`);
    });
  });
  test("Arcade: every game explains its game-controller buttons", () => {
    for (const g of games) ok(/game\.padHelp = "[^"]{8,}"/.test(read(`assets/js/arcade/${g}.js`)), `${g}.js should set game.padHelp (shown on the page and when a controller connects)`);
  });
}

/* ---------------- Pit, inspection, playoffs ---------------- */
{
  const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8"), P = require(path.join(ROOT, "assets/js/pit-model.js")), docs = JSON.parse(read("content/manuals/2026.json")).docs, all = docs.map((d) => d.x).join(" ");
  test("Playoffs: every bracket ends, plays the right number of matches, and nobody is out before two losses", () => {
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [K, lo, hi] of [[2, 2, 3], [4, 6, 7], [6, 10, 11], [8, 14, 15]]) for (let i = 0; i < 1500; i++) {
      const r = {}; let b = P.bracket(K, r); while (!b.champion) { ok(b.next.length, `${K} alliances: the bracket got stuck`); const m = b.next[Math.floor(rnd() * b.next.length)]; r[m.id] = rnd() < 0.5 ? "red" : "blue"; b = P.bracket(K, r); }
      const n = b.matches.filter((m) => m.winner).length; ok(n >= lo && n <= hi, `${K} alliances: ${n} matches`); for (let a = 1; a <= K; a++) ok(a === b.champion ? (b.losses[a] || 0) < 2 : b.losses[a] === 2, `${K} alliances: alliance ${a} lost ${b.losses[a] || 0}`);
    }
  });
  test("Playoffs: the 8-alliance bracket matches Table 13-6 of the manual", () => {
    // [match, where the winner goes, where the loser goes], copied from the table
    for (const [m, w, l] of [[1, "7 red", "5 red"], [2, "7 blue", "5 blue"], [3, "8 red", "6 red"], [4, "8 blue", "6 blue"], [5, "10 blue", "out"], [6, "9 blue", "out"], [7, "11 red", "9 red"], [8, "11 blue", "10 red"], [9, "12 blue", "out"], [10, "12 red", "out"], [11, "14 red", "13 red"], [12, "13 blue", "out"], [13, "14 blue", "out"]])
      for (const [win, want] of [[true, w], [false, l]]) { const a = P.after(8, m, "red", win); eq(a === "out" ? a : `${a.match} ${a.color}`, want, `M${m} ${win ? "winner" : "loser"}`); }
    eq([4, 10, 11, 20, 21, 40, 41, 64].map(P.size), [2, 2, 4, 4, 6, 6, 8, 8], "alliances for each number of teams");
  });
  test("Playoffs: alliances and results can be read from the matches that were played", () => {
    let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const K of P.SIZES) for (let i = 0; i < 60; i++) {
      const res = {}, games = []; let b = P.bracket(K, res), stop = Math.floor(rnd() * 16);
      while (!b.champion && stop-- > 0) { const m = b.next[0], red = rnd() < 0.5, g = { series: Math.min(m.id, b.final), red: [m.red * 10, m.red * 10 + 1], blue: [m.blue * 10, m.blue * 10 + 1] }; if (rnd() < 0.2) games.push({ ...g, rs: 50, bs: 50 }); games.push({ ...g, rs: red ? 90 : 40, bs: red ? 40 : 90 }); res[m.id] = red ? "red" : "blue"; b = P.bracket(K, res); }
      const got = P.fill(K, games); ok(got, `${K} alliances: couldn't read ${games.length} games`); eq(got.res, res, `${K} alliances:`); for (const a in got.teams) eq(got.teams[a], [a * 10, a * 10 + 1], `alliance ${a}'s teams:`);
    }
    eq(P.fill(4, [{ series: 1, red: [1, 2], blue: [3, 4], rs: 9, bs: 1 }, { series: 3, red: [1, 2], blue: [5, 6], rs: 9, bs: 1 }]), null, "matches that don't fit the bracket:");
  });
  test("Pit: suggests the right battery", () => {
    const b = (id, s, v, u = 0, at = 1) => ({ id, n: id, s, v, u, at }), best = (...l) => P.batteries(l).best?.id;
    eq(best(b("a", "used"), b("b", "charging")), undefined, "none ready:"); eq(best(b("a", "ready", 13.1), b("b", "ready", 13.6)), "b", "highest voltage:"); eq(best(b("a", "ready", null, 3), b("b", "ready", null, 1)), "b", "least used:"); eq(best(b("a", "ready", 12.1), b("b", "robot", 13)), undefined, "too low:");
    eq(P.batteries([b("a", "ready", 13.5), b("b", "ready", 13.5), b("c", "ready", 13)]).weak.map((x) => x.id), ["c"], "weak battery:");
  });
  test("Pit: notices a battery that's fading or left in the robot, and guesses the part", () => {
    let b = { id: "a", n: "B1", s: "ready", v: null, u: 0, at: 1 }; const charge = (v) => { b = { ...b, v: null }; b = { ...b, ...P.reading(b, v) }; };
    charge(13.6); b = { ...b, ...P.reading(b, 13.5) }; eq([b.v, b.h], [13.5, [13.5]], "measuring twice on one charge:"); b = { ...b, ...P.reading(b, null) }; eq([b.v, b.h], [null, []], "clearing it:");
    for (const v of [13.6, 13.5, 13.4]) charge(v); eq(P.batteries([b]).fading, [], "too early to tell:"); charge(13.1); eq(P.batteries([b]).fading.length, 1, "fading:"); for (let i = 0; i < 9; i++) charge(13.3); eq([b.h.length, P.fades(b.h)], [8, false], "steady again:");
    eq(P.reading({ s: "used", h: [13] }, 12.2), { v: 12.2, h: [13] }, "after a match it isn't a charged reading:"); eq(P.clean("b.x", { ...b, h: [13, "x", 99, null] }).h, [13], "readings from other devices:");
    const r = { s: "robot", m: "Q1" }; eq([P.stale(r, "Q2"), P.stale(r, "Q1"), P.stale(r, ""), P.stale({ ...r, m: "" }, "Q2"), P.stale({ ...r, s: "used" }, "Q2"), P.stale(null, "Q2")], [true, false, false, false, false, false], "left in:");
    eq([[], [{ n: "B9" }, { n: "B10" }], [{ n: "Blue" }], [{ n: "Red-2" }]].map(P.nextLabel), ["B1", "B11", "B1", "Red-3"], "next label:");
    eq(["Loose wire on the claw", "Left lift chain came off", "Wheel is wobbly", "Autonomous crashed", "Intake jammed", "Flywheel is slow", "It broke", "Farm"].map(P.guess), ["Wiring", "Arm or lift", "Drivetrain", "Code", "Intake", "Shooter", null, null], "part:");
  });
  test("Inspection: every rule number and size limit is in the saved manual", () => {
    const src = read("assets/js/pit-crew.js"), rules = [...src.slice(src.indexOf("const CHECKS"), src.indexOf("];", src.indexOf("const CHECKS"))).matchAll(/"([RI]\d{3}(?:, [RI]\d{3})*)"/g)].flatMap((m) => m[1].split(", ")); ok(rules.length >= 20, "couldn't read the list");
    for (const r of [...rules, "I303"]) ok(docs.some((d) => d.r === r), `${r} isn't in the manual`);
    for (const t of ["18 in. (45.70 cm) wide, by 18 in. (45.70 cm) long, by 18 in. (45.70 cm) high", "18 in. (45.70 cm) by 24 in. (61.0 cm) by 29 in. (73.65 cm) tall", "6.5 inches (16.5 cm) wide", "approximately 2.25 in.", "limited to a total of 8 motors and 8 servos", "3ft wide, 1ft 6in deep and 2 ft tall", "20A ATM mini blade fuse"]) ok(all.includes(t), `the manual doesn't say "${t}"`);
    eq([P.fits("start", 18, 18, 18).ok, P.fits("start", 18.1, 10, 10).ok, P.fits("grown", 24, 18, 29).ok, P.fits("grown", 19, 24, 20).ok, P.fits("grown", 18, 18, 29.5).ok, P.fits("start", 0, 1, 1)], [true, false, true, false, false, null], "size checker:");
  });
  test("Pit: things from other devices are checked before they're saved", () => {
    const c = P.clean; eq([c("b.x", { n: "B1", s: "ready", at: 5, v: 99, evil: 1 }), c("b.x", { n: "", s: "ready" }), c("b.x", { n: "B", s: "toString" }), c("r.x", { t: "Chain", s: "open", p: "<b>", at: 5 }).p, c("p.m17", "red"), c("p.m3", "green"), c("p.size", 5), c("p.a1", [1, "x"]), c("i.a", "yes"), c("__proto__", {}), c("b.x", null)], [{ n: "B1", s: "ready", at: 5, v: null, u: 0, m: "", h: [] }, undefined, undefined, "Something else", undefined, undefined, undefined, [1, 0], undefined, undefined, null], "cleaned values:");
  });
}

/* ---------------- Seasons ---------------- */
test("Seasons: every game has a page, calculator, 3D field, and manual that agree", () => {
  const read = (f) => require("fs").readFileSync(path.join(ROOT, f), "utf8"), json = (f) => JSON.parse(read(f));
  const seasons = json("content/seasons.json").seasons, manuals = json("content/manuals/index.json"), fields = read("assets/js/fields3d.js").replace(/\r/g, "");
  const w = {}; new Function("window", read("assets/js/calc-data.js"))(w);
  for (const s of seasons) {
    const calc = w.CALC_SEASONS.find((c) => c.year === s.year), man = manuals.find((m) => m.year === s.year);
    ok(calc, `${s.name} isn't in calc-data.js`); eq(calc.name, s.name);
    ok(man, `${s.name} has no manual`); eq(man.name, s.name);
    ok(fields.includes(`\n  ${s.year}(b) {`), `${s.name} has no 3D field in fields3d.js`);
    for (const k of ["summary", "objective", "periods", "elements", "scoring", "unique"]) ok(s[k] && (s[k].length !== 0), `${s.name} is missing "${k}" in seasons.json`);
  }
  eq(w.CALC_SEASONS.map((c) => c.year), seasons.map((s) => s.year));
});

/* ---------------- Scouting sheets, quiz, and rule finder ---------------- */
{
  const fs = require("fs"), json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), w = {};
  new Function("window", fs.readFileSync(path.join(ROOT, "assets/js/calc-data.js"), "utf8"))(w);
  const SH = require(path.join(ROOT, "assets/js/sheet-model.js")), FM = require(path.join(ROOT, "assets/js/ftc-model.js")), QR = require(path.join(ROOT, "assets/js/qr.js"));
  const seasons = json("content/seasons.json").seasons, calc = (y) => w.CALC_SEASONS.find((c) => c.year === y);
  const entry = (id, v, more = {}) => ({ id, y: 2025, k: "m", ev: "X", t: 1, m: 1, a: "red", by: "A", at: 1, v, ...more });
  test("Sheets: every season has its own questions, field map, and matching endgame", () => {
    for (const s of seasons) {
      ok(SH.EXTRAS[s.year], `${s.name} isn't in EXTRAS in sheet-model.js`); eq(SH.extras(s.year).endgame, s.endgame, `${s.name} endgame in sheet-model.js vs seasons.json:`);
      ok(["mirror", "rotate"].includes(SH.extras(s.year).flip), `${s.name} needs a flip`);
      ok(fs.existsSync(path.join(ROOT, `assets/img/fields/${s.year}.webp`)), `${s.name} has no field map (run node tools/make_fields.mjs ${s.year})`);
      for (const kind of ["match", "pit"]) {
        const ids = SH.sheet(calc(s.year), kind).flatMap((x) => x.fields.map((q) => q.id)); eq(ids.length, new Set(ids).size, `${s.name} ${kind} sheet has a repeated question id:`);
        ok(ids.includes("sketch"), `${s.name} ${kind} sheet has nowhere to draw`); ok(ids.length > 10, `${s.name} ${kind} sheet is short`);
        const n = (level) => SH.sheet(calc(s.year), kind, { level }).flatMap((x) => x.fields).filter((q) => q.on).length; ok(n("quick") < n("standard") && n("standard") < n("depth"), `${s.name} ${kind}: quick, standard, and in-depth should grow`);
      }
    }
  });
  test("Sheets: points add up, and hidden questions don't count", () => {
    for (const s of seasons) {
      const sec = SH.sheet(calc(s.year), "match"), q = sec.flatMap((x) => x.fields).find((x) => x.type === "count" && x.pts > 0); ok(q, `${s.name} has nothing to count`);
      eq(SH.points(sec, { [q.id]: 3 }).total, 3 * q.pts); eq(SH.points(SH.sheet(calc(s.year), "match", { off: { [q.id]: true } }), { [q.id]: 3 }).total, 0);
    }
  });
  test("Sheets: team summary averages matches and skips no-shows", () => {
    const sec = SH.sheet(calc(2025), "match"), q = sec[1].fields.find((x) => x.type === "count" && x.pts > 0);
    const s = SH.summary(sec, [entry("aaaa", { [q.id]: 2, laps: [4, 6] }), entry("bbbb", { [q.id]: 4 }), entry("cccc", { trouble: ["No-show"] })]);
    eq([s.n, s.noShow, s.total, s.best, s.cycle], [2, 1, 3 * q.pts, 4 * q.pts, 5]); ok(SH.describe(s).length > 1); eq(SH.summary(sec, []).n, 0);
  });
  test("Sheets: combining scouts keeps the newest copy and drops anything malformed", () => {
    const r = SH.merge([entry("aaaa", { x: 1 })], [entry("aaaa", { x: 2 }, { at: 5 }), entry("bbbb", {}), { id: "cccc" }, null, entry("<script>", {})]);
    eq([r.entries.length, r.added, r.updated, r.entries[0].v.x], [2, 1, 1, 2]);
    eq(SH.cleanField({ id: "own1", type: "constructor", label: "x" }), null); eq(SH.cleanField({ id: "own1", type: "count", label: "Hi", pts: 9999 }).pts, 200);
    eq(SH.cleanCustom({ level: "toString", added: { auto: [{ id: "bad" }] } }), { added: { auto: [] } });
  });
  test("Sheets: spreadsheet cells can't run as formulas", () => { ok(SH.csv(SH.sheet(calc(2025), "match"), [entry("aaaa", { notes: "=1+1" })]).includes("'=1+1")); });
  test("Sheets: scouts share the work evenly and our robot isn't scouted", () => {
    const names = ["A", "B", "C", "D", "E"], count = {}, plan = SH.assign(Array.from({ length: 10 }, (_, i) => ({ red: [1, 2 + i], blue: [30, 40 + i] })), names, 1);
    for (const p of plan) { eq(p.seats.length, 3); eq(new Set(p.seats.map((x) => x.who)).size, 3); for (const x of p.seats) count[x.who] = (count[x.who] || 0) + 1; }
    eq(Object.values(count), [6, 6, 6, 6, 6]);
  });
  test("Paths: time, flipping, collisions, and code", () => {
    const a = { h: 90, pts: [[-60, 0], [0, 0, "S", 2]] }, b = { h: 90, pts: [[60, 0], [0, 0]] }; near(SH.routeTime(a.pts, 30), 4, 1e-9); near(SH.routeAt(a, 1, 30).x, -30, 1e-9);
    for (const how of ["mirror", "rotate"]) eq(SH.flip(SH.flip(a, how), how), a, how); eq(SH.flip(a, "mirror").pts[0], [60, 0]);
    const c = SH.clash(a, b); ok(!c.start && c.at > 1.5 && c.at < 2, `should touch just before 2 s, got ${c.at}`); eq(SH.clash(a, { h: 90, pts: [[-60, 60], [0, 60]] }).at, null); ok(SH.clash(a, a).start);
    ok(/Pose2d\(-60, 0, Math\.toRadians\(90\)\)/.test(SH.toRoadRunner(a))); eq(SH.cleanSketch({ routes: [{ h: -90, pts: [[999, 0], ["x", 1]] }] }), { routes: [{ h: 270, pts: [[72, 0]] }] });
  });
  test("QR codes: right size, with finder patterns in three corners", () => {
    for (const len of [5, 300, 1500]) { const m = QR.matrix("a".repeat(len)), n = m.length; eq((n - 17) % 4, 0); for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) ok(m[y][x] && m[y + 3][x + 3] && !m[y + 1][x + 1]); }
  });
  test("Quiz: every season makes fair questions", () => {
    for (const s of seasons) for (let k = 0; k < 20; k++) {
      const q = FM.quiz(calc(s.year), s, seasons, 8); eq(q.length, 8, `${s.name} questions:`);
      for (const x of q) { ok(x.options.length >= 3 && new Set(x.options).size === x.options.length, `${s.name}: repeated options in "${x.q}"`); ok(x.options[x.answer] && x.why, `${s.name}: no answer or reason for "${x.q}"`); }
    }
  });
  test("Rule finder: finds rules by topic in every manual", () => {
    for (const m of json("content/manuals/index.json")) { const r = FM.finder(json(`content/manuals/${m.year}.json`).docs)("robot size", 10); ok(r.length >= 3, `${m.name}: only ${r.length} results for "robot size"`); }
    const now = FM.finder(json("content/manuals/2026.json").docs); // words students use that the manual doesn't
    for (const [q, r] of [["how many pollen can i hold", "G407"], ["preload", "G304"], ["defense", "G4"], ["autonomous penalty", ""], ["artificial intelligence", "A201"], ["dq", ""], ["refs", ""], ["appeal", "T30"]]) { const l = now(q, 5); ok(l.length && (!r || l.some((x) => String(x.d.r).startsWith(r))), `"${q}" should find ${r || "something"}, got ${l.map((x) => x.d.r || x.d.s).join(", ") || "nothing"}`); }
  });
}

/* ---------------- Match math: the score calculator and the match timer ---------------- */
{
  const MM = require(path.join(ROOT, "assets/js/match-model.js")); global.window ||= {}; require(path.join(ROOT, "assets/js/calc-data.js")); const all = window.CALC_SEASONS;
  test("Match: scores add up, and fouls go to the right alliance", () => {
    const s = all.find((x) => x.year === 2026), v = MM.blank(s); eq(MM.score(s, v).total, 0); v.leave = [true, true]; v.tTip = 4; eq(MM.score(s, v).total, 86); eq(MM.score(s, v, { minor: 1 }, { major: 2 }).total, 126); eq(MM.score(s, v, { minor: 1 }).given, 5); eq(MM.score(s, v).rps.map((r) => r.met), [false, true, false]);
    const old = all.find((x) => x.fouls.mode === "deduct"); eq(MM.score(old, MM.blank(old), { major: 3 }).total, 0, "never below zero");
  });
  test("Match: every suggested way really gets there, and one less doesn't", () => {
    for (const s of all) for (const goal of [10, 47, 120]) for (const w of MM.reach(s, MM.blank(s), goal)) { ok(MM.score(s, MM.add(MM.blank(s), w.it, w.n)).total >= goal, `${s.name}: ${w.it.label}`); if (w.n > 1) ok(MM.score(s, MM.add(MM.blank(s), w.it, w.n - 1)).total < goal, `${s.name}: ${w.it.label} asks for too many`); }
    for (const s of all) for (const r of s.rp || []) { const p = MM.rpPath(s, MM.blank(s), r); ok(p?.length, `${s.name}: no way found to the ${r.label}`); let v = MM.blank(s); for (const w of p) v = MM.add(v, w.it, w.n); ok(MM.score(s, v).rps.find((x) => x.label === r.label).met, `${s.name}: ${r.label}`); eq(MM.rpPath(s, v, r), []); }
  });
  test("Practice log: averages, bests, and weeks", () => {
    const run = (d, n, avg, o = {}) => ({ at: new Date(2026, 9, d, 18).getTime(), full: true, n, avg, best: avg - 1, ...o }), P = MM.practice([run(5, 4, 12), run(7, 6, 10, { score: 80 }), run(11, 5, 11), run(12, 8, 8, { score: 100 }), run(12, 2, 3, { full: false })]); // Oct 5, 2026 is a Monday, and the 11th a Sunday
    eq([P.runs, P.early, P.most, P.fastest, P.top], [4, 1, 8, 7, 100]); eq(P.weeks.map((w) => [w.runs, w.n, w.avg, w.score]), [[3, 5, 11, 80], [1, 8, 8, 100]]); eq(P.days.length, 4); const none = MM.practice([]); eq([none.runs, none.n, none.most, none.weeks], [0, null, null, []]);
  });
  test("Event day: finds the next match and where the day is up to", () => {
    const D = require(path.join(ROOT, "assets/js/scout-model.js")), T = (h, m = 0) => new Date(2026, 10, 14, h, m).getTime(), iso = (h, m) => new Date(T(h, m)).toISOString();
    const ev = { start: "2026-11-14", end: "2026-11-14", matches: [{ n: 1, red: [1, 2], blue: [3, 4], rs: 50, bs: 40, time: iso(10) }, { n: 3, red: [5, 6], blue: [1, 7], rs: null, bs: null, time: iso(11) }, { n: 4, red: [5, 6], blue: [2, 7], rs: null, bs: null, time: iso(11, 10) }, { n: 6, red: [1, 6], blue: [3, 7], rs: null, bs: null, time: iso(11, 25) }] };
    const d = D.day(ev, 1, T(10, 30)); eq([d.state, d.next.n, d.later.length, d.later[0].gap, d.total], ["next", 3, 1, 25, 3]); eq([d.played[0].r, d.played[0].us, d.played[0].them], ["W", 50, 40]); eq(D.day(ev, 4, T(12)).state, "done"); { const at = (h) => new Date(T(h)).toISOString(), l = [{ n: 1, level: "Quals", red: [1, 2], blue: [3, 4], rs: null, bs: null, time: at(9) }, { n: 2, level: "Quals", red: [1, 2], blue: [3, 4], rs: 5, bs: 4, time: at(10) }, { n: 3, level: "Quals", red: [1, 2], blue: [3, 4], rs: null, bs: null, time: at(13) }]; eq(D.day({ ...ev, matches: l }, 1, T(12)).next.n, 3); eq(D.day({ ...ev, matches: l.slice(0, 1) }, 1, T(12)).next.n, 1); } // a match that was never scored isn't next eq(D.day(ev, 9, T(9)).state, "waiting");
    eq(D.day(ev, 1, new Date(2026, 10, 15, 9).getTime()).state, "over"); const b = D.day({ ...ev, matches: [] }, 1, new Date(2026, 10, 11, 9).getTime()); eq([b.state, b.days], ["before", 3]);
    eq([D.until(iso(11), T(10, 59)), D.until(iso(11), T(10, 15)), D.until(iso(12, 5), T(10)), D.until(iso(11), T(9)), D.until(iso(11), T(11, 5)), D.until(iso(9), T(11))], ["in 1 minute", "in 45 minutes", "in 2 h 5 min", "in 2 h", "scheduled for now", "should have been played"]);
  });
  test("Match timer: follows the official clock", () => {
    const p = MM.plan("full", { endgame: 60, year: 2026 }), show = (t) => MM.clock(MM.at(p, t).match); eq(p.total, 158); eq([0, 30, 34, 38, 98, 138, 158].map(show), ["2:30", "2:00", "2:00", "2:00", "1:00", "0:20", "0:00"]); eq(p.cues.filter((c) => ["teleop", "chime", "warn", "end"].includes(c.id)).map((c) => show(c.at)), ["2:00", "1:00", "0:20", "0:00"]);
    eq(MM.plan("auto").total, 30); eq(MM.plan("teleop", { endgame: 20, year: 2025 }).total, 120); eq(MM.plan("end", { endgame: 60, year: 2026 }).total, 60); ok(MM.at(p, 158).over);
    const MV = require(path.join(ROOT, "assets/js/match-voice.js")), SM = require(path.join(ROOT, "assets/js/sheet-model.js"));
    for (const s of all) for (const mode of Object.keys(MM.MODES)) {
      ok(["tele", "end"].every((k) => MV.SEASONS[s.year]?.[k]), `${s.name} has no voice lines`); const pl = MM.plan(mode, { endgame: SM.extras(s.year).endgame, year: s.year }), l = MV.lines(pl, s.year); ok(l[0].at >= -MV.lead(s.year, "announcer") && l.at(-1).at < pl.total, `${s.name} ${mode}: a line is outside the match`);
      l.forEach((x, i) => { const n = l[i + 1], need = Math.max(0.9, x.text.length / 17); ok(!n || n.at - x.at >= need - 0.01, `${s.name} ${mode}: "${x.text}" is cut off by "${n?.text}"`); }); eq(MV.best([{ name: "Microsoft David", lang: "en-US" }, { name: "Microsoft Hazel", lang: "en-GB" }, { name: "Microsoft Aria Online (Natural)", lang: "en-US" }]).name, "Microsoft Aria Online (Natural)"); eq(MV.best([]), null); ok(MV.lines(pl, s.year, "official").every((x) => x.official)); eq(MV.lines(pl, s.year, "off"), []);
    }
    for (const v of Object.keys(MV.SPEAKERS).filter((x) => x !== "device")) for (const t of MV.script((y) => Object.keys(MM.MODES).map((m) => MM.plan(m, { endgame: SM.extras(y).endgame, year: y })))) ok(require("fs").existsSync(path.join(ROOT, `assets/audio/${v}/${MV.clip(t)}.mp3`)), `"${t}" isn't recorded by ${v}. Run tools/record_voice.py.`);
    const c = MM.cycles([10, 20, 50, 58, 70], p); eq([c.n, c.avg, c.best, c.worst], [5, 10, 8, 12], "the wait between autonomous and TeleOp isn't a cycle"); eq(c.parts.map((x) => x.n), [2, 3, 0]); eq(MM.cycles([], p).avg, null);
  });
}

/* ---------------- Online play ---------------- */
{
  const ON = require(path.join(ROOT, "assets/js/arcade/online.js")), make = (o = {}) => { const log = []; const r = new ON.Room({ out: (id, m) => log.push([id, m]), now: () => 0, ...o }); return [r, log]; };
  test("Online: room codes never spell words, and typed codes are cleaned up", () => { for (let i = 0; i < 200; i++) ok(ON.validCode(ON.newCode())); ok(!/[AEIOUY]/.test(ON.LETTERS)); eq(ON.cleanCode(" bc-dfg "), "BCDFG"); ok(!ON.validCode("ABCDE")); });
  const PF = require(path.join(ROOT, "assets/js/arcade/profile.js"));
  test("Online: typed names are kept, tidied, and filtered", () => {
    for (const n of ["Daniel", "Zoë", "Bot 27254", "Cassie", "Scunthorpe", "O'Neil", "Bassist", "Grasshopper", "Hello", "Shelly", "Dickson", "Knight", "Kiki", "Ishita", "Harshit", "Nazir", "Ana L", "Skyscraper", "Nigel", "Will", "Analise", "Classy"]) eq(PF.problem(PF.tidy(n)), "", n);
    for (const n of ["5h1t", "f u c k", "FuuuCK", "a55", "A S S", "Shíthead", "555 123 4567", "12345"]) ok(PF.problem(PF.tidy(n)), `"${n}" should be refused`);
    eq(PF.tidy("  <b>Max</b>  "), "bMaxb"); ok(PF.tidy("a".repeat(50)).length <= PF.NAME_MAX); eq(PF.cleanNick({}), "");
  });
  test("Online: names never repeat in a room, and a bad name becomes a robot name on every device", () => {
    const [r] = make(); for (let i = 0; i < ON.MAX; i++) ok(r.add({ s: "Max", n: [3, 4] })); eq(r.add({ s: "Z" }), null); eq(new Set(r.players.map((p) => ON.nameOf(p).toLowerCase())).size, ON.MAX); eq(r.players[1].s, "Max 2");
    const v = ON.cleanView({ phase: "<x>", players: [{ id: 1, s: "5h1t", n: [0, 0], f: ["<svg>", 99, -4], v: "<img>" }, { id: 2, s: "<i>Al</i>" }] }); eq(ON.nameOf(v.players[0]), "Turbo Servo"); ok(!JSON.stringify(v).includes("<"));
  });
  test("Online: every picture part draws, and odd picture data is harmless", () => {
    PF.PARTS.forEach(([, l], i) => l.forEach((_, k) => { const f = [0, 0, 0, 0, 0, 0, 0]; f[i] = k; ok(!/undefined|NaN/.test(PF.picture(f)), `part ${i}:${k}`); })); ok(!/script|undefined/.test(PF.picture(["<script>", 1e9, null]))); ok(!/undefined/.test(PF.picture(null)));
  });
  test("Online: coming back after a dropped connection keeps your wins, and you can edit your profile", () => {
    const [r, log] = make(), a = r.add({ s: "A" }, "aaaaaaaaaa"), b = r.add({ s: "Bo" }, "bbbbbbbbbb"); b.wins = 2; r.drop(b.id); eq(r.add({ s: "Bo" }, "bbbbbbbbbb").wins, 2); eq(r.add({ s: "Cy" }, "").wins, 0);
    r.got(a.id, { t: "me", who: { s: "Ann", f: [1, 1, 1, 1, 1, 1, 1] } }); eq([a.s, a.f[0]], ["Ann", 1]); ok(!log.some(([, m]) => JSON.stringify(m).includes("bbbbbbbbbb")), "keys stay secret");
  });
  test("Online: a dropped connection mid-match keeps your place and score for a while", () => {
    const [r, log] = make(), a = r.add({ s: "A" }, "aaaaaaaaaa"), b = r.add({ s: "Bo" }, "bbbbbbbbbb"); eq(r.away(b.id), 0, "nothing to keep in the lobby");
    r.start(); r.got(b.id, { t: "s", round: 1, v: 40 }); let k = r.away(b.id); ok(k > 0); ok(ON.cleanView(r.view()).players[1].away); r.got(a.id, { t: "fin", round: 1, v: 10 }); eq(r.phase, "play", "waits for them");
    ok(r.back(b.id)); r.expire(b.id, k); eq([r.players.length, b.v, b.away], [2, 40, 0], "an old timer can't remove someone who came back"); r.got(b.id, { t: "fin", round: 1, v: 50 }); eq([r.phase, b.wins], ["results", 1]);
    r.start(); k = r.away(b.id); r.got(a.id, { t: "fin", round: 2, v: 5 }); r.expire(b.id, k); eq([r.phase, r.players.length, a.wins], ["results", 1, 1], "gone for good");
    const c = r.add({ s: "Cy" }, "cccccccccc"); r.start({ ids: [] }); eq(r.away(c.id), 0, "question games drop straight away"); ok(!log.some(([, m]) => JSON.stringify(m).includes("bbbbbbbbbb")));
  });
  test("Online: players can say they're ready, and starting clears it", () => {
    const [r] = make(); r.add({}); const b = r.add({}); r.got(b.id, { t: "rdy", on: true }); eq(r.view().players.map((p) => p.ready), [false, true]); r.start(); eq(b.ready, false); r.got(b.id, { t: "rdy", on: true }); eq(b.ready, false, "not during a match");
  });
  test("Online: a flood of messages from one player is ignored", () => { let t = 0; const l = ON.limiter(() => t); let n = 0; for (let i = 0; i < 500; i++) if (l()) n++; eq(n, 60); t = 1000; n = 0; for (let i = 0; i < 500; i++) if (l()) n++; eq(n, 20); });
  test("Online: reactions are from the list and can't be spammed", () => { let t = 1000; const [r, log] = make({ now: () => t }), a = r.add({}); r.add({}); const n = () => log.filter(([, m]) => m.t === "re").length; r.got(a.id, { t: "re", k: 999 }); r.got(a.id, { t: "re", k: 1 }); eq(n(), 2); ok(log.every(([, m]) => m.t !== "re" || m.k < ON.REACT.length)); t += 700; r.got(a.id, { t: "re", k: 1 }); eq(n(), 4); });
  test("Online: highest score wins, late joiners wait, and leavers don't hold up the match", () => {
    const [r, log] = make(), a = r.add({ n: [0, 0] }); ok(!r.start(), "needs two players"); const b = r.add({ n: [1, 1] }), c = r.add({ n: [2, 2] }); ok(r.start()); eq(log.filter(([, m]) => m.t === "start").length, 3);
    const d = r.add({ n: [4, 4] }); r.got(d.id, { t: "fin", round: 1, v: 999 }); r.got(a.id, { t: "s", round: 1, v: 5 }); r.got(a.id, { t: "fin", round: 1, v: 10 }); r.got(a.id, { t: "fin", round: 1, v: 500 }); r.got(b.id, { t: "fin", round: 9, v: 700 }); r.got(b.id, { t: "fin", round: 1, v: 20 });
    eq(r.phase, "play"); r.drop(c.id); eq(r.phase, "results"); eq([a.wins, b.wins, d.wins], [0, 1, 0]); eq(ON.ranked(r.players).map((p) => p.v), [20, 10]);
  });
  test("Online: question matches reveal once everyone answers and ignore late or repeated answers", () => {
    const [r, log] = make(), a = r.add({ n: [0, 0] }), b = r.add({ n: [1, 1] }), reveals = () => log.filter(([, m]) => m.t === "reveal").length; r.start({ ids: [] });
    r.got(a.id, { t: "ans", round: 1, i: 0, k: 5, p: 100, a: 7 }); r.got(a.id, { t: "ans", round: 1, i: 0, k: 5, p: 100, a: 7 }); eq([a.v, reveals()], [100, 0]);
    r.reveal(); eq(reveals(), 2); r.got(b.id, { t: "ans", round: 1, i: 0, k: 5, p: 100, a: 7 }); eq(b.v, 0); r.advance(); r.got(b.id, { t: "ans", round: 1, i: 1, k: 2, p: 30, a: 1 }); eq(b.v, 30);
  });
  test("Online: every game with online play is set up for it", () => {
    const fs = require("fs"), py = fs.readFileSync(path.join(ROOT, "tools/build_pages.py"), "utf8"), tuple = (n) => JSON.parse(`[${py.match(new RegExp(`${n} = \\(([^)]*)\\)`))[1].replace(/,?\s*\*\w+/g, "")}]`), list = [...tuple("ONLINE_GAMES"), ...tuple("PUZZLE_RACES")];
    ok(list.length >= 15, "every game should have online play");
    for (const g of list) { ok(/game\.(begin|match) = /.test(fs.readFileSync(path.join(ROOT, `assets/js/arcade/${g}.js`), "utf8")), `${g}.js needs game.begin or game.match`); ok(fs.readFileSync(path.join(ROOT, `arcade/${g}.html`), "utf8").includes("online.js"), `${g}.html doesn't load online.js`); }
  });
}

/* ---------------- Robot calculators: finder, servo, battery, belts, auto ---------------- */
{
  const RM = require(path.join(ROOT, "assets/js/robot-math.js")), near = (a, b, e = 1e-6) => ok(Math.abs(a - b) <= e, `${a} should be ${b}`);
  test("Servo: torque, time and range", () => {
    const s = { kgcm: 10, sec60: 0.2, stallA: 2, range: 300 }, r = RM.servo({ s, length: 0.1, loadKg: 0.5, turn: 90 });
    near(r.share, 0.5); near(r.sec, 0.6); near(r.step, 0.3); eq(r.verdict, "ok"); // 0.5 kg at 10 cm = 5 kg·cm
    const g = RM.servo({ s, ext: 4, length: 0.1, loadKg: 0.5, turn: 90 }); near(g.share, 0.125); near(g.reach, 75); eq(g.enough, false);
    eq(RM.servo({ s, length: 0.1, loadKg: 1 }).verdict, "stall"); eq(RM.servo({ s, length: 0 }), null);
  });
  test("Battery: current and matches per charge", () => {
    const m = { stallA: 10, freeA: 0 }, r = RM.power([{ m, n: 2, load: 0.5, on: 0.5 }], { mah: 3000, fuse: 20, extraA: 0 });
    near(r.amps, 10); near(r.stall, 20); near(r.avg, 5); near(r.mah, 5 * 150 / 3.6); near(r.over, 0.5); near(r.matches, 2400 / r.mah);
  });
  test("Belts and gears: shaft spacing", () => {
    near(RM.belt({ pitch: 0.005, a: 20, b: 20, n: 100 }).c, 0.2); near(RM.belt({ pitch: 0.005, a: 20, b: 20, n: 100 }).mesh, 10);
    const b = RM.belt({ pitch: 0.005, a: 16, b: 48, n: 120 }); near(RM.beltTeeth({ pitch: 0.005, a: 16, b: 48, c: b.c }), 120, 1e-6); ok(b.mesh < 8 && b.wrap < 180);
    eq(RM.belt({ pitch: 0.005, a: 20, b: 60, n: 45 }), null); near(RM.gearGap(0.0008, 20, 40), 0.024);
  });
  test("Auto timer: moves speed up and slow down", () => {
    near(RM.profile(2, 1, 1).t, 3); near(RM.profile(0.25, 1, 1).t, 1); near(RM.profile(0.25, 1, 1).peak, 0.5); eq(RM.profile(1, 0, 1).t, Infinity);
    const r = RM.autoTime([{ type: "drive", v: 2 }, { type: "wait", v: 1.5 }, { type: "turn", v: 0 }], { v: 1, a: 1, w: 180, wa: 360, settle: 0.5 }); near(r.total, 5); near(r.steps[1].from, 3.5);
  });
  test("Motor finder: suggestions meet the goal", () => {
    const a = RM.find("arm", { length: 0.35, loadKg: 0.4, armKg: 0.4, motors: 1, deg: 90, sec: 0.8 }); ok(a.length > 2);
    for (const o of a.filter((x) => x.ok)) ok(o.sec <= 0.8 && o.r.share <= 0.5, o.m.name);
    ok(RM.find("drive", { speed: 1.6, wheelD: 0.096, motors: 4, mass: 14, mu: 0.7 }).every((o) => Math.abs(o.r.top - 1.6) <= 0.33)); eq(RM.find("arm", { length: 1, loadKg: 500, armKg: 0, motors: 1, deg: 90, sec: 1 }).length, 0);
    ok(RM.find("lift", { spoolD: 0.038, massKg: 3, motors: 1, height: 0.7, sec: 1 }, "REV").every((o) => o.m.brand === "REV"));
  });
}

/* ---------------- Scouting: pick list, match plan, checks ---------------- */
{
  const N = require(path.join(ROOT, "assets/js/sheet-insight.js")), M = require(path.join(ROOT, "assets/js/sheet-model.js")), near = (a, b, e = 1e-6) => ok(Math.abs(a - b) <= e, `${a} should be ${b}`);
  const secs = [{ id: "auto", fields: [{ id: "x", type: "count", pts: 5 }] }, { id: "teleop", fields: [{ id: "y", type: "count", pts: 1 }] }, { id: "end", fields: [] }];
  const E = (id, t, m, a, x, y, more = {}) => ({ id, k: "m", t, m, a, by: id, v: { x, y, ...more } }), S = (l) => M.summary(secs, l);
  test("Pick list: follows the weights, and unseen isn't punished", () => {
    const rows = [{ t: 1, s: S([E("a", 1, 1, "red", 4, 5), E("b", 1, 2, "red", 4, 5)]) }, { t: 2, s: S([E("c", 2, 1, "red", 1, 40), E("d", 2, 2, "red", 1, 40)]) }], zero = Object.fromEntries(N.FACTORS.map((f) => [f.id, 0]));
    eq(N.rank(rows, { ...zero, auto: 5 })[0].t, 1); eq(N.rank(rows, { ...zero, teleop: 5 })[0].t, 2); ok(N.rank(rows).every((r) => r.score >= 0 && r.score <= 100)); ok(N.rank(rows, zero).every((r) => r.score === 0));
    near(N.rank(rows, { ...zero, driver: 5 })[0].score, 50); ok(N.rank(rows)[0].watch.some((w) => /only 2 sheets/.test(w)));
  });
  test("Scouting sheets: answers of the wrong kind can't break the results page", () => {
    const e = M.cleanEntry({ id: "abcd", y: 2025, k: "m", t: 5, m: 1, at: 1, v: { trouble: 5, laps: ["x", 3, -1], driver: "9", minor: [1], x: 2 } }); eq(e.v, { laps: [3], x: 2 }); const s = M.summary(secs, [e, M.cleanEntry({ ...e, id: "abce", v: { trouble: "No-show" } })]); eq(s.n, 2); ok(M.describe(s).every((w) => !/NaN|undefined/.test(w)));
  });
  test("Match plan: sheets and OPR blend, and the better side is favored", () => {
    near(N.estimate(S([E("a", 1, 1, "red", 2, 0), E("b", 1, 2, "red", 2, 0)]), 30).mean, 20); near(N.estimate(null, 30).mean, 30); eq(N.estimate(null, null), null);
    const e = (mean) => ({ mean, sd: 10 }); near(N.predict([e(20)], [e(20)]).win, 0.5, 1e-6); ok(N.predict([e(50)], [e(20)]).win > 0.95); eq(N.predict([e(50)], [null]).win, null);
    const p = N.plan([{ t: 7, s: S([]) }, { t: 1, s: S([E("a", 1, 1, "red", 2, 0, { trouble: ["Disconnected"] })]) }], [{ t: 2, s: S([E("c", 2, 1, "blue", 0, 30)]) }, { t: 3, s: S([]) }], 0.2, 7).map((x) => x[0]);
    for (const w of ["They're favored", "1 is with us", "Check on 1 first", "Watch 2", "We haven't watched everyone"]) ok(p.includes(w), w);
  });
  test("Scouting checks: typos, wrong side, disagreements and totals", () => {
    const ms = [{ n: 1, red: [1, 2], blue: [3, 4], rs: 60, bs: 40 }, { n: 2, red: [1, 3], blue: [2, 4], rs: null, bs: null }];
    const good = [E("a", 1, 1, "red", 4, 10), E("b", 2, 1, "red", 4, 10)], r = N.problems(secs, good, ms); eq(r.list.length, 0); eq(r.checked, 1); eq(r.close, 1);
    const bad = N.problems(secs, [...good, E("c", 9, 1, "red", 0, 1), E("d", 3, 1, "red", 0, 1), E("e", 1, 1, "red", 0, 2)], ms).list.map((x) => x.kind); for (const k of ["team", "side", "twins"]) ok(bad.includes(k), k);
    eq(N.problems(secs, good, [{ ...ms[0], rs: 100 }]).list[0].kind, "total");
    const c = N.coverage([1, 2, 3, 4], good, ms, 4); eq(c.length, 3); eq(c[0].t, 3); eq(c[0].next, 2); ok(c.every((x) => !x.ok));
  });
}

/* ---------------- Report ---------------- */

/* ---------- Team room, scrimmages, and path checks ---------- */
{
  const RM = require(path.join(ROOT, "assets/js/room-model.js")), PM = require(path.join(ROOT, "assets/js/path-model.js")), MM = require(path.join(ROOT, "assets/js/match-model.js")), CW = {}; new Function("window", fs.readFileSync(path.join(ROOT, "assets/js/calc-data.js"), "utf8"))(CW); const SEASONS = CW.CALC_SEASONS;
  /** Devices in one room, with messages passed by hand. Each has notes, like Event scouting. */
  const team = () => {
    const mail = [], dev = {}, log = [];
    const add = (id, host) => { const d = (dev[id] ||= { notes: {}, picks: {}, led: new RM.Ledger() }), flat = () => RM.Notes.flat(d.notes, d.picks);
      const store = { have: () => d.led.have(), get: (k) => d.led.get(k, flat()), put: (l) => l.filter((q) => { const v = RM.Notes.clean(q.k, q.x); if (v === undefined || !d.led.wants(q.k, q.at, v)) return false; RM.Notes.set(d.notes, d.picks, q.k, v); d.led.took(q.k, q.at, v); q.x = v; return true; }) };
      d.room = new RM.Room({ host, id, name: id, scope: { y: 2026, ev: "X" }, stores: { notes: store }, now: () => 1e6, send: (p, m) => mail.push([host ? p : "host", id, JSON.stringify(m)]), ended: (w) => log.push([id, w]) }); d.save = (at) => d.room.changed("notes", d.led.scan(flat(), at)); return d; };
    const run = () => { while (mail.length) { const [to, from, m] = mail.shift(); (to === "host" ? dev.host : dev[to]).room.hear(from, JSON.parse(m)); } };
    return { add, run, dev, log, mail };
  };
  test("Team room: devices that were apart end up the same, whatever order they join in", () => {
    const t = team(), h = t.add("host", true), a = t.add("a"), b = t.add("b"); h.notes[1] = { text: "h", rel: 2 }; h.led.scan(RM.Notes.flat(h.notes), 5); a.notes[1] = { rel: 5 }; a.notes[2] = { matches: [{ m: 1, text: "x", at: 7 }] }; a.led.scan(RM.Notes.flat(a.notes), 9);
    a.room.hello(); t.run(); b.room.hello(); t.run(); const same = () => { const f = (d) => JSON.stringify(Object.entries(RM.Notes.flat(d.notes, d.picks)).sort()); eq(f(a), f(h)); eq(f(b), f(h)); }; same(); eq(h.notes[1], { text: "h", rel: 5 });
    b.notes[1].text = ""; b.picks[9] = "picked"; b.save(20); t.run(); same(); ok(!h.notes[1].text && h.picks[9] === "picked", "clearing a note and crossing off a team should reach everyone"); eq(h.room.list().length, 3);
  });
  test("Team room: the newest change wins, and an old one can't undo it", () => { const t = team(), h = t.add("host", true), a = t.add("a"); a.room.hello(); t.run(); h.notes[1] = { rel: 4 }; h.save(50); t.run(); a.room.hear(null, { t: "put", k: "notes", x: [{ k: "1.rel", at: 10, x: 1 }] }); eq(a.notes[1].rel, 4); });
  test("Team room: broken or odd messages change nothing", () => {
    const t = team(), h = t.add("host", true), a = t.add("a"); a.room.hello(); t.run(); const was = JSON.stringify(h.notes);
    for (const m of [null, 5, {}, { t: "put" }, { t: "put", k: "notes", x: 4 }, { t: "put", k: "__proto__", x: [] }, { t: "put", k: "notes", x: [{ k: "__proto__", at: 5, x: 1 }, { k: "1.evil", at: 5, x: "x" }, { k: "1.rel", at: 1e15, x: 3 }, { k: "1.rel", at: "x" }] }, { t: "want", k: "notes", w: "x" }, { t: "have", k: "notes", h: 4 }, { t: "me" }, { t: "bye" }]) { h.room.hear("a", m); a.room.hear(null, m?.t === "bye" ? null : m); } eq(JSON.stringify(h.notes), was);
    h.room.hear("stranger", { t: "put", k: "notes", x: [{ k: "1.rel", at: 5, x: 3 }] }); eq(JSON.stringify(h.notes), was); eq(RM.cleanName("  <b>Ana</b>  \n Lee "), "bAnab Lee");
  });
  test("Team room: robots are shared out, people can be removed, and closing tells everyone", () => { const t = team(), h = t.add("host", true); for (const n of ["a", "b", "c", "d", "e"]) { t.add(n); t.dev[n].room.hello(); } t.run(); eq(h.room.share(["host"]), 5); t.run(); eq(["a", "b", "c", "d", "e"].map((n) => t.dev[n].room.seat), ["red1", "red2", "blue1", "blue2", ""]); h.room.kick("a"); t.run(); eq(h.room.list().length, 5); h.room.end(); t.run(); eq(t.log.map(([n, w]) => n + w).sort().join(), "aremoved,bended,cended,dended,eended"); });
  test("Team room: long messages are cut up and put back together", () => { const j = RM.Pieces.joiner(), big = { t: "put", x: "é\"\\".repeat(20000) }, parts = RM.Pieces.cut(big, 1); ok(parts.length > 10 && parts.every((p) => JSON.stringify(p).length < 8000), "pieces must fit in one message"); let out = null; for (const p of parts) out = j(p) || out; eq(out, big); eq(j({ t: "#", id: 9, i: 3, n: 5, s: "x" }), null); });
  test("Team room: two people's different notes are both kept", () => { eq(RM.both("claw", "lift"), "claw\nlift"); eq(RM.both("claw\nlift", "lift"), "claw\nlift"); eq(RM.both("", "lift"), "lift"); });
  test("Scrimmage: winner, ranking points, standings, and only sensible taps", () => {
    for (const sn of SEASONS) { const s = { v: { red: MM.blank(sn), blue: MM.blank(sn) }, f: { red: { minor: 0, major: 0 }, blue: { minor: 0, major: 0 } } }, it = MM.items(sn).find((x) => x.type === "count"); eq(MM.result(sn, s).win, "tie"); ok(MM.tapIn(sn, s, { a: "red", id: it.id, d: 3 })); const r = MM.result(sn, s); eq(r.win, "red"); ok(r.red.rp >= 2 && r.red.total === Math.min(3, it.max) * it.pts, `${sn.name}: red has ${r.red.total}`); ok(!MM.tapIn(sn, s, { a: "green", id: it.id, d: 1 }) && !MM.tapIn(sn, s, { a: "red", id: "nope", d: 1 }) && !MM.tapIn(sn, s, { a: "blue", id: it.id, d: -1 }) && !MM.tapIn(sn, s, null) && !MM.tapIn(sn, s, { a: "red", id: it.id, d: "x" })); }
    const g = (red, blue, win, a, b) => ({ teams: { red, blue }, win, red: { total: a, rp: win === "red" ? 3 : 0 }, blue: { total: b, rp: win === "blue" ? 3 : 0 } }), t = MM.standings([g(["A", "B"], ["C", ""], "red", 50, 20), g(["C", "a "], ["B", "D"], "blue", 10, 90)]); eq(t.map((x) => x.name), ["D", "B", "A", "C"]); eq([t[1].n, t[1].w, t[1].avg, t[2].w, t[2].l], [2, 2, 70, 1, 1]);
  });
  const W = {}; new Function("window", fs.readFileSync(path.join(ROOT, "assets/js/field-solids.js"), "utf8"))(W); const FS_ = W.FIELD_SOLIDS;
  test("Path planner: every season knows what's solid on its field", () => { for (const sn of SEASONS) { const F = PM.field(FS_[sn.year]); ok(F, `${sn.year} is missing: run node tools/make_fields.mjs ${sn.year}`); ok(F.parts.length, `${sn.year} has nothing solid`); eq(FS_[sn.year].map.split(" ").reduce((a, s) => a + (parseInt(/^(\d*)[.A-Z]/.exec(s)[1], 10) || 1), 0), 5776); } });
  test("Path planner: driving time counts speeding up, slowing down, corners, and stops", () => { const v = { v: 40, a: 50 }, D = PM.drive({ h: 0, pts: [[-50, 0], [50, 0]] }, v); near(D.t, 100 / 40 + 40 / 50, 0.1); near(D.at(D.t / 2).x, 0, 1); ok(D.at(99).done); near(PM.drive({ h: 0, pts: [[-50, 0], [0, 0, "S", 2], [50, 0]] }, v).t, D.t + 2 + 0.8, 0.1); ok(PM.drive({ h: 0, pts: [[-50, 0], [0, 0], [0, 50]] }, v).t > D.t + 0.4, "a sharp corner should cost time"); });
  test("Path planner: finds the wall, the field, the partner, and running out of time", () => {
    const k = (pts, bot, o) => PM.problems({ h: 90, pts }, bot, { solids: FS_[2026], ...o }).map((x) => x.kind + (x.what ? `:${x.what}` : "")); eq(k([[-50, -60], [-50, 0]]), []); ok(k([[-50, -60], [-66, 60]]).includes("wall:the wall")); ok(k([[-50, 0], [0, 0]]).includes("field:HIVE frame")); eq(k([[-50, -60], [-50, 0]], {}, { partner: { h: 0, pts: [[-50, -10], [-50, -9]] } }), ["partner:your partner"]); eq(k([[-50, -60], [-50, 0]], { v: 5, a: 10 }, { limit: 5 }), ["late"]);
    const tall = PM.problems({ h: 0, pts: [[-55, 0], [55, 0]] }, { h: 18 }, { solids: FS_[2023] }), low = PM.problems({ h: 0, pts: [[-55, 0], [55, 0]] }, { h: 10 }, { solids: FS_[2023] }); ok(tall.length >= low.length);
  });
  test("Path planner: turned rectangles touch only when they really do", () => { const c = (x, y, h) => PM.corners({ x, y, h }, 18, 18); ok(PM.touch(c(0, 0, 0), c(17, 0, 0)) && !PM.touch(c(0, 0, 0), c(19, 0, 0)) && PM.touch(c(0, 0, 0), c(20, 0, 45)) && !PM.touch(c(0, 0, 45), c(19, 19, 45))); });
  test("Path planner: Pedro Pathing and Road Runner code", () => { const r = { h: 90, pts: [[-40, -62], [-40, -10], [0, -10, "S", 1.5], [-40, -10, "S", 0], [40, -10, "E", 0]] }, j = PM.pedro(r, { name: '4 piece "best" auto' }); for (const w of ["poses.of(32, 10, 90); // start", "public class Auto4PieceBestAuto extends", "line(p0, p1)", "Path toScore2()", "waitMs(1500)", ".constant(p0)", "follow(follower, toPark())"]) ok(j.includes(w), `missing ${w}`); eq((j.match(/\{/g) || []).length, (j.match(/\}/g) || []).length); eq((j.match(/\(/g) || []).length, (j.match(/\)/g) || []).length); ok(PM.pedro(r, { follow: true }).includes(".tangent()")); ok(/strafeToLinearHeading/.test(PM.roadRunner(r, { follow: true }))); eq(PM.pedro({ h: 0, pts: [[0, 0]] }), ""); });
}

{
  const { merge } = require(path.join(ROOT, "assets/js/saved.js")), J = (x) => JSON.parse(JSON.stringify(x)), m3 = (b, m, t, skip) => merge(J(b), J(m), J(t), skip);
  const b = { entries: [{ id: "a", at: 1 }, { id: "b", at: 1 }, { id: "c", at: 1, n: 0 }], notes: { 7: { text: "hi" } }, done: ["x", "y"], view: "one", size: 1 };
  test("Two tabs: both tabs' new sheets are kept", () => { const m = J(b), t = J(b); m.entries.push({ id: "m", at: 5 }); t.entries.push({ id: "t", at: 6 }); eq(m3(b, m, t).entries.map((e) => e.id), ["a", "b", "c", "m", "t"]); });
  test("Two tabs: deleting in one tab stays deleted, in both directions", () => { const m = J(b), t = J(b); m.entries.splice(0, 1); t.entries.splice(1, 1); eq(m3(b, m, t).entries.map((e) => e.id), ["c"]); });
  test("Two tabs: an edit beats a delete, and the newer edit wins", () => { const m = J(b), t = J(b); m.entries[2] = { id: "c", at: 3, n: 1 }; t.entries.splice(2, 1); eq(m3(b, m, t).entries.at(-1).n, 1); const t2 = J(b); t2.entries[2] = { id: "c", at: 9, n: 2 }; eq(m3(b, m, t2).entries[2].n, 2); eq(m3(b, t2, m).entries[2].n, 2); });
  test("Two tabs: notes, ticks, and settings mix; a tab's own screen doesn't", () => { const m = J(b), t = J(b); m.notes[7].drive = "tank"; t.notes[7].text = "fast"; t.notes[8] = { text: "new" }; m.done = ["x"]; t.done = ["x", "y", "z"]; t.view = "two"; t.size = 2; eq(m3(b, m, t, ["view"]), { ...b, notes: { 7: { text: "fast", drive: "tank" }, 8: { text: "new" } }, done: ["x", "z"], size: 2 }); });
  test("Two tabs: nothing changes when only this tab changed, and objects stay the same ones", () => { const m = J(b); m.notes[9] = { text: "me" }; const was = J(m), inner = m.notes; merge(J(b), m, J(b)); eq(m, was); ok(m.notes === inner); merge(J(b), m, { ...J(b), notes: { 7: { text: "x" } } }); ok(m.notes === inner && inner[7].text === "x"); });
  test("Two tabs: a list of robots, and a first save from nothing", () => { eq(m3([], [{ id: 1, at: 1 }], [{ id: 2, at: 1 }]).length, 2); eq(m3(null, { a: 1 }, { b: 2 }), { a: 1, b: 2 }); });
}
test("Scripts load on older iPhones (before iOS 16.4)", () => {
  const files = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : /\.js$/.test(f.name) ? [`${d}/${f.name}`] : []));
  // One pattern the browser can't read stops the whole file; the rest are functions those phones don't have
  for (const f of files("assets/js")) { const m = /\(\?<[=!]|\.(toSorted|toReversed|toSpliced)\(|\b(Object|Map)\.groupBy\(|Promise\.withResolvers|\bstatic \{/.exec(fs.readFileSync(path.join(ROOT, f), "utf8")); ok(!m, `${f} uses ${m?.[0]}`); }
});

console.log(failures.length ? `\nFeature tests: ${passed} passed, ${failures.length} failed\n\n  ✗ ${failures.join("\n  ✗ ")}\n` : `Feature tests: ${passed} passed, 0 failed.`);
process.exit(failures.length ? 1 : 0);
