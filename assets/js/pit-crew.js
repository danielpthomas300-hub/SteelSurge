/* ==========================================================================
   Steel Surge — Pit, Inspection, and Playoffs (Match tools → Event day)
   Adds a row of buttons above Event day's next-match screen (event-day.js):
     Pit          which battery to use next, and a log of what broke
     Inspection   the robot rules to check before an inspector does
     Playoffs     the live bracket, where a win or loss sends us, and our odds
   What matters for the next match also shows above it, under "From the pit".
   Saved on this device, and shared through a team room. The rules and the math
   are in pit-model.js. To change the inspection list, edit CHECKS below: it
   comes from sections 3 and 12 of the 2026–27 Competition Manual.
   ========================================================================== */
(() => {
  "use strict";
  const day = document.getElementById("eventday"), P = window.PitModel, D = window.ScoutModel, X = window.EventScout; if (!day || !P || !D || !X) return;
  const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), now = () => Date.now();
  const s = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, id = () => now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const ago = (t) => { const m = Math.round((now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min ago` : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" }); };

  /* ---------------- The inspection list: [id, group, what to check, rule, why or how] ---------------- */
  const CHECKS = [
    ["size", "Size and safety", "Fits inside an 18 in. cube when it's ready to start", "R102", "Pre-loaded game pieces may stick out. Check it with the size checker."],
    ["grow", "Size and safety", "Never gets bigger than 18 by 24 in., and 29 in. tall", "R105", "Something physical has to stop it, like a hard stop or a string. Limits in the code don't count."],
    ["safe", "Size and safety", "No sharp edges or corners, and nothing that could damage the field", "R201, R202", "Run a hand (carefully) along every edge."],
    ["remove", "Size and safety", "Game pieces and the robot can be taken off the field with the power off", "R203", ""],
    ["drop", "Size and safety", "Nothing is designed to come off during a match", "R105", ""],
    ["signs", "Robot signs", "Two robot signs, on opposite or neighboring sides", "R401", "Each is at least 6.5 by 2.5 in., stiff, and fixed to the frame."],
    ["colors", "Robot signs", "We have signs for red and for blue", "R402", "The background is solid red or blue, with nothing extra on it."],
    ["number", "Robot signs", "Our number is solid white and about 2.25 in. tall", "R403", "Leave about 0.25 in. of color around the numbers, and don't stack them."],
    ["battery", "Power", "One main battery, from the manual's approved list", "R601", "Check the part number in Table 12-4. Only its fuse and connector may be changed."],
    ["switch", "Power", "One approved main power switch that's easy to reach", "R603", "Keep it away from moving parts."],
    ["fuses", "Power", "The right fuses are in, and none were changed", "R604", "The battery's fuse is 20 A."],
    ["wires", "Power", "Power wires use the right colors", "R610", "Positive is red, yellow, white, brown, or black with a stripe. Negative is black or blue."],
    ["frame", "Power", "No bare wire touches the frame", "R605", "The frame can only be grounded with an approved strap."],
    ["see", "Power", "Hubs, wiring, and fuses can be seen by an inspector", "R606", "It's fine if you have to open or move something to show them."],
    ["motors", "Motors and servos", "No more than 8 motors and 8 servos, counting every attachment", "R503", "Attachments you swap between matches count too."],
    ["legal", "Motors and servos", "Every motor is on the approved list, and none were modified", "R501, R504", "Look for each one in Table 12-1."],
    ["parts", "Motors and servos", "No pieces from this year's game are part of the robot", "R305", ""],
    ["names", "Control system", "Devices are named 27254-RC and 27254-DS", "R705", "Spares add a letter, like 27254-A-DS."],
    ["pass", "Control system", "The Control Hub's Wi-Fi password isn't the default one", "R711", ""],
    ["blue", "Control system", "Bluetooth is off, and Wi-Fi is on", "R711", "On the Driver Station, forget every Wi-Fi network except the robot's."],
    ["console", "Control system", "Everything the drivers bring fits in 3 ft by 1.5 ft by 2 ft", "R903", "Things you hold or wear don't count."],
    ["bring", "Before you go", "We're bringing every attachment we might use", "I301", "Adding one that wasn't inspected means going back for another inspection."],
  ];

  /* ---------------- What's saved ----------------
     One flat list, { key: value }, so it can be shared a piece at a time: b.* batteries, r.* repairs, i.* inspection ticks, p.* playoffs. */
  const KEY = "ss-pit", RM = window.RoomModel, TR = window.TeamRoom;
  const D0 = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(), S = {};
  for (const [k, v] of Object.entries(D0.items || {})) { const c = P.clean(k, v); if (c != null) S[k] = c; }
  const L = RM && new RM.Ledger(D0.led), UI = { pane: "next", left: !!D0.left }, dims = (l) => [0, 1, 2].map((i) => (+l?.[i] > 0 && +l[i] < 100 ? String(+l[i]) : "")); UI.size = { start: dims(D0.size?.start), grown: dims(D0.size?.grown) };
  const kept = window.Saved.keep(KEY, { state: () => ({ items: S, led: L?.m, left: UI.left, size: UI.size }), mine: ["left"], came: () => { undo = null; later(); } });
  const keep = () => { kept.save(); };
  const note = () => { if (!L) return; const keys = L.scan(S, now()); if (keys.length) TR?.changed("pit", keys); };
  const save = () => { note(); keep(); paint(); };
  const all = (kind) => Object.entries(S).filter(([k]) => k.startsWith(`${kind}.`)).map(([k, v]) => ({ ...v, id: k.slice(2) }));
  const set = (k, v) => { const c = P.clean(k, v); if (c == null) delete S[k]; else S[k] = c; };
  const patch = (k, v) => { if (S[k]) set(k, { ...S[k], ...v }); };
  note(); keep();
  TR?.register("pit", {
    // Another team member's room has its own inspection and bracket. Batteries and repairs from both devices are kept.
    fresh() { undo = null; for (const k of new Set([...Object.keys(S), ...Object.keys(L.m)])) if (/^[ip]\./.test(k)) { delete S[k]; delete L.m[k]; } keep(); },
    have: () => L.have(), get: (keys) => L.get(keys, S),
    put(items) { const got = items.filter((q) => { const v = P.clean(q.k, q.x); if (v === undefined || !L.wants(q.k, q.at, v)) return false; q.x = v; L.took(q.k, q.at, v); if (v == null) delete S[q.k]; else S[q.k] = v; return true; }); if (got.length) { undo = null; keep(); later(); } return got; },
  });
  // Something arrived from another phone. Wait if someone is typing here, so their words aren't lost.
  let waiting = false; function later() { const f = document.activeElement; if (box.contains(f) && f.matches("input:not([type=checkbox]), select")) waiting = true; else { waiting = false; paint(); } }

  /** Removing something can always be undone. */
  let undo = null; function gone(keys, what) { undo = { what, was: Object.fromEntries(keys.filter((k) => k in S).map((k) => [k, S[k]])) }; keys.forEach((k) => delete S[k]); save(); box.querySelector("[data-undo]")?.focus(); }

  /* ---------------- Page ---------------- */
  const PANES = [["next", "Next match"], ["pit", "Pit"], ["check", "Inspection"], ["play", "Playoffs"]];
  const nav = document.createElement("div"), box = document.createElement("div"), bar = document.createElement("section"); bar.className = "tm-card pc-bar"; bar.setAttribute("aria-label", "From the pit"); bar.tabIndex = -1; bar.hidden = true; nav.className = "pc-nav"; nav.setAttribute("role", "group"); nav.setAttribute("aria-label", "Event day screens"); box.className = "pc"; box.id = "pitcrew";
  nav.innerHTML = PANES.map(([k, t]) => `<button type="button" data-pane="${k}"><b>${t}</b><small></small></button>`).join(""); day.before(nav, bar); day.after(box);
  const ev = () => X.event, next = () => (ev() ? D.day(ev(), X.team, now()).next : null), match = () => { const m = next(); return m ? X.label(m) : ""; };
  const place = () => { const n = S["p.us"], z = S["p.size"]; return z && n <= z ? n : 0; };

  function subs() {
    const b = P.batteries(all("b")), r = P.repairs(all("r")), n = CHECKS.filter((c) => S[`i.${c[0]}`]).length, m = next(), t = { next: m ? `${match()}${m.time ? ` ${D.until(m.time, now())}` : ""}` : "Schedule and checklist", pit: r.open.length ? `${r.open.length} still broken` : b.robot ? `${b.robot.n} is in the robot` : "Batteries and repairs", check: n === CHECKS.length ? "All checked" : n ? `${n} of ${CHECKS.length} checked` : "Check it yourself first", play: "The bracket" };
    if (S["p.size"]) { const k = P.bracket(S["p.size"], results()), us = place(); t.play = k.champion ? (us === k.champion ? "We won!" : `Alliance ${k.champion} won`) : us ? (k.out(us) ? `Alliance ${us} is out` : `We're alliance ${us}`) : `${S["p.size"]} alliances`; }
    for (const q of nav.children) { const k = q.dataset.pane, sm = q.querySelector("small"); q.setAttribute("aria-pressed", String(k === UI.pane)); q.classList.toggle("warn", k === "pit" && r.open.length > 0); if (sm.textContent !== t[k]) sm.textContent = t[k]; }
    fromPit(b, r, n);
  }
  /** Above the next match: which battery, what's still broken, and anything else the pit knows. Empty until someone uses the other screens. */
  let shownBar = ""; function fromPit(B, r, n) {
    const m = match(), l = [], z = S["p.size"], us = place(), names = (q) => q.slice(0, 3).map((x) => esc(x.t)).join("; ") + (q.length > 3 ? `; and ${q.length - 3} more` : ""), li = (c, t, b = "") => l.push(`<li class="${c}"><span>${t}</span>${b}</li>`), go = (k, t) => `<button type="button" class="btn sm" data-pane-go="${k}">${t}</button>`;
    const put = (t) => `<button type="button" class="btn sm primary" data-bat="${B.best.id}" data-to="robot">${t}</button>`, v = (b) => (b.v ? ` (${volts(b.v)})` : "");
    if (all("b").length) {
      if (P.stale(B.robot, m)) li("warn", `<b>${esc(B.robot.n)}</b> is still in the robot from ${esc(B.robot.m)}. ${B.best ? `Swap in <b>${esc(B.best.n)}</b>${v(B.best)}.` : "Nothing else is charged, so get one on the charger."}`, B.best ? put("Swapped") : go("pit", "Open Pit"));
      else if (B.robot) li("ok", `<b>${esc(B.robot.n)}</b>${v(B.robot)} is in the robot.`); else if (B.best) li("", `Put in battery <b>${esc(B.best.n)}</b>${v(B.best)}.`, put("It's in")); else li("bad", "No battery is ready. Get one on the charger now.", go("pit", "Open Pit"));
    }
    if (r.open.length) li("bad", `<b>Still broken:</b> ${names(r.open)}.`, go("pit", "Repairs")); if (r.watch.length) li("warn", `<b>Check before you play:</b> ${names(r.watch)}.`, r.open.length ? "" : go("pit", "Repairs"));
    if (n && n < CHECKS.length) li("", `<b>Inspection:</b> ${s(CHECKS.length - n, "check")} left.`, go("check", "Inspection"));
    if (z && us && (!ev() || !S["p.event"] || S["p.event"] === ev().name)) { const K = P.bracket(z, results()); if (!K.champion && !K.out(us)) li("", `<b>Playoffs:</b> ${upNext(K, us)}`, go("play", "Bracket")); }
    const html = l.length ? `<h2>From the pit</h2><ul>${l.join("")}</ul>` : ""; bar.hidden = UI.pane !== "next" || !html; if (html !== shownBar) { const had = bar.contains(document.activeElement); shownBar = bar.innerHTML = html; if (had) bar.focus({ preventScroll: true }); }
  }
  const undoBar = () => (undo ? `<p class="pc-undo" role="status">${esc(undo.what)} <button type="button" class="btn sm" data-undo>Undo</button></p>` : "");
  function show(k, push = true) { UI.pane = k; undo = null; keep(); day.hidden = k !== "next"; box.hidden = k === "next"; if (push) history.replaceState(null, "", `${location.pathname}${location.search}#day${k === "next" ? "" : `-${{ pit: "pit", check: "inspection", play: "playoffs" }[k]}`}`); paint(); if (!push) return; if (k === "next") document.dispatchEvent(new CustomEvent("mt:tab", { detail: "day" })); else X.begin(); }
  function paint() {
    subs(); if (box.hidden) return; const f = document.activeElement, was = box.contains(f) ? f.dataset.k : null;
    const open = [...box.querySelectorAll("details[open]")].map((d) => d.dataset.d), y = [...box.querySelectorAll(".pc-scroll")].filter((d) => d.clientWidth).map((d) => d.scrollLeft);
    box.innerHTML = undoBar() + { pit, check, play }[UI.pane]();
    box.querySelectorAll("details").forEach((d) => { if (open.includes(d.dataset.d)) d.open = true; }); box.querySelectorAll(".pc-scroll").forEach((d, i) => {
      if (y[i] != null) { d.scrollLeft = y[i]; return; } const g = d.querySelector(".now.mine") || d.querySelector(".mine.soon") || d.querySelector(".now"); // just opened: start at our next match
      if (g) d.scrollLeft = Math.max(0, g.getBoundingClientRect().left - d.getBoundingClientRect().left - 12); });
    if (was) box.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  const shared = () => `<p class="fine">${TR?.inRoom ? "Everyone in your team room sees the same thing." : "Saved only on this device. Start a team room to share it."}</p>`;

  /* ---------------- Pit: batteries ---------------- */
  const volts = (v) => (v ? `${(+v).toFixed(1)} V` : "");
  function battery(b, B) {
    const low = B.low.some((x) => x.id === b.id), weak = B.weak.some((x) => x.id === b.id), fading = B.fading.some((x) => x.id === b.id), old = P.stale(b, match()), k = (x) => `data-k="${x}.${b.id}"`;
    const act = { ready: low ? [["charging", "Charge it", 1], ["robot", "Use it anyway"]] : [["robot", "Put in the robot", 1], ["charging", "Charge it"]], robot: [["used", "Match done", old], ["ready", "Didn't use it"]], used: [["charging", "On the charger", 1]], charging: [["ready", "It's charged", 1]], bad: [["used", "It's OK again"]] }[b.s];
    return `<li class="pc-bat s-${b.s}${low || weak || fading || old ? " warn" : ""}"><div class="ed-top"><h3>${esc(b.n)}</h3><span class="pc-state">${P.STATES[b.s]}</span></div>
      <p>${[`${{ ready: "Charged", robot: b.m ? `In for ${esc(b.m)}, put in` : "Put in", used: "Taken out", charging: "Started", bad: "Marked" }[b.s]} ${ago(b.at)}`, b.v ? `<b>${volts(b.v)}</b>` : b.s === "ready" ? `<button type="button" class="pc-link" data-addv="${b.id}" aria-label="Add volts for ${esc(b.n)}">Add volts</button>` : "", b.u ? `used in ${b.u} match${b.u === 1 ? "" : "es"}` : ""].filter(Boolean).join(" · ")}</p>
      ${low ? `<p class="pc-warn">Too low for a match. Charge it again.</p>` : weak ? '<p class="pc-warn">Reads lower than your other charged batteries. It may be wearing out.</p>' : fading ? "<p class=\"pc-warn\">Reads lower after charging than it used to. It may be wearing out.</p>" : ""}${old ? `<p class="pc-warn">Still in from ${esc(b.m)}. Put in a fresh one for ${esc(match())}.</p>` : ""}
      <div class="tm-row">${act.map(([st, t, p]) => `<button type="button" class="btn sm${p ? " primary" : ""}" data-bat="${b.id}" data-to="${st}" ${k(st)} aria-label="${t}: ${esc(b.n)}">${t}</button>`).join("")}
        <details class="pc-more" data-d="b.${b.id}"><summary ${k("more")} aria-label="More for ${esc(b.n)}">More</summary><div><label>Volts <input class="input" type="number" inputmode="decimal" step="0.1" min="5" max="16" value="${b.v ?? ""}" data-volts="${b.id}" ${k("v")}></label>${b.h?.length > 1 ? `<p class="pc-hist">After each charge: ${b.h.map((v) => (+v).toFixed(1)).join(", ")} V</p>` : ""}${b.s === "bad" ? "" : `<button type="button" class="btn sm" data-bat="${b.id}" data-to="bad" ${k("bad")}>Don't use it</button>`}<button type="button" class="btn sm ghost" data-rmbat="${b.id}">Remove</button></div></details></div></li>`;
  }
  const ORDER = { robot: 0, ready: 1, charging: 2, used: 3, bad: 4 };
  function pit() {
    const l = all("b"), B = P.batteries(l), r = P.repairs(all("r")), m = match(); l.sort((a, b) => (b.id === B.best?.id) - (a.id === B.best?.id) || ORDER[a.s] - ORDER[b.s] || a.n.localeCompare(b.n, undefined, { numeric: true }));
    const tip = !l.length ? "" : P.stale(B.robot, m) ? `<p class="pc-best warn"><b>${esc(B.robot.n)}</b> is still in the robot from ${esc(B.robot.m)}. ${B.best ? `Swap in <b>${esc(B.best.n)}</b> for ${esc(m)}.` : "Nothing else is charged, so get one on the charger."}</p>` : B.robot ? `<p class="pc-best"><b>${esc(B.robot.n)}</b> is in the robot${B.best ? `. Next up: <b>${esc(B.best.n)}</b>` : ". Nothing else is charged, so get one on the charger."}</p>` : B.best ? `<p class="pc-best">Use <b>${esc(B.best.n)}</b> next${m ? ` for ${esc(m)}` : ""}.</p>` : '<p class="pc-best warn">No battery is ready. Get one on the charger now.</p>';
    return `<div class="pc-cols"><section class="tm-card" aria-label="Batteries"><div class="ed-top"><h2>Batteries</h2>${l.length ? `<span class="muted">${B.ready} ready of ${l.length}</span>` : ""}</div>
        ${tip || "<p>Label each battery, then add it here. You'll always know which one to grab next.</p>"}
        ${l.length ? `<ul class="pc-bats">${l.map((b) => battery(b, B)).join("")}</ul>` : ""}
        <form class="pc-add" data-addbat><label>Battery label <input class="input" name="n" maxlength="20" placeholder="e.g. ${esc(P.nextLabel(l))}" autocomplete="off" required data-k="addbat"></label><button class="btn sm${l.length ? "" : " primary"}">Add battery</button></form>
        <details class="pc-help" data-d="bhelp"><summary>What do the volts mean?</summary><p>Measure a battery with a multimeter after it's charged and has rested a few minutes, or read the voltage on the Driver Station. A charged 12 V robot battery usually reads 13 V or more. If one always reads lower than the rest, it sags more in a match, so save it for practice. Write down the volts after each charge, and this page tells you when a battery starts to fade.</p></details>
      </section>
      <section class="tm-card" aria-label="Repairs"><div class="ed-top"><h2>Repairs</h2>${r.list.length ? '<button type="button" class="btn sm ghost" data-copy data-k="copy">Copy for the portfolio</button>' : ""}</div>
        ${r.list.length ? "" : "<p>Write down what breaks and how you fixed it. It keeps the pit organized, and it's great evidence for your engineering portfolio.</p>"}
        <form class="pc-fix" data-addfix><label>What went wrong? <input class="input" name="t" maxlength="160" placeholder="e.g. Left lift chain came off" autocomplete="off" required data-k="addfix"></label>
          <div class="tm-row"><label>Part <select class="input select" name="p" data-k="part">${P.PARTS.map((p) => `<option${p === UI.part ? " selected" : ""}>${p}</option>`).join("")}</select></label><label>Match <input class="input" name="m" maxlength="30" value="${esc(lastPlayed())}" placeholder="e.g. Q4" autocomplete="off" data-k="fixm"></label><button class="btn sm primary">Add</button></div></form>
        ${r.repeats.length ? `<p class="pc-warn">${r.repeats.map(([p, n]) => `<b>${p}</b> has gone wrong ${n} times.`).join(" ")} Look for the cause, not just a quick fix.</p>` : ""}
        ${r.list.length ? `<ul class="pc-fixes">${r.list.map(repair).join("")}</ul><p class="fine">Changed the robot's size, or added a part that wasn't inspected? Ask for another inspection before you play (rule I303).</p>` : ""}${shared()}</section></div>`;
  }
  const lastPlayed = () => { const e = ev(); if (!e) return ""; const l = D.day(e, X.team, now()).played; return l.length ? X.label(l.at(-1).m) : ""; };
  const repair = (r) => `<li class="pc-rep s-${r.s}"><div class="ed-top"><h3>${esc(r.t)}</h3><span class="pc-state">${{ open: "Broken", watch: "Keep an eye on it", fixed: "Fixed" }[r.s]}</span></div><p>${[esc(r.p), esc(r.m), r.s === "fixed" && r.done ? `fixed ${ago(r.done)}` : ago(r.at)].filter(Boolean).join(" · ")}</p>
      ${r.s === "open" || r.how || r.s === "fixed" ? `<label class="pc-how">How we fixed it <input class="input" maxlength="160" value="${esc(r.how)}" data-how="${r.id}" data-k="how.${r.id}" placeholder="e.g. Added a tensioner"></label>` : ""}
      <div class="tm-row">${[["fixed", "Fixed"], ["watch", "Keep an eye on it"], ["open", "Broken again"]].filter(([k]) => k !== r.s && !(k === "open" && r.s === "open")).map(([k, t]) => `<button type="button" class="btn sm${k === "fixed" ? " primary" : ""}" data-fix="${r.id}" data-to="${k}" data-k="${k}.${r.id}" aria-label="${t}: ${esc(r.t)}">${t}</button>`).join("")}<button type="button" class="btn sm ghost" data-rmfix="${r.id}" aria-label="Remove: ${esc(r.t)}">Remove</button></div></li>`;
  const report = () => P.repairs(all("r")).list.slice().sort((a, b) => a.at - b.at).map((r) => `${new Date(r.at).toLocaleDateString()}${r.m ? `, ${r.m}` : ""} – ${r.p}: ${r.t}. ${r.s === "fixed" ? `Fixed${r.how ? `: ${r.how}` : ""}.` : r.s === "watch" ? `Watching it${r.how ? `: ${r.how}` : ""}.` : "Not fixed yet."}`).join("\n");

  /* ---------------- Inspection ---------------- */
  const verdict = (k) => { const f = P.fits(k, ...UI.size[k].map(Number)); return !f ? "" : f.ok ? '<b class="ok">It fits.</b>' : `<b class="no">Too big.</b> ${f.over.map(([w, n]) => `${w} is ${Math.round(n * 100) / 100} in. over.`).join(" ")}`; };
  function check() {
    const n = CHECKS.filter((c) => S[`i.${c[0]}`]).length, groups = [...new Set(CHECKS.map((c) => c[1]))], left = (c) => !UI.left || !S[`i.${c[0]}`];
    const sizer = (k, t, h) => `<fieldset><legend>${t}</legend><div class="pc-size">${["Width", "Length", "Height"].map((w, i) => `<label>${w} <input class="input" type="number" inputmode="decimal" min="0" max="99" step="any" data-size="${k}" data-i="${i}" value="${esc(UI.size[k][i])}"></label>`).join("")}</div><p role="status" data-verdict="${k}">${verdict(k) || h}</p></fieldset>`;
    return `<div class="pc-cols"><section class="tm-card" aria-label="Inspection list"><div class="ed-top"><h2>Robot inspection</h2><b data-icount>${n} of ${CHECKS.length}</b></div><div class="ed-prog" aria-hidden="true"><i style="width:${(n / CHECKS.length) * 100}%"></i></div>
        <p>${n === CHECKS.length ? '<b class="ok">Everything is checked. You\'re ready for the inspector.</b>' : "Go through this at home, while there's still time to fix things. An inspector checks your robot before you can play."}</p>
        <label class="ed-item pc-only"><input type="checkbox" data-left data-k="left"${UI.left ? " checked" : ""}><span>Show only what's left</span></label>
        ${groups.map((g) => { const l = CHECKS.filter((c) => c[1] === g && left(c)); return l.length ? `<fieldset class="pc-group"><legend>${g}</legend>${l.map(([k, , t, rule, how]) => `<label class="ed-item"><input type="checkbox" data-check="${k}" data-k="i.${k}"${S[`i.${k}`] ? " checked" : ""}><span>${esc(t)} <small class="pc-rule">${rule}</small>${how ? `<small>${esc(how)}</small>` : ""}</span></label>`).join("")}</fieldset>` : ""; }).join("")}
        <div class="tm-row"><button type="button" class="btn sm" data-clearcheck data-k="clearcheck"${n ? "" : " disabled"}>Start over</button></div>${shared()}</section>
      <section class="tm-card pc-sizer" aria-label="Size checker"><h2>Size checker</h2><p>Measure in inches, including anything that sticks out.</p>${sizer("start", "Ready to start", "The limit is 18 by 18 by 18.")}${sizer("grown", "As big as it can get", "The limit is 18 by 24, and 29 tall.")}
        <p class="fine">This list covers what teams most often need to check, from the 2026–27 Competition Manual. The manual and your inspector have the final word, and the manual can change during the season.</p><a class="btn sm" href="ftc.html">Look up a rule</a></section></div>`;
  }

  /* ---------------- Playoffs ---------------- */
  const playoffs = () => (ev()?.matches || []).filter((m) => m.level !== "Quals");
  /** Results: from FTCScout when they're there, plus anything tapped by hand. */
  const games = () => playoffs().map((m) => ({ ...m, series: m.series || m.n })).sort((a, b) => a.series - b.series || a.n - b.n);
  let memo = {}; function live() { const e = ev(), z = S["p.size"]; if (!S["p.auto"] || !e || !z || S["p.event"] !== e.name) return null; const key = `${e.code}${e.fetched}${z}`; if (memo.key !== key) memo = { key, v: P.fill(z, games()) }; return memo.v; }
  function results() { const r = { ...(live()?.res || {}) }; for (let i = 1; i <= 16; i++) if (S[`p.m${i}`]) r[i] = S[`p.m${i}`]; return r; }
  const teams = (a) => { const t = (S[`p.a${a}`] || []).filter(Boolean); return t.length ? t : live()?.teams[a] || []; };
  const opr = (n) => ev()?.teams.find((t) => t.n === n)?.opr ?? null;
  function chances(z, res) { // only when we know how strong every alliance is
    const str = {}; for (let a = 1; a <= z; a++) { const t = teams(a).map(opr).filter((v) => v != null); if (!t.length) return null; str[a] = teams(a).slice(0, 2); }
    const al = Object.fromEntries(Object.entries(str).map(([a, t]) => [a, D.alliance(t, (n) => opr(n) || 0)])), w = {}, win = (a, b) => (w[`${a}.${b}`] ??= D.winChance(al[a], al[b])); return { all: P.odds(z, res, win, 2000, D.rng(7)), win };
  }
  const name = (a, src) => (a ? `Alliance ${a}` : { A: "Alliance", W: "Winner of M", L: "Loser of M" }[src[0]] + (src[0] === "A" ? " " : "") + src.slice(1));
  function game(m, B, us) {
    const last = m.id === Math.max(...B.matches.filter((x) => x.winner).map((x) => x.id), 0), row = (c) => { const a = m[c], src = c === "red" ? m.srcR : m.srcB, t = a ? teams(a) : [], won = m.color === c; return `<button type="button" class="pc-side ${c}${won ? " won" : m.color ? " lost" : ""}${a && a === us ? " us" : ""}" data-win="${m.id}" data-c="${c}" data-k="m${m.id}${c}" aria-pressed="${won}"${m.red && m.blue ? "" : " disabled"}><span class="sr">M${m.id}, ${c}: </span><b>${name(a, src)}</b><small>${t.length ? t.join(" + ") : a ? "" : "&nbsp;"}</small>${won ? "<i>Won</i>" : ""}</button>`; };
    return `<li class="pc-game${m.red && m.blue && !m.winner ? " now" : ""}${us && (m.red === us || m.blue === us) ? ` mine${m.winner ? "" : " soon"}` : ""}"><p>${m.side === "F" ? `Final${m.id > B.final ? `, game ${m.id - B.final + 1}` : ""}` : `M${m.id}`}</p>${row("red")}${row("blue")}</li>`;
  }
  /** What happens to us next, in words. */
  function upNext(B, us) { // B.champion and B.out(us) are handled before this
    const mine = (x) => x.red === us || x.blue === us, m = B.next.find(mine) || B.matches.find((x) => !x.winner && mine(x)); if (!m) return ""; const red = m.red === us, foe = red ? m.blue : m.red, src = red ? m.srcB : m.srcR;
    return `<b>${m.side === "F" ? "the final" : `M${m.id}`}</b> on <b>${red ? "red" : "blue"}</b>, against ${foe ? `<b>alliance ${foe}</b>${teams(foe).length ? ` (${teams(foe).join(" + ")})` : ""}` : `the ${src[0] === "W" ? "winner" : "loser"} of M${src.slice(1)}`}.`;
  }
  function path(B, us, odd) {
    if (!us) return `<p>Tap your alliance number to see where a win or a loss sends you.</p>`;
    if (B.champion === us) return '<p class="pc-best"><b>We won the event!</b></p>'; if (B.out(us)) return `<p class="pc-best">Alliance ${us} is out${B.champion === null ? "" : `. Alliance ${B.champion} won`}. Good matches!</p>`;
    const mine = (m) => m.red === us || m.blue === us, m = B.next.find(mine), pc = (v) => `${Math.round(v * 100)}%`;
    if (!m) { const w = upNext(B, us); return w ? `<p class="pc-best">Next: ${w}</p>` : ""; }
    const c = m.red === us ? "red" : "blue", foe = m[c === "red" ? "blue" : "red"], to = (win) => {
      if (m.side === "F") { const l = B.losses[win ? foe : us] || 0; return l >= 1 ? (win ? "you win the event" : "you finish second") : "you play the final again"; }
      const a = P.after(B.size, m.id, c, win); return a === "out" ? "you're out" : `you play ${a.match === B.final ? "the final" : `M${a.match}`} on ${a.color}`; };
    return `<p class="pc-best">Next: ${upNext(B, us)}</p>
      <ul class="pc-path"><li><b class="ok">Win</b> and ${to(true)}.</li><li><b class="no">Lose</b> and ${to(false)}.</li>${odd ? `<li><b>${pc(odd.win(us, foe))}</b> chance to win this match, from each team's average score.</li>` : ""}</ul>`;
  }
  /** The bracket the matches so far fit. Some events run a smaller one than their size suggests. */
  function suggest(n) { const want = n >= 4 ? P.size(n) : 0, l = games(); if (!l.length) return want; const ok = P.SIZES.filter((k) => P.fill(k, l)); return ok.includes(want) ? want : ok.at(-1) || want; }
  function play() {
    const e = ev(), z = S["p.size"], played = playoffs().filter((m) => m.rs != null).length, n = e?.teams.length || 0, best = suggest(n);
    if (!z) return `<section class="tm-card" aria-label="Playoffs"><h2>How many alliances are in the playoffs?</h2><p>${best ? (played ? `Going by the matches at ${esc(e.name)} so far, it has <b>${best}</b>.` : `${esc(e.name)} has ${n} teams, so it should have <b>${best}</b>.`) : "It depends on how many teams played in qualifications."} The head referee or the event schedule will confirm it.</p>
      <div class="pc-sizes">${P.SIZES.map((k) => `<button type="button" class="btn${k === best ? " primary" : ""}" data-start="${k}" data-k="start${k}">${k} alliances<small>${{ 2: "4–10", 4: "11–20", 6: "21–40", 8: "41–64" }[k]} teams</small></button>`).join("")}</div>${played ? `<p>FTCScout already has ${s(played, "playoff result")} for this event. Results fill in by themselves.</p>` : ""}</section>`;
    const res = results(), B = P.bracket(z, res), us = place(), odd = B.champion ? null : chances(z, res), rounds = [...new Set(B.matches.map((m) => m.round))], pc = (v) => (v > 0 && v < 0.01 ? "<1%" : `${Math.round(v * 100)}%`), auto = live(), other = S["p.event"] && e && S["p.event"] !== e.name;
    return `<section class="tm-card" aria-label="Our path"><div class="ed-top"><h2>${esc(S["p.event"] || "Playoffs")}</h2><div class="tm-row">${e && !other ? '<button type="button" class="btn sm" data-refresh data-k="refresh">Refresh</button>' : ""}<button type="button" class="btn sm ghost" data-over data-k="over">New bracket</button></div></div>
        ${other ? `<p class="pc-warn">This bracket is from a different event than the one that's open (${esc(e.name)}). Press New bracket to start one for it.</p>` : ""}
        <div class="pc-us" role="group" aria-label="Our alliance"><span>We're alliance</span>${Array.from({ length: z }, (_, i) => `<button type="button" class="chip" data-us="${i + 1}" data-k="us${i + 1}" aria-pressed="${us === i + 1}">${i + 1}</button>`).join("")}</div>
        ${path(B, us, odd)}</section>
      <section class="tm-card" aria-label="Bracket"><h2>Bracket</h2><p>${B.champion ? `<b>Alliance ${B.champion}</b>${teams(B.champion).length ? ` (${teams(B.champion).join(" + ")})` : ""} won the event.` : "Tap the alliance that wins each match. Tap it again to undo."} ${auto && Object.keys(auto.res).length ? "Results from FTCScout are filled in already." : S["p.auto"] && e && !other && played && !auto ? "The results on FTCScout don't match this bracket, so fill it in by hand." : ""} An alliance is out after two losses.</p>
        <div class="pc-scroll" tabindex="0" role="region" aria-label="Bracket, scrolls sideways"><div class="pc-bracket">${rounds.map((r) => { const l = B.matches.filter((m) => m.round === r), part = (sd, t) => { const g = l.filter((m) => m.side === sd); return g.length ? `<h4>${t}</h4><ol>${g.map((m) => game(m, B, us)).join("")}</ol>` : ""; }; return `<div class="pc-round"><h3>${l[0].side === "F" ? "Final" : `Round ${r}`}</h3>${part("U", "Upper bracket")}${part("L", "Lower bracket")}${part("F", "Two losses and you're out")}</div>`; }).join("")}</div></div></section>
      <section class="tm-card" aria-label="Alliances"><h2>Alliances</h2><p>${odd ? "The chance to win the event comes from each team's average score (OPR), so treat it as a rough guess." : "Add each alliance's teams to see everyone's chances. Team stats come from the event you opened."}</p>
        <div class="pc-als">${Array.from({ length: z }, (_, i) => { const a = i + 1, t = teams(a); return `<fieldset class="${a === us ? "us" : ""}${B.out(a) ? " out" : ""}"><legend>Alliance ${a}</legend>${["Captain", "Pick"].map((w, j) => `<label>${w} <input class="input" type="number" inputmode="numeric" min="1" max="99999" list="pc-teams" value="${t[j] || ""}" data-al="${a}" data-j="${j}" data-k="a${a}.${j}"></label>`).join("")}<span class="pc-odd">${B.out(a) ? "Out" : B.champion === a ? "Winner" : odd ? `<b>${pc(odd.all[a])}</b> to win it all` : ""}</span></fieldset>`; }).join("")}</div>
        <datalist id="pc-teams">${(e?.teams || []).map((t) => `<option value="${t.n}">${esc(t.name)}</option>`).join("")}</datalist>
        ${e && !other && e.teams.some((t) => t.rank) && !Array.from({ length: z }, (_, i) => teams(i + 1).length).some(Boolean) ? '<div class="tm-row"><button type="button" class="btn sm" data-ranks data-k="ranks">Fill in captains from the rankings</button></div>' : ""}${shared()}</section>`;
  }

  /* ---------------- Taps ---------------- */
  nav.addEventListener("click", (e) => { const b = e.target.closest("[data-pane]"); if (b) show(b.dataset.pane); });
  const tap = async (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (!("undo" in d) && undo && b.type === "button") undo = null;
    if ("undo" in d) { Object.assign(S, undo.was); undo = null; save(); }
    else if (d.bat) { const k = `b.${d.bat}`, x = S[k]; if (!x) return; if (d.to === "robot") for (const o of all("b")) if (o.s === "robot") patch(`b.${o.id}`, { s: "used", at: now(), u: o.u + 1, v: null }); // the one that was in there has been used
      patch(k, { s: d.to, at: now(), ...(d.to === "robot" ? { m: match() } : {}), ...(x.s === "robot" && d.to === "used" ? { u: x.u + 1, v: null } : {}), ...(d.to === "charging" ? { v: null } : {}) }); save(); }
    else if (d.rmbat) gone([`b.${d.rmbat}`], `Removed ${S[`b.${d.rmbat}`]?.n}.`);
    else if (d.fix) { patch(`r.${d.fix}`, { s: d.to, done: d.to === "fixed" ? now() : null }); save(); if (d.to === "fixed" && !S[`r.${d.fix}`]?.how) box.querySelector(`[data-how="${d.fix}"]`)?.focus(); }
    else if (d.rmfix) gone([`r.${d.rmfix}`], "Removed that repair.");
    else if ("copy" in d) { try { await navigator.clipboard.writeText(report()); window.SS?.toast?.("Copied. Paste it into your portfolio or notebook."); } catch { window.SS?.toast?.("This browser didn't allow copying."); } }
    else if ("clearcheck" in d) gone(CHECKS.map((c) => `i.${c[0]}`), "Cleared the inspection list.");
    else if (d.start) { set("p.size", +d.start); set("p.auto", true); if (ev()) { set("p.event", ev().name); const k = live(); for (const a in k?.teams || {}) if (k.teams[a].includes(X.team)) set("p.us", +a); } save(); }
    else if ("over" in d) gone(Object.keys(S).filter((k) => k.startsWith("p.")), "Cleared the bracket.");
    else if (d.us) { set("p.us", place() === +d.us ? null : +d.us); save(); }
    else if (d.win) win(+d.win, d.c);
    else if ("ranks" in d) { [...ev().teams].filter((t) => t.rank).sort((a, c) => a.rank - c.rank).slice(0, S["p.size"]).forEach((t, i) => { set(`p.a${i + 1}`, [t.n]); if (t.n === X.team && !place()) set("p.us", i + 1); }); save(); }
    else if ("refresh" in d) { b.disabled = true; b.textContent = "Checking…"; await X.refresh(); paint(); }
    else if (d.paneGo) { show(d.paneGo); nav.querySelector(`[data-pane="${d.paneGo}"]`).focus(); }
    else if (d.addv) { const i = box.querySelector(`[data-volts="${d.addv}"]`); i.closest("details").open = true; i.focus(); }
  };
  box.addEventListener("click", tap); bar.addEventListener("click", tap);
  /** Sets or clears a result. Later matches that no longer make sense are cleared too, and it can be undone. */
  function win(m, c) {
    const was = Object.fromEntries(Object.entries(S).filter(([k]) => /^p\.m/.test(k))), old = results(), z = S["p.size"], off = old[m] === c, before = P.bracket(z, old);
    if (off && live()?.res[m] === c && !S[`p.m${m}`]) { window.SS?.toast?.("That result came from FTCScout. Tap the other alliance to change it."); return; }
    set(`p.m${m}`, off ? null : c); if (live()?.res[m] === S[`p.m${m}`]) delete S[`p.m${m}`];
    const nowB = P.bracket(z, results()); let lost = 0;
    for (let i = m + 1; i <= 16; i++) if (S[`p.m${i}`]) { const a = before.matches[i - 1], b = nowB.matches[i - 1]; if (!b || a?.red !== b.red || a?.blue !== b.blue) { delete S[`p.m${i}`]; lost++; } }
    if (lost) undo = { what: `Changed M${m}, and cleared ${s(lost, "later result")} that depended on it.`, was }; save();
  }
  box.addEventListener("change", (e) => {
    const t = e.target, d = t.dataset;
    if (d.check) { set(`i.${d.check}`, t.checked || null); save(); } else if ("left" in d) { UI.left = t.checked; keep(); paint(); }
    else if (d.volts) { const v = parseFloat(t.value); const b = S[`b.${d.volts}`]; if (b) patch(`b.${d.volts}`, P.reading(b, v >= 5 && v <= 16 ? v : null)); save(); }
    else if (d.how) { patch(`r.${d.how}`, { how: t.value.trim() }); save(); } else if (t.name === "p") { UI.part = t.value; UI.picked = true; }
    else if (d.al) { const l = [...teams(+d.al)]; l[+d.j] = Math.round(+t.value) || 0; if (l[0] == null) l[0] = 0; const a = l.map((x) => x || 0); set(`p.a${d.al}`, a.some(Boolean) ? a : null); if (a.includes(X.team)) set("p.us", +d.al); save(); }
  });
  box.addEventListener("input", (e) => { const d = e.target.dataset; if (e.target.name === "t" && !UI.picked) { const p = P.guess(e.target.value), q = e.target.form.elements.p; if (p) q.value = p; } if (!d.size) return; UI.size[d.size][+d.i] = e.target.value; keep(); box.querySelector(`[data-verdict="${d.size}"]`).innerHTML = verdict(d.size) || "Fill in all three."; });
  box.addEventListener("focusout", () => { if (waiting) setTimeout(later, 0); });
  box.addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target.elements; undo = null;
    if ("addbat" in e.target.dataset) { const n = f.n.value.trim(); if (!n) return; const k = `b.${n.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30).replace(/^-|-$/g, "") || id()}`; if (S[k]) { window.SS?.toast?.(`${S[k].n} is already on the list.`); return; } set(k, { n, s: "used", at: now() }); save(); }
    else { const t = f.t.value.trim(); if (!t) return; UI.part = f.p.value; UI.picked = false; set(`r.${id()}`, { t, p: f.p.value, m: f.m.value.trim(), s: "open", at: now() }); save(); }
    const i = box.querySelector(`[data-k="${"addbat" in e.target.dataset ? "addbat" : "addfix"}"]`); if (i) { i.value = ""; i.focus(); }
  });
  document.addEventListener("scout:event", () => { subs(); if (!box.closest("[hidden]")) later(); });
  document.addEventListener("team:room", () => { if (!box.closest("[hidden]")) later(); });
  document.addEventListener("mt:tab", (e) => { if (e.detail === "day" && UI.pane !== "next") { X.begin(); if (!box.hidden) paint(); } });
  setInterval(() => { if (!document.hidden && !nav.closest("[hidden]")) subs(); }, 30000);
  const go = () => { const m = /^#day-(pit|inspection|playoffs)$/.exec(location.hash); if (m) show({ pit: "pit", inspection: "check", playoffs: "play" }[m[1]], false); return !!m; };
  window.addEventListener("hashchange", go); if (!go()) show("next", false);
})();
