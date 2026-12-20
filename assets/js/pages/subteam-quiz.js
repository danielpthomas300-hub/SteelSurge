/* ==========================================================================
   Steel Surge — "Which subteam are you?" (Team page personality quiz)
   Eight questions. Each answer adds points to one or two of six personality
   types. A type that isn't its own subteam on this team counts toward the
   subteam it usually belongs to (CAD and Drive team → Mechanical, Media →
   Outreach), so the result is always a real subteam from the member list.
   Results are saved on this device, and team.html#quiz=builder opens a
   shared result. Balance is checked by tools/test_features.js.
   ========================================================================== */
(function (root) {
  "use strict";
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const TYPES = {
    builder: {
      name: "The Builder", dept: "Mechanical", color: "#ff8a3d", tagline: "Hands on, tools out, problem solved.",
      icon: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.8 1.8 0 0 0 2.6 2.6l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
      blurb: "You learn by doing. Hand you a pile of parts and a problem and you'll have a prototype by the end of the day, then a better one by the end of the week.",
      does: ["Build the drivetrain, intake, and scoring mechanisms", "Fix the robot fast between matches", "Test, break, and rebuild until it's reliable"],
      strengths: ["Hands-on", "Problem solver", "Calm under pressure"],
      first: "Ask a mechanical lead to show you how to build a goBILDA channel frame, then build one yourself.",
    },
    designer: {
      name: "The Designer", dept: "Mechanical", alt: ["CAD", "Design"], color: "#9b7bff", tagline: "Sees the whole robot before it exists.",
      icon: svg('<path d="M3 21 12 3l9 18"/><path d="M7.5 12h9"/><circle cx="12" cy="3" r="1"/>'),
      blurb: "You picture the robot before a single part is cut. Clean, measured designs make you happy, and nothing beats watching your model turn into real metal and plastic.",
      does: ["Model the robot in Onshape before it's built", "Design 3D-printed parts and brackets", "Make sure everything fits inside the 18-inch box"],
      strengths: ["Precise", "Visual thinker", "Plans ahead"],
      first: "Make a free Onshape account and work through the CAD lessons in our Code Lab's Start here tab.",
    },
    coder: {
      name: "The Coder", dept: "Programming", alt: ["Software", "Code"], color: "#34d399", tagline: "Turns logic into motion.",
      icon: svg('<path d="m8 8-5 4 5 4M16 8l5 4-5 4M13.5 5l-3 14"/>'),
      blurb: "You like making things happen with logic. A robot that drives itself for 30 seconds because of code you wrote? That's the dream.",
      does: ["Program the autonomous routine", "Tune driver controls and sensors", "Hunt down bugs before matches"],
      strengths: ["Logical", "Patient", "Curious"],
      first: "Try Level 1 of our Code Lab: find the bugs in real FTC Java, right in your browser.",
    },
    driver: {
      name: "The Driver", dept: "Mechanical", alt: ["Drive team", "Drive", "Strategy"], color: "#ff5c7a", tagline: "Cool head, quick hands, game on.",
      icon: svg('<rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>'),
      blurb: "You thrive when the clock is ticking. Quick reactions, steady nerves, and a game plan: you're the one who turns a good robot into a winning match.",
      does: ["Drive the robot in matches", "Practice cycles and plan match strategy", "Talk with alliance partners before each match"],
      strengths: ["Fast reflexes", "Competitive", "Steady nerves"],
      first: "Play Mecanum Rush in our arcade, then ask to try driving the real robot at practice.",
    },
    connector: {
      name: "The Connector", dept: "Outreach", alt: ["Community"], color: "#ffb547", tagline: "Brings people into robotics.",
      icon: svg('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0M14 19a4 4 0 0 1 7.5-2"/>'),
      blurb: "You bring people together. Whether it's teaching kids about robots or thanking a sponsor, you make sure everyone knows what Steel Surge is about.",
      does: ["Run demos and STEM events", "Mentor younger students", "Reach out to sponsors and the community"],
      strengths: ["Friendly", "Great communicator", "Organized"],
      first: "Come along to our next outreach event and help run a robot demo.",
    },
    storyteller: {
      name: "The Storyteller", dept: "Outreach", alt: ["Media", "Marketing", "Business"], color: "#38c8e8", tagline: "Makes sure the work gets seen.",
      icon: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'),
      blurb: "You see the story in everything. Photos, videos, the engineering portfolio, the team's look: you make sure judges, sponsors, and fans notice what we built.",
      does: ["Shoot photos and videos", "Write and design the engineering portfolio", "Run social media and team branding"],
      strengths: ["Creative", "Detail-minded", "Good writer"],
      first: "Run our portfolio check on Match tools and see what judges look for.",
    },
  };
  const QUIZ = [
    ["It's the first build day of the season. What do you grab first?", [["A wrench and a box of parts", { builder: 2 }], ["A laptop, to sketch the robot in CAD", { designer: 2 }], ["The game manual, to plan the autonomous", { coder: 2 }], ["A camera, to film the kickoff", { storyteller: 2 }]]],
    ["A friend asks what robotics is like. You…", [["Show them a mechanism you designed", { designer: 2 }], ["Show them the robot driving itself", { coder: 1, driver: 1 }], ["Invite them to our next outreach event", { connector: 2 }], ["Tell them about our closest match", { driver: 2 }]]],
    ["Pick the school project you'd enjoy most:", [["A popsicle-stick bridge", { builder: 2 }], ["Coding a small game", { coder: 2 }], ["Making a short documentary", { storyteller: 2 }], ["Organizing a fundraiser", { connector: 2 }]]],
    ["The robot breaks one minute before a match. You…", [["Grab the tools and fix it", { builder: 2 }], ["Check whether it's wiring or code", { coder: 2 }], ["Keep everyone calm and focused", { connector: 2 }], ["Plan how to play the match without that part", { driver: 2 }]]],
    ["What sounds most satisfying?", [["A part you designed fits the first time", { designer: 2 }], ["Code that works with no bugs", { coder: 2 }], ["A kid at a demo saying \"I want to do robotics!\"", { connector: 2 }], ["Winning a close match at the buzzer", { driver: 2 }]]],
    ["At a competition, where would we find you?", [["In the pits, keeping the robot running", { builder: 2 }], ["At the field, holding the controller", { driver: 2 }], ["Talking to the judges about our work", { storyteller: 2 }], ["Scouting other teams' robots", { coder: 1, driver: 1 }]]],
    ["Which app would you open first?", [["Onshape, to design a part", { designer: 2 }], ["A video editor, to cut a team reel", { storyteller: 2 }], ["A code editor", { coder: 1, designer: 1 }], ["A group chat, to plan the next meetup", { connector: 2 }]]],
    ["Your teammates would say you're the one who…", [["Can fix anything", { builder: 2 }], ["Stays cool when it counts", { driver: 2 }], ["Makes everything look great", { storyteller: 2 }], ["Thinks three steps ahead", { designer: 2 }]]],
  ];
  const ORDER = Object.keys(TYPES);
  /** Points per type for a list of answer indexes. */
  function score(picks) {
    const pts = Object.fromEntries(ORDER.map((k) => [k, 0])), last = {};
    picks.forEach((p, i) => { const o = QUIZ[i]?.[1][p]; if (o) for (const [k, v] of Object.entries(o[1])) { pts[k] += v; last[k] = i; } });
    Object.defineProperty(pts, "_last", { value: last }); // not counted as a type
    return pts;
  }
  /** Types ranked by points. A tie goes to the type picked most recently, then to the order above.
      Only types allowed by `keep`. */
  const rank = (pts, keep = () => true) => { const l = pts._last || {}; return ORDER.filter(keep).sort((a, b) => pts[b] - pts[a] || (l[b] ?? -1) - (l[a] ?? -1) || ORDER.indexOf(a) - ORDER.indexOf(b)); };
  const api = { TYPES, QUIZ, ORDER, score, rank };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }

  /* ---------------- The page ---------------- */
  const KEY = "ss-subteam";
  root.SS._.subteamQuiz = function subteamQuiz(c, team, apply) {
    const { $, esc, url, memberSlug, toast, reducedMotion } = root.SS._;
    const host = $("#subteam-quiz"), section = $("#quiz"); if (!host || !section) return;
    const depts = [...new Set(team.map((m) => m.dept).filter(Boolean))];
    if (depts.length < 2) return;
    const lc = (s) => String(s).toLowerCase();
    /** The team's subteam for a type: its own name or alias if the team has it, else its usual home. */
    const deptOf = (k) => { const t = TYPES[k]; return depts.find((d) => (t.alt || []).some((a) => lc(a) === lc(d))) || depts.find((d) => lc(d) === lc(t.dept) || lc(d).includes(lc(t.dept))); };
    const usable = ORDER.filter(deptOf);
    if (!usable.length) return;
    section.hidden = false;
    const saved = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && TYPES[v.type] ? v : null; } catch { return null; } };
    let step = 0, picks = [], dir = 1;
    const anim = (el) => { if (reducedMotion || !el) return; el.classList.remove("sq-in", "sq-back-in"); void el.offsetWidth; el.classList.add(dir > 0 ? "sq-in" : "sq-back-in"); };
    const style = (k) => `style="--sq:${TYPES[k].color}"`;
    const focusHead = () => $("h3", host)?.focus({ preventScroll: true });
    const keepInView = () => { const r = host.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * 0.6) host.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" }); };

    function intro(shared) {
      const last = saved();
      host.innerHTML = `<div class="sq-card sq-intro">
        ${shared ? `<p class="sq-shared">Someone shared their result: <b ${style(shared)}>${esc(TYPES[shared].name)}</b>. Which one are you?</p>` : ""}
        <ul class="sq-types" aria-label="The six types">${usable.map((k) => `<li><button type="button" class="sq-type" data-peek="${k}" ${style(k)}><span class="sq-ico">${TYPES[k].icon}</span><b>${esc(TYPES[k].name.replace(/^The /, ""))}</b><small>${esc(deptOf(k))}</small></button></li>`).join("")}</ul>
        <p class="sq-meta">${QUIZ.length} questions · about a minute · no sign-up</p>
        <div class="sq-actions sq-center"><button type="button" class="btn primary" data-go>${last ? "Take it again" : "Start the quiz"}</button>${last ? `<button type="button" class="btn" data-last>See my result: ${esc(TYPES[last.type].name)}</button>` : ""}</div>
        <p class="sq-tip">Tap any type to read about it.</p></div>`;
      $("[data-go]", host).onclick = () => { step = 0; picks = []; dir = 1; ask(); keepInView(); };
      const l = $("[data-last]", host); if (l) l.onclick = () => result(last.type, last.picks, { fromSave: true });
      host.querySelectorAll("[data-peek]").forEach((b) => (b.onclick = () => result(b.dataset.peek, null, { peek: true })));
    }

    function ask() {
      const [q, opts] = QUIZ[step];
      host.innerHTML = `<div class="sq-card sq-q">
        <div class="sq-top"><span class="sq-step">Question ${step + 1} of ${QUIZ.length}</span>${step ? `<button type="button" class="sq-link" data-back>← Back</button>` : `<button type="button" class="sq-link" data-quit>Cancel</button>`}</div>
        <div class="sq-progress" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="${QUIZ.length}" aria-valuenow="${step}" aria-valuetext="${step} of ${QUIZ.length} answered"><i style="width:${(step / QUIZ.length) * 100}%"></i></div>
        <div class="sq-body"><h3 tabindex="-1" id="sq-q">${esc(q)}</h3>
        <div class="sq-opts" role="group" aria-labelledby="sq-q">${opts.map(([a], i) => `<button type="button" class="sq-opt${picks[step] === i ? " picked" : ""}" data-i="${i}"><kbd aria-hidden="true">${i + 1}</kbd><span>${esc(a)}</span></button>`).join("")}</div></div>
        <p class="sq-hint" aria-hidden="true">Press 1–4 to answer</p></div>`;
      anim($(".sq-body", host)); focusHead();
      host.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => choose(Number(b.dataset.i))));
      const back = $("[data-back]", host); if (back) back.onclick = () => { dir = -1; step--; ask(); };
      const quit = $("[data-quit]", host); if (quit) quit.onclick = () => intro();
    }
    let busy = false;
    function choose(i) {
      if (busy) return; busy = true;
      picks[step] = i; picks.length = step + 1;
      host.querySelectorAll("[data-i]").forEach((b) => b.classList.toggle("picked", Number(b.dataset.i) === i));
      setTimeout(() => { busy = false; dir = 1; step++; if (step < QUIZ.length) ask(); else finish(); }, reducedMotion ? 0 : 220);
    }
    function finish() {
      const ranked = rank(score(picks), deptOf);
      try { localStorage.setItem(KEY, JSON.stringify({ type: ranked[0], picks, at: Date.now() })); } catch {}
      root.SS.trophy?.("my-crew");
      result(ranked[0], picks, { fresh: true });
    }

    function result(k, answers, { peek = false, fresh = false, shared = false } = {}) {
      const t = TYPES[k], dept = deptOf(k);
      const pts = answers ? score(answers) : null, ranked = pts ? rank(pts, deptOf) : null;
      const second = ranked && pts[ranked[1]] > 0 ? ranked[1] : null;
      const total = pts ? ranked.reduce((a, x) => a + pts[x], 0) || 1 : 1;
      // Whole percentages that add up to 100 (the top type takes the rounding)
      const pct = {}; if (pts) { const shown = ranked.filter((x) => pts[x] > 0); shown.forEach((x) => (pct[x] = Math.round((pts[x] / total) * 100))); if (shown.length) pct[shown[0]] += 100 - shown.reduce((a, x) => a + pct[x], 0); }
      const crew = team.filter((m) => m.dept === dept).slice(0, 6);
      const initials = (n) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
      host.innerHTML = `<article class="sq-card sq-result" ${style(k)}>
        <header class="sq-hero"><span class="sq-badge">${t.icon}</span><div>
          <p class="sq-step">${peek ? "Personality type" : shared ? "Their result" : "You're"}</p><h3 tabindex="-1">${esc(t.name)}</h3><p class="sq-tagline">${esc(t.tagline)}</p></div></header>
        <p class="sq-dept">${peek || shared ? "Subteam" : "Your subteam"}: <b>${esc(dept)}</b>${second ? ` · with a bit of <button type="button" class="sq-link" data-peek="${second}">${esc(TYPES[second].name)}</button>` : ""}</p>
        <p class="sq-blurb">${esc(t.blurb)}</p>
        <div class="sq-cols"><div><h4>What you'd do</h4><ul class="sq-does">${t.does.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
          <h4>Try this first</h4><p class="sq-first">${esc(t.first)}</p></div>
          <div><h4>Strengths</h4><div class="sq-tags">${t.strengths.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
          ${pts ? `<h4>Your mix</h4><ul class="sq-mix">${ranked.filter((x) => pts[x] > 0).map((x) => `<li ${style(x)}><span>${esc(TYPES[x].name.replace(/^The /, ""))}</span><i><b style="width:${pct[x]}%"></b></i><small>${pct[x]}%</small></li>`).join("")}</ul>` : ""}</div></div>
        ${crew.length ? `<div class="sq-crew"><h4>Meet the ${esc(dept)} crew</h4><ul>${crew.map((m) => `<li><a href="#member-${esc(memberSlug(m.name))}"><span class="sq-face">${m.photo ? `<img src="${url(m.photo)}" alt="" width="40" height="40" loading="lazy" onerror="this.remove()">` : ""}<i aria-hidden="true">${esc(initials(m.name))}</i></span><span><b>${esc(m.name)}</b><small>${esc(m.role || "")}</small></span></a></li>`).join("")}</ul></div>` : ""}
        <div class="sq-actions">
          ${c.team.joinFormUrl && !peek ? `<a class="btn primary" href="${esc(c.team.joinFormUrl)}" target="_blank" rel="noopener">Join the team</a>` : ""}
          <button type="button" class="btn${peek ? " primary" : ""}" data-show>See the ${esc(dept)} subteam</button>
          ${peek || shared ? `<button type="button" class="btn" data-go>${saved() ? "Take the quiz again" : "Take the quiz"}</button>` : `<button type="button" class="btn" data-share>Share my result</button><button type="button" class="btn ghost" data-go>Take it again</button>`}
        </div>
        <nav class="sq-all" aria-label="All types"><span>All types:</span>${usable.map((x) => `<button type="button" class="sq-chip${x === k ? " on" : ""}" data-peek="${x}" ${style(x)} ${x === k ? 'aria-current="true"' : ""}>${esc(TYPES[x].name.replace(/^The /, ""))}</button>`).join("")}</nav>
      </article>`;
      dir = 1; anim($(".sq-result", host)); focusHead(); keepInView();
      if (fresh && !reducedMotion) $(".sq-badge", host).classList.add("pop");
      $("[data-show]", host).onclick = () => { apply(lc(dept)); $("#team-filter")?.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" }); };
      $("[data-go]", host).onclick = () => { step = 0; picks = []; ask(); };
      host.querySelectorAll("[data-peek]").forEach((b) => (b.onclick = () => (b.dataset.peek === k ? null : result(b.dataset.peek, null, { peek: true }))));
      const sh = $("[data-share]", host);
      if (sh) sh.onclick = async () => {
        const link = `${location.origin}${location.pathname}#quiz=${k}`, text = `I'm ${t.name} (${dept}) on Steel Surge! Which subteam are you?`;
        try {
          if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Which subteam are you?", text, url: link }); return; }
          await navigator.clipboard.writeText(`${text} ${link}`); toast("Link copied. Send it to a friend!");
        } catch (e) { if (e?.name !== "AbortError") prompt("Copy this link:", link); }
      };
    }

    // Keyboard: 1–4 (or A–D) answer the question on screen
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector("dialog[open]")) return;
      if (!$(".sq-q", host)) return;
      const i = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
      if (i < 0 || e.key.length !== 1 || (!host.contains(document.activeElement) && host.getBoundingClientRect().bottom < 0)) return;
      e.preventDefault(); choose(i);
    });

    const fromHash = () => { const m = location.hash.match(/^#quiz=([a-z]+)$/); return m && usable.includes(m[1]) ? m[1] : null; };
    const shared = fromHash();
    if (shared) { result(shared, null, { shared: true }); requestAnimationFrame(() => section.scrollIntoView({ block: "start" })); }
    else intro();
    addEventListener("hashchange", () => { const k = fromHash(); if (k) { result(k, null, { shared: true }); section.scrollIntoView({ block: "start" }); } });
  };
})(typeof window !== "undefined" ? window : globalThis);
