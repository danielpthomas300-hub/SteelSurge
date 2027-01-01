/* ==========================================================================
   Steel Surge — saved work that's safe in two tabs (used by the match tools and
   the Code Lab, tested by tools/test_features.js).

   Every tab keeps its own copy of what's saved. Without this, the tab that saves
   last would wipe out what another tab added. Before each save, and when a tab is
   looked at again, changes from other tabs are brought in piece by piece:
     only they changed it   take theirs
     only we changed it     keep ours
     both changed it        ours, or the newer one if it has a time ("at")
   ========================================================================== */
(function (root) {
  "use strict";
  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const keyOf = (x) => (plain(x) ? x.id ?? x.at : undefined), keyed = (l) => l.every((x) => keyOf(x) != null) && new Set(l.map(keyOf)).size === l.length, words = (l) => l.every((x) => typeof x === "string") && new Set(l).size === l.length;
  /** Brings `theirs` into `mine` (changing it in place, so nothing that points at it goes stale). base: what both started from. skip: top-level keys that belong to this tab. */
  function merge(base, mine, theirs, skip = []) {
    if (Array.isArray(mine)) return list(Array.isArray(base) ? base : [], mine, theirs);
    if (!plain(base)) base = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (k === "__proto__" || skip.includes(k)) continue; const m = mine[k], t = theirs[k], b = base[k];
      if (same(m, t) || same(t, b)) continue;
      if (plain(m) && plain(t)) merge(b, m, t);
      else if (Array.isArray(m) && Array.isArray(t)) list(Array.isArray(b) ? b : [], m, t);
      else if (same(m, b)) { if (t === undefined) delete mine[k]; else mine[k] = t; }
    }
    return mine;
  }
  function list(base, mine, theirs) {
    let out;
    if (keyed(base) && keyed(mine) && keyed(theirs)) {
      const by = (l) => new Map(l.map((x) => [keyOf(x), x])), B = by(base), M = by(mine), T = by(theirs); out = [];
      for (const m of mine) { const k = keyOf(m), t = T.get(k), b = B.get(k); if (!t) { if (!b || !same(m, b)) out.push(m); } else out.push(same(t, b) ? m : same(m, b) ? t : (t.at || 0) > (m.at || 0) ? t : m); }
      for (const t of theirs) { const k = keyOf(t); if (!M.has(k) && (!B.has(k) || !same(t, B.get(k)))) out.push(t); }
    } else if (words(base) && words(mine) && words(theirs)) out = [...mine.filter((x) => theirs.includes(x) || !base.includes(x)), ...theirs.filter((x) => !mine.includes(x) && !base.includes(x))];
    else out = same(mine, base) ? theirs : mine;
    if (out !== mine) mine.splice(0, mine.length, ...out); return mine;
  }
  /** Looks after one saved thing. state(): this tab's copy. mine: keys other tabs never change here. came(): something arrived. Gives back { save }, which says if it worked. */
  function keep(key, { state, mine = [], came = () => {} }) {
    const raw = () => { try { return localStorage.getItem(key); } catch { return null; } }, parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
    let last = raw();
    function pull() {
      const now = raw(); if (now === last) return false; const t = parse(now), s = state(), b = parse(last); last = now;
      if (!t || typeof t !== "object" || Array.isArray(t) !== Array.isArray(s)) return false;
      const was = JSON.stringify(s); merge(b, s, t, mine); return JSON.stringify(s) !== was;
    }
    const look = () => { if (document.visibilityState !== "hidden" && pull()) came(); };
    addEventListener("storage", (e) => { if (e.key === key) look(); }); addEventListener("pageshow", look); addEventListener("focus", look); document.addEventListener("visibilitychange", look);
    return { pull, save() { const got = pull(), s = JSON.stringify(state()); try { localStorage.setItem(key, s); last = s; } catch { return false; } if (got) setTimeout(came, 0); return true; } };
  }
  const Saved = { merge, keep };
  if (typeof module === "object" && module.exports) module.exports = Saved; else root.Saved = Saved;
})(typeof window === "object" ? window : globalThis);
