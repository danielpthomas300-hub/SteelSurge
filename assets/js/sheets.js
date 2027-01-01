/* ==========================================================================
   Steel Surge — Scouting sheets (Match tools page, "Scouting sheets" tab)
   A match sheet and a pit sheet for every season, built from that season's point
   values, with an autonomous sketcher, a match clock, results, a path planner,
   and a sheet editor. Works offline. Sheets stay on this device until someone
   shares them with a QR code, link, or file.
   Logic: sheet-model.js. Drawing: auto-sketch.js. Event data: scouting.js.
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("sheets"), M = window.SheetModel, N = window.SheetInsight, SEASONS = window.CALC_SEASONS || [];
  if (!host || !M || !N || !SEASONS.length) return;
  const $ = (s, el = host) => el.querySelector(s), $$ = (s, el = host) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    star: I('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'), x: I('<path d="M18 6 6 18M6 6l12 12"/>'), up: I('<path d="m6 15 6-6 6 6"/>'), down: I('<path d="m6 9 6 6 6-6"/>'),
    play: I('<path d="M7 4.5v15l12.5-7.5z"/>'), stop: I('<rect x="6" y="6" width="12" height="12" rx="1.5"/>'), full: I('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>'),
    undo: I('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'), print: I('<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>'),
    link: I('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'), dl: I('<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>'),
  };
  const toast = (m) => window.SS?.toast?.(m);
  const label = (y) => `${y}–${String(y + 1).slice(2)}`, r1 = (v) => (v == null ? "—" : String(Math.round(v * 10) / 10));
  const now = new Date(), CUR = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const KEY = "ss-sheets", newest = SEASONS[0].year;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const D = Object.assign({ entries: [], custom: {}, year: Math.min(CUR, newest), view: "match", ev: {}, by: "", seat: "red1", draft: {}, plans: [], names: "", weights: {}, marks: {}, plan: {}, notes: {}, own: {} }, read(KEY) || {});
  let full = false, storageBad = false;
  const kept = window.Saved.keep(KEY, { state: () => D, mine: ["draft", "held", "view", "year", "seat", "by"], came: () => refresh() });
  const save = () => { if (!kept.save() && !storageBad) { storageBad = true; toast("This device's storage is full or turned off, so new sheets aren't being saved. Share or export them now."); } };
  /** Shows sheets that came from another phone or another tab, unless someone is typing here. */
  function refresh() { const f = document.activeElement; if (started && !host.closest("[hidden]") && !$("[data-dialog]")?.open && ["results", "picks", "plan", "check"].includes(D.view) && !(host.contains(f) && f.matches("input, textarea, select"))) VIEWS[D.view][1](); }
  const calc = () => SEASONS.find((s) => s.year === D.year) || SEASONS[0];
  const kindKey = (kind) => `${D.year}:${kind}`;
  const custom = (kind) => D.custom[kindKey(kind)] || {};
  const sheetOf = (kind, y = D.year) => M.sheet(SEASONS.find((s) => s.year === y) || calc(), kind, D.custom[`${y}:${kind}`] || {});
  /* In a team room (team-room.js), sheets for the room's event are the same on every device. D.gone: sheets deleted here, so they don't come back. */
  const TR = window.TeamRoom, inScope = (e) => !!TR?.scope && e.y === TR.scope.y && e.ev === TR.scope.ev, share = (ids) => TR?.changed("sheets", ids), gone = () => (D.gone ||= {}), setups = () => (TR.scope ? ["match", "pit"].filter((k) => Object.keys(D.custom[`${TR.scope.y}:${k}`] || {}).length) : []);
  function forget(e) { gone()[e.id] = [Math.max(Date.now(), e.at + 1), e.y, e.ev]; const l = Object.entries(D.gone); if (l.length > 300) D.gone = Object.fromEntries(l.sort((a, b) => b[1][0] - a[1][0]).slice(0, 300)); share([e.id]); }
  TR?.register("sheets", {
    have: () => [...D.entries.filter(inScope).map((e) => [e.id, e.at, 0]), ...Object.entries(gone()).filter(([, g]) => inScope({ y: g[1], ev: g[2] })).map(([id, g]) => [id, g[0], 0]), ...(TR.host ? setups().map((k) => [`c.${k}`, 1, 0]) : [])],
    get: (keys) => keys.map((k) => { if (/^c\./.test(k)) return TR.host ? { k, at: 1, x: D.custom[`${TR.scope.y}:${k.slice(2)}`] || {} } : null; const e = D.entries.find((x) => x.id === k); if (e) return inScope(e) ? { k, at: e.at, x: e } : null; const g = gone()[k]; return g ? { k, at: g[0], x: null } : null; }).filter(Boolean),
    put(items) {
      let last = null, n = 0; const got = items.filter((q) => {
        if (/^c\.(match|pit)$/.test(q.k)) { // the host's questions. Yours are kept if you made your own.
          if (TR.host) return false; const key = `${TR.scope.y}:${q.k.slice(2)}`, mineC = D.custom[key], c = M.cleanCustom(q.x); if (JSON.stringify(mineC || {}) === JSON.stringify(c)) return false; if (mineC && Object.keys(mineC).length && !D.fromRoom?.[key]) { toast("The host's sheet has different questions. Yours were kept."); return false; } D.custom[key] = c; (D.fromRoom ||= {})[key] = 1; return true; }
        const old = D.entries.find((e) => e.id === q.k), at = Math.max(old?.at || 0, gone()[q.k]?.[0] || 0); if (q.at <= at) return false;
        if (q.x == null) { if (old && !inScope(old)) return false; D.entries = D.entries.filter((e) => e !== old); gone()[q.k] = [q.at, TR.scope.y, TR.scope.ev]; return true; }
        const e = M.cleanEntry({ ...q.x, at: q.at }); if (!e || e.id !== q.k || !inScope(e)) return false; D.entries = [...D.entries.filter((x) => x !== old), e]; delete D.gone[q.k]; q.x = e; last = e; n++; return true;
      });
      if (got.length) { save(); if (last) TR.news(n > 1 ? `Got ${n} sheets` : `${last.by || "Someone"} sent ${last.t}${last.m ? ` in Q${last.m}` : "'s pit sheet"}`); refresh(); }
      return got;
    },
  });
  document.addEventListener("team:room", () => { const me = TR.people.find((p) => p.me); if (!me) return; if (me.name && !D.by) { D.by = me.name; save(); } if (me.seat && me.seat !== D.seat) { D.seat = me.seat; if (!draft().id && !Object.keys(draft().v).length) fillFromMatch(); save(); if (started && D.view === "match" && !host.closest("[hidden]")) viewForm(); } });
  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  /* ---------------- The event, if one is connected ---------------- */
  const evCode = () => D.ev[D.year] || "";
  let evCache = null;
  function event() {
    const code = evCode(); if (!code) return null;
    if (evCache?.key === `${D.year}:${code}`) return evCache.ev;
    const ev = read(`ss-scout-cache:${D.year}:${code}`); evCache = { key: `${D.year}:${code}`, ev: ev?.teams ? ev : null }; return evCache.ev;
  }
  let asked = 0; // counts requests, so a slow answer can't replace a newer choice
  /** quiet: true if the event is only being updated. Gives back false if it couldn't be loaded. */
  async function connect(code, quiet) {
    const y = D.year, me = ++asked;
    code = String(code || "").trim().toUpperCase(); if (!code) { delete D.ev[D.year]; save(); return render(); }
    try {
      const typed = window.ScoutData.readCode(code); if (typed.year && typed.year !== y) return toast(`That link is for the ${typed.year}–${String(typed.year + 1).slice(2)} season. Pick that game at the top first.`); if (typed.year) code = typed.code; // a whole event link works too
      const ev = await window.ScoutData.loadEvent(y, typed.code || code); try { localStorage.setItem(`ss-scout-cache:${y}:${ev.code}`, JSON.stringify(ev)); } catch {}
      if (me !== asked || y !== D.year) return true;
      D.ev[y] = ev.code; evCache = { key: `${y}:${ev.code}`, ev }; if (quiet) { carryOn(); save(); if (host.contains(document.activeElement) && document.activeElement.matches("input, textarea, select") || pad?.busy?.() || $("[data-dialog]")?.open) return true; } else nextFromSchedule(); save(); if (!quiet) toast(`${ev.name}: ${ev.teams.length} teams${ev.matches.length ? " and the match schedule" : ""} loaded.`); return render();
    } catch (e) {
      if (quiet || me !== asked || y !== D.year) return false;
      if (/^[\w -]{2,40}$/.test(code) && confirm(`${e.message || "That event couldn't be loaded."}\n\nUse "${code}" as a name only? You'd type match and team numbers yourself.`)) { D.ev[D.year] = code; evCache = null; save(); return render(); }
      else if (!/^[\w -]{2,40}$/.test(code)) toast("That doesn't look like an event code. They're short, like USPACOQ1.");
    }
  }
  const quals = () => (event()?.matches || []).filter((m) => m.level === "Quals");
  let teamList = null, teamsP = null;
  function teamName(n) {
    n = +n; if (!n) return ""; const t = event()?.teams.find((x) => x.n === n); if (t) return t.name;
    if (teamList) return teamList.get(n) ?? "";
    teamsP ||= fetch("content/teams.json").then((r) => r.json()).then((j) => { teamList = new Map(j.teams.map((x) => [x[0], x[1]])); updateMeta(); }).catch(() => {});
    return "";
  }

  /* ---------------- The sheet being filled in ---------------- */
  const blank = () => ({ t: "", m: "", a: "", v: {}, id: "" });
  const kind = () => (D.view === "pit" ? "pit" : "match");
  const draft = () => (D.draft[kindKey(kind())] ||= blank());
  let past = [], active = "auto", clock = null, tick = 0, wake = null, pad = null, lapAt = 0;
  function nextFromSchedule(after) {
    const d = (D.draft[`${D.year}:match`] ||= blank()), list = quals(); if (d.id || M.filled(d.t) && !after && Object.keys(d.v).length) return;
    const m = after ? list.find((x) => x.n === after + 1) : list.find((x) => x.rs == null) || list[0];
    if (m) { d.m = m.n; d.a = D.seat.slice(0, -1); d.t = M.seatTeam(m, D.seat) || ""; }
  }
  /** An empty sheet continues after the last match this scout did at this event. */
  function carryOn() { const d = (D.draft[`${D.year}:match`] ||= blank()); if (d.t || d.id || !quals().length) return; nextFromSchedule(Math.max(0, ...D.entries.filter((e) => e.y === D.year && e.k === "m" && e.ev === evCode() && e.by === D.by).map((e) => e.m)) || undefined); }
  function fillFromMatch() { const d = draft(), m = quals().find((x) => x.n === +d.m); if (m && D.seat) { d.a = D.seat.slice(0, -1); d.t = M.seatTeam(m, D.seat) || d.t; } }
  function setVal(id, val, quiet) {
    const d = draft(); past.push([id, d.v[id] === undefined ? undefined : JSON.stringify(d.v[id])]); if (past.length > 100) past.shift();
    if (val === undefined || val === null || val === "") delete d.v[id]; else d.v[id] = val;
    save(); if (!quiet) paintField(id); paintScore();
  }
  function undo() { const p = past.pop(); if (!p) return; const d = draft(); if (p[1] === undefined) delete d.v[p[0]]; else d.v[p[0]] = JSON.parse(p[1]); save(); if (p[0] === "sketch") pad?.set(d.v.sketch); paintField(p[0]); paintScore(); }

  /* ---------------- Fields ---------------- */
  const KEYS = "QWERTYUIOP";
  function fieldHtml(q, v, key) {
    const id = `sh-${q.id}`, help = q.help ? `<small>${esc(q.help)}</small>` : "", pts = q.pts ? `<em>${q.pts} pt${q.pts === 1 ? "" : "s"}</em>` : "", k = key ? `<kbd>${key}</kbd>` : "";
    if (q.type === "count") return `<div class="sh-f sh-count" data-f="${esc(q.id)}" role="group" aria-label="${esc(q.label)}"><button type="button" class="sh-minus" data-add="-1" aria-label="One less: ${esc(q.label)}">−</button><button type="button" class="sh-plus" data-add="1"><span class="sh-lab">${esc(q.label)}${pts}${help}</span><b>${v || 0}</b><span class="sr-only">Add one</span>${k}</button></div>`;
    if (q.type === "toggle") return `<button type="button" class="sh-f sh-toggle" data-f="${esc(q.id)}" data-toggle aria-pressed="${!!v}"><span class="sh-lab">${esc(q.label)}${pts}${help}</span><i aria-hidden="true"></i>${k}</button>`;
    if (q.type === "choice") return `<div class="sh-f" data-f="${esc(q.id)}" role="group" aria-label="${esc(q.label)}"><span class="sh-lab">${esc(q.label)}${help}</span><div class="sh-opts">${q.options.map((o, i) => `<button type="button" data-opt="${i}" aria-pressed="${v === i}">${esc(o[0])}${o[1] ? ` <em>${o[1]}</em>` : ""}</button>`).join("")}</div></div>`;
    if (q.type === "multi") return `<div class="sh-f" data-f="${esc(q.id)}" role="group" aria-label="${esc(q.label)}"><span class="sh-lab">${esc(q.label)}${help}</span><div class="sh-opts">${q.options.map((o) => `<button type="button" data-any="${esc(o)}" aria-pressed="${(Array.isArray(v) ? v : []).includes(o)}">${esc(o)}</button>`).join("")}</div></div>`;
    if (q.type === "rating") return `<div class="sh-f sh-rate" data-f="${esc(q.id)}" role="group" aria-label="${esc(q.label)}, 1 to 5"><span class="sh-lab">${esc(q.label)}${help}</span><div>${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-rate="${n}" class="${(v || 0) >= n ? "on" : ""}" aria-pressed="${v === n}" aria-label="${n} of 5">${IC.star}</button>`).join("")}</div></div>`;
    if (q.type === "laps") { const l = Array.isArray(v) ? v : []; return `<div class="sh-f sh-laps" data-f="${esc(q.id)}" role="group" aria-label="${esc(q.label)}"><span class="sh-lab">${esc(q.label)}${help}</span><div><button type="button" class="btn sm" data-lap>${l.length || lapAt ? "Scored again" : "Start"}</button><button type="button" class="btn ghost sm" data-lapstop>Reset</button><output>${l.length ? `<b>${r1(M.lapAvg(l))} s</b> average, ${l.length} cycle${l.length === 1 ? "" : "s"}` : lapAt ? "Timing…" : "No cycles yet"}</output></div></div>`; }
    if (q.type === "number") return `<div class="sh-f sh-num" data-f="${esc(q.id)}"><label class="sh-lab" for="${id}">${esc(q.label)}${help}</label><input class="input" id="${id}" type="number" inputmode="decimal" min="0" max="${q.max || 9999}" value="${esc(v ?? "")}" data-text></div>`;
    if (q.type === "text") return `<div class="sh-f sh-text" data-f="${esc(q.id)}"><label class="sh-lab" for="${id}">${esc(q.label)}${help}</label><textarea class="textarea" id="${id}" rows="2" maxlength="1000" data-text>${esc(v || "")}</textarea></div>`;
    return "";
  }
  const shown = (s) => s.fields.filter((q) => q.on && q.type !== "sketch");
  const keyMap = (s) => shown(s).filter((q) => q.type === "count" || q.type === "toggle").slice(0, KEYS.length);
  const findField = (id) => { for (const s of sheetOf(kind())) { const q = s.fields.find((x) => x.id === id); if (q) return [q, s]; } return [null, null]; };
  function paintField(id) {
    const el = $(`.sh-form [data-f="${CSS.escape(id)}"]`), [q, s] = findField(id); if (!el || !q || q.type === "sketch") return;
    const focus = document.activeElement, inEl = el === focus || el.contains(focus), path = inEl ? (focus === el ? "" : [...el.querySelectorAll("button,input,textarea")].indexOf(focus)) : null;
    const key = kind() === "match" && s.id === active ? KEYS[keyMap(s).findIndex((x) => x.id === id)] : "";
    el.insertAdjacentHTML("afterend", fieldHtml(q, draft().v[id], key)); const neu = el.nextElementSibling; el.remove();
    if (inEl) (path === "" ? neu : neu.querySelectorAll("button,input,textarea")[path])?.focus({ preventScroll: true });
  }
  function paintScore() {
    if (kind() !== "match") return; const p = M.points(sheetOf("match"), draft().v);
    const t = $("[data-total]"); if (t) t.textContent = p.total; $$("[data-sec-pts]").forEach((e) => { const n = p[e.dataset.secPts]; e.textContent = n ? `${n} pts` : ""; });
    const u = $("[data-undo-v]"); if (u) u.disabled = !past.length;
  }
  function updateMeta() {
    const d = draft(), n = $("[data-team-name]"); if (!n) return;
    const name = teamName(d.t), had = d.t && D.entries.filter((e) => e.y === D.year && e.t === +d.t && e.k === kind()[0] && e.id !== d.id).length;
    n.textContent = [name, had ? `${had} sheet${had === 1 ? "" : "s"} saved` : ""].filter(Boolean).join(" · ") || (d.t ? "" : "Type a team number");
  }

  /* ---------------- Match clock ----------------
     30 s auto, 8 s to pick up controllers, 2:00 driver control. The sheet follows along. */
  const phase = (s) => (s < 30 ? ["auto", "Autonomous", 30 - s] : s < 38 ? ["teleop", "Controllers up", 38 - s] : s < 158 ? [158 - s <= M.extras(D.year).endgame ? "end" : "teleop", 158 - s <= M.extras(D.year).endgame ? "Endgame" : "TeleOp", 158 - s] : ["robot", "Match over", 0]);
  function startClock() {
    if (clock) return stopClock(); clock = { t0: Date.now(), at: "" }; clearInterval(tick); tick = setInterval(runClock, 200); runClock(); paintClock();
    navigator.wakeLock?.request("screen").then((w) => { if (clock) wake = w; else w.release(); }).catch(() => {});
  }
  document.addEventListener("visibilitychange", () => { if (clock && !document.hidden) navigator.wakeLock?.request("screen").then((w) => { if (clock) wake = w; else w.release(); }).catch(() => {}); }); // phones drop it when you switch apps
  function stopClock() { clearInterval(tick); clock = null; wake?.release?.().catch(() => {}); wake = null; paintClock(); }
  function runClock() {
    if (!clock) return; const s = (Date.now() - clock.t0) / 1000, [sec, name, left] = phase(s), out = $("[data-clock]");
    if (out) out.innerHTML = `<b>${Math.floor(Math.ceil(left) / 60)}:${String(Math.ceil(left) % 60).padStart(2, "0")}</b><span>${name}</span>`;
    if (name !== clock.at) { if (clock.at && navigator.vibrate) navigator.vibrate(name === "Endgame" ? [120, 80, 120] : 120); clock.at = name; if (D.view === "match") setActive(sec); }
    if (s >= 158) stopClock();
  }
  function paintClock() { const b = $("[data-clock-btn]"); if (b) { b.innerHTML = clock ? `${IC.stop} Stop` : `${IC.play} Start match`; b.classList.toggle("primary", !clock); } if (!clock) { const o = $("[data-clock]"); if (o) o.innerHTML = "<b>2:30</b><span>Match clock</span>"; } }
  function setActive(id, focus) {
    const secs = sheetOf(kind()); if (!secs.some((s) => s.id === id)) return; const was = active; active = id; const form = $(".sh-form"); if (!form) return; form.dataset.active = id;
    $$("[data-sec]", form).forEach((e) => e.classList.toggle("on", e.dataset.sec === id));
    $$("[data-go]", form).forEach((b) => { b.setAttribute("aria-selected", String(b.dataset.go === id)); b.tabIndex = b.dataset.go === id ? 0 : -1; if (focus && b.dataset.go === id) b.focus(); });
    if (kind() === "match") for (const s of secs) if (s.id === was || s.id === id) keyMap(s).forEach((q) => paintField(q.id));
    form.classList.toggle("has-sketch", secs.find((s) => s.id === id).fields.some((q) => q.type === "sketch" && q.on));
  }

  /* ---------------- Match and pit sheets ---------------- */
  function viewForm() {
    const k = kind(), secs = sheetOf(k), d = draft(), ev = event(), x = M.extras(D.year), body = $("[data-body]"), sk = secs.flatMap((s) => s.fields).find((q) => q.type === "sketch" && q.on), vis = secs.filter((s) => shown(s).length || s.fields.some((q) => q.type === "sketch" && q.on));
    if (!vis.some((s) => s.id === active)) active = vis[0]?.id || "auto";
    const seats = [["red1", "Red 1"], ["red2", "Red 2"], ["blue1", "Blue 1"], ["blue2", "Blue 2"], ...(quals().some((m) => m.red.length > 2) ? [["red3", "Red 3"], ["blue3", "Blue 3"]] : [])];
    body.innerHTML = `
      <div class="sh-form ${k} ${sk ? "" : "no-sketch"}" data-active="${active}">
          <div class="sh-card sh-meta">
            ${d.id ? `<p class="sh-editing"><b>Editing a saved sheet.</b> <button type="button" class="sh-link" data-cancel>Stop editing</button></p>` : ""}
            <div class="sh-meta-row">
              ${k === "match" ? `<label class="sh-in"><span>Match</span><input class="input" type="number" min="1" max="999" inputmode="numeric" data-m="m" value="${esc(d.m)}"></label>` : ""}
              <label class="sh-in wide"><span>Team</span><input class="input" type="number" min="1" max="99999" inputmode="numeric" data-m="t" value="${esc(d.t)}" list="sh-teams" autocomplete="off"></label>
              ${k === "match" ? `<label class="sh-in"><span>${quals().length ? "Scouting" : "Alliance"}</span>${quals().length ? `<select class="input select" data-seat>${seats.map(([v, l]) => `<option value="${v}"${D.seat === v ? " selected" : ""}>${l}</option>`).join("")}</select>` : `<select class="input select" data-m="a"><option value="">—</option><option value="red"${d.a === "red" ? " selected" : ""}>Red</option><option value="blue"${d.a === "blue" ? " selected" : ""}>Blue</option></select>`}</label>` : ""}
              <label class="sh-in"><span>Scout</span><input class="input" maxlength="30" data-by value="${esc(D.by)}" placeholder="First name"></label>
            </div>
            <p class="sh-team ${d.a}" data-team-name aria-live="polite"></p>
            ${ev ? `<datalist id="sh-teams">${ev.teams.map((t) => `<option value="${t.n}">${esc(t.name)}</option>`).join("")}</datalist>` : ""}
            ${k === "match" ? `<div class="sh-clock"><div data-clock></div><button type="button" class="btn" data-clock-btn></button></div>` : ""}
          </div>
        <div class="sh-right">
          <div class="sh-steps" role="tablist" aria-label="Parts of the sheet">${vis.map((s) => `<button type="button" role="tab" data-go="${s.id}" aria-selected="${s.id === active}" tabindex="${s.id === active ? 0 : -1}">${esc(s.label)}</button>`).join("")}</div>
          <div class="sh-secs">${vis.map((s) => { const keys = k === "match" && s.id === active ? keyMap(s) : []; return `<section class="sh-card sh-sec ${s.id === active ? "on" : ""}" data-sec="${s.id}"><header><h3>${esc(s.label)}</h3><span class="sh-pts" data-sec-pts="${s.id}"></span>${s.sub ? `<small>${esc(s.sub)}</small>` : ""}</header>${shown(s).map((q) => fieldHtml(q, d.v[q.id], KEYS[keys.indexOf(q)] || "")).join("") || `<p class="muted">${s.fields.some((q) => q.type === "sketch" && q.on) ? "Use the field map for this part." : "Nothing here yet."}</p>`}</section>`; }).join("")}</div>
        </div>
        ${sk ? `<div class="sh-card sh-sketch"><h3>${esc(sk.label)}</h3><div data-sketch></div></div>` : ""}
        <div class="sh-save">
          ${k === "match" ? `<div class="sh-total"><span>This robot</span><b data-total>0</b></div>` : `<div class="sh-total"><span>Pit sheet</span></div>`}
          <button type="button" class="btn ghost" data-undo-v aria-label="Undo">${IC.undo}<span>Undo</span></button><button type="button" class="btn ghost" data-wipe>Clear</button>
          <button type="button" class="btn primary" data-save>${d.id ? "Save changes" : k === "match" && quals().length ? "Save, next match" : "Save sheet"}</button>
        </div>
        ${k === "match" ? `<p class="fine sh-tip">Count only what this one robot does. On a laptop, press the letter on a button to add one, Shift and the letter to take one away, and 1–4 to change sections.</p>` : ""}
      </div>`;
    pad?.destroy(); pad = null;
    if (sk) { pad = window.AutoSketch.mount($("[data-sketch]"), { year: D.year, name: calc().name, data: d.v.sketch, flip: x.flip, onChange: (s) => setVal("sketch", window.AutoSketch.isEmpty(s) ? undefined : s, true) }); }
    setActive(active); paintScore(); paintClock(); if (clock) runClock(); updateMeta();
  }
  function saveEntry() {
    const d = draft(), k = kind(), t = +d.t;
    if (!(t > 0)) { toast("Add the team number first."); $('[data-m="t"]')?.focus(); return; }
    if (k === "match" && !(+d.m > 0) && !confirm("Save without a match number?")) { $('[data-m="m"]')?.focus(); return; }
    const twin = !d.id && D.entries.find((e) => e.y === D.year && e.k === k[0] && e.t === t && e.ev === evCode() && (k === "pit" || (+d.m > 0 && e.m === +d.m)) && e.by === D.by);
    if (twin && !confirm(k === "pit" ? `You already have a pit sheet for ${t}. Replace it?` : `You already scouted ${t} in match ${d.m}. Replace that sheet?`)) return;
    const e = M.cleanEntry({ id: d.id || twin?.id || uid(), y: D.year, k: k[0], ev: d.id ? D.entries.find((x) => x.id === d.id)?.ev ?? evCode() : evCode(), t, m: +d.m || 0, a: d.a, by: D.by, at: Date.now(), v: d.v });
    D.entries = [...D.entries.filter((x) => x.id !== e.id), e]; share([e.id]); const wasEdit = !!d.id, m = +d.m;
    D.draft[kindKey(k)] = wasEdit ? held() : blank(); past = []; lapAt = 0; if (clock) stopClock(); active = "auto";
    if (k === "match" && !wasEdit) { const n = D.draft[kindKey(k)]; n.a = d.a; if (quals().length) nextFromSchedule(m); else if (m) n.m = m + 1; }
    save(); toast(`Saved ${t}${k === "match" ? `: ${M.points(sheetOf("match"), e.v).total} points` : "'s pit sheet"}.`);
    if (wasEdit) { D.view = "results"; render(); } else { viewForm(); $(".sh-meta")?.scrollIntoView({ block: "nearest" }); $('[data-m="t"]')?.focus({ preventScroll: true }); }
  }

  /* ---------------- Results ---------------- */
  let sortBy = "total", cmp = new Set(), allEvents = false;
  const mine = (k) => D.entries.filter((e) => e.y === D.year && (!k || e.k === k) && (allEvents || !evCode() || e.ev === evCode()));
  function teamRows() {
    const secs = sheetOf("match"), by = new Map(); for (const e of mine()) { if (!by.has(e.t)) by.set(e.t, []); by.get(e.t).push(e); }
    return [...by].map(([t, list]) => ({ t, list, pit: list.find((e) => e.k === "p"), s: M.summary(secs, list.filter((e) => e.k === "m")), name: teamName(t), opr: event()?.teams.find((x) => x.n === t)?.opr }));
  }
  function viewResults() {
    const body = $("[data-body]"), rows = teamRows(), val = (r) => (sortBy === "t" ? -r.t : sortBy === "opr" ? r.opr ?? -1 : r.s[sortBy] ?? -1); rows.sort((a, b) => val(b) - val(a) || a.t - b.t);
    if (!rows.length) { body.innerHTML = `<div class="sh-card sh-empty"><h3>No ${esc(calc().name)} sheets yet</h3><p>Fill in a match or pit sheet and every team you scout shows up here, with averages, paths, and a side-by-side comparison.</p>${D.entries.some((e) => e.y === D.year) ? `<button type="button" class="btn" data-allev>Show sheets from other events</button>` : `<button type="button" class="btn primary" data-view="match">Open the match sheet</button>`}</div>`; return; }
    const cols = [["t", "Team"], ["n", "Sheets"], ["total", "Points"], ["auto", "Auto"], ["teleop", "TeleOp"], ["end", "End"], ["best", "Best"], ["driver", "Driver"], ...(rows.some((r) => r.opr != null) ? [["opr", "OPR"]] : [])];
    cmp = new Set([...cmp].filter((t) => rows.some((r) => r.t === t)));
    body.innerHTML = `
      <div class="sh-bar"><span class="muted">${rows.length} team${rows.length === 1 ? "" : "s"}, ${mine().length} sheet${mine().length === 1 ? "" : "s"}</span>${evCode() ? `<label class="sc-check"><input type="checkbox" data-allev-c ${allEvents ? "checked" : ""}> Every event</label>` : ""}<span class="sh-grow"></span><button type="button" class="btn sm" data-csv>${IC.dl} Spreadsheet</button></div>
      <div class="sc-table-wrap" tabindex="0" role="region" aria-label="Scouting results"><table class="sc-table sh-table"><thead><tr><th scope="col"><span class="sr-only">Compare</span></th>${cols.map(([k, l]) => `<th scope="col" aria-sort="${sortBy === k ? (k === "t" ? "ascending" : "descending") : "none"}"><button type="button" data-sort="${k}" class="${sortBy === k ? "on" : ""}">${l}${sortBy === k ? " ▼" : ""}</button></th>`).join("")}</tr></thead><tbody>
      ${rows.map((r) => `<tr><td><input type="checkbox" data-cmp="${r.t}" ${cmp.has(r.t) ? "checked" : ""} aria-label="Compare ${r.t}"></td><th scope="row"><button type="button" class="sh-teambtn" data-open="${r.t}"><b>${r.t}</b><small>${esc(r.name) || "&nbsp;"}</small></button></th><td class="num">${r.s.n}${r.pit ? ' <i title="Has a pit sheet">+ pit</i>' : ""}</td><td class="num strong">${r1(r.s.total)}</td><td class="num">${r1(r.s.auto)}</td><td class="num">${r1(r.s.teleop)}</td><td class="num">${r1(r.s.end)}</td><td class="num">${r.s.best ?? "—"}</td><td class="num">${r1(r.s.driver)}</td>${cols.some((c) => c[0] === "opr") ? `<td class="num">${r1(r.opr)}</td>` : ""}</tr>`).join("")}</tbody></table></div>
      <p class="fine">Points are what your scouts counted for that robot alone, averaged per match. Tick two to four teams to compare them.</p>
      <div data-compare></div>`;
    paintCompare(rows);
  }
  function paintCompare(rows) {
    const box = $("[data-compare]"), sel = rows.filter((r) => cmp.has(r.t)); if (!box) return; if (sel.length < 2) { box.innerHTML = ""; return; }
    const line = (l, get, fmt = r1, low) => { const vals = sel.map(get), top = Math.max(...vals.map((v) => v ?? 0), 0.001), good = low ? Math.min(...vals.filter((v) => v != null)) : top; return vals.every((v) => v == null) ? "" : `<tr><th scope="row">${l}</th>${vals.map((v) => `<td class="${v != null && v === good ? "win" : ""}"><span class="sh-cmpbar" style="--w:${Math.round(((v ?? 0) / top) * 100)}%"></span><b>${v == null ? "—" : fmt(v)}</b></td>`).join("")}</tr>`; };
    box.innerHTML = `<div class="sh-card"><h3>Side by side</h3><div class="sc-table-wrap" tabindex="0" role="region" aria-label="Team comparison"><table class="sh-cmp"><thead><tr><td></td>${sel.map((r) => `<th scope="col">${r.t}<small>${esc(r.name)}</small></th>`).join("")}</tr></thead><tbody>
      ${line("Points a match", (r) => r.s.total)}${line("Auto", (r) => r.s.auto)}${line("TeleOp", (r) => r.s.teleop)}${line("End", (r) => r.s.end)}${line("Best match", (r) => r.s.best)}${line("Auto worked", (r) => r.s.autoWorked, (v) => `${Math.round(v * 100)}%`)}${line("Seconds per cycle", (r) => r.s.cycle, r1, true)}${line("Driver skill", (r) => r.s.driver)}${line("Fouls a match", (r) => r.s.fouls, r1, true)}${line("OPR", (r) => r.opr)}</tbody></table></div>
      <div class="sh-pics">${sel.map((r) => { const list = sketches(r.list); return `<figure>${window.AutoSketch.picture(D.year, list, `Autonomous paths for ${r.t}`)}<figcaption><b>${r.t}</b> ${list.length ? `${list.length} path${list.length === 1 ? "" : "s"}` : "No path drawn"}</figcaption></figure>`; }).join("")}</div>
      ${sel.length === 2 && sel.every((r) => sketches(r.list).length) ? together(sel) : ""}</div>`;
  }
  /** A team's points in each match, stacked by part of the match. The numbers are in the text of every bar. */
  function trend(ms, secs) {
    const l = ms.map((e) => ({ e, p: M.points(secs, e.v) })), top = Math.max(1, ...l.map((x) => x.p.total)), half = Math.floor(l.length / 2), avg = (a) => a.reduce((t, x) => t + x.p.total, 0) / a.length;
    const d = l.length > 3 ? avg(l.slice(-half)) - avg(l.slice(0, half)) : 0, say = l.length < 4 ? "" : Math.abs(d) < Math.max(4, top * 0.1) ? "About the same all event." : d > 0 ? `Getting better: about ${r1(d)} more points in their later matches.` : `Slowing down: about ${r1(-d)} fewer points in their later matches.`;
    return `<section class="sh-trend"><h4>Match by match</h4>${say ? `<p>${say}</p>` : ""}<ul>${l.map(({ e, p }) => `<li><span>${e.m ? `Q${e.m}` : "–"}</span><span class="bar" role="img" aria-label="Auto ${p.auto || 0}, TeleOp ${p.teleop || 0}, end ${p.end || 0}">${["auto", "teleop", "end"].map((k) => (p[k] ? `<i class="${k}" style="width:${(p[k] / top) * 100}%"></i>` : "")).join("")}</span><b>${p.total}</b></li>`).join("")}</ul><p class="sh-tkey"><span class="auto">Auto</span><span class="teleop">TeleOp</span><span class="end">End</span></p></section>`;
  }
  /** The average answer to every counting question. */
  function averages(ms, secs) {
    const n = ms.length, li = secs.flatMap((s) => s.fields.filter((q) => q.type === "count" || q.type === "toggle").map((q) => { const v = ms.reduce((t, e) => t + (q.type === "toggle" ? (e.v[q.id] ? 1 : 0) : +e.v[q.id] || 0), 0); return v ? `<li><span>${esc(q.label)} <small>${esc(s.label)}</small></span><b>${q.type === "toggle" ? `${v} of ${n}` : `${r1(v / n)} a match`}</b></li>` : ""; })).join("");
    return li ? `<details class="sh-entry"><summary><b>Averages for every question</b></summary><ul class="sh-facts">${li}</ul></details>` : "";
  }
  /** Two robots' latest paths as if they were partners: if they were seen on different alliances, one is flipped over. */
  function together(sel) {
    const last = sel.map((r) => [...r.list].sort((a, b) => a.at - b.at).filter((e) => e.v.sketch && !window.AutoSketch.isEmpty(e.v.sketch)).slice(-1)[0]), [p, q] = last.map((e) => M.cleanSketch(e.v.sketch).routes.find((r) => r.pts.length));
    const other = last[0].a && last[1].a && last[0].a !== last[1].a, b = other ? M.flip(q, M.extras(D.year).flip) : q, c = M.clash(p, b);
    const say = c.start ? "They start in the same place, so one of them would need a different autonomous." : c.at != null ? `At the same speed, they'd touch about ${r1(c.at)} seconds in. Ask one of them to wait, or to use another path.` : c.gap < 28 ? `They'd pass close to each other (about ${Math.round(c.gap - 18)} in. apart). Practice it together first.` : "Their paths stay clear of each other.";
    return `<div class="sh-both"><div><h4>Would their autos collide?</h4><p><b>${say}</b></p><p class="muted">Each robot's latest path, both starting together at 30 in. per second${other ? `. ${sel[1].t} was seen on the other alliance, so its path is flipped over` : ""}. Real robots drive at different speeds, so use this to start the conversation.</p></div>${window.AutoSketch.picture(D.year, [{ routes: [p] }, { routes: [b] }], `Autonomous paths for ${sel[0].t} and ${sel[1].t} together`)}</div>`;
  }
  const sketches = (list) => [...list].sort((a, b) => a.at - b.at).map((e) => e.v.sketch).filter((s) => s && !window.AutoSketch.isEmpty(s));
  const showVal = (q, v) => (q.type === "choice" ? q.options?.[v]?.[0] : q.type === "toggle" ? "Yes" : q.type === "laps" ? `${r1(M.lapAvg(v))} s` : q.type === "rating" ? `${v} of 5` : Array.isArray(v) ? v.join(", ") : v);
  function openTeam(t) {
    const r = teamRows().find((x) => x.t === t), dlg = $("[data-dialog]"); if (!r) return dlg.close();
    const ms = r.list.filter((e) => e.k === "m").sort((a, b) => a.m - b.m || a.at - b.at), secs = sheetOf("match"), facts = (e, kd) => sheetOf(kd).flatMap((s) => s.fields.filter((q) => q.type !== "sketch" && (q.type === "choice" ? q.options?.[e.v[q.id]] : M.filled(e.v[q.id]))).map((q) => `<li><span>${esc(q.label)}</span><b>${esc(showVal(q, e.v[q.id]))}</b></li>`)).join("");
    const pics = r.list.filter((e) => e.v.sketch && !window.AutoSketch.isEmpty(e.v.sketch)).sort((a, b) => a.m - b.m);
    const acts = (e) => `<span class="sh-acts"><button type="button" class="btn ghost sm" data-edit="${e.id}">Edit</button><button type="button" class="btn ghost sm" data-del="${e.id}">Delete</button></span>`;
    dlg.innerHTML = `<div class="sc-dlg"><header><div><b class="sc-num">${t}</b><h3>${esc(r.name) || `Team ${t}`}</h3></div><button type="button" class="icon-btn" data-close aria-label="Close">${IC.x}</button></header>
      ${M.describe(r.s).length ? `<div class="sh-say">${M.describe(r.s).map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : ""}
      ${ms.length > 1 ? trend(ms, secs) : ""}${ms.length ? averages(ms, secs) : ""}
      ${pics.length ? `<div class="sh-pics">${pics.map((e) => `<figure>${window.AutoSketch.picture(D.year, [e.v.sketch], `Autonomous path, ${e.k === "p" ? "from the pit" : `match ${e.m || ""}`}`)}<figcaption>${e.k === "p" ? "From the pit" : e.m ? `Match ${e.m}` : "Match"}</figcaption></figure>`).join("")}</div>` : ""}
      ${r.pit ? `<details class="sh-entry" open><summary><b>Pit sheet</b>${r.pit.by ? ` by ${esc(r.pit.by)}` : ""}</summary><ul class="sh-facts">${facts(r.pit, "pit") || "<li>Nothing filled in</li>"}</ul>${acts(r.pit)}</details>` : ""}
      ${ms.map((e) => `<details class="sh-entry"><summary><b>${e.m ? `Match ${e.m}` : "Match"}</b> ${M.points(secs, e.v).total} points${e.by ? `, by ${esc(e.by)}` : ""}</summary><ul class="sh-facts">${facts(e, "match") || "<li>Nothing filled in</li>"}</ul>${acts(e)}</details>`).join("")}</div>`;
    if (!dlg.open) dlg.showModal();
  }
  function edit(id) { const e = D.entries.find((x) => x.id === id); if (!e) return; $("[data-dialog]").close(); D.view = e.k === "p" ? "pit" : "match"; const was = draft(); if (!was.id && Object.keys(was.v).length) (D.held ||= {})[kindKey(kind())] = was; D.draft[kindKey(kind())] = { t: e.t, m: e.m || "", a: e.a, v: JSON.parse(JSON.stringify(e.v)), id: e.id }; past = []; lapAt = 0; active = "auto"; save(); render(); }
  /** The half-filled sheet from before Edit, or an empty one. */
  function held() { const k = kindKey(kind()), h = D.held?.[k]; if (h) delete D.held[k]; return h || blank(); }

  /* ---------------- Pick list ----------------
     Every scouted team, scored by what we say matters. Weights and marks are kept for each event. */
  const evKey = () => `${D.year}:${evCode()}`, us = () => window.ScoutData?.team?.() || 27254;
  const weights = () => ({ ...N.WEIGHTS, ...D.weights[D.year] }), marks = () => (D.marks[evKey()] ||= {});
  const needSheets = (what) => `<div class="sh-card sh-empty"><h3>${what}</h3><p>Save a few match sheets first, or add another scout's sheets with a code or link.</p><div class="sh-btns"><button type="button" class="btn primary" data-view="match">Open the match sheet</button><button type="button" class="btn" data-view="share">Add sheets</button></div></div>`;
  /** Teams we could pick. At a connected event that leaves out mistyped numbers. */
  const pickable = () => { const ev = !allEvents && event(), here = ev && new Set(ev.teams.map((t) => t.n)); return teamRows().filter((r) => r.t !== us() && (r.s.n || r.s.noShow) && (!here || here.has(r.t))); };
  function viewPicks() {
    const body = $("[data-body]"), rows = pickable(); if (!rows.length) { body.innerHTML = needSheets("Your pick list builds itself from match sheets"); return; }
    const w = weights();
    body.innerHTML = `<div class="sh-card"><h3>What matters to us?</h3><p class="muted">Slide up what you want in an alliance partner. 0 ignores it. The list below reorders itself.</p>
        <div class="sh-weights">${N.FACTORS.map((q) => `<label><span>${esc(q.label)}<output data-wout="${q.id}">${w[q.id]}</output></span><input type="range" min="0" max="5" step="1" value="${w[q.id]}" data-weight="${q.id}"></label>`).join("")}</div>
        <div class="sh-btns"><button type="button" class="btn ghost sm" data-wreset>Back to the starting mix</button></div></div>
      <div data-picks></div>`; paintPicks();
  }
  function pickRows() { const m = marks(); return N.rank(pickable(), weights()).map((r) => ({ ...r, mark: m[r.t] || "" })); }
  function paintPicks() {
    const box = $("[data-picks]"); if (!box) return; const all = pickRows(), order = (r) => (r.mark === "gone" ? 2 : r.mark === "no" ? 1 : 0), rows = [...all].sort((a, b) => order(a) - order(b)); let place = 0;
    box.innerHTML = `<div class="sh-bar"><span class="muted">${rows.filter((r) => !order(r)).length} teams still open</span><span class="sh-grow"></span><button type="button" class="btn sm" data-copypicks>Copy the list</button>${Object.keys(marks()).length ? `<button type="button" class="btn ghost sm" data-clearmarks>Clear marks</button>` : ""}</div>
      <ol class="sh-picks">${rows.map((r) => { const open = !order(r); if (open) place++; return `<li class="sh-card ${r.mark}"><b class="sh-place">${open ? place : r.mark === "gone" ? "Taken" : "No"}</b><div class="sh-pickmain"><button type="button" class="sh-teambtn" data-open="${r.t}"><b>${r.t}</b> <small>${esc(r.name)}</small></button>
        <p>${r.why.length ? `<span class="sh-good">${esc(r.why.join(", "))}</span>` : r.s.n ? "Nothing stands out yet" : "Hasn't played while we watched"}${r.watch.length ? ` <span class="sh-warn">Watch: ${esc(r.watch.join(", "))}</span>` : ""}</p></div>
        <span class="sh-score"><b>${Math.round(r.score)}</b><small>of 100</small><span aria-hidden="true"><i style="width:${Math.round(r.score)}%"></i></span></span>
        <span class="sh-marks" role="group" aria-label="Mark ${r.t}">${[["want", "Want"], ["no", "Avoid"], ["gone", "Taken"]].map(([k, l]) => `<button type="button" data-mark="${k}" data-t="${r.t}" aria-pressed="${r.mark === k}">${l}</button>`).join("")}</span></li>`; }).join("")}</ol>
      <p class="fine">Each part is scored against the best team you've scouted. Something you haven't seen counts as average. During alliance selection, tap <b>Taken</b> as teams get picked and the next best moves up. The list is a starting point, so talk it over.</p>`;
  }
  const picksText = () => { let i = 0; return [`${calc().name} pick list${evCode() ? `, ${event()?.name || evCode()}` : ""}`, ...pickRows().filter((r) => r.mark !== "no" && r.mark !== "gone").map((r) => `${++i}. ${r.t} ${r.name} (${Math.round(r.score)})${r.mark === "want" ? " WANT" : ""}${r.why.length ? `: ${r.why.join(", ")}` : ""}${r.watch.length ? `. Watch: ${r.watch.join(", ")}` : ""}`)].join("\n"); };

  /* ---------------- Match plan ---------------- */
  const NONE = { n: 0, noShow: 0, trouble: {}, list: [] };
  function planState() {
    const list = quals(), mineM = list.filter((m) => m.red.includes(us()) || m.blue.includes(us())), p = (D.plan[evKey()] ||= { m: 0, red: ["", ""], blue: ["", ""] });
    if (list.length && !list.some((m) => m.n === p.m)) p.m = (mineM.find((m) => m.rs == null) || mineM.at(-1) || list.find((m) => m.rs == null) || list[0]).n;
    const m = list.find((x) => x.n === p.m); return { p, list, mineM, m, red: (m ? m.red : p.red).map(Number).filter((t) => t > 0), blue: (m ? m.blue : p.blue).map(Number).filter((t) => t > 0) };
  }
  function robotFor(t, rows) {
    const r = rows.find((x) => x.t === t) || { t, s: NONE, list: [], name: teamName(t), opr: event()?.teams.find((x) => x.n === t)?.opr }, mineOwn = t === us() && !r.s.n && D.own[evKey()] > 0;
    return { ...r, est: mineOwn ? { mean: +D.own[evKey()], sd: 6 + 0.3 * D.own[evKey()], from: "your number" } : N.estimate(r.s, r.opr) };
  }
  const planNote = () => { const st = planState(); return `${evKey()}:${st.m ? st.m.n : [...st.red, "v", ...st.blue].join("-")}`; };
  function viewStrategy() {
    const st = planState(), body = $("[data-body]");
    body.innerHTML = `<div class="sh-card sh-planhead"><h3>Plan a match</h3>${st.list.length ? `<label class="sh-in"><span>Match</span><select class="input select" data-planm>${st.list.map((m) => `<option value="${m.n}"${m.n === st.p.m ? " selected" : ""}>Q${m.n}: ${m.red.join(" + ")} v ${m.blue.join(" + ")}${st.mineM.includes(m) ? " (us)" : ""}</option>`).join("")}</select></label>`
      : `<div class="sh-sides">${["red", "blue"].map((c) => `<fieldset class="${c}"><legend>${c === "red" ? "Red" : "Blue"}</legend>${[0, 1].map((i) => `<label class="sh-in"><span>Team ${i + 1}</span><input class="input" type="number" min="1" max="99999" inputmode="numeric" data-plant="${c}" data-i="${i}" value="${esc(st.p[c][i])}"></label>`).join("")}</fieldset>`).join("")}</div>`}
      <label class="sh-in sh-own"><span>What we score (if we don't scout ourselves)</span><input class="input" type="number" min="0" max="999" inputmode="decimal" data-own value="${esc(D.own[evKey()] ?? "")}" placeholder="Points a match"></label></div><div data-strategy></div>`; paintStrategy();
  }
  function paintStrategy() {
    const box = $("[data-strategy]"), st = planState(), rows = teamRows(); if (!box) return; if (!st.red.length || !st.blue.length) { box.innerHTML = `<div class="sh-card"><p class="muted">Type at least one team on each side to see the plan.</p></div>`; return; }
    const red = st.red.map((t) => robotFor(t, rows)), blue = st.blue.map((t) => robotFor(t, rows)), pr = N.predict(red.map((r) => r.est), blue.map((r) => r.est)), side = st.blue.includes(us()) ? "blue" : "red", ours = side === "red" ? red : blue, theirs = side === "red" ? blue : red, win = pr.win == null ? null : side === "red" ? pr.win : 1 - pr.win, pc = Math.round((win ?? 0) * 100), here = st.red.includes(us()) || st.blue.includes(us());
    const tips = N.plan(ours, theirs, win, us()), paths = ours.filter((r) => sketches(r.list).length);
    const card = (r) => `<li><button type="button" class="sh-teambtn" data-open="${r.t}" ${r.list.length ? "" : "disabled"}><b>${r.t}</b> <small>${esc(r.name)}${r.t === us() ? " (us)" : ""}</small></button><b class="sh-est">${r.est ? Math.round(r.est.mean) : "?"}</b><small class="sh-from">${r.est ? `from ${r.est.from}` : "no sheets yet"}</small>${r.s.n ? `<span class="sh-parts">Auto ${r1(r.s.auto)} · TeleOp ${r1(r.s.teleop)} · End ${r1(r.s.end)}</span>` : ""}</li>`;
    box.innerHTML = `<div class="sh-versus">${[["red", "Red", red, pr.red], ["blue", "Blue", blue, pr.blue]].map(([c, l, list, s]) => `<section class="sh-card ${c}"><header><h3>${l}${c === side && here ? " (us)" : ""}</h3><b>${s.unknown === list.length ? "?" : `${s.unknown ? "over " : "about "}${Math.round(s.mean)}`}</b></header><ul>${list.map(card).join("")}</ul></section>`).join("")}</div>
      <div class="sh-card">${win == null ? `<p><b>Can't guess the winner yet.</b> At least one robot has no sheets${event() ? " and no OPR" : ""}.</p>` : `<p class="sh-win"><b>${here ? "Our" : "Red's"} chance to win: about ${pc}%</b></p><div class="sh-winbar" aria-hidden="true"><i style="width:${pc}%"></i></div>`}
        <h4>${here ? "Our plan" : "What to know, from red's side"}</h4><dl class="sh-tips">${tips.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>${paths.length === 2 ? together(paths) : ""}</div>
      <div class="sh-card"><label class="sh-in"><span>Notes for the drive team</span><textarea class="textarea" rows="4" maxlength="1500" data-plannote placeholder="Who starts where, who scores what, and who does endgame first.">${esc(D.notes[planNote()] || "")}</textarea></label><div class="sh-btns"><button type="button" class="btn" data-printplan>${IC.print} Print this plan</button><button type="button" class="btn ghost" data-copyplan>Copy as text</button></div></div>
      <p class="fine">Scores add up what each robot usually does, so fouls and points robots earn together aren't included. OPR is a guess from alliance scores.</p>`;
  }
  /** The plan on screen, in plain lines, for printing or a message. */
  function planLines() {
    const st = planState(), rows = teamRows(), box = $("[data-strategy]"), line = (t) => { const r = robotFor(t, rows); return `${t} ${r.name}: ${r.est ? `about ${Math.round(r.est.mean)} points` : "not scouted"}${r.s.n ? ` (auto ${r1(r.s.auto)}, TeleOp ${r1(r.s.teleop)}, end ${r1(r.s.end)})` : ""}`; };
    return { title: `${st.m ? `Match ${st.m.n}` : "Match"} plan`, red: st.red.map(line), blue: st.blue.map(line), win: $(".sh-win", box)?.textContent || "", tips: $$(".sh-tips > div", box).map((d) => [$("dt", d).textContent, $("dd", d).textContent]), note: D.notes[planNote()] || "" };
  }
  function printPlan() {
    const p = planLines(); document.querySelector(".sh-paper")?.remove(); const el = document.createElement("div"); el.className = "sh-paper plan";
    el.innerHTML = `<header><b>${esc(p.title)}</b><span>${esc(calc().name)} · Steel Surge 27254</span></header><div class="cols"><section><h4>Red</h4>${p.red.map((x) => `<p>${esc(x)}</p>`).join("")}</section><section><h4>Blue</h4>${p.blue.map((x) => `<p>${esc(x)}</p>`).join("")}</section></div>${p.win ? `<p><b>${esc(p.win)}</b></p>` : ""}<section><h4>Plan</h4>${p.tips.map(([a, b]) => `<p><b>${esc(a)}.</b> ${esc(b)}</p>`).join("")}</section><section><h4>Notes</h4><p class="pre">${esc(p.note)}</p><div class="lines"></div><div class="lines"></div><div class="lines"></div></section><section class="map"><img src="${window.AutoSketch.map(D.year)}" alt=""></section>`;
    showPaper(el);
  }

  /* ---------------- Check our data ---------------- */
  let gapsAll = false;
  function viewCheck() {
    const body = $("[data-body]"), ms = quals(), here = D.entries.filter((e) => e.y === D.year && (!evCode() || e.ev === evCode())), ev = event(), teams = ev ? ev.teams.map((t) => t.n) : [...new Set(here.map((e) => e.t))];
    if (!here.length && !ev) { body.innerHTML = needSheets("Nothing to check yet"); return; }
    const pr = N.problems(sheetOf("match"), here.filter((e) => e.k === "m"), ms), cov = N.coverage(teams, here, ms, us()), low = cov.filter((c) => !c.ok), pits = cov.filter((c) => !c.pit), done = cov.length - low.length;
    const by = new Map(); for (const e of here.filter((x) => x.k === "m")) by.set(e.by || "No name", (by.get(e.by || "No name") || 0) + 1);
    body.innerHTML = `<div class="sh-stats"><div class="sh-card"><b>${done} of ${cov.length}</b><span>teams seen 3 or more times</span></div><div class="sh-card"><b>${cov.length - pits.length} of ${cov.length}</b><span>pits visited</span></div><div class="sh-card"><b>${pr.checked ? `${pr.close} of ${pr.checked}` : "—"}</b><span>${pr.checked ? "alliance scores we counted right" : ms.length ? "alliance scores checked. Scout every robot on one alliance to check it." : "Connect an event to check against real scores"}</span></div></div>
      <section class="sh-card"><h3>${pr.list.length ? `${pr.list.length} thing${pr.list.length === 1 ? "" : "s"} to look at` : "No mistakes found"}</h3>${pr.list.length ? `<ul class="sh-issues">${pr.list.slice(0, 40).map((q) => `<li><div><b>${esc(q.title)}</b><p>${esc(q.text)}</p></div><span class="sh-acts">${q.ids.map((id) => { const e = D.entries.find((x) => x.id === id); return `<button type="button" class="btn ghost sm" data-edit="${esc(id)}">Open ${e.t}${e.by ? `, ${esc(e.by)}` : ""}</button>`; }).join("")}</span></li>`).join("")}</ul>` : `<p class="muted">We look for team numbers that weren't in the match, scouts who disagree, and totals that don't match the real score.</p>`}</section>
      <section class="sh-card"><h3>Who to scout next</h3>${low.length ? `<ul class="sh-issues">${(gapsAll ? low : low.slice(0, 10)).map((c) => `<li><div><b>${c.t}</b> ${esc(teamName(c.t))}<p>${c.n ? `Seen ${c.n === 1 ? "once" : "twice"}` : "Not seen yet"}${ms.length ? (c.next ? `, plays next in Q${c.next}` : ", no matches left") : ""}${c.pit ? ", pit visited" : ""}</p></div>${c.pit ? "" : `<button type="button" class="btn ghost sm" data-pitfor="${c.t}" aria-label="Start a pit sheet for ${c.t}">Start a pit sheet</button>`}</li>`).join("")}</ul>${low.length > 10 ? `<button type="button" class="btn ghost sm" data-gapsall>${gapsAll ? "Show fewer" : `Show all ${low.length}`}</button>` : ""}` : `<p><b>Every team has been seen at least three times.</b></p>`}</section>
      ${by.size ? `<section class="sh-card"><h3>Sheets from each scout</h3><ul class="sh-facts">${[...by].sort((a, b) => b[1] - a[1]).map(([n, c]) => `<li><span>${esc(n)}</span><b>${c}</b></li>`).join("")}</ul></section>` : ""}`;
  }

  /* ---------------- Path planner ---------------- */
  let planId = "", palId = "";
  const lib = () => (D.lib === "rr" ? "rr" : "pedro"), LIBS = {
    pedro: 'A whole autonomous for <a href="https://pedropathing.com/docs/pathing" target="_blank" rel="noopener">Pedro Pathing 3</a>, with its Ivy commands. It won\'t work with Pedro 2. x is to the right and y is away from the audience, from the corner on the audience\'s left. Tune Pedro first, check the directions, and start slowly.',
    rr: 'A starting point for <a href="https://rr.brott.dev/" target="_blank" rel="noopener">Road Runner 1.0</a>. Inches from the middle of the field: x to the right and y away from the audience. Check that your robot uses the same directions, and start slowly.' };
  /** A real robot's speed, from the drivetrain saved in Robot calculators: 80% of its top speed, because batteries sag and paths curve. */
  function botSpeed() {
    const d = read("ss-robotcalc")?.dt, RM = window.RobotMath; if (!d || !RM) return null;
    try { const m = RM.motor(d.motor), r = m && RM.drivetrain({ m, ext: RM.gearRatio(d.stages), wheelD: d.wheelD, motors: d.motors, mass: d.mass, mu: d.wheel === "traction" ? 1 : 0.7 }); return r ? { v: Math.round((r.top * 0.8) / 0.0254), a: Math.round(((r.push / d.mass) * 0.5) / 0.0254) } : null; } catch { return null; }
  }
  function viewPlanner() {
    const body = $("[data-body]"), list = D.plans.filter((p) => p.y === D.year); let p = list.find((x) => x.id === planId) || list[0]; planId = p?.id || "";
    body.innerHTML = `<div class="sh-plan">
      <div class="sh-card" data-plan></div>
      <div class="sh-plan-side">
        <div class="sh-card"><h3>Your ${esc(calc().name)} paths</h3><ul class="sh-plans">${list.map((x) => `<li><button type="button" data-openplan="${x.id}" aria-pressed="${x.id === planId}">${esc(x.name)}</button><button type="button" class="icon-btn" data-delplan="${x.id}" aria-label="Delete ${esc(x.name)}">${IC.x}</button></li>`).join("") || `<li class="muted">Nothing saved yet. Draw a path and it saves itself.</li>`}</ul>
          <label class="sh-in"><span>Name</span><input class="input" maxlength="40" data-planname value="${esc(p?.name || "")}" placeholder="e.g. Red left, 4 pieces"></label>
          <div class="sh-btns"><button type="button" class="btn sm" data-newplan>New path</button><button type="button" class="btn sm" data-png>${IC.dl} Picture</button></div></div>
        <div class="sh-card"><h3>Check it against your partner</h3><label class="sh-in"><span>Your partner's path</span><select class="input select" data-partner></select></label><p class="fine">Draw it as another path on this map, or save it as its own path. Both robots start at the same time.</p>${botSpeed() ? `<button type="button" class="btn sm" data-myspeed>Use the drivetrain from Robot calculators</button>` : ""}</div>
        <div class="sh-card"><h3>Use it in code</h3><div class="sh-seg" role="group" aria-label="Which library">${[["pedro", "Pedro Pathing"], ["rr", "Road Runner"]].map(([k, l]) => `<button type="button" data-lib="${k}" aria-pressed="${k === lib()}">${l}</button>`).join("")}</div><p class="muted" data-libnote></p><pre class="sh-code" tabindex="0" data-code></pre><button type="button" class="btn sm" data-copycode>Copy code</button></div>
      </div></div>`;
    pad?.destroy();
    const PM = window.PathModel, code = () => { const o = { follow: pad.robot().follow, name: $("[data-planname]").value.trim() || "Planned Auto" }; $("[data-code]").textContent = PM[lib() === "rr" ? "roadRunner" : "pedro"](pad.route(), o) || "// Draw a path to see its code"; $("[data-libnote]").innerHTML = LIBS[lib()]; };
    /** The paths a partner could be driving: others on this map, then other saved ones. */
    const partners = () => { const s = pad.get().routes, l = s.map((r, i) => ({ v: `r${i}`, l: `Path ${"ABCD"[i]} on this map`, r })).filter((x, i) => i !== pad.current() && x.r.pts.length); for (const q of D.plans) if (q.y === D.year && q.id !== planId && q.s?.routes?.[0]?.pts?.length) l.push({ v: q.id, l: q.name, r: M.cleanSketch(q.s).routes[0] }); return l; };
    const pals = () => { const sel = $("[data-partner]"), l = partners(); if (!l.some((x) => x.v === palId)) palId = ""; sel.innerHTML = `<option value="">Don't check a partner</option>${l.map((x) => `<option value="${esc(x.v)}"${x.v === palId ? " selected" : ""}>${esc(x.l)}</option>`).join("")}`; const r = l.find((x) => x.v === palId)?.r || null, k = JSON.stringify(r); if (k !== palKey) { palKey = k; pad.setPartner(r); } };
    let palKey = "null";
    pad = window.AutoSketch.mount($("[data-plan]"), { year: D.year, name: calc().name, data: p?.s, flip: M.extras(D.year).flip, full: true, robot: D.bot, onRobot: (b) => { D.bot = b; save(); if (pad) code(); }, onChange: (s) => {
      let q = D.plans.find((x) => x.id === planId);
      if (!q) { if (window.AutoSketch.isEmpty(s)) return; q = { id: uid(), y: D.year, name: $("[data-planname]").value.trim() || `Path ${list.length + 1}` }; D.plans.push(q); planId = q.id; q.s = s; save(); $("[data-planname]").value = q.name; $(".sh-plans").innerHTML = D.plans.filter((x) => x.y === D.year).map((x) => `<li><button type="button" data-openplan="${x.id}" aria-pressed="${x.id === planId}">${esc(x.name)}</button><button type="button" class="icon-btn" data-delplan="${x.id}" aria-label="Delete ${esc(x.name)}">${IC.x}</button></li>`).join(""); }
      q.s = s; save(); code(); pals();
    } });
    $("[data-plan]").addEventListener("click", () => setTimeout(() => { if (pad && $("[data-code]")) { code(); pals(); } })); code(); pals(); $("[data-partner]").addEventListener("change", (e) => { palId = e.target.value; pals(); });
    body.querySelectorAll("[data-lib]").forEach((b) => b.addEventListener("click", () => { D.lib = b.dataset.lib; save(); body.querySelectorAll("[data-lib]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); code(); }));
    $("[data-myspeed]")?.addEventListener("click", () => { const b = botSpeed(); if (b) { pad.setRobot(b); toast(`Set to ${b.v} in/s, from your drivetrain.`); } });
  }

  /* ---------------- Customize ---------------- */
  let cKind = "match"; host.addEventListener("change", (e) => { if (D.view === "custom" && !e.target.closest(".sh-top")) shareSetup(); }); host.addEventListener("click", (e) => { if (D.view === "custom" && e.target.closest("[data-body] button")) shareSetup(); });
  const shareSetup = () => { if (TR?.host) setTimeout(() => share([`c.${cKind}`])); }; // the host's questions go to everyone in the room
  const cust = () => (D.custom[kindKey(cKind)] ||= {});
  function viewCustom() {
    const body = $("[data-body]"), secs = sheetOf(cKind), c = custom(cKind), on = secs.flatMap((s) => s.fields).filter((q) => q.on).length;
    body.innerHTML = `
      <div class="sh-card"><h3>Make the sheet yours</h3><p class="muted">Pick how much to track, then switch questions on or off, rename them, move them, or add your own. Changes save as you go, and only affect ${esc(calc().name)}.</p>
        <div class="sh-btns"><div class="sh-seg" role="group" aria-label="Which sheet">${[["match", "Match sheet"], ["pit", "Pit sheet"]].map(([k, l]) => `<button type="button" data-ckind="${k}" aria-pressed="${k === cKind}">${l}</button>`).join("")}</div>
        <div class="sh-seg" role="group" aria-label="How much to track">${[["quick", "Quick"], ["standard", "Standard"], ["depth", "In depth"]].map(([k, l]) => `<button type="button" data-level="${k}" aria-pressed="${(c.level || "depth") === k}">${l}</button>`).join("")}</div></div>
        <p class="fine"><b>${on}</b> questions on this sheet. New scouts do best with Quick.</p></div>
      <div class="sh-cols">${secs.map((s) => `<section class="sh-card sh-csec" data-csec="${s.id}"><h3>${esc(s.label)}</h3><ul>${s.fields.map((q, i) => `<li class="${q.on ? "" : "off"}" data-cf="${esc(q.id)}"><label class="sh-switch"><input type="checkbox" data-con ${q.on ? "checked" : ""} aria-label="Show ${esc(q.label)}"><i aria-hidden="true"></i></label><span><input class="input" data-clabel value="${esc(q.label)}" maxlength="80" aria-label="Question wording"><small>${q.type === "sketch" ? "Field map" : M.TYPES[q.type]}${q.pts ? ` · ${q.pts} points` : ""}${q.own ? " · yours" : ""}</small></span><span class="sh-move"><button type="button" class="icon-btn" data-cmove="-1" ${i ? "" : "disabled"} aria-label="Move up: ${esc(q.label)}">${IC.up}</button><button type="button" class="icon-btn" data-cmove="1" ${i < s.fields.length - 1 ? "" : "disabled"} aria-label="Move down: ${esc(q.label)}">${IC.down}</button>${q.own ? `<button type="button" class="icon-btn" data-cdel aria-label="Delete ${esc(q.label)}">${IC.x}</button>` : ""}</span></li>`).join("")}</ul>
        <form class="sh-addf" data-addf><input class="input" name="label" placeholder="Your own question" maxlength="80" required aria-label="New question for ${esc(s.label)}"><select class="input select" name="type" aria-label="Answer type">${Object.entries(M.TYPES).filter(([k]) => k !== "laps").map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select><input class="input" name="pts" type="number" min="0" max="200" placeholder="Points" aria-label="Points each (optional)"><input class="input wide" name="opts" placeholder="Choices, separated by commas" maxlength="300" aria-label="Choices, separated by commas" hidden><button class="btn sm" type="submit">Add</button></form></section>`).join("")}</div>
      <div class="sh-btns"><button type="button" class="btn" data-sharesetup>${IC.link} Share this setup</button><button type="button" class="btn" data-print="${cKind}">${IC.print} Print blank sheets</button><button type="button" class="btn ghost" data-creset>Back to the built-in sheet</button></div>`;
  }

  /* ---------------- Share ---------------- */
  const pageUrl = () => `${location.origin}${location.pathname}`;
  const packUrl = async (o) => `${pageUrl()}#sheets-add=${await window.ScoutData.pack(o)}`;
  let qrs = [], qrAt = 0, qrOnly = "new";
  const QR_MAX = 1100; // bigger codes get hard to scan from a screen
  async function makeQrs() {
    const list = mine().sort((a, b) => a.at - b.at).filter((e) => qrOnly === "all" || e.by === D.by), out = []; let group = [];
    const flush = async () => { if (group.length) out.push({ url: await packUrl({ e: group }), n: group.length }); group = []; };
    for (const e of qrOnly === "last" ? list.slice(-1) : list) { group.push(e); if (group.length > 1 && (await packUrl({ e: group })).length > QR_MAX) { group.pop(); await flush(); group = [e]; } }
    await flush(); return out;
  }
  async function viewShare() {
    const body = $("[data-body]"), n = mine().length, names = D.names.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 30), sched = quals();
    body.innerHTML = `<div class="sh-share">
      <section class="sh-card"><h3>Combine your scouts' sheets</h3><p class="muted">${TR?.inRoom ? "You're in a team room, so sheets are already shared. Codes are the backup for when there's no internet." : "Sheets stay on each device. A team room (above) shares them live."} To combine them by hand, show a code and scan it with the camera on your main laptop or tablet. It works without internet once the page has been opened there. Nothing is overwritten unless it's a newer copy of the same sheet.</p>
        ${n ? `<div class="sh-seg" role="group" aria-label="Which sheets">${[["last", "Latest sheet"], ["new", "My sheets"], ["all", "Everyone's"]].map(([k, l]) => `<button type="button" data-qr="${k}" aria-pressed="${k === qrOnly}">${l}</button>`).join("")}</div><div class="sh-qr" data-qrbox></div>` : `<p><b>No ${esc(calc().name)} sheets on this device yet.</b></p>`}
        <div class="sh-btns"><button type="button" class="btn" data-link ${n ? "" : "disabled"}>${IC.link} Copy a link</button><button type="button" class="btn" data-csv ${n ? "" : "disabled"}>${IC.dl} Spreadsheet (CSV)</button><button type="button" class="btn" data-backup ${D.entries.length ? "" : "disabled"}>${IC.dl} Backup file</button><button type="button" class="btn ghost" data-pickfile>Open a backup</button><input type="file" accept="application/json,.json" data-restore class="sr-only" tabindex="-1" aria-label="Choose a backup file"></div></section>
      <section class="sh-card"><h3>Who scouts what</h3><p class="muted">Type your scouts' first names. It shares the matches evenly, gives breaks, and skips our own robot.</p>
        <label class="sh-in"><span>Scouts, separated by commas</span><input class="input" data-names value="${esc(D.names)}" maxlength="400" placeholder="Four or more works best"></label>
        ${!sched.length ? `<p class="fine">${evCode() ? "The match schedule isn't posted yet. It usually appears the morning of the event." : "Connect an event at the top to use its match schedule."}</p>` : names.length ? assignTable(sched, names) : ""}</section>
      <section class="sh-card"><h3>Paper sheets</h3><p class="muted">For a dead battery or a new scout. Each page has every question on your sheet and a field map to draw on.</p><div class="sh-btns"><button type="button" class="btn" data-print="match">${IC.print} Print match sheet</button><button type="button" class="btn" data-print="pit">${IC.print} Print pit sheet</button></div></section>
      <section class="sh-card"><h3>Start over</h3><p class="muted">Deletes every ${esc(calc().name)} sheet on this device. Save a backup first.</p><button type="button" class="btn ghost" data-wipeall ${D.entries.some((e) => e.y === D.year) ? "" : "disabled"}>Delete ${D.entries.filter((e) => e.y === D.year).length} sheets</button></section></div>`;
    if (n) { qrs = await makeQrs(); qrAt = 0; paintQr(); }
  }
  function paintQr() {
    const box = $("[data-qrbox]"); if (!box) return; const q = qrs[qrAt]; if (!q) { box.innerHTML = `<p class="muted">None saved under ${D.by ? `"${esc(D.by)}"` : "your name"}. Try Everyone's.</p>`; return; }
    let svg; try { svg = window.QR.svg(q.url, "QR code with your scouting sheets"); } catch { svg = `<p class="muted">This sheet is too long for a code. Use a link instead.</p>`; }
    box.innerHTML = `${svg}<div class="sh-btns"><span class="muted">${q.n} sheet${q.n === 1 ? "" : "s"}${qrs.length > 1 ? `, code ${qrAt + 1} of ${qrs.length}` : ""}</span>${qrs.length > 1 ? `<button type="button" class="btn sm" data-qrnext="-1" ${qrAt ? "" : "disabled"}>Back</button><button type="button" class="btn sm" data-qrnext="1" ${qrAt < qrs.length - 1 ? "" : "disabled"}>Next code</button>` : ""}</div>`;
  }
  function assignTable(sched, names) {
    const us = window.ScoutData?.team?.() || 27254, plan = M.assign(sched, names, us), open = plan.some((p) => p.seats.some((s) => !s.who));
    return `${open ? `<p class="fine">With ${names.length} scout${names.length === 1 ? "" : "s"}, some robots aren't covered. Four covers every match.</p>` : ""}<div class="sc-table-wrap sh-assign" tabindex="0" role="region" aria-label="Scouting assignments"><table class="sc-table"><thead><tr><th scope="col"><span>Match</span></th><th scope="col"><span>Red</span></th><th scope="col"><span>Blue</span></th></tr></thead><tbody>${plan.map((p) => `<tr><th scope="row"><b>Q${p.m.n}</b></th>${["red", "blue"].map((c) => `<td>${p.seats.filter((s) => s.color === c).map((s) => `<span class="sh-asg ${c}"><b>${s.team}</b> ${s.who ? esc(s.who) : "open"}</span>`).join("")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  const download = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  function addShared(o, from) {
    const had = new Set(D.entries.map((e) => e.id)), r = M.merge(D.entries, o?.e); D.entries = r.entries.map((e) => { const g = !had.has(e.id) && gone()[e.id]; if (!g) return e; delete D.gone[e.id]; return { ...e, at: Math.max(e.at, g[0] + 1) }; }); share(D.entries.map((e) => e.id)); let years = (Array.isArray(o?.e) ? o.e : []).map((e) => +e?.y).filter((y) => SEASONS.some((s) => s.year === y));
    let setups = 0; for (const [k, c] of Object.entries(o?.c && typeof o.c === "object" ? o.c : {})) { const m = /^(20\d\d):(match|pit)$/.exec(k); if (!m || !SEASONS.some((s) => s.year === +m[1])) continue; if (D.custom[k] && Object.keys(D.custom[k]).length && !confirm(`Replace your ${label(+m[1])} ${m[2]} sheet setup with the one you opened?`)) continue; D.custom[k] = M.cleanCustom(c); setups++; years.push(+m[1]); }
    if (years.length) D.year = years[years.length - 1]; D.view = setups && !r.added && !r.updated ? "match" : "results"; save();
    const ev = (Array.isArray(o?.e) ? o.e : []).at?.(-1)?.ev; if (ev && !D.ev[D.year] && /^[\w -]{1,40}$/.test(ev)) D.ev[D.year] = ev; save();
    toast(setups ? "Your sheet setup is updated." : r.added || r.updated ? `Added ${r.added} sheet${r.added === 1 ? "" : "s"}${r.updated ? ` and updated ${r.updated}` : ""}${from ? ` from ${from}` : ""}.` : "You already have all of those sheets.");
  }
  async function fromHash() {
    const m = location.hash.match(/^#sheets-add=([\w-]+)$/); if (!m) return; history.replaceState(null, "", `${location.pathname}${location.search}#sheets`);
    try { addShared(await window.ScoutData.unpack(m[1])); } catch { toast("That code or link looks broken. Ask them to make a new one."); }
  }

  /* ---------------- Paper ---------------- */
  function printSheet(k) {
    document.querySelector(".sh-paper")?.remove(); const secs = sheetOf(k), p = document.createElement("div"); p.className = "sh-paper";
    const box = (q) => (q.type === "count" ? `<span class="tally"></span>` : q.type === "toggle" ? `<span class="opts"><i></i>Yes</span>` : q.type === "choice" ? `<span class="opts">${q.options.map((o) => `<span><i></i>${esc(o[0])}${o[1] ? ` (${o[1]})` : ""}</span>`).join(" ")}</span>` : q.type === "multi" ? `<span class="opts">${q.options.map((o) => `<span><i></i>${esc(o)}</span>`).join(" ")}</span>` : q.type === "rating" ? `<span class="opts">1 &nbsp; 2 &nbsp; 3 &nbsp; 4 &nbsp; 5</span>` : q.type === "text" ? `<span class="lines"></span>` : `<span class="tally short"></span>`);
    const sk = secs.some((s) => s.fields.some((q) => q.on && q.type === "sketch"));
    p.innerHTML = `<header><b>${esc(calc().name)} ${k === "pit" ? "pit" : "match"} sheet</b><span>${label(D.year)} · Steel Surge 27254</span></header><div class="ids">${(k === "match" ? ["Match", "Team", "Alliance", "Scout"] : ["Team", "Event", "Scout"]).map((x) => `<span>${x}</span>`).join("")}</div>
      <div class="cols">${sk ? `<section class="map"><h4>Draw the autonomous path</h4><img src="${window.AutoSketch.map(D.year)}" alt=""></section>` : ""}${secs.map((s) => `<section><h4>${esc(s.label)}</h4>${shown(s).map((q) => `<div class="q ${q.type}"><span>${esc(q.label)}${q.pts ? ` <em>${q.pts} pt${q.pts === 1 ? "" : "s"}</em>` : ""}</span>${box(q)}</div>`).join("")}</section>`).join("")}</div>`;
    showPaper(p);
  }
  function showPaper(p) {
    document.body.append(p); document.documentElement.classList.add("sh-printing");
    const done = () => { document.documentElement.classList.remove("sh-printing"); p.remove(); removeEventListener("afterprint", done); }; addEventListener("afterprint", done);
    const img = p.querySelector("img"), go = () => { window.print(); setTimeout(() => { if (p.isConnected && !matchMedia("print").matches) done(); }, 60000); }; if (img && !img.complete) { img.onload = img.onerror = go; } else go();
  }

  /* ---------------- Frame ---------------- */
  const VIEWS = { match: ["Match sheet", viewForm], pit: ["Pit sheet", viewForm], results: ["Results", viewResults], picks: ["Pick list", viewPicks], plan: ["Match plan", viewStrategy], check: ["Check our data", viewCheck], planner: ["Path planner", viewPlanner], custom: ["Customize", viewCustom], share: ["Share and print", viewShare] };
  function render() {
    if (!VIEWS[D.view]) D.view = "match"; pad?.destroy(); pad = null; const ev = event(), code = evCode(), last = read("ss-scout")?.last;
    host.innerHTML = `
      <h2 class="sr-only">Scouting sheets</h2>
      <div class="sh-top sh-card">
        <label class="sh-in"><span>Season</span><select class="input select" data-year>${SEASONS.map((s) => `<option value="${s.year}"${s.year === D.year ? " selected" : ""}>${label(s.year)} · ${esc(s.name)}</option>`).join("")}</select></label>
        <div class="sh-ev">${code ? `<span class="sh-evname"><b>${esc(ev?.name || code)}</b><small>${ev ? `${ev.teams.length} teams${quals().length ? `, ${quals().length} matches. Team numbers fill in by themselves.` : ". Schedule not posted yet."}` : "Name only"}</small></span><button type="button" class="btn ghost sm" data-evrefresh ${ev ? "" : "hidden"}>Refresh</button><button type="button" class="btn ghost sm" data-evoff>Change</button>`
          : `<form data-evform><label class="sh-in"><span>Event (optional)</span><input class="input" name="code" maxlength="200" autocapitalize="characters" autocomplete="off" placeholder="Code, e.g. USPACOQ1"></label><button class="btn sm" type="submit">Connect</button>${last?.season === D.year ? `<button type="button" class="btn ghost sm" data-evuse="${esc(last.code)}">Use ${esc(last.code)}</button>` : ""}</form>`}</div>
        <button type="button" class="btn sm sh-fullbtn" data-fullscreen aria-pressed="${full}">${IC.full}<span>${full ? "Exit full screen" : "Full screen"}</span></button>
      </div>
      <div class="sc-views" role="tablist" aria-label="Scouting sheet views">${Object.entries(VIEWS).map(([k, [l]]) => `<button type="button" role="tab" data-view="${k}" aria-selected="${D.view === k}" tabindex="${D.view === k ? 0 : -1}">${l}</button>`).join("")}</div>
      <div data-body role="tabpanel" aria-label="${VIEWS[D.view][0]}"></div><dialog class="sc-dialog sh-dialog" data-dialog aria-label="Team details"></dialog>`;
    VIEWS[D.view][1](); $('.sc-views [aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  const go = (v) => { D.view = v; past = []; if (v === "match" || v === "pit") active = v === "pit" ? "robot" : "auto"; if (v === "match") carryOn(); save(); render(); };
  function setFull(on) { full = on; host.classList.toggle("sh-big", on); document.documentElement.classList.toggle("sh-lock", on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); const b = $("[data-fullscreen]"); if (b) { b.setAttribute("aria-pressed", String(on)); $("span", b).textContent = on ? "Exit full screen" : "Full screen"; } }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && full) setFull(false); });

  host.addEventListener("click", async (e) => {
    if (e.target.closest("[data-pickfile]")) return $("[data-restore]").click();
    const dlg = $("[data-dialog]"); if (e.target === dlg) return dlg.close();
    const b = e.target.closest("button"); if (!b || b.closest(".as")) return; const d = b.dataset, fid = b.closest("[data-f]")?.dataset.f, v = fid && draft().v[fid];
    if (fid && b.closest(".sh-form")) {
      const [q] = findField(fid);
      if (d.add) { const n = Math.max(0, Math.min(q.max || 999, (v || 0) + +d.add)); if (n !== (v || 0)) { setVal(fid, n || undefined); if (d.add > 0) navigator.vibrate?.(12); } return; }
      if ("toggle" in d) return setVal(fid, v ? undefined : true);
      if (d.opt) return setVal(fid, v === +d.opt ? undefined : +d.opt);
      if (d.any) { const l = Array.isArray(v) ? v : [], n = l.includes(d.any) ? l.filter((x) => x !== d.any) : [...l, d.any]; return setVal(fid, n.length ? n : undefined); }
      if (d.rate) return setVal(fid, v === +d.rate ? undefined : +d.rate);
      if ("lap" in d) { const t = Date.now(); if (lapAt) setVal(fid, [...(Array.isArray(v) ? v : []), Math.round((t - lapAt) / 100) / 10].slice(-60)); lapAt = t; return paintField(fid); }
      if ("lapstop" in d) { lapAt = 0; setVal(fid, undefined); return; }
    }
    if (d.view) return go(d.view);
    if (d.go) return setActive(d.go);
    if ("save" in d) return saveEntry();
    if ("undoV" in d) return undo();
    if ("wipe" in d) { if (!Object.keys(draft().v).length || confirm("Clear this sheet?")) { draft().v = {}; past = []; lapAt = 0; save(); viewForm(); } return; }
    if ("cancel" in d) { D.draft[kindKey(kind())] = held(); past = []; lapAt = 0; save(); return viewForm(); }
    if ("clockBtn" in d) return startClock();
    if ("fullscreen" in d) return setFull(!full);
    if ("evoff" in d) return connect("");
    if ("evrefresh" in d) { b.disabled = true; const ok = await connect(evCode(), true); b.disabled = false; return toast(ok === false ? "Couldn't reach the event data, so this is the saved copy." : "Event updated."); }
    if (d.evuse) return connect(d.evuse);
    if (d.sort) { sortBy = d.sort; viewResults(); return $(`[data-sort="${d.sort}"]`)?.focus(); }
    if (d.open) return openTeam(+d.open);
    if ("close" in d) return dlg.close();
    if (d.edit) return edit(d.edit);
    if (d.del) { const x = D.entries.find((y) => y.id === d.del); if (x && confirm("Delete this sheet? This can't be undone.")) { D.entries = D.entries.filter((y) => y !== x); forget(x); save(); openTeam(x.t); VIEWS[D.view][1](); } return; }
    if (d.mark) { const m = marks(); if (m[d.t] === d.mark) delete m[d.t]; else m[d.t] = d.mark; save(); paintPicks(); return $(`[data-mark="${d.mark}"][data-t="${d.t}"]`)?.focus({ preventScroll: true }); }
    if ("clearmarks" in d) { if (confirm("Clear every Want, Avoid and Taken mark for this event?")) { delete D.marks[evKey()]; save(); paintPicks(); } return; }
    if ("wreset" in d) { delete D.weights[D.year]; save(); viewPicks(); return $("[data-wreset]")?.focus(); }
    if ("copypicks" in d || "copyplan" in d) { let text; if ("copypicks" in d) text = picksText(); else { const p = planLines(); text = [p.title, "", "Red", ...p.red, "", "Blue", ...p.blue, "", p.win, ...p.tips.map(([a, c]) => `${a}: ${c}`), ...(p.note ? ["", "Notes", p.note] : [])].join("\n"); } try { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a message or your notes."); } catch { prompt("Copy this:", text); } return; }
    if ("printplan" in d) return printPlan();
    if ("gapsall" in d) { gapsAll = !gapsAll; viewCheck(); return $("[data-gapsall]")?.focus(); }
    if (d.pitfor) { const k = `${D.year}:pit`, old = D.draft[k]; if (old && Object.keys(old.v || {}).length && old.t !== +d.pitfor && !confirm(`Your unsaved pit sheet${old.t ? ` for ${old.t}` : ""} will be cleared. Go on?`)) return; if (!old || old.t !== +d.pitfor) D.draft[k] = { ...blank(), t: +d.pitfor }; return go("pit"); }
    if ("allev" in d) { allEvents = true; return viewResults(); }
    if ("csv" in d) { for (const [k, s] of [["m", "match"], ["p", "pit"]]) { const l = mine(k).sort((a, c) => a.m - c.m || a.t - c.t); if (l.length) download(`${calc().name.toLowerCase().replace(/\W+/g, "-")}-${s}-sheets.csv`, "﻿" + M.csv(sheetOf(s), l), "text/csv"); } return; }
    if ("link" in d) { const url = await packUrl({ e: mine() }); if (url.length > 60000) return toast("That's too many sheets for a link. Use a backup file instead."); try { await navigator.clipboard.writeText(url); toast("Link copied. Open it on the other device to add these sheets."); } catch { prompt("Copy this link:", url); } return; }
    if ("backup" in d) return download(`scouting-sheets-${((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(new Date())}.json`, JSON.stringify({ app: "steel-surge-sheets", e: D.entries, c: D.custom }), "application/json");
    if (d.qr) { qrOnly = d.qr; $$("[data-qr]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); qrs = await makeQrs(); qrAt = 0; return paintQr(); }
    if (d.qrnext) { qrAt += +d.qrnext; return paintQr(); }
    if (d.print) return printSheet(d.print);
    if ("wipeall" in d) { if (TR?.inRoom) return toast("Leave the team room first. While you're in it, the sheets would come straight back."); if (confirm(`Delete every ${calc().name} sheet on this device? This can't be undone.`)) { D.entries = D.entries.filter((x) => x.y !== D.year); save(); viewShare(); } return; }
    if (d.ckind) { cKind = d.ckind; return viewCustom(); }
    if (d.level) { const c = cust(); c.level = d.level; delete c.off; save(); viewCustom(); return $(`[data-level="${d.level}"]`)?.focus(); }
    const sec = b.closest("[data-csec]")?.dataset.csec, cf = b.closest("[data-cf]")?.dataset.cf;
    if (d.cmove && sec) { const c = cust(), ids = sheetOf(cKind).find((s) => s.id === sec).fields.map((q) => q.id), i = ids.indexOf(cf), j = i + +d.cmove; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; (c.order ||= {})[sec] = ids; save(); viewCustom(); const n = $(`[data-cf="${CSS.escape(cf)}"] [data-cmove="${d.cmove}"]`); return (n?.disabled ? $(`[data-cf="${CSS.escape(cf)}"] [data-cmove]:not([disabled])`) : n)?.focus(); }
    if ("cdel" in d && sec) { const c = cust(); if (!confirm("Delete this question? Answers already saved stay in your sheets' backup.")) return; c.added[sec] = c.added[sec].filter((q) => q.id !== cf); save(); return viewCustom(); }
    if ("creset" in d) { if (confirm(`Go back to the built-in ${calc().name} ${cKind} sheet? Your own questions are removed.`)) { delete D.custom[kindKey(cKind)]; save(); viewCustom(); } return; }
    if ("sharesetup" in d) { const url = await packUrl({ c: { [kindKey(cKind)]: custom(cKind) } }); try { await navigator.clipboard.writeText(url); toast("Setup link copied. Anyone who opens it gets this sheet."); } catch { prompt("Copy this link:", url); } return; }
    if (d.openplan) { planId = d.openplan; return viewPlanner(); }
    if (d.delplan) { const p = D.plans.find((x) => x.id === d.delplan); if (p && confirm(`Delete "${p.name}"?`)) { D.plans = D.plans.filter((x) => x !== p); save(); viewPlanner(); } return; }
    if ("newplan" in d) { const p = { id: uid(), y: D.year, name: `Path ${D.plans.filter((x) => x.y === D.year).length + 1}`, s: { routes: [{ h: 90, pts: [] }] } }; D.plans.push(p); planId = p.id; save(); return viewPlanner(); }
    if ("png" in d) { if (window.AutoSketch.isEmpty(pad.get())) return toast("Draw a path first."); return window.AutoSketch.download(D.year, pad.get(), ($("[data-planname]").value || "autonomous").replace(/[^\w -]+/g, "").trim() || "autonomous").catch(() => toast("Couldn't make the picture in this browser.")); }
    if ("copycode" in d) { try { await navigator.clipboard.writeText($("[data-code]").textContent); toast("Code copied."); } catch { toast("Select the code and copy it."); } }
  });
  host.addEventListener("input", (e) => {
    const t = e.target, d = t.dataset; if (t.closest(".as")) return;
    if (d.m) { const x = draft(); x[d.m] = d.m === "a" ? t.value : t.value === "" ? "" : Math.floor(+t.value) || ""; if (d.m === "m" && quals().length && !x.id) { fillFromMatch(); $('[data-m="t"]').value = x.t; } save(); $(".sh-team").className = `sh-team ${x.a}`; return updateMeta(); }
    if ("text" in d) { const id = t.closest("[data-f]").dataset.f, dr = draft(); if (t.value === "") delete dr.v[id]; else dr.v[id] = t.type === "number" ? +t.value : t.value; return save(); }
    if ("by" in d) { D.by = t.value.trim(); if (D.by) TR?.me({ name: D.by }); return save(); }
    if (d.weight) { (D.weights[D.year] ||= {})[d.weight] = +t.value; $(`[data-wout="${d.weight}"]`).textContent = t.value; save(); return paintPicks(); }
    if (d.plant) { planState().p[d.plant][+d.i] = Math.floor(+t.value) || ""; save(); return paintStrategy(); }
    if ("own" in d) { if (+t.value > 0) D.own[evKey()] = +t.value; else delete D.own[evKey()]; save(); return paintStrategy(); }
    if ("plannote" in d) { const k = planNote(); if (t.value.trim()) D.notes[k] = t.value; else delete D.notes[k]; return save(); }
    if ("planname" in d) { const p = D.plans.find((x) => x.id === planId); if (p) { p.name = t.value.trim() || "Path"; save(); const b = $(`[data-openplan="${planId}"]`); if (b) b.textContent = p.name; } return; }
    if ("clabel" in d) { const c = cust(), id = t.closest("[data-cf]").dataset.cf; (c.label ||= {})[id] = t.value.trim(); if (!c.label[id]) delete c.label[id]; return save(); }
  });
  host.addEventListener("change", async (e) => {
    const t = e.target, d = t.dataset; if (t.closest(".as")) return;
    if ("year" in d) { if (clock) stopClock(); D.year = +t.value; past = []; cmp.clear(); active = "auto"; evCache = null; save(); syncUrl(); render(); return $("[data-year]")?.focus(); }
    if ("seat" in d) { D.seat = t.value; TR?.me({ seat: D.seat }); if (!draft().id) fillFromMatch(); save(); $('[data-m="t"]').value = draft().t; $(".sh-team").className = `sh-team ${draft().a}`; return updateMeta(); }
    if (d.cmp) { if (t.checked && cmp.size >= 4) { t.checked = false; return toast("Compare up to four teams at a time."); } t.checked ? cmp.add(+d.cmp) : cmp.delete(+d.cmp); return paintCompare(teamRows()); }
    if ("allevC" in d) { allEvents = t.checked; return viewResults(); }
    if ("con" in d) { const c = cust(), id = t.closest("[data-cf]").dataset.cf; (c.off ||= {})[id] = !t.checked; save(); viewCustom(); return $(`[data-cf="${CSS.escape(id)}"] [data-con]`)?.focus(); }
    if ("planm" in d) { planState().p.m = +t.value; save(); return paintStrategy(); }
    if ("names" in d) { D.names = t.value; save(); return viewShare(); }
    if (t.name === "type" && t.closest("[data-addf]")) { const f = t.form, pickable = t.value === "choice" || t.value === "multi"; f.opts.hidden = !pickable; f.opts.required = pickable; f.pts.hidden = !(t.value === "count" || t.value === "toggle"); return; }
    if ("restore" in d) { const f = t.files[0]; if (!f) return; t.value = ""; try { if (f.size > 2e7) throw 0; const o = JSON.parse(await f.text()); if (!Array.isArray(o?.e)) throw 0; addShared(o, "the backup"); render(); } catch { toast("That file isn't a scouting sheet backup."); } }
  });
  host.addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target;
    if ("evform" in f.dataset) return connect(f.code.value);
    if ("addf" in f.dataset) {
      const c = cust(), sec = f.closest("[data-csec]").dataset.csec, type = f.type.value, opts = f.opts.value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);
      if ((type === "choice" || type === "multi") && opts.length < 2) return toast("Add at least two choices, separated by commas.");
      const q = M.cleanField({ id: `own${Date.now().toString(36)}`, type, label: f.label.value.trim(), pts: +f.pts.value || 0, options: type === "choice" ? opts.map((o) => [o, 0]) : type === "multi" ? opts : undefined }); if (!q) return;
      ((c.added ||= {})[sec] ||= []).push(q); save(); viewCustom(); $(`[data-csec="${sec}"] [name="label"]`)?.focus();
    }
  });
  // Tabs with arrow keys, and laptop shortcuts on the match sheet
  host.addEventListener("keydown", (e) => {
    const tab = e.target.closest('[role="tab"]'); if (!tab || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    const list = [...tab.parentElement.querySelectorAll('[role="tab"]')], n = list[(list.indexOf(tab) + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]; e.preventDefault();
    if (n.dataset.go) return setActive(n.dataset.go, true); go(n.dataset.view); $(`[data-view="${n.dataset.view}"]`)?.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (host.closest("[hidden]") || D.view !== "match" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, select, dialog, .ai-panel, .ai-tour, [contenteditable]") || $("[data-dialog]")?.open) return;
    if (document.querySelector("dialog[open]")) return;
    const secs = sheetOf("match"), n = "1234".indexOf(e.key); if (n >= 0 && e.key) { e.preventDefault(); return setActive(secs[n].id); }
    const i = KEYS.indexOf(e.key.toUpperCase()), q = i >= 0 && e.key.length === 1 && keyMap(secs.find((s) => s.id === active))[i]; if (!q || e.repeat) return; e.preventDefault();
    const v = draft().v[q.id]; if (q.type === "toggle") return setVal(q.id, v ? undefined : true); const x = Math.max(0, Math.min(q.max || 999, (v || 0) + (e.shiftKey ? -1 : 1))); if (x !== (v || 0)) setVal(q.id, x || undefined);
  });

  /* ---------------- Start, and what other tools can ask ---------------- */
  const syncUrl = () => { const u = new URL(location.href); u.searchParams.set("season", D.year); history.replaceState(null, "", u); };
  let started = false;
  async function start() {
    const open = /^#planner/.test(location.hash) ? "planner" : "", want = +new URLSearchParams(location.search).get("season");
    if (!started || open) { if (SEASONS.some((s) => s.year === want) && !/^#sheets-add/.test(location.hash)) D.year = want; if (open) D.view = "planner"; }
    const code = new URLSearchParams(location.search).get("event"); // "Scout it" on the FTC page
    if (!started && /^[A-Za-z0-9]{2,20}$/.test(code || "")) { const u = new URL(location.href); u.searchParams.delete("event"); history.replaceState(null, "", u); D.view = "match"; if (code.toUpperCase() !== evCode()) { started = true; render(); return connect(code); } }
    started = true; await fromHash(); carryOn(); render();
    const ev = event(), d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; if (ev && ev.start <= today && today <= (ev.end || ev.start) && Date.now() - (ev.fetched || 0) > 3e5 && navigator.onLine) connect(evCode(), true); // at the event: keep the schedule fresh
  }
  document.addEventListener("mt:tab", (e) => { if (e.detail === "sheet") { if (!started) start(); } else if (full) setFull(false); });
  addEventListener("hashchange", () => { if (/^#(sheets-add=|planner)/.test(location.hash)) start(); });
  if (!host.closest("[hidden]")) start();
  window.ScoutSheets = {
    where: () => ({ y: D.year, ev: evCode(), name: event()?.name || evCode(), by: D.by }),
    /** Switches to a season and event. True if the event's teams could be loaded. */
    async go(y, ev) { if (!SEASONS.some((s) => s.year === y)) return false; if (D.year === y && evCode() === ev && (!ev || event())) return !!ev; D.year = y; if (ev) D.ev[y] = ev; else delete D.ev[y]; evCache = null; save(); if (ev) await connect(ev, true); if (started) render(); return !!event(); },
    /** A team's own-scouting summary at an event, or null. */
    summary(season, code, t) { const list = D.entries.filter((e) => e.y === season && e.t === t && e.k === "m" && e.ev === code); if (!list.length) return null; const s = M.summary(sheetOf("match", season), list); return { ...s, words: M.describe(s), sketch: sketches(D.entries.filter((e) => e.y === season && e.t === t && e.ev === code)).slice(-1)[0] || null }; },
  };
})();
