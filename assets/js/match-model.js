/* ==========================================================================
   Steel Surge — match math (used by the score calculator and the match timer,
   tested by tools/test_features.js). No page code in here.
     blank, items, score      a season's score from what an alliance did
     reach, rpPath            the fewest things that get you to a score or a ranking point
     plan, at                 a match's clock: what is happening, and when each sound plays
     cycles                   numbers about the cycles tapped in the timer
     practice                 averages, bests, and week-by-week change for saved timer runs
   ========================================================================== */
(function (root) {
  "use strict";
  const items = (sn) => sn.periods.flatMap((p) => p.items.map((it) => ({ ...it, period: p.id, where: p.label })));
  const blank = (sn) => Object.fromEntries(items(sn).map((it) => [it.id, it.type === "count" ? 0 : it.type === "toggle" ? false : it.type === "robots" ? [false, false] : it.slots.map(() => 0)]));
  function itemPoints(it, val) {
    if (it.type === "count") return (+val || 0) * it.pts;
    if (it.type === "toggle") return val ? it.pts : 0;
    if (it.type === "robots") return val.filter(Boolean).length * it.pts;
    return val.reduce((a, idx) => a + (it.options[idx]?.[1] || 0), 0);
  }
  /** One alliance's score. by: fouls this alliance made. against: fouls the other alliance made. Each is { minor, major }. */
  function score(sn, v, by = {}, against = {}) {
    const per = { auto: 0, teleop: 0, end: 0 }, pointsOf = {}, f = sn.fouls, cost = (x) => (x.minor || 0) * f.minor + (x.major || 0) * f.major;
    for (const it of items(sn)) { const p = itemPoints(it, v[it.id]); pointsOf[it.id] = p; per[it.period] += p; }
    const bonuses = sn.bonus ? sn.bonus(v) : []; for (const b of bonuses) per[b.period] += b.pts;
    const credit = f.mode === "credit" ? cost(against) : 0, deduct = f.mode === "deduct" ? cost(by) : 0, given = f.mode === "credit" ? cost(by) : 0;
    // In the seasons where fouls came off your own score, official scores never went below zero
    const total = Math.max(0, per.auto + per.teleop + per.end + credit - deduct);
    const rps = (sn.rp || []).map((r) => ({ ...r, met: !!r.ok(v, (id) => pointsOf[id] || 0) }));
    return { by: per, bonuses, credit, deduct, given, total, rps, pointsOf };
  }

  /* ---------------- "What would it take?" ---------------- */
  const copy = (v) => JSON.parse(JSON.stringify(v));
  /** v with n more of an item (robots and choices fill up in order), or null if there isn't room. */
  function add(v, it, n) {
    const w = copy(v);
    if (it.type === "count") { w[it.id] = (+w[it.id] || 0) + n; return w[it.id] > it.max ? null : w; }
    if (it.type === "toggle") { if (w[it.id] || n > 1) return null; w[it.id] = true; return w; }
    if (it.type === "robots") { for (let i = 0; i < w[it.id].length && n; i++) if (!w[it.id][i]) { w[it.id][i] = true; n--; } return n ? null : w; }
    const best = it.options.reduce((b, o, i) => (o[1] > it.options[b][1] ? i : b), 0);
    for (let i = 0; i < w[it.id].length && n; i++) if (w[it.id][i] !== best) { w[it.id][i] = best; n--; } return n ? null : w;
  }
  const most = (it) => (it.type === "count" ? it.max : it.type === "toggle" ? 1 : it.type === "robots" ? 2 : it.slots.length);
  /** Ways to reach a total by doing more of one thing, fewest first: [{ it, n, total }]. */
  function reach(sn, v, target, by, against) {
    if (score(sn, v, by, against).total >= target) return [];
    const out = [];
    for (const it of items(sn)) for (let n = 1; n <= most(it); n++) { const w = add(v, it, n); if (!w) break; const t = score(sn, w, by, against).total; if (t >= target) { out.push({ it, n, total: t }); break; } }
    return out.sort((a, b) => a.n - b.n || b.total - a.total);
  }
  /** The fewest extra things that earn a ranking point: [{ it, n }], or null if we can't tell. */
  function rpPath(sn, v, rp) {
    const met = (w) => score(sn, w).rps.find((r) => r.label === rp.label)?.met; if (met(v)) return [];
    let best = null; const list = items(sn);
    for (const it of list) for (let n = 1; n <= most(it); n++) { const w = add(v, it, n); if (!w) break; if (met(w)) { if (!best || n < best[0].n) best = [{ it, n }]; break; } }
    if (best) return best;
    // Some need a few different things together (like leaving and parking): try combinations of the robot tasks
    const small = list.filter((it) => it.type !== "count").slice(0, 6);
    (function go(i, w, used, n) {
      if (best && n >= best.reduce((a, x) => a + x.n, 0)) return;
      if (used.length && met(w)) { best = used; return; } if (i >= small.length) return;
      go(i + 1, w, used, n); for (let k = 1; k <= most(small[i]); k++) { const x = add(w, small[i], k); if (!x) break; go(i + 1, x, [...used, { it: small[i], n: k }], n + k); }
    })(0, v, [], 0);
    return best;
  }

  /* ---------------- The match clock ----------------
     30 seconds of auto, 8 seconds to pick up controllers, 2 minutes of driver control. Sounds and their times
     follow the "Audio cues" table in the 2025–26 and 2026–27 Competition Manuals. */
  const AUTO = 30, SWAP = 8, TELE = 120;
  const MODES = { full: "Full match", auto: "Autonomous only", teleop: "TeleOp only", end: "Endgame only" };
  /** { total, parts: [{ id, label, from, to }], cues: [{ at, id, label }] } for a mode. endgame: how many seconds it lasts. */
  function plan(mode = "full", { endgame = 30, year = 0 } = {}) {
    const parts = [], cues = []; let t = 0;
    const part = (id, label, secs) => { parts.push({ id, label, from: t, to: t + secs }); t += secs; }, cue = (at, id, label) => cues.push({ at, id, label });
    cue(0, "start", "Match starts");
    if (mode === "full" || mode === "auto") { part("auto", "Autonomous", AUTO); if (mode === "full") cue(t, "autoEnd", "Autonomous ends"); }
    if (mode === "full") { cue(t + 1, "pickup", "Drivers, pick up your controllers"); for (const k of [3, 2, 1]) cue(t + SWAP - k, "count", String(k)); part("swap", "Pick up controllers", SWAP); cue(t, "teleop", "TeleOp starts"); }
    if (mode !== "auto") {
      const tele = mode === "end" ? endgame : TELE, end = t + tele; if (tele > endgame) part("teleop", "TeleOp", tele - endgame); part("end", "Endgame", endgame);
      // 2026–27: a chime when FLOWERS unlock at 1:00, and the usual warning at 0:20
      const warn = year >= 2025 ? 20 : 30; if (year === 2026 && mode !== "end") cue(end - 60, "chime", "FLOWERS unlock"); if (tele > warn) cue(end - warn, "warn", `${warn} seconds left`);
    }
    cue(t, "end", "Match ends"); return { total: t, parts, cues: cues.sort((a, b) => a.at - b.at) };
  }
  /** What the clock shows s seconds in. match: time left on the official clock, which stops during the change of controllers. */
  function at(p, s) {
    const k = Math.max(0, Math.min(p.total, s)), part = p.parts.find((x) => k < x.to) || p.parts[p.parts.length - 1], over = s >= p.total;
    const swap = p.parts.find((x) => x.id === "swap"), left = p.total - k - (swap ? Math.max(0, swap.to - Math.max(k, swap.from)) : 0);
    return { part, over, left: part.to - k, match: left };
  }
  const clock = (s) => { const n = Math.max(0, Math.ceil(s - 1e-6)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
  /** taps: seconds into the match of each finished cycle. */
  function cycles(taps, p) {
    const parts = p.parts.filter((x) => x.id !== "swap").map((x) => ({ id: x.id, label: x.label, n: taps.filter((t) => t >= x.from && (t < x.to || (x.to === p.total && t <= x.to))).length }));
    // The gap that includes the change of controllers isn't a real cycle
    const swap = p.parts.find((x) => x.id === "swap"), real = taps.slice(1).map((t, i) => [taps[i], t]).filter(([a, b]) => !(swap && a < swap.to && b >= swap.from)).map(([a, b]) => b - a);
    const mean = real.length ? real.reduce((a, b) => a + b, 0) / real.length : null;
    return { n: taps.length, avg: mean, best: real.length ? Math.min(...real) : null, worst: real.length ? Math.max(...real) : null, parts };
  }
  /** Saved timer runs, oldest first: { at, full, n, avg, best, score }. Runs stopped early are left out of the averages,
      because fewer cycles in a shorter run doesn't mean the team got worse. */
  function practice(runs) {
    const full = runs.filter((r) => r.full), mean = (l, k) => { const v = l.map((r) => r[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const sum = (l) => ({ runs: l.length, n: mean(l, "n"), avg: mean(l, "avg"), score: mean(l, "score") }), top = (k, f) => { const v = full.map((r) => r[k]).filter((x) => x != null); return v.length ? f(...v) : null; };
    const group = (start) => { const m = new Map(); for (const r of full) { const k = start(new Date(r.at)); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].sort((a, b) => a[0] - b[0]).map(([at, l]) => ({ at, ...sum(l) })); };
    const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), week = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); // weeks start on Monday
    return { ...sum(full), early: runs.length - full.length, most: top("n", Math.max), fastest: top("best", Math.min), top: top("score", Math.max), days: group(day), weeks: group(week) };
  }
  /* ---------------- Scrimmages ---------------- */
  /** Both alliances' results. s: { v: { red, blue }, f: { red: { minor, major }, blue } }. Seasons from before ranking-point bonuses give 2 for a win and 1 for a tie. */
  function result(sn, s) {
    const red = score(sn, s.v.red, s.f.red, s.f.blue), blue = score(sn, s.v.blue, s.f.blue, s.f.red), w = sn.winRP || { win: 2, tie: 1 }, win = red.total > blue.total ? "red" : red.total < blue.total ? "blue" : "tie";
    const rp = (r, me) => (win === "tie" ? w.tie : win === me ? w.win : 0) + r.rps.filter((x) => x.met).length; return { win, red: { ...r1(red), rp: rp(red, "red") }, blue: { ...r1(blue), rp: rp(blue, "blue") } };
  }
  const r1 = (r) => ({ total: r.total, by: r.by, rps: r.rps.map((x) => ({ label: x.label, met: x.met })), fouls: r.credit });
  /** Teams ranked by average ranking points, then average score. games: [{ teams: { red: [], blue: [] }, win, red: { total, rp }, blue }]. */
  function standings(games) {
    const by = new Map();
    for (const g of games) for (const a of ["red", "blue"]) for (const name of new Set(g.teams[a].map((t) => t.trim()).filter(Boolean))) {
      const k = name.toLowerCase(), t = by.get(k) || { name, n: 0, w: 0, l: 0, t: 0, rp: 0, pts: 0, best: 0 }; by.set(k, t); t.n++; t[g.win === "tie" ? "t" : g.win === a ? "w" : "l"]++; t.rp += g[a].rp; t.pts += g[a].total; t.best = Math.max(t.best, g[a].total);
    }
    return [...by.values()].map((t) => ({ ...t, rp: t.rp / t.n, avg: t.pts / t.n })).sort((a, b) => b.rp - a.rp || b.avg - a.avg || b.best - a.best);
  }
  /** Changes one thing on a score sheet, if it makes sense: { a: "red" or "blue", id, d } for counts, { a, id, i, o } for the rest. True if something changed. */
  function tapIn(sn, s, m) {
    if (m?.a !== "red" && m?.a !== "blue") return false;
    if (m.id === "minor" || m.id === "major") { const f = s.f[m.a], n = Math.max(0, Math.min(30, f[m.id] + (m.d > 0 ? 1 : -1))); if (n === f[m.id]) return false; f[m.id] = n; return true; }
    const it = items(sn).find((x) => x.id === m.id), v = s.v[m.a]; if (!it) return false;
    if (it.type === "count") { const n = Math.max(0, Math.min(it.max, v[it.id] + Math.max(-10, Math.min(10, Math.round(+m.d) || 0)))); if (n === v[it.id]) return false; v[it.id] = n; return true; }
    if (it.type === "toggle") { if (v[it.id] === !!m.o) return false; v[it.id] = !!m.o; return true; }
    if (!(m.i >= 0 && m.i < v[it.id].length)) return false; const o = it.type === "robots" ? !!m.o : Math.floor(+m.o); if (it.type !== "robots" && !it.options[o]) return false; if (v[it.id][m.i] === o) return false; v[it.id][m.i] = o; return true;
  }
  const Model = { result, standings, tapIn, items, blank, itemPoints, score, add, reach, rpPath, MODES, plan, at, clock, cycles, practice };
  if (typeof module === "object" && module.exports) module.exports = Model; else root.MatchModel = Model;
})(typeof window === "object" ? window : globalThis);
