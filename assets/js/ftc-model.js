/* ==========================================================================
   Steel Surge — FTC page logic with no page code (tested by tools/test_features.js)
   quiz():   questions for any season, written from its point values and game facts,
             so a new game gets a quiz as soon as its data is added.
   finder(): searches a season's official manual (content/manuals/<year>.json).
   ========================================================================== */
(function (root) {
  "use strict";
  const shuffle = (a, rnd) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const pts = (n) => `${n} point${n === 1 ? "" : "s"}`;
  /** Every way to score in a season: { period, label, pts, help }. */
  function tasks(calc) {
    const out = [];
    for (const p of calc?.periods || []) for (const it of p.items) {
      if (it.type === "slots") for (const [l, n] of it.options) { if (n > 0) out.push({ period: p.label, label: `${it.label}: ${l}`, pts: n, help: it.help || "" }); }
      else if (it.pts > 0) out.push({ period: p.label, label: it.label, pts: it.pts, help: it.help || "" });
    }
    return out;
  }
  /** { q, options: [text], answer: index, why } × n. seasons: content/seasons.json list. */
  function quiz(calc, season, seasons, n = 8, rnd = Math.random) {
    const all = tasks(calc), pool = [], used = new Set();
    const add = (kind, q, right, wrong, why) => { const opts = [...new Set(wrong.filter((w) => w !== right))].slice(0, 3); if (opts.length < 2) return; const o = shuffle([right, ...opts], rnd); pool.push({ kind, q, options: o, answer: o.indexOf(right), why }); };
    const values = [...new Set(all.map((t) => t.pts))];
    for (const t of all) add("pts", `How much is this worth? ${t.period}, ${t.label}`, pts(t.pts), shuffle([...new Set([...values, t.pts * 2, t.pts + 5, t.pts > 10 ? t.pts - 5 : Math.max(1, t.pts - 1), t.pts > 10 ? t.pts + 10 : t.pts + 2])].filter((v) => v !== t.pts), rnd).map(pts), `${t.label} in ${t.period} is worth ${pts(t.pts)}.${t.help ? ` ${t.help}` : ""}`);
    for (let k = 0; k < 12 && all.length > 3; k++) {
      const set = shuffle(all, rnd).filter((t, i, l) => l.findIndex((x) => x.label === t.label) === i).slice(0, 4), top = Math.max(...set.map((t) => t.pts)), best = set.filter((t) => t.pts === top);
      if (set.length === 4 && best.length === 1 && !used.has(best[0].label)) { used.add(best[0].label); const l = (t) => `${t.label} (${t.period})`; add("most", "Which one of these scores the most, done once?", l(best[0]), set.filter((t) => t !== best[0]).map(l), `${best[0].label} is worth ${pts(top)}. ${set.filter((t) => t !== best[0]).map((t) => `${t.label}: ${t.pts}`).join("; ")}.`); }
    }
    const others = seasons.filter((s) => s.year !== season.year), low = season.elements.map((e) => e.name.toLowerCase());
    for (const e of season.elements) add("field", `Which of these was part of ${season.name}?`, e.name, shuffle(others.flatMap((s) => s.elements.map((x) => x.name)).filter((x) => !low.includes(x.toLowerCase())), rnd), e.detail);
    if (season.endgame) add("time", `When does the endgame start in ${season.name}?`, `With ${season.endgame} seconds left`, [20, 30, 60, 90].map((s) => `With ${s} seconds left`), season.periods.endgame);
    if (calc?.fouls?.major) add("foul", calc.fouls.mode === "deduct" ? "How many points does a MAJOR penalty cost you?" : "How many points does the other alliance get when you commit a MAJOR foul?", pts(calc.fouls.major), [calc.fouls.minor, 10, 15, 20, 30, 40].filter((v) => v && v !== calc.fouls.major).map(pts), `A MINOR is ${pts(calc.fouls.minor)} and a MAJOR is ${pts(calc.fouls.major)}.`);
    for (const r of calc?.rp || []) add("rp", `What earns the ${r.label} at most events?`, r.need, calc.rp.filter((x) => x !== r).map((x) => x.need), `${r.label}: ${r.need}. The number needed is higher at bigger events in some seasons.`);
    // A mix: no more than half point values, and never the same kind of question over and over
    const max = { pts: Math.ceil(n / 2), most: 2, field: 1, time: 1, foul: 1, rp: 2 }, count = {}, out = [], rest = [];
    for (const q of shuffle(pool, rnd)) { count[q.kind] = (count[q.kind] || 0) + 1; (count[q.kind] <= max[q.kind] ? out : rest).push(q); }
    return shuffle([...out, ...rest].slice(0, Math.max(n, 0)), rnd);
  }

  /* ---------------- Rule finder ---------------- */
  const STOP = new Set("a an and are as at be by can do does for from get have how i if in is it may my of on or our should that the their they this to we what when where which who will with you your many much manual robot robots team teams rule rules allowed legal there".split(" "));
  const SAME = { weigh: "weight", heavy: "weight", lbs: "weight", pound: "weight", big: "size", large: "size", dimension: "size", tall: "height", motors: "motor", penalty: "foul", wheels: "wheel", driver: "drive", controller: "gamepad", touching: "contact", touch: "contact", hit: "contact", pin: "pinn", pinning: "pinn", flag: "sign", glasses: "glass", ref: "referee", refs: "referee", dq: "disqualified", dqd: "disqualified", holding: "hold", carry: "hold", carrying: "hold" };
  const ALSO = { size: ["configuration", "expansion"], wifi: ["wireless", "communication"], hotspot: ["wireless"], internet: ["wireless"], expand: ["expansion", "extend"], extend: ["expansion", "horizontal"], code: ["software", "program"], phone: ["android"], laser: ["light"], hold: ["control", "possess"], possession: ["control"], preload: ["pre"], defense: ["opponent", "pinn"], defend: ["opponent", "pinn"], block: ["opponent"], autonomou: ["auto"], auto: ["autonomous"], artificial: ["ai"], intelligence: ["ai"], chatgpt: ["ai"], appeal: ["question", "dispute"], argue: ["question"], late: ["delay"], budget: ["cost"], marker: ["sign"], climb: ["hang", "ascent"], pollen: ["element"] }; // looked for as well
  const stem = (w) => { w = SAME[w] || w; for (const e of ["ing", "ies", "ed", "es", "s"]) if (w.length > e.length + 2 && w.endsWith(e)) { w = w.slice(0, -e.length) + (e === "ies" ? "y" : ""); break; } return w.length > 3 && /(.)\1$/.test(w) && !/(ll|ss)$/.test(w) ? w.slice(0, -1) : w; };
  const words = (t) => String(t).toLowerCase().match(/[a-z0-9]+/g) || [];
  const terms = (t) => words(t).filter((w) => !STOP.has(w)).map(stem);
  /** finder(docs) → (query, limit) → [{ d, score }]. Rule numbers ("G404") go straight to the rule. */
  function finder(docs) {
    const idx = docs.map((d) => { const tf = new Map(), t = terms(d.x); for (const w of t) tf.set(w, (tf.get(w) || 0) + 1); return { d, tf, title: new Set(terms(`${d.t} ${d.s || ""}`)), len: t.length + 1 }; }), df = new Map();
    for (const x of idx) for (const w of new Set([...x.tf.keys(), ...x.title])) df.set(w, (df.get(w) || 0) + 1);
    const N = idx.length, avg = idx.reduce((s, x) => s + x.len, 0) / Math.max(1, N);
    return (query, limit = 12) => {
      const id = String(query).trim().replace(/[<>\s]/g, "").toUpperCase();
      if (/^[A-Z]{1,3}\d{1,3}[A-Z]?$/.test(id)) { const hit = docs.filter((d) => d.r && d.r.toUpperCase() === id); if (hit.length) return hit.map((d) => ({ d, score: 99 })); const near = docs.filter((d) => d.r && d.r.toUpperCase().startsWith(id)); if (near.length) return near.slice(0, limit).map((d) => ({ d, score: 50 })); }
      const q = [...new Set(terms(query))].map((w) => [w, ...(ALSO[w] || []).map(stem)]); if (!q.length) return [];
      const need = q.length <= 2 ? q.length : Math.ceil(q.length * 0.6);
      return idx.map((x) => {
        let s = 0, have = 0;
        for (const group of q) { let top = 0, any = false; for (const w of group) { const f = x.tf.get(w) || 0, t = x.title.has(w), idf = Math.log(1 + (N - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5)); if (f || t) any = true; top = Math.max(top, idf * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * x.len) / avg)) + (t ? 1.2 : 0))); } if (any) have++; s += top; }
        return { d: x.d, have, score: s * (x.d.r ? 1.25 : 1) };
      }).filter((x) => x.have >= need).sort((a, b) => b.score - a.score).slice(0, limit).map(({ d, score }) => ({ d, score }));
    };
  }
  /** The part of a rule that matches best, as [text, isMatch] pieces. */
  function snippet(text, query, size = 260) {
    const q = new Set(terms(query)), hits = [...text.matchAll(/[A-Za-z0-9]+/g)].filter((m) => q.has(stem(m[0].toLowerCase()))).map((m) => m.index);
    let best = 0, n = -1; for (const h of hits) { const c = hits.filter((x) => x >= h && x < h + size - 40).length; if (c > n) { n = c; best = h; } }
    let a = Math.max(0, best - 40); if (text.length - a < size) a = Math.max(0, text.length - size); if (a) a = text.indexOf(" ", a) + 1; let b = Math.min(text.length, a + size); if (b < text.length) b = text.lastIndexOf(" ", b);
    const out = []; let at = a; for (const m of text.slice(a, b).matchAll(/[A-Za-z0-9]+/g)) { if (!q.has(stem(m[0].toLowerCase()))) continue; const i = a + m.index; if (i > at) out.push([text.slice(at, i), false]); out.push([m[0], true]); at = i + m[0].length; }
    if (at < b) out.push([text.slice(at, b), false]); if (a) out.unshift(["… ", false]); if (b < text.length) out.push([" …", false]); return out;
  }
  const FTCModel = { tasks, quiz, finder, snippet, terms };
  if (typeof module === "object" && module.exports) module.exports = FTCModel; else root.FTCModel = FTCModel;
})(typeof window !== "undefined" ? window : globalThis);
