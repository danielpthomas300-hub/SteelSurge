/* ==========================================================================
   Steel Surge — scrimmage mode (Match tools → Match timer)
   Turns the match timer into a scoreboard: the clock with red's and blue's
   scores beside it. Points can be added on this device, or by helpers on
   their own phones in the same team room (team-room.js). The device that
   hosts the room keeps the score. Helpers send taps, and it sends everyone
   the new score. Finished matches make a standings table, saved on the
   host's device. The scoring itself is in match-model.js.
   ========================================================================== */
(() => {
  "use strict";
  const root = document.getElementById("matchtimer"), M = window.MatchModel, T = window.MatchTimer, TR = window.TeamRoom, SEASONS = window.CALC_SEASONS || []; if (!root || !M || !T) return;
  const $ = (s) => root.querySelector(s), esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KEY = "ss-scrims", NAMES = { red: "Red", blue: "Blue" }, COLORS = ["red", "blue"], str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  const B = (() => { let b; try { b = JSON.parse(localStorage.getItem(KEY)); } catch {} return { on: !!b?.on, games: Array.isArray(b?.games) ? b.games.filter((g) => g?.teams?.red && g.teams.blue && g.red && g.blue) : [], cur: b?.cur || null }; })();
  let side = "red", live = null, seen = 0, pushAt = 0, note = "", shown = null; // live: the host's scrimmage, on a helper's phone
  const helper = () => !!TR?.inRoom && !TR.host && !!live;
  const sn = (y) => SEASONS.find((s) => s.year === y), blank = (y, n = 1, teams) => ({ y, n, teams: teams || { red: ["", ""], blue: ["", ""] }, v: { red: M.blank(sn(y)), blue: M.blank(sn(y)) }, f: { red: { minor: 0, major: 0 }, blue: { minor: 0, major: 0 } }, phase: "ready" }); // phase: ready, live, over, final
  const fits = (g) => { const s = sn(g?.y); if (!s || !g.v?.red || !g.v.blue || !g.f?.red || !g.f.blue || !g.teams?.red) return false; const b = M.blank(s); return COLORS.every((a) => Object.keys(b).every((k) => typeof b[k] === typeof g.v[a][k] && (!Array.isArray(b[k]) || b[k].length === g.v[a][k]?.length))); };
  if (!fits(B.cur)) B.cur = null;
  const cur = () => (helper() ? live : (B.cur ||= blank(T.year, 1))), kept = window.Saved.keep(KEY, { state: () => B, mine: ["cur", "on"], came: () => { if (B.on) list(); } }), save = () => { kept.save(); };
  const nice = (y) => B.games.filter((g) => g.y === y);

  /* ---------------- Keeping everyone's screen the same ---------------- */
  /** What helpers need: the score sheet, and where the clock is. */
  function push(now) { if (!TR?.host) return; clearTimeout(pushAt); pushAt = setTimeout(() => TR.say("scrim", B.on ? { ...cur(), secs: T.secs, mode: T.mode } : null), now ? 0 : 60); }
  function takeState(d) {
    if (TR.host) return; const had = !!live;
    if (!d || typeof d !== "object" || !fits(d)) live = null;
    else { const s = sn(+d.y), clean = blank(+d.y, Math.max(1, Math.floor(+d.n) || 1), { red: [0, 1].map((i) => str(d.teams.red[i], 20)), blue: [0, 1].map((i) => str(d.teams.blue[i], 20)) });
      for (const a of COLORS) { for (const it of M.items(s)) { const v = d.v[a][it.id]; clean.v[a][it.id] = it.type === "count" ? Math.max(0, Math.min(it.max, Math.round(+v) || 0)) : it.type === "toggle" ? !!v : it.type === "robots" ? v.map(Boolean) : v.map((o) => (it.options[o] ? o : 0)); } clean.f[a] = { minor: Math.max(0, Math.min(30, Math.round(+d.f[a].minor) || 0)), major: Math.max(0, Math.min(30, Math.round(+d.f[a].major) || 0)) }; }
      clean.phase = ["ready", "live", "over", "final"].includes(d.phase) ? d.phase : "ready"; live = { ...clean, secs: Number.isFinite(d.secs) ? d.secs : null, mode: Object.hasOwn(M.MODES, d.mode) ? d.mode : "full" }; seen = performance.now(); }
    if (!!live !== had) { if (live) { TR.news("A scrimmage is on. Open Match timer to help score it."); } draw(); } else if (live) paint();
  }
  let tapped = 0, held = 0; // a helper's own taps show at once, so wait for a pause before taking the host's numbers
  const settle = (d) => { clearTimeout(held); const wait = tapped + 350 - performance.now(); if (wait > 0) held = setTimeout(() => settle(d), wait); else takeState(d); };
  TR?.hear("scrim", (d) => { if (TR.host) { if (d && B.on && cur().phase !== "final" && M.tapIn(sn(cur().y), cur(), d)) { save(); paint(); push(); } } else settle(d); });
  TR?.hear("joined", () => push(true));
  document.addEventListener("team:room", () => { if (!TR.inRoom || TR.host) { if (live) { live = null; draw(); } } if (TR.host) push(); const k = `${TR.inRoom}${TR.host}${TR.people.length}`; if (k !== shown) { shown = k; top(); } });
  setInterval(() => { if (TR?.host && B.on && T.running) push(true); }, 5000); // keeps helpers' clocks right

  /** One tap on a score sheet, here or on the host's device. */
  function tap(m) {
    if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
    if (helper() && !TR.on) { window.SS?.toast?.("Not connected right now, so that tap wasn't counted. Wait for the room to come back."); return; }
    if (helper()) { tapped = performance.now(); TR.say("scrim", m); M.tapIn(sn(live.y), live, m); return paint(); } // shown at once. The host's answer settles it.
    if (M.tapIn(sn(cur().y), cur(), m)) { save(); paint(); push(); }
  }

  /* ---------------- On screen ---------------- */
  const teamsOf = (g, a) => g.teams[a].filter(Boolean).join(" + ") || `${NAMES[a]} alliance`;
  function top() {
    const box = $("[data-scrim-top]"), on = B.on, n = TR?.host ? TR.people.length - 1 : 0;
    if (helper()) { box.innerHTML = `<section class="tm-card sb-top"><h2>Helping with match ${live.n}</h2><p>The clock and the score are on the host's screen too. Pick an alliance below and tap what it scores.</p></section>`; return; }
    if (TR?.inRoom && !TR.host) { box.innerHTML = ""; return; }
    box.innerHTML = `<section class="tm-card sb-top"><label class="tm-check"><input type="checkbox" data-scrim-on ${on ? "checked" : ""}${T.running ? " disabled" : ""}> <span><b>Scrimmage mode</b> Show red and blue scores with the clock</span></label>
      ${on ? `<div class="sb-names">${COLORS.map((a) => `<fieldset class="${a}"><legend>${NAMES[a]}</legend>${[0, 1].map((i) => `<input class="input" maxlength="20" data-team="${a}.${i}" value="${esc(cur().teams[a][i])}" placeholder="Team ${i + 1}" aria-label="${NAMES[a]} team ${i + 1}" autocomplete="off">`).join("")}</fieldset>`).join("")}<label>Match <input class="input" type="number" min="1" max="999" data-matchn value="${cur().n}"></label></div>
        <p>${TR?.host ? n ? `<b>${n} helper${n === 1 ? "" : "s"}</b> can add points from ${n === 1 ? "their phone" : "their phones"}: they open Match timer.` : "Add people to your team room, and they can score from their phones." : "Want helpers? Start a team room above, and they can score from their phones."}</p>` : ""}</section>`;
  }
  function board() {
    const box = $("[data-scrim-board]"); if (!B.on && !helper()) { box.innerHTML = ""; root.querySelector("[data-face]").classList.remove("has-board"); return; }
    root.querySelector("[data-face]").classList.add("has-board"); box.className = "sb"; box.innerHTML = COLORS.map((a) => `<div class="sb-side ${a}" data-sb="${a}"><span data-sb-team></span><b data-sb-pts>0</b><small data-sb-sub></small></div>`).join("") + '<p class="sb-win" data-sb-win role="status"></p>';
  }
  const btn = (attrs, on, text) => `<button type="button" ${attrs} aria-pressed="${on}">${text}</button>`;
  function control(it, a) {
    const k = `data-id="${it.id}"`;
    if (it.type === "count") return `<div class="sb-step"><button type="button" class="sb-minus" ${k} data-d="-1" aria-label="One fewer ${esc(it.label)}">−</button><b data-val="${it.id}">0</b><button type="button" class="sb-plus" ${k} data-d="1" aria-label="One more ${esc(it.label)}">+</button></div>`;
    if (it.type === "toggle") return `<div class="sb-opts">${btn(`${k} data-o="1"`, false, "Yes")}</div>`;
    if (it.type === "robots") return `<div class="sb-opts">${[0, 1].map((i) => btn(`${k} data-i="${i}" data-o="1"`, false, `<span data-rname="${i}">Robot ${i + 1}</span>`)).join("")}</div>`;
    return it.slots.map((s, i) => `<div class="sb-opts" role="group" aria-label="${esc(it.label)}, ${esc(s)}"><span>${esc(s)}</span>${it.options.map(([l], o) => btn(`${k} data-i="${i}" data-o="${o}"`, false, esc(l))).join("")}</div>`).join("");
  }
  function pad() {
    const box = $("[data-scrim-pad]"); if (!B.on && !helper()) { box.innerHTML = ""; return; } const g = cur(), s = sn(g.y);
    box.innerHTML = `<section class="tm-card sb-pad ${side}"><h2>Score the match</h2><div class="sb-pick" role="group" aria-label="Which alliance are you scoring?">${COLORS.map((a) => `<button type="button" class="${a}" data-side="${a}" aria-pressed="${a === side}">${NAMES[a]} <b data-pick-pts="${a}">0</b></button>`).join("")}</div>
      ${s.periods.map((p) => `<h3>${esc(p.label)}</h3><ul class="sb-items">${p.items.map((it) => `<li><span class="sb-lab">${esc(it.label)}<small>${it.type === "slots" ? "" : `${it.pts} each`}</small></span>${control(it, side)}</li>`).join("")}</ul>`).join("")}
      <h3>Fouls by ${side}</h3><ul class="sb-items">${["minor", "major"].map((k) => `<li><span class="sb-lab">${k === "minor" ? "Minor" : "Major"} fouls<small>${s.fouls.mode === "credit" ? `${s.fouls[k]} each to ${side === "red" ? "blue" : "red"}` : `${s.fouls[k]} off each`}</small></span>${control({ type: "count", id: k, label: `${k} foul by ${side}` })}</li>`).join("")}</ul>
      ${helper() ? "" : `<div class="tm-row"><button type="button" class="btn primary" data-final>Final score</button><button type="button" class="btn ghost" data-clear>Clear this match</button></div>`}</section><div data-scrim-list></div>`;
    paint(); list();
  }
  /** Puts the numbers on screen without rebuilding the buttons, so fast taps never miss. */
  function paint() {
    if (!B.on && !helper()) return; const g = cur(), s = sn(g.y), r = M.result(s, g), v = g.v[side], final = g.phase === "final";
    for (const a of COLORS) { const el = $(`[data-sb="${a}"]`); if (el) { el.querySelector("[data-sb-team]").textContent = teamsOf(g, a); el.querySelector("[data-sb-pts]").textContent = r[a].total; el.querySelector("[data-sb-sub]").textContent = final ? `${r[a].rp} ranking point${r[a].rp === 1 ? "" : "s"}` : ""; } const p = $(`[data-pick-pts="${a}"]`); if (p) p.textContent = r[a].total; }
    const win = $("[data-sb-win]"), text = final ? (r.win === "tie" ? "It's a tie!" : `${NAMES[r.win]} wins!`) : g.phase === "over" ? "Check the score, then press Final score" : ""; if (win && win.textContent !== text) win.textContent = text; if (win) win.className = `sb-win ${final ? r.win : ""}`;
    for (const b of root.querySelectorAll(".sb-pad [data-id]")) { const d = b.dataset, x = d.id in g.f[side] ? g.f[side][d.id] : v[d.id]; b.disabled = final; if (d.d) { if (d.d < 0) b.disabled = final || x <= 0; } else b.setAttribute("aria-pressed", String(d.i == null ? !!x : typeof x[d.i] === "boolean" ? x[d.i] : x[d.i] === +d.o)); }
    for (const b of root.querySelectorAll(".sb-pad [data-val]")) b.textContent = b.dataset.val in g.f[side] ? g.f[side][b.dataset.val] : v[b.dataset.val];
    for (const b of root.querySelectorAll(".sb-pad [data-rname]")) b.textContent = g.teams[side][+b.dataset.rname] || `Robot ${+b.dataset.rname + 1}`;
    const f = $("[data-final]"); if (f) { f.textContent = final ? "Next match" : "Final score"; f.disabled = T.running; const c = $("[data-clear]"); c.textContent = final ? "Change this score" : "Clear this match"; c.disabled = T.running; }
  }
  function list() {
    const box = $("[data-scrim-list]"); if (!box || helper()) return; const l = nice(cur().y); if (!l.length) { box.innerHTML = ""; return; } const t = M.standings(l), f1 = (x) => (Math.round(x * 10) / 10).toString();
    box.innerHTML = `<section class="tm-card"><h2>Scrimmage results <small>${esc(sn(cur().y).name)}</small></h2>
      ${t.length ? `<div class="sc-table-wrap" tabindex="0" role="region" aria-label="Standings"><table class="sc-table"><thead><tr>${["Rank", "Team", "Ranking points", "Average score", "Best", "Record"].map((h) => `<th scope="col"><span>${h}</span></th>`).join("")}</tr></thead><tbody>${t.map((x, i) => `<tr><td>${i + 1}</td><th scope="row">${esc(x.name)}</th><td>${f1(x.rp)}</td><td>${f1(x.avg)}</td><td>${x.best}</td><td>${x.w}-${x.l}-${x.t}</td></tr>`).join("")}</tbody></table></div><p>Ranking points are the average for each match. Record is wins, losses, and ties.</p>` : "<p>Type team names before a match to get a standings table.</p>"}
      <ol class="tm-runs sb-games">${l.slice(-12).reverse().map((g) => `<li><span>Match ${g.n}</span><b>${g.red.total}–${g.blue.total}</b><small>${esc(teamsOf(g, "red"))} against ${esc(teamsOf(g, "blue"))}<em>${g.win === "tie" ? "Tie" : `${NAMES[g.win]} won`}</em></small><button type="button" class="icon-btn" data-dropgame="${g.at}" aria-label="Delete match ${g.n}">×</button></li>`).join("")}</ol>
      <div class="tm-row"><button type="button" class="btn sm ghost" data-wipegames>Clear all results</button><small>Saved only on this device.</small></div></section>`;
  }
  function draw() { T.board = B.on || helper(); root.classList.toggle("is-board", T.board); root.classList.toggle("is-helper", helper()); top(); board(); pad(); }

  /* ---------------- Doing things ---------------- */
  function final() {
    const g = cur(); if (T.running) return;
    if (g.phase === "final") { B.cur = blank(g.y, g.n + 1); save(); draw(); push(); $('[data-team="red.0"]')?.focus(); return; }
    keep(g); save(); paint(); list(); push(true);
  }
  /** Puts a finished match in the results. */
  function keep(g) {
    const r = M.result(sn(g.y), g); g.phase = "final"; g.at ||= Date.now(); B.games = [...B.games.filter((x) => x.at !== g.at), { at: g.at, y: g.y, n: g.n, teams: g.teams, win: r.win, red: { total: r.red.total, rp: r.red.rp }, blue: { total: r.blue.total, rp: r.blue.rp } }].slice(-300);
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.side) { side = d.side; pad(); $(`[data-side="${side}"]`).focus(); }
    else if (d.id && b.closest(".sb-pad")) tap(d.d ? { a: side, id: d.id, d: +d.d } : { a: side, id: d.id, ...(d.i != null ? { i: +d.i } : {}), o: b.closest(".sb-opts").querySelector(":scope > span") ? +d.o : b.getAttribute("aria-pressed") === "true" ? 0 : 1 });
    else if ("final" in d) final();
    else if ("clear" in d) { const g = cur(); if (g.phase === "final") g.phase = "over"; else { if (!confirm("Set this match's score back to zero?")) return; B.cur = blank(g.y, g.n, g.teams); } save(); paint(); push(); }
    else if (d.dropgame) { if (!confirm("Delete this match? This can't be undone.")) return; B.games = B.games.filter((g) => g.at !== +d.dropgame); save(); list(); }
    else if ("wipegames" in d) { if (!confirm(`Delete every ${sn(cur().y).name} scrimmage result? This can't be undone.`)) return; B.games = B.games.filter((g) => g.y !== cur().y); save(); list(); }
  });
  root.addEventListener("change", (e) => {
    const d = e.target.dataset;
    if ("scrimOn" in d) { B.on = e.target.checked; if (B.on && cur().y !== T.year) B.cur = blank(T.year); save(); draw(); push(true); $("[data-scrim-on]").focus(); }
    else if (d.set === "year" && !helper()) { if (B.on && B.cur?.y !== T.year) { B.cur = blank(T.year, Math.max(0, ...nice(T.year).map((g) => g.n)) + 1, B.cur?.teams); save(); draw(); push(); } }
  });
  root.addEventListener("input", (e) => {
    const d = e.target.dataset, g = B.cur; if (!g) return;
    if (d.team) { const [a, i] = d.team.split("."); g.teams[a][+i] = e.target.value.replace(/\s+/g, " ").slice(0, 20); save(); paint(); push(); } else if ("matchn" in d && +e.target.value > 0) { g.n = Math.min(999, Math.floor(+e.target.value)); save(); push(); }
  });
  // Nobody can score before the start, so a match always begins at zero
  document.addEventListener("timer:state", (e) => {
    if (!B.on || helper()) return; const g = cur(), on = $("[data-scrim-on]"); if (on) on.disabled = T.running;
    if (e.detail === "start") { if (g.phase === "over") { keep(g); list(); window.SS?.toast?.(`Match ${g.n} is saved in the results.`); } B.cur = blank(g.y, g.phase === "final" ? g.n + 1 : g.n, g.teams); B.cur.phase = "live"; top(); } else g.phase = e.detail === "over" ? "over" : "ready"; save(); paint(); push(true);
  });
  /** A helper's clock, worked out from the host's. */
  setInterval(() => {
    if (!helper() || root.closest("[hidden]")) return; const c = $("[data-clock]"), part = $("[data-part-name]"), p = M.plan(live.mode, { endgame: window.SheetModel?.extras?.(live.y)?.endgame || 30, year: live.y });
    if (live.secs == null || live.phase !== "live") { c.textContent = M.clock(live.phase === "ready" ? M.at(p, 0).match : 0); part.textContent = { ready: "Ready", live: "Get ready", over: "Match over", final: "Final score" }[live.phase]; return; }
    const s = live.secs + (performance.now() - seen) / 1000; if (s < 0) { c.textContent = Math.ceil(-s); part.textContent = "Get ready"; return; } const a = M.at(p, s); c.textContent = M.clock(a.part.id === "swap" ? a.left : a.match); part.textContent = a.over ? "Match over" : a.part.label; root.querySelector("[data-face]").dataset.part = a.over ? "over" : a.part.id;
  }, 250);
  draw();
})();
