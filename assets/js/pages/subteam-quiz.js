/* ==========================================================================
   Steel Surge — "Which subteam are you?" (Team page personality quiz)
   Twelve questions. Each answer adds points to one or two of six personality
   types. A type that isn't its own subteam on this team counts toward the
   subteam it usually belongs to (CAD and Drive team → Mechanical, Media →
   Outreach), so the result is always a real subteam from the member list.
   Each type has a full profile (a build day, a growth path, things to try on
   this site, who it works best with). Results are saved on this device.
   team.html#quiz=builder opens a shared result; #quiz=builder.0123… also
   carries the answers, so a friend can take the quiz and compare.
   Balance is checked by tools/test_features.js.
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
      day: ["Check the build board and grab a task, like re-tensioning the drivetrain chain", "Prototype a new intake from spare channel and zip ties", "Test it on the field, note what broke, and plan tomorrow's fix"],
      grow: ["Use hand tools safely and read a goBILDA parts list", "Build a full mechanism from a CAD model and make quick repairs", "Lead a mechanism from first sketch to competition-ready"],
      try: [["Pit Crew", "arcade/pitcrew.html", "Game"], ["Drivetrain calculator", "calculator.html#robot-drivetrain", "Tool"], ["Arm calculator", "calculator.html#robot-arm", "Tool"]],
      pairs: { designer: "They draw it, you make it real, and you tell them what actually works.", coder: "Your mechanism plus their code is what scores points." },
      watch: "Write down what you change. The engineering notebook needs your fixes too, and judges love seeing them.",
    },
    designer: {
      name: "The Designer", dept: "Mechanical", alt: ["CAD", "Design"], color: "#9b7bff", tagline: "Sees the whole robot before it exists.",
      icon: svg('<path d="M3 21 12 3l9 18"/><path d="M7.5 12h9"/><circle cx="12" cy="3" r="1"/>'),
      blurb: "You picture the robot before a single part is cut. Clean, measured designs make you happy, and nothing beats watching your model turn into real metal and plastic.",
      does: ["Model the robot in Onshape before it's built", "Design 3D-printed parts and brackets", "Make sure everything fits inside the 18-inch box"],
      strengths: ["Precise", "Visual thinker", "Plans ahead"],
      first: "Make a free Onshape account and work through the CAD lessons in our Code Lab's Start here tab.",
      day: ["Look at what broke in the last test and find out why", "Model a stronger bracket in Onshape", "Start the 3D print and check that it fits on the robot"],
      grow: ["Sketch, extrude, and assemble parts in Onshape", "Model a full mechanism with real goBILDA parts", "Plan the whole robot layout inside the size limits"],
      try: [["CAD lessons in Code Lab", "codelab.html#learn", "Lesson"], ["Arm calculator", "calculator.html#robot-arm", "Tool"], ["Shooter calculator", "calculator.html#robot-shooter", "Tool"]],
      pairs: { builder: "You hand them a plan; they show you what really happens when it's built.", storyteller: "Your renders make the portfolio and slides look amazing." },
      watch: "Don't wait for the perfect model. A quick prototype often teaches more than another hour in CAD.",
    },
    coder: {
      name: "The Coder", dept: "Programming", alt: ["Software", "Code"], color: "#34d399", tagline: "Turns logic into motion.",
      icon: svg('<path d="m8 8-5 4 5 4M16 8l5 4-5 4M13.5 5l-3 14"/>'),
      blurb: "You like making things happen with logic. A robot that drives itself for 30 seconds because of code you wrote? That's the dream.",
      does: ["Program the autonomous routine", "Tune driver controls and sensors", "Hunt down bugs before matches"],
      strengths: ["Logical", "Patient", "Curious"],
      first: "Try Level 1 of our Code Lab: find the bugs in real FTC Java, right in your browser.",
      day: ["Pull the latest code and read what the drivers asked for", "Write and test a new autonomous path", "Tune it on the field until it works ten times in a row"],
      grow: ["Write a basic TeleOp in Java with the FTC SDK", "Use encoders and sensors for a reliable autonomous", "Add path following and vision to the robot"],
      try: [["Code Lab: Debug it", "codelab.html#debug", "Lesson"], ["Code Lab: Drive it", "codelab.html#drive", "Lesson"], ["Autonomous", "arcade/autonomous.html", "Game"]],
      pairs: { driver: "They tell you how the controls feel, and you make them feel right.", builder: "A solid robot with clean wiring makes your code work the same way every time." },
      watch: "Test on the real robot early. Code that works on a laptop can still surprise you on the field.",
    },
    driver: {
      name: "The Driver", dept: "Mechanical", alt: ["Drive team", "Drive", "Strategy"], color: "#ff5c7a", tagline: "Cool head, quick hands, game on.",
      icon: svg('<rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>'),
      blurb: "You thrive when the clock is ticking. Quick reactions, steady nerves, and a game plan: you're the one who turns a good robot into a winning match.",
      does: ["Drive the robot in matches", "Practice cycles and plan match strategy", "Talk with alliance partners before each match"],
      strengths: ["Fast reflexes", "Competitive", "Steady nerves"],
      first: "Play Mecanum Rush in our arcade, then ask to try driving the real robot at practice.",
      day: ["Warm up with a few practice cycles", "Run timed match drills and track your scores", "Go over what went wrong with the coders and builders"],
      grow: ["Learn the controls and drive smoothly in every direction", "Run fast, steady cycles and know the game rules well", "Plan strategy with alliance partners during an event"],
      try: [["Mecanum Rush", "arcade/mecanum.html", "Game"], ["Score calculator", "calculator.html", "Tool"], ["FTC rule finder", "ftc.html#rule-finder", "Guide"]],
      pairs: { coder: "Your feedback turns their code into controls that feel great.", builder: "You find the weak spots in matches; they make them stronger." },
      watch: "Practice even when it's boring. The best drivers win on consistency, not just speed.",
    },
    connector: {
      name: "The Connector", dept: "Outreach", alt: ["Community"], color: "#ffb547", tagline: "Brings people into robotics.",
      icon: svg('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0M14 19a4 4 0 0 1 7.5-2"/>'),
      blurb: "You bring people together. Whether it's teaching kids about robots or thanking a sponsor, you make sure everyone knows what Steel Surge is about.",
      does: ["Run demos and STEM events", "Mentor younger students", "Reach out to sponsors and the community"],
      strengths: ["Friendly", "Great communicator", "Organized"],
      first: "Come along to our next outreach event and help run a robot demo.",
      day: ["Plan the next outreach event with the team", "Run a robot demo for a group of younger kids", "Log the outreach hours and thank the host"],
      grow: ["Help at demos and explain the robot clearly", "Plan your own event and reach out to sponsors", "Lead outreach and mentor a younger team"],
      try: [["Get involved in FTC", "ftc.html#involved", "Guide"], ["Our sponsors", "sponsors.html", "Page"], ["Contact the team", "contact.html", "Page"]],
      pairs: { storyteller: "You make the moments happen; they make sure people see them.", driver: "A great demo needs someone who can drive the robot smoothly in a crowd." },
      watch: "Keep track of every event and hour. Good records help win awards and help sponsors say yes.",
    },
    storyteller: {
      name: "The Storyteller", dept: "Outreach", alt: ["Media", "Marketing", "Business"], color: "#38c8e8", tagline: "Makes sure the work gets seen.",
      icon: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'),
      blurb: "You see the story in everything. Photos, videos, the engineering portfolio, the team's look: you make sure judges, sponsors, and fans notice what we built.",
      does: ["Shoot photos and videos", "Write and design the engineering portfolio", "Run social media and team branding"],
      strengths: ["Creative", "Detail-minded", "Good writer"],
      first: "Run our portfolio check on Match tools and see what judges look for.",
      day: ["Take photos and short clips around the shop", "Write up what the team learned for the engineering portfolio", "Edit a quick post or reel about the day"],
      grow: ["Take good photos and write clear notebook entries", "Lay out portfolio pages that judges can read fast", "Own the team's look across the portfolio, social media, and videos"],
      try: [["Portfolio check", "calculator.html#portfolio", "Tool"], ["Team videos", "media.html", "Page"], ["FTC awards", "ftc.html#awards", "Guide"]],
      pairs: { designer: "Their CAD renders make your portfolio pages look sharp.", connector: "They create the moments; you capture them." },
      watch: "Get the facts from the builders and coders. A great story still has to be accurate.",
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
    ["Pick a superpower for build season:", [["Never strip a screw again", { builder: 2 }], ["See any part in 3D in your head", { designer: 2 }], ["Spot a bug at a glance", { coder: 2 }], ["Perfect reaction time", { driver: 2 }]]],
    ["The team has a free Saturday. You suggest…", [["A robot demo at the library", { connector: 2 }], ["Filming a behind-the-scenes video", { storyteller: 2 }], ["Driver practice on the field", { driver: 2 }], ["Rebuilding the intake to be lighter", { builder: 2 }]]],
    ["A sponsor visits the shop. You…", [["Show them the robot's best mechanism", { builder: 1, designer: 1 }], ["Give them a quick demo drive", { driver: 2 }], ["Walk them through our season so far", { connector: 2 }], ["Take photos for a thank-you post", { storyteller: 2 }]]],
    ["Long bus ride to a competition. You spend it…", [["Sketching ideas for next year's robot", { designer: 2 }], ["Fixing a bug on your laptop", { coder: 2 }], ["Editing yesterday's photos", { storyteller: 2 }], ["Getting to know the new members", { connector: 2 }]]],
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

  /** How alike two answer sets are: overlap of their mixes, 0–100. */
  function likeness(a, b) {
    const pa = score(a), pb = score(b), ta = ORDER.reduce((x, k) => x + pa[k], 0) || 1, tb = ORDER.reduce((x, k) => x + pb[k], 0) || 1;
    return Math.round(ORDER.reduce((x, k) => x + Math.min(pa[k] / ta, pb[k] / tb), 0) * 100);
  }
  api.likeness = likeness;
  /** Answers packed for a link, e.g. "012301230123", or null if they don't fit this quiz. */
  const packPicks = (p) => (Array.isArray(p) && p.length === QUIZ.length && p.every((x) => x >= 0 && x < 4) ? p.join("") : null);
  const unpackPicks = (s) => (s && s.length === QUIZ.length && /^[0-3]+$/.test(s) ? [...s].map(Number) : null);
  api.packPicks = packPicks; api.unpackPicks = unpackPicks;
  if (typeof module === "object" && module.exports) { module.exports = api; return; }

  /* ---------------- The page ---------------- */
  const KEY = "ss-subteam", SEEN = "ss-subteam-seen", FRIEND = "ss-subteam-friend";
  const TABS = [["overview", "Overview"], ["day", "A build day"], ["grow", "How you'd grow"], ["team", "Who you'd work with"]];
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
    const read = (k, where = "localStorage") => { try { return JSON.parse(window[where].getItem(k)); } catch { return null; } };
    const write = (k, v, where = "localStorage") => { try { window[where].setItem(k, JSON.stringify(v)); } catch {} };
    const saved = () => { const v = read(KEY); return v && TYPES[v.type] ? { ...v, picks: unpackPicks((v.picks || []).join?.("") ?? "") } : null; };
    const friend = () => { const v = read(FRIEND, "sessionStorage"); return v && TYPES[v.type] ? v : null; };
    const short = (k) => TYPES[k].name.replace(/^The /, "");
    let step = 0, picks = [], dir = 1, tab = "overview";
    const anim = (el) => { if (reducedMotion || !el) return; el.classList.remove("sq-in", "sq-back-in"); void el.offsetWidth; el.classList.add(dir > 0 ? "sq-in" : "sq-back-in"); };
    const style = (k) => `style="--sq:${TYPES[k].color}"`;
    const focusHead = () => $("h3", host)?.focus({ preventScroll: true });
    const keepInView = () => { const r = host.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * 0.6) host.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" }); };
    const seen = (k) => { const s = new Set(read(SEEN) || []); s.add(k); write(SEEN, [...s]); if (usable.every((x) => s.has(x))) root.SS.trophy?.("all-types"); };
    const start = () => { step = 0; picks = []; dir = 1; tab = "overview"; ask(); keepInView(); };

    function intro() {
      const last = saved(), f = friend();
      host.innerHTML = `<div class="sq-card sq-intro">
        ${f ? `<p class="sq-shared" ${style(f.type)}>Your friend got <b>${esc(TYPES[f.type].name)}</b>. Take the quiz to see how you compare.</p>` : ""}
        <ul class="sq-types" aria-label="The six types">${usable.map((k) => `<li><button type="button" class="sq-type" data-peek="${k}" ${style(k)}><span class="sq-ico">${TYPES[k].icon}</span><b>${esc(short(k))}</b><small>${esc(deptOf(k))}</small></button></li>`).join("")}</ul>
        <p class="sq-meta">${QUIZ.length} questions · about 2 minutes · no sign-up</p>
        <div class="sq-actions sq-center"><button type="button" class="btn primary" data-go>${last ? "Take it again" : "Start the quiz"}</button>${last ? `<button type="button" class="btn" data-last>See my result: ${esc(TYPES[last.type].name)}</button>` : ""}</div>
        <p class="sq-tip">Tap any type to read its full profile.</p></div>`;
      $("[data-go]", host).onclick = start;
      const l = $("[data-last]", host); if (l) l.onclick = () => { tab = "overview"; result(last.type, last.picks); };
      bindPeek();
    }
    function bindPeek(cur) { host.querySelectorAll("[data-peek]").forEach((b) => (b.onclick = () => { if (b.dataset.peek === cur) return; tab = "overview"; result(b.dataset.peek, null, { peek: true }); })); }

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
      const quit = $("[data-quit]", host); if (quit) quit.onclick = () => { intro(); $("[data-go]", host).focus({ preventScroll: true }); };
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
      write(KEY, { type: ranked[0], picks, at: Date.now() });
      root.SS.trophy?.("my-crew");
      if (friend()) root.SS.trophy?.("quiz-buddy");
      result(ranked[0], picks, { fresh: true });
    }

    /** Percent of each type in a set of answers (whole numbers that add up to 100). */
    function mixOf(answers) {
      const pts = score(answers), ranked = rank(pts, deptOf), shown = ranked.filter((x) => pts[x] > 0);
      const total = shown.reduce((a, x) => a + pts[x], 0) || 1, pct = {};
      shown.forEach((x) => (pct[x] = Math.round((pts[x] / total) * 100)));
      if (shown.length) pct[shown[0]] += 100 - shown.reduce((a, x) => a + pct[x], 0);
      return { ranked, shown, pct };
    }
    const mixList = (m) => `<ul class="sq-mix">${m.shown.map((x) => `<li ${style(x)}><span>${esc(short(x))}</span><i><b style="width:${m.pct[x]}%"></b></i><small>${m.pct[x]}%</small></li>`).join("")}</ul>`;

    function compareBlock(k, answers) {
      const f = friend(); if (!f) return "";
      const fp = unpackPicks(f.picks), same = f.type === k, sameDept = deptOf(f.type) === deptOf(k);
      const pair = TYPES[k].pairs?.[f.type] || TYPES[f.type].pairs?.[k];
      const line = same ? `You're both ${TYPES[k].name}! Two of you on the same subteam means double the ideas.` : pair ? pair : sameDept ? `Same subteam, different strengths: you'd cover more of ${deptOf(k)} together.` : `Different subteams, so together you cover more of the team.`;
      const like = fp && answers ? likeness(answers, fp) : null;
      return `<section class="sq-compare" aria-label="You and your friend">
        <h4>You and your friend</h4>
        <div class="sq-vs"><span ${style(k)}><i class="sq-ico">${TYPES[k].icon}</i><b>You</b><small>${esc(TYPES[k].name)}</small></span>
          <em>${like != null ? `<strong>${like}%</strong> alike` : "vs"}</em>
          <span ${style(f.type)}><i class="sq-ico">${TYPES[f.type].icon}</i><b>Friend</b><small>${esc(TYPES[f.type].name)}</small></span></div>
        <p>${esc(line)}</p>
        ${fp ? `<div class="sq-cols sq-cols-even"><div><h5>Your mix</h5>${mixList(mixOf(answers))}</div><div><h5>Their mix</h5>${mixList(mixOf(fp))}</div></div>` : ""}
        <button type="button" class="sq-link" data-unfriend>Stop comparing</button></section>`;
    }

    function panel(k, id, m) {
      const t = TYPES[k];
      if (id === "day") return `<ol class="sq-day">${t.day.map((d, i) => `<li><span>${["Start of practice", "Middle", "Before you leave"][i]}</span>${esc(d)}</li>`).join("")}</ol>
        <h4>Watch out for</h4><p class="sq-first">${esc(t.watch)}</p>`;
      if (id === "grow") return `<ol class="sq-path">${t.grow.map((g, i) => `<li><span>${["First month", "By the first competition", "By the end of the season"][i]}</span>${esc(g)}</li>`).join("")}</ol>
        <h4>Try it on our site</h4><ul class="sq-try">${t.try.map(([label, href, kind]) => `<li><a href="${esc(url(href))}"><small>${esc(kind)}</small><b>${esc(label)}</b></a></li>`).join("")}</ul>`;
      if (id === "team") return `<ul class="sq-pairs">${Object.entries(t.pairs).filter(([x]) => usable.includes(x)).map(([x, why]) => `<li ${style(x)}><button type="button" class="sq-pair" data-peek="${x}"><span class="sq-ico">${TYPES[x].icon}</span><span><b>${esc(TYPES[x].name)}</b><small>${esc(deptOf(x))}</small></span></button><p>${esc(why)}</p></li>`).join("")}</ul>`;
      return `<p class="sq-blurb">${esc(t.blurb)}</p>
        <div class="sq-cols"><div><h4>What you'd do</h4><ul class="sq-does">${t.does.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
          <h4>Try this first</h4><p class="sq-first">${esc(t.first)}</p></div>
          <div><h4>Strengths</h4><div class="sq-tags">${t.strengths.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
          ${m ? `<h4>Your mix</h4>${mixList(m)}` : ""}</div></div>`;
    }

    function result(k, answers, { peek = false, fresh = false, shared = false, theirs = null } = {}) {
      const t = TYPES[k], dept = deptOf(k);
      const m = answers ? mixOf(answers) : theirs ? mixOf(theirs) : null;
      const second = m && m.shown[1] && m.shown[1] !== k ? m.shown[1] : null;
      const crew = team.filter((x) => x.dept === dept).slice(0, 6);
      const initials = (n) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
      const mine = !peek && !shared;
      seen(k);
      host.innerHTML = `<article class="sq-card sq-result" ${style(k)}>
        <header class="sq-hero"><span class="sq-badge">${t.icon}</span><div>
          <p class="sq-step">${peek ? "Personality type" : shared ? "Your friend's result" : "You're"}</p><h3 tabindex="-1">${esc(t.name)}</h3><p class="sq-tagline">${esc(t.tagline)}</p></div></header>
        <p class="sq-dept">${mine ? "Your subteam" : "Subteam"}: <b>${esc(dept)}</b>${second ? ` · with a bit of <button type="button" class="sq-link" data-peek="${second}">${esc(TYPES[second].name)}</button>` : ""}</p>
        ${mine ? compareBlock(k, answers) : ""}
        <div class="sq-tabs" role="tablist" aria-label="${esc(t.name)} profile">${TABS.map(([id, label]) => `<button type="button" role="tab" id="sq-tab-${id}" aria-controls="sq-panel" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" data-tab="${id}">${esc(label)}</button>`).join("")}</div>
        <div class="sq-panel" id="sq-panel" role="tabpanel" aria-labelledby="sq-tab-${tab}">${panel(k, tab, m)}</div>
        ${crew.length ? `<div class="sq-crew"><h4>Meet the ${esc(dept)} crew</h4><ul>${crew.map((x) => `<li><a href="#member-${esc(memberSlug(x.name))}"><span class="sq-face">${x.photo ? `<img src="${url(x.photo)}" alt="" width="40" height="40" loading="lazy" onerror="this.remove()">` : ""}<i aria-hidden="true">${esc(initials(x.name))}</i></span><span><b>${esc(x.name)}</b><small>${esc(x.role || "")}</small></span></a></li>`).join("")}</ul></div>` : ""}
        <div class="sq-actions">
          ${c.team.joinFormUrl && mine ? `<a class="btn primary" href="${esc(c.team.joinFormUrl)}" target="_blank" rel="noopener">Join the team</a>` : ""}
          ${shared ? `<button type="button" class="btn primary" data-go>${saved()?.picks ? "Compare with my result" : "Take the quiz and compare"}</button>` : ""}
          <button type="button" class="btn${peek ? " primary" : ""}" data-show>See the ${esc(dept)} subteam</button>
          ${mine ? `<button type="button" class="btn" data-share>Share and compare</button><button type="button" class="btn" data-card>Save as image</button><button type="button" class="btn ghost" data-go>Take it again</button>` : peek ? `<button type="button" class="btn" data-go>${saved() ? "Take the quiz again" : "Take the quiz"}</button>` : ""}
        </div>
        <nav class="sq-all" aria-label="All types"><span>All types:</span>${usable.map((x) => `<button type="button" class="sq-chip${x === k ? " on" : ""}" data-peek="${x}" ${style(x)} ${x === k ? 'aria-current="true"' : ""}>${esc(short(x))}</button>`).join("")}</nav>
      </article>`;
      dir = 1; anim($(".sq-result", host)); focusHead(); keepInView();
      if (fresh && !reducedMotion) $(".sq-badge", host).classList.add("pop");
      $("[data-show]", host).onclick = () => { apply(lc(dept)); $("#team-filter")?.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" }); };
      const go = $("[data-go]", host);
      if (go) go.onclick = () => { const s = saved(); if (shared && s?.picks) { tab = "overview"; result(s.type, s.picks); } else start(); };
      bindPeek(k);
      // Tabs: click or arrow keys
      const tabs = [...host.querySelectorAll("[data-tab]")];
      const pick = (id, focus) => { tab = id; tabs.forEach((b) => { const on = b.dataset.tab === id; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }); const p = $("#sq-panel", host); p.setAttribute("aria-labelledby", `sq-tab-${id}`); p.innerHTML = panel(k, id, m); anim(p); bindPeek(k); };
      tabs.forEach((b, i) => { b.onclick = () => pick(b.dataset.tab); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key]; if (d === undefined) return; e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length].dataset.tab, true); }; });
      const uf = $("[data-unfriend]", host); if (uf) uf.onclick = () => { sessionStorage.removeItem(FRIEND); result(k, answers); };
      const sh = $("[data-share]", host);
      if (sh) sh.onclick = async () => {
        const code = packPicks(answers), link = `${location.origin}${location.pathname}#quiz=${k}${code ? "." + code : ""}`;
        const text = `I'm ${t.name} (${dept}) on Steel Surge! Which subteam are you? Take the quiz and see how we compare:`;
        try {
          if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "Which subteam are you?", text, url: link }); return; }
          await navigator.clipboard.writeText(`${text} ${link}`); toast("Link copied. Send it to a friend to compare!");
        } catch (e) { if (e?.name !== "AbortError") prompt("Copy this link:", link); }
      };
      const cardBtn = $("[data-card]", host); if (cardBtn) cardBtn.onclick = () => saveCard(k, m);
    }

    /* ---------- A shareable result image (1080×1350, drawn on a canvas) ---------- */
    async function saveCard(k, m) {
      const t = TYPES[k], W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const g = cv.getContext("2d"), cs = getComputedStyle(document.body);
      const head = getComputedStyle($("h3", host) || document.body).fontFamily, body = cs.fontFamily, mono = cs.getPropertyValue("--font-mono").trim() || "monospace";
      try { await document.fonts?.ready; } catch {}
      g.fillStyle = "#0b0f17"; g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(160, 140, 0, 160, 140, 900); glow.addColorStop(0, t.color + "55"); glow.addColorStop(1, "#0b0f1700"); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#ffffff14"; g.lineWidth = 2; g.strokeRect(40, 40, W - 80, H - 80);
      const icon = new Image(); icon.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(t.icon.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" `).replace(/currentColor/g, t.color));
      try { await icon.decode(); } catch {}
      g.fillStyle = t.color + "22"; roundRect(g, 96, 150, 220, 220, 56); g.fill(); g.strokeStyle = t.color + "88"; g.lineWidth = 3; g.stroke();
      try { g.drawImage(icon, 126, 180, 160, 160); } catch {}
      g.fillStyle = "#8b98ad"; g.font = `600 30px ${mono}`; g.fillText("STEEL SURGE · FTC #27254", 96, 110);
      g.fillStyle = t.color; g.font = `600 34px ${mono}`; g.fillText("I'M", 96, 450);
      g.fillStyle = "#f2f5fa"; g.font = `700 104px ${head}`; g.fillText(t.name, 90, 560);
      g.fillStyle = "#b5c0d0"; g.font = `400 40px ${body}`; g.fillText(t.tagline, 96, 625);
      g.fillStyle = "#8b98ad"; g.font = `500 36px ${body}`; g.fillText("Subteam: ", 96, 700); const sw = g.measureText("Subteam: ").width;
      g.fillStyle = t.color; g.font = `700 36px ${body}`; g.fillText(deptOf(k), 96 + sw, 700);
      // Strength pills
      let x = 96; g.font = `600 30px ${body}`;
      for (const s of t.strengths) { const w = g.measureText(s).width + 48; if (x + w > W - 96) break; g.fillStyle = t.color + "26"; roundRect(g, x, 740, w, 60, 30); g.fill(); g.fillStyle = t.color; g.fillText(s, x + 24, 781); x += w + 14; }
      // Mix bars
      let y = 880;
      if (m) {
        g.fillStyle = "#8b98ad"; g.font = `600 28px ${mono}`; g.fillText("MY MIX", 96, y); y += 40;
        for (const k2 of m.shown.slice(0, 3)) {
          g.fillStyle = "#e6ebf2"; g.font = `500 32px ${body}`; g.fillText(short(k2), 96, y + 30);
          g.fillStyle = "#ffffff12"; roundRect(g, 360, y + 8, 520, 26, 13); g.fill();
          g.fillStyle = TYPES[k2].color; roundRect(g, 360, y + 8, Math.max(26, 5.2 * m.pct[k2]), 26, 13); g.fill();
          g.fillStyle = "#8b98ad"; g.font = `500 28px ${mono}`; g.fillText(m.pct[k2] + "%", 910, y + 31); y += 64;
        }
      }
      g.fillStyle = "#f2f5fa"; g.font = `700 44px ${head}`; g.fillText("Which subteam are you?", 96, H - 135);
      g.fillStyle = "#8b98ad"; g.font = `500 30px ${body}`; g.fillText((location.host + location.pathname).replace(/\/$/, "") + "#quiz", 96, H - 88);
      const blob = await new Promise((r) => cv.toBlob(r, "image/png")); if (!blob) return toast("Couldn't make the image.");
      const name = `steel-surge-${k}.png`, file = new File([blob], name, { type: "image/png" });
      try { if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) { await navigator.share({ files: [file], title: t.name }); return; } } catch (e) { if (e?.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("Image saved.");
    }
    function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

    // Keyboard: 1–4 (or A–D) answer the question on screen
    addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector("dialog[open]")) return;
      if (!$(".sq-q", host)) return;
      const i = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
      if (i < 0 || e.key.length !== 1 || (!host.contains(document.activeElement) && (host.getBoundingClientRect().bottom < 0 || host.getBoundingClientRect().top > innerHeight))) return;
      e.preventDefault(); choose(i);
    });

    /** #quiz=builder or #quiz=builder.012301230123 (a friend's result, with their answers). */
    const fromHash = () => { const m = location.hash.match(/^#quiz=([a-z]+)(?:\.([0-3]+))?$/); return m && usable.includes(m[1]) ? { type: m[1], picks: unpackPicks(m[2]) ? m[2] : null } : null; };
    const openShared = (f) => { write(FRIEND, f, "sessionStorage"); tab = "overview"; result(f.type, null, { shared: true, theirs: unpackPicks(f.picks) }); };
    const sh = fromHash();
    if (sh) { openShared(sh); requestAnimationFrame(() => section.scrollIntoView({ block: "start" })); }
    else intro();
    addEventListener("hashchange", () => { const f = fromHash(); if (f) { openShared(f); section.scrollIntoView({ block: "start" }); } });
  };
})(typeof window !== "undefined" ? window : globalThis);
