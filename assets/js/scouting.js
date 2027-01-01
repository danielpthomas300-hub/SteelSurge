/* ==========================================================================
   Steel Surge — Event scouting (Match tools page, "Event scouting" tab)
   Live team stats from FTCScout for any FTC event, notes saved on this
   phone, match schedule with predicted scores, how consistent each team is,
   a projection of the final rankings, and an alliance pick list.
   Notes never leave the device unless someone shares them with a link.
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("scout");
  if (!host) return;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const API = "https://api.ftcscout.org";
  const KEY = "ss-scout";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const S = Object.assign({ last: null, notes: {}, picks: {}, weights: { auto: 1, dc: 1, notes: 1, cons: 0.5 }, view: "teams", onlyOurs: true, sort: ["opr", -1], captains: 4 }, load());
  S.weights.cons ??= 0.5; S.captains ??= 4;
  /* Notes and crossed-off picks remember when they changed, so a team room (team-room.js) can keep them the same on every device. */
  const RM = window.RoomModel, TR = window.TeamRoom, ledgers = {}, ledger = (key) => (ledgers[key] ||= new RM.Ledger(S.led?.[key])), flat = (key) => RM.Notes.flat(S.notes[key], S.picks[key]);
  const roomKey = () => (TR?.scope?.ev ? `${TR.scope.y}:${TR.scope.ev}` : "");
  function noteChanges(key) { if (!RM || !key) return; const first = !S.led?.[key], keys = ledger(key).scan(flat(key), Date.now(), first); (S.led ||= {})[key] = ledger(key).m; if (keys.length && key === roomKey()) TR.changed("notes", keys); }
  const kept = window.Saved.keep(KEY, { state: () => S, mine: ["last", "view", "sort", "onlyOurs"], came: () => { if (ev && started && !inUse()) draw(); } });
  const save = () => { kept.pull(); if (ev) noteChanges(evKey()); kept.save(); };
  TR?.register("notes", {
    have() { const k = roomKey(); if (!k) return []; noteChanges(k); return ledger(k).have(); }, get(keys) { const k = roomKey(); return k ? ledger(k).get(keys, flat(k)) : []; },
    put(items) {
      const key = roomKey(); if (!key) return []; noteChanges(key); const L = ledger(key), notes = (S.notes[key] ||= {}), picks = (S.picks[key] ||= {}), now = flat(key);
      const got = items.filter((q) => { const v = RM.Notes.clean(q.k, q.x); if (v === undefined || !L.wants(q.k, q.at, v)) return false; const keep = /\.text$/.test(q.k) && L.unshared(q.k) ? RM.both(v, now[q.k]) : v; q.x = v; L.took(q.k, q.at, v); RM.Notes.set(notes, picks, q.k, keep); return true; });
      if (got.length) { noteChanges(key); kept.save(); if (ev && evKey() === key) { if (started && !inUse()) draw(); else { waiting = true; tell(); } } }
      return got;
    },
  });
  const now = new Date(), CUR = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const seasonLabel = (y) => `${y}–${String(y + 1).slice(2)}`;
  const toast = (m) => window.SS?.toast?.(m);
  const fmt1 = (v) => (v == null || Number.isNaN(v) ? "—" : (Math.round(v * 10) / 10).toFixed(1));
  const day = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");
  const ICO = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    star: ICO('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    refresh: ICO('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    note: ICO('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    link: ICO('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    ext: ICO('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    x: ICO('<path d="M18 6 6 18M6 6l12 12"/>'),
    check: ICO('<path d="M20 6 9 17l-5-5"/>'),
    up: ICO('<path d="m6 15 6-6 6 6"/>'), down: ICO('<path d="m6 9 6 6 6-6"/>'),
  };

  /* ---------------- Tabs on the Match tools page ---------------- */
  let tabs = $$(".mt-tab"); const panels = { calc: $("#mt-calc"), time: $("#mt-time"), day: $("#mt-day"), scout: $("#mt-scout"), sheet: $("#mt-sheet"), port: $("#mt-port"), bot: $("#mt-bot") };
  const HASH = { time: "#timer", day: "#day", scout: "#scout", sheet: "#sheets", port: "#portfolio", bot: "#robot" };
  let started = false;
  /* The Event day page (event-day.js) shows the event that's open here. It hears "scout:event" whenever that changes. */
  const tell = () => document.dispatchEvent(new CustomEvent("scout:event"));
  const EventScout = window.EventScout = {
    off: false, busy: false, error: "", get event() { return ev; }, get team() { return team; },
    last: () => (S.last ? { y: S.last.season, ev: S.last.code, name: ev && ev.code === S.last.code ? ev.name : S.last.name || "" } : null), begin() { if (!started && !this.off) { started = true; this.busy = true; start(); } }, open: (season, code) => { started = true; return open(season, code); }, refresh: () => refresh(), leave() { S.last = null; save(); picker(); },
    brief: (m) => briefOf(m), sheets: (n) => mySheets(n), label: (m) => matchLabel(m),
    showTeam(n) { S.view = "teams"; setTab("scout"); draw(); teamDialog(n); }, showBrief() { S.view = "brief"; S.briefMatch = ""; setTab("scout"); draw(); $(".mt-tabs")?.scrollIntoView({ block: "start" }); },
  };
  function setTab(t, push = true) {
    if (!panels[t]) t = "calc";
    tabs.forEach((b) => { const on = b.dataset.mt === t; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    for (const [k, p] of Object.entries(panels)) if (p) p.hidden = k !== t;
    if (push) history.replaceState(null, "", location.pathname + location.search + (HASH[t] || ""));
    document.dispatchEvent(new CustomEvent("mt:tab", { detail: t }));
    if (t === "scout" && !started) { started = true; start(); }
  }
  tabs.forEach((b) => b.addEventListener("click", () => setTab(b.dataset.mt)));
  $(".mt-tabs")?.addEventListener("keydown", (e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; const i = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true"); const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); setTab(n.dataset.mt); });
  document.addEventListener("ss:ready", (e) => {
    const c = e.detail; if (!c) return;
    if (window.SS?.controls?.(c).scouting === false) {
      for (const k of ["scout", "sheet"]) { $(`#mt-tab-${k}`)?.remove(); panels[k]?.remove(); delete panels[k]; } tabs = $$(".mt-tabs .mt-tab");
      EventScout.off = true; tell(); if (!/^#(portfolio|robot|timer|day)/.test(location.hash)) setTab("calc", false);
    }
  });
  const fromHash = () => { const h = location.hash, t = /^#timer/.test(h) ? "time" : /^#day/.test(h) ? "day" : /^#scout/.test(h) ? "scout" : /^#(sheets|planner)/.test(h) ? "sheet" : /^#portfolio/.test(h) ? "port" : /^#robot/.test(h) ? "bot" : ""; if (t) setTab(t, false); };
  fromHash(); addEventListener("hashchange", fromHash);

  /* ---------------- Data from FTCScout ---------------- */
  /** Venue Wi-Fi can hang without ever failing, so give up after a while. */
  async function ask(url, opts = {}, secs = 15) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), secs * 1000);
    try { const r = await fetch(url, { ...opts, signal: c.signal }); if (!r.ok) throw new Error(`FTCScout answered ${r.status}`); return await r.json(); }
    catch (e) { throw c.signal.aborted ? new Error("FTCScout is taking too long to answer. Check the internet connection and try again.") : e instanceof TypeError ? new Error("Couldn't reach FTCScout. Check the internet connection and try again.") : e; } finally { clearTimeout(t); }
  }
  async function gql(query) {
    const j = await ask(`${API}/graphql`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
    if (j.errors?.length) throw new Error(j.errors[0].message);
    return j.data;
  }
  let team = 27254;
  async function ourEvents() {
    const d = await gql(`{ teamByNumber(number:${team}) { a: events(season:${CUR}) { eventCode event { name start end } } b: events(season:${CUR - 1}) { eventCode event { name start end } } } }`);
    const t = d?.teamByNumber; if (!t) return [];
    return [...(t.a || []).map((e) => ({ ...e, season: CUR })), ...(t.b || []).map((e) => ({ ...e, season: CUR - 1 }))].sort((x, y) => String(y.event.start).localeCompare(String(x.event.start)));
  }
  async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); } })); return out; }
  async function loadEvent(season, code) {
    if (!/^[A-Za-z0-9]{2,20}$/.test(code)) throw new Error("Event codes are letters and numbers, like USPACOQ1.");
    const stats = `... on TeamEventStats${season} { rank rp tb1 tb2 wins losses ties qualMatchesPlayed opr { totalPointsNp autoPoints dcPoints } avg { totalPointsNp } max { totalPointsNp } }`;
    const d = await gql(`{ eventByCode(season:${season}, code:"${code.toUpperCase()}") { name code start end location { venue city state } teams { teamNumber team { name } stats { ${stats} } }
      matches { matchNum tournamentLevel series scheduledStartTime teams { teamNumber alliance } scores { ... on MatchScores${season} { red { totalPoints } blue { totalPoints } } } } } }`);
    const ev = d?.eventByCode;
    if (!ev) throw new Error(`FTCScout has no event ${code.toUpperCase()} in the ${seasonLabel(season)} season. Check the code on ftcscout.org.`);
    const teams = (ev.teams || []).filter((t) => t?.teamNumber).map((t) => ({
      n: t.teamNumber, name: t.team?.name || "", rank: t.stats?.rank ?? null, rp: t.stats?.rp ?? null, tb1: t.stats?.tb1 ?? null, tb2: t.stats?.tb2 ?? null, w: t.stats?.wins ?? null, l: t.stats?.losses ?? null, t: t.stats?.ties ?? null, played: t.stats?.qualMatchesPlayed ?? 0,
      opr: t.stats?.opr?.totalPointsNp ?? null, auto: t.stats?.opr?.autoPoints ?? null, dc: t.stats?.opr?.dcPoints ?? null, avg: t.stats?.avg?.totalPointsNp ?? null, max: t.stats?.max?.totalPointsNp ?? null, src: t.stats ? "event" : null,
    }));
    // Teams without results here yet: use their best numbers from the season so far
    const missing = teams.filter((t) => t.opr == null);
    await pool(missing, 8, async (t) => {
      const q = await ask(`${API}/rest/v1/teams/${t.n}/quick-stats?season=${season}`, {}, 8);
      if (q?.tot) { t.opr = q.tot.value ?? null; t.auto = q.auto?.value ?? null; t.dc = (q.dc?.value ?? 0) + (q.eg?.value ?? 0); t.src = "season"; }
    });
    const matches = (ev.matches || []).map((m) => ({
      n: m.matchNum, level: m.tournamentLevel, series: m.series, time: m.scheduledStartTime,
      red: (m.teams || []).filter((x) => x.alliance === "Red").map((x) => x.teamNumber), blue: (m.teams || []).filter((x) => x.alliance === "Blue").map((x) => x.teamNumber),
      rs: m.scores?.red?.totalPoints ?? null, bs: m.scores?.blue?.totalPoints ?? null,
    })).sort((a, b) => (a.level === b.level ? (a.series || 0) - (b.series || 0) || a.n - b.n : a.level === "Quals" ? -1 : 1));
    return { season, code: ev.code, name: ev.name, start: ev.start, end: ev.end, where: [ev.location?.venue, ev.location?.city, ev.location?.state].filter(Boolean).join(", "), teams, matches, fetched: Date.now() };
  }

  /* ---------------- Notes on this device ---------------- */
  let ev = null, refreshTimer = 0, asked = 0, waiting = false; // asked: counts requests, so a slow answer to an old one is ignored
  const evKey = () => `${ev.season}:${ev.code}`;
  const notesFor = (n) => ((S.notes[evKey()] ||= {})[n] ||= {});
  const hasNotes = (n) => { const x = S.notes[evKey()]?.[n]; return !!x && Object.values(x).some((v) => (Array.isArray(v) ? v.length : v)); };
  const mySheets = (n) => window.ScoutSheets?.summary(ev.season, ev.code, n) || null; // scouting sheets saved for this team at this event
  const pickState = (n) => (S.picks[evKey()] || {})[n] || "";

  /* ---------------- Rendering ---------------- */
  async function start() {
    try { const c = await window.SS?.loadContent?.(); if (c?.team?.number) team = Number(c.team.number); } catch {}
    const shared = location.hash.match(/^#scout-notes=([\w-]+)$/);
    if (shared) await importNotes(shared[1]);
    if (S.last) open(S.last.season, S.last.code, true); else picker();
  }
  // A notes link opened while this page is already open
  addEventListener("hashchange", async () => { const m = started && location.hash.match(/^#scout-notes=([\w-]+)$/); if (m && (await importNotes(m[1]))) open(S.last.season, S.last.code); });
  async function picker(err = "") {
    clearInterval(refreshTimer); asked++; ev = null; EventScout.busy = false; EventScout.error = err; tell();
    host.innerHTML = `
      <div class="sc-card sc-pick">
        <h2>Pick an event</h2>
        <p class="muted">Scout any FTC event: every team's stats from FTCScout, your own notes, the match schedule, and a pick list for alliance selection.</p>
        <div class="sc-ours" data-ours><span class="muted">Loading Steel Surge's events…</span></div>
        <form class="sc-code" data-form>
          <label class="field"><span>Event code</span><input class="input" name="code" placeholder="e.g. USPACOQ1" autocapitalize="characters" autocomplete="off" required></label>
          <label class="field"><span>Season</span><select class="input select" name="season">${[CUR, CUR - 1].map((y) => `<option value="${y}">${seasonLabel(y)}</option>`).join("")}</select></label>
          <button class="btn primary" type="submit">Load event</button>
        </form>
        <p class="sc-err" aria-live="polite">${esc(err)}</p>
        <p class="fine">Find codes on <a href="https://ftcscout.org/events" target="_blank" rel="noopener">ftcscout.org/events</a>. Stats come from FTCScout; notes are saved on this device, and shared only if you join a team room or send them.</p>
      </div>`;
    $("[data-form]", host).addEventListener("submit", (e) => { e.preventDefault(); const f = new FormData(e.target); open(Number(f.get("season")), String(f.get("code")).trim()); });
    try {
      const list = await ourEvents(), box = $("[data-ours]", host); if (!box) return;
      box.innerHTML = list.length ? `<span class="sc-label">Steel Surge's events</span><div class="sc-chips">${list.map((e) => `<button type="button" class="chip" data-ev="${e.season}:${esc(e.eventCode)}"><b>${esc(e.event.name)}</b><small>${day(e.event.start)} · ${seasonLabel(e.season)}</small></button>`).join("")}</div>` : `<span class="muted">No Steel Surge events on FTCScout yet. Type any event code below.</span>`;
      $$("[data-ev]", box).forEach((b) => b.addEventListener("click", () => { const [y, c] = b.dataset.ev.split(":"); open(Number(y), c); }));
    } catch { const box = $("[data-ours]", host); if (box) box.innerHTML = `<span class="muted">Couldn't reach FTCScout for the team's events. You can still type a code.</span>`; }
  }
  /** What someone typed for an event: "uspacoq1", "USPA COQ1", or a whole FTCScout or FIRST event link. */
  function readCode(text) {
    const t = String(text || "").trim(), link = t.match(/(?:ftcscout\.org\/events|firstinspires\.org)\/(20\d\d)\/([a-z0-9]+)/i);
    return link ? { code: link[2].toUpperCase(), year: +link[1] } : { code: t.toUpperCase().replace(/[^A-Z0-9]/g, ""), year: 0 };
  }
  async function open(season, code, quiet = false) {
    const typed = readCode(code); code = typed.code; season = typed.year || season; if (!code) return picker("Type an event code, like USPACOQ1.");
    const mine = ++asked; clearInterval(refreshTimer); ev = null; EventScout.busy = true; EventScout.error = ""; tell();
    host.innerHTML = `<div class="sc-card sc-loading"><span class="sc-spin"></span> Loading ${esc(code.toUpperCase())} from FTCScout…</div>`;
    const cacheKey = `ss-scout-cache:${season}:${code.toUpperCase()}`;
    let cached = null; try { cached = JSON.parse(localStorage.getItem(cacheKey)); if (!Array.isArray(cached?.teams) || !Array.isArray(cached.matches) || !cached.code) cached = null; } catch {}
    if (cached) { ev = cached; ev.offline = false; ev.checking = true; ready(); } // show the saved copy right away, and swap in the new numbers when they come
    try {
      const got = await loadEvent(season, code); if (mine !== asked) return; ev = got;
      try { localStorage.setItem(cacheKey, JSON.stringify(ev)); } catch {}
    } catch (e) {
      if (mine !== asked) return;
      if (cached) { ev.offline = true; ev.checking = false; }
      else { if (quiet && /has no event/.test(e.message)) S.last = null; save(); return picker(e.message || "Couldn't load that event."); }
    }
    if (cached && inUse()) { waiting = true; tell(); $("[data-src]", host)?.replaceChildren(...srcLine()); } else ready();
    clearInterval(refreshTimer);
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; // the date here, not in London
    if (ev.start && ev.start <= today && today <= (ev.end || ev.start)) refreshTimer = setInterval(() => { if (!document.hidden) refresh(true); }, 180000);
  }
  function ready() {
    if (S.capsFor !== evKey()) { S.capsFor = evKey(); S.captains = window.PitModel?.size(ev.teams.length) || 4; } // how many alliances an event this size has
    S.last = { season: ev.season, code: ev.code, name: ev.name }; save();
    draw();
  }
  async function refresh(quiet = false) {
    if (!ev) return; const mine = asked;
    try {
      const fresh = await loadEvent(ev.season, ev.code); if (mine !== asked) return; ev = fresh; try { localStorage.setItem(`ss-scout-cache:${ev.season}:${ev.code}`, JSON.stringify(ev)); } catch {}
      if (inUse()) { waiting = true; tell(); } else draw(); if (!quiet) toast("Updated from FTCScout");
    } catch { if (!quiet && mine === asked) toast("Couldn't reach FTCScout. Showing the saved copy."); }
  }

  /** Is someone reading a team's card or typing here? Then new numbers wait, so nothing they're doing disappears. */
  const inUse = () => { const f = document.activeElement; return !!$("[data-dialog]", host)?.open || (host.contains(f) && f.matches("input:not([type=checkbox]), textarea, select")); };
  const catchUp = () => setTimeout(() => { if (waiting && ev && !inUse()) draw(); }, 0);
  host.addEventListener("focusout", catchUp);
  const srcLine = () => (ev.offline || ev.checking ? [`${ev.offline ? "Offline: " : "Checking FTCScout for new results. "}showing the copy saved ${new Date(ev.fetched).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. `] : []);
  function draw() {
    waiting = false; EventScout.busy = false; tell();
    const ours = ev.teams.some((t) => t.n === team), seasonSrc = ev.teams.some((t) => t.src === "season"), anyEvent = ev.teams.some((t) => t.src === "event");
    host.innerHTML = `
      <div class="sc-card sc-head">
        <div><span class="eyebrow">${seasonLabel(ev.season)} · ${esc(ev.code)}</span><h2>${esc(ev.name)}</h2>
          <p class="muted">${[ev.start ? `${day(ev.start)}${ev.end && ev.end !== ev.start ? `–${day(ev.end)}` : ""}` : "", ev.where, `${ev.teams.length} teams`].filter(Boolean).map(esc).join(" · ")}</p></div>
        <div class="sc-head-actions">
          <button type="button" class="btn sm" data-refresh>${I.refresh} Refresh</button>
          <button type="button" class="btn ghost sm" data-change>Change event</button>
        </div>
        <p class="sc-src"><span data-src>${srcLine().join("")}</span>${anyEvent ? "Stats are from matches at this event" : "No matches played here yet, so stats are each team's best from the season so far"}${anyEvent && seasonSrc ? " (teams marked · haven't played here yet, so their season numbers are shown)" : ""}. Data from <a href="https://ftcscout.org/events/${ev.season}/${esc(ev.code)}" target="_blank" rel="noopener">FTCScout</a>.</p>
      </div>
      <div class="sc-views" role="tablist" aria-label="Scouting views">${[["teams", "Teams"], ...(ours ? [["brief", "Next match"]] : []), ["matches", ours ? "Our matches" : "Matches"], ["proj", "Projection"], ["alli", "Alliances"], ["picks", "Pick list"], ["share", "Share notes"]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${S.view === k}" data-view="${k}">${l}</button>`).join("")}</div>
      <div class="sc-body" data-body></div>
      <dialog class="sc-dialog" data-dialog></dialog>`;
    $("[data-refresh]", host).addEventListener("click", () => refresh());
    $("[data-change]", host).addEventListener("click", () => { S.last = null; save(); picker(); });
    $$("[data-view]", host).forEach((b) => b.addEventListener("click", () => { S.view = b.dataset.view; save(); draw(); }));
    ({ teams: viewTeams, brief: ours ? viewBrief : viewTeams, matches: viewMatches, proj: viewProjection, alli: viewAlliances, picks: viewPicks, share: viewShare }[S.view] || viewTeams)();
  }

  /* ---- Teams ---- */
  const COLS = [["n", "Team"], ["rank", "Rank"], ["rec", "W-L-T"], ["opr", "OPR"], ["auto", "Auto"], ["dc", "TeleOp"], ["low", "Low"], ["cons", "Steady"], ["max", "Best"]];
  const find = { q: "", noted: false }; // the search stays while notes are added
  function viewTeams() {
    const body = $("[data-body]", host);
    body.innerHTML = `
      <div class="sc-tools"><input class="input" type="search" placeholder="Search team number or name" data-q value="${esc(find.q)}" aria-label="Search teams"><label class="sc-check"><input type="checkbox" data-noted${find.noted ? " checked" : ""}> Only teams I've noted</label></div>
      <div class="sc-table-wrap"><table class="sc-table"><thead><tr>${COLS.map(([k, l]) => `<th scope="col"><button type="button" data-sort="${k}" class="${S.sort[0] === k ? "on" : ""}">${l}${S.sort[0] === k ? (S.sort[1] > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("")}<th scope="col"><span class="sr-only">Notes</span></th></tr></thead><tbody data-rows></tbody></table></div>
      <p class="fine">OPR estimates how many points a team adds to its alliance per match (penalties left out). <b>Low</b> and <b>Steady</b> show how much a team's matches swing: each match is estimated as their alliance's score minus their partners' OPR. Tap a team to add notes.</p>`;
    const rows = () => {
      const q = (find.q = $("[data-q]", body).value).trim().toLowerCase(), noted = (find.noted = $("[data-noted]", body).checked), [k, dir] = S.sort;
      const val = (t) => (k === "n" ? t.n : k === "rank" ? (t.rank ?? 9999) : k === "rec" ? (t.w ?? -1) * 100 - (t.l ?? 0) : k === "low" ? (consOf(t.n)?.low ?? -9999) : k === "cons" ? (consOf(t.n)?.score ?? -9999) : t[k] ?? -9999);
      const list = ev.teams.filter((t) => (!q || String(t.n).includes(q) || t.name.toLowerCase().includes(q)) && (!noted || hasNotes(t.n)))
        .sort((a, b) => (val(a) - val(b)) * dir || a.n - b.n);
      $("[data-rows]", body).innerHTML = list.map((t) => {
        const nt = S.notes[evKey()]?.[t.n] || {}, ps = pickState(t.n);
        return `<tr class="${t.n === team ? "us" : ""} ${ps}" data-team="${t.n}" tabindex="0">
          <th scope="row"><b>${t.n}</b><small>${esc(t.name)}</small></th>
          <td>${t.rank ?? "—"}</td><td>${t.w != null ? `${t.w}-${t.l}-${t.t}` : "—"}</td>
          <td class="num strong">${fmt1(t.opr)}${t.src === "season" && ev.teams.some((x) => x.src === "event") ? '<i title="Season numbers">·</i>' : ""}</td><td class="num">${fmt1(t.auto)}</td><td class="num">${fmt1(t.dc)}</td>${consCells(t.n)}<td class="num">${t.max ?? "—"}</td>
          <td class="sc-flags">${nt.want ? `<span class="want" title="Want as a partner">${I.star}</span>` : ""}${hasNotes(t.n) ? `<span title="Has notes">${I.note}</span>` : ""}</td></tr>`; }).join("") || `<tr><td colspan="9" class="sc-empty">No teams match.</td></tr>`;
      $$("[data-team]", body).forEach((tr) => { const go = () => teamDialog(Number(tr.dataset.team)); tr.addEventListener("click", go); tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); });
    };
    $("[data-q]", body).addEventListener("input", rows); $("[data-noted]", body).addEventListener("change", rows);
    $$("[data-sort]", body).forEach((b) => b.addEventListener("click", () => { const k = b.dataset.sort; S.sort = [k, S.sort[0] === k ? -S.sort[1] : k === "n" || k === "rank" ? 1 : -1]; save(); viewTeams(); }));
    rows();
  }

  /* ---- One team: stats + notes ---- */
  function teamDialog(n) {
    const t = ev.teams.find((x) => x.n === n); if (!t) return;
    const dlg = $("[data-dialog]", host), nt = notesFor(n), draft = dlg.open && dlg.dataset.n === String(n) ? { t: $("[data-mtext]", dlg)?.value || "", m: $("[data-mnum]", dlg)?.value } : null; // a match note that's half written stays when the card is drawn again
    dlg.dataset.n = n;
    const opt = (k, list) => list.map((o) => `<option${nt[k] === o ? " selected" : ""}>${esc(o)}</option>`).join("");
    const STR = ["Autonomous", "TeleOp scoring", "Endgame", "Driving", "Defense", "Consistency"];
    const mine = ev.matches.filter((m) => m.red.includes(n) || m.blue.includes(n));
    dlg.innerHTML = `<form method="dialog" class="sc-dlg">
      <header><div><b class="sc-num">${n}</b><h3>${esc(t.name) || "Team " + n}</h3></div><button class="icon-btn" value="close" aria-label="Close">${I.x}</button></header>
      <div class="sc-stats">${[["Rank", t.rank ?? "—"], ["Record", t.w != null ? `${t.w}-${t.l}-${t.t}` : "—"], ["OPR", fmt1(t.opr)], ["Auto", fmt1(t.auto)], ["TeleOp", fmt1(t.dc)], ["Best", t.max ?? "—"]].map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join("")}</div>
      ${(() => { const c = consOf(n); return c ? `<div class="sc-cons"><div class="sc-cons-head"><span class="sc-label">Match by match (estimated)</span>${c.score != null ? `<span class="sc-steady ${steadyTone(c.score)}">${steadyLabel(c.score)} · ${c.score}</span>` : `<span class="muted">Needs 3 matches for a rating</span>`}</div>${sparkline(c)}<p class="fine">Low ${fmt1(c.low)} · Average ${fmt1(c.mean)} · High ${fmt1(c.high)} over ${c.n} match${c.n === 1 ? "" : "es"}. Each point is their alliance's score minus their partners' OPR.</p></div>` : ""; })()}
      ${mySheets(n) ? `<div class="sc-mine"><div><span class="sc-label">From your scouting sheets (${mySheets(n).n})</span>${mySheets(n).words.map((w) => `<p>${esc(w)}</p>`).join("")}</div>${mySheets(n).sketch ? window.AutoSketch.picture(ev.season, [mySheets(n).sketch], `Autonomous path for ${n}`) : ""}</div>` : ""}
      <p class="fine">${t.src === "season" ? "Season numbers (no matches here yet). " : ""}<a href="https://ftcscout.org/teams/${n}" target="_blank" rel="noopener">${I.ext} Full history on FTCScout</a></p>
      <div class="sc-flags-row">
        <button type="button" class="sc-toggle want ${nt.want ? "on" : ""}" data-flag="want" aria-pressed="${!!nt.want}">${I.star} Want as a partner</button>
        <button type="button" class="sc-toggle avoid ${nt.avoid ? "on" : ""}" data-flag="avoid" aria-pressed="${!!nt.avoid}">${I.x} Avoid</button>
      </div>
      <div class="sc-grid">
        <label class="field"><span>Drivetrain</span><select class="input select" data-k="drive"><option value="">—</option>${opt("drive", ["Mecanum", "Tank", "Swerve", "Other"])}</select></label>
        <label class="field"><span>Autonomous</span><select class="input select" data-k="auton"><option value="">—</option>${opt("auton", ["None", "Parks only", "Scores some", "Scores a lot"])}</select></label>
      </div>
      <div class="field"><span>Strong at</span><div class="sc-chips">${STR.map((x) => `<button type="button" class="chip ${(nt.strong || []).includes(x) ? "on" : ""}" data-strong="${x}" aria-pressed="${(nt.strong || []).includes(x)}">${x}</button>`).join("")}</div></div>
      <div class="field"><span>Reliability</span><div class="sc-rate" role="group" aria-label="Reliability from 1 to 5">${[1, 2, 3, 4, 5].map((r) => `<button type="button" data-rate="${r}" class="${(nt.rel || 0) >= r ? "on" : ""}" aria-label="${r} of 5">${I.star}</button>`).join("")}</div></div>
      <label class="field"><span>Pit notes</span><textarea class="textarea" rows="3" data-k="text" placeholder="Mechanisms, what they told you, anything to remember">${esc(nt.text || "")}</textarea></label>
      <div class="field"><span>Match notes</span><ul class="sc-mnotes">${(nt.matches || []).map((m, i) => `<li><b>${esc(m.m ? "Q" + m.m : "Note")}</b> ${esc(m.text)} <button type="button" class="icon-btn" data-del-m="${i}" aria-label="Delete note">${I.x}</button></li>`).join("")}</ul>
        <div class="sc-addm"><input class="input" type="number" min="1" placeholder="Match" data-mnum aria-label="Match number" value="${mine.find((m) => m.rs == null)?.n || ""}"><input class="input" placeholder="What did they do?" data-mtext aria-label="Match note"><button type="button" class="btn sm" data-addm>Add</button></div></div>
      ${mine.length ? `<details class="sc-their"><summary>${mine.length} match${mine.length === 1 ? "" : "es"} at this event</summary><div>${mine.map(matchRow).join("")}</div></details>` : ""}
    </form>`;
    if (draft?.t) { $("[data-mtext]", dlg).value = draft.t; $("[data-mnum]", dlg).value = draft.m; }
    const upd = () => { save(); waiting = true; }; // the page behind the card catches up when it closes
    $$("[data-k]", dlg).forEach((el) => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { nt[el.dataset.k] = el.value; upd(); }));
    $$("[data-flag]", dlg).forEach((b) => b.addEventListener("click", () => { const k = b.dataset.flag; nt[k] = !nt[k]; if (nt[k]) nt[k === "want" ? "avoid" : "want"] = false; save(); teamDialog(n); upd(); }));
    $$("[data-strong]", dlg).forEach((b) => b.addEventListener("click", () => { const x = b.dataset.strong; nt.strong = (nt.strong || []).includes(x) ? nt.strong.filter((y) => y !== x) : [...(nt.strong || []), x]; b.classList.toggle("on"); b.setAttribute("aria-pressed", String(b.classList.contains("on"))); upd(); }));
    $$("[data-rate]", dlg).forEach((b) => b.addEventListener("click", () => { const r = Number(b.dataset.rate); nt.rel = nt.rel === r ? 0 : r; $$("[data-rate]", dlg).forEach((x) => x.classList.toggle("on", Number(x.dataset.rate) <= nt.rel)); upd(); }));
    const addM = () => { const text = $("[data-mtext]", dlg).value.trim(); if (!text) return; (nt.matches ||= []).push({ m: Number($("[data-mnum]", dlg).value) || null, text, at: Date.now() }); $("[data-mtext]", dlg).value = ""; save(); teamDialog(n); upd(); setTimeout(() => $("[data-mtext]", $("[data-dialog]", host))?.focus(), 30); };
    $("[data-addm]", dlg).addEventListener("click", addM);
    $("[data-mtext]", dlg).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addM(); } });
    $$("[data-del-m]", dlg).forEach((b) => b.addEventListener("click", () => { nt.matches.splice(Number(b.dataset.delM), 1); save(); teamDialog(n); upd(); }));
    $$(".sc-their [data-team]", dlg).forEach((b) => b.addEventListener("click", () => teamDialog(Number(b.dataset.team))));
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
    dlg.onclose = () => { const i = $("[data-mtext]", dlg); if (i?.value.trim()) { (nt.matches ||= []).push({ m: Number($("[data-mnum]", dlg).value) || null, text: i.value.trim(), at: Date.now() }); i.value = ""; upd(); toast("Your match note was saved too."); } if (waiting) { const y = $(".sc-table-wrap", host)?.scrollLeft; draw(); const w = $(".sc-table-wrap", host); if (w && y) w.scrollLeft = y; $(`[data-body] [data-team="${n}"]`, host)?.focus({ preventScroll: true }); } };
    if (!dlg.open) dlg.showModal();
  }

  /* ---- Matches ---- */
  const oprOf = (n) => ev.teams.find((t) => t.n === n)?.opr ?? 0;

  /* ---------------- Consistency ----------------
     FTCScout only has alliance scores, so a team's share of each match is estimated as
     their alliance's score minus their partners' OPR. Steady (0–100) is high when those
     shares stay close to the team's average. */
  let consCache = null;
  const consAll = () => (consCache?.ev === ev ? consCache.map : (consCache = { ev, map: ScoutModel.consistency(ev.teams, ev.matches, oprOf) }).map);
  const consOf = (n) => consAll().get(n) || null;
  const steadyLabel = (v) => (v == null ? "" : v >= 75 ? "Steady" : v >= 50 ? "Some swings" : "Up and down");
  const steadyTone = (v) => (v == null ? "" : v >= 75 ? "ok" : v >= 50 ? "mid" : "low");
  const consCells = (n) => { const c = consOf(n); return `<td class="num">${c ? fmt1(c.low) : "—"}</td><td class="num">${c?.score != null ? `<span class="sc-steady ${steadyTone(c.score)}" title="${steadyLabel(c.score)} (${c.n} matches)">${c.score}</span>` : `<span class="muted" title="${c ? "Needs 3 matches" : "No matches yet"}">—</span>`}</td>`; };
  /** Small chart of a team's estimated score in each match, with its average as a dashed line. */
  function sparkline(c) {
    const W = 260, H = 56, P = 6, vals = c.list.map((x) => x.v), lo = Math.min(0, ...vals), hi = Math.max(...vals, lo + 1);
    const x = (i) => P + (vals.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (vals.length - 1)), y = (v) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
    const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const label = (q) => (q.m.level === "Quals" ? `Q${q.m.n}` : `Playoff ${q.m.series || q.m.n}`);
    return `<svg class="sc-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated score in each match: ${c.list.map((q) => `${label(q)} ${Math.round(q.v)}`).join(", ")}">
      <line x1="${P}" x2="${W - P}" y1="${y(c.mean).toFixed(1)}" y2="${y(c.mean).toFixed(1)}" class="avg"/><polyline points="${pts}"/>${vals.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"><title>${label(c.list[i])}: about ${Math.round(v)}</title></circle>`).join("")}</svg>`;
  }

  /* ---------------- Rank projection ----------------
     Starts from FTC's official standings (ranking score and tiebreakers from FTCScout),
     then plays the rest of the qualification matches 2,000 times. Each alliance scores its
     OPR total plus a random swing sized by how much its teams usually vary. Ranking points
     for a future match = what a win is worth at this event × win + the team's usual bonus
     ranking points per match. Both are measured from this event's results, so it follows
     each season's ranking rules without hard-coding them. */
  let projCache = null;
  function project(K) {
    if (projCache?.ev === ev && projCache.K === K) return projCache.res;
    const res = ScoutModel.project({ teams: ev.teams, matches: ev.matches, team, K, seed: ev.fetched || 1, oprOf, cons: consAll() });
    projCache = { ev, K, res };
    return res;
  }

  function viewProjection() {
    const body = $("[data-body]", host), K = S.captains, ours = ev.teams.some((t) => t.n === team);
    const quals = ev.matches.filter((m) => m.level === "Quals");
    if (!quals.length) { body.innerHTML = `<div class="sc-card sc-empty">The qualification schedule isn't posted yet, so there's nothing to project. It usually appears on FTCScout the morning of the event. Press Refresh then.</div>`; return; }
    const P = project(K), me = P.rows.find((r) => r.n === team), pc = (v) => `${Math.round(v * 100)}%`;
    const lab = (m) => `Q${m.n}`, list = (a) => a.map((n) => `<b class="${n === team ? "us" : ""}">${n}</b>`).join(" + ");
    const done = !P.left;
    body.innerHTML = `
      <div class="sc-card sc-proj-head">
        <div class="sc-proj-top">
          <div><span class="sc-label">${done ? "Qualifications are finished" : `${P.played} of ${P.total} qualification matches played`}</span>
            <h3>${ours && me ? (done ? `Steel Surge finished #${me.mid}` : `Steel Surge projects to finish about #${me.mid}`) : "Projected final rankings"}</h3>
            ${ours && me && !done ? `<p class="muted">Likely between #${me.lo} and #${me.hi}. Chance to be in the top ${K} (an alliance captain): <b>${pc(me.top)}</b>.</p>` : ""}</div>
          <label class="sc-captains"><span>Alliance captains</span><select class="input select" data-k>${[2, 4, 6, 8].map((k) => `<option value="${k}"${k === K ? " selected" : ""}>Top ${k}</option>`).join("")}</select></label>
        </div>
        ${!done && ours && P.keys.length ? `<div class="sc-keys"><span class="sc-label">Our matches that matter most</span>${P.keys.map((k) => `
          <div class="sc-key"><b class="sc-key-m">${lab(k.m)}</b><div><p>${list(k.m.red.includes(team) ? k.m.red : k.m.blue)} <span class="muted">vs</span> ${list(k.m.red.includes(team) ? k.m.blue : k.m.red)}</p>
            <small>Win chance <b>${pc(k.pWin)}</b>${k.ifWin != null && k.ifLoss != null ? ` · Top ${K} chance: ${pc(k.ifWin)} if we win, ${pc(k.ifLoss)} if we lose` : ""}</small></div>
            <span class="sc-swing" title="How much this match moves our captain chance">${k.swing > 0.005 ? `±${Math.round(k.swing * 100)}` : "—"}</span></div>`).join("")}</div>` : ""}
      </div>
      <div class="sc-table-wrap"><table class="sc-table sc-proj"><thead><tr><th scope="col"><span>Team</span></th><th scope="col"><span>Now</span></th><th scope="col"><span>${done ? "Final" : "Projected"}</span></th><th scope="col"><span>Likely range</span></th><th scope="col"><span>Top ${K}</span></th></tr></thead>
        <tbody>${P.rows.map((r) => `<tr class="${r.n === team ? "us" : ""}" data-team="${r.n}" tabindex="0"><th scope="row"><b>${r.n}</b><small>${esc(r.name)}</small></th>
          <td>${r.cur.g ? `${r.cur.w}-${r.cur.l}-${r.cur.t}${r.cur.rank ? ` <small>#${r.cur.rank}</small>` : ""}` : "—"}</td>${!P.left && !r.cur.g ? `<td class="num muted">Didn't play</td><td class="num">—</td>` : `<td class="num strong">#${r.mid}</td><td class="num">${r.lo === r.hi ? `#${r.lo}` : `#${r.lo}–${r.hi}`}</td>`}
          <td><div class="sc-bar" role="img" aria-label="${pc(r.top)}"><i style="width:${Math.round(r.top * 100)}%"></i><span>${pc(r.top)}</span></div></td></tr>`).join("")}</tbody></table></div>
      <p class="fine">An estimate, not a promise. ${done ? "" : `It plays the remaining ${P.left} matches 2,000 times using each team's OPR and how much their scores usually swing. `}${P.official ? `It starts from FTC's official ranking score and tiebreakers. At this event, winning a match has been worth about ${P.winRP.toFixed(1)} more ranking points than losing (the win plus the bonuses winners tend to earn), and each team keeps earning its usual extra ranking points.` : "No official rankings yet, so it counts 2 points for a win and 1 for a tie."} Robot breakdowns and surrogate matches aren't modeled.</p>`;
    $("[data-k]", body).addEventListener("change", (e) => { S.captains = Number(e.target.value); save(); viewProjection(); });
    $$("[data-team]", body).forEach((r) => { r.addEventListener("click", () => teamDialog(Number(r.dataset.team))); r.addEventListener("keydown", (e) => { if (e.key === "Enter") teamDialog(Number(r.dataset.team)); }); });
  }
  function matchRow(m) {
    const side = (list, score, color) => `<div class="sc-al ${color}">${list.map((n) => `<button type="button" class="sc-tm${n === team ? " us" : ""}" data-team="${n}"><b>${n}</b><small>${fmt1(oprOf(n))}</small></button>`).join("")}<span class="sc-score">${score ?? `~${Math.round(list.reduce((s, n) => s + oprOf(n), 0))}`}</span></div>`;
    const done = m.rs != null, rWin = done && m.rs > m.bs, bWin = done && m.bs > m.rs;
    const label = m.level === "Quals" ? `Q${m.n}` : `${m.level === "DoubleElim" || m.level === "Playoffs" ? "Playoff" : m.level} ${m.series || m.n}`;
    const time = m.time ? new Date(m.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
    return `<div class="sc-match ${done ? "done" : ""}"><div class="sc-mlabel"><b>${label}</b><small>${done ? "Final" : time || "Scheduled"}</small></div>${side(m.red, m.rs, `red${rWin ? " win" : ""}`)}${side(m.blue, m.bs, `blue${bWin ? " win" : ""}`)}</div>`;
  }
  function viewMatches() {
    const body = $("[data-body]", host), ours = ev.teams.some((t) => t.n === team);
    const list = ev.matches.filter((m) => !S.onlyOurs || !ours || m.red.includes(team) || m.blue.includes(team));
    body.innerHTML = `
      <div class="sc-tools">${ours ? `<label class="sc-check"><input type="checkbox" data-only ${S.onlyOurs ? "checked" : ""}> Only Steel Surge's matches</label>` : `<span class="muted">Steel Surge isn't at this event.</span>`}<span class="sc-legend">Numbers under teams are OPR. Before a match, “~” is the predicted score (the alliance's OPRs added up).</span></div>
      ${list.length ? `<div class="sc-matches">${list.map(matchRow).join("")}</div>` : `<div class="sc-card sc-empty">The match schedule isn't posted yet. It usually appears on FTCScout the morning of the event. Press Refresh then.</div>`}`;
    $("[data-only]", body)?.addEventListener("change", (e) => { S.onlyOurs = e.target.checked; save(); viewMatches(); });
    $$("[data-team]", body).forEach((b) => b.addEventListener("click", () => teamDialog(Number(b.dataset.team))));
  }

  /* ---- Next-match briefing ----
     One screen for queueing: who's with us and against us, what they're good at (stats and
     the team's notes), the predicted score and win chance, and plain-language callouts. */
  const matchLabel = (m) => (m.level === "Quals" ? `Q${m.n}` : `${m.level === "DoubleElim" || m.level === "Playoffs" ? "Playoff" : m.level} ${m.series || m.n}`);
  const matchKey = (m) => `${m.level}-${m.n}-${m.series || 0}`;
  /** Everything the briefing says about one of our matches (also used by the Event day page). */
  function briefOf(m) {
    const tOf = (n) => ev.teams.find((t) => t.n === n) || { n, name: "", opr: 0 };
    const noteOf = (n) => S.notes[evKey()]?.[n] || {};
    const usRed = m.red.includes(team), our = usRed ? m.red : m.blue, opp = usRed ? m.blue : m.red, partners = our.filter((n) => n !== team);
    const cons = consAll(), A = ScoutModel.alliance(our, oprOf, cons), B = ScoutModel.alliance(opp, oprOf, cons), pWin = ScoutModel.winChance(A, B);
    const sum = (side, k) => side.reduce((s, n) => s + (tOf(n)[k] ?? 0), 0), pc = (v) => `${Math.round(v * 100)}%`;
    // Callouts, most useful first
    const tips = [];
    tips.push(pWin >= 0.65 ? ["good", `We're favored: about a ${pc(pWin)} chance to win, predicted ${Math.round(A.mean)} to ${Math.round(B.mean)}.`] : pWin <= 0.35 ? ["bad", `They're favored: about a ${pc(pWin)} chance for us, predicted ${Math.round(A.mean)} to ${Math.round(B.mean)}. A clean match and no penalties matter most.`] : ["mid", `Close match: about ${pc(pWin)} for us, predicted ${Math.round(A.mean)} to ${Math.round(B.mean)}. Endgame and penalties could decide it.`]);
    const dAuto = sum(our, "auto") - sum(opp, "auto"), dTele = sum(our, "dc") - sum(opp, "dc");
    if (Math.abs(dAuto) >= 5) tips.push(dAuto > 0 ? ["good", `We should lead after autonomous by about ${Math.round(dAuto)} points.`] : ["mid", `Their autonomous outscores ours by about ${Math.round(-dAuto)} points. Plan to win it back in TeleOp.`]);
    if (Math.abs(dTele) >= 8) tips.push(dTele > 0 ? ["good", `Our alliance is stronger in TeleOp by about ${Math.round(dTele)} points.`] : ["mid", `Their TeleOp is about ${Math.round(-dTele)} points stronger. Fast, clean cycles matter.`]);
    const threat = opp.map(tOf).sort((a, b) => (b.opr || 0) - (a.opr || 0))[0];
    if (threat && (threat.opr || 0) > 0 && (threat.opr || 0) >= 0.6 * B.mean && opp.length > 1) tips.push(["mid", `Watch ${threat.n}${threat.name ? ` (${threat.name})` : ""}: they score most of their alliance's points (OPR ${fmt1(threat.opr)}).`]);
    for (const n of partners) {
      const t = tOf(n), nt = noteOf(n), au = nt.auton, c = cons.get(n);
      if (au === "None" || au === "Parks only" || (!au && (t.auto ?? 0) < 3)) tips.push(["mid", `Our partner ${n} has ${au === "Parks only" ? "only a parking" : "little or no"} autonomous. Run our best autonomous and leave them room.`]);
      else if (au === "Scores a lot" || (t.auto ?? 0) >= 15) tips.push(["info", `Our partner ${n} has a strong autonomous. Agree before queueing who runs which path so you don't collide.`]);
      if (nt.avoid) tips.push(["bad", `You marked ${n} “Avoid” in your notes. Check your notes on them before the match.`]);
      if (c?.score != null && c.score < 50) tips.push(["mid", `Our partner ${n} swings a lot from match to match (low ${fmt1(c.low)}, high ${fmt1(c.high)}). Don't count on their average.`]);
    }
    for (const n of partners) { const s = mySheets(n); if (s?.autoWorked != null && s.autoSeen > 1 && s.autoWorked <= 0.5) tips.push(["mid", `Your scouts saw ${n}'s autonomous fully work only ${Math.round(s.autoWorked * s.autoSeen)} of ${s.autoSeen} times.`]); }
    for (const n of opp) {
      const nt = noteOf(n), s = mySheets(n);
      if (s?.n > 1) tips.push(["info", `Your scouts counted about ${Math.round(s.total)} points a match for ${n}${s.defense >= 3 ? ", and they play strong defense" : ""}.`]);
      if ((nt.strong || []).includes("Defense")) tips.push(["mid", `${n} plays defense (from your notes). Plan an escape route.`]);
      const c = cons.get(n); if (c?.score != null && c.score < 45) tips.push(["info", `${n} is up and down (low ${fmt1(c.low)}, high ${fmt1(c.high)}): they could have an off match, or a great one.`]);
    }
    const k = m.level === "Quals" ? project(S.captains).keys.find((x) => matchKey(x.m) === matchKey(m)) : null;
    if (k && k.ifWin != null && k.ifLoss != null && k.ifWin - k.ifLoss >= 0.08) tips.push(["info", `This one matters: our chance to be a top-${S.captains} captain is about ${pc(k.ifWin)} if we win and ${pc(k.ifLoss)} if we lose.`]);
    return { tOf, noteOf, cons, usRed, our, opp, partners, A, B, pWin, tips };
  }
  function viewBrief() {
    const body = $("[data-body]", host);
    const mine = ev.matches.filter((m) => m.red.includes(team) || m.blue.includes(team));
    const upcoming = mine.filter((m) => m.rs == null || m.bs == null);
    if (!mine.length) { body.innerHTML = `<div class="sc-card sc-empty">Our match schedule isn't posted yet. It usually appears on FTCScout the morning of the event. Press Refresh then.</div>`; return; }
    if (!upcoming.length) { body.innerHTML = `<div class="sc-card sc-empty">All of Steel Surge's matches here have been played. See <b>Our matches</b> for results, or <b>Pick list</b> for alliance selection.</div>`; return; }
    const m = upcoming.find((x) => matchKey(x) === S.briefMatch) || upcoming[0];
    const { tOf, noteOf, cons, usRed, our, opp, A, B, pWin, tips } = briefOf(m), pc = (v) => `${Math.round(v * 100)}%`;
    // When
    let when = "";
    if (m.time) { const t = new Date(m.time), mins = Math.round((t - Date.now()) / 60000); when = `${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${mins > 0 && mins < 600 ? ` · in about ${mins < 60 ? `${mins} min` : `${Math.round(mins / 6) / 10} h`}` : mins <= 0 && mins > -90 ? " · scheduled now (events often run late)" : ""}`; }
    // Team cards
    const card = (n, side) => {
      const t = tOf(n), nt = noteOf(n), c = cons.get(n);
      const chips = [nt.drive, nt.auton && `Auto: ${nt.auton}`, ...(nt.strong || [])].filter(Boolean);
      return `<button type="button" class="sc-bteam ${side}${n === team ? " us" : ""}" data-team="${n}">
        <span class="sc-bteam-top"><b>${n}</b>${n === team ? '<i class="tag ok">Us</i>' : ""}${nt.want ? `<i class="sc-want" title="Want as a partner">${I.star}</i>` : ""}${nt.avoid ? '<i class="tag" title="Marked Avoid">Avoid</i>' : ""}</span>
        <small class="sc-bname">${esc(t.name) || "Team " + n}</small>
        <span class="sc-bstats"><span><em>Rank</em>${t.rank ?? "—"}</span><span><em>OPR</em>${fmt1(t.opr)}</span><span><em>Auto</em>${fmt1(t.auto)}</span><span><em>TeleOp</em>${fmt1(t.dc)}</span><span><em>Steady</em>${c?.score ?? "—"}</span></span>
        ${chips.length || nt.rel ? `<span class="sc-bnotes">${chips.map((x) => `<i>${esc(x)}</i>`).join("")}${nt.rel ? `<i>${"★".repeat(nt.rel)}</i>` : ""}</span>` : `<span class="sc-bnotes muted">No notes yet. Tap to add.</span>`}
      </button>`;
    };
    const ourColor = usRed ? "red" : "blue", oppColor = usRed ? "blue" : "red";
    body.innerHTML = `
      <div class="sc-card sc-brief-head">
        <div><span class="sc-label">Next match</span><h3>${matchLabel(m)} <span class="muted">· ${usRed ? "Red" : "Blue"} alliance</span></h3>${when ? `<p class="muted">${esc(when)}</p>` : ""}</div>
        ${upcoming.length > 1 ? `<label class="sc-captains"><span>Brief for</span><select class="input select" data-pick-match>${upcoming.slice(0, 12).map((x) => `<option value="${matchKey(x)}"${x === m ? " selected" : ""}>${matchLabel(x)}${x.time ? ` · ${new Date(x.time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}</option>`).join("")}</select></label>` : ""}
        <div class="sc-odds" role="img" aria-label="Win chance ${pc(pWin)}"><div class="sc-odds-bar"><i class="${ourColor}" style="width:${Math.round(pWin * 100)}%"></i><i class="${oppColor}"></i></div><span><b>${pc(pWin)}</b> win chance</span><span class="muted">Predicted ${Math.round(A.mean)} – ${Math.round(B.mean)}</span></div>
      </div>
      <div class="sc-card sc-tips"><h4 class="sc-label">What to know</h4><ul>${tips.map(([tone, t]) => `<li class="${tone}">${esc(t)}</li>`).join("")}</ul></div>
      <div class="sc-brief-sides">
        <section class="sc-al-col ${ourColor}"><h4 class="sc-label">With us</h4>${our.map((n) => card(n, ourColor)).join("")}</section>
        <section class="sc-al-col ${oppColor}"><h4 class="sc-label">Against us</h4>${opp.map((n) => card(n, oppColor)).join("")}</section>
      </div>
      <p class="fine">Predictions use each team's OPR and how much their scores usually swing. Your notes come from this phone and from teammates' shared links. Tap a team to add notes.</p>`;
    $("[data-pick-match]", body)?.addEventListener("change", (e) => { S.briefMatch = e.target.value; save(); viewBrief(); });
    $$("[data-team]", body).forEach((b) => b.addEventListener("click", () => teamDialog(Number(b.dataset.team))));
  }

  /* ---- Alliance selection helper ----
     Simulates selection from the projected (or final) ranking. If Steel Surge would be a captain, it
     ranks first picks by how often the resulting alliance would beat the others. If not, it shows
     which captain would most likely pick us. Teams crossed off in the pick list are treated as taken. */
  function viewAlliances() {
    const body = $("[data-body]", host), K = S.captains, size = S.alSize || 2, cons = consAll(), pc = (v) => `${Math.round(v * 100)}%`;
    const tOf = (n) => ev.teams.find((t) => t.n === n) || { n, name: "", opr: 0 };
    const order = project(K).rows.map((r) => r.n), ours = ev.teams.some((t) => t.n === team);
    const taken = new Set(Object.entries(S.picks[evKey()] || {}).filter(([, v]) => v === "picked").map(([n]) => Number(n)));
    const projRank = order.indexOf(team) + 1, seed = ours ? S.alSeed || 0 : 0;
    const seedOrder = seed ? (() => { const o = order.filter((n) => n !== team); o.splice(seed - 1, 0, team); return o; })() : order;
    const value = (n) => oprOf(n);
    const chips = (teams) => teams.map((n) => `<button type="button" class="sc-chip${n === team ? " us" : ""}${taken.has(n) ? " taken" : ""}" data-team="${n}"><b>${n}</b><small>${fmt1(oprOf(n))}</small></button>`).join("");
    const controls = `
      <div class="sc-card sc-al-controls">
        <label class="sc-captains"><span>Alliances</span><select class="input select" data-k>${[2, 4, 6, 8].map((k) => `<option value="${k}"${k === K ? " selected" : ""}>${k}</option>`).join("")}</select></label>
        <label class="sc-captains"><span>Teams per alliance</span><select class="input select" data-size>${[2, 3].map((k) => `<option value="${k}"${k === size ? " selected" : ""}>${k}</option>`).join("")}</select></label>
        ${ours ? `<label class="sc-captains"><span>Plan as</span><select class="input select" data-seed><option value="0">Projected (#${projRank})</option>${Array.from({ length: K }, (_, i) => `<option value="${i + 1}"${seed === i + 1 ? " selected" : ""}>Captain #${i + 1}</option>`).join("")}</select></label>` : ""}
        <p class="fine">Captains are the top ${K} of the ${project(K).left ? "projected" : "final"} ranking. Other captains are assumed to pick the highest-OPR team left. Teams you cross off in the <b>Pick list</b> count as taken (${taken.size}).</p>
      </div>`;
    const isCap = ours && seedOrder.slice(0, K).includes(team) && !taken.has(team);
    let main = "";
    if (isCap) {
      const picks = ScoutModel.firstPicks({ order: seedOrder, K, size, us: team, oprOf, cons, taken, value }) || [];
      const sel = picks.find((p) => p.n === S.alPick) || picks[0];
      if (!picks.length) main = `<div class="sc-card sc-empty">No teams are left to pick. Clear some crossed-off teams in the Pick list.</div>`;
      else {
        const usT = tOf(team), selT = tOf(sel.n);
        const fit = [];
        if ((selT.auto ?? 0) > (usT.auto ?? 0) + 5) fit.push(`covers our autonomous (${fmt1(selT.auto)} vs our ${fmt1(usT.auto)})`);
        if ((selT.dc ?? 0) > (usT.dc ?? 0) + 8) fit.push(`adds TeleOp scoring (${fmt1(selT.dc)})`);
        if ((cons.get(sel.n)?.score ?? 0) >= 75) fit.push("is steady match to match");
        const note = S.notes[evKey()]?.[sel.n];
        main = `
        <div class="sc-card"><h3 class="sc-h3">Best first picks for us</h3><p class="muted">Ranked by our average chance to beat the other alliances that would form. Tap one to see the field.</p>
          <div class="sc-table-wrap"><table class="sc-table sc-alpicks"><thead><tr>${["Team", "OPR", "Auto", "TeleOp", "Steady", "Our alliance", "Win chance", "Toughest"].map((h) => `<th scope="col"><span>${h}</span></th>`).join("")}</tr></thead><tbody>
          ${picks.slice(0, 10).map((p) => { const t = tOf(p.n); return `<tr class="${p === sel ? "sel" : ""}" data-pick="${p.n}" tabindex="0"><th scope="row"><b>${p.n}</b><small>${esc(t.name)}</small></th><td class="num">${fmt1(t.opr)}</td><td class="num">${fmt1(t.auto)}</td><td class="num">${fmt1(t.dc)}</td><td class="num">${cons.get(p.n)?.score ?? "—"}</td><td class="num">${Math.round(p.mean)}</td><td><div class="sc-bar"><i style="width:${Math.round(p.avg * 100)}%"></i><span>${pc(p.avg)}</span></div></td><td class="num">${p.worst ? `${p.worst.teams[0]} <small>${pc(p.worst.p)}</small>` : "—"}</td></tr>`; }).join("")}
          </tbody></table></div></div>
        <div class="sc-card"><h3 class="sc-h3">If we pick ${sel.n}${selT.name ? ` (${esc(selT.name)})` : ""}</h3>
          <p>${fit.length ? `${sel.n} ${fit.join(", ")}. ` : ""}Our alliance is predicted to score about <b>${Math.round(sel.mean)}</b>, with an average <b>${pc(sel.avg)}</b> chance against the other alliances.${note?.avoid ? " <b>You marked this team “Avoid” in your notes.</b>" : note?.want ? " ★ You marked them as a wanted partner." : ""}</p>
          <ol class="sc-allist">${sel.alliances.map((a, i) => { const mine = a.includes(team), v = sel.vs.find((x) => x.teams === a); return `<li class="${mine ? "mine" : ""}"><span class="sc-seed">${i + 1}</span><span class="sc-teams">${chips(a)}</span><span class="sc-alscore">~${Math.round(ScoutModel.alliance(a, oprOf, cons).mean)}</span><span class="sc-alwin">${mine ? "Us" : `We win ${pc(v.p)}`}</span></li>`; }).join("")}</ol></div>`;
      }
    } else {
      const al = ScoutModel.draft({ order: seedOrder, K, size, value, taken });
      const where = al.findIndex((a) => a.includes(team));
      const pool = seedOrder.filter((n) => !taken.has(n) && !al.some((a) => a[0] === n)), myRank = pool.sort((a, b) => oprOf(b) - oprOf(a)).indexOf(team) + 1;
      // Captains whose likely pick is close to us in strength: we're a realistic alternative for them
      const close = al.filter((a) => !a.includes(team) && a[1] != null && oprOf(a[1]) <= oprOf(team) * 1.2).map((a) => a[0]);
      main = `
        <div class="sc-card"><h3 class="sc-h3">${!ours ? "Likely alliances" : where >= 0 ? `We'd most likely join alliance ${where + 1}` : "We may not be picked"}</h3>
          ${ours ? `<p>${where >= 0 ? `If captains pick the highest OPR left, captain <b>${al[where][0]}</b>${tOf(al[where][0]).name ? ` (${esc(tOf(al[where][0]).name)})` : ""} would pick us.` : `We rank #${myRank} by OPR among teams that aren't captains, so captains picking purely by OPR would pass us.`}
            ${close.length ? ` We're close in strength to the likely picks of captain${close.length === 1 ? "" : "s"} <b>${close.join(", ")}</b>: talk to them about what we add (a reliable autonomous, consistency, or a specific mechanism).` : ""}
            Use <b>Plan as</b> above to see our picks if we end up a captain.</p>` : `<p class="muted">Steel Surge isn't at this event. This is how selection would go by OPR.</p>`}
          <ol class="sc-allist">${al.map((a, i) => `<li class="${a.includes(team) ? "mine" : ""}"><span class="sc-seed">${i + 1}</span><span class="sc-teams">${chips(a)}</span><span class="sc-alscore">~${Math.round(ScoutModel.alliance(a, oprOf, cons).mean)}</span></li>`).join("")}</ol></div>`;
    }
    body.innerHTML = controls + main + `<p class="fine">A planning aid, not a prediction of what captains will do: real captains weigh their own scouting, can pick other captains, and can decline. Alliance scores add up each team's OPR.</p>`;
    $("[data-k]", body).addEventListener("change", (e) => { S.captains = Number(e.target.value); save(); viewAlliances(); });
    $("[data-size]", body).addEventListener("change", (e) => { S.alSize = Number(e.target.value); save(); viewAlliances(); });
    $("[data-seed]", body)?.addEventListener("change", (e) => { S.alSeed = Number(e.target.value); save(); viewAlliances(); });
    $$("[data-pick]", body).forEach((r) => { const go = () => { S.alPick = Number(r.dataset.pick); save(); viewAlliances(); }; r.addEventListener("click", go); r.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); });
    $$("[data-team]", body).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); teamDialog(Number(b.dataset.team)); }));
  }

  /* ---- Pick list ---- */
  let cleared = null; // the crossed-off teams from before Clear, for Undo
  function viewPicks() {
    const body = $("[data-body]", host), W = S.weights;
    const score = (t) => {
      const nt = S.notes[evKey()]?.[t.n] || {};
      let s = W.auto * (t.auto ?? 0) + W.dc * (t.dc ?? 0);
      if (W.notes) { if (nt.rel) s += (nt.rel - 3) * 3 * W.notes; if (nt.want) s += 6 * W.notes; if (nt.avoid) s -= 1000; }
      const mine = mySheets(t.n); if (W.notes && mine?.n) { s += Math.min(3, mine.want) * 2 * W.notes; if (mine.driver) s += (mine.driver - 3) * 2 * W.notes; if (mine.autoWorked != null) s += (mine.autoWorked - 0.5) * 4 * W.notes; s -= Math.min(3, mine.fouls + mine.noShow) * 2 * W.notes; }
      const cs = consOf(t.n)?.score; if (W.cons && cs != null) s += (cs - 50) * 0.3 * W.cons;
      return s;
    };
    const ps = S.picks[evKey()] ||= {}, ranked = () => ev.teams.filter((t) => t.n !== team).map((t) => ({ t, s: score(t) })).sort((a, b) => b.s - a.s);
    body.innerHTML = `
      <div class="sc-card sc-weights">
        <p>Rank partners by what <b>your</b> robot needs. If you're strong in TeleOp, weigh autonomous more.</p>
        <div class="sc-sliders">
          <label><span>Autonomous</span><input type="range" min="0" max="2" step="0.25" value="${W.auto}" data-w="auto"><b>${W.auto}×</b></label>
          <label><span>TeleOp</span><input type="range" min="0" max="2" step="0.25" value="${W.dc}" data-w="dc"><b>${W.dc}×</b></label>
          <label><span>My notes</span><input type="range" min="0" max="2" step="0.5" value="${W.notes}" data-w="notes"><b>${W.notes}×</b></label>
          <label><span>Consistency</span><input type="range" min="0" max="2" step="0.25" value="${W.cons}" data-w="cons"><b>${W.cons}×</b></label>
        </div>
        <p class="fine">“My notes” adds your reliability stars, ★ partners, and what your scouting sheets say about drivers, autonomous, and fouls. It drops teams marked Avoid. “Consistency” favors teams whose matches don't swing much. Cross teams off as they're picked during selection.</p>
      </div>
      <ol class="sc-picks"></ol>
      <div class="sc-foot"><button type="button" class="btn ghost sm" data-clearpicks>Clear crossed-off teams</button>${cleared && cleared.key === evKey() ? ' <button type="button" class="btn sm" data-unclear>Undo</button>' : ""}</div>`;
    const rows = () => { $(".sc-picks", body).innerHTML = ranked().map(({ t, s }, i) => `<li class="${ps[t.n] || ""}"><span class="sc-rankno">${i + 1}</span><button type="button" class="sc-pname" data-team="${t.n}"><b>${t.n}</b><small>${esc(t.name)}</small></button>
        <span class="sc-pstat">Auto ${fmt1(t.auto)} · TeleOp ${fmt1(t.dc)}${consOf(t.n)?.score != null ? ` · ${steadyLabel(consOf(t.n).score)}` : ""}${S.notes[evKey()]?.[t.n]?.rel ? ` · ${"★".repeat(S.notes[evKey()][t.n].rel)}` : ""}${mySheets(t.n)?.n ? ` · Your sheets: ${fmt1(mySheets(t.n).total)} pts` : ""}</span><b class="sc-pscore">${fmt1(s)}</b>
        <span class="sc-pbtns"><button type="button" class="btn sm ghost" data-pick="${t.n}" data-st="picked" title="Picked by someone">${ps[t.n] === "picked" ? "Undo" : "Taken"}</button></span></li>`).join(""); }; rows();
    $$("[data-w]", body).forEach((r) => r.addEventListener("input", () => { S.weights[r.dataset.w] = Number(r.value); r.nextElementSibling.textContent = `${r.value}×`; save(); rows(); })); // the slider itself stays put, so it can be dragged
    $(".sc-picks", body).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; if (b.dataset.team) return teamDialog(Number(b.dataset.team));
      const n = b.dataset.pick; ps[n] = ps[n] === "picked" ? "" : "picked"; save(); rows(); $(`[data-pick="${n}"]`, body)?.focus({ preventScroll: true });
    });
    $("[data-clearpicks]", body).addEventListener("click", () => { if (!Object.values(ps).some(Boolean)) return; cleared = { key: evKey(), was: ps }; S.picks[evKey()] = {}; save(); viewPicks(); $("[data-unclear]", body)?.focus(); });
    $("[data-unclear]", body)?.addEventListener("click", () => { S.picks[cleared.key] = cleared.was; cleared = null; save(); viewPicks(); });
  }

  /* ---- Sharing notes between scouts (no server: the notes ride in the link) ---- */
  const b64u = { enc: (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), dec: (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) };
  async function pack(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) { try { return "z" + b64u.enc(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer())); } catch {} }
    return "p" + b64u.enc(bytes);
  }
  async function unpack(t) { const bytes = b64u.dec(t.slice(1)); const raw = t[0] === "z" ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer() : bytes; return JSON.parse(new TextDecoder().decode(raw)); }
  /** Notes from a link or a file could hold anything, so only what our notes can really contain is kept. */
  function tidy(notes) { const out = {}, no = {}; for (const [k, v] of Object.entries(RM.Notes.flat(notes, {}))) { const c = RM.Notes.clean(k, v); if (c != null) RM.Notes.set(out, no, k, c); } return out; }
  function merge(key, incoming) {
    if (!/^20\d\d:[A-Z0-9]{2,20}$/.test(key)) throw new Error("bad event"); incoming = tidy(incoming);
    const mine = S.notes[key] ||= {}; let n = 0;
    for (const [team, x] of Object.entries(incoming || {})) {
      const m = mine[team] ||= {};
      for (const k of ["drive", "auton"]) if (!m[k] && x[k]) m[k] = x[k];
      if (x.text && !(m.text || "").includes(x.text)) m.text = m.text ? `${m.text}\n${x.text}` : x.text;
      m.strong = [...new Set([...(m.strong || []), ...(x.strong || [])])];
      if (x.rel && !m.rel) m.rel = x.rel;
      if (x.want) m.want = true; if (x.avoid && !m.want) m.avoid = true;
      const seen = new Set((m.matches || []).map((q) => `${q.m}|${q.text}`));
      for (const q of x.matches || []) if (!seen.has(`${q.m}|${q.text}`)) (m.matches ||= []).push(q);
      n++;
    }
    return n;
  }
  async function importNotes(packed) {
    try {
      const data = await unpack(packed);
      if (!data?.key || !data.notes) throw new Error();
      const n = merge(data.key, data.notes); const [y, c] = data.key.split(":");
      S.last = { season: Number(y), code: c }; save();
      history.replaceState(null, "", "#scout");
      toast(`Added notes on ${n} team${n === 1 ? "" : "s"} from ${String(data.from || "another scout").slice(0, 30)}.`); return true;
    } catch { history.replaceState(null, "", "#scout"); toast("That notes link looks broken."); return false; }
  }
  function viewShare() {
    const body = $("[data-body]", host), notes = S.notes[evKey()] || {}, count = Object.keys(notes).filter((n) => hasNotes(Number(n))).length;
    body.innerHTML = `<div class="sc-card sc-share">
      <h3>Share notes with your other scouts</h3>
      <p class="muted">Notes stay on each phone. In a team room (the bar at the top of this page) they're shared as you type. Without one, send a link: when a teammate opens it, your notes are <b>added</b> to theirs (nothing is overwritten).</p>
      <p><b>${count}</b> team${count === 1 ? "" : "s"} with notes on this phone for ${esc(ev.name)}.</p>
      <label class="field"><span>Your name (shows when they import)</span><input class="input" data-from maxlength="30" value="${esc(S.from || "")}" placeholder="e.g. Nathan"></label>
      <div class="sc-share-btns"><button type="button" class="btn primary" data-sharelink ${count ? "" : "disabled"}>${I.link} Copy notes link</button><button type="button" class="btn" data-dl ${count ? "" : "disabled"}>Download a backup</button><label class="btn ghost">Import a backup<input type="file" accept=".json,application/json" class="sr-only" data-ul></label></div>
      <p class="fine">Links include only scouting notes for this event, never anything else on your phone.</p></div>`;
    $("[data-from]", body).addEventListener("input", (e) => { S.from = e.target.value.trim(); save(); });
    $("[data-sharelink]", body).addEventListener("click", async () => {
      const url = `${location.origin}${location.pathname}#scout-notes=${await pack({ key: evKey(), from: S.from || "", notes })}`;
      try { await navigator.clipboard.writeText(url); toast("Notes link copied. Send it to your scouts."); } catch { prompt("Copy this link:", url); }
    });
    $("[data-dl]", body).addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ key: evKey(), from: S.from || "", notes }, null, 2)], { type: "application/json" })); a.download = `scouting-${ev.code}.json`; document.body.append(a); a.click(); a.remove(); });
    $("[data-ul]", body).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const d = JSON.parse(await f.text()); if (!d.key || !d.notes) throw 0; const n = merge(d.key, d.notes); save(); toast(`Added notes on ${n} teams.`); draw(); } catch { toast("That file isn't a scouting backup."); }
    });
  }
  /* Shared with the scouting sheets (sheets.js) */
  window.ScoutData = { loadEvent, readCode, ourEvents, pack, unpack, team: () => team };
})();
