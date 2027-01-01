/* ==========================================================================
   Steel Surge — pit and playoffs rules (used by pit-crew.js, tested by
   tools/test_features.js). No page code in here.
     size, bracket, fill, odds   the double elimination bracket
     batteries                   which battery to use next, and which ones to watch
     repairs                     what's still broken, and what keeps breaking
     fits                        does a robot fit the size limits?
     clean                       checks things that arrive from other devices
   The bracket is Tables 13-2 to 13-6 of the 2026–27 Competition Manual.
   ========================================================================== */
(function (root) {
  "use strict";

  /* ---------------- The bracket ----------------
     Each match: [round, upper / lower / final, red, blue]. A1 is alliance 1, W3 is match 3's winner, L3 is its loser. */
  const BRACKETS = {
    2: [[1, "F", "A1", "A2"]],
    4: [[1, "U", "A1", "A4"], [1, "U", "A2", "A3"], [2, "L", "L1", "L2"], [2, "U", "W1", "W2"], [3, "L", "L4", "W3"], [4, "F", "W4", "W5"]],
    6: [[1, "U", "A4", "A5"], [1, "U", "A3", "A6"], [2, "U", "A1", "W1"], [2, "U", "A2", "W2"], [3, "L", "L3", "L2"], [3, "L", "L4", "L1"], [4, "U", "W3", "W4"], [4, "L", "W6", "W5"], [5, "L", "L7", "W8"], [6, "F", "W7", "W9"]],
    8: [[1, "U", "A1", "A8"], [1, "U", "A4", "A5"], [1, "U", "A2", "A7"], [1, "U", "A3", "A6"], [2, "L", "L1", "L2"], [2, "L", "L3", "L4"], [2, "U", "W1", "W2"], [2, "U", "W3", "W4"], [3, "L", "L7", "W6"], [3, "L", "L8", "W5"], [4, "U", "W7", "W8"], [4, "L", "W10", "W9"], [5, "L", "L11", "W12"], [6, "F", "W11", "W13"]],
  };
  const SIZES = [2, 4, 6, 8];
  /** How many alliances play, from how many teams played in qualifications. */
  const size = (teams) => (teams <= 10 ? 2 : teams <= 20 ? 4 : teams <= 40 ? 6 : 8);

  /** Works out the whole bracket. res is { match number: "red" | "blue" }. Results that can't have happened yet are ignored. */
  function bracket(K, res = {}) {
    const B = BRACKETS[K], F = B.length, won = {}, lost = {}, list = [], losses = {};
    const from = (s) => { const n = +s.slice(1); return s[0] === "A" ? n : (s[0] === "W" ? won : lost)[n] ?? null; };
    const play = (id, round, side, r, b, srcR, srcB) => {
      const red = from(r), blue = from(b), w = red && blue && (res[id] === "red" || res[id] === "blue") ? res[id] : null, m = { id, round, side, red, blue, srcR, srcB, winner: w && (w === "red" ? red : blue), loser: w && (w === "red" ? blue : red), color: w };
      if (w) { won[id] = m.winner; lost[id] = m.loser; losses[m.loser] = (losses[m.loser] || 0) + 1; } list.push(m); return m;
    };
    B.forEach(([round, side, r, b], i) => play(i + 1, round, side, r, b, r, b));
    // The final is played again until someone has lost twice. With 2 alliances, both start with no losses.
    const [round, , r, b] = B[F - 1]; let last = list[F - 1], extra = 0;
    while (last.winner && losses[last.loser] < 2 && extra < 2) last = play(F + ++extra, round, "F", r, b, r, b);
    const champion = last.winner && losses[last.loser] >= 2 ? last.winner : null;
    return { size: K, matches: list, final: F, champion, second: champion ? last.loser : null, losses, out: (a) => (losses[a] || 0) >= 2, next: list.filter((m) => m.red && m.blue && !m.winner) };
  }
  /** Where an alliance goes after a match: { match, color }, "out", or "champion". */
  function after(K, id, color, wins) {
    const B = BRACKETS[K]; if (id >= B.length) return wins ? "champion" : "out"; const key = `${wins ? "W" : "L"}${id}`, i = B.findIndex((m) => m[2] === key || m[3] === key); return i < 0 ? "out" : { match: i + 1, color: B[i][2] === key ? "red" : "blue" };
  }

  /** Reads alliances and results out of an event's playoff matches: { teams: { 1: [numbers] }, res }, or null if they don't fit the bracket.
      games: [{ series, n, red, blue, rs, bs }] in the order they were played. */
  function fill(K, games) {
    const B = BRACKETS[K], F = B.length, teams = {}, res = {}, has = (a, l) => !!teams[a]?.some((n) => l.includes(n));
    const by = new Map(); for (const g of games) { const s = Math.min(g.series || g.n, F); if (!(s > 0) || !g.red?.length || !g.blue?.length) return null; by.set(s, [...(by.get(s) || []), g]); }
    for (let s = 1; s <= F; s++) {
      const l = by.get(s); if (!l) continue; const m = bracket(K, res).matches[s - 1]; if (!m.red || !m.blue) return null; let at = s;
      for (const g of l) {
        let flip = has(m.red, g.blue) || has(m.blue, g.red); if (flip && (has(m.red, g.red) || has(m.blue, g.blue))) return null;
        const red = flip ? g.blue : g.red, blue = flip ? g.red : g.blue; for (const [a, t] of [[m.red, red], [m.blue, blue]]) { if (teams[a] && !has(a, t)) return null; teams[a] = [...new Set([...(teams[a] || []), ...t])]; }
        if (g.rs == null || g.bs == null || g.rs === g.bs) continue; const w = (g.rs > g.bs) !== flip ? "red" : "blue"; if (s < F) res[s] = w; else res[at++] = w;
      }
    }
    return { teams, res };
  }

  /** Each alliance's chance to win it all from here. win(a, b) is the chance that a beats b. */
  function odds(K, res, win, runs = 3000, rnd = Math.random) {
    const n = {}; for (let a = 1; a <= K; a++) n[a] = 0;
    for (let i = 0; i < runs; i++) { const r = { ...res }; let b = bracket(K, r); while (!b.champion) { for (const m of b.next) r[m.id] = rnd() < win(m.red, m.blue) ? "red" : "blue"; b = bracket(K, r); } n[b.champion]++; }
    for (const a in n) n[a] /= runs; return n;
  }

  /* ---------------- Batteries ----------------
     { id, n: name, s: ready | robot | used | charging | bad, at: when that began, v: volts last measured, u: matches used, m: last match, h: its reading after each charge, oldest first } */
  const STATES = { ready: "Charged", robot: "In the robot", used: "Needs charging", charging: "On the charger", bad: "Don't use" }, LOW = 12.5, HISTORY = 8;
  const middle = (l) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  /** Has a battery's reading after charging dropped since we started writing it down? Compares its first two with its last two. */
  const fades = (h) => (h?.length >= 4 ? (h[0] + h[1] - h.at(-1) - h.at(-2)) / 2 >= 0.25 : false);
  /** A new reading. Measuring again on the same charge replaces the last one. Only readings of a charged battery count. */
  function reading(b, v) { let h = [...(b.h || [])]; if (b.s === "ready") { if (b.v) h.pop(); if (v) h.push(v); h = h.slice(-HISTORY); } return { v: v || null, h }; }
  /** Is the battery in the robot left over from an earlier match? */
  const stale = (b, match) => !!(b && b.s === "robot" && b.m && match && b.m !== match);
  /** The label to suggest for the next battery: B1, B2, B3… */
  function nextLabel(list) { const l = list.map((b) => /^(.*?)(\d{1,3})$/.exec(b.n)).filter(Boolean).sort((a, b) => b[2] - a[2])[0]; return l ? `${l[1]}${+l[2] + 1}` : "B1"; }
  function batteries(list) {
    const ready = list.filter((b) => b.s === "ready"), read = ready.filter((b) => b.v), low = ready.filter((b) => b.v && b.v < LOW);
    // A charged battery that reads well under the others is often a tired one
    const weak = read.length >= 3 ? read.filter((b) => !low.includes(b) && middle(read.filter((x) => x !== b).map((x) => x.v)) - b.v >= 0.3) : [];
    const fading = list.filter((b) => b.s !== "bad" && fades(b.h)); // reads lower than it used to
    const good = ready.filter((b) => !low.includes(b)), typical = read.length ? middle(read.map((b) => b.v)) : 0;
    const best = [...good].sort((a, b) => weak.includes(a) - weak.includes(b) || fading.includes(a) - fading.includes(b) || Math.round(((b.v || typical) - (a.v || typical)) * 10) || (a.u || 0) - (b.u || 0) || a.at - b.at)[0] || null;
    return { best, low, weak, fading, robot: list.find((b) => b.s === "robot") || null, ready: good.length };
  }

  /* ---------------- Repairs ---------------- { id, t: what broke, p: part, m: match, s: open | watch | fixed, how, at, done } */
  const PARTS = ["Drivetrain", "Intake", "Arm or lift", "Shooter", "Wiring", "Code", "Something else"];
  const WORDS = [["Wiring", /\b(wir(e|es|ing)|cables?|connectors?|unplug|plug|usb|encoders?|sensors?|fuse)/], ["Code", /\b(code|program|opmode|crash|autonomous|auto)\b/], ["Shooter", /\b(shoot|launch|flywheel|hood)/], ["Intake", /\b(intake|roller|claw|gripper)/], ["Arm or lift", /\b(arms?\b|lift|slides?\b|elevator)/], ["Drivetrain", /\b(wheel|drive|mecanum|chassis|odometry)/]];
  /** The part someone is probably writing about, or null. */
  const guess = (t) => WORDS.find(([, re]) => re.test(String(t).toLowerCase()))?.[0] || null;
  function repairs(list) {
    const rank = { open: 0, watch: 1, fixed: 2 }, sorted = [...list].sort((a, b) => rank[a.s] - rank[b.s] || b.at - a.at), n = {}; for (const r of list) n[r.p] = (n[r.p] || 0) + 1;
    return { list: sorted, open: list.filter((r) => r.s === "open"), watch: list.filter((r) => r.s === "watch"), repeats: Object.entries(n).filter(([p, k]) => k >= 3 && p !== "Something else").sort((a, b) => b[1] - a[1]) };
  }

  /* ---------------- Size ---------------- R102: 18 × 18 × 18 in. to start. R105: 18 × 24 × 29 in. tall after that. */
  function fits(kind, w, l, h) {
    if (![w, l, h].every((v) => v > 0 && v < 200)) return null; const [a, b, top] = kind === "start" ? [18, 18, 18] : [18, 24, 29], [s, g] = [Math.min(w, l), Math.max(w, l)], over = [];
    if (s > a) over.push(["The shorter side", s - a]); if (g > b) over.push(["The longer side", g - b]); if (h > top) over.push(["The height", h - top]); return { ok: !over.length, over };
  }

  /* ---------------- What other devices may send ---------------- */
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : ""), num = (v, lo, hi) => (Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  /** The checked value, null for something that was removed, or undefined if it isn't allowed. */
  function clean(k, x) {
    const [, kind, id] = /^([brip])\.([\w-]{1,40})$/.exec(k) || []; if (!kind) return undefined; if (x == null) return null;
    if (kind === "i") return x === true ? true : undefined;
    if (kind === "p") {
      if (id === "size") return SIZES.includes(x) ? x : undefined; if (id === "us") return num(x, 1, 8) ?? undefined; if (id === "event") return str(x, 80); if (id === "auto") return x === true ? true : undefined;
      if (/^m([1-9]|1[0-6])$/.test(id)) return x === "red" || x === "blue" ? x : undefined; if (/^a[1-8]$/.test(id)) return Array.isArray(x) ? x.slice(0, 3).map((n) => num(n, 1, 99999) || 0) : undefined; return undefined;
    }
    if (typeof x !== "object" || Array.isArray(x)) return undefined; const at = num(x.at, 1, 1e14) || 1;
    if (kind === "b") { const n = str(x.n, 20).trim(); return n && Object.hasOwn(STATES, x.s) ? { n, s: x.s, at, v: num(x.v, 5, 16), u: Math.round(num(x.u, 0, 999) || 0), m: str(x.m, 30), h: Array.isArray(x.h) ? x.h.slice(-HISTORY).filter((v) => num(v, 5, 16)) : [] } : undefined; }
    const t = str(x.t, 160).trim(); return t && ["open", "watch", "fixed"].includes(x.s) ? { t, p: PARTS.includes(x.p) ? x.p : "Something else", m: str(x.m, 30), s: x.s, how: str(x.how, 160), at, done: num(x.done, 1, 1e14) } : undefined;
  }

  const PitModel = { BRACKETS, SIZES, STATES, PARTS, LOW, size, bracket, after, fill, odds, batteries, fades, reading, stale, nextLabel, guess, repairs, fits, clean };
  if (typeof module === "object" && module.exports) module.exports = PitModel; else root.PitModel = PitModel;
})(typeof window !== "undefined" ? window : globalThis);
