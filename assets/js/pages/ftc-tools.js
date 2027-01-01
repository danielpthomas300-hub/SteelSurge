/* ==========================================================================
   Steel Surge — FTC page tools
   For every season: links to that game's tools, season records, a quiz, and a
   side-by-side comparison. For everyone: a rule finder, a team lookup, an event
   finder, a match you can play through, and a glossary search.
   Logic: ftc-model.js. Live numbers: FTCScout. Everything follows the current season.
   ========================================================================== */
(() => {
  "use strict";
  const { $, $$, ASSET_V, EVENT_KINDS, ICON, awardName, controls, currentSeason, esc, ftcFetch, parseDate, seasonLabel, url } = window.SS._;
  const F = window.FTCModel, CALC = window.CALC_SEASONS || [];
  const num = (v) => Number(v || 0).toLocaleString(), r1 = (v) => (v == null ? "—" : String(Math.round(v * 10) / 10));
  const gql = async (query) => { const j = await ftcFetch("/graphql", { query }); if (!j?.data) throw new Error("no data"); return j.data; };
  const kept = {}; // one answer per question while the page is open, and for 10 minutes across pages
  function once(key, get, ttl = 600000) {
    if (kept[key]) return kept[key];
    if (ttl) try { const c = JSON.parse(sessionStorage.getItem(`ss-ftc:${key}`)); if (c && Date.now() - c.at < ttl) return (kept[key] = Promise.resolve(c.v)); } catch {}
    return (kept[key] = get().then((v) => { if (ttl) try { sessionStorage.setItem(`ss-ftc:${key}`, JSON.stringify({ at: Date.now(), v })); } catch {} return v; }).catch((e) => { delete kept[key]; throw e; }));
  }
  const file = (path) => fetch(url(path) + ASSET_V).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  const day = (d, more) => (d ? parseDate(String(d).slice(0, 10)).toLocaleDateString(undefined, { month: "short", day: "numeric", ...more }) : "");
  const place = (l) => [l?.city, l?.country === "USA" ? l?.state : l?.country].filter(Boolean).join(", ");
  const manuals = () => once("manuals", () => file("content/manuals/index.json"), 0);

  /* ---------------- Season records (FTCScout has 2019 on) ---------------- */
  const record = (y) => (y < 2019 ? Promise.resolve(null) : once(`record:${y}`, async () => {
    const d = await gql(`{ teams: activeTeamsCount(season:${y}) matches: matchesPlayedCount(season:${y}) }`), out = { teams: d.teams, matches: d.matches, top: null };
    try {
      const kind = y === 2020 || y === 2021 ? `MatchScores${y}Trad` : `MatchScores${y}`;
      const m = (await gql(`{ r: matchRecords(season:${y}, skip:0, take:1, sortDir:Desc, region:All, type:Official) { data { data { alliance match { eventCode matchNum event { name start } teams { teamNumber alliance team { name } } scores { ... on ${kind} { red { totalPointsNp } blue { totalPointsNp } } } } } } } }`)).r.data[0]?.data;
      const side = m?.alliance === "Red" ? "red" : "blue", pts = m?.match?.scores?.[side]?.totalPointsNp;
      if (pts) out.top = { pts, code: m.match.eventCode, event: m.match.event?.name, start: m.match.event?.start, teams: m.match.teams.filter((t) => t.alliance === m.alliance).map((t) => [t.teamNumber, t.team?.name || ""]) };
    } catch {}
    return out;
  }));

  /* ---------------- Under each season's description ---------------- */
  let ticket = 0;
  function season(host, s, seasons, c) {
    const mine = ++ticket, calc = CALC.find((x) => x.year === s.year), on = controls(c), y = s.year;
    const links = on.calculator !== false && calc ? [...(on.scouting !== false ? [["Scouting sheet", "Count what one robot does", `calculator.html?season=${y}#sheets`], ["Path planner", "Sketch an autonomous on the field", `calculator.html?season=${y}#planner`]] : []), ["Score calculator", "Add up a match", `calculator.html?season=${y}`]] : [];
    host.innerHTML = `
      <div class="fx-hub"><h3>Tools for ${esc(s.name)}</h3><div class="fx-links">${links.map(([t, d, h]) => `<a href="${url(h)}"><b>${t}</b><small>${d}</small></a>`).join("")}<span data-manual></span>${on.steelAI !== false ? `<button type="button" data-ask><b>Ask Steel AI</b><small>Questions about this game</small></button>` : ""}</div></div>
      <div class="fx-record" data-record hidden></div>
      <div class="fx-two">
        ${calc ? `<section class="fx-card" data-quiz aria-label="${esc(s.name)} quiz"></section>` : ""}
        <section class="fx-card fx-compare" aria-label="Compare two games"><h3>Compare two games</h3><label class="fx-pick">${esc(s.name)} and <select class="input select" data-with>${seasons.filter((x) => x !== s).map((x) => `<option value="${x.year}">${esc(x.name)} (${seasonLabel(x.year)})</option>`).join("")}</select></label><div data-cmp></div></section>
      </div>`;
    $("[data-ask]", host)?.addEventListener("click", () => window.SteelAI?.ask(`How do you play ${s.name}?`));
    manuals().then((l) => { const m = l.find((x) => x.year === y), el = $("[data-manual]", host); if (mine === ticket && m && el) el.outerHTML = [m.sources.find((x) => /part 2/i.test(x.label)) || m.sources[0]].map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener"><b>Official manual</b><small>${esc(x.label)}${m.version ? `, ${esc(m.version)}` : ""} (PDF)</small></a>`).join(""); }).catch(() => {});
    near(host, () => record(y).then((r) => {
      const el = $("[data-record]", host); if (mine !== ticket || !r || !el || !r.matches) return; el.hidden = false;
      el.innerHTML = `<div><b>${num(r.teams)}</b><span>${y === currentSeason() ? "teams this season" : "teams competed"}</span></div><div><b>${num(r.matches)}</b><span>matches played${y === currentSeason() ? " so far" : ""}</span></div>${r.top ? `<div class="wide"><b>${num(r.top.pts)} points</b><span>${y === currentSeason() ? "Highest alliance score so far" : "Highest alliance score"}, without penalties: ${r.top.teams.map(([n, t]) => `<a href="https://ftcscout.org/teams/${n}" target="_blank" rel="noopener">${n}${t ? ` ${esc(t)}` : ""}</a>`).join(", ")} at <a href="https://ftcscout.org/events/${y}/${esc(r.top.code)}/matches" target="_blank" rel="noopener">${esc(r.top.event)}</a>${r.top.start ? `, ${day(r.top.start, { year: "numeric" })}` : ""}.</span></div>` : ""}`;
    }).catch(() => {}));
    if (calc) quizCard($("[data-quiz]", host), calc, s, seasons);
    const sel = $("[data-with]", host), cmp = () => compare($("[data-cmp]", host), s, seasons.find((x) => x.year === +sel.value)); sel.addEventListener("change", cmp); cmp();
  }

  function quizCard(host, calc, s, seasons) {
    let qs = [], i = 0, right = 0, best = 0; const key = `ss-quiz:${s.year}`; try { best = +localStorage.getItem(key) || 0; } catch {}
    const begin = () => { qs = F.quiz(calc, s, seasons); i = right = 0; ask(); };
    const intro = () => { host.innerHTML = `<h3>How well do you know ${esc(s.name)}?</h3><p class="muted">Eight questions from the official point values and rules. They change every time.</p>${best ? `<p>Your best: <b>${best} of 8</b></p>` : ""}<button type="button" class="btn primary" data-start>${best ? "Play again" : "Start the quiz"}</button>`; $("[data-start]", host).addEventListener("click", begin); };
    const ask = () => {
      const q = qs[i]; host.innerHTML = `<p class="fx-step">Question ${i + 1} of ${qs.length} <span>${right} right</span></p><h3 tabindex="-1">${esc(q.q)}</h3><div class="fx-opts">${q.options.map((o, k) => `<button type="button" data-k="${k}">${esc(o)}</button>`).join("")}</div><div data-why aria-live="polite"></div>`; $("h3", host).focus({ preventScroll: true });
      $$("[data-k]", host).forEach((b) => b.addEventListener("click", () => {
        const ok = +b.dataset.k === q.answer; if (ok) right++;
        $$("[data-k]", host).forEach((x) => { x.disabled = true; if (+x.dataset.k === q.answer) x.className = "ok"; else if (x === b) x.className = "no"; });
        $("[data-why]", host).innerHTML = `<p><b>${ok ? "Right." : "Not quite."}</b> ${esc(q.why)}</p><button type="button" class="btn primary" data-next>${i < qs.length - 1 ? "Next question" : "See your score"}</button>`;
        $("[data-next]", host).addEventListener("click", () => { i++; if (i < qs.length) ask(); else done(); }); $("[data-next]", host).focus({ preventScroll: true });
      }));
    };
    const done = () => {
      const top = right > best; if (top) { best = right; try { localStorage.setItem(key, best); } catch {} }
      host.innerHTML = `<h3 tabindex="-1">${right} of ${qs.length}</h3><p>${right === qs.length ? `Perfect. You could explain ${esc(s.name)} to anyone.` : right >= 6 ? "You know this game well." : right >= 4 ? "Good start. Read the scoring table above and try again." : "Read the season above, then have another go."}${top ? " That's your best yet." : ""}</p><button type="button" class="btn primary" data-start>Play again</button>`;
      $("h3", host).focus({ preventScroll: true }); $("[data-start]", host).addEventListener("click", begin);
    };
    intro();
  }

  function compare(host, a, b) {
    const of = (s) => CALC.find((x) => x.year === s.year), top = (s) => { const t = F.tasks(of(s)).sort((m, n) => n.pts - m.pts)[0]; return t ? `${t.label} (${t.pts} points)` : "—"; }, rps = (s) => of(s)?.rp?.map((r) => r.label).join(", ") || "None";
    const rows = [["The idea", (s) => s.tagline], ["Endgame", (s) => `Last ${s.endgame || 30} seconds`], ["Worth the most at once", top], ["On the field", (s) => s.elements.map((e) => e.name).join(", ")], ["Bonus ranking points", rps], ["What made it special", (s) => s.unique]];
    host.innerHTML = `<div class="fx-scroll" tabindex="0" role="region" aria-label="Game comparison"><table><thead><tr><td></td>${[a, b].map((s) => `<th scope="col">${esc(s.name)}<small>${seasonLabel(s.year)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><th scope="row">${l}</th><td>${esc(f(a))}</td><td>${esc(f(b))}</td></tr>`).join("")}<tr data-hi hidden></tr></tbody></table></div>`;
    near(host, () => Promise.all([record(a.year), record(b.year)]).then((l) => { const el = $("[data-hi]", host); if (!el || !l.some((r) => r?.top)) return; el.hidden = false; el.innerHTML = `<th scope="row">Highest alliance score</th>${l.map((r) => `<td>${r?.top ? `${num(r.top.pts)} points` : "Not recorded"}</td>`).join("")}`; }).catch(() => {}));
  }

  /* ---------------- Rule finder ---------------- */
  function rules() {
    const host = $("#rule-finder"); if (!host) return; let find = null, M = null, want = 0, timer = 0;
    manuals().then((list) => {
      const here = new URLSearchParams(location.search), asked = list.find((m) => m.year === +here.get("rules"))?.year, cur = list.find((m) => m.year === currentSeason()) || list[0];
      host.innerHTML = `<form class="fx-search" role="search" aria-label="Rules"><label><span>Season</span><select class="input select" name="y">${list.map((m) => `<option value="${m.year}"${m.year === (asked || cur.year) ? " selected" : ""}>${esc(m.name)} (${seasonLabel(m.year)})</option>`).join("")}</select></label><label class="grow"><span>Rule number or topic</span><input class="input" type="search" name="q" placeholder="Try G421, motors, or robot size" autocomplete="off" maxlength="80"></label></form>
        <div class="fx-chips">${["robot size", "pinning", "motors", "battery", "portfolio", "safety glasses"].map((t) => `<button type="button" class="chip" data-t="${t}">${t}</button>`).join("")}</div><p class="fine" role="status" data-n></p><ol class="fx-rules"></ol>`;
      const f = $("form", host), out = $(".fx-rules", host), n = $("[data-n]", host);
      const run = async () => {
        const q = f.q.value.trim(), y = +f.y.value, my = ++want; if (!q) { out.innerHTML = ""; n.textContent = ""; return; }
        if (M?.year !== y) { n.textContent = "Opening the manual…"; let m; try { m = await once(`manual:${y}`, () => file(`content/manuals/${y}.json`), 0); } catch { if (my === want) n.textContent = "The manual couldn't load. Check your connection and try again."; return; } if (my !== want) return; M = m; find = F.finder(m.docs); }
        const hits = find(q, 12); n.textContent = hits.length ? `${hits.length === 12 ? "Best 12 matches" : `${hits.length} match${hits.length === 1 ? "" : "es"}`} in the ${M.name} manual${M.version ? ` (${M.version})` : ""}.` : `Nothing about "${q}" in the ${M.name} manual. Try another word, or ask Steel AI.`;
        out.innerHTML = hits.map(({ d }) => { const src = M.sources[d.m] || M.sources[0], body = (d.t && d.x.startsWith(d.t) ? d.x.slice(d.t.length).replace(/^\s*[–-]?\s*/, "") : d.x) || d.x; return `<li><details><summary>${d.r ? `<b class="fx-id">${esc(d.r)}</b>` : ""}<span><b>${esc(d.t || d.s || "From the manual")}</b><small>${F.snippet(body, q, 190).map(([t, m]) => (m ? `<mark>${esc(t)}</mark>` : esc(t))).join("")}</small></span></summary><p>${esc(body)}</p><a class="link-arrow" href="${esc(src.url)}#page=${d.p}" target="_blank" rel="noopener">Page ${d.p} of the ${esc(src.label)} ${ICON.arrow}</a></details></li>`; }).join("");
        if (hits.length === 1) $("details", out).open = true;
      };
      f.addEventListener("submit", (e) => { e.preventDefault(); run(); }); f.q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 250); }); f.y.addEventListener("change", run);
      $$("[data-t]", host).forEach((b) => b.addEventListener("click", () => { f.q.value = b.dataset.t; run(); }));
      if (asked && here.get("q")) { f.q.value = here.get("q").slice(0, 80); run(); }
    }).catch(() => { host.innerHTML = `<p class="muted">The manuals couldn't load. Refresh the page to try again.</p>`; });
  }

  /* ---------------- Team lookup ---------------- */
  function teams(c) {
    const host = $("#team-finder"); if (!host) return; const us = Number(c.team.number); let my = 0;
    host.innerHTML = `<h3>Look up a team</h3><form class="fx-search" role="search" aria-label="Teams"><label class="grow"><span>Team number or name</span><input class="input" type="search" name="q" autocomplete="off" maxlength="50" placeholder="${us}"></label><button class="btn primary" type="submit">Search</button></form><div data-out aria-live="polite"><button type="button" class="fx-link" data-us>Show Steel Surge</button></div>`;
    const out = $("[data-out]", host), busy = () => { out.innerHTML = `<p class="muted">Looking on FTCScout…</p>`; }, fail = () => { out.innerHTML = `<p class="muted">FTCScout isn't answering right now. Try again in a minute.</p>`; };
    async function show(n) {
      const t = ++my; busy(); const y = currentSeason();
      try {
        const base = "name rookieYear location { city state country } awards { season type placement eventCode }", part = (k, s) => `q${k}: quickStats(season:${s}) { tot { value rank } auto { value } count } e${k}: events(season:${s}) { eventCode event { name start } stats { ... on TeamEventStats${s} { rank wins losses ties } } }`;
        let d; try { d = (await gql(`{ t: teamByNumber(number:${n}) { ${base} ${part(0, y)} ${part(1, y - 1)} } }`)).t; } catch { d = (await gql(`{ t: teamByNumber(number:${n}) { ${base} ${part(1, y - 1)} } }`)).t; } // in early September the new season isn't there yet
        if (t !== my) return; if (!d) { out.innerHTML = `<p class="muted">FTCScout has no team ${n}.</p>`; return; }
        const q = d.q0 || d.q1, sy = d.q0 ? y : y - 1, evs = [...(d.e0 || []).map((e) => ({ ...e, y })), ...(d.e1 || []).map((e) => ({ ...e, y: y - 1 }))].sort((a, b) => String(b.event.start).localeCompare(String(a.event.start))), aw = [...(d.awards || [])].sort((a, b) => b.season - a.season || a.placement - b.placement);
        out.innerHTML = `<div class="fx-team"><header><b>${n}</b><h4>${esc(d.name)}</h4><p class="muted">${esc(place(d.location))}${d.rookieYear ? ` · First season ${seasonLabel(d.rookieYear)}` : ""}</p></header>
          ${q?.tot ? `<div class="fx-nums"><div><b>${r1(q.tot.value)}</b><span>points a match (OPR), ${seasonLabel(sy)}</span></div><div><b>${r1(q.auto?.value)}</b><span>of that in autonomous</span></div><div><b>${num(q.tot.rank)}</b><span>in the world, of ${num(q.count)} teams</span></div></div>` : `<p class="muted">No match stats in the last two seasons.</p>`}
          ${evs.length ? `<h5>Events</h5><ul>${evs.slice(0, 6).map((e) => `<li><a href="https://ftcscout.org/events/${e.y}/${esc(e.eventCode)}" target="_blank" rel="noopener">${esc(e.event.name)}</a><span>${day(e.event.start, { year: "numeric" })}${e.stats?.rank ? ` · ranked ${e.stats.rank}, ${e.stats.wins}-${e.stats.losses}-${e.stats.ties}` : ""}</span></li>`).join("")}</ul>` : ""}
          ${aw.length ? `<h5>${aw.length} award${aw.length === 1 ? "" : "s"}</h5><ul>${aw.slice(0, 5).map((a) => `<li>${esc(awardName(a))}<span>${seasonLabel(a.season)}</span></li>`).join("")}</ul>${aw.length > 5 ? `<p class="fine">and ${aw.length - 5} more</p>` : ""}` : ""}
          <a class="link-arrow" href="https://ftcscout.org/teams/${n}" target="_blank" rel="noopener">Full history on FTCScout ${ICON.arrow}</a></div>`;
      } catch { if (t === my) fail(); }
    }
    $("form", host).addEventListener("submit", async (e) => {
      e.preventDefault(); const q = e.target.q.value.trim().replace(/^(ftc)?\s*(team)?\s*(number|no\.?)?\s*#?\s*(\d{1,6})$/i, "$4"); if (!q) return show(us); // "#27254" and "team 27254" are the number if (/^\d{1,6}$/.test(q)) return show(+q); const t = ++my; busy();
      try { const l = (await gql(`{ t: teamsSearch(region:All, limit:12, searchText:${JSON.stringify(q)}) { number name location { city state country } } }`)).t; if (t !== my) return; if (l.length === 1) return show(l[0].number); out.innerHTML = l.length ? `<ul class="fx-pickteam">${l.map((x) => `<li><button type="button" data-team="${x.number}"><b>${x.number}</b> ${esc(x.name)}<small>${esc(place(x.location))}</small></button></li>`).join("")}</ul>` : `<p class="muted">No team called "${esc(q)}". Try its number.</p>`; } catch { if (t === my) fail(); }
    });
    out.addEventListener("click", (e) => { const b = e.target.closest("[data-team]"); if (b) show(+b.dataset.team); if (e.target.closest("[data-us]")) show(us); });
  }

  /* ---------------- Event finder ---------------- */
  const US = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "Washington, DC", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };
  function events(c) {
    const host = $("#event-finder"); if (!host) return; const home = (String(c.team.location || "").match(/,\s*([A-Z]{2})\b/) || [])[1] || "PA", y = currentSeason(), canScout = controls(c).scouting !== false && controls(c).calculator !== false, today = new Date().toLocaleDateString("en-CA"); let more = 8;
    host.innerHTML = `<h3>Find an event near you</h3><div data-out><p class="muted">Loading this season's events…</p></div>`; const out = $("[data-out]", host);
    once(`events:${y}:${today}`, async () => (await gql(`{ e: eventsSearch(season:${y}, region:All, start:"${today}", limit:2000) { code name type start end location { city state country } } }`)).e.filter((e) => e.type !== "Practice").map((e) => [e.code, e.name, e.type, e.start, e.end, e.location?.city || "", e.location?.state || "", e.location?.country || ""]), 36e5).then((raw) => {
      const list = raw.map(([code, name, type, start, end, city, state, country]) => ({ code, name, type, start, end, location: { city, state, country } })).sort((a, b) => String(a.start).localeCompare(String(b.start)) || a.name.localeCompare(b.name));
      if (!list.length) { out.innerHTML = `<p class="muted">No more ${seasonLabel(y)} events are posted. New ones appear here by themselves, usually in October and November.</p>`; return; }
      const keyOf = (e) => (e.location.country === "USA" ? `US-${e.location.state}` : e.location.country), count = {}; for (const e of list) count[keyOf(e)] = (count[keyOf(e)] || 0) + 1;
      const st = Object.keys(count).filter((k) => US[k.slice(3)] && k.startsWith("US-")).sort((a, b) => US[a.slice(3)].localeCompare(US[b.slice(3)])), co = Object.keys(count).filter((k) => k && !k.startsWith("US-")).sort(), opt = (k, l) => `<option value="${esc(k)}"${k === `US-${home}` ? " selected" : ""}>${esc(l)} (${count[k]})</option>`;
      out.innerHTML = `<form class="fx-search"><label class="grow"><span>Where</span><select class="input select" name="w"><option value="">Everywhere (${list.length})</option><optgroup label="United States">${st.map((k) => opt(k, US[k.slice(3)])).join("")}</optgroup><optgroup label="Other countries">${co.map((k) => opt(k, k)).join("")}</optgroup></select></label><label class="grow"><span>Kind</span><select class="input select" name="k"><option value="">All kinds</option>${[...new Set(list.map((e) => e.type))].map((t) => `<option value="${esc(t)}">${esc(EVENT_KINDS[t] || t)}</option>`).join("")}</select></label></form><ul class="fx-events"></ul><div data-more></div>`;
      const f = $("form", out), draw = () => {
        const l = list.filter((e) => (!f.w.value || keyOf(e) === f.w.value) && (!f.k.value || e.type === f.k.value));
        $(".fx-events", out).innerHTML = l.slice(0, more).map((e) => `<li><time datetime="${esc(String(e.start).slice(0, 10))}">${day(e.start)}</time><span><a href="https://ftcscout.org/events/${y}/${esc(e.code)}" target="_blank" rel="noopener">${esc(e.name)}</a><small>${esc(place(e.location))} · ${esc(EVENT_KINDS[e.type] || e.type)}${e.end && e.end !== e.start ? `, to ${day(e.end)}` : ""}</small></span>${canScout ? `<a class="btn ghost sm" href="${url(`calculator.html?season=${y}&event=${encodeURIComponent(e.code)}#sheets`)}" aria-label="Scout ${esc(e.name)}">Scout it</a>` : ""}</li>`).join("") || `<li class="muted">None coming up. Try another place or kind.</li>`;
        $("[data-more]", out).innerHTML = l.length > more ? `<button type="button" class="btn sm" data-m>Show ${Math.min(20, l.length - more)} more</button>` : ""; $("[data-m]", out)?.addEventListener("click", () => { more += 20; draw(); });
      };
      f.addEventListener("change", () => { more = 8; draw(); }); f.addEventListener("submit", (e) => e.preventDefault()); draw();
    }).catch(() => { out.innerHTML = `<p class="muted">FTCScout isn't answering right now. <a href="https://ftcscout.org/events/${y}" target="_blank" rel="noopener">Browse events there</a> instead.</p>`; });
  }
  /** Runs once, when something is close to being on screen. */
  function near(el, fn) { if (!el) return; let did = false; const io = new IntersectionObserver((l) => { if (!did && l.some((e) => e.isIntersecting)) { did = true; io.disconnect(); fn(); } }, { rootMargin: "600px" }); io.observe(el); }

  /* ---------------- A match, with this season's timing ---------------- */
  function match(s) {
    const host = $(".match-timeline"); if (!host) return; const end = s.endgame || 30, t = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`;
    $(".match-phase.tele span", host).textContent = t(120 - end); $(".match-phase.end span", host).textContent = t(end); $(".match-phase.end p", host).textContent = `The last ${end === 60 ? "minute" : `${end} seconds`} in ${s.name}, often with special tasks.`;
    const parts = [["auto", 0, 30, "Autonomous", s.periods.auto], ["gap", 30, 38, "Transition", "Drivers pick up their controllers and get ready for driver control."], ["tele", 38, 158 - end, "Driver-controlled", s.periods.teleop], ["end", 158 - end, 158, "Endgame", s.periods.endgame]];
    const box = document.createElement("div"); box.className = "fx-play"; box.innerHTML = `<div class="fx-play-row"><button type="button" class="btn primary" data-go>Play a ${esc(s.name)} match</button><label><span class="sr-only">Time in the match</span><input type="range" min="0" max="158" value="0" step="1"></label><output></output></div><p class="fx-now"></p>`; host.after(box);
    const r = $("input", box), b = $("[data-go]", box); let timer = 0, was = "";
    const draw = () => { const v = +r.value, p = parts.find((x) => v >= x[1] && v < x[2]) || parts[3], left = p[0] === "auto" ? 30 - v : p[0] === "gap" ? 38 - v : 158 - v; $("output", box).textContent = v >= 158 ? "Match over" : `${p[3]}, ${t(left)} left`; r.setAttribute("aria-valuetext", $("output", box).textContent); if (p[0] !== was) { was = p[0]; $(".fx-now", box).textContent = p[4]; $$(".match-phase", host).forEach((x) => x.classList.toggle("now", x.classList.contains(p[0]))); } };
    const stop = () => { clearInterval(timer); timer = 0; b.textContent = +r.value >= 158 ? "Play again" : "Play"; };
    b.addEventListener("click", () => { if (timer) return stop(); if (+r.value >= 158) r.value = 0; b.textContent = "Pause"; timer = setInterval(() => { r.value = +r.value + 1; draw(); if (+r.value >= 158) stop(); }, 250); }); // 4 times as fast as a real match
    r.addEventListener("input", draw); draw();
  }

  /* ---------------- Glossary search and the page menu ---------------- */
  function glossary() {
    const dl = $(".glossary"); if (!dl) return;
    let groups = []; try { groups = JSON.parse(dl.dataset.groups); } catch {}
    const rows = $$(":scope > div", dl), f = document.createElement("div"); f.className = "fx-search fx-gloss";
    f.innerHTML = `<label class="grow"><span>Find a word</span><input class="input" type="search" maxlength="40" autocomplete="off"></label>
      <div class="fx-chips" role="group" aria-label="Kind of word">${[...groups, ["", `All ${rows.length}`]].map(([id, name]) => `<button type="button" class="chip" data-g="${esc(id)}">${esc(name)}</button>`).join("")}</div><p class="fine" role="status"></p>`;
    dl.before(f);
    const input = $("input", f), note = $("p", f); let group = groups[0]?.[0] || "";
    const items = rows.map((d) => ({ d, title: $("dt", d).textContent, sub: $("dd", d)?.textContent || "", words: d.dataset.also || "" })); // same search as Find anything: plurals, little words, and typos are fine
    const draw = () => {
      const q = input.value.trim(), hits = q ? window.SS.findMatches(items, q).map((x) => x.d) : [], n = hits.length;
      rows.forEach((d) => { const at = hits.indexOf(d); d.hidden = q ? at < 0 : !!group && d.dataset.g !== group; d.style.order = q && at >= 0 ? at - rows.length : ""; });
      $$("[data-g]", f).forEach((b) => b.setAttribute("aria-pressed", String(!q && b.dataset.g === group)));
      note.textContent = q ? (n ? `${n} word${n === 1 ? "" : "s"}` : "Not in our word list. ") : "";
      if (q && !n && window.SteelAI) { const b = document.createElement("button"); b.type = "button"; b.className = "fx-link"; b.textContent = `Ask Steel AI about "${q}"`; b.addEventListener("click", () => window.SteelAI.ask(`What is ${q}?`)); note.append(b); }
    };
    input.addEventListener("input", draw);
    $$("[data-g]", f).forEach((b) => b.addEventListener("click", () => { group = b.dataset.g; input.value = ""; draw(); }));
    draw();
    // ftc.html#word-encoder (from the site search) opens the list on that word
    const toWord = () => { const m = location.hash.match(/^#word-([a-z0-9-]+)$/), dt = m && $$("dt", dl).find((x) => x.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === m[1]); if (!dt) return; input.value = dt.textContent; draw(); f.scrollIntoView({ block: "center", behavior: "instant" }); };
    addEventListener("hashchange", toWord); toWord(); document.addEventListener("ss:ready", () => setTimeout(toWord, 60)); // again once the live parts above have their real size
  }
  function menu() {
    const nav = $(".ftc-nav"); if (!nav) return; const links = $$("a", nav), secs = links.map((a) => $(a.getAttribute("href"))).filter(Boolean), row = nav.firstElementChild; let cur = null, raf = 0;
    const mark = () => { raf = 0; const line = nav.getBoundingClientRect().bottom + 60; let s = null; for (const x of secs) if (x.getBoundingClientRect().top <= line) s = x; if (s === cur) return; cur = s; links.forEach((a) => { if (!s || a.getAttribute("href") !== `#${s.id}`) return a.removeAttribute("aria-current"); a.setAttribute("aria-current", "true"); row.scrollTo({ left: a.offsetLeft - row.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2 }); }); };
    addEventListener("scroll", () => { raf ||= requestAnimationFrame(mark); }, { passive: true }); mark();
  }

  window.FTCTools = { season, start(c, cur) { near($("#rules"), rules); near($("#explore"), () => { teams(c); events(c); }); match(cur); glossary(); } };
  menu();
})();
