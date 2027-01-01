/* ==========================================================================
   Steel Surge — Event day (Match tools → Event day)
   One screen for the day of an event: the next match and how long until it,
   who we're with and against and what our scouts wrote about them, the rest
   of our matches, and a checklist to go through before each match.
   The event comes from Event scouting (scouting.js, window.EventScout). The
   checklist is saved only on this device. To change the list everyone starts
   with, edit START below. The rules behind it are in the 2026–27 Competition
   Manual: 10.3.2 to 10.3.4 (setting up for a match) and R402 (robot signs).
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("eventday"), D = window.ScoutModel, X = window.EventScout; if (!host || !D || !X) return;
  const $ = (s, el = host) => el.querySelector(s), esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const now = () => Date.now(), clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), date = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const CUR = new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1;

  /* ---------------- Checklist ---------------- */
  const KEY = "ss-checklist", GROUPS = { pit: "In the pit", field: "At the field" };
  const START = [
    ["battery", "pit", "A fully charged battery is in, plugged in, and strapped down"], ["wires", "pit", "No loose wires or cables"], ["screws", "pit", "Wheels, arms, and screws are tight"],
    ["hub", "pit", "The Driver Station is charged and connects to the robot"], ["move", "pit", "Every motor and servo moves when we test it"], ["signs", "pit", "Robot signs are on, in this match's alliance color"], ["glasses", "pit", "Drive team has safety glasses and badges"],
    ["place", "field", "The robot is in the starting spot we agreed on with our partner"], ["preload", "field", "Pre-loaded game pieces are touching the robot"], ["start", "field", "Arms and lifts are in their starting positions"],
    ["color", "field", "The right alliance color is picked in our code"], ["auto", "field", "The autonomous OpMode is selected, with the 30-second timer on"], ["init", "field", "INIT is pressed, with no errors on the screen"], ["pads", "field", "Both gamepads work"],
  ].map(([id, g, t]) => ({ id, g, t }));
  const C = (() => { let c; try { c = JSON.parse(localStorage.getItem(KEY)); } catch {} const items = Array.isArray(c?.items) ? c.items.filter((x) => x && typeof x.t === "string" && GROUPS[x.g]) : null; return { items, done: Array.isArray(c?.done) ? c.done : [], led: c?.led }; })();
  const items = () => C.items || START, own = () => (C.items ||= START.map((x) => ({ ...x }))), kept = window.Saved.keep(KEY, { state: () => C, came: () => { before = null; if (!editing) redraw(); } }), keepIt = () => { kept.save(); }, save = () => { noteTicks(); keepIt(); };
  // In a team room, the list and its ticks are the same on every device
  const RM = window.RoomModel, TR = window.TeamRoom, L = RM && new RM.Ledger(C.led), flat = () => RM.Ticks.flat(C.items, C.done);
  function noteTicks() { if (!L) return; const keys = L.scan(flat(), now(), !C.led); C.led = L.m; if (keys.length) TR?.changed("check", keys); }
  noteTicks(); keepIt();
  TR?.register("check", {
    fresh() { C.done = []; before = null; for (const k of Object.keys(L.m)) if (k.startsWith("d.")) delete L.m[k]; keepIt(); }, // old ticks from this device shouldn't land on the team's list
    have: () => L.have(), get: (keys) => L.get(keys, flat()),
    put(items) { const got = items.filter((q) => { const v = RM.Ticks.clean(q.k, q.x); if (v === undefined || !L.wants(q.k, q.at, v)) return false; q.x = v; L.took(q.k, q.at, v); if (q.k === "list") C.items = v; else { const id = q.k.slice(2); C.done = C.done.filter((x) => x !== id); if (v) C.done.push(id); } return true; }); if (got.length) { before = null; keepIt(); if (!editing) redraw(); } return got; },
  });
  function redraw() { const id = document.activeElement?.dataset?.tick; checklist(); if (id) $(`[data-tick="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
  let editing = false, before = null; // before: the ticks from before a reset, for Undo

  function checklist() {
    const box = $("[data-check]"), l = items(), n = l.filter((x) => C.done.includes(x.id)).length, next = nextMatch(); mark();
    if (editing) {
      box.innerHTML = `<div class="ed-top"><h2>Edit the checklist</h2><button type="button" class="btn sm primary" data-edit>Done</button></div>
        ${Object.entries(GROUPS).map(([g, name]) => { const s = l.filter((x) => x.g === g); return `<h3>${name}</h3><ul class="ed-edit">${s.map((x, i) => `<li><input class="input" data-text="${esc(x.id)}" maxlength="90" value="${esc(x.t)}" aria-label="${name}, item ${i + 1}"><button type="button" class="icon-btn" data-up="${esc(x.id)}" aria-label="Move up: ${esc(x.t)}"${i ? "" : " disabled"}>↑</button><button type="button" class="icon-btn" data-down="${esc(x.id)}" aria-label="Move down: ${esc(x.t)}"${i < s.length - 1 ? "" : " disabled"}>↓</button><button type="button" class="icon-btn" data-del="${esc(x.id)}" aria-label="Remove: ${esc(x.t)}">×</button></li>`).join("")}</ul>
          <form class="ed-add" data-add="${g}"><input class="input" maxlength="90" placeholder="Add an item" aria-label="Add an item to ${name}"><button class="btn sm">Add</button></form>`; }).join("")}
        ${C.items ? '<div class="tm-row"><button type="button" class="btn sm ghost" data-original>Put back the original list</button></div>' : ""}`; return;
    }
    box.innerHTML = `<div class="ed-top"><h2>Pre-match checklist</h2><b data-count>${n} of ${l.length}</b></div><div class="ed-prog" aria-hidden="true"><i style="width:${l.length ? (n / l.length) * 100 : 0}%"></i></div>
      <p class="ed-ready" role="status">${ready(n, l.length, next)}</p>
      ${Object.entries(GROUPS).map(([g, name]) => { const s = l.filter((x) => x.g === g); return s.length ? `<fieldset><legend>${name}</legend>${s.map((x) => `<label class="ed-item"><input type="checkbox" data-tick="${esc(x.id)}"${C.done.includes(x.id) ? " checked" : ""}><span>${esc(x.t)}</span></label>`).join("")}</fieldset>` : ""; }).join("")}
      <div class="tm-row"><button type="button" class="btn sm primary" data-reset${n ? "" : " disabled"}>Reset for the next match</button>${before ? '<button type="button" class="btn sm" data-unreset>Undo reset</button>' : ""}<button type="button" class="btn sm ghost" data-edit>Edit the list</button></div>
      <p class="fine">${TR?.inRoom ? "Everyone in your team room sees the same ticks." : "Saved only on this device. Start a team room to share it."}</p>`;
  }
  const ticks = () => `${items().filter((x) => C.done.includes(x.id)).length} of ${items().length}`, mark = () => { const j = $("[data-jumpn]"); if (j) j.textContent = ticks(); }; // the button that jumps here, on phones
  const ready = (n, all, next) => (all && n === all ? `<b>Ready${next ? ` for ${esc(X.label(next))}` : ""}!</b>` : "");
  function tick(id, on) { // changes only what it has to, so the box that was tapped keeps its focus
    C.done = on ? [...new Set([...C.done, id])] : C.done.filter((x) => x !== id); save(); mark(); const l = items(), n = l.filter((x) => C.done.includes(x.id)).length;
    if (before) { before = null; $("[data-unreset]")?.remove(); } $("[data-count]").textContent = `${n} of ${l.length}`; $(".ed-prog i").style.width = `${(n / l.length) * 100}%`; $("[data-reset]").disabled = !n; $(".ed-ready").innerHTML = ready(n, l.length, nextMatch());
  }

  /* ---------------- The event ---------------- */
  const nextMatch = () => (X.event ? D.day(X.event, X.team, now()).next : null);
  function choose() {
    const box = $("[data-event]");
    box.innerHTML = `<section class="tm-card"><h2>Which event are you at?</h2><p>Pick it once, and this page shows your next match, who you're with and against, and the rest of your day.</p>
      ${X.error ? `<p class="ed-err" role="alert">${esc(X.error)}</p>` : ""}<div class="sc-chips" data-ours><span class="muted">Loading our events…</span></div>
      <form class="ed-code" data-code><label>Event code <input class="input" name="code" placeholder="e.g. USPACOQ1" autocapitalize="characters" autocomplete="off" required></label><button class="btn primary">Open event</button></form></section>`;
    window.ScoutData.ourEvents().then((l) => { const o = $("[data-ours]"); if (o) o.innerHTML = l.length ? l.map((e) => `<button type="button" class="chip" data-open="${e.season}:${esc(e.eventCode)}">${esc(e.event.name)} <small>${e.event.start ? date(e.event.start) : ""}</small></button>`).join("") : '<span class="muted">FTCScout doesn\'t list an event for us yet. Type the event\'s code instead.</span>'; })
      .catch(() => { const o = $("[data-ours]"); if (o) o.innerHTML = '<span class="muted">Couldn\'t load our events. You can still type a code.</span>'; });
  }
  /** What our scouts know about a team, most useful first. */
  function known(b, n) {
    const nt = b.noteOf(n), s = X.sheets(n), l = [];
    if (nt.avoid) l.push("Marked Avoid"); if (nt.auton) l.push(`Autonomous: ${nt.auton.toLowerCase()}`); if (nt.strong?.length) l.push(`Strong at ${nt.strong.map((x) => (/^TeleOp/.test(x) ? x : x.toLowerCase())).join(", ")}`); if (nt.rel) l.push(`Reliability ${nt.rel} of 5`);
    if (s) l.push(...s.words.slice(0, 3)); if (nt.text) l.push(nt.text); const m = nt.matches?.at(-1); if (m) l.push(`${m.m ? `Q${m.m}: ` : ""}${m.text}`); return l;
  }
  function team(b, n, color) {
    const t = b.tOf(n), l = known(b, n), v = (x) => (x == null ? "–" : Math.round(x));
    return `<li class="ed-team ${color}"><div class="ed-top"><h3>${n} <span>${esc(t.name)}</span></h3><button type="button" class="btn sm ghost" data-team="${n}" aria-label="${l.length ? "Notes" : "Add notes"} for ${n}">${l.length ? "Notes" : "Add notes"}</button></div>
      <p class="ed-nums">${t.rank ? `Rank <b>${t.rank}</b> · ` : ""}About <b>${v(t.opr)}</b> points a match · <b>${v(t.auto)}</b> in autonomous</p>${l.length ? `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="muted">Nobody has scouted them yet.</p>'}</li>`;
  }
  function row(m, right, cls = "") { const red = m.red.includes(X.team), l = red ? m.red : m.blue, o = red ? m.blue : m.red; return `<li class="${cls}"><b>${esc(X.label(m))}</b><span class="ed-dot ${red ? "red" : "blue"}">${red ? "Red" : "Blue"}</span><span class="ed-who">with ${l.filter((n) => n !== X.team).join(", ") || "nobody"} against ${o.join(", ")}</span><span class="ed-right">${right}</span></li>`; }
  function event() {
    const box = $("[data-event]"); if (X.off) { box.innerHTML = ""; return; } const ev = X.event;
    if (!ev) { if (X.busy) box.innerHTML = '<section class="tm-card" role="status"><p>Loading the event…</p></section>'; else if (!$("[data-code]") || (X.error && $(".ed-err")?.textContent !== X.error)) { const was = $('[name="code"]'), typed = was?.value, at = was && box.contains(document.activeElement); choose(); if (typed) $('[name="code"]').value = typed; if (at) $('[name="code"]').focus(); } return; }
    const us = ev.teams.find((t) => t.n === X.team), d = D.day(ev, X.team, now()), m = d.next, best = (l) => l.length ? l[0] : null;
    const head = `<section class="tm-card"><div class="ed-top"><h2>${esc(ev.name)}</h2><div class="tm-row"><button type="button" class="btn sm" data-refresh>Refresh</button><button type="button" class="btn sm ghost" data-leave>Change event</button></div></div>
      <div class="ed-facts">${us?.rank ? `<span>Rank <b>${us.rank}</b> of ${ev.teams.length}</span>` : ""}${us?.w != null && us.played ? `<span>Record <b>${us.w}-${us.l}-${us.t}</b></span>` : ""}${d.total ? `<span><b>${d.played.length}</b> of ${d.total} matches played</span>` : ""}<span class="muted">${ev.offline ? `No connection. Showing the copy saved ${new Date(ev.fetched).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : `Updated ${clock(ev.fetched)}`}</span></div></section>`;
    let main = "";
    if (!us) main = `<section class="tm-card"><h2>We aren't on this event's team list</h2><p>Pick a different event, or open Event scouting to look at the teams here.</p></section>`;
    else if (!m) main = `<section class="tm-card"><h2>${{ before: `Starts ${d.days <= 1 ? "tomorrow" : `in ${d.days} days`}`, waiting: "The match schedule isn't posted yet", done: "We've played every match on the schedule", over: "This event is over" }[d.state]}</h2><p>${{ before: `It's on ${date(ev.start)}. Scout the teams now, so you know them before you play.`, waiting: "It usually appears the morning of the event. Press Refresh to check.", done: "If there's alliance selection, open the pick list. New matches show up here after you press Refresh.", over: "Your notes and results are still here." }[d.state]}</p><div class="tm-row"><button type="button" class="btn sm primary" data-scout>Open Event scouting</button></div></section>`;
    else {
      const b = X.brief(m), color = b.usRed ? "red" : "blue", other = b.usRed ? "blue" : "red", odds = Math.round(b.pWin * 100);
      main = `<section class="tm-card ed-next ${color}"><div class="ed-top"><h2>Next: ${esc(X.label(m))}</h2><span class="ed-dot ${color}">${b.usRed ? "Red" : "Blue"} alliance</span></div>
        ${m.time ? `<p class="ed-when"><b data-until>${D.until(m.time, now())}</b> <span>${new Date(m.time).toDateString() === new Date().toDateString() ? "" : `${new Date(m.time).toLocaleDateString([], { weekday: "long" })} `}${clock(m.time)}. Matches often run early or late, so listen for the queue.</span></p>` : "<p>No time is posted for this match.</p>"}
        <div class="sc-odds" role="img" aria-label="Our chance to win: ${odds}%"><div class="sc-odds-bar"><i class="${color}" style="width:${odds}%"></i><i class="${other}"></i></div><span><b>${odds}%</b> chance to win</span><span class="muted">Predicted ${Math.round(b.A.mean)} to ${Math.round(b.B.mean)}</span></div><button type="button" class="btn sm ed-jump" data-jump>Checklist: <span data-jumpn>${ticks()}</span></button></section>
        <section class="tm-card"><h2>With us</h2><ul class="ed-teams">${b.partners.map((n) => team(b, n, color)).join("") || "<li>No partner is listed.</li>"}</ul><h2>Against us</h2><ul class="ed-teams">${b.opp.map((n) => team(b, n, other)).join("")}</ul></section>
        <section class="tm-card sc-tips"><h2>What to know</h2><ul>${b.tips.slice(0, 4).map(([tone, t]) => `<li class="${tone}">${esc(t)}</li>`).join("")}</ul><div class="tm-row"><button type="button" class="btn sm" data-brief>Full briefing</button></div></section>`;
    }
    const later = d.later.map(({ m, gap }) => row(m, m.time ? `${clock(m.time)}${gap != null && gap > 0 && gap < 600 ? `<small>${gap} min after the last one</small>` : ""}` : "")), past = d.played.map((r) => row(r.m, `<b class="ed-${r.r}">${{ W: "Won", L: "Lost", T: "Tied" }[r.r]}</b> ${r.us}–${r.them}`, "past")).reverse();
    box.innerHTML = head + main + (later.length || past.length ? `<section class="tm-card">${later.length ? `<h2>Later</h2><ol class="ed-list">${later.join("")}</ol>` : ""}${past.length ? `<h2>Played</h2><ol class="ed-list">${past.join("")}</ol>` : ""}</section>` : "");
  }

  /* ---------------- Page ---------------- */
  host.innerHTML = '<div class="ed"><div class="ed-event" data-event></div><section class="tm-card ed-check" data-check aria-label="Pre-match checklist"></section></div>';
  const hidden = () => !!host.closest("[hidden]"); let drawn = "";
  function draw() { event(); if (!editing) { const k = nextMatch()?.n; if (k !== drawn || !$("[data-count]")) { drawn = k; checklist(); } } }
  function shown() { X.begin(); draw(); }
  host.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, move = (id, by) => { const l = own(), i = l.findIndex((x) => x.id === id), same = l.map((x, k) => [x, k]).filter(([x]) => x.g === l[i].g).map(([, k]) => k), j = same[same.indexOf(i) + by]; [l[i], l[j]] = [l[j], l[i]]; save(); checklist(); const q = $(`[data-${by < 0 ? "up" : "down"}="${CSS.escape(id)}"]`); (q?.disabled ? $(`[data-${by < 0 ? "down" : "up"}="${CSS.escape(id)}"]`) : q)?.focus(); };
    if ("refresh" in d) { b.disabled = true; b.textContent = "Checking…"; X.refresh().finally(() => { if (!hidden()) event(); }); } else if ("leave" in d) X.leave(); else if ("open" in d) { const [y, c] = d.open.split(":"); X.open(+y, c); }
    else if ("team" in d) X.showTeam(+d.team); else if ("jump" in d) { $("[data-check]").scrollIntoView({ block: "start", behavior: document.documentElement.classList.contains("no-motion") ? "auto" : "smooth" }); $("[data-tick]")?.focus({ preventScroll: true }); } else if ("brief" in d) X.showBrief(); else if ("scout" in d) document.getElementById("mt-tab-scout")?.click();
    else if ("reset" in d) { before = C.done; C.done = []; save(); checklist(); $("[data-unreset]").focus(); } else if ("unreset" in d) { C.done = before; before = null; save(); checklist(); $("[data-reset]").focus(); }
    else if ("edit" in d) { editing = !editing; checklist(); $("[data-edit]").focus(); } else if ("up" in d) move(d.up, -1); else if ("down" in d) move(d.down, 1);
    else if ("del" in d) { const g = items().find((x) => x.id === d.del)?.g; C.items = own().filter((x) => x.id !== d.del); C.done = C.done.filter((x) => x !== d.del); save(); checklist(); $(`[data-add="${g}"] input`)?.focus(); }
    else if ("original" in d && confirm("Replace your list with the original one? Your changes will be lost.")) { C.items = null; save(); checklist(); $("[data-edit]").focus(); }
  });
  host.addEventListener("change", (e) => {
    const d = e.target.dataset; if (d.tick) tick(d.tick, e.target.checked);
    else if (d.text) { const t = e.target.value.trim(), x = own().find((y) => y.id === d.text); if (t) x.t = t; else e.target.value = x.t; save(); }
  });
  host.addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target; if ("code" in f.dataset) return X.open(CUR, f.elements.code.value.trim());
    const t = f.querySelector("input").value.trim(), g = f.dataset.add; if (!t) return; own().push({ id: `own-${Date.now().toString(36)}`, g, t }); save(); checklist(); $(`[data-add="${g}"] input`).focus();
  });
  document.addEventListener("team:room", () => { if (!editing && $("[data-count]")) redraw(); });
  document.addEventListener("scout:event", () => { if (!hidden()) draw(); });
  document.addEventListener("mt:tab", (e) => { if (e.detail === "day") shown(); });
  setInterval(() => { if (hidden() || document.hidden || !X.event) return; const t = nextMatch()?.time, el = $("[data-until]"); if (t && el) el.textContent = D.until(t, now()); }, 15000);
  if (!hidden()) shown();
})();
