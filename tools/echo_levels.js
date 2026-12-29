// Finds new Echo levels:  node tools/echo_levels.js [seed] [seconds]
// Makes small random maps, then tries every sensible plan for each echo (go to a plate, wait, maybe move to
// another plate) with a shortest-path search for the last loop. It prints the levels that can be solved with the
// echoes allowed but not with fewer, where every door and barrier is in the way, and where few plans work.
// Paste the ones you like into LEVELS in assets/js/arcade/echo.js. tools/check_levels.js replays every solution.
const core = require("../assets/js/arcade/echo.js");
const { parse, step, verify, solvableAlone } = core;

function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const K = (p) => p[0] * 100 + p[1];

/** Quickest way from (t0, pos) to a square, given earlier echoes. Returns the moves, or null. */
function reach(L, ghosts, t0, from, to, T) {
  let layer = new Map([[K(from), ["", from]]]);
  if (K(from) === K(to)) return "";
  for (let t = t0; t < T; t++) {
    const next = new Map();
    for (const [path, p] of layer.values()) for (const a of "WUDLR") {
      const n = step(L, ghosts, t, p, a), k = K(n); if (next.has(k)) continue;
      if (k === K(to)) return path + a; next.set(k, [path + a, n]);
    }
    layer = next;
  }
  return null;
}
const trailOf = (L, ghosts, acts) => { let p = L.start; const out = [p]; [...acts].forEach((a, t) => { p = step(L, ghosts, t, p, a); out.push(p); }); return out; };

/** Every sensible plan for one echo: go to a plate and stay, or stay a while and then go to another plate or step off. */
function plans(L, ghosts) {
  const out = [], spots = L.plates.map((p) => [p.x, p.y]);
  for (const a of spots) {
    const go = reach(L, ghosts, 0, L.start, a, L.T); if (!go) continue; out.push(go);
    for (let wait = 1; go.length + wait < L.T - 1; wait += 1) {
      const t = go.length + wait, base = go + "W".repeat(wait);
      for (const b of spots) if (b !== a) { const on = reach(L, ghosts, t, a, b, L.T); if (on) out.push(base + on); }
      for (const d of "UDLR") if (step(L, ghosts, t, a, d) !== a) { out.push(base + d); break; }
    }
  }
  return [...new Set(out)];
}
/** Searches every combination of plans. Returns { tried, wins, best } for exactly n echoes. */
function search(L, n, cap = 6000) {
  let tried = 0, wins = 0, best = null;
  const dive = (ghosts, acts) => {
    if (tried > cap) return;
    if (ghosts.length === n) { tried++; const last = reach(L, ghosts, 0, L.start, L.exit, L.T); if (last) { wins++; const s = [...acts, last]; if (!best || s.join("").length < best.join("").length) best = s; } return; }
    for (const p of plans(L, ghosts)) dive([...ghosts, trailOf(L, ghosts, p)], [...acts, p]);
  };
  dive([], []); return { tried, wins, best };
}

function randomMap(r, w, h, plates, inv) {
  const g = Array.from({ length: h }, () => Array(w).fill("#")), rows = [];
  for (let y = 1; y < h - 1; y += 2) { rows.push(y); const a = 1 + Math.floor(r() * 3), b = w - 2 - Math.floor(r() * 3); for (let x = a; x <= b; x++) g[y][x] = "."; }
  for (let i = 0; i + 1 < rows.length; i++) { const n = 1 + (r() < 0.45 ? 1 : 0); for (let k = 0; k < n; k++) { const open = []; for (let x = 1; x < w - 1; x++) if (g[rows[i]][x] === "." && g[rows[i + 1]][x] === ".") open.push(x); g[rows[i] + 1][open[Math.floor(r() * open.length)]] = "."; } }
  const floor = () => { const o = []; g.forEach((row, y) => row.forEach((c, x) => { if (c === ".") o.push([x, y]); })); return o; };
  const put = (c, ok = () => true) => { const o = floor().filter(ok); if (!o.length) return null; const p = o[Math.floor(r() * o.length)]; g[p[1]][p[0]] = c; return p; };
  const near = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[y + b][x + a] !== "#").length;
  const s = put("S"); put("E", (p) => near(p) === 1 && Math.abs(p[0] - s[0]) + Math.abs(p[1] - s[1]) > 5);
  for (let i = 0; i < plates; i++) { put("abc"[i]); put("ABC"[i], (p) => near(p) === 2); }
  for (let i = 0; i < inv; i++) put("xyz"[Math.floor(r() * plates)], (p) => near(p) === 2);
  return g.map((row) => row.join(""));
}
const swap = (def, x, y, c) => ({ ...def, map: def.map.map((row, j) => (j === y ? row.slice(0, x) + c + row.slice(x + 1) : row)) });

if (require.main === module) {
  const seed = +process.argv[2] || 1, secs = +process.argv[3] || 45, r = rng(seed), t0 = Date.now(), found = [];
  while (Date.now() - t0 < secs * 1000) {
    const big = r(), plates = big < 0.5 ? 2 : 3, inv = r() < 0.7 ? 1 : r() < 0.5 ? 2 : 0, echoes = plates === 3 && r() < 0.4 ? 3 : r() < 0.25 ? 1 : 2;
    const def = { map: randomMap(r, 11 + 2 * Math.floor(r() * 3), 5 + 2 * Math.floor(r() * 2), plates, inv), T: 16 + 2 * Math.floor(r() * 4), echoes };
    if (!def.map.join("").includes("E") || solvableAlone(def)) continue;
    const L = parse(def); if (!L.start || !L.exit) continue;
    const res = search(L, echoes); if (!res.wins || res.tried > 6000) continue;
    let fewer = false; for (let n = 1; n < echoes && !fewer; n++) fewer = search(L, n).wins > 0; if (fewer) continue;
    // every door and barrier has to matter: without a barrier the level gets easier, and doors are really used
    if (!L.doors.every((d) => { const e = parse(swap(def, d.x, d.y, d.inv ? "." : "#")), q = search(e, echoes, 1500); return d.inv ? q.wins / q.tried > (res.wins / res.tried) * 1.15 : q.wins === 0; })) continue;
    const solution = res.best.join("|"); if (!verify(def, solution)) continue;
    // give a couple of spare ticks at most
    const longest = Math.max(...res.best.map((x) => x.length)); def.T = Math.min(def.T, longest + 2); if (!verify(def, solution)) continue;
    found.push({ ...def, solution, rate: +(res.wins / res.tried).toFixed(3), kinds: L.doors.length });
  }
  found.sort((a, b) => a.rate - b.rate); console.log(JSON.stringify(found.slice(0, 14)));
}
module.exports = { search };
