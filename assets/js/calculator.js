/* ==========================================================================
   Steel Surge — FTC score calculator
   Renders a calculator for any season in calc-data.js: tap what your alliance
   scored, see the live total, breakdown, and ranking points. State is saved
   per season on this device and can be shared as a link.
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SEASONS = window.CALC_SEASONS || [];
  const seasonLabel = (y) => `${y}–${String(y + 1).slice(2)}`;
  const now = new Date(), CURRENT = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const PERIOD_COLORS = { auto: "#3ba8ff", teleop: "#3ddc97", end: "#ffb547", fouls: "#c38bff" };

  let season, state;
  const M = window.MatchModel, allItems = M.items, itemPoints = M.itemPoints;
  const blank = (sn) => ({ v: M.blank(sn), fouls: { oppMinor: 0, oppMajor: 0, ownMinor: 0, ownMajor: 0 }, opp: "", ov: null });
  // Which alliance is on screen: "us" or "them". Scoring both gives a full match result.
  let side = "us", past = [];
  const cur = () => (side === "us" ? state.v : (state.ov ||= M.blank(season)));
  const own = () => ({ minor: state.fouls.ownMinor, major: state.fouls.ownMajor }), theirs = () => ({ minor: state.fouls.oppMinor, major: state.fouls.oppMajor });
  const compute = (who = "us") => (who === "us" ? M.score(season, state.v, own(), theirs()) : M.score(season, state.ov || M.blank(season), theirs(), own()));
  const hasThem = () => !!state.ov && JSON.stringify(state.ov) !== JSON.stringify(M.blank(season));
  /** Remembers the score before a change, for Undo. Typing in one box counts as one change. */
  let typing = "";
  function snap(tag = "") { if (tag && tag === typing) return; typing = tag; past.push(JSON.stringify(state)); if (past.length > 60) past.shift(); }
  function undo() { const p = past.pop(); if (!p) return; typing = ""; state = JSON.parse(p); $("#calc-opp").value = state.opp; renderSeason(); }

  /* ---------------- Rendering ---------------- */
  const minus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
  const info = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';

  function counter(id, val, max, label) {
    return `<div class="calc-step" data-step="${id}"><button type="button" class="calc-btn" data-d="-1" aria-label="Fewer ${esc(label)}" ${val <= 0 ? "disabled" : ""}>${minus}</button>
      <input type="number" inputmode="numeric" min="0" max="${max}" value="${val}" aria-label="${esc(label)}">
      <button type="button" class="calc-btn" data-d="1" aria-label="More ${esc(label)}" ${val >= max ? "disabled" : ""}>${plus}</button></div>`;
  }
  function itemHtml(it) {
    const val = cur()[it.id], pts = itemPoints(it, val);
    const help = it.help ? `<button type="button" class="calc-help" aria-label="About ${esc(it.label)}" aria-expanded="false">${info}</button>` : "";
    let control = "";
    if (it.type === "count") control = counter(it.id, val, it.max, it.label);
    else if (it.type === "toggle") control = `<button type="button" class="calc-toggle${val ? " on" : ""}" data-toggle="${it.id}" aria-pressed="${val}">${val ? check + " Yes" : "No"}</button>`;
    else if (it.type === "robots") control = `<div class="calc-robots">${val.map((on, i) => `<button type="button" class="calc-robot${on ? " on" : ""}" data-robot="${it.id}" data-i="${i}" aria-pressed="${on}">${on ? check : ""}Robot ${i + 1}</button>`).join("")}</div>`;
    else control = `<div class="calc-slots">${it.slots.map((slot, si) => `<div class="calc-slot" role="radiogroup" aria-label="${esc(it.label)}: ${esc(slot)}"><span>${esc(slot)}</span><div class="calc-opts">${it.options.map(([lab, p], oi) => `<button type="button" role="radio" aria-checked="${val[si] === oi}" data-slot="${it.id}" data-s="${si}" data-o="${oi}">${esc(lab)}${p ? `<small>${p}</small>` : ""}</button>`).join("")}</div></div>`).join("")}</div>`;
    const each = it.type === "slots" ? "" : `<span class="calc-each">${it.pts} pt${it.pts === 1 ? "" : "s"}${it.type === "count" ? " each" : it.type === "robots" ? " per robot" : ""}</span>`;
    return `<div class="calc-item${pts ? " scored" : ""}" data-item="${it.id}">
      <div class="calc-item-head"><div class="calc-item-label"><b>${esc(it.label)}</b>${each}${help}</div><span class="calc-item-pts">${pts ? `+${pts}` : "0"}</span></div>
      ${it.help ? `<p class="calc-help-text" hidden>${esc(it.help)}</p>` : ""}
      ${control}</div>`;
  }

  function renderSeason() {
    const sel = $("#calc-select");
    sel.innerHTML = SEASONS.map((s) => `<option value="${s.year}"${s.year === season.year ? " selected" : ""}>${seasonLabel(s.year)} · ${esc(s.name)}${s.year === CURRENT ? " (current)" : ""}</option>`).join("");
    $("#calc-chips").innerHTML = SEASONS.map((s) => `<button type="button" class="calc-chip" data-year="${s.year}" aria-pressed="${s.year === season.year}"><b>${esc(s.name)}</b><span>${seasonLabel(s.year)}${s.year === CURRENT ? " · Current" : ""}</span></button>`).join("");
    $("#calc-periods").innerHTML = `<div class="calc-sides" role="group" aria-label="Which alliance are you scoring?">${[["us", "Your alliance"], ["them", "Other alliance"]].map(([k, l]) => `<button type="button" data-side="${k}" aria-pressed="${side === k}"><span>${l}</span><b data-side-pts="${k}">0</b></button>`).join("")}</div>` + season.periods.map((p) => `
      <section class="calc-period" data-period="${p.id}" style="--pc:${PERIOD_COLORS[p.id]}">
        <header><div><h2>${esc(p.label)}</h2><p>${esc(p.sub || "")}</p></div><span class="calc-period-pts" data-ppts="${p.id}">0</span></header>
        <div class="calc-items">${p.items.map(itemHtml).join("")}</div>
        <div class="calc-bonus" data-bonus="${p.id}"></div>
      </section>`).join("") + foulsHtml();
    const chip = $(".calc-chip[aria-pressed=true]"), row = $("#calc-chips"); if (chip) row.scrollLeft = chip.offsetLeft - row.offsetLeft - (row.clientWidth - chip.clientWidth) / 2;
    $("#calc-season-name").textContent = `${season.name} · ${seasonLabel(season.year)}`;
    $("#calc-learn").href = `ftc.html?season=${season.year}#games`;
    update();
  }
  function foulsHtml() {
    const f = season.fouls, F = state.fouls;
    const credit = f.mode === "credit";
    return `<section class="calc-period calc-fouls" style="--pc:${PERIOD_COLORS.fouls}">
      <header><div><h2>Fouls</h2><p>${credit ? `Fouls give points to the other alliance: minor ${f.minor}, major ${f.major}.` : `This season, fouls were subtracted from the offending alliance's own score: minor ${f.minor}, major ${f.major}.`}</p></div><span class="calc-period-pts" data-ppts="fouls">0</span></header>
      <div class="calc-items">
        ${credit ? `
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Minor fouls by the other alliance</b><span class="calc-each">+${f.minor} to your alliance</span></div></div>${counter("oppMinor", F.oppMinor, 30, "minor fouls by the other alliance")}</div>
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Major fouls by the other alliance</b><span class="calc-each">+${f.major} to your alliance</span></div></div>${counter("oppMajor", F.oppMajor, 20, "major fouls by the other alliance")}</div>
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Fouls by your alliance</b><span class="calc-each">These go to the other alliance</span></div></div>
            <div class="calc-fouls-own">${counter("ownMinor", F.ownMinor, 30, "minor fouls by your alliance")}<span>minor</span>${counter("ownMajor", F.ownMajor, 20, "major fouls by your alliance")}<span>major</span></div></div>`
        : side === "them" ? `
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Minor fouls by the other alliance</b><span class="calc-each">−${f.minor} each</span></div></div>${counter("oppMinor", F.oppMinor, 30, "minor fouls by the other alliance")}</div>
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Major fouls by the other alliance</b><span class="calc-each">−${f.major} each</span></div></div>${counter("oppMajor", F.oppMajor, 20, "major fouls by the other alliance")}</div>`
        : `
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Minor fouls by your alliance</b><span class="calc-each">−${f.minor} each</span></div></div>${counter("ownMinor", F.ownMinor, 30, "minor fouls by your alliance")}</div>
          <div class="calc-item"><div class="calc-item-head"><div class="calc-item-label"><b>Major fouls by your alliance</b><span class="calc-each">−${f.major} each</span></div></div>${counter("ownMajor", F.ownMajor, 20, "major fouls by your alliance")}</div>`}
      </div></section>`;
  }

  function update() {
    const r = compute(side), us = compute("us"), them = compute("them"), full = hasThem() || side === "them";
    $('[data-side-pts="us"]').textContent = us.total; $('[data-side-pts="them"]').textContent = full ? them.total : state.opp === "" ? "–" : state.opp;
    $("#calc-undo").disabled = !past.length;
    if (season.year < CURRENT && r.total > 0) window.SS?.trophy?.("time-travel");
    // per-item points and states
    for (const it of allItems(season)) {
      const el = $(`[data-item="${it.id}"]`); if (!el) continue;
      const pts = itemPoints(it, cur()[it.id]);
      $(".calc-item-pts", el).textContent = pts ? `+${pts}` : "0"; el.classList.toggle("scored", !!pts);
    }
    for (const p of ["auto", "teleop", "end"]) { const el = $(`[data-ppts="${p}"]`); if (el) el.textContent = r.by[p]; }
    const fp = $('[data-ppts="fouls"]'); if (fp) fp.textContent = season.fouls.mode === "credit" ? `+${r.credit}` : r.deduct ? `−${r.deduct}` : "0";
    for (const p of season.periods) $(`[data-bonus="${p.id}"]`).innerHTML = r.bonuses.filter((b) => b.period === p.id).map((b) => `<div class="calc-bonus-row">${check}<span>${esc(b.label)}</span><b>+${b.pts}</b></div>`).join("");
    // summary
    $("#calc-total").textContent = r.total.toLocaleString();
    $("#calc-bar-total").textContent = r.total.toLocaleString();
    const parts = [["auto", "Autonomous", r.by.auto], ["teleop", "TeleOp", r.by.teleop], ["end", season.periods.find((p) => p.id === "end")?.label || "End", r.by.end]];
    if (season.fouls.mode === "credit") parts.push(["fouls", side === "us" ? "Fouls by the other alliance" : "Fouls by your alliance", r.credit]);
    const pos = Math.max(1, parts.reduce((a, [, , v]) => a + v, 0));
    $("#calc-bar").innerHTML = parts.map(([k, , v]) => (v ? `<i style="width:${(v / pos) * 100}%;background:${PERIOD_COLORS[k]}"></i>` : "")).join("");
    $("#calc-breakdown").innerHTML = parts.map(([k, lab, v]) => `<li><span class="dot" style="background:${PERIOD_COLORS[k]}"></span>${esc(lab)}<b>${v}</b></li>`).join("")
      + (r.deduct ? `<li><span class="dot" style="background:${PERIOD_COLORS.fouls}"></span>${side === "us" ? "Your" : "Their"} fouls<b>−${r.deduct}</b></li>` : "")
      + (r.given ? `<li class="muted-row">${side === "us" ? "Your fouls give the other alliance" : "Their fouls give your alliance"}<b>+${r.given}</b></li>` : "");
    // ranking points
    const box = $("#calc-rp");
    if (season.winRP || season.rp) {
      box.hidden = false;
      const opp = side === "them" ? us.total : full ? them.total : state.opp === "" ? null : +state.opp;
      $("#calc-opp").closest("label").hidden = full;
      const result = opp == null ? null : r.total > opp ? "win" : r.total === opp ? "tie" : "loss";
      const winPts = result === "win" ? season.winRP.win : result === "tie" ? season.winRP.tie : 0;
      const bonusRP = r.rps.filter((x) => x.met).length;
      $("#calc-rp-list").innerHTML = r.rps.map((x) => `<li class="${x.met ? "met" : ""}">${x.met ? check : '<span class="ring"></span>'}<div><b>${esc(x.label)}</b><small>${esc(x.need)}</small></div></li>`).join("")
        + `<li class="${result === "win" || result === "tie" ? "met" : ""}">${result === "win" || result === "tie" ? check : '<span class="ring"></span>'}<div><b>${result === "win" ? `Win: ${season.winRP.win} RP` : result === "tie" ? `Tie: ${season.winRP.tie} RP` : result === "loss" ? "Loss: 0 RP" : "Win or tie"}</b><small>${result ? side === "us" ? `Your ${r.total} vs. their ${opp}` : `Their ${r.total} vs. your ${opp}` : `Enter the other alliance's score below, or tap Other alliance to score them too. A win is ${season.winRP.win} RP, a tie is ${season.winRP.tie}.`}</small></div></li>`;
      $("#calc-rp-total").textContent = `${bonusRP + winPts} RP`;
      $("#calc-rp-note").textContent = [season.rp ? "Bonus RP use the thresholds for regular events. Championships can set higher ones." : "", season.rpNote || ""].filter(Boolean).join(" ");
    } else box.hidden = true;
    // match result, and what would change it
    const res = $("#calc-result"), theirTotal = full ? them.total : state.opp === "" ? null : +state.opp, gap = theirTotal == null ? null : us.total - theirTotal;
    res.hidden = gap == null; if (gap != null) { res.dataset.r = gap > 0 ? "win" : gap < 0 ? "loss" : "tie"; res.textContent = gap > 0 ? `Your alliance wins by ${gap}` : gap < 0 ? `Your alliance loses by ${-gap}` : "It's a tie"; }
    coach(us, theirTotal); save();
  }

  /* ---------------- "What would it take?": the fewest things that change the result ---------------- */
  const WAYS = 3;
  /** "3 more HIVE TIPS (TeleOp)", "1 more robot: LEAVE (Autonomous)" */
  const phrase = ({ it, n }) => `<b>${n} more</b> ${it.type === "robots" ? `robot${n === 1 ? "" : "s"}: ` : it.type === "slots" ? `robot${n === 1 ? "" : "s"} at the top level: ` : ""}${esc(it.label)} <small>${esc(it.where)}</small>`;
  function coach(us, theirTotal) {
    const box = $("#calc-coach-body"), goal = store.get("ss-calc-goal", ""), rows = [];
    const ways = (title, target) => { const l = M.reach(season, state.v, target, own(), theirs()); rows.push(`<div class="calc-way"><h4>${title}</h4>${l.length ? `<ul>${l.slice(0, WAYS).map((x) => `<li>${phrase(x)}</li>`).join("")}</ul>` : "<p>No single task gets you there. Mix a few of the biggest ones.</p>"}</div>`); };
    if (theirTotal != null && us.total <= theirTotal) ways(`To win (${theirTotal + 1 - us.total} more point${theirTotal - us.total ? "s" : ""}), any one of`, theirTotal + 1);
    if (goal !== "" && +goal > us.total) ways(`To reach ${+goal} (${+goal - us.total} more), any one of`, +goal);
    else if (goal !== "" && +goal > 0) rows.push(`<div class="calc-way ok">${check}<h4>Goal of ${+goal} reached</h4></div>`);
    for (const rp of us.rps.filter((x) => !x.met)) { const l = M.rpPath(season, state.v, rp); rows.push(`<div class="calc-way"><h4>For the ${esc(rp.label)}</h4>${l ? `<ul class="and">${l.map((x) => `<li>${phrase(x)}</li>`).join("")}</ul>` : `<p>${esc(rp.need)}</p>`}</div>`); }
    box.innerHTML = rows.join("") || `<p class="fine">${us.rps.length ? "Every bonus ranking point is met. Set a goal score to plan higher." : "Set a goal score, or enter the other alliance's score, to see the quickest ways there."}</p>`;
  }

  /* ---------------- Events ---------------- */
  function setCount(id, val) {
    const it = allItems(season).find((x) => x.id === id);
    const max = it ? it.max : id.endsWith("Major") ? 20 : 30;
    const n = Math.max(0, Math.min(max, Math.round(+val || 0)));
    const at = it ? cur() : state.fouls; if (at[id] !== n) snap(`n:${side}:${id}`); at[id] = n;
    const wrap = $(`[data-step="${id}"]`);
    if (wrap) { const inp = $("input", wrap); if (+inp.value !== n) inp.value = n; $('[data-d="-1"]', wrap).disabled = n <= 0; $('[data-d="1"]', wrap).disabled = n >= max; }
    update();
  }
  function wire() {
    const root = $("#calc-periods");
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; const v = cur();
      if (b.dataset.side) { if (b.dataset.side !== side) { side = b.dataset.side; renderSeason(); $(`[data-side="${side}"]`).focus(); } return; }
      if (b.dataset.toggle || b.dataset.robot || b.dataset.slot) snap();
      if (b.dataset.d) { typing = ""; const w = b.closest("[data-step]"), id = w.dataset.step; setCount(id, (+$("input", w).value || 0) + +b.dataset.d); return; }
      if (b.dataset.toggle) { const id = b.dataset.toggle; v[id] = !v[id]; b.classList.toggle("on", v[id]); b.setAttribute("aria-pressed", v[id]); b.innerHTML = v[id] ? check + " Yes" : "No"; update(); return; }
      if (b.dataset.robot) { const id = b.dataset.robot, i = +b.dataset.i; v[id][i] = !v[id][i]; b.classList.toggle("on", v[id][i]); b.setAttribute("aria-pressed", v[id][i]); b.innerHTML = `${v[id][i] ? check : ""}Robot ${i + 1}`; update(); return; }
      if (b.dataset.slot) { const id = b.dataset.slot, si = +b.dataset.s, oi = +b.dataset.o; v[id][si] = oi; $$(`[data-slot="${id}"][data-s="${si}"]`).forEach((x) => x.setAttribute("aria-checked", String(+x.dataset.o === oi))); update(); return; }
      if (b.classList.contains("calc-help")) { const t = $(".calc-help-text", b.closest(".calc-item")); t.hidden = !t.hidden; b.setAttribute("aria-expanded", String(!t.hidden)); }
    });
    root.addEventListener("input", (e) => { const w = e.target.closest("[data-step]"); if (w && e.target.value !== "") setCount(w.dataset.step, e.target.value); });
    root.addEventListener("change", (e) => { const w = e.target.closest("[data-step]"); if (w) setCount(w.dataset.step, e.target.value); });
    $("#calc-select").addEventListener("change", (e) => pick(+e.target.value));
    $("#calc-chips").addEventListener("click", (e) => { const b = e.target.closest("[data-year]"); if (b) pick(+b.dataset.year); });
    $("#calc-opp").addEventListener("input", (e) => { snap("opp"); state.opp = e.target.value === "" ? "" : Math.max(0, Math.min(9999, Math.round(+e.target.value) || 0)); update(); });
    $("#calc-reset").addEventListener("click", () => { snap(); state = blank(season); side = "us"; $("#calc-opp").value = ""; renderSeason(); window.SS?.toast?.("Calculator cleared. Undo brings it back."); });
    $("#calc-undo").addEventListener("click", undo);
    const goal = $("#calc-goal"); goal.value = store.get("ss-calc-goal", ""); goal.addEventListener("input", () => { store.set("ss-calc-goal", goal.value === "" ? "" : Math.max(0, Math.min(9999, Math.round(+goal.value) || 0))); update(); });
    $("#calc-share").addEventListener("click", async () => {
      const link = shareLink();
      try { await navigator.clipboard.writeText(link); window.SS?.toast?.("Link copied: anyone can open this exact score"); }
      catch { prompt("Copy this link:", link); }
    });
    $("#calc-jump").addEventListener("click", () => $("#calc-summary").scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function pick(year) {
    season = SEASONS.find((s) => s.year === year) || SEASONS[0];
    state = load(season); past = []; side = "us";
    $("#calc-opp").value = state.opp;
    const u = new URL(location.href); u.searchParams.set("season", season.year); u.hash = ""; history.replaceState(null, "", u);
    renderSeason(); renderLog();
  }


  /* ---------------- Practice log: saved runs for this season, with average, best, and trend ---------------- */
  const LOG = (y) => `ss-calc-log-${y}`, LOG_MAX = 200;
  const getLog = () => { const l = store.get(LOG(season.year), []); return Array.isArray(l) ? l.filter((x) => Number.isFinite(x?.total)) : []; };
  function logRun(label) {
    const r = compute(), log = getLog();
    log.push({ at: Date.now(), label: String(label || "").trim().slice(0, 40), total: r.total, by: r.by, state: JSON.parse(JSON.stringify(state)) });
    store.set(LOG(season.year), log.slice(-LOG_MAX)); renderLog(); document.dispatchEvent(new CustomEvent("calc:logged", { detail: { year: season.year, total: r.total } })); // the match timer adds it to the run being scored
   
    window.SS?.toast?.(`Saved: ${r.total} points`);
  }
  function spark(vals) {
    if (vals.length < 2) return "";
    const w = 240, h = 48, mx = Math.max(...vals, 1), step = w / (vals.length - 1);
    const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${(h - 4 - (v / mx) * (h - 8)).toFixed(1)}`).join(" ");
    return `<svg class="calc-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Scores over time, from ${vals[0]} to ${vals[vals.length - 1]}"><polyline points="${pts}" fill="none" stroke="var(--surge)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function renderLog() {
    const body = $("#calc-log-body"); if (!body) return;
    const log = getLog();
    if (!log.length) { body.innerHTML = `<p class="fine">Score a practice run, then save it here to track your average, best, and whether you're improving.</p>`; return; }
    const t = log.map((x) => x.total), avg = (a) => Math.round(a.reduce((p, c) => p + c, 0) / a.length);
    const recent = t.slice(-5), before = t.slice(-10, -5);
    const trend = before.length ? avg(recent) - avg(before) : null;
    const fmt = (at) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    body.innerHTML = `
      <div class="calc-log-stats"><div><b>${log.length}</b><span>runs</span></div><div><b>${avg(t)}</b><span>average</span></div><div><b>${Math.max(...t)}</b><span>best</span></div>
        <div><b class="${trend > 0 ? "up" : trend < 0 ? "down" : ""}">${trend == null ? "–" : (trend > 0 ? "+" : "") + trend}</b><span>last 5 vs 5 before</span></div></div>
      ${spark(t.slice(-30))}
      <ol class="calc-log-list" reversed>${log.slice().reverse().slice(0, 8).map((x, i) => { const idx = log.length - 1 - i; return `<li><span>${fmt(x.at)}${x.label ? ` · ${esc(x.label)}` : ""}</span><b>${x.total}</b>
        <button type="button" class="calc-log-btn" data-log-load="${idx}" aria-label="Load this run into the calculator">Load</button><button type="button" class="calc-log-btn" data-log-del="${idx}" aria-label="Delete this run">×</button></li>`; }).join("")}</ol>
      ${log.length > 8 ? `<p class="fine">Showing the newest 8 of ${log.length}. Download the CSV for all of them.</p>` : ""}
      <div class="calc-log-actions"><button type="button" class="btn ghost sm" data-log-csv>Download CSV</button><button type="button" class="btn ghost sm" data-log-clear>Clear log</button></div>`;
  }
  function wireLog() {
    $("#calc-log-form")?.addEventListener("submit", (e) => { e.preventDefault(); const inp = $("#calc-log-label"); logRun(inp.value); inp.value = ""; });
    $("#calc-log-body")?.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const log = getLog();
      if (b.dataset.logLoad != null) { const x = log[+b.dataset.logLoad]; if (!x) return; snap(); side = "us"; store.set(KEY(season.year), x.state); state = load(season); $("#calc-opp").value = state.opp; renderSeason(); window.SS?.toast?.(`Loaded the ${x.total}-point run`); }
      else if (b.dataset.logDel != null) { log.splice(+b.dataset.logDel, 1); store.set(LOG(season.year), log); renderLog(); }
      else if ("logClear" in b.dataset) { if (confirm(`Delete all ${log.length} saved runs for ${seasonLabel(season.year)}? This can't be undone.`)) { store.set(LOG(season.year), []); renderLog(); } }
      else if ("logCsv" in b.dataset) {
        const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
        const rows = [["date", "label", "total", "auto", "teleop", "endgame"], ...log.map((x) => [new Date(x.at - new Date(x.at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace("T", " "), x.label, x.total, x.by.auto, x.by.teleop, x.by.end])];
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv" }));
        a.download = `practice-log-${season.year}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    });
  }

  /* ---------------- Saving and sharing ---------------- */
  const KEY = (y) => `ss-calc-${y}`;
  function save() { store.set(KEY(season.year), state); }
  function load(sn) {
    const b = blank(sn), saved = store.get(KEY(sn.year), null);
    if (!saved) return b;
    const take = (to, from) => { for (const k of Object.keys(to)) if (from && typeof from[k] === typeof to[k] && (!Array.isArray(to[k]) || from[k]?.length === to[k].length)) to[k] = from[k]; return to; };
    take(b.v, saved.v); if (saved.ov) b.ov = take(M.blank(sn), saved.ov);
    Object.assign(b.fouls, saved.fouls || {}); b.opp = saved.opp ?? "";
    return b;
  }
  function shareLink() {
    const u = new URL(location.href); u.search = ""; u.searchParams.set("season", season.year);
    u.hash = "s=" + btoa(JSON.stringify(state)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return u.href;
  }
  function fromHash() {
    const m = location.hash.match(/s=([\w-]+)/); if (!m) return null;
    try { return JSON.parse(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return null; }
  }

  /* ---------------- Start ---------------- */
  function init() {
    if (!SEASONS.length || !$("#calc-periods")) return;
    const want = +new URLSearchParams(location.search).get("season");
    season = SEASONS.find((s) => s.year === want) || SEASONS.find((s) => s.year === CURRENT) || SEASONS[0];
    const shared = fromHash();
    if (shared) { store.set(KEY(season.year), shared); }
    state = load(season);
    $("#calc-opp").value = state.opp;
    wire(); wireLog(); renderSeason(); renderLog();
    if (shared) { history.replaceState(null, "", location.pathname + location.search); setTimeout(() => window.SS?.toast?.("Showing a shared score"), 300); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
