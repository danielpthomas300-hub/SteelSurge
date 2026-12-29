/* ==========================================================================
   Steel Surge — What the scouting sheets add up to (used by sheets.js, tested by
   tools/test_features.js). No page code: sheets and matches in, answers out.
     estimate()   what a robot should score, from our sheets and its OPR together
     rank()       a pick list, scored by what the team says matters
     predict()    two alliances' expected scores and who's likely to win
     plan()       plain-words advice for one match
     problems()   sheets that look wrong: missing robots, disagreements, bad totals
     coverage()   which teams still need scouting
   ========================================================================== */
(function (root) {
  "use strict";
  const M = root.SheetModel || (typeof require === "function" ? require("./sheet-model.js") : null);
  const r1 = (v) => String(Math.round(v * 10) / 10), plural = (n, w, s = "s") => `${n} ${w}${n === 1 ? "" : s}`;

  /** What matters in a partner. Each gives 0 to 1 (1 = best here), or null when we haven't seen it. */
  const FACTORS = [
    { id: "auto", label: "Autonomous", good: "strong autonomous", of: (r, top) => (r.s.n ? r.s.auto / (top.auto || 1) : null) },
    { id: "teleop", label: "TeleOp", good: "scores a lot in TeleOp", of: (r, top) => (r.s.n ? r.s.teleop / (top.teleop || 1) : null) },
    { id: "end", label: "Endgame", good: "strong endgame", of: (r, top) => (r.s.n ? r.s.end / (top.end || 1) : null) },
    { id: "steady", label: "Steady scores", good: "very steady", of: (r) => (r.s.n > 1 ? Math.max(0, 1 - (r.s.sd || 0) / Math.max(r.s.total, 5)) : null) },
    { id: "works", label: "Doesn't break", good: "always works", of: (r) => { const n = r.s.n + r.s.noShow; return n ? Math.max(0, 1 - Object.values(r.s.trouble || {}).reduce((a, b) => a + b, 0) / n) : null; } },
    { id: "driver", label: "Good driving", good: "skilled drivers", of: (r) => (r.s.driver ? (r.s.driver - 1) / 4 : null) },
    { id: "defense", label: "Defense", good: "good at defense", of: (r) => (r.s.defense ? (r.s.defense - 1) / 4 : null) },
    { id: "clean", label: "Few fouls", good: "few fouls", of: (r) => (r.s.n ? Math.max(0, 1 - (r.s.fouls || 0) / 2) : null) },
  ];
  const WEIGHTS = { auto: 3, teleop: 3, end: 2, steady: 2, works: 3, driver: 1, defense: 0, clean: 1 };

  /** Expected points for one robot. Our own counts and OPR both guess the same thing, so they're
      averaged: the more of its matches we watched, the more our sheets count. */
  function estimate(s, opr) {
    const own = s?.n ? s.total : null; if (own == null && opr == null) return null;
    const k = own == null ? 0 : opr == null ? 1 : s.n / (s.n + 2), mean = (own ?? 0) * k + Math.max(0, opr ?? 0) * (1 - k);
    return { mean, sd: s?.n > 2 && s.sd != null ? Math.min(60, Math.max(4, s.sd)) : 6 + 0.3 * mean, from: own == null ? "OPR" : opr == null ? plural(s.n, "sheet") : `${plural(s.n, "sheet")} and OPR` };
  }

  /** rows: [{ t, s: summary }]. Unknown answers count as average, so nobody is punished for not being watched. */
  function rank(rows, weights = WEIGHTS) {
    const seen = rows.filter((r) => r.s.n), top = {}; for (const k of ["auto", "teleop", "end"]) top[k] = Math.max(0, ...seen.map((r) => r.s[k] || 0));
    const vals = rows.map((r) => Object.fromEntries(FACTORS.map((q) => [q.id, q.of(r, top)])));
    const avg = Object.fromEntries(FACTORS.map((q) => { const l = vals.map((v) => v[q.id]).filter((v) => v != null); return [q.id, l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0.5]; }));
    const sum = FACTORS.reduce((t, q) => t + (weights[q.id] || 0), 0);
    return rows.map((r, i) => {
      const v = vals[i], score = sum ? (100 * FACTORS.reduce((t, q) => t + (weights[q.id] || 0) * (v[q.id] ?? avg[q.id]), 0)) / sum : 0;
      const why = FACTORS.filter((q) => (weights[q.id] || q.id === "defense") && v[q.id] >= 0.75 && !(q.id === "clean" && r.s.n < 2) && !(q.id === "works" && r.s.n < 2)).sort((a, b) => (weights[b.id] || 0) * v[b.id] - (weights[a.id] || 0) * v[a.id]).slice(0, 3).map((q) => q.good), watch = [];
      for (const [k, n] of Object.entries(r.s.trouble || {})) watch.push(k === "No-show" ? `missed ${plural(n, "match", "es")}` : `${k.toLowerCase()} ${n === 1 ? "once" : `${n} times`}`);
      if (r.s.fouls >= 0.75) watch.push(`${r1(r.s.fouls)} fouls a match`); if (r.s.n > 2 && r.s.total > 0 && r.s.sd > r.s.total * 0.5) watch.push("scores swing a lot"); if (r.s.n && r.s.n < 3) watch.push(`only ${plural(r.s.n, "sheet")}`);
      return { ...r, score, why, watch: watch.slice(0, 3) };
    }).sort((a, b) => b.score - a.score || a.t - b.t);
  }

  const erf = (x) => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); };
  /** red, blue: lists of estimate() results (null = unknown robot). win = red's chance, or null if a robot is unknown. */
  function predict(red, blue) {
    const side = (l) => ({ mean: l.reduce((t, e) => t + (e?.mean || 0), 0), sd: Math.sqrt(l.reduce((t, e) => t + (e ? e.sd ** 2 : 0), 0)), unknown: l.filter((e) => !e).length }), r = side(red), b = side(blue);
    const sd = Math.sqrt(r.sd ** 2 + b.sd ** 2) || 1; return { red: r, blue: b, win: r.unknown || b.unknown ? null : 0.5 * (1 + erf((r.mean - b.mean) / (sd * Math.SQRT2))) };
  }

  /** Advice for a match. us, them: [{ t, s, est }], `me` is our own team number. */
  function plan(us, them, win, me) {
    const out = [], known = (l) => l.filter((r) => r.s?.n), best = (l, k) => known(l).sort((a, b) => b.s[k] - a.s[k])[0], mate = us.filter((r) => r.t !== me);
    if (win != null) out.push(win >= 0.7 ? ["We're favored", "Play it safe. Do what already works and stay away from fouls."] : win <= 0.3 ? ["They're favored", "A normal match probably loses, so agree on one thing to try that could swing it."] : ["It's close", "One extra cycle or one foul could decide it."]);
    for (const p of known(mate)) {
      const strong = [["auto", "autonomous"], ["teleop", "TeleOp"], ["end", "endgame"]].map(([k, l]) => [p.s[k], l]).sort((a, b) => b[0] - a[0])[0];
      out.push([`${p.t} is with us`, `They score most in ${strong[1]} (about ${r1(strong[0])} points).${p.s.autoWorked != null && p.s.autoWorked < 0.6 ? " Their autonomous often doesn't finish, so don't count on it." : ""}${p.s.cycle ? ` They score about every ${r1(p.s.cycle)} seconds.` : ""}`]);
      const bad = Object.entries(p.s.trouble || {}).filter(([k]) => k !== "No-show").sort((a, b) => b[1] - a[1])[0]; if (bad) out.push([`Check on ${p.t} first`, `"${bad[0]}" happened in ${bad[1]} of the matches we watched. Ask if it's fixed.`]);
    }
    const threat = best(them, "teleop"), all = known(them).reduce((t, r) => t + r.s.total, 0);
    if (threat && threat.s.teleop > 0) out.push([`Watch ${threat.t}`, `They're the other alliance's best TeleOp scorer (about ${r1(threat.s.teleop)} points${known(them).length > 1 && all ? `, ${Math.round((threat.s.total / all) * 100)}% of what their alliance scores` : ""}). If we play defense, start there.`]);
    const defends = known(them).filter((r) => r.s.defense >= 4)[0]; if (defends) out.push([`${defends.t} plays defense`, "Have a second route to the goal ready."]);
    const foul = known([...them, ...mate]).filter((r) => r.s.fouls >= 0.75).sort((a, b) => b.s.fouls - a.s.fouls)[0]; if (foul) out.push([`${foul.t} gets fouls`, `About ${r1(foul.s.fouls)} a match. ${mate.includes(foul) ? "Go over the rules with them before the match." : "Keep space between you, so you don't get one too."}`]);
    const blank = [...mate, ...them].filter((r) => !r.s?.n); if (blank.length) out.push(["We haven't watched everyone", `No sheets yet for ${blank.map((r) => r.t).join(", ")}. Visit their pit or watch their next match.`]);
    return out;
  }

  /** Sheets that look wrong. entries: this event's match sheets. matches: [{ n, red, blue, rs, bs }]. */
  function problems(sections, entries, matches = [], names = () => "") {
    const out = [], pts = new Map(entries.map((e) => [e.id, M.points(sections, e.v).total])), by = new Map();
    const far = (a, b, least) => Math.abs(a - b) > Math.max(least, 0.25 * Math.max(a, b));
    for (const e of entries) if (e.m) { const k = `${e.m}:${e.t}`; if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    const sched = new Map(matches.map((m) => [m.n, m]));
    for (const e of entries) {
      const m = sched.get(e.m); if (!m) continue; const side = m.red.includes(e.t) ? "red" : m.blue.includes(e.t) ? "blue" : "";
      if (!side) out.push({ kind: "team", rank: 0, m: e.m, ids: [e.id], title: `${e.t} wasn't in match ${e.m}`, text: `The schedule has ${[...m.red, ...m.blue].join(", ")}. The team or match number is probably a typo.` });
      else if (e.a && e.a !== side) out.push({ kind: "side", rank: 1, m: e.m, ids: [e.id], title: `${e.t} was ${side} in match ${e.m}`, text: `This sheet says ${e.a}. Check that the scout watched the right robot.` });
    }
    for (const [, l] of by) if (l.length > 1) {
      const s = [...l].sort((a, b) => pts.get(a.id) - pts.get(b.id)), lo = pts.get(s[0].id), hi = pts.get(s.at(-1).id);
      if (far(lo, hi, 8)) out.push({ kind: "twins", rank: 2, m: l[0].m, ids: [s[0].id, s.at(-1).id], title: `Two scouts disagree about ${l[0].t} in match ${l[0].m}`, text: `${s[0].by || "One"} counted ${lo} points and ${s.at(-1).by || "the other"} counted ${hi}.` });
    }
    let checked = 0, close = 0;
    for (const m of matches) for (const [side, score] of [["red", m.rs], ["blue", m.bs]]) {
      const l = m[side].map((t) => by.get(`${m.n}:${t}`)); if (score == null || !l.length || l.some((x) => !x)) continue; checked++;
      const sum = l.reduce((t, x) => t + x.reduce((a, e) => a + pts.get(e.id), 0) / x.length, 0);
      if (far(sum, score, 10)) out.push({ kind: "total", rank: 3, m: m.n, ids: l.flat().map((e) => e.id), title: `Match ${m.n}, ${side}: our sheets don't add up`, text: `We counted ${r1(sum)} points. The official score is ${score}. ${sum < score ? "Some may be foul points from the other alliance or points the robots earned together. If not, a scout missed something." : "A scout may have counted something twice, or points that didn't count."}` });
      else close++;
    }
    return { list: out.sort((a, b) => a.rank - b.rank || a.m - b.m), checked, close };
  }

  /** How well each team is covered, least first. teams: numbers at the event (or the ones we've seen). */
  function coverage(teams, entries, matches = [], us = 0, want = 3) {
    const next = (t) => matches.find((m) => m.rs == null && (m.red.includes(t) || m.blue.includes(t)))?.n ?? null;
    return teams.filter((t) => t !== us).map((t) => { const l = entries.filter((e) => e.t === t), n = new Set(l.filter((e) => e.k === "m").map((e) => e.m || e.id)).size; return { t, n, pit: l.some((e) => e.k === "p"), next: next(t), ok: n >= want }; }).sort((a, b) => a.n - b.n || (a.next ?? 1e9) - (b.next ?? 1e9) || a.t - b.t);
  }

  const SheetInsight = { FACTORS, WEIGHTS, estimate, rank, predict, plan, problems, coverage };
  if (typeof module === "object" && module.exports) module.exports = SheetInsight; else root.SheetInsight = SheetInsight;
})(typeof window !== "undefined" ? window : globalThis);
