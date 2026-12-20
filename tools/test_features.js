#!/usr/bin/env node
/* Tests for the site's newer features (run on every push by the Site check workflow):
     Kilovolt answer matching and prompt lists   assets/js/arcade/kilovolt-match.js, kilovolt-facts.js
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
const itemsOf = (id) => { const f = FACTS.find((x) => x.id === id); const seen = new Set(); return f.items.split("|").map((n) => n.trim()).filter(Boolean).map((name, rank) => ({ name, rank, keys: KM.answerKeys(name).filter((k) => !seen.has(k) && seen.add(k)) })).filter((it) => it.keys.length); };
const answer = (id, raw) => { const r = KM.matchList(itemsOf(id), raw); return !r ? "none" : r.ambiguous ? "ambiguous" : `${r.item.name}${r.fuzzy ? " (typo)" : ""}`; };

test("Kilovolt: every prompt has a unique id, a type, and text", () => {
  const ids = new Set();
  for (const f of FACTS) { ok(!ids.has(f.id), `duplicate id ${f.id}`); ids.add(f.id); ok(["game", "ftc"].includes(f.type), `${f.id} has type ${f.type}`); ok(/^Name /.test(f.text), `${f.id} text should start with "Name"`); }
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
test("Kilovolt: one typo is forgiven from 4 letters, swapped letters count as one", () => {
  eq(answer("g-2022", "cnoe"), "Cone (typo)"); eq(answer("f-drive", "tnak"), "Tank drive (typo)");
  eq(answer("f-drive", "mechanum"), "Mecanum (typo)"); eq(answer("f-drive", "mecahnum"), "Mecanum (typo)");
  eq(answer("f-awards", "inspyre"), "Inspire Award (typo)");
});
test("Kilovolt: too many typos, wrong first letters, and short misspellings are rejected", () => {
  eq(answer("f-parts", "amr"), "none"); eq(answer("g-2022", "xyzzy"), "none"); eq(answer("g-2022", "pone"), "none");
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
  test("Arcade: every game explains its game-controller buttons", () => {
    for (const g of games) ok(/game\.padHelp = "[^"]{8,}"/.test(read(`assets/js/arcade/${g}.js`)), `${g}.js should set game.padHelp (shown on the page and when a controller connects)`);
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

/* ---------------- Report ---------------- */
console.log(failures.length ? `\nFeature tests: ${passed} passed, ${failures.length} failed\n\n  ✗ ${failures.join("\n  ✗ ")}\n` : `Feature tests: ${passed} passed, 0 failed.`);
process.exit(failures.length ? 1 : 0);
