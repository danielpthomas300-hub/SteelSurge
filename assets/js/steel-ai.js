/* ==========================================================================
   Steel Surge — Steel AI
   A site assistant that runs entirely in the visitor's browser: no server,
   no API key, no cost. It answers from the site's own data:
     content/content.json   team, members, sponsors, milestones, contact
     content/seasons.json   every FTC game since 2017–18
     assets/js/calc-data.js point values and ranking points (score calculator)
     FTCScout (live)        events, records, awards
     plus built-in FTC basics, the arcade, and trophies below.
   Exact questions (points, people, results) get exact answers; everything
   else is matched with a small search engine (BM25) over the same data.
   ========================================================================== */
(() => {
  "use strict";
  const SS = () => window.SS || {};
  const PAGE = document.body.dataset.page || "";
  if (PAGE === "editor" || PAGE.startsWith("game")) return;

  const V = ((document.currentScript && document.currentScript.src.match(/\?v=\w+/)) || [""])[0];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const u = (p) => (SS().url ? SS().url(p) : p);
  const CHAT_KEY = "ss-ai-chat";
  const MANUALS = "https://www.firstinspires.org/programs/ftc/game-and-season";
  const QA = "https://ftc-qa.firstinspires.org/";

  /* ---------------- Text tools ---------------- */
  const STOP = new Set("a an the is are was were be been am do does did of to in on at for with and or but if it its this that these those what whats which who whos whom how hows why when where can could would should will shall may might i me my we our us you your yo tell about please give show know want get got there their they them he she his her any some much many more most so just like than then also from by as into out up down very really thing things".split(" "));
  const GENERIC = new Set(["point", "pts", "worth", "score", "scor", "value", "get", "earn", "season", "game", "year", "ftc"]);
  const SYN = {
    pts: "point", worth: "point", bot: "robot", robo: "robot", auton: "autonomous", auto: "autonomous", tele: "teleop", "tele-op": "teleop",
    driver: "teleop", end: "endgame", donate: "sponsor", donation: "sponsor", fund: "sponsor", funding: "sponsor", sponsorship: "sponsor", money: "sponsor",
    signup: "join", "sign-up": "join", member: "member", email: "contact", mail: "contact", reach: "contact", penalty: "foul", penalti: "foul",
    rp: "rank", rps: "rank", ranking: "rank", park: "park", parking: "park", minigame: "arcade", games: "arcade",
    coder: "programming", code: "programming", programmer: "programming", software: "programming", build: "mechanical", builder: "mechanical",
    cad: "cad", design: "cad", drive: "driver", drives: "driver", driving: "driver",
    touch: "contact", touching: "contact", touches: "contact", hit: "contact", opponent: "opposing", opponents: "opposing", other: "opposing", opposite: "opposing", enemy: "opposing",
    big: "size", large: "size", tall: "size", wide: "size", sizing: "size", dimension: "size", dimensions: "size", cube: "size", heavy: "weight",
    hold: "control", holding: "control", carry: "control", carrying: "control", possess: "control", possession: "control", piece: "element", pieces: "element", shoot: "launch", shooting: "launch", throw: "launch", fling: "launch",
  };
  const stem = (w) => {
    w = w.replace(/'s$/, "");
    if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
    if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
    if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
    if (w.length > 3 && /(s|x|ch|sh)es$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
    return w;
  };
  const words = (t) => String(t).toLowerCase().replace(/[’']/g, "'").match(/[a-z0-9][a-z0-9'+-]*/g) || [];
  const terms = (t) => words(t).filter((w) => !STOP.has(w)).map((w) => { const s = stem(w); return SYN[w] || SYN[s] || s; });
  const has = (q, re) => re.test(q);
  const fmtDate = (d) => { if (!d) return ""; const x = new Date(d.length <= 7 ? d + "-01T12:00" : d + "T12:00"); return isNaN(x) ? d : x.toLocaleDateString(undefined, d.length <= 7 ? { month: "long", year: "numeric" } : { month: "short", day: "numeric", year: "numeric" }); };
  const list = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + (a.length > 2 ? "," : "") + " and " + a.at(-1));
  const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || "th");
  const label = (y) => `${y}–${String(y + 1).slice(2)}`;
  // Seasons roll over on September 1, but the new game isn't out until kickoff. Until its manual arrives, "this season" stays on the newest game we have.
  let newestGame = Infinity;
  const curSeason = () => Math.min(newestGame, calSeason());
  const calSeason = () => (SS().currentSeason ? SS().currentSeason() : (() => { const n = new Date(); return n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1; })());
  const link = (href, text, ext) => `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(text)}</a>`;

  /* ---------------- Built-in knowledge (written for this site) ---------------- */
  const BASICS = [
    ["What is FTC?", "FIRST Tech Challenge (FTC) is a robotics program for students in grades 7–12. Teams of up to 15 students design, build, and program a robot to play a new game every season, then compete in alliances of two teams against another alliance.", "ftc.html", "first tech challenge program what"],
    ["How a match works", "Every match starts with a 30-second autonomous period, where robots run pre-programmed code with no driver input. After a short transition, drivers take over for 2 minutes of driver-controlled TeleOp. The last part of TeleOp is the endgame, which usually has its own scoring tasks.", "ftc.html", "match length long time timing minute second period autonomous teleop endgame"],
    ["Alliances", "Each match is 2 vs 2: a red alliance and a blue alliance, each made of two teams. In qualification matches your partners are random, so you play with and against many teams. In playoffs, the top-ranked teams choose their alliance partners.", "ftc.html", "alliance red blue partner 2v2 alliance selection pick"],
    ["Ranking", "Teams are ranked by their average Ranking Points (RP) from qualification matches. Wins and ties earn RP, and many recent games also award bonus RP for reaching scoring goals. Ties in the rankings are broken by other stats set in that season's manual.", "calculator.html", "rank ranking point rp qualification standing"],
    ["Playoffs", "After qualification matches, the top teams pick partners in alliance selection. The alliances then play a double-elimination playoff bracket, and the last alliance standing wins the event.", "ftc.html", "playoff elimination bracket final semifinal double win event"],
    ["Fouls and penalties", "Breaking a game rule usually costs a MINOR or MAJOR foul. In recent seasons foul points are added to the other alliance's score. Serious or repeated problems can also earn a yellow or red card. The exact point values change by season, so ask me about a specific game.", "calculator.html", "foul penalty minor major yellow red card rule break @manual"],
    ["Robot size and parts", "At the start of a match a robot must fit inside an 18 × 18 × 18 inch box. Teams use a REV Control Hub as the robot's brain and a Driver Hub with gamepads to drive. Allowed motors, servos, and materials are listed in the season's Competition Manual.", "ftc.html", "robot size big large tall wide maximum max dimension inch box sizing cube control hub driver hub motor servo part legal @manual"],
    ["Programming", "FTC robots are programmed in Java (with Android Studio or OnBot Java) or with Blocks, a drag-and-drop editor. Teams use the official FTC SDK, and many add libraries for path following and computer vision, like reading AprilTags.", "ftc.html", "program language java blocks android studio onbot sdk vision apriltag"],
    ["The field", "The FTC field is a 12 × 12 foot square made of 36 foam tiles, each 2 feet wide, surrounded by a short wall. The game elements on it change every season.", "ftc.html", "field size tile foot feet mat dimension"],
    ["Awards", "Judges give awards for more than robot performance: the Inspire Award (the top award), Think (engineering portfolio), Innovate, Control, and Design (about the robot), and Connect, Reach, and Sustain (about the team). Students can also be recognized with the FIRST Leadership Award, and mentors with the Compass Award.", "ftc.html", "award inspire think connect innovate control motivate design reach sustain dean list judge portfolio"],
    ["Engineering portfolio", "Teams write an engineering portfolio that shows their design process, outreach, and plans. Judges read it, interview the team, and use it for most judged awards. Length limits and rules are in the season's Competition Manual.", "ftc.html", "portfolio notebook engineering judge interview @manual"],
    ["Gracious Professionalism", "Gracious Professionalism is a core FIRST value: compete hard, but treat everyone with respect and help other teams succeed. Coopertition means competing and cooperating at the same time, like lending a part to the team you face next.", "team.html", "gracious professionalism gp coopertition value respect"],
    ["The season calendar", "A new FTC game is revealed at kickoff each September. Teams compete at scrimmages, league meets, and qualifiers through the winter, then the best teams advance to state or regional championships and the FIRST Championship in the spring.", "ftc.html", "season kickoff reveal when calendar qualifier championship worlds state league scrimmage"],
    ["FTC, FRC, and FLL", "FIRST runs several robotics programs. FIRST LEGO League is for younger students and uses LEGO robots. FIRST Tech Challenge (FTC, grades 7–12) uses smaller robots on a 12 × 12 foot field in 2 vs 2 alliances. FIRST Robotics Competition (FRC, high school) builds much larger robots for 3 vs 3 alliances.", "ftc.html", "frc fll first robotics competition lego league difference compare vex program"],
    ["The drive team", "At a match, each team's drive team stands in the alliance station: up to two drivers who hold the gamepads and a coach who helps with strategy. Some games also have a human player who passes game pieces onto the field. Roles and limits are set in each season's manual.", "ftc.html", "drive team driver coach human player alliance station role @manual"],
    ["Starting a team", "To start an FTC team you need a group of students, at least two adult mentors, and a team registration with FIRST. Teams usually buy a starter kit, then fundraise for parts and event fees. FIRST's website has a step-by-step guide.", "https://www.firstinspires.org/programs/ftc", "start new team create cost register registration fee how begin mentor"],
    ["Inspection", "Before an event's matches, every robot goes through inspection to check it's safe and follows the robot rules: size, parts, wiring, and software. Teams also check their own robot against the season's inspection checklist.", "ftc.html", "inspection inspect checklist pass robot legal safe @manual"],
    ["3D-printed parts", "Yes, FTC robots can use 3D-printed parts. They count as custom parts your team makes, so they must follow the same robot rules as any other part (size, safety, and allowed materials). Many teams print brackets, intakes, and sensor mounts.", "ftc.html", "3d print printed printer printing part custom fabricate allowed legal"],
    ["Cycles", "A cycle is one trip a robot makes to pick up a game element and score it. Fast, reliable cycles win matches, so teams practice driving and tune their mechanisms to shave seconds off each one.", "ftc.html", "cycle cycling cycle time strategy"],
    ["OPR", "OPR (Offensive Power Rating) estimates how many points a team adds to its alliance each match, worked out from all of its match scores. Sites like FTCScout show OPR for every team.", "https://ftcscout.org/", "opr npopr offensive power rating stat statistic scouting"],
    ["Scouting", "Scouting means tracking how other teams play, so you know which teams would make good alliance partners in playoffs. Many teams use FTCScout plus their own notes.", "ftc.html", "scout scouting alliance selection pick list"],
    ["Event types", "Scrimmages are practice events. Leagues hold meets over several weeks, and qualifiers and league tournaments send top teams to the state or regional championship.", "ftc.html", "scrimmage league meet qualifier tournament championship state regional event type"],
    ["Official manuals and rulings", "For the exact wording of any rule, use the season's Competition Manual from FIRST. If something is unclear, the official FTC Q&A forum is where rule questions get answered by the game design team.", MANUALS, "manual rule rulebook official wording q&a ruling legal allow allowed can we illegal gm"],
  ];

  const PAGES = [
    ["Home page", "The home page has our latest news, this season's record, and quick links to everything on the site.", "index.html", "home main start"],
    ["Team page", "Meet the students on Steel Surge, see our values and projects, and read our milestones and awards.", "team.html", "team member student people roster who milestone award history story"],
    ["FTC page", "Our guide to FIRST Tech Challenge: how it works, every game since 2017–18 in 3D, and an FAQ for new families.", "ftc.html", "ftc page explain guide 3d field model"],
    ["Scouting tool", "The Match tools page has an Event scouting tab. Pick any FTC event to see every team's rank, record, and OPR (auto and TeleOp) live from FTCScout, write pit and match notes on your phone, see the match schedule with predicted scores, and build an alliance pick list. Scouts can combine notes by sharing a link.", "calculator.html#scout", "scouting scout scouts alliance selection pick list picklist opr event teams notes partner partners"],
    ["Match timer", "The Match tools page has a match timer that runs like a real match: 30 seconds of autonomous, 8 seconds to pick up controllers, then 2 minutes of TeleOp, with a sound at each point and an announcer who calls each season's game. Tap once per cycle and it works out your average and fastest cycle. Every run goes in a practice log with its score, driver, and a note, so you can see if you're improving from week to week. You can run just autonomous, TeleOp, or the endgame, repeat after a rest, or go full screen.", "calculator.html#timer", "match timer practice log clock stopwatch practice countdown cycle time cycles driver buzzer scrimmage"],
    ["Team room", "A team room in Match tools connects your team's phones and laptops. One person presses Start a room, and the others type the 6-letter code or scan a QR code. Then scouting sheets, event notes, crossed-off picks, and the pre-match checklist stay the same on every device. If a phone loses its signal, it catches up when it's back. It needs internet. Without it, combine sheets with QR codes.", "calculator.html#sheets", "team room share sync live scouting phones together connect code join combine sheets notes everyone"],
    ["Scrimmage mode", "Scrimmage mode in the match timer is a scoreboard for practice matches. It shows the clock with red and blue scores, and helpers in your team room can add points from their phones. At the end it shows the winner and ranking points, and keeps a standings table.", "calculator.html#timer", "scrimmage practice match scoreboard score live red blue standings ranking referee helpers winner"],
    ["Pit tools", "The Match tools page has a Pit screen under Event day. It remembers which batteries are charged and suggests the one to use next, warns you when one is left in from the last match or starts to wear out, and keeps a log of what broke and how you fixed it, which you can copy into your engineering portfolio.", "calculator.html#day-pit", "pit battery batteries charging voltage repair repairs broken log which battery"],
    ["Robot inspection check", "The Match tools page has an Inspection screen under Event day. It lists the robot rules teams most often need to check before an inspector does, each with its rule number, and a size checker for the 18 inch starting limit and the 18 by 24 by 29 inch expansion limit.", "calculator.html#day-inspection", "inspection inspector checklist pass inspection robot size limit self inspection"],
    ["Playoff bracket", "The Match tools page has a Playoffs screen under Event day. It shows the double elimination bracket for 2, 4, 6, or 8 alliances, where a win or a loss sends you next, and each alliance's rough chance of winning the event.", "calculator.html#day-playoffs", "playoff playoffs bracket double elimination finals alliance next match win lose"],
    ["Event day", "The Match tools page has an Event day screen for competitions. It shows your next match and how long until it, who you're with and against and what your scouts wrote about them, the rest of your matches, and a pre-match checklist you can edit and reset for each match.", "calculator.html#day", "event day competition tournament next match schedule checklist pre-match pit queue list"],
    ["Scouting sheets", "The Match tools page has a scouting sheet for every FTC game since 2017–18. Count what one robot does in a match and it adds up the points, with a match clock, a cycle timer, and a place to draw its autonomous path. You can add your own questions, pick a quick or in-depth sheet, combine scouts' sheets with QR codes, download a spreadsheet, or print paper copies. Your sheets also build a pick list with sliders for what matters to you, a plan for each match with a guess at who wins, and a check that finds mistakes and teams nobody has watched. It works on laptops, tablets, and phones, even with no Wi-Fi.", "calculator.html#sheets", "pick list match plan strategy partner scouting sheet sheets scoutsheet form paper print printable pit match customize custom question qr csv spreadsheet cycle timer tablet laptop"],
    ["Autonomous path planner", "The path planner in Match tools lets you draw an autonomous on the field map of any game since 2017–18. Add stops to score, pick up, or wait, and play it back to see if it fits in 30 seconds. Type in your robot's size and speed, and it warns you if the robot would hit the wall, something on the field, or your partner. You can also flip it for the other alliance, save a picture, or copy starter code for Pedro Pathing or Road Runner.", "calculator.html#planner", "autonomous auto path planner sketch draw drawing route plan roadrunner road runner pedro pathing collision crash hit partner map"],
    ["Rule finder", "The rule finder on the FTC page searches the official manual for any game since 2017–18. Type a rule number, like G301, or a topic, like robot size.", "ftc.html#rules", "rule finder search lookup look up manual rules"],
    ["Team and event lookup", "On the FTC page, you can look up any FTC team's results by name or number and find upcoming events, live from FTCScout.", "ftc.html#explore", "lookup look up find search other team teams number event events near upcoming"],
    ["Word list", "The FTC page explains more than 140 words you'll hear in FTC, from alliance to feedforward, sorted by topic. You can also ask me, like \"What is an encoder?\"", "ftc.html#glossary", "glossary word words list definitions dictionary terms vocabulary meaning"],
    ["FTC game quiz", "Every season on the FTC page has a short quiz on its point values, field, and rules. You can also put two games side by side to compare them.", "ftc.html#games", "quiz test trivia questions compare comparison games practice"],
    ["CAD and outreach lessons", "The Code Lab's Start here tab has three tracks: Coding, CAD, and Outreach. The CAD track covers Onshape (free for students), sketching and extruding, assemblies with the FTC parts library, and designing for 3D printing. The Outreach track covers planning robot demos, explaining FTC, safety at events, and logging outreach.", "codelab.html#learn", "cad onshape design 3d printing print outreach demo demos lessons learn training trainings"],
    ["Which subteam are you?", "The Team page has a 12-question personality quiz. It matches you with one of six types (The Builder, The Designer, The Coder, The Driver, The Connector, or The Storyteller) and the subteam that fits. Each result has a full profile: what you'd do, a typical build day, how you'd grow over the season, things to try on this site, and who you'd work best with. Share your link and a friend can take it and see how alike you are, or save your result as an image.", "team.html#quiz", "quiz personality subteam which fit join should i what role builder coder designer driver connector storyteller compare friend"],
    ["Robot calculators", "The Match tools page has ten robot calculators. Find a motor: say what your arm, lift, or drivetrain has to do, and it suggests motors and gears. Servo: whether a servo can hold your claw or arm. Battery: current for the whole robot and matches per charge. Belts and gears: how far apart to put the shafts. Auto timer: whether your autonomous fits in 30 seconds. Drivetrain: top speed, pushing force, and time to cross the field for any motor and gear ratio. Encoder ticks: ticks per inch or per degree for autonomous. Mecanum: see how the four wheels combine, with code to copy. Arm & lift: whether a motor can hold the load, plus a gravity feedforward (kG). Shooter: the flywheel speed that scores from a distance, a shooting table by tiles, spin-up time, and the setVelocity() number. You can save whole robots by name, compare them, and copy results for your engineering notebook.", "calculator.html#robot", "servo battery current amps fuse belt chain spacing motor finder robot calculator gear ratio motor rpm speed torque encoder ticks mecanum arm lift shooter flywheel launcher velocity physics math"],
    ["Code Lab", "The Code Lab is free FTC programming practice in your browser. Level 1, Debug it: find the bug in real FTC Java. Level 2, Write it: finish methods like a deadzone, mecanum math, or a P controller, checked by tests. Level 3, Drive it: program an autonomous with motors, encoders, the IMU, distance and color sensors, and a claw, then watch a simulated robot run it. You can also paste your real robot's code into \"Your own code\" and drive it.", "codelab.html", "code lab coding programming practice java learn program code exercises autonomous simulator sim debug drills learn to code"],
    ["Score calculator", "Score a match for any FTC game since 2017–18. It counts every period, fouls, and bonus ranking points, for one alliance or both. \"What would it take?\" shows the quickest ways to win, reach a goal score, or earn a ranking point. You can share a scoresheet with a link.", "calculator.html", "calculator score calculate scoresheet tally count share"],
    ["Media page", "Our videos, photos, and team updates.", "media.html", "media video youtube photo picture"],
    ["Arcade", "Fifteen original robotics games, each with five difficulty levels and trophies to earn. Every one can be played online with friends.", "arcade.html", "arcade game play fun minigame"],
    ["Sponsors page", "Our sponsors and the sponsorship tiers, from Bronze up. Every sponsor helps pay for parts, fees, and outreach.", "sponsors.html", "sponsor sponsorship partner support donate tier"],
    ["Contact page", "Send the team a message for sponsorships, joining, outreach events, or mentoring. Messages go to the team email.", "contact.html", "contact message email reach form"],
    ["Trophies", "Earn trophies for exploring the site and playing the arcade. Your progress is saved in this browser.", "trophies.html", "trophy trophies achievement badge platinum"],
  ];

  const JOKES = [
    "Why did the robot go on vacation? It needed to recharge its batteries.",
    "Our robot isn't lazy. It's in power-saving mode.",
    "How does a robot shave? With a laser blade.",
    "Why was the robot bad at tennis? It kept getting stuck in the net code.",
    "What's a robot's favorite music? Heavy metal.",
    "Our autonomous routine is 100% reliable, except for the 0% of the time it works on the real field.",
  ];

  /* ---------------- Data loading ---------------- */
  let dataP;
  const loadCalc = () => window.CALC_SEASONS ? Promise.resolve(window.CALC_SEASONS) : new Promise((res) => {
    const s = document.createElement("script"); s.src = u("assets/js/calc-data.js") + V; s.onload = () => res(window.CALC_SEASONS || []); s.onerror = () => res([]); document.head.append(s);
  });
  function loadData() {
    return (dataP ||= (async () => {
      const [content, seasons, calc, manuals, gloss] = await Promise.all([
        (SS().loadContent ? SS().loadContent() : fetch(u("content/content.json")).then((r) => r.json())).catch(() => null),
        fetch(u("content/seasons.json") + V).then((r) => r.json()).then((j) => j.seasons || []).catch(() => []),
        loadCalc(),
        fetch(u("content/manuals/index.json") + V).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetch(u("content/glossary.json") + V).then((r) => (r.ok ? r.json() : null)).then((j) => j?.words || []).catch(() => []),
      ]);
      const D = { content, seasons, calc, manuals, words: wordIndex(gloss) };
      newestGame = Math.max(...[...seasons, ...manuals].map((s) => s.year)); if (!isFinite(newestGame)) newestGame = Infinity;
      D.docs = buildDocs(D); D.index = buildIndex(D.docs);
      return D;
    })());
  }
  let ftcP;
  const loadResults = (c) => (ftcP ||= (SS().loadFTC ? SS().loadFTC(c.team.number, c.team.rookieYear).catch(() => null) : Promise.resolve(null)));

  /* ---------------- Word list (content/glossary.json, also on the FTC page) ---------------- */
  const plain = (t) => String(t).toLowerCase().replace(/[^a-z0-9 +-]/g, " ").replace(/\s+/g, " ").trim();
  function wordIndex(words) {
    const m = new Map();
    for (const w of words) for (const n of [w.t.replace(/\s*\([^)]*\)/, ""), (w.t.match(/\(([^)]+)\)/) || [])[1], ...(w.also || [])].filter(Boolean)) if (!m.has(plain(n))) m.set(plain(n), w);
    return m;
  }
  const findWord = (D, t) => { const n = plain(t).replace(/^(a|an|the|your|my) /, ""); return D.words.get(n) || D.words.get(n.replace(/s$/, "")) || D.words.get(`${n}s`) || null; };
  /** "What's an encoder?", "what does PID mean", "mecanum vs tank drive", or just "odometry". */
  function wordAnswer(D, q) {
    if (!D.words.size) return null;
    const ql = plain(q.replace(/['’]s\b/g, " is")), line = (w) => `<p><b>${esc(w.t)}</b></p><p>${esc(w.x)}</p>`;
    const src = (ws) => [...ws.filter((w) => w.to).map((w) => w.to), ["ftc.html#glossary", "More FTC words"]].slice(0, 3);
    const two = ql.match(/^(?:what is |what are |whats )?(?:the )?difference between (.+?) and (.+)$/) || ql.match(/^(.+?) (?:vs|versus|or) (.+)$/);
    if (two) { const a = findWord(D, two[1]), b = findWord(D, two[2]); if (a && b && a !== b) return A(line(a) + line(b), { src: src([a, b]) }); }
    const m = ql.match(/^(?:hey |so |ok )?(?:can you |please )?(?:what is|what are|whats|what does|what do|define|explain|describe|tell me about|tell me what|meaning of|how does|how do) (.+?)(?: (?:mean|means|stand for|do|does|is|are|work|works|used for))?(?: in (?:ftc|robotics|a match|first|java|code|coding|programming))?$/);
    const w = findWord(D, m ? m[1] : ql); if (!w) return null;
    const g = (SS().GAMES || []).find((x) => plain(x.title) === plain(w.t.replace(/\s*\(.*/, "")));
    return A(line(w), { src: src([w]), chips: g ? [`How do I play ${g.title}?`] : [] });
  }

  /* ---------------- Search index ---------------- */
  function buildDocs({ content: c, seasons }) {
    const docs = [];
    const add = (title, text, href, tags = "", kind = "info") => docs.push({ title, text, href, tags, kind });
    BASICS.forEach(([t, x, h, g]) => add(t, x, h, g, "ftc"));
    PAGES.forEach(([t, x, h, g]) => add(t, x, h, g, "page"));
    for (const s of seasons) {
      const nm = `${s.name} (${label(s.year)})`, h = `ftc.html?season=${s.year}#games`;
      add(nm, `${s.summary} ${s.objective || ""}`, h, `${s.name} ${s.theme || ""} ${s.year} overview summary objective about`, "season");
      if (s.periods) for (const [p, x] of Object.entries(s.periods)) add(`${s.name}: ${p === "auto" ? "autonomous" : p === "teleop" ? "TeleOp" : "endgame"}`, x, h, `${s.name} ${p} ${p === "auto" ? "autonomous" : ""}`, "season");
      (s.elements || []).forEach((e) => add(`${s.name}: ${e.name}`, e.detail, h, `${s.name} element field`, "season"));
      if (s.scoring) add(`${s.name} scoring`, s.scoring.map(([a, b]) => `${a}: ${b}`).join(". ") + ".", `calculator.html?season=${s.year}`, `${s.name} point score scoring worth`, "season");
      if (s.unique) add(`What makes ${s.name} different`, s.unique, h, `${s.name} unique special different`, "season");
    }
    (SS().GAMES || []).forEach((g) => add(`${g.title} (arcade game)`, `${g.title} is a ${g.genre.toLowerCase()} game. ${g.blurb} Controls: ${g.controls}.`, `arcade/${g.id}.html`, `arcade game play ${g.title}`, "game"));
    add("Playing offline", "All 15 arcade games work with no internet, like on a flight. Before you go, open the Arcade page while you're online and wait for \"Ready to play offline\". On an iPhone or iPad, also add the site to your Home Screen and open it once from there. Your scores and trophies are saved on your device. Only Play with friends needs the internet.", "arcade.html", "offline flight plane airplane mode no wifi internet games play arcade travel trip car without connection", "site");
    add("Using the lessons offline", "All the Code Lab lessons work with no internet, and so do the programs and questions. Open the Code Lab once while you're online and wait for \"Ready to use offline\". On an iPhone or iPad, also add the site to your Home Screen and open it once from there. Your progress is saved on that device.", "codelab.html#learn", "lessons lesson offline code lab coding learn no wifi internet airplane mode without connection study", "site");
    add("Install the site as an app", "You can install this site like an app, and it works offline afterwards. On a computer or Android phone, use \"Install the app\" at the bottom of any page (or your browser's install button). On an iPhone or iPad, tap Share, then \"Add to Home Screen\". Long-press the app icon for quick links to scouting, the calculator, the arcade and the Code Lab.", "index.html", "install app download phone tablet home screen offline pwa internet wifi connection without signal", "site");
    add("Find anything on the site", "Press Ctrl+K (or /) on any page, or tap the search button at the top, then type what you're looking for: a page, a match tool, an arcade game, or a setting. Press Enter to go there.", "index.html", "search find look for where is shortcut ctrl k keyboard", "site");
    (SS().TROPHIES || []).filter((t) => !t.hidden).forEach((t) => add(`Trophy: ${t.name}`, `${t.desc || ""} It's a ${t.tier} trophy.`, "trophies.html", `trophy ${t.name} earn unlock`, "trophy"));
    if (c) {
      const T = c.team;
      // Answers the team wrote in the editor (Site → Steel AI answers) win over everything else.
      // Upcoming events (competitions from FTCScout are answered from live results elsewhere)
      const today = SS()._.isoDay();
      (c.calendar || []).filter((e) => e.title && e.date && (e.end || e.date) >= today).forEach((e) => add(`Upcoming: ${e.title}`, `${e.title} is on ${fmtDate(e.date)}${e.place ? ` at ${e.place}` : ""}.${e.detail ? " " + e.detail : ""}`, "team.html#calendar", "event calendar upcoming when next schedule demo", "team"));
      (c.faq || []).filter((f) => f.q && f.a).forEach((f) => add(f.q, f.a, f.link || "contact.html", `${f.q} ${f.keywords || ""} faq question`, "faq"));
      add(`About ${T.name}`, `${T.intro} We're FTC team ${T.number} from ${T.location}, and our rookie season was ${label(T.rookieYear)}. Our motto is "${T.motto}".`, "team.html", "team about who us steel surge history number location school", "team");
      (c.values || []).forEach((v) => add(`Our value: ${v.title}`, v.body, "team.html", "value", "team"));
      (c.projects || []).forEach((p) => add(`Project: ${p.title}`, p.body, "team.html", "project made print", "team"));
      (c.members || []).forEach((m) => add(`${m.name}, ${m.role}`, m.bio, "team.html", `member ${m.dept} ${m.role}`, "member"));
      (c.achievements || []).forEach((a) => add(a.title, `${a.detail} (${fmtDate(a.date)})`, "team.html#milestones", "milestone history award achievement", "team"));
      (c.updates || []).forEach((p) => add(`Update: ${p.title}`, p.body, "media.html", "update news latest", "team"));
      if (c.sponsorPitch) add("Why sponsor Steel Surge", c.sponsorPitch, "sponsors.html", "sponsor why support", "team");
      if (c.outreach?.hours) add("Outreach", `We've done ${c.outreach.hours} ${c.outreach.label}. Outreach means running demos, mentoring younger students, and sharing STEM with our community.`, "team.html", "outreach volunteer community hours", "team");
    }
    return docs;
  }
  function buildIndex(docs) {
    const df = {}, surf = {}; let total = 0;
    docs.forEach((d) => words(`${d.title} ${d.text}`).forEach((w) => { if (/^[a-z]{4,}$/.test(w)) { const t = terms(w)[0]; if (t && !(t in surf)) surf[t] = w; } }));
    const toks = docs.map((d) => { const t = [...terms(d.title), ...terms(d.title), ...terms(d.tags), ...terms(d.text)]; total += t.length; new Set(t).forEach((w) => (df[w] = (df[w] || 0) + 1)); return t; });
    return { toks, df, surf, avg: total / Math.max(1, docs.length), n: docs.length };
  }
  const search = (D, q, n = 4) => rank(D.docs, D.index, q, n);
  function rank(docs, index, q, n = 4) {
    const qs = [...new Set(terms(q))]; const { toks, df, avg, n: N } = index;
    return docs.map((d, i) => {
      const t = toks[i]; let s = 0;
      for (const w of qs) {
        const f = t.filter((x) => x === w).length; if (!f) continue;
        const idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5));
        s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * t.length / avg));
      }
      return { d, s: d.kind === "faq" ? s * 1.6 : s };
    }).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, n);
  }

  /* ---------------- Game manuals (content/manuals/<year>.json, built by tools/build_manuals.py) ---------------- */
  const manualP = {};
  const loadManual = (y) => (manualP[y] ||= fetch(u(`content/manuals/${y}.json`) + V).then((r) => (r.ok ? r.json() : null)).then((m) => {
    if (!m) return null;
    m.byId = Object.fromEntries(m.docs.filter((d) => d.r).map((d) => [d.r.toUpperCase(), d]));
    m.index = buildIndex(m.docs.map((d) => ({ title: `${d.r} ${d.t} ${d.t}`, tags: d.s, text: d.x })));
    return m;
  }).catch(() => null));
  const RULE_ID = /(?:^|[\s(<"'])<?([a-z]{1,3}\d{1,3}[a-z]?)>?(?=[\s?.,!)"']|$)/gi;

  function manualAnswer(m, d, q, others = []) {
    const src = m.sources[d.m] || m.sources[0];
    let x = d.x;
    if (d.t && x.startsWith(d.t) && x.length > d.t.length + 20) x = x.slice(d.t.length).replace(/^\s*[–-]?\s*/, "");
    const w = x.split(" "), cut = 75;
    const body = w.length > cut + 15
      ? `<blockquote class="ai-quote">${esc(w.slice(0, cut).join(" "))}… <details><summary>Show the full ${d.r ? "rule" : "section"}</summary>${esc(w.slice(cut).join(" "))}</details></blockquote>`
      : `<blockquote class="ai-quote">${esc(x)}</blockquote>`;
    const head = d.r ? `<b>${esc(d.r)}</b>${d.t ? ` · ${esc(d.t)}` : ""}` : `<b>${esc(d.t || "From the manual")}</b>`;
    const cite = `${m.name} ${src.label} (${label(m.year)}), page ${d.p}`;
    return A(`<p>${head}</p>${body}<p class="ai-dim">From the ${esc(cite)}.</p>`, {
      src: [[`${src.url}#page=${d.p}`, `Open the manual at page ${d.p}`, 1]],
      chips: others.map((o) => (o.r ? `What is ${o.r} in ${m.name}?` : `${o.t} in ${m.name}`)).slice(0, 2),
      manual: true,
    });
  }

  /** "What is G417?", "explain <GS4> in POWERPLAY" */
  async function ruleIdAnswer(q, year, named) {
    const ids = [...q.matchAll(RULE_ID)].map((x) => x[1].toUpperCase()).filter((x) => !/^(RP|PM|AM|TU)\d/.test(x));
    if (!ids.length) return null;
    const years = named ? [year] : [year, ...Array.from({ length: curSeason() - 2016 }, (_, i) => curSeason() - i).filter((y) => y !== year)];
    for (const y of years) {
      const m = await loadManual(y); const d = m?.byId[ids[0]];
      if (d) { ctx.season = y; return manualAnswer(m, d, q); }
      if (named) return A(`<p>I couldn't find rule <b>${esc(ids[0])}</b> in the ${esc(m?.name || label(y))} manual. Rule numbers change every season, so try describing what the rule is about.</p>`);
    }
    return null;
  }

  /** Best manual passages for a question, or null when nothing fits well. */
  async function manualSearch(q, year) {
    const m = await loadManual(year); if (!m) return null;
    const qs = words(q).filter((w) => { const t = terms(w)[0]; return t && !terms(m.name).includes(t) && !/^\d+$/.test(w) && !["rule", "manual", "allow", "legal"].includes(t); }).join(" ");
    const want = [...new Set(terms(qs))].filter((w) => !GENERIC.has(w) && w !== "robot");
    const askLimit = /\b(how many|how much|limit|max(imum)?|at once|at a time)\b/i.test(q);
    const { df, n: N } = m.index, idf = (w) => Math.log(1 + (N - (df[w] || 0) + 0.5) / ((df[w] || 0) + 0.5));
    const hits = rank(m.docs, m.index, qs, 25).map((h) => {
      const have = new Set(terms(`${h.d.r} ${h.d.t} ${h.d.x}`)), inTitle = new Set(terms(h.d.t));
      const bonus = 0.6 * want.filter((w) => inTitle.has(w)).reduce((a, w) => a + idf(w), 0);
      const limit = askLimit && /\b(more than \d+|at a time|limit(ed)?|maximum|no more than)\b/i.test(`${h.d.t} ${h.d.x.slice(0, 200)}`) ? 1.35 : 1;
      return { ...h, s: (h.s + bonus) * (h.d.r ? 1.25 : 1) * limit, cov: want.length ? want.filter((w) => have.has(w)).length / want.length : 0 };
    }).filter((h) => h.cov >= (want.length <= 2 ? 0.99 : 0.6)).sort((a, b) => b.s - a.s).slice(0, 8);
    return hits.length ? { m, hits } : null;
  }

  /* ---------------- Conversation memory ---------------- */
  const ctx = { season: null };

  function findSeason(D, q) {
    const ql = q.toLowerCase();
    const alias = { "into the deep": 2024, itd: 2024, "center stage": 2023, centerstage: 2023, "power play": 2022, powerplay: 2022, "freight frenzy": 2021, "ultimate goal": 2020, skystone: 2019, "rover ruckus": 2018, "relic recovery": 2017, biobuzz: 2026, "bio buzz": 2026, decode: 2025 };
    for (const [k, y] of Object.entries(alias)) if (new RegExp(`\\b${k}\\b`).test(ql)) return y;
    const m = ql.match(/\b(20(1[7-9]|2\d))(?:\s*[-–/]\s*(?:20)?\d\d)?\b/); if (m && [...D.seasons, ...D.manuals].some((s) => s.year === +m[1])) return +m[1];
    const g = D.manuals.find((s) => new RegExp(`\\b${s.name.toLowerCase().replace(/[^a-z0-9 ]/g, ".")}\\b`).test(ql)); if (g) return g.year;
    if (/\b(last|previous) (year|season|game)\b/.test(ql) || /\b(last|previous) (year|season)'?s\b/.test(ql)) return Math.min(calSeason() - 1, curSeason());
    if (/\b(this|current|new|latest) (year|season|game)\b|\bthis year'?s\b/.test(ql)) return curSeason();
    return null;
  }

  /* ---------------- Answer builders ---------------- */
  const A = (html, opts = {}) => ({ html, ...opts });

  function pointsAnswer(D, q, year) {
    const cs = D.calc.find((s) => s.year === year); if (!cs) return null;
    const ss = D.seasons.find((s) => s.year === year);
    const qt = terms(q).filter((w) => !GENERIC.has(w) && !terms(cs.name).includes(w) && !/^\d+$/.test(w));
    const ql = q.toLowerCase();
    if (/\b(foul|penalt|minor|major)/.test(ql) && cs.fouls) {
      const f = cs.fouls;
      return A(`<p>In <b>${esc(cs.name)}</b>, a MINOR foul is worth <b>${f.minor}</b> points and a MAJOR foul is worth <b>${f.major}</b>. ${f.mode === "credit" ? "Those points are added to the <i>other</i> alliance's score." : "Those points are subtracted from the score of the alliance that broke the rule."}</p>`, { src: [[`calculator.html?season=${year}`, `${cs.name} score calculator`]] });
    }
    if (/\b(rank|rp|ranking)/.test(ql) || qt.includes("rank")) {
      const win = cs.winRP ? `<p>A win earns <b>${cs.winRP.win} RP</b> and a tie earns <b>${cs.winRP.tie}</b>.</p>` : "";
      if (!cs.rp?.length) return A(`<p><b>${esc(cs.name)}</b> didn't have bonus ranking points that you score on the field.${win ? "" : " Teams were ranked by wins, losses, and ties, with tiebreakers from the manual."}</p>${win}`, { src: [[`calculator.html?season=${year}`, `${cs.name} score calculator`]] });
      return A(`<p>Bonus ranking points in <b>${esc(cs.name)}</b>:</p><ul>${cs.rp.map((r) => `<li><b>${esc(r.label)}</b>: ${esc(r.need)}</li>`).join("")}</ul>${win}${cs.rpNote ? `<p class="ai-note">${esc(cs.rpNote)}</p>` : ""}`, { src: [[`calculator.html?season=${year}`, `${cs.name} score calculator`]] });
    }
    if (!qt.length) return null;
    const items = cs.periods.flatMap((p) => p.items.map((it) => ({ ...it, period: p.label })));
    const scored = items.map((it) => {
      const lt = terms(it.label), ht = terms(it.help || "");
      let s = 0; for (const w of qt) { if (lt.includes(w)) s += 3; else if (ht.includes(w)) s += 1; }
      return { it, s };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    const extra = (ss?.scoring || []).filter(([a]) => qt.some((w) => terms(a).includes(w)));
    if (!scored.length && !extra.length) return null;
    const top = scored.length ? scored[0].s : 0;
    const keep = scored.filter((x) => x.s >= Math.max(3, top * 0.75)).map((x) => x.it);
    const byLabel = new Map(); keep.forEach((it) => { const k = it.label.toLowerCase(); if (!byLabel.has(k)) byLabel.set(k, []); byLabel.get(k).push(it); });
    const val = (it) => it.type === "slots" ? it.options.map(([l, p]) => `${l} ${p}`).join(" · ") : it.type === "robots" ? `${it.pts} points per robot` : it.type === "count" ? `${it.pts} point${it.pts === 1 ? "" : "s"} each` : `${it.pts} points`;
    const rows = [...byLabel.values()].slice(0, 5).map((its) => {
      const same = its.every((x) => val(x) === val(its[0]));
      const body = same ? `${esc(val(its[0]))} <span class="ai-dim">(${esc(list(its.map((x) => x.period)))})</span>` : its.map((x) => `${esc(x.period)}: ${esc(val(x))}`).join("; ");
      return `<li><b>${esc(its[0].label)}</b>: ${body}${its[0].help ? `<br><span class="ai-dim">${esc(its[0].help)}</span>` : ""}</li>`;
    });
    if (!rows.length && !extra.length) return null;
    if (!rows.length) extra.slice(0, 4).forEach(([a, b]) => rows.push(`<li><b>${esc(a)}</b>: ${esc(b)}</li>`));
    return A(`<p>In <b>${esc(cs.name)}</b> (${label(year)}):</p><ul>${rows.join("")}</ul>`, {
      src: [[`calculator.html?season=${year}`, `Try it in the ${cs.name} calculator`]],
      chips: [`What are the ranking points in ${cs.name}?`, `How much is a foul in ${cs.name}?`],
    });
  }

  function seasonAnswer(D, year, part) {
    const s = D.seasons.find((x) => x.year === year);
    if (!s) { // a brand-new game: its manual is added automatically, before our own guide to it is ready
      const g = D.manuals.find((x) => x.year === year); if (!g) return null;
      return A(`<p><b>${esc(g.name)}</b> is the ${label(year)} FTC game. It's so new that our guide, 3D field, and score calculator for it aren't ready yet. I already have the official manual, though, so ask me about its rules, the field, or scoring.</p>`, { src: [[g.sources[0].url, "Official manual", 1]], chips: [`How do you score points in ${g.name}?`, "How big can a robot be?"] });
    }
    const h = `ftc.html?season=${year}#games`;
    if (part && s.periods?.[part]) {
      const nm = part === "auto" ? "autonomous (the first 30 seconds)" : part === "teleop" ? "TeleOp" : "the endgame";
      return A(`<p>In <b>${esc(s.name)}</b>, here's what happens in ${nm}${part === "endgame" && s.endgame ? ` (the last ${s.endgame} seconds)` : ""}:</p><p>${esc(s.periods[part])}</p>`, { src: [[h, `${s.name} in 3D`]], chips: [`How do you score points in ${s.name}?`] });
    }
    const cur = year === calSeason();
    const intro = cur ? `is this season's FTC game (${label(year)})` : `was the ${label(year)} FTC game`;
    return A(`<p><b>${esc(s.name)}</b> ${s.presenter ? `${esc(s.presenter)} ` : ""}${intro}${s.theme ? `, part of the ${esc(s.theme)} season` : ""}.</p><p>${esc(s.summary)}</p>${s.objective ? `<p><b>Goal:</b> ${esc(s.objective)}</p>` : ""}`, {
      src: [[h, `See ${s.name} in 3D`], [`calculator.html?season=${year}`, `${s.name} score calculator`]],
      chips: [`What happens in auto in ${s.name}?`, `How do you score points in ${s.name}?`, `What are the ranking points in ${s.name}?`],
    });
  }

  async function resultsAnswer(D, q) {
    const c = D.content; if (!c) return null;
    const ftc = await loadResults(c);
    const fs = `https://ftcscout.org/teams/${c.team.number}`;
    if (!ftc) return A(`<p>I couldn't load our live results right now. You can see every event and match on ${link(fs, "FTCScout", true)}.</p>`);
    const ql = q.toLowerCase();
    if (/\baward/.test(ql)) {
      const aw = ftc.awards || [];
      const mile = (c.achievements || []).filter((a) => a.icon === "award");
      if (!aw.length && !mile.length) return A(`<p>We haven't won an official FTC award yet, but we're working on it! Our milestones are on the ${link(u("team.html#milestones"), "Team page")}.</p>`);
      return A(`<p>Our awards:</p><ul>${aw.map((a) => `<li><b>${esc(a.type.replace(/([a-z])([A-Z])/g, "$1 $2"))}${/Award|Alliance/.test(a.type) ? "" : " Award"}</b> at ${esc(a.eventName)}</li>`).join("")}${mile.map((a) => `<li><b>${esc(a.title)}</b> (${esc(fmtDate(a.date))})</li>`).join("")}</ul>`, { src: [["team.html#milestones", "Milestones and awards"]] });
    }
    if (/\b(next|upcoming|coming up|schedule)\b/.test(ql)) {
      const n = (ftc.upcoming || [])[0];
      if (!n) return A(`<p>We don't have another event on the schedule yet. Check ${link(fs, "FTCScout", true)} for updates.</p>`);
      return A(`<p>Our next event is <b>${esc(n.name)}</b> on ${esc(fmtDate(n.start))}${n.city ? ` in ${esc(n.city)}, ${esc(n.state)}` : ""}${n.venue ? ` (${esc(n.venue)})` : ""}. Come cheer us on!</p>`, { src: [[fs, "Event list on FTCScout", 1]] });
    }
    const evs = ftc.seasons.flatMap((s) => s.events);
    if (!evs.length) return A(`<p>We haven't played any matches yet this season. Check back soon!</p>`, { src: [[fs, "FTCScout", 1]] });
    const tally = (e) => e.reduce((a, x) => [a[0] + x.wins, a[1] + x.losses, a[2] + x.ties], [0, 0, 0]);
    const rec = ([w, l, t]) => `${w}–${l}${t ? `–${t}` : ""}`;
    const rows = ftc.seasons.filter((s) => s.events.length).map((s) => {
      const nm = D.seasons.find((x) => x.year === s.season)?.name || label(s.season);
      return `<li><b>${esc(nm)}</b> (${label(s.season)}): ${s.events.length} event${s.events.length > 1 ? "s" : ""}, ${rec(tally(s.events))} record<ul>${s.events.map((e) => `<li>${esc(e.name)}${e.rank ? `: ranked ${ord(e.rank)}` : ""}${e.wins + e.losses + e.ties ? `, ${rec([e.wins, e.losses, e.ties])}` : ""}</li>`).join("")}</ul></li>`;
    });
    const best = evs.filter((e) => e.rank).sort((a, b) => a.rank - b.rank)[0];
    return A(`<p>Here's how Steel Surge has done so far (${rec(tally(evs))} overall in qualification matches):</p><ul>${rows.join("")}</ul>${best ? `<p>Our best finish so far: <b>${ord(best.rank)}</b> at ${esc(best.name)}.</p>` : ""}${ftc.stale ? '<p class="ai-note">These numbers come from our saved copy, because live data didn\'t load.</p>' : ""}`, {
      src: [[fs, "Every match on FTCScout", 1]], chips: ["When is our next event?", "Has Steel Surge won any awards?"],
    });
  }

  function memberAnswer(D, q) {
    const c = D.content; if (!c?.members?.length) return null;
    const ql = q.toLowerCase(), M = c.members;
    const byName = M.filter((m) => { const [f, ...r] = m.name.toLowerCase().split(" "); return new RegExp(`\\b(${f}|${m.name.toLowerCase()})\\b`).test(ql) || r.some((x) => x.length > 3 && new RegExp(`\\b${x}\\b`).test(ql) && ql.includes(f)); });
    const card = (m) => `<div class="ai-person"><img src="${esc(u(m.photo))}" alt="" loading="lazy" onerror="this.remove()"><div><b>${esc(m.name)}</b><span>${esc(m.role)}</span></div></div>`;
    if (byName.length) return A(byName.map((m) => `${card(m)}<p>${esc(m.bio)}</p>`).join(""), { src: [["team.html", "Meet the whole team"]] });
    const roles = [["captain", /captain|leader of (the )?team|team leader|runs the team|in charge of the team/], ["driv", /driv/], ["programm", /program|code|coder|software/], ["cad", /\bcad\b|design/], ["mechanical", /mechanic|build/], ["outreach", /outreach|business|social media/]];
    const want = /\bwho\b|\blead|\bhead|\bcaptain|\bin charge|\brun/.test(ql) ? roles.find(([, re]) => re.test(ql)) : null;
    if (want) {
      const byRole = M.filter((m) => new RegExp(want[0], "i").test(m.role));
      const hits = (byRole.length ? byRole : M.filter((m) => new RegExp(want[0], "i").test(m.bio))).sort((a, b) => (/head|lead/i.test(b.role) ? 1 : 0) - (/head|lead/i.test(a.role) ? 1 : 0));
      if (hits.length) return A(`${hits.slice(0, 3).map((m) => card(m)).join("")}<p>${esc(hits[0].bio)}</p>`, { src: [["team.html", "Meet the whole team"]] });
    }
    if (/\b(how many (members|students|people|kids)|members|roster|who('s| is) on (the |your |steel surge)|team members|students)\b/.test(ql)) {
      return A(`<p>Steel Surge has <b>${M.length} students</b>:</p><ul>${M.map((m) => `<li><b>${esc(m.name)}</b>, ${esc(m.role)}</li>`).join("")}</ul>`, { src: [["team.html", "Team page"]], chips: [`Tell me about ${M[0].name.split(" ")[0]}`, "Who is the lead driver?"] });
    }
    return null;
  }

  function teamAnswer(D, q) {
    const c = D.content; if (!c) return null; const T = c.team, ql = q.toLowerCase();
    if (/\b(join|sign ?up|be on the team|become a member|tryout|try out|recruit)/.test(ql) && !/\b(room|match|game|code|league)\b/.test(ql)) return A(`<p>We'd love to have you! Students in grades 7–12 in our area can join${/\b(cost|price|pay|money|fees?|expensive|free)\b/.test(ql) ? ". To ask about costs, send us a message" : /\b(experience|know|good at|beginner|new to|skills?)\b/.test(ql) ? ", and <b>no experience is needed</b>. You'll learn as you go" : ", and no experience is needed"}.</p><p>Fill out our ${T.joinFormUrl ? link(T.joinFormUrl, "interest form", true) : "interest form"}, or send us a message on the ${link(u("contact.html"), "Contact page")} and pick "Joining the team". We're students from the Unionville-Chadds Ford School District.</p>`, { src: [["contact.html", "Contact page"]] });
    if (/\b(who sponsors|who (is|are) (your|our|the) (sponsors?|partners?)|(our|your) sponsors|sponsors are|who supports)\b/.test(ql)) return A(`<p>Our partners and sponsors: ${esc(list((c.sponsors || []).map((s) => s.name)))}. Thank you!</p>`, { src: [["sponsors.html", "Sponsors page"]], chips: ["How can I sponsor Steel Surge?"] });
    if (/\b(sponsor|donat|fund|support (the|your|steel)|tier)/.test(ql)) {
      const tiers = (c.sponsorTiers || []).map((t) => `<li><b>${esc(t.name)}</b> ($${Number(t.amount).toLocaleString()}): ${esc(list(t.perks))}</li>`).join("");
      return A(`<p>${esc(c.sponsorPitch || "Sponsors keep our team building.")}</p>${tiers ? `<ul>${tiers}</ul>` : ""}<p>To sponsor us, send a message on the ${link(u("contact.html"), "Contact page")} and choose "Sponsorship".</p>`, { src: [["sponsors.html", "Sponsors page"]], chips: ["Who sponsors Steel Surge?"] });
    }
    const us = /\b(we|our|us|you|your|steel surge|the team|this team|27254)\b/.test(ql), contact = link(u("contact.html"), "Contact page");
    if (/\b(come|visit|bring|demo|show|speak|present|book|invite)\b.*\b(school|class|library|event|club|camp|party|you|your (robot|team)|steel surge)\b/.test(ql) && us && !/\bshow me\b/.test(ql)) return A(`<p>We love doing demos! Use the ${contact}, choose "Book a demo", and tell us the date, the place, and what kind of event it is.</p>`, { src: [["contact.html", "Contact page"]] });
    if (/\bmentor(s|ing)?\b/.test(ql) && /\b(become|be a|how (can|do) i|can i|want to|help|volunteer|mentor (the|your|you|steel))\b/.test(ql)) return A(`<p>Adults who can teach building, coding, business, or anything else useful are always welcome. Send us a message on the ${contact} and say how you'd like to help.</p>`, { src: [["contact.html", "Contact page"]] });
    if (us && /\b(practices?|meetings?|meet|build (days?|sessions?))\b/.test(ql) && /\b(when|what (time|days?)|how often|times?|schedule|where)\b/.test(ql)) return A(`<p>Our calendar on the ${link(u("team.html#calendar"), "Team page")} shows what's coming up. To ask about regular meeting times, send us a message on the ${contact}.</p>`, { src: [["team.html#calendar", "Team calendar"]] });
    if (/\b(e-?mail|get in touch|reach out|contact (you|us|the team|steel|info|page|form|details)|(message|reach|write to) (you|the team|steel surge|someone)|how (can|do|to) (i |we )?contact)\b/.test(ql)) return A(`<p>Email the team at ${link("mailto:" + T.email, T.email)} or use the form on the ${link(u("contact.html"), "Contact page")}. Every message goes to the team account.</p>`);
    if (/\b(team (number|#)|what team\b|(your|our|steel surge('s)?) number|27254)/.test(ql)) return A(`<p>We're FIRST Tech Challenge team <b>#${esc(T.number)}</b>, ${esc(T.name)}.</p>`, { src: [[`https://ftcscout.org/teams/${T.number}`, "Team 27254 on FTCScout", 1]] });
    if (/\bwhere\b.*\b(are|is|do|does|did) (you|we|steel surge|your team|the team)\b|\b(located|based)\b|\b(your|our|steel surge'?s?) (location|school|district|town|city|state)\b|\b(what|which) (school|district|town|city)\b/.test(ql)) return A(`<p>We're based in <b>${esc(T.location)}</b>. Our students come from ${esc(T.school)}.</p>`);
    if (/\b(founded|rookie|how old|first season|(what|which) year (did|was|were) (you|we|steel surge|the team))\b|\bwhen (did|was) (you|we|steel surge|the team)\b/.test(ql)) return A(`<p>Steel Surge was founded in 2024. Our rookie season was <b>${label(T.rookieYear)}</b> (INTO THE DEEP).</p>`, { src: [["team.html#milestones", "Our milestones"]] });
    if (/\b(motto|slogan|mascot)\b/.test(ql)) return A(`<p>Our motto is <b>"${esc(T.motto)}"</b>${T.mascot ? ` and our mascot is <b>${esc(T.mascot)}</b>` : ""}. ⚡</p>`);
    if (/\b(socials?|social media|instagram|youtube|tiktok|(your|team|steel surge) (videos?|channel|photos?))\b/.test(ql)) return A(`<p>Find us here: ${(T.socials || []).map((s) => link(s.url, s.label, true)).join(" · ")}${T.instagram ? ` · ${link("https://instagram.com/" + T.instagram, "Instagram", true)}` : ""}. Our videos are also on the ${link(u("media.html"), "Media page")}.</p>`);
    return null;
  }

  function arcadeAnswer(D, q) {
    const G = SS().GAMES || [], ql = q.toLowerCase();
    const g = G.find((x) => new RegExp(`\\b${x.title.toLowerCase()}\\b`).test(ql));
    if (g) return A(`<p><b>${esc(g.title)}</b> · ${esc(g.genre)}</p><p>${esc(g.blurb)}</p><p><b>Controls:</b> ${esc(g.controls)}. Every game has five difficulty levels, from Super Easy to Extreme.</p>`, { src: [[`arcade/${g.id}.html`, `Play ${g.title}`]] });
    if (/\b(arcade|minigames?|bored|something fun|games (on|in) (the|this|your) (site|website)|what games|play a game)\b/.test(ql)) {
      return A(`<p>The Steel Surge Arcade has ${G.length} original games, each with five difficulty levels:</p><ul>${G.map((x) => `<li>${link(u(`arcade/${x.id}.html`), x.title)} · ${esc(x.genre)}</li>`).join("")}</ul>`, { src: [["arcade.html", "Open the arcade"]], chips: ["How do I play Kilovolt?", "How do I earn trophies?"] });
    }
    return null;
  }

  function trophyAnswer(D, q) {
    const L = (SS().TROPHIES || []).filter((t) => !t.hidden); if (!L.length || !/troph|badge|platinum|achievement/i.test(q)) return null;
    const qs = terms(q).filter((w) => !["trophy", "earn", "unlock", "badge"].includes(w));
    const t = L.find((x) => qs.length && terms(x.name).length && terms(x.name).every((w) => qs.includes(w)));
    if (t) return A(`<p><b>${esc(t.name)}</b> (${esc(t.tier)}): ${esc(t.desc)}</p>`, { src: [["trophies.html", "Your trophies"]] });
    const s = SS().trophySummary?.();
    return A(`<p>There are <b>${(SS().TROPHIES || []).length} trophies</b> to earn by exploring the site and playing the arcade, from bronze up to a platinum for collecting them all.${s ? ` You have <b>${s.earned}</b> so far.` : ""}</p><p>Tip: playing arcade games on Extreme unlocks the hardest ones.</p>`, { src: [["trophies.html", "See every trophy"]] });
  }

  /* Questions about this website's own features, the portfolio, and judged awards (2026–27 manual, section 6) */
  const AWARD_INFO = {
    inspire: ["Inspire", "The top judged award, for a team that's a role model on and off the field. You have to submit a portfolio and be a strong contender in all three groups: a robot award (Innovate, Control, or Design), a team award (Connect, Reach, or Sustain), and Think.", "6.3.1"],
    think: ["Think", "For an excellent engineering portfolio. It must include at least one of these: your engineering process, lessons you learned and applied, how you compared choices, or math you used to make decisions. It should also be easy to read.", "6.3.2"],
    connect: ["Connect", "For building real partnerships with STEM professionals. The team must explain its plan for building members' skills: its learning goals and the steps to reach them. A portfolio isn't required.", "6.3.3"],
    reach: ["Reach", "For bringing new people into FIRST. The team must explain its outreach goals, strategy, and how it grows FIRST, and show it recruited new teams, coaches, mentors, or volunteers. A portfolio isn't required.", "6.3.4"],
    sustain: ["Sustain", "For a team built to last. It must explain its long-term plans (money, season planning, or team goals) and how it tracks progress on them. A portfolio isn't required.", "6.3.5"],
    innovate: ["Innovate", "For a creative, original robot or mechanism. The team must show how the design developed, and it has to be reliable most of the time. A portfolio isn't required.", "6.3.6"],
    control: ["Control", "For smart use of sensors and software. The portfolio must name each control part, the challenge it solves, and what it does, and the robot must use outside feedback, like sensors.", "6.3.7"],
    design: ["Design", "For a robot that balances form, function, and looks. It must be elegant, efficient, or practical to maintain, and judges look at the whole robot. A portfolio isn't required.", "6.3.8"],
  };
  const FEATURES = [
    [/\b(practice log|log (a |my |our )?(practice|runs?)|track (my |our )?practice)\b/, "Practice log", "It's in the score calculator's summary. Score a run, give it a label if you like, and save it. You'll see your average, best, and whether your last 5 runs beat the 5 before. You can download the runs as a spreadsheet file. They're saved only in this browser.", "calculator.html", "Score calculator"],
    [/\b(shooter|flywheel|launcher)s?\b.*\b(rpm|speed|velocity|calculat\w*|ticks|spin ?up|distance|far|fast)\b|\b(rpm|velocity|ticks|calculat\w*)\b.*\b(shooter|flywheel|launcher)s?\b/, "Shooter calculator", "Use the Shooter calculator in Match tools (Robot calculators tab). Enter your motor, gearing, wheel size, how far away and how high the goal is, and your launch angle. It tells you the wheel RPM you need, how much of the motor's top speed that uses, spin-up and recovery time, a shooting table by tiles, and the ticks per second for setVelocity(). (Want the arcade game instead? Try Flywheel.)", "calculator.html#robot-shooter", "Open the Shooter calculator"],
    [/^(?!.*\b(legal|allowed|can (we|i) use|rules?)\b).*\b(what|which|pick|choose|find|best|right)\b.*\bmotors?\b.*\b(arm|lift|slides?|drive ?train|wheels?|robot|use|need)\b/, "Motor finder", "Use Find a motor in Match tools (Robot calculators tab). Pick driving, an arm, or a lift, and type in the weight, size, and how fast you want it. It suggests motors and gears that can do it safely, best first, and you can open any of them in the full calculator.", "calculator.html#robot-motor", "Find a motor"],
    [/\bservos?\b.*\b(strong|torque|hold|lift|calculat\w*|enough)\b/, "Servo calculator", "Use the Servo calculator in Match tools (Robot calculators tab). Type in your arm's length and weight to see if the servo can hold it, how long it takes to turn, and what to put in setPosition().", "calculator.html#robot-servo", "Servo calculator"],
    [/\b(belts?|chains?|sprockets?|pulleys?|gears?|shafts?)\b.*\b(spac\w*|apart|distance|cent(er|re)|length)\b/, "Belts and gears calculator", "Use Belts and gears in Match tools (Robot calculators tab). Pick your belt, chain, or gear size and type in the teeth, and it tells you how far apart the shafts go and which belt length is closest.", "calculator.html#robot-belts", "Belts and gears"],
    [/\bcode ?lab\b/, "Code Lab", PAGES.find((p) => p[0] === "Code Lab")[1], "codelab.html", "Code Lab"],
    [/\b(multi ?player|online (play|match|game)(es|s)?|room code|co-?op|versus|play (online|against|together))\b|\b(make|start|create|open|join) a (game |new )?room\b|\bplay\b.{1,40}\bonline\b|\bplay\b.*\b(with|against) (my |a |some )?(friend|team ?mate|other (people|player)|someone|people)s?\b/, "Playing with friends", "Yes! All 15 arcade games have online matches. In Kilovolt, Overclock, Pit Crew, Signal Lost, Flywheel, Stack Up, Balance, Odometry, Merge Lab, and Surge Dash you go for the best score; in Gridlock, Echo, Autonomous, Wire Up, and Mecanum Rush everyone races through the same puzzles. Open one, choose Play with friends, and make a room. Your friends type its code on their own devices, up to eight players. You can pick a nickname and build a robot profile picture. There's no sign-up and no chat.", "arcade.html", "Open the arcade"],
    [/\bteam room\b|\b(share|sync|combine|connect)\b.*\b(scout\w*|sheets?|notes|checklist|phones)\b/, "Team room", "Open Match tools and press Start a room. Everyone else presses Join a room and types your 6-letter code. Sheets, notes, and the checklist then stay the same on every device. No internet? Use the QR codes under Share and print in Scouting sheets.", "calculator.html#sheets", "Team room"],
    [/\bscrimmages?\b|\bscore ?boards?\b/, "Scrimmage mode", "Open the Match timer in Match tools and turn on Scrimmage mode. You get the clock with red and blue scores on one screen. Start a team room, and helpers can add points from their phones.", "calculator.html#timer", "Match timer"],
    [/\bscout(ing)? ?(sheet|form|paper)s?\b|\b(sheet|form)s? (for|to) scout/, "Scouting sheets", "Match tools has match and pit sheets for every FTC game since 2017–18. Fill them in on a laptop, tablet, or phone, even with no Wi-Fi. Under Customize you can add, hide, rename, and reorder questions. Under Share and print you can combine scouts' sheets with QR codes, download a spreadsheet, or print paper copies.", "calculator.html#sheets", "Scouting sheets"],
    [/\b(draw|sketch|plan|map out)(ing)?\b.*\b(auto|auton|autonomous|path|route)s?\b|\b(auto|autonomous|path|route) (planner|sketch(er|ing)?|drawing)\b/, "Autonomous path planner", "Use the path planner in Match tools. Draw on the field map of any game since 2017–18, add stops to score, pick up, or wait, and play it back to see if it fits in 30 seconds. You can flip it for the other alliance, save a picture, or copy starter code for Road Runner.", "calculator.html#planner", "Path planner"],
    [/\brule (finder|search)\b|\b(search|look up|browse)\b.*\b(rules?|manuals?)\b/, "Rule finder", "Use the rule finder on our FTC page. Search the official manual for any game since 2017–18 by rule number or topic. You can also just ask me, like \"What is rule G301?\"", "ftc.html#rules", "Rule finder"],
    [/\b(start|learn|learning|begin) (to )?(cod(e|ing)|program(ming)?)\b/, "Learning to code", "Start with the Code Lab's \"Start here\" lessons, then try Level 1, where you find the bug in real FTC Java. It all runs in your browser, with nothing to install.", "codelab.html#learn", "Code Lab lessons"],
    [/\b(dark|light) (mode|theme)\b|\bchange the (theme|colou?rs?)\b/, "Light and dark mode", "Press the sun or moon button at the top of any page. On a phone, it's in the menu. The site remembers your choice.", "index.html", "Home page"],
    [/\b(text|font|letters?|words?|site|page|everything)\b.*\b(bigger|larger|smaller|size|easier to read|hard to read)\b|\b(bigger|larger) (text|font|letters)\b|\bzoom\b|\baccessib\w*\b|\bdyslexi\w*\b|\bcolou?r ?blind\w*\b/, "Text size and accessibility", "Press the Aa button at the top of any page. You can make text bigger, use an easier-to-read font, raise the contrast, and turn off movement.", "index.html", "Home page"],
    [/\b(privacy|private|my (data|information|info)|track(ing)? me|cookies?|collect\w*\b.*\b(data|info\w*))\b/, "Your privacy", "There are no accounts. Your scores, trophies, scouting notes, and code are saved in this browser on your device. If you send a message on the Contact page, it goes to the team's email. Playing online or using a team room connects your device with the other people in the room.", "contact.html", "Ask us about it"],
    [/^(?!.*\b(hub|wi-?fi)\b).*\b(password|log ?in|sign ?in|sign ?out|my account|user ?name)\b/, "No accounts here", "You don't need an account or a password for anything on this site. Just open a page and use it. Your progress is saved in this browser.", "index.html", "Home page"],
    [/\bbest (kind of |type of )?robot\b|\bhow (do|can) (i|we) (build|make) a (good|great|better|winning) robot\b/, "What makes a good robot", "There's no single best design. Robots that do one or two things quickly and reliably usually beat robots that do everything sometimes. Pick the scoring that's worth the most for the time it takes, build it simple, and leave lots of time to practice driving.", "calculator.html", "Score calculator"],
    [/\bwho (made|built|created|runs|coded|owns|designed)\b.*\b(site|website|page|app|arcade|games)\b/, "This website", "It belongs to Steel Surge, FTC team 27254. We use it to share our season and to give every FTC team free tools.", "team.html", "Meet the team"],
    [/\b(reset|delete|clear|erase|start over)\b.*\btroph(y|ies)\b/, "Resetting trophies", "Open the Trophies page and scroll to the bottom, then press Reset my trophies. It can't be undone.", "trophies.html", "Trophies"],
    [/\b(transfer|move|sync|save|copy|back ?up)\b.*\b(troph(y|ies)|progress|scores?)\b/, "Saving your progress", "Trophies and scores are saved in this browser on this device. Clearing the browser's site data erases them.", "trophies.html", "Trophies"],
    [/\b(play|use|open|works?)\b.*\bon (my |a |an )?(phone|ipad|iphone|tablet|android|chromebook|laptop|computer)\b/, "Phones, tablets, and computers", "Yes! Everything on this site works on phones, tablets, and computers. Games have on-screen buttons on a touch screen. You can also install the site as an app from the bottom of any page.", "arcade.html", "Arcade"],
    // Common questions about FTC
    [/\bhow many drivers\b|\bhow many (people|students|members)\b.*\b(drive team|field|match|control|drive)\b/, "The drive team", "Up to two students drive, and a coach helps with the plan. Games with a human player add one more student. Everyone else can scout, work in the pit, or cheer.", "ftc.html#glossary", "More FTC words"],
    [/\bhow (do|does|can) (you|we|i|a team|teams|an alliance) win( (an? |the |more )?(ftc |robotics )?(match(es)?|games?|events?|competitions?|tournaments?))?\s*[?.!]*$|\bhow to win\b(?!.*award)/, "Winning a match", "The alliance with more points at the end wins the match. In qualification matches you also earn ranking points, and bonus ones for reaching certain goals. The best-ranked teams then pick partners for the playoffs, and the last alliance standing wins the event.", "calculator.html", "See what scores the most"],
    [/\b(what|which) grades?\b|\bhow old\b.*\b(ftc|robotics|be|kids?|students?)\b|\bage (limit|range|group)\b/, "Who can do FTC?", "FTC is for students in grades 7–12, and no experience is needed. Younger students can do FIRST LEGO League.", "ftc.html", "What is FTC?"],
    [/\bhow (much|expensive)\b(?=.*\b(cost|costs|pay|price|spend|expensive)\b).*\b(ftc|robots?|teams?|season|compete)\b|\b(cost|price) of (a |an )?(ftc|robot|team)\b/, "What FTC costs", "There's no single price. Teams pay a yearly registration fee, event fees, and for robot parts. A starter kit is the simplest way to begin, parts can be reused every season, and sponsors and grants often cover a lot of it.", "https://www.firstinspires.org/programs/ftc", "FIRST's FTC page"],
    [/\bhow many teams\b.*\b(ftc|world|there|total|exist)\b/, "FTC teams", "Thousands of FTC teams compete every year, in countries all over the world. You can look up any of them on our FTC page.", "ftc.html#explore", "Look up a team"],
    [/\b(is|are) (ftc|robotics|coding|programming|it) (too )?(hard|difficult|easy)\b/, "Is FTC hard?", "It's a challenge, but you don't need to know anything to start. You learn by doing, and everyone on a team helps each other. Building, coding, design, writing, and outreach all need people, so there's a job for everyone.", "team.html#quiz", "Find your subteam"],
    [/\b(prepare|ready|practice|tips)\b.*\b(judg\w*|interview)\b|\bwhat (do|will) (the )?judges ask\b/, "Getting ready for judging", "Practice a short talk where everyone speaks. Bring the robot and your portfolio, and be ready to explain why you made each choice, what went wrong, and what you learned. Judges often ask about your design process, your code, your outreach, and how you work together. Answer honestly, and it's fine to say \"I don't know\".", "calculator.html#portfolio", "Check your portfolio"],
    [/\b(what|things) (should|do|to)\b.*\b(bring|pack)\b|\bpacking list\b/, "What to bring to an event", "The robot, charged batteries and chargers, the Driver Hub and gamepads, tools and spare parts, a laptop with your code, safety glasses for everyone, your portfolio, and snacks. Our Event day page has a checklist you can edit and tick off.", "calculator.html#day", "Event day checklist"],
    [/\bbiggest\b.*\b(event|competition|tournament)\b|\bwhat is (the )?(worlds|world championship|first championship)\b/, "The FIRST Championship", "The biggest event of the season is the FIRST Championship in the spring. Teams from around the world earn a spot by advancing from their regions.", "ftc.html#season", "How a season works"],
    // Robot help: short, practical answers
    [/\btelemetry\b.*\b(blank|empty|not (showing|working|updating)|won'?t|doesn'?t|nothing|missing)\b/, "Telemetry isn't showing", "The usual cause is a missing telemetry.update(). addData() only lines the message up, and update() sends it. In a LinearOpMode, call it once at the end of each loop.", "codelab.html#learn-telemetry", "Lesson: telemetry"],
    [/\btun(e|ing)\b.*\b(pid|p controller|controller|arm|lift|shooter|flywheel|gains?)\b|\bpid\b.*\b(tun\w*|values?|gains?|numbers?)\b/, "Tuning a PID", "Start with only P. Raise it until the part reaches the target quickly but starts to wobble, then lower it a little. Add a small D to calm the wobble. Add I only if it always stops just short. For an arm, add a constant push against gravity first. Change one number at a time and write it down.", "codelab.html#learn-control", "Lesson: feedback control"],
    [/\b(code|program|write|make)\b.*\bmecanum\b|\bmecanum\b.*\b(code|program|math|formula)\b/, "Coding a mecanum drive", "Read three stick values: forward, sideways, and turn. Each wheel gets its own mix of them, like front left = forward + sideways + turn. Then divide all four by the biggest one if it's over 1. The Code Lab has a lesson and a simulated robot to try it on.", "codelab.html#learn-mecanum", "Lesson: mecanum drive"],
    [/\b(learn|start|use|using|read|reading) (an? |the )?(encoders?)\b/, "Using encoders", "An encoder counts ticks as the motor turns. Work out how many ticks the wheel makes per inch, drive until getCurrentPosition() reaches your target, then stop. The encoder calculator gives you the number for your motor and wheels.", "codelab.html#learn-encoders", "Lesson: encoders"],
    [/\b(drive|drives|driving|go|goes|going|move|moves) (in a )?straight\b|\b(drifts?|veers?|curves?|pulls?) (to )?(one side|the side|left|right|off)\b/, "Driving straight", "First check the robot: all wheels spin freely, the weight is balanced, and the motors on each side match. Then use code. Set the motors to RUN_USING_ENCODER so each one holds its speed, and use the IMU to steer back whenever the heading changes. The Code Lab has a lesson on it.", "codelab.html#learn-imu", "Lesson: the IMU and turning"],
    [/\b(better|improve|faster|good) (at |my |our )?(driv(?!e ?train)\w*|cycles?|cycle times?)\b|\b(driver|driving) (practice|tips|training)\b|\bpractice driving\b/, "Getting better at driving", "Practice full 2-minute runs, not just single shots, and time every cycle. Pick one thing to improve each session, like lining up at the goal. Have the coach call out the time left. Our match timer runs a real match clock and logs every run, so you can see if you're getting faster.", "calculator.html#timer", "Match timer"],
    [/\b(auto\w*)\b.*\b(inconsistent|not consistent|unreliable|different every time|works sometimes|consistent|reliable)\b|\b(consistent|reliable|inconsistent) auto\w*\b/, "A more reliable autonomous", "Driving by time changes as the battery drains, so measure instead: use encoders for distance and the IMU for turning. Start the robot in exactly the same spot, using a tile seam or a jig. Then run it ten times in a row and count how many work.", "codelab.html#learn-encoders", "Lesson: encoders"],
    [/\brobots?\b.*\b(dies|died|dead|disconnect\w*|restarts?|restarting|stops? working|shuts? off|turns? off|loses? (power|connection))\b/, "When the robot dies or disconnects", "During a match, keep trying the controls, because it may reconnect. Afterwards, check the main power switch, the battery plug, and the battery's voltage, then tug gently on each wire. A robot that restarts when it drives hard often has a weak battery or a loose power wire. Ask the event's technical help if it happens again, and write it in your repair log.", "calculator.html#day-pit", "Pit log"],
    [/\brobots?\b.*\b(tips?|tipping|falls?|flips?) (over|forward|backward)\b|\b(stop|keep)\b.*\brobot\b.*\btipping\b/, "Keeping the robot from tipping", "Keep heavy parts, like the battery and motors, low and near the middle. Lower the arm or lift before driving fast, and ramp the power up and down in code instead of jumping to full speed.", "ftc.html#glossary", "FTC words"],
    [/\bmotors?\b.*\b(not (spinning|working|moving|turning)|won'?t (spin|work|move|turn)|wrong (way|direction)|backwards?|(gets?|getting|too) hot)\b/, "Motor problems", "If it doesn't move, check that both cables are fully pushed in, the port matches the robot configuration, and the name in your code matches too. Try the motor in another port. If it spins the wrong way, use setDirection(REVERSE) in code. If it gets hot, it's working too hard: gear it down or lighten the load.", "calculator.html#robot-motor", "Find a motor"],
    [/\b(raise|raising|fund ?rais\w*|get|find|need)\b.*\b(money|funds?|fundraising|sponsors?|grants?)\b.*\b(my|our|a|new)\b.*\bteam\b|\bfund ?rais\w*\b/, "Raising money for a team", "Start with people you know: parents' workplaces, local businesses, and your school. Ask in person, bring the robot, and say exactly what the money buys. Many companies match donations or give grants for STEM. Thank every sponsor and show them what you built.", "codelab.html#learn", "Outreach lessons"],
    [/\b(controller|gamepad)s?\b.*\b(arcade|games|play|website|site)\b|\b(arcade|games|website|site)\b.*\b(controller|gamepad)s?\b/, "Controllers in the arcade", "Yes! Plug in or pair a game controller and press any button. The D-pad or left stick moves, A is the main button, and Start pauses. Each game's page lists its buttons. Kilovolt is the exception, because you type your answers.", "arcade.html", "Arcade"],
  ];
  /* Everyday questions, checked before FEATURES: [pattern, title, answer, link, link text] */
  const EVERYDAY = [
    [/\b(steel ai|are you|is this)\b.*\b(chat ?gpt|claude|gemini|copilot|a bot|a robot|real|human|a person|an? ai)\b|^(what|who) are you\W*$/, "What Steel AI is", "I'm a helper built for this site, not a person or a general chatbot like ChatGPT. I look up answers in this site's pages, the FTC game manuals, and FTCScout. I can be wrong, so check the official manual for rules.", "ftc.html#rules", "Rule finder"],
    [/^(please )?(turn|power|switch) (the |our |my )?robot on\W*$/, "Running the robot", "Turn on the main switch and wait for the Control Hub to start. On the Driver Station, connect, pick your OpMode, press INIT, and then press START. Keep hands and hair clear.", "ftc.html#match", "How a match works"],
    // Robot trouble and coding basics
    [/\brobot\b.*\b(won'?t|not|doesn'?t|isn'?t|can'?t)\b.*\bturn(ing)?\b(?!.*\b(on|off)\b)|\bturns? the wrong way\b/, "When the robot won't turn", "To turn, the left and right wheels have to go opposite ways. Show each motor's power in telemetry and check that. If it drives backward when it should turn, one side's motor direction is wrong. If it hums but doesn't move, the wheels may be binding or the battery may be low.", "codelab.html#drive-spin", "Practice: Why does it spin?"],
    [/\b(drive|driving|go|going) straight\b/, "Driving straight", "First check the robot: all wheels spin freely, and the weight is balanced. Then use code. Set the motors to RUN_USING_ENCODER so each one holds its speed, and use the IMU: when the heading drifts, give one side a little more power to steer back.", "codelab.html#learn-imu", "IMU lesson"],
    [/\bcannot (find|resolve) symbol\b|\bcan'?t find symbol\b|\bred (mean|text|words?|lines?|underline|code)\b.*\b(android studio|code)\b|\b(android studio|code)\b.*\bred\b/, "Red text in Android Studio", "Red means Java can't understand that part. \"Cannot find symbol\" is the most common: the name is spelled differently somewhere, was never created, or needs an import. Click the red word and press Alt+Enter to add an import. Fix the first error first, because it often causes the others.", "codelab.html#drive-own", "Check your code here"],
    [/\b(upload|download|deploy|install|put|load|send|push)\b.*\b(code|program|op ?modes?)\b.*\b(robot|control hub|hub)\b/, "Putting code on the robot", "Connect your laptop to the Control Hub with a USB-C cable or its Wi-Fi. In Android Studio, pick the hub and press the green Run button. In OnBot Java, press the wrench button to build. Then choose your OpMode on the Driver Hub.", "codelab.html#learn-opmode", "OpMode lesson"],
    [/\b(use|using|read|reading|set ?up)\b.*\b(imu|gyro)\b/, "Using the IMU", "The IMU is inside the Control Hub and tells you which way the robot is facing. Get it from the hardwareMap, tell it how the hub is mounted, call resetYaw(), then read getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES). Turning left makes the number go up.", "codelab.html#learn-imu", "IMU lesson"],
    [/\bstraf(e|ing)\b/, "Strafing", "Strafing is driving sideways without turning. Mecanum wheels can do it: the front left and back right wheels go one way while the other two go the other way. Robots often move a little less sideways than forward for the same power.", "codelab.html#learn-mecanum", "Mecanum lesson"],
    [/^(?!.*\b(can|may)\b).*\b(what|which|best|good)\b.*\bmotors?\b.*\b(buy|get|use|need|best|choose|pick)\b(?!.*\b(allowed|legal\w*)\b)|\b(choose|pick|choosing)\b.*\bmotors?\b/, "Choosing a motor", "Work out what it has to do first: how heavy the load is, how far out, and how fast. Slower gearing is stronger, and faster gearing is weaker. Our Find a motor calculator suggests motors and gears for an arm, lift, or drivetrain. Then check the approved motor list in the manual.", "calculator.html#robot", "Find a motor"],
    [/\bhub address(es)?\b|\baddress\b.*\b(expansion|control) hub\b/, "Hub address", "Every hub has a number so the robot can tell them apart. The Control Hub is always 173. Expansion Hubs often start at 2, and each needs its own number, which you can change in the Driver Hub's settings.", "ftc.html#glossary", "FTC words"],
    [/\b(timer|site|website|game|games)\b.*\b(no|not|isn'?t|doesn'?t|without|can'?t hear)\b.*\b(sounds?|voice|audio|noise)\b|\bcan'?t hear\b.*\b(timer|games?|voice)\b/, "No sound?", "Turn up the volume, and on an iPhone check that silent mode is off. In the match timer, make sure Sounds is ticked and a voice is picked. In a game, press the speaker button at the top. Browsers only allow sound after you've clicked or tapped something.", "calculator.html#timer", "Match timer"],
    [/^(?=.*\b(lessons?|code lab|coding|learn|study|practi[cs]e cod\w*)\b).*\b(offline|without (the )?(internet|wi-?fi)|(with )?no (internet|wi-?fi)|on a (plane|flight))\b/, "Using the lessons offline", "All the Code Lab lessons work with no internet, and so do the programs and questions. Open the Code Lab once while you're online and wait for \"Ready to use offline\". On an iPhone or iPad, also add the site to your Home Screen and open it once from there. Your progress is saved on that device.", "codelab.html#learn", "Lessons"],
    [/\b(play|use|work|works)\b.*\b(offline|without (the )?(internet|wi-?fi)|with no (internet|wi-?fi)|on a (plane|flight))\b/, "Playing offline", "All 15 arcade games work with no internet, like on a flight. Before you go, open the Arcade page while you're online and wait for \"Ready to play offline\". On an iPhone or iPad, also add the site to your Home Screen and open it from there once.", "arcade.html", "Arcade"],
    [/^(?!.*\b(steel ai|are you|is this)\b).*\b(chat ?gpt|claude|gemini|copilot|use (an )?ai)\b/, "Using AI tools", "For your portfolio, the BIOBUZZ manual allows AI tools if you respect other people's work and credit the tool in a footnote or endnote (rule A201). If AI helps with your code, make sure you understand every line, because judges may ask how it works.", "ftc.html#rules", "Look up rule A201"],
    [/^(when|what (time|days?)) (are|is|do)\b.*\b(meetings?|practices?)\b/, "Practice times", "Our calendar shows what's coming up. To ask about regular times, send us a message on the Contact page.", "team.html#calendar", "Team calendar"],
    [/\bwhat happens\b.*\b(we|you|a team|teams)\b.*\blos(e|es|ing)\b/, "If you lose a match", "You keep playing. In qualification matches, every team plays the same number and usually gets a new partner each time, and you can still earn ranking points for goals you reach. Teams that aren't in the playoffs can still win awards.", "ftc.html#season", "How a season works"],
    [/\bwho won\b.*\b(last (year|season)|worlds?|championship|state)\b/, "Past winners", "FTCScout lists the results and awards from every event. Pick a season, then the event you want.", "https://ftcscout.org", "FTCScout"],
    // Java questions
    [/\bnull\b.*\b(motor|servo|sensor|imu|variable|robot|error)s?\b|\b(motor|servo|sensor|imu|variable)s?\b.*\bnull\b|\b(fix|why|getting|get|got|how)\b.*\bnull ?pointer( ?exception)?\b/, "Something is null", "Null means the variable was never given a value. Check that you call hardwareMap.get(...) before using the part, and that you didn't write its type twice: \"DcMotor motor = ...\" inside a method makes a new variable and leaves your real one empty. The error names the line.", "codelab.html#debug-shadow", "Find this bug yourself"],
    [/\b(index|array|list)\b.*\bout of bounds\b|\bout ?of ?bounds ?exception\b/, "Index out of bounds", "Your code asked a list or array for a position it doesn't have. Positions start at 0, so with 3 items the last one is 2. Loop while i < size, not i <= size.", "codelab.html#debug-listend", "Find this bug yourself"],
    [/\b(make|write|create|use|making|writing|using|need)\b.*\b(own|new|a|robot|java|my) (java |robot |hardware )?class(es)?\b(?!.*\b(room|school|period)\b)/, "Making your own class", "A class keeps variables and the methods that use them together. Many teams make a Robot class with the motors and moves in it, so every OpMode can share them. The Code Lab has a lesson, and a challenge where you finish one.", "codelab.html#learn-classes", "Your own classes"],
    [/\b(array ?lists?)\b|\b(use|make|using|making|add to)\b.*\b(java )?lists?\b.*\b(java|code|program)\b|\bhow (do|can) (i|we|you) (use|make) (a |an )?lists?\W*$/, "Lists in Java", "A list grows and shrinks as you add and remove things. Make one with List<Double> readings = new ArrayList<>(); then use add, get, remove, and size(). The type in the < > needs a capital letter, like Double or Integer.", "codelab.html#learn-lists", "Lists"],
    [/\bwhat('?s| is| does)?\b.*\bthis\b (keyword )?(mean|do)?\b.*\b(java|code)\b|\bthis keyword\b/, "\"this\" in Java", "\"this\" means the object the code is running in. In a constructor, this.kP = kP; copies the value you were given into the object's own variable. Without \"this\", the line copies the value onto itself.", "codelab.html#debug-thisgain", "Find this bug yourself"],
    [/\bconstructors?\b/, "Constructors", "A constructor runs once, when you make an object with \"new\". It has the same name as its class and sets the object up, like getting its motors from the hardwareMap.", "codelab.html#learn-classes", "Your own classes"],
    [/\bpid\b.*\b(does nothing|do nothing|doing nothing|not work\w*|doesn'?t work|isn'?t working|won'?t work|always (0|zero))\b/, "When a PID does nothing", "Show the target, the reading, and the power in telemetry. If the power is always 0, kP may be 0 or never saved. If it's tiny, raise kP. If the arm runs away from the target, the motor or encoder direction is backwards.", "codelab.html#learn-control", "Feedback control lesson"],
    [/\baverag\w*\b.*\b(readings?|sensors?|values|numbers)\b|\b(smooth\w*|jumpy|noisy)\b.*\b(sensors?|readings?)\b|\b(sensors?|readings?)\b.*\b(jumpy|noisy|jumps? around)\b/, "Smoothing a jumpy sensor", "Keep the last few readings in a list, remove the oldest when it gets too long, and use the average. Three to five readings is usually enough. More makes it smoother but slower to react.", "codelab.html#write-lastthree", "Try writing it"],
    [/\bkotlin\b/, "Using Kotlin", "FTC robots can run Kotlin through Android Studio, but most examples and help are in Java, so it's easier to start there. The Code Lab only runs Java.", "codelab.html#learn", "Java lessons"],
    [/\b(road ?runner|pedro( ?pathing)?|ftc ?lib|next ?ftc|dashboard|limelight|camera|april ?tags?|vision|pinpoint|librar(y|ies))\b.*\b(work|run|test|use|try|supported|support|paste)\b.*\b(here|code ?lab|on (this|the|your) (site|website))\b|\b(code ?lab|site|website)\b.*\b(road ?runner|pedro|ftc ?lib|next ?ftc|dashboard|limelight|cameras?|librar(y|ies))\b/, "Libraries in the Code Lab", "The Code Lab runs plain FTC Java: motors, servos, the IMU, encoders, and distance and color sensors. Cameras and add-on libraries, like Road Runner, Pedro Pathing, and FTC Dashboard, only work on a real robot. Take those lines out to test the rest of your code.", "codelab.html#drive-own", "Your own code"],
    // Casual ways people ask
    [/\b(test|try|run|simulate|paste|check|practice)\b.*\b(my|our|own|real)\b.*\b(code|program|op ?mode|auto|autonomous|teleop|tele ?op)\b.*\b(without|online|here|browser|simulat\w*|website|at home|no robot)\b|\bpaste\b.*\b(code|program|op ?mode)\b|\b(without|no) (a |the |our )?robot\b.*\b(code|program|test)\b|\b(robot|code|java) simulator\b|\bhow (do|can|should) (i|we|you) (test|try out|try) (my|our|the|your|robot) (robot )?(code|program|auto|autonomous|teleop)\b/, "Testing your own code here", "Open the Code Lab's \"Drive it\" tab and choose \"Your own code\". Paste your program and press Run. The robot gets its motors, servos, and sensors from the names in your code, so names like leftFront or left_drive become wheels. Add-on libraries like Road Runner and cameras don't work there.", "codelab.html#drive-own", "Your own code"],
    [/^(yo|hey|hi|so|ok|um)?,? ?what'?s? (is )?(this|your) team( about)?\W*$|\bwhat (do|does) (you|you guys|y'?all|this team|your team) (even |actually )?do\W*$/, "About Steel Surge", "We're FTC team 27254, middle and high school students from the Unionville-Chadds Ford School District. Every season we design, build, and program a robot from scratch, compete with it, and share what we learn.", "team.html", "Meet the team"],
    [/\b(need|have|require|any)\b.*\bexperience\b/, "No experience needed", "You don't need any. FTC is for students in grades 7–12, and most people learn by doing it. The Code Lab is a good place to start if you want a head start on programming.", "contact.html#join-contact", "Join the team"],
    [/^(is|are) there (a |any )?(fees?|costs?|dues)\W*$|\bhow much (does it cost|is it) to join\b|\b(team|membership) (fees?|dues)\b/, "Cost to join", "We don't list that on the site, so please ask us on the Contact page.", "contact.html", "Contact us"],
    [/^(?!.*\b(e-?mail|contact|message|talk to|ask) (a |the |your )?mentors?).*\b(can|could|how (can|do)) (my |our |the )?(parents?|mom|dad|famil(y|ies)|adults?|i)\b.*\b(help|volunteer|mentor)\b(?!.*\b(code|robot|score|partner)\b)/, "Helping the team", "Yes, please! Adults can mentor, help at events, or connect us with a sponsor. Events also need volunteers, and no technical skills are needed for many of the jobs. Send us a message to get started.", "contact.html", "Contact us"],
    [/\bexplain (biobuzz|this (year|season)'?s? game|the (new|current) game)\b.*\b(simpl[ey]|easy|kid|five|5|dummies|beginner)\b/, "BIOBUZZ in simple words", "Two teams play against two others. Robots pick up yellow balls called pollen and colored ones called nectar, then launch them into their own hive, which works like a see-saw. Get enough in and it tips over, which is worth a lot. In the last minute, robots can also claim the flowers on the walls by putting nectar in on top.", "ftc.html?season=2026#games", "See the field in 3D"],
    [/^(?!.*\b(decode|artifacts?|samples?|pixels?|cones?|into the deep|centerstage)\b).*\b(hold|carry|control|possess|have)\b.*\b([2-9]|two|three|four|five|six|how many)\b.*\b(pollen|nectar|balls?|elements?|pieces?)\b|\bhow many (pollen|nectar|balls?|elements?|pieces?)\b.*\b(hold|carry|control|possess)\b/, "How many a robot can hold", "In BIOBUZZ (2026–27), a robot can control up to 4 scoring elements at a time. Going over gets a warning, or a MAJOR FOUL and a yellow card if it helps you (rule G407).", "ftc.html?rules=2026&q=G407#rule-finder", "Read rule G407"],
    [/\b(19|2\d|3\d)[ -]?(in|inch|inches|")? ?(long|tall|wide|inch|in|cube)?\b.*\brobot\b.*\b(ok|okay|allowed|legal|fit|fine)\b|\brobot\b.*\b(19|2\d) ?(in|inch|inches)\b.*\b(ok|okay|allowed|legal|fine)\b/, "Robot size", "Not at the start. The robot has to fit inside an 18-inch cube before the match begins (rule R102). It can get bigger once the match starts, within the limits in rule R105.", "ftc.html?rules=2026&q=R102#rule-finder", "Read rule R102"],
    [/\balliances?\b.*\b(picked|chosen|selected|decided|made|formed)\b|\b(pick|choose) (an |your |our )?alliances?\b|\balliance selection\b/, "How alliances get picked", "In qualification matches, the schedule pairs you with a new partner each time. After that, the top-ranked teams become alliance captains and take turns inviting other teams to join them for the playoffs. A team that says no can't be picked by anyone else (rule T702).", "ftc.html?rules=2026&q=T702#rule-finder", "Read rule T702"],
    [/\b(good|high|average|bad|normal|decent)\b.*\bopr\b/, "What's a good OPR?", "It depends on the game, because every season has different point values. Compare teams at the same event: a team whose OPR is well above the middle of the list scores more than most. Event scouting shows it for every team at an event.", "calculator.html#scout", "Event scouting"],
    [/\bswerve\b/, "Swerve drive", "Each wheel can spin and also turn to point any way, so the robot moves in any direction with full grip. It's fast and hard to push, but it needs extra motors or servos, more parts, and harder code. Most FTC teams get nearly as much from mecanum wheels.", "calculator.html#robot", "Robot calculators"],
    [/\bencoders?\b.*\b(zero|0|not (work\w*|chang\w*|read\w*|count\w*)|wrong|backwards?|stuck|broken|negative)\b/, "Encoder problems", "If it stays at zero, check that the small encoder cable is fully pushed in at both ends, not just the power cable. Make sure your code reads the same motor port. If it counts down when you drive forward, reverse the motor in code. Turn the wheel by hand and watch telemetry to test it.", "codelab.html#learn-encoders", "Lesson: encoders"],
    [/\btoggl(e|es|ing)\b|\bbutton\b.*\b(once|on and off|one time|only (one|once))\b/, "Making a button toggle", "Remember what the button was last time around the loop. When it's pressed now and wasn't before, flip a boolean: if (gamepad1.a && !lastA) on = !on; then set lastA = gamepad1.a at the end. Newer SDKs (10.3 and up) can do the remembering for you, like gamepad1.rightBumperWasPressed().", "codelab.html#learn-gamepad", "Lesson: the gamepad"],
    [/\bsleep\b.*\b(vs|versus|or|instead|elapsed ?time|difference|timer)\b|\belapsed ?time\b.*\b(vs|versus|or|sleep|difference)\b|\b(why|don'?t|shouldn'?t)\b.*\bsleep\(?\)?\b.*\b(tele ?op|loop)?/, "sleep or ElapsedTime?", "sleep() stops your whole program, so nothing else runs until it's done. That's fine in a simple autonomous, but in TeleOp the robot ignores the driver. ElapsedTime is a stopwatch you check inside the loop, so everything else keeps running.", "codelab.html#learn-loops", "Lesson: loops and timing"],
    [/\broad ?runner\b.*\bpedro\b|\bpedro\b.*\broad ?runner\b/, "Road Runner or Pedro Pathing?", "Both follow smooth paths, and both work well. Road Runner has been around longer, plans the speed at every point, and has lots of examples. Pedro Pathing is newer, corrects itself while it drives, and is popular for fast robots. Pick the one a team near you can help with.", "calculator.html#planner", "Path planner"],
    [/\b(use|using|learn|set ?up|start|what('?s| is))\b.*\bgit ?hub\b|\bgit\b.*\b(use|commit|push|branch)\b/, "Using GitHub", "GitHub keeps every version of your code online, so the whole team can share it and undo mistakes. Fork FIRST's FtcRobotController project, open it in Android Studio, then commit when something works and push it to share. Commit before every event.", "https://docs.github.com/en/get-started", "GitHub's starter guide"],
    [/\b(use|using|read|code|program)\b.*\b(the |a |my )?(gamepad|joysticks?)\b/, "Reading the gamepad", "Inside your loop, use gamepad1 for the first driver and gamepad2 for the second. Sticks give a number from -1 to 1, like gamepad1.left_stick_y, and pushing up is negative. Buttons are true or false, like gamepad1.a.", "codelab.html#learn-gamepad", "Lesson: the gamepad"],
    [/\bwhich (arcade )?game (should|do|can) (i|we) (play|try|start)\b/, "Picking a game", "It depends on what you like! For quick reactions, try Overclock or Surge Dash. For puzzles, try Gridlock or Echo. For trivia, try Kilovolt. Every game has five difficulty levels, from Super Easy to Extreme.", "arcade.html", "Arcade"],
    [/\b(reset|clear|delete|erase|wipe)\b.*\b(scores?|progress|troph(y|ies)|high ?scores?)\b/, "Clearing your scores", "Scores and trophies are saved only in your browser on this device. To erase them, clear this site's data in your browser's settings. That also erases scouting sheets and Code Lab progress, so export anything you need first.", "arcade.html", "Arcade"],
    [/\b(text|words?|letters?|font|writing)\b.*\b(too )?(small|tiny|hard to (read|see))\b|\bcan'?t (read|see) (the |this |any )?(text|words|site|page)\b/, "Text size and accessibility", "Press the Aa button at the top of any page. You can make text bigger, use an easier-to-read font, raise the contrast, and turn off movement.", "index.html", "Home"],
    [/\bpick ?lists?\b/, "The pick list", "Scout some matches with the sheets first. Then open Pick list under Scouting sheets: it ranks every team you scouted, and the sliders let you say what matters most. Mark teams you want, teams to avoid, and teams already taken as alliance selection goes on.", "calculator.html#sheets", "Scouting sheets"],
    [/\bhow fast\b.*\b(flywheel|shooter|launcher)\b|\b(flywheel|shooter|launcher)\b.*\b(rpm|how fast)\b/, "Flywheel speed", "It depends on the wheel size, the distance, and how high the goal is. Put your numbers in the Shooter calculator and it works out the speed and angle, and whether your motor can reach it. Test on the real robot after, because the ball always slips a little.", "calculator.html#robot-shooter", "Shooter calculator"],
    [/\bbatter(y|ies)\b.*\b(dying|keeps? (dying|running out)|dead)\b/, "Batteries that run out fast", "Start every match with a full battery, and check it with a multimeter or the Driver Station. If one drops fast even after a full charge, it's probably worn out, so label it and use it only for practice. Something rubbing or jammed on the robot also drains it quickly.", "calculator.html#day-pit", "Pit tools"],
    [/^(?!.*\b(cost|much|expensive|price)\b).*\b(start|starting|make|create|form)\b (a|an|my|our|your|my own) (new )?(ftc |robotics )?team\b/, "Starting a team", "You need a few students in grades 7–12, two adult coaches, a place to meet, and a robot kit. The coaches sign up on FIRST's website. Ask a team near you for advice too, and you can send us questions on the Contact page.", "ftc.html#involved", "How to get involved"],
    // The team, for families and sponsors
    [/\b(do|does) (you|steel surge|the team|your team) do\b.*\boutreach\b|\bhow (many|much)\b.*\boutreach\b|\b(your|steel surge'?s?) outreach\b/, "Our outreach", "We bring our robot to events and help younger students get into STEM. {outreach}To invite us to your school, library, or event, use the Contact page and choose \"Book a demo.\"", "contact.html", "Contact page"],
    [/\btax(es)?\b.*\b(deduct\w*|write ?off|exempt|receipt)\b|\bdeductible\b/, "Donations and taxes", "I don't know that one, and it matters to get it right. Please ask us on the Contact page before you donate.", "contact.html", "Contact page"],
    [/\bwhere\b.*\b(money|donations?|sponsorships?)\b.*\bgo(es)?\b|\bwhat (do|does|will) (you|the team|steel surge)\b.*\b(money|donations?)\b/, "Where the money goes", "Sponsors help pay for robot parts, tools, competition fees, travel, and outreach events.", "sponsors.html", "Sponsors page"],
    [/\b(girls?|boys|women|everyone|anyone|beginners?)\b.*\b(on (the|your) team|allowed|welcome|join)\b/, "Everyone is welcome", "FTC is for all students in grades 7–12, and no experience is needed. If you'd like to join Steel Surge, send us a message on the Contact page.", "contact.html", "Contact page"],
    // Events
    [/\b(wear|dress|clothes|clothing|shoes|outfit)\b.*\b(competitions?|events?|matches|pit|robotics)\b|\b(dress code|closed[- ]toed?)\b/, "What to wear to an event", "Wear closed-toe shoes and bring safety glasses for everyone on the team. Tie back long hair, and take off lanyards, rings, or anything that dangles while you work on the robot (rule E101). Most teams also wear matching shirts.", "calculator.html#day", "Event day checklist"],
    [/\bhow long\b.*\b(interview|judging)\b|\b(interview|judging)\b.*\bhow long\b/, "How long judging takes", "Every team gets the same amount of time, and it's at least 10 minutes. You can start with a talk of up to about 5 minutes, then the judges ask questions (rule A205).", "calculator.html#portfolio", "Portfolio check"],
    [/\b(what|which) awards?\b(?!.*\b(steel surge|you|we|your|our)\b)|\blist (of )?(the )?(ftc )?awards\b/, "FTC awards", "Judges give the Inspire Award (the top award), Think, Connect, Reach, Sustain, Innovate, Control, and Design. The FTC page explains what each one is for, or ask me about one by name.", "ftc.html#awards", "All awards"],
    [/\b(advance|advancing|qualify|get|make it|go) (to|for) (the )?(states?|state championship|regionals?|worlds|next level|championships?)\b/, "How to advance", "Teams earn advancement points at a qualifier or league tournament for their ranking, playoffs, and judged awards. The teams with the most move on to the region's championship, and the best from there go to the FIRST Championship. How many spots there are changes by region.", "ftc.html#season", "How a season works"],
    [/\bwhen\b.*\bseason\b.*\b(over|end|ends|done|finish\w*|start|starts|begin|begins)\b|\bhow long is (the |an? )?(ftc )?season\b/, "When the season runs", "The new game comes out in early September. Events run through the fall and winter, regional championships are around February and March, and the FIRST Championship is in the spring.", "ftc.html#season", "How a season works"],
    [/\bwhen (is|are) (the )?(worlds|(first |world )?championships?)\b/, "The FIRST Championship", "It's held every spring, usually in April. FIRST posts the dates and place on its website.", "ftc.html#season", "How a season works"],
    [/\b(highest|best|record|biggest|top)\b.*\bscores?\b.*\b(ever|world|ftc|history)\b|\bworld record\b|\bwho (is|are|was) the (best|top) (ftc )?teams?\b|\bwho won (worlds|the (world )?championship)\b/, "Records and top teams", "I don't keep live rankings from around the world. FTCScout lists the top matches and the strongest teams each season, or you can look up any team on our FTC page.", "ftc.html#explore", "Look up a team"],
    // Rules in everyday words
    [/^(?!.*\b(how (do|can|to)|auto\w*|place|still)\b).*\b(touch|grab|reach (in|for)|hold)\b.*\b(the|our|my|your) robot\b/, "Touching the robot in a match", "Once a match starts, drivers and coaches can't touch a robot, a game piece that's touching a robot, or anything on the field (rule G425). Doing it on purpose to get ahead costs a major foul and a yellow card. The only exception is for safety.", "ftc.html#rules", "Look up rule G425"],
    [/\b(need|have|must)\b.*\b(autonomous|an auto)\b/, "Do you need an autonomous?", "No. You can play a match without one, and your robot just waits for TeleOp. But it's worth making even a simple one, because parking or scoring one preloaded piece is quick to code and adds points to every match.", "codelab.html#learn", "Code Lab lessons"],
    [/\blimelights?\b.*\b(allowed|legal|ok|okay)\b|\b(allowed|legal|can (we|i))\b.*\blimelights?\b/, "Is a Limelight allowed?", "Yes. The Limelight 3A is on the list of vision sensors teams can use, and you can program it (rules R702 and R708).", "ftc.html#rules", "Look up rule R702"],
    [/\b(can|may|allowed to|do) (i|we|you|drivers?|coach(es)?|human players?|people)\b.*\btouch\b.*\b(field|walls?|perimeter)\b/, "Touching the field", "Not during a match. The drive team can't touch the field or anything on it once the match starts, except for safety (rule G425). Human players may put in NECTAR through the LOADING ZONE when the rules allow it (rules G426 and G427).", "ftc.html#rules", "Look up rule G425"],
    [/\b(shoot|launch|score|throw)\b.*\bfrom (any ?where|any (spot|place)|where)\b|\bwhere\b.*\b(shoot|launch)\b.*\bfrom\b/, "Where you can shoot from", "It depends on the game. DECODE (2025–26) had launch zones, for example. For this season's game, search the rule finder on our FTC page, or ask me about one rule by its number.", "ftc.html#rules", "Rule finder"],
    [/\bdrones?\b/, "Drones", "Drones aren't allowed at FTC events (rule E108). CENTERSTAGE (2023–24) had robots launch a paper airplane that the game called a drone, but it was only folded paper.", "ftc.html#rules", "Look up a rule"],
    [/^(?!.*\b(allowed|legal|can (we|i))\b).*\b(use|using|set ?up|code|program|start|read|connect)\b.*\blimelights?\b/, "Using a Limelight", "A Limelight is a smart camera that finds AprilTags or colors and sends the results to your code. Plug it into the Control Hub's USB 3.0 port, add it to your robot configuration, and set up a pipeline from its web page. In code, get it from hardwareMap, call start(), and read getLatestResult() in your loop. Check that the result is valid before you use it.", "ftc.html#glossary", "FTC words"],
    [/\b(read|use|using|code|program)\b.*\bcolou?r sensors?\b/, "Reading a color sensor", "Get it from hardwareMap as a NormalizedColorSensor, then call getNormalizedColors() for red, green, and blue. Print them with telemetry while you hold each game piece in front of it, and pick limits that tell the colors apart. Test it under bright event lights too.", "codelab.html#learn-sensors", "Lesson: sensors"],
    [/\b(read|use|using|code|program|does|do|how|stop)\b.*\bdistance sensors?\b|\b(stop|stopping)\b.*\b(before|near|away from|in front of|hitting) (the |a )?wall\b/, "Using a distance sensor", "Get it from hardwareMap as a DistanceSensor, then call getDistance(DistanceUnit.INCH) every time around your loop. Drive until the number is small enough, and slow down near the wall so the robot doesn't roll into it. When nothing is close, it gives a very big number. You can practice this on our simulated robot.", "codelab.html#drive-wallstop", "Try it: stop before the wall"],
    [/\b(write|make|code|program|use|using|build|create|do|does)\b.*\b(state machines?|fsm)\b/, "Making a state machine", "Make an enum with a name for each step, and a variable that holds the current one. In your loop, use a switch: do a little of the current step, then check if it's time to move to the next. Nothing sleeps, so the lift can move while the robot drives. End every case with break.", "codelab.html#learn-states", "Lesson: state machines"],
    [/\b(what|how|use|using|write|explain|does)\b.*\b(enums?|switch(es)? (statement|case)s?|switch in java)\b/, "Enums and switch", "An enum is a list of names you make up, like enum State { DRIVE, TURN, DONE }. A switch looks at a value and runs the matching case. Put break at the end of each case, or Java keeps going into the next one. Together they're great for state machines.", "codelab.html#learn-states", "Lesson: state machines"],
    [/^(?!.*\b(code ?lab|here|site|website)\b).*\b(use|using|set ?up|install|start|learn)\b.*\b(road ?runner|pedro( ?pathing)?)\b/, "Road Runner and Pedro Pathing", "Both are free libraries that drive your robot along smooth paths. You need a way to track position first, like dead wheels or an odometry computer. Follow the library's own guide in order, and don't skip its tuning steps. Our path planner can help you sketch the route.", "calculator.html#sheets", "Path planner"],
    [/\b(set ?up|install|download|get)\b.*\bandroid studio\b/, "Setting up Android Studio", "Install Android Studio, then download the FtcRobotController project from FIRST's GitHub page and open it. Let it finish syncing, connect to the Control Hub by USB or Wi-Fi, and press Run. Put your own code in the TeamCode folder. If you just want to start coding, OnBot Java needs nothing installed.", "codelab.html#learn", "Code Lab lessons"],
    [/\b(what|which) (coding |programming )?languages?\b/, "Programming language", "FTC robots are coded in Java, or in Blocks, where you snap pieces together. Some teams use Kotlin, which works alongside Java in Android Studio.", "codelab.html#learn", "Code Lab lessons"],
    [/\blinear ?op ?mode\b.*\b(vs|versus|or|and|difference)\b|\b(difference|vs|versus|or)\b.*\blinear ?op ?mode\b/, "LinearOpMode or OpMode?", "A LinearOpMode runs from top to bottom like a normal program, so you write your own loop and can use sleep(). An OpMode has init() and loop() methods that the robot calls again and again, so it can't wait. LinearOpMode is easier to start with, and good for autonomous.", "codelab.html#learn-opmode", "Lesson: OpModes"],
    [/\blearn(ing)? (some )?java\b/, "Learning Java", "Start with the Code Lab's \"Start here\" lessons. They teach the Java that robots use, one small step at a time, and you can run the code right on the page.", "codelab.html#learn-java", "Lesson: variables and types"],
    // Robot help
    [/\bservos?\b.*\b(shak\w*|jitter\w*|twitch\w*|buzz\w*|vibrat\w*|won'?t (move|turn|hold)|not (moving|working|turning))\b/, "Servo problems", "Shaking or buzzing usually means the servo is pushing against something or holding more than it can. Check that it isn't told to go past where the part can move, that the horn screw is tight, and that nothing else in your code sets it to another position. If it doesn't move at all, check the port, the cable's direction, and the name in your code.", "calculator.html#robot-servo", "Servo calculator"],
    [/\bbatter(y|ies)\b.*\b(dies|die|drains?|draining|runs? out|low|fast|quickly|weak)\b/, "Batteries that run out fast", "Start every match with a full battery, and check it with a multimeter or the Driver Station. Something that rubs, a motor that's stalled, or gearing that's too fast uses a lot of power. A battery that keeps reading low after charging is wearing out, and our Pit screen can track that for you.", "calculator.html#day-pit", "Pit tools"],
    [/\b(wi-?fi|driver (hub|station)|connection)\b.*\b(drop\w*|disconnect\w*|won'?t connect|not connect\w*|slow|lag\w*)\b/, "Wi-Fi problems", "Restart the Driver Hub and the Control Hub, and make sure the Driver Hub is on your robot's network and has forgotten the others. Turn Bluetooth off. In a busy place, switch the Control Hub to another 5 GHz channel. If it only drops when the robot drives hard, look for a loose power wire instead.", "calculator.html#day-inspection", "Inspection list"],
    [/\bhow (do|can|should) (i|we|you) wire\b|\bwiring (a |the |my |our )?(robot|tips|guide)\b/, "Wiring a robot", "Battery, then the main power switch, then the Control Hub, then an Expansion Hub if you have one. Keep wires short, tie them down away from moving parts, and leave a little slack where things turn. Label both ends of every cable, and tug each plug gently to check it. Rules R601 to R612 cover fuses, wire sizes, and colors.", "ftc.html#rules", "Look up a wiring rule"],
    [/\b(good|best|which|what) (kind of |type of )?(drive ?trains?|drive ?base|wheels)\b(?!.*\bmotors?\b)/, "Choosing a drivetrain", "Most FTC teams use four mecanum wheels, because the robot can slide sideways and line up quickly. Tank drive pushes harder and is simpler to build, but it can't go sideways. Whatever you pick, build it early so your drivers get time to practice.", "calculator.html#robot", "Robot calculators"],
    [/\bgear ratios?\b.*\b(calculat\w*|work ?out|find|figure|formula|how)\b|\b(calculat\w*|work ?out|find|figure out|formula)\b.*\bgear ratios?\b/, "Working out a gear ratio", "Divide the teeth on the driven gear by the teeth on the motor's gear. For example, 60 teeth driven by 20 teeth is 3:1. That's 3 times the turning strength at a third of the speed. For several stages, multiply the ratios together.", "calculator.html#robot", "Robot calculators"],
    [/\bwhere\b.*\b(buy|get|order|find)\b.*\b(parts?|motors?|servos?|kits?|supplies)\b/, "Where teams buy parts", "Most teams order from goBILDA, REV Robotics, AndyMark, ServoCity, and Studica. Order early, because popular parts sell out after kickoff, and check the approved motor and servo lists in the manual first.", "ftc.html#rules", "Look up a part rule"],
    [/\b(what|which) tools\b.*\b(need|buy|have|get|use)\b(?!.*\b(site|website|match|page|you have)\b)/, "Tools for building", "Start with hex keys, wrenches and nut drivers that fit your kit, screwdrivers, wire cutters and strippers, a drill, calipers, a multimeter, zip ties, and safety glasses. A 3D printer helps, but you don't need one.", "ftc.html", "FTC page"],
    [/\bover (the )?(size|18)\b|\btoo (big|tall|wide|large)\b.*\b(robot|inspection|size)\b|\brobot\b.*\btoo (big|tall|wide|large)\b/, "If the robot is too big", "It has to fit inside an 18-inch cube to pass inspection (rule R102), and you can't play until it passes. You can fix it and try again. Our size checker tells you how far over you are.", "calculator.html#day-inspection", "Size checker"],
    [/\b(find|fix|debug|solve|wrong with|help with|problem with|bugs? in|error in)\b.*\b(my|our|the) (code|program|op ?mode|java)\b|\b(my|our) (code|program|op ?mode) (is|has|isn'?t|does|doesn'?t|won'?t|keeps?|crash\w*)\b/, "Fixing your code", "Paste it into the Code Lab. It points out common mistakes and runs your code on a simulated robot. On the real robot, read the error on the Driver Hub first: it names the line. Then add telemetry to see your numbers while it runs, and change one thing at a time.", "codelab.html#drive-own", "Your own code"],
    [/\bwhat (happens|if)\b.*\brobots?\b.*\btip/, "If a robot tips over", "The match keeps going, and nobody can reach in to stand it up. Press stop if it's in danger or tangled. If your robot tips over another robot on purpose, that's a foul (rule G420).", "ftc.html#rules", "Look up rule G420"],
    [/\bpit scout(s|ing)?\b/, "Pit scouting", "A pit scout walks around the pits before matches and asks each team what their robot can do, like how it scores and whether it parks. Match scouts then check if it's true on the field. Our Scouting sheets have a pit sheet ready to fill in.", "calculator.html#sheets", "Scouting sheets"],
    [/\b(robot|it)\b.*\bdrift(s|ing)?\b|\bdrift(s|ing)?\b.*\brobot\b/, "Driving straight", "First check the robot: all wheels spin freely, the weight is balanced, and the motors on each side match. Then use code. Set the motors to RUN_USING_ENCODER so each one holds its speed, and use the IMU to steer back whenever the heading changes. If it creeps with the sticks let go, add a small deadzone.", "codelab.html#learn-imu", "Lesson: the IMU"],
    [/\b(how (do|can|should) (i|we|you)|help me|best way to|what('?s| is) (the best|a good)|best|good|tips for)\b.*\b(make|build|design|making|building|designing|intake|claw|gripper|lift)\b.*\b(intake|claw|gripper)s?\b|\b(best|good) (intake|claw|gripper)\b/, "Building an intake or claw", "Spinning wheels or rollers pick up fastest, because the driver doesn't have to line up exactly. A claw is simpler and holds one piece firmly. Build a quick version from cardboard or scrap first, test it on real game pieces, and change one thing at a time: the gap, the grip, or the speed.", "calculator.html#robot", "Robot calculators"],
    [/\b(how (do|can|should) (i|we|you)|help me|best way to)\b.*\b(make|build|design)\b.*\b(lift|elevator|slides?|arm)\b/, "Building a lift or arm", "Work out the weight and height first, then pick a motor and gearing that can hold it with power to spare. Linear slides go straight up and stay compact. An arm is simpler, but it needs more torque the longer it gets. Add an encoder so your code knows where it is.", "calculator.html#robot", "Robot calculators"],
    [/\b(what|which|best|good|free)\b.*\bcad\b(?!.*\b(lesson|who|lead)\b)/, "Which CAD program?", "Many FTC teams use Onshape. It's free for students, runs in a browser, and lets the whole team work on one robot. Fusion and SolidWorks are common too, and FIRST teams can ask for free licenses. The Code Lab has CAD lessons that use Onshape.", "codelab.html#learn", "CAD lessons"],
    [/\b(good at|know|need|use|like)\b.*\bmath\b/, "Do you need math?", "No. It helps with things like gear ratios and distances, but you'll pick it up as you go, and our calculators do a lot of it. There are also jobs in building, CAD, writing, outreach, and scouting.", "team.html#quiz", "Find your subteam"],
    [/\bwhat (do|does) (the |a |an )?(programm(ers?|ing)|coders?|software) (team |sub ?team )?do\b/, "What programmers do", "They write the robot's code: driver controls, autonomous, and the sensors that help both. They also test a lot, and fix things quickly at events.", "team.html#quiz", "Find your subteam"],
    [/\bwhat (do|does) (the |a |an )?(builders?|build|mechanical|engineers?) (team |sub ?team )?do\b/, "What builders do", "They turn the design into a real robot: cutting, assembling, wiring, and fixing it. At events they keep it running between matches.", "team.html#quiz", "Find your subteam"],
    [/\b(parents?|famil(y|ies)|friends?|public|anyone|spectators?|visitors?)\b.*\b(come|go|watch|attend|visit|allowed)\b.*\b(events?|competitions?|match(es)?|tournaments?)?\b|\b(tickets?|admission)\b.*\b(events?|competitions?|cost|free|need)\b/, "Watching an event", "Yes, please come! FTC events are open to families and the public, and they're usually free. Our events are on the FTC page, and the event's own page has the address and times. You need safety glasses and closed-toe shoes to go into the pits.", "team.html#calendar", "Team calendar"],
    [/\b(where|how)\b.*\bwatch\b.*\b(match|matches|events?|competitions?|games?|robots?)\b|\b(live ?stream|streamed)\b/, "Watching matches", "Many events stream live, often on YouTube or Twitch. Look for a link on the event's page at FTC-Events or FTCScout. Our own videos are on the Media page.", "media.html", "Media page"],
    [/\b(food|lunch|eat|snacks?|concessions?)\b/, "Food at events", "It depends on the event. Some sell lunch and some don't, so check the event's page and pack snacks and water. Keep food away from the robot and the pit table.", "calculator.html#day", "Event day checklist"],
    [/\bhow many (qual\w* )?matches\b(?!.*\b(won|win|lost|have (you|we)|did)\b)/, "How many matches you play", "Most events give each team 5 or 6 qualification matches, all with different partners. Teams that make the playoffs play more. Your event's schedule has the exact number.", "calculator.html#day", "Event day"],
    [/\bbecome (a |the )?(robot )?driver\b|\b(who gets|how (do|can) (i|you)) (to )?(be a |be the )?driv(e|er)\b(?!.*\b(straight|motor|mecanum|robot to)\b)/, "Becoming a driver", "Practice a lot, stay calm, and know the rules well. Many teams hold driver tryouts with timed runs. Our match timer and practice log are good for seeing yourself improve, and drivers who help build the robot understand it best.", "calculator.html#timer", "Match timer"],
    [/\bwho (is|are) (your|the|our) (mentors?|coach(es)?|teachers?|adults?)\b/, "Our mentors", "Our mentors aren't listed on the site. To reach them, send us a message on the Contact page.", "contact.html", "Contact page"],
    [/\b(your|steel surge'?s?|our) (\w+ )?robot\b.*\b(called|named?|look|looks|like|video|picture|photo)\b|\b(video|picture|photo|see|show me)s?\b.*\b(your|steel surge'?s?|last year'?s) (\w+ )?robot\b|\bdo you have a robot\b/, "Our robot", "Yes, we build a new one for each season's game. You can see it in our photos and videos on the Media page.", "media.html", "Media page"],
    [/\b(connect|pair|plug|hook)\b.*\b(gamepad|controller)s?\b|\b(gamepad|controller)s?\b.*\b(not (working|connect\w*)|won'?t (work|connect)|doesn'?t work)\b/, "Connecting a gamepad", "Plug it into the Driver Hub's USB port. Then hold Start and press A to make it driver 1, or Start and B for driver 2. An icon at the top of the Driver Station lights up when you press a button. For our arcade, plug it into your computer and press any button.", "codelab.html#learn-gamepad", "Lesson: the gamepad"],
    [/\b(robot|control hub|driver (hub|station))\b.*\b(won'?t|not|can'?t|isn'?t|doesn'?t)\b.*\bconnect/, "The robot won't connect", "Check that the main switch is on and the Control Hub's light is steady green or flashing blue, not off. On the Driver Hub, join your robot's Wi-Fi network and forget the others. Then restart both. If you just updated one, update the other so the versions match.", "calculator.html#day-inspection", "Inspection list"],
    [/\bcontrol hub\b.*\bpass ?word\b|\bpass ?word\b.*\bcontrol hub\b/, "Control Hub password", "A new Control Hub's Wi-Fi password is \"password\". Change it before your first event, in the REV Hardware Client or on the robot's Manage page. If you forgot yours, REV's guide shows how to reset it with the button.", "calculator.html#day-inspection", "Inspection list"],
    [/\bupdat(e|ing)\b.*\b(control hub|driver (hub|station)|expansion hub|firmware|sdk)\b/, "Updating your hubs", "Plug the hub into a computer with the REV Hardware Client, and it shows every update. Update the Control Hub and the Driver Hub together so their versions match. Do it days before an event, not the night before, then test everything.", "calculator.html#day-inspection", "Inspection list"],
    [/\bvolt(s|age)?\b.*\bbatter(y|ies)\b|\bbatter(y|ies)\b.*\bvolt(s|age)?\b/, "Battery voltage", "FTC robots use one 12-volt battery. A full one reads about 13 to 14 volts with nothing running. Below about 12.5, swap it before a match, because the robot slows down as the voltage drops.", "calculator.html#day-pit", "Pit tools"],
    [/\bbatter(y|ies)\b.*\bcharg\w*\b|\bcharg\w*\b.*\bbatter(y|ies)\b/, "Charging batteries", "It usually takes 1.5 to 3 hours, depending on the charger's setting and how empty the battery is. Use a charger made for NiMH batteries, stay nearby while it charges, and let a hot battery cool down first.", "calculator.html#day-pit", "Pit tools"],
    [/\bhow many batter(y|ies)\b/, "How many batteries?", "The robot can have only one main battery at a time (rule R601), but bring at least 3 or 4 to an event. That way one is always full while the others charge.", "calculator.html#day-pit", "Pit tools"],
    [/\bftc\b.*\b(better|harder|worse|vs|versus|or)\b.*\bfrc\b|\bfrc\b.*\b(better|harder|worse|vs|versus|or)\b.*\bftc\b/, "FTC or FRC?", "Neither is better. FTC robots fit in an 18-inch cube, teams are small, and everyone gets hands-on. FRC robots are much bigger and cost more, for grades 9–12. Lots of students do FTC first, then FRC.", "ftc.html", "What is FTC?"],
    [/\bwhat (does|do) ftc (stand for|mean)\b/, "What FTC stands for", "FTC stands for FIRST Tech Challenge. It's a robotics program for students in grades 7–12, run by a nonprofit called FIRST.", "ftc.html", "What is FTC?"],
    [/\bwho (invented|started|created|founded|runs|made) (ftc|first)\b/, "Who started FIRST?", "Inventor Dean Kamen founded FIRST in 1989. FTC grew out of a pilot in 2005, and its first full season was 2007–08.", "ftc.html", "What is FTC?"],
    [/\b(push|hit|bump|ram|crash into|contact|shove)(ing|es)?\b.*\b(robots?|each other|opponents?|another)\b/, "Pushing other robots", "Normal bumping and pushing is part of the game. You can't damage, tip, or tangle another robot on purpose (rules G419 and G420), or pin one for more than 3 seconds (rule G421).", "ftc.html#rules", "Look up a rule"],
    [/\b(happens|end|ends|if)\b.*\b(a |in a |it'?s a )(tie|draw)\b|\btie ?breakers?\b/, "Ties", "In a qualification match, a tie is a tie, and both alliances get some ranking points. In the playoffs someone has to move on, so tiebreakers in the manual decide it, or the match is played again.", "calculator.html#day-playoffs", "Playoff bracket"],
    [/\b(charg\w*|plug)\b.*\bdriver (hub|station)\b/, "Charging the Driver Hub", "Plug it in with a USB-C cable. It charges best when it's off, so do it overnight before an event, and bring a USB battery pack to keep it going in the pits.", "calculator.html#day", "Event day checklist"],
    [/\b(yellow|red) cards?\b/, "Yellow and red cards", "A yellow card is a serious warning. A second one turns into a red card, and a red card disqualifies the team from that match. Referees give them for unsafe or unsportsmanlike actions, and for some rules when they're broken on purpose.", "ftc.html#rules", "Look up a rule"],
    [/\bfail(s|ed|ing)?\b.*\binspection\b/, "Failing inspection", "You can fix the problem and try again, as many times as you need. You just can't play until you pass, so go early. Our inspection list helps you catch problems at home.", "calculator.html#day-inspection", "Inspection list"],
    [/\bwhat (is|does)\b.*\bmentors?\b/, "What a mentor does", "A mentor is an adult who teaches and guides the team. Mentors share skills and keep everyone safe, but the students design, build, and code the robot.", "contact.html", "Contact page"],
    [/\bsafety captain\b/, "Safety captain", "Many teams pick one student to be safety captain. They make sure everyone wears safety glasses, tools get put away, and the pit is tidy.", "ftc.html#glossary", "More FTC words"],
    [/\bprint\b.*\b(check ?list|score ?sheet|glossary|page)\b/, "Printing", "Open the page you need and use your browser's Print button (Ctrl+P, or Cmd+P on a Mac). Scouting sheets have their own Share and print tab with neat paper copies.", "calculator.html#sheets", "Scouting sheets"],
    [/\b(add|put)\b.*\b(my|our) team\b/, "Your own team", "You don't need to add it. Type your team number in the lookup on our FTC page, or set it in Match tools, and your matches and results load by themselves.", "ftc.html#explore", "Look up a team"],
    [/\b(run|start|turn on)\b.*\b(the|my|our) robot\b/, "Running the robot", "Turn on the main switch and wait for the Control Hub to start. On the Driver Station, connect, pick your OpMode, press INIT, and then press the play button. To try it without a robot, use the Code Lab.", "codelab.html#learn-opmode", "Lesson: OpModes"],
    [/\bhow many judges\b/, "How many judges?", "It changes by event. A small panel, often 2 or 3 people, talks with each team, and bigger events have more panels.", "ftc.html#awards", "All awards"],
    // More about being on a team
    [/\b(sell|buy|get|order)\b.*\b(shirts?|merch\w*|hoodies?|hats?)\b/, "Team shirts", "We don't sell shirts on this site. Send us a message on the Contact page and we'll tell you if we have any.", "contact.html", "Contact page"],
    [/\b(scholarships?|colleges?|universit(y|ies)|resume|varsity|careers?|jobs?)\b(?!.*\b(code lab|on the team)\b)/, "FTC and your future", "FIRST students can apply for scholarships from many colleges and companies, and FIRST lists them on its website. Colleges and employers also like the teamwork, coding, and design experience. If you've already finished high school, you can still help as a mentor or volunteer.", "https://www.firstinspires.org", "FIRST's website"],
    [/\bhow (much time|many hours|often)\b.*\b(robotics|ftc|team|week|take|meet)\b(?!.*\boutreach\b)/, "How much time it takes", "It depends on the team. Many FTC teams meet once or twice a week, and more often before an event. To ask about our schedule, send us a message on the Contact page.", "team.html#calendar", "Team calendar"],
    [/\b(practices?|meetings?)\b.*\b(late|end|start|over|go)\b|\bhow (long|late)\b.*\b(practices?|meetings?)\b/, "Practice times", "Our calendar shows what's coming up. To ask about regular times, send us a message on the Contact page.", "team.html#calendar", "Team calendar"],
    [/\b(be|play|join|sign up|on)\b.*\b(two|2|both|more than one|another|a different|multiple) (ftc )?teams?\b|\b(switch|change|quit|leave) (the |my |ftc )?teams?\b/, "Changing teams", "FTC students usually stay with one team for the season, so talk to the team's coach first. If it's about Steel Surge, send us a message on the Contact page.", "contact.html", "Contact page"],
    // Building and wiring
    [/\bhow (do|can|should|to)\b.*\bsolder(ing)?\b/, "Soldering", "Heat the wire or pin first, then touch the solder to it, not to the iron. A good joint is smooth and shiny. Wear safety glasses, work somewhere with fresh air, and slide heat-shrink on before you start. At events you can only use an electric iron (rule E507).", "ftc.html#rules", "Look up rule E507"],
    [/\bcrimp\w*\b/, "Crimping a connector", "Strip only as much wire as the contact needs, slide it in until the bare strands sit in the middle, and squeeze with the crimper made for that connector. Then tug it. If the wire moves, cut it off and do it again.", "ftc.html#glossary", "FTC words"],
    [/\bhow fast should\b.*\brobot\b|\b(good|best|normal|average) (robot |top )?speed\b/, "How fast should a robot be?", "Many good drivetrains go about 4 to 6 feet per second. Faster than that is hard to control, and slower loses time. A 312 or 435 RPM motor with 96 mm or 104 mm wheels is a common start. The Robot calculators show the speed for your parts.", "calculator.html#robot", "Robot calculators"],
    [/\b(make|set ?up|good|decorate|organi[sz]e|design)\b.*\bpit\b(?!.*\bscout)/, "A good pit", "Keep it tidy, with a table for the robot, a charging spot, and tools where everyone can find them. Put up your team number and a display about your robot. Pits are usually no bigger than 10 by 10 feet, and nothing can stick out into the walkway (rules E502 and E503).", "calculator.html#day-pit", "Pit tools"],
    // Coding
    [/\b(dead ?wheels?|odometry (pods?|wheels?|computer)|pinpoint)\b.*\b(use|work|set ?up|code|mount)\b|\b(use|set ?up|code|mount|install)\b.*\b(dead ?wheels?|odometry|pinpoint)\b/, "Using dead wheels", "Dead wheels are small, free-spinning wheels with encoders. Mount one facing forward and one sideways, press them to the floor with springs, and keep them away from bumps. Add up their ticks, with the IMU for turning, to know where you are. An odometry computer, like goBILDA's Pinpoint, does that math for you.", "codelab.html#learn-odometry", "Lesson: odometry"],
    [/^(?!.*\b(level|game|arcade)\b)(?=.*\b(write|make|code|program|start|create)\b).*\bauto(n|nomous)?\b(?!.*\b(play|planner)\b)/, "Writing an autonomous", "Start small: drive forward and park. Use encoders for distance and the IMU for turns, not timers. Test each step alone, then join them together, and add one scoring action at a time. The path planner helps you plan it, and the Code Lab lets you practice on a simulated robot.", "codelab.html#learn-encoders", "Lesson: encoders"],
    [/\bpark(ing)?\b.*\b(in |during )(auto\w*)\b/, "Parking in autonomous", "Work out the distance from your start spot to the parking area, turn it into encoder ticks, and use RUN_TO_POSITION to drive there. The robot must stay there when autonomous ends. The Code Lab has a parking challenge to practice on.", "codelab.html", "Code Lab"],
    [/\b(detect|read|see|find|use|scan)(ing)?\b.*\bapril ?tags?\b/, "Reading AprilTags", "Plug in a webcam and add it to your robot configuration. Then make an AprilTagProcessor and a VisionPortal in your code, and call getDetections() in your loop. Each result has the tag's number, and how far away it is and in which direction. The SDK's sample called ConceptAprilTag is a good start.", "codelab.html#learn-apriltags", "Lesson: AprilTags"],
    [/\b(ftc |the )?dash ?board\b/, "FTC Dashboard", "It's a free library that shows graphs and lets you change numbers in your code from a laptop while the robot runs, which is great for tuning. Add it to your Android Studio project by following its guide. Don't use it during matches.", "codelab.html#learn-control", "Lesson: feedback control"],
    [/\b(stop|exit|break|end|leave)\b.*\b(a |my |the )?(while |for )?loops?\b/, "Stopping a loop", "Use break to leave a loop early. In a LinearOpMode, always write while (opModeIsActive() && …), so the loop also ends when someone presses Stop. Without it, the robot can freeze or the app can crash.", "codelab.html#learn-loops", "Lesson: loops"],
    [/\b(two|2|both|second) (gamepads?|controllers?|drivers?)\b/, "Using two gamepads", "gamepad1 is the first driver and gamepad2 is the second, and you can read both in the same loop. Often driver 1 moves the robot and driver 2 runs the arm. Press Start and A on one controller, and Start and B on the other, so the Driver Hub knows which is which.", "codelab.html#learn-gamepad", "Lesson: the gamepad"],
    [/\bnull ?pointer\b/, "Null pointer error", "It means your code used something that was never set up, usually a motor or sensor. Make sure every one has a hardwareMap.get(…) line that runs before you use it, and that you didn't write the type again there, which makes a second, separate variable.", "codelab.html#learn-opmode", "Lesson: OpModes"],
    [/\bunable to find\b|\b(motor|servo|sensor|device|hardware)\b.*\b(name )?(not found|can'?t (be )?f(i|ou)nd|missing)\b/, "Hardware device not found", "The name in your code has to match the robot configuration exactly, including capital letters and spaces. Check the configuration on the Driver Hub, make sure the right one is active, and look at the port number too.", "codelab.html#learn-opmode", "Lesson: OpModes"],
    [/\b(make|write|create|use)\b.*\b(functions?|methods?)\b/, "Writing a method", "A method is a named block of code you can use again and again. Write what it gives back, its name, and what it needs, like void drive(double power) { … }, then call it with drive(0.5). It keeps your OpMode short and easier to fix.", "codelab.html#learn-methods", "Lesson: methods"],
    [/\bturn(ing)?\b.*\b(90|\d+|right angle|degrees?|exactly|accurately)\b.*|\brobot\b.*\bturn (exactly|accurately)\b/, "Turning an exact angle", "Use the IMU, not a timer. Reset the heading, turn while it's less than your target, and slow down as you get close so you don't go past. The Code Lab has a turning lesson and a simulated robot to try it on.", "codelab.html#learn-imu", "Lesson: the IMU"],
    // Rules about what you can use (2026–27 rule numbers)
    [/\b(brushless|neo|kraken|falcon)\b.*/, "Brushless motors", "Not for driving the robot or its mechanisms. Only the 12-volt motors listed in rule R501 are allowed, like goBILDA Yellow Jacket, REV HD Hex, and AndyMark NeveRest, and they're all brushed.", "ftc.html#rules", "Look up rule R501"],
    [/^(?=.*\b(can (we|i|a robot|robots|teams?|you)|are|is|allowed|legal|ok(ay)?)\b).*\b(raspberry ?pi|arduino|jetson|coprocessors?)\b/, "Raspberry Pi and other computers", "They can't run the robot: only the Control Hub, or an approved phone with an Expansion Hub, can (rule R701). For vision, use a camera or smart sensor from the approved list, like the Limelight 3A (rule R702).", "ftc.html#rules", "Look up rule R701"],
    [/^(?=.*\b(can (we|i|a robot|robots|teams?|you)|are|is|allowed|legal|ok(ay)?)\b).*\b(magnets?|electromagnets?)\b/, "Magnets", "Electromagnets aren't allowed (rule R506). Small permanent magnets, like the ones in magnetic sensors, are fine as long as they're safe and don't affect other robots or the field.", "ftc.html#rules", "Look up rule R506"],
    [/^(?=.*\b(can (we|i|a robot|robots|teams?|you)|are|is|allowed|legal|ok(ay)?)\b).*\b(lights?|leds?)\b/, "Lights on the robot", "Yes. LEDs are allowed, and they can even have their own battery (rule R602). They can't distract drivers, confuse other robots' sensors, or hide your robot signs (rule R202).", "ftc.html#rules", "Look up rule R602"],
    [/^(?=.*\b(can (we|i|a robot|robots|teams?|you)|are|is|allowed|legal|ok(ay)?)\b).*\b(speakers?|horn|buzzer|sounds?)\b.*\brobot\b/, "Sounds from the robot", "Quiet sounds are OK, but they can't be loud enough to distract people or sound like the match signals (rule R202).", "ftc.html#rules", "Look up rule R202"],
    [/\bgo ?pros?\b|\b(record|film|video)\b.*\b(robot|match(es)?)\b|\bcamera on (the|my|our) robot\b/, "Cameras that record", "Yes. A recording camera like a GoPro is allowed on the robot if it isn't connected to the control system and its wireless is off (rule R709). Ask people before you film them at an event (rule E116).", "ftc.html#rules", "Look up rule R709"],
    [/^(?=.*\b(can (we|i|a robot|robots|teams?|you)|are|is|allowed|legal|ok(ay)?)\b).*\b(wood|wooden|plastic|metal|alumin(i)?um|steel(?! surge| ai)|polycarb\w*|acrylic|cardboard|glue|tape|zip ?ties?|rubber bands?|string|velcro|rope|foam|carbon fiber|lego)\b/, "Materials you can use", "Yes. Everyday materials like wood, metal, plastic, tape, glue, zip ties, and string are fine, and you can cut and change them (rule R302). They can't be dangerous, damage the field, or leave a mess behind (rules R201 and R202).", "ftc.html#rules", "Look up rule R302"],
    [/\b(what|which|can (we|i) use (a|my|our)?) ?(smart ?)?phones?\b/, "Using a phone", "Most teams use a REV Control Hub on the robot and a Driver Hub for the drivers. Some Android phones are allowed too, and rules R701 and R901 explain which. This website works on any phone.", "ftc.html#rules", "Look up rule R901"],
    [/\b(shorts|sandals|crocs|flip ?flops|open[- ]toed?|jewelry|costumes?)\b/, "What you can wear", "Shoes must cover your toes and heels, so no sandals, flip-flops, or Crocs with holes at the back. The rules only ask for clothing that fits the venue, but long pants are safer in the pit. Take off anything that dangles near the robot (rule E101).", "ftc.html#rules", "Look up rule E101"],
    [/\b(dogs?|cats?|pets?|service animals?)\b/, "Pets at events", "The venue decides, and most don't allow pets. If you have a service animal, tell the event organizers ahead of time.", "ftc.html#explore", "Find an event"],
    [/\b(robots?|we|you) (climb|hang|ascend)\b.*|\b(climb|hang)ing\b.*\b(season|year|game|robot)\b/, "Climbing", "This season's game, BIOBUZZ, has no points for climbing. INTO THE DEEP (2024–25) and CENTERSTAGE (2023–24) did. Check the score calculator to see everything that scores.", "calculator.html", "Score calculator"],
    [/\btheme\b.*\b(season|year|game)\b|\b(season|year|game)'?s?\b.*\btheme\b/, "This season's theme", "The 2026–27 season is called FIRST CANOPY. It's about nature, and how every living thing depends on the others. BIOBUZZ fits it with bees, pollen, flowers, and hives.", "ftc.html#games", "This season's game"],
    [/\b(strategy|strategies|game plan)\b/, "Planning a strategy", "Look at how many points each action gives and how long it takes your robot. Do the best ones over and over, and practice until they never fail. Then add what earns ranking points. Try it in the score calculator, and plan with your partner before each match.", "calculator.html", "Score calculator"],
    [/\b(need|have|must|required)\b.*\bportfolio\b/, "Do you need a portfolio?", "You can play matches without one. Judges need it for the Inspire, Think, and Control awards, and it helps with the rest. It can have a cover page and up to 15 pages.", "calculator.html#portfolio", "Portfolio check"],
    [/\b(what|things)\b.*\b(in|include|put|go(es)?)\b.*\bportfolio\b/, "What goes in a portfolio", "Show how you designed the robot, what you tested and changed, and what you learned. Add your code and sensors, your outreach, and your team's plans. Use pictures, numbers, and short sentences. Our Portfolio check compares yours to every award.", "calculator.html#portfolio", "Portfolio check"],
    // Just talking
    [/^(i'?m|i am|so) (so |really )?bored\b|\bwhat (should|can|do) i (play|do)( now| first| next)?\s*[?.!]*$/, "Something to do", "Try the arcade! Surge Dash and Overclock are quick to learn, and Gridlock is good if you like puzzles. Or take the subteam quiz to see which job on a robotics team fits you.", "arcade.html", "Arcade"],
    // This site
    [/\bleader ?boards?\b|\b(high|top) scores? (list|table)\b/, "Leaderboards", "There isn't a public one, because the site has no accounts. Your best scores are saved on your device. To compare with friends, play an online match or try the weekly challenge.", "arcade.html", "Arcade"],
    [/\b(hardest|easiest|best|most fun|favou?rite)\b.*\b(arcade )?games?\b|\bwhich game\b.*\b(hard\w*|eas\w*|best|first)\b/, "Picking a game", "It depends on what you like! For quick reactions, try Overclock or Surge Dash. For puzzles, try Gridlock or Echo. For trivia, try Kilovolt. Every game has five difficulty levels, from Super Easy to Extreme.", "arcade.html", "Arcade"],
    [/\b(pause|unpause)\b.*\bgames?\b|\bhow (do|can) i pause\b/, "Pausing a game", "Press P or Esc, or use the pause button above the game. On a controller, press Start. Online matches and Kilovolt keep going, so everyone stays together.", "arcade.html", "Arcade"],
    [/\bgames?\b.*\b(loud|quiet|sound|volume|music|noise|mute)\b|\b(mute|turn (off|down|up))\b.*\b(sound|volume|music|noise)s?\b/, "Game sound", "Use the speaker button above any game to mute it. The gear button next to it has a volume slider.", "arcade.html", "Arcade"],
    [/^(?!.*\bcode\b).*\b(report|found|find|there'?s|is) a? ?(bug|glitch|problem|mistake|typo|error)\b.*\b(site|website|page|game|here|this|you|report)?\b|\b(site|website|page|game)\b.*\b(broken|not working|doesn'?t work|bug|glitch\w*)\b/, "Reporting a problem", "Thanks for helping! Send us a message on the Contact page. Say which page it's on, what you did, and what happened. Reloading the page fixes most small problems.", "contact.html", "Contact page"],
    [/\b(share|send)\b.*\b(my |our )?code\b/, "Sharing your code", "In the Code Lab, press Share link above your code. Anyone who opens the link sees that code. Nothing is uploaded, because the code is inside the link itself.", "codelab.html", "Code Lab"],
    [/\b(clear|delete|erase|remove|reset)\b.*\b(scout\w*|sheets?|my data|saved data)\b/, "Deleting scouting data", "In Scouting sheets, every saved sheet has a Delete button. To clear everything this site saved, open your browser's settings and delete the site data for this page. That also erases your trophies and game progress, and it can't be undone.", "calculator.html#sheets", "Scouting sheets"],
  ];
  /** "What's 12 * 7?" and "30 cm in inches", since both come up while building. Returns null for anything else. */
  const UNITS = { in: [0.0254, "L", "inches"], inch: "in", inches: "in", ft: [0.3048, "L", "feet"], foot: "ft", feet: "ft", yd: [0.9144, "L", "yd"], yard: "yd", yards: "yd", mm: [0.001, "L", "mm"], millimeter: "mm", millimeters: "mm", cm: [0.01, "L", "cm"], centimeter: "cm", centimeters: "cm", m: [1, "L", "m"], meter: "m", meters: "m", metre: "m", metres: "m",
    lb: [0.45359237, "W", "lb"], lbs: "lb", pound: "lb", pounds: "lb", oz: [0.028349523125, "W", "oz"], ounce: "oz", ounces: "oz", kg: [1, "W", "kg"], kilogram: "kg", kilograms: "kg", kilo: "kg", kilos: "kg", g: [0.001, "W", "g"], gram: "g", grams: "g",
    degree: [Math.PI / 180, "A", "degrees"], degrees: "degree", deg: "degree", radian: [1, "A", "radians"], radians: "radian", rad: "radian" };
  const unit = (w) => { const v = Object.hasOwn(UNITS, w) ? UNITS[w] : null; return typeof v === "string" ? UNITS[v] : v; };
  const tidy = (n) => (Math.abs(n) >= 1e15 || (n && Math.abs(n) < 1e-6) ? n.toPrecision(6) : (+n.toFixed(Math.abs(n) >= 100 ? 2 : 4)).toLocaleString("en-US", { maximumFractionDigits: 6 }));
  function mathAnswer(q) {
    const t = q.toLowerCase().replace(/[?=!]+\s*$/, "").replace(/(\d),(?=\d{3}\b)/g, "$1").trim(), N = "(-?\\d*\\.?\\d+)", bot = [["calculator.html#robot", "Robot calculators"]];
    const c = t.match(new RegExp(`^(?:what(?:'s| is)|convert|how (?:much|long|many) is)?\\s*${N}\\s*([a-z]+)\\s+(?:in|to|into|as)\\s+([a-z]+)$`)), h = t.match(new RegExp(`^how many ([a-z]+) (?:are |is )?(?:there )?(?:in|are in|is) (?:an? )?${N}?\\s*([a-z]+)$`));
    const [n, from, to] = c ? [+c[1], unit(c[2]), unit(c[3])] : h ? [h[2] ? +h[2] : 1, unit(h[3]), unit(h[1])] : [];
    if (from && to && from[1] === to[1]) return A(`<p>${esc(tidy(n))} ${from[2]} is <b>${esc(tidy((n * from[0]) / to[0]))} ${to[2]}</b>.</p>`, { src: bot });
    const e = t.replace(/^(what(?:'?s| is)|calculate|how much is|solve)\s+/, "").replace(/\btimes\b|\bmultiplied by\b|×/g, "*").replace(/([\d)]\s*)x(?=\s*[\d(.])/g, "$1*").replace(/\bdivided by\b|÷/g, "/").replace(/\bplus\b/g, "+").replace(/\bminus\b|–/g, "-").replace(/\s+/g, "");
    if (e.length > 60 || !/^[\d.+\-*/()^]+$/.test(e) || !/\d[)]*[+\-*/^][(]*-?[\d.]/.test(e) || (e === t.replace(/\s+/g, "") && /^\d{4}-\d{2,4}$/.test(e))) return null; // "2026-27" is a season
    let i = 0; const next = (ch) => (e[i] === ch ? (i++, true) : false);
    const atom = () => { if (next("-")) return -power(); if (next("(")) { const v = sum(); if (!next(")")) throw 0; return v; } const m = /^\d*\.?\d+/.exec(e.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const power = () => { const b = atom(); return next("^") ? b ** power() : b; };
    const times = () => { let v = power(); for (;;) { if (next("*")) v *= power(); else if (next("/")) v /= power(); else return v; } };
    const sum = () => { let v = times(); for (;;) { if (next("+")) v += times(); else if (next("-")) v -= times(); else return v; } };
    try { const v = sum(); if (i !== e.length) return null; return A(Number.isFinite(v) ? `<p>That's <b>${esc(tidy(v))}</b>.</p>` : "<p>You can't divide by zero, so that one has no answer.</p>", { src: bot }); } catch { return null; }
  }
  function siteAnswer(q, D) {
    const ql = q.toLowerCase(), sum = mathAnswer(q); if (sum) return sum;
    if (/\b(give|take|start|want|show|do|get|have|begin) (me |us |a |the |on |your )*((site|website|quick|guided|page|full) )*tour\b|^(the |a |site |website |page |guided )*tour( please)?[!.? ]*$|\btour (of )?(the|this|your) (whole |entire )?(site|website|page)\b|\bshow me around\b|\bwalk me around\b|\b(walk me through|guide me (through|around)|how do i use) (this|the|your) (site|website|page)\b/.test(ql))
      return A(`<p>I'd love to show you around! Pick a tour and I'll point things out as we go. Use Next and Back to move, or Esc to stop.</p>${tourOffer()}`);
    if (/\b(turn|switch) (on|off|the|your|voice)\b.*\b(voice|speech|sound)\b|\b(turn|switch) (the |your )?voice\b|\bvoice (mode|version|input)\b|\b(can|do|could) you (talk|speak|read (it |this |that |your answers? )?(aloud|out loud))\b|\b(talk|speak) to (me|you)\b|\buse (the |my )?(mic|microphone)\b/.test(ql))
      return A(canSpeak ? `<p>Voice is ${voiceOn ? "on" : "off"} right now. Use the speaker button at the top of this chat to turn it ${voiceOn ? "off" : "on"}. When it's on, I read my answers out loud${Recog ? ", and a microphone button lets you ask out loud too" : ""}.</p>` : "<p>I can read answers out loud in most browsers, but this one doesn't support it.</p>");
    if (/\bportfolios?\b/.test(ql)) {
      const a201 = "Rule A201, 2026–27 Competition Manual", src = [["calculator.html#portfolio", "Portfolio check"]], named = /\b(20(1\d|2[0-5])|last (year|season)|decode|into the deep|centerstage|powerplay|freight|ultimate goal|skystone|rover|relic)\b/.test(ql);
      const say = (t) => A(`<p>${t}</p><p class="ai-dim">${a201}</p>`, { src, chips: ["What is the Think Award?", "How do I check my portfolio?"] });
      if (!named) {
        if (/\b(check|checker|review|grade|feedback|improve|ready)\b/.test(ql)) return A("<p>Use our <b>Portfolio check</b>. Drop in your portfolio as a PDF and it checks the official format rules and every award's criteria, then lists what to fix first. The PDF is read on your device and never uploaded. There's a sample report if you just want a look.</p>", { src, chips: ["How many pages can a portfolio be?", "What is the Think Award?"] });
        if (/\b(ai|chatgpt|gemini|claude)\b/.test(ql)) return say("Yes, teams may use AI to help write a portfolio, as long as they respect intellectual property and <b>credit it in a footnote or endnote</b>, like \"Portfolio created by Team XXXXX and ChatGPT\".");
        if (/\bnumber\b/.test(ql) && /\b(team|every|each|cover)\b/.test(ql)) return say("Your team number must be on the <b>cover page</b>. It isn't required on every page, though a small footer is handy if printed pages get separated.");
        if (/\b(how (many|long)|pages?|length|limit|cover)\b/.test(ql)) return say("A portfolio can have <b>1 cover page plus up to 15 content pages</b>. The cover doesn't count toward the 15, and judges don't score it. They won't read anything past the 15.");
        if (/\b(font|text size|paper|page size|file size|mb|links?|videos?|qr|names?)\b/.test(ql)) return say("Use US Letter or A4 pages, keep digital files under 15 MB, and avoid text under 10 pt. Judges won't open links or videos. For student privacy, use only first names and last initials.");
      }
    }
    const aw = ql.match(/\b(inspire|think|connect|reach|sustain|innovate|control|design) award/) || ql.match(/\baward.*\b(inspire|sustain|innovate)\b/);
    if (aw && (!/\b(we|our|us|steel surge|won|win|did)\b/.test(ql) || /^how (do|can|to)\b/.test(ql))) { const [n, t, sec] = AWARD_INFO[aw[1]]; return A(`<p><b>${n} Award</b></p><p>${t}</p><p class="ai-dim">Section ${sec}, 2026–27 Competition Manual</p>`, { src: [["ftc.html#awards", "All awards"], ["calculator.html#portfolio", "Portfolio check"]] }); }
    if (/\bmotivate award\b/.test(ql)) return A("<p>The Motivate Award isn't in the 2026–27 manual. This season, the <b>Reach Award</b> honors teams that bring new people into FIRST, and the <b>Sustain Award</b> honors teams built to last.</p>", { src: [["ftc.html#awards", "All awards"]] });
    if (/\bdean'?s list\b/.test(ql)) return A("<p>The 2026–27 manual lists the <b>FIRST Leadership Award</b> for outstanding students. Dean's List was the student award in earlier seasons.</p>", { src: [["ftc.html#awards", "All awards"]] });
    const ours = D?.content?.mentors || [], f = [...EVERYDAY, ...FEATURES].find(([re, t]) => re.test(ql) && !(t === "Our mentors" && ours.length)), o = D?.content?.outreach;
    if (f) return A(`<p><b>${f[1]}</b></p><p>${esc(f[2].replace("{outreach}", o?.hours ? `So far that's ${o.hours} ${o.label || "hours"}. ` : ""))}</p>`, { src: [[f[3], f[4]]] });
    return null;
  }

  function smallTalk(q) {
    const ql = q.toLowerCase().trim();
    if (/^(hi|hey|hello|yo|sup|howdy|hiya|hola|bonjour|good (morning|afternoon|evening))\b[!. ]*$/.test(ql)) return A("<p>Hi! I'm Steel AI. ⚡ Ask me about Steel Surge, FTC, this year's game, point values, or the arcade.</p>");
    if (/\b(thank|thanks|thx|ty)\b/.test(ql)) return A("<p>Anytime! Surge Ahead. ⚡</p>");
    if (/^(what|whats|what's) ?(is |day |the |date |time |today|it|'s)*\s*[?]*$/.test(ql) && /\b(day|date|time|today)\b/.test(ql)) return A(`<p>It's <b>${esc(new Date().toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }))}</b> on your device.</p>`);
    if (/\bwho (made|built|created|coded|programmed|designed) you\b/.test(ql)) return A("<p>Steel Surge, FTC team 27254, put me on this site to answer questions about the team and FTC. I look things up in our pages and the official game manuals, right in your browser.</p>", { chips: ["What can you do?", "Who is on the team?"] });
    if (/\b(who|what) are you\b|\bare you (an? )?(ai|bot|robot|real|human|chatgpt)\b|\bwhat can you do\b|\bhelp\b$/.test(ql)) return A("<p>I'm <b>Steel AI</b>, Steel Surge's site assistant. I run right in your browser and answer from our site's data: the team, every FTC game since 2017–18, point values and ranking points, our results, the arcade, and trophies. I can also give you a tour of the site and read my answers out loud.</p><p>I'm not a full chatbot, so for official rulings, check the game manual.</p>", { chips: ["What's this year's game?", "How did Steel Surge do this season?", "How many points is a HIVE TIP?"] });
    if (/\bjoke|funny|make me laugh\b/.test(ql)) return A(`<p>${JOKES[Math.floor(Math.random() * JOKES.length)]}</p>`, { chips: ["Tell me another joke"] });
    if (/^(bye|goodbye|good ?night|see (you|ya)( later)?|later|cya|ok|okay|k|cool|nice|great|awesome|yes|yeah|yep|no|nope|got it|good|sure|alright|lol|haha|wow)[!. ]*$/.test(ql)) return A(/bye|night|see|later|cya/.test(ql) ? "<p>See you later! Surge Ahead. ⚡</p>" : "<p>OK! Ask me anything else about Steel Surge, FTC, or this site.</p>", { chips: ["What's this year's game?", "What can you do?"] });
    if (/\b(i (love|like) you|you'?re (great|cool|awesome|smart|the best|amazing)|good (job|bot))\b/.test(ql)) return A("<p>Thanks! That made my circuits warm. ⚡</p>");
    if (/\b(you suck|you'?re (bad|dumb|stupid|useless|wrong|terrible)|(that'?s|that is) (wrong|not right|incorrect)|i hate you|bad bot|wrong answer)\b/.test(ql)) return A(`<p>Sorry about that. I only know this site and FTC, and I don't always read a question the right way. Try asking in a different way, or tell the team what I got wrong on the ${link(u("contact.html"), "Contact page")}.</p>`);
    if (/\b(weather|president|homework|essay|poem|news|stocks?|bitcoin|movie|recipe|football|basketball|celebrity)\b/.test(ql) && !/\b(ftc|robot|team|sponsor|steel surge)\b/.test(ql)) return A("<p>I can't help with that one. I only know about Steel Surge, FTC, and this site. Here are some things I'm good at:</p>", { chips: ["What's this year's game?", "How do I start coding?", "Tell me a joke"] });
    if (/\b(phone number|(home )?address|(e-?mail|phone( number)?|address|age|birthday) of|how old (is|are)|(your|my) phone number|'s (e-?mail|phone|number|address|age|birthday))\b/.test(ql) && !/\b(team|steel surge|you|your|robot|ftc|first)\b.*\b(number|e-?mail|address)\b/.test(ql)) return A(`<p>I don't share personal details about anyone on the team. You can reach us through the ${link(u("contact.html"), "Contact page")}.</p>`);
    if (/\b(tell me|say|know) (something|anything) (interesting|cool|fun|random)\b|\bfun fact\b/.test(ql)) { const g = SS().GAMES || []; return A(`<p>Here's one: an FTC match has 4 robots on a field only 12 feet wide, and it's over in under 3 minutes. We've also got ${g.length} games in our arcade that you can play without internet.</p>`, { chips: ["Tell me a joke", "How many FTC games are there?"] }); }
    if (/\b(best team|are you good|is steel surge good)\b/.test(ql)) return A("<p>I might be a little biased, but Steel Surge is my favorite team. ⚡ See for yourself:</p>", { chips: ["How did Steel Surge do this season?"] });
    return null;
  }

  /** Edit distance with an early exit once it passes `max`. */
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
      if (low > max) return max + 1; prev = cur;
    }
    return prev[b.length];
  }
  /** "artifcats in decod" → "artifacts in decode". Only unknown words of 5+ letters are touched. */
  async function correct(D, q) {
    const m = await loadManual(curSeason());
    const idx = [D.index, m?.index].filter(Boolean);
    const known = (t) => idx.some((x) => t in x.df);
    const starts = (w) => idx.some((x) => Object.values(x.surf).some((s) => s.length >= 5 && w.startsWith(s))); // "schoolers" is fine: it starts with "school"
    const fixes = [];
    const out = q.replace(/[A-Za-z]{5,}/g, (w) => {
      const lw = w.toLowerCase(), t = terms(lw)[0];
      if (!t || STOP.has(lw) || known(t) || starts(lw) || D.seasons.some((s) => s.name.toLowerCase().replace(/ /g, "") === lw)) return w;
      const max = lw.length >= 8 ? 2 : 1; let best = null;
      for (const x of idx) for (const [v, n] of Object.entries(x.surf)) {
        const d = lev(lw, x.surf[v], max); if (d > max) continue;
        const score = d * 1000 - (x.df[v] || 0);
        if (!best || score < best.score) best = { word: x.surf[v], score };
      }
      if (!best) return w;
      fixes.push(best.word); return best.word;
    });
    return { q: out, fixed: fixes.length > 0 };
  }

  /** Everyday wording for this season's rules, which often use different words. Checked in order. */
  const RULES_2026 = [
    [/\b(when|how (early|soon|late))\b.*\bflowers?\b/, "G410"],
    [/\b(block|pin|trap|hold)(s|ning|ping|ing|ned|ped|ed)?\b.*\b(robots?|opponents?|team)\b|\b(play(ing)? |is |are |about )?defen[sc]e\b/, "G421"],
    [/\bwhere\b.*\brobots?\b.*\bstart|\bstarting (position|location|spot|place)\b/, "G304"],
    [/\brobots?\b.*\b(reach|extend|extension|expand|expansion|get bigger|grow)\b|\b(expansion|extension) limit\b/, "R105"],
    [/\bhow (much|heavy)\b.*\brobots?\b.*\b(weigh|be)\b|\b(weight|heaviest)\b.*\brobots?\b|\brobots?\b.*\bweigh(t|s)?\b/, "R104"],
    [/\b(tip|flip|knock)(s|ping|ing)? (over )?(an?|the|another|other|opposing)\b.*\brobots?\b/, "G420"],
    [/\brobots?\b.*\b(contact|touch|hit|ram|bump|crash into|push)(ing|es)?\b.*\b(each other|another robot|other robots?|opponents?|opposing)\b/, "G419"],
    [/\bhow many\b.*\b(pollen|nectar|scoring elements?|game (pieces?|elements?)|balls?)\b.*\b(hold|carry|control|have|possess|at once|at a time)\b/, "G407"],
    [/\b(touch|fix|move|pick up)\b.*\brobot\b.*\b(during|in) auto/, "G401"],
    [/\b(what|which|kinds?|types?)\b.*\bmotors?\b.*\b(legal|allowed|can (we|i|you) use)\b/, "R501"],
    [/\b(what|which|kinds?|types?)\b.*\bservos?\b.*\b(legal|allowed|can (we|i|you) use)\b/, "R502"],
    [/\b(what|which|how many|kinds?|types?)\b.*\bbatter(y|ies)\b.*\b(legal|allowed|can|have|use)\b/, "R601"],
    [/\b(pneumatics?|solenoids?|electromagnets?|relays?)\b/, "R506"],
    [/\b(web ?cams?|cameras?|limelight|vision)\b.*\b(legal|allowed|can (we|i|you)|which|what)\b|\b(what|which|can (we|i|you) use)\b.*\b(web ?cams?|cameras?|limelight)\b/, "R708"],
    [/\bwire (gauge|size|thickness)\b|\bhow thick\b.*\bwires?\b/, "R609"],
    [/\blasers?\b/, "R710"],
    [/\b(late|miss|don'?t show up|no[- ]show)\b.*\bmatch\b/, "G203"],
  ];
  /** Game words that only belong to one season, so "how many artifacts…" is about DECODE. */
  const GAME_WORDS = [[2026, /\b(pollen|nectar|hives?|flowers?|pollinator)\b/], [2025, /\b(artifacts?|motifs?|obelisk)\b/], [2024, /\b(specimens?|submersible)\b/], [2023, /\b(pixels?|backdrop|backstage|team prop)\b/], [2022, /\b(cones?|junctions?)\b/], [2021, /\b(ducks?|carousel|freight)\b/], [2020, /\b(wobble goals?|power ?shots?)\b/], [2019, /\bskystones?\b/], [2018, /\b(minerals?|lander)\b/], [2017, /\b(glyphs?|cryptobox(es)?|relics?|jewels?)\b/]];
  const wordSeason = (ql) => GAME_WORDS.find(([, re]) => re.test(ql))?.[0];

  /** "Where are the pit tools?", "how do I open the score calculator?": straight to that page. */
  function pageAnswer(q) {
    const m = q.toLowerCase().replace(/[?!.]+\s*$/, "").match(/^(?:how (?:do|can) (?:i|we|you) (?:use|get to|go to|find|open|see|start)|where (?:is|are|do i find|can i find|can i see|can we find)|(?:can you |could you |please )?(?:show me|open|take me to|go to|bring me to|find))(?: the| your| a| my)? (.+)$/); if (!m) return null;
    const want = [...new Set(terms(m[1]))].filter((w) => !["page", "tool", "site", "website", "section", "tab", "screen", "match"].includes(w)); if (!want.length) return null;
    const hit = PAGES.map((p) => { const t = new Set(terms(p[0])), all = new Set(terms(`${p[0]} ${p[3]}`)); return { p, s: want.every((w) => all.has(w)) ? 1 + want.filter((w) => t.has(w)).length * 2 - t.size * 0.1 : 0 }; }).sort((a, b) => b.s - a.s)[0];
    return hit?.s > 0.3 ? A(`<p><b>${esc(hit.p[0])}</b></p><p>${esc(hit.p[1])}</p>`, { src: [[hit.p[2], `Open ${hit.p[0].replace(/^Which .*/, "the quiz")}`]] }) : null;
  }

  /** "What is pollen?", "what's a hive": a game piece or field part, newest season first. */
  function pieceAnswer(D, q) {
    const m = q.toLowerCase().replace(/[?!.]+\s*$/, "").match(/^(?:what(?:'?s| is| are)|define|explain|describe) (?:an? |the )?([a-z ]{3,30})$/), key = (t) => t.toLowerCase().replace(/ies\b/g, "y").replace(/s\b/g, ""); if (!m) return null;
    const want = key(m[1].trim());
    for (const s of [...D.seasons].sort((a, b) => b.year - a.year)) {
      const e = (s.elements || []).find((x) => { const n = key(x.name); return n === want || n.split(" and ").includes(want) || (want.length >= 4 && !want.includes(" ") && n.split(" ")[0] === want); });
      if (e) { ctx.season = s.year; return A(`<p><b>${esc(e.name)}</b> <span class="ai-dim">${esc(s.name)} (${label(s.year)})</span></p><p>${esc(e.detail)}</p>`, { src: [["ftc.html#games", "All FTC games"]], chips: [`How do you score in ${s.name}?`] }); }
    }
    return null;
  }

  async function answer(raw) {
    const D = await loadData();
    // Exact matches first, so a real word is never "corrected" into a different one
    const sure = siteAnswer(raw, D) || smallTalk(raw) || (!findSeason(D, raw) && wordAnswer(D, raw)); if (sure) return sure;
    const { q, fixed } = await correct(D, raw);
    const a = await answerCore(D, q);
    if (fixed && !a.miss) a.html = `<p class="ai-dim">I read that as "${esc(q)}".</p>` + a.html;
    return a;
  }

  async function answerCore(D, q) {
    const ql = q.toLowerCase();
    const site = siteAnswer(q, D); if (site) return site;
    const st = smallTalk(q); if (st) return st;
    const named = findSeason(D, q);
    if (/\b(where|when|what)\b.*\b(your |the |our )?next (competition|event|tournament|meet|qualifier)\b/.test(ql)) { const r = await resultsAnswer(D, q); if (r) return r; }
    const word = !named && (wordAnswer(D, q) || pieceAnswer(D, q) || pageAnswer(q)); if (word) return word;
    if (!named && /\bhow (long|many (seconds|minutes))\b.*\b(auto|auton|autonomous|tele-?op)\b|\b(auto|autonomous|tele-?op)\b.*\b(how long|length)\b/.test(ql)) return A(/\btele-?op\b/.test(ql) ? "<p>TeleOp, when drivers control the robots, lasts <b>2 minutes</b>.</p>" : "<p>Autonomous is the first <b>30 seconds</b> of a match. Then there are 8 seconds for drivers to pick up their controllers before TeleOp starts.</p>", { src: [["ftc.html#match", "How a match works"]], chips: ["When does the endgame start?"] });
    if (!named && /\bwhen\b.*\b(kick ?off|(new|next) (game|season|ftc season))\b/.test(ql)) return A(`<p>FIRST reveals each new FTC game at kickoff, in <b>early September</b>. The season then runs through the winter, with championships in the spring.</p>`, { src: [["ftc.html#season", "How a season works"]] });
    if (!named && /\bhow (do|does) (the )?(playoffs?|elimination\w*|brackets?)\b/.test(ql)) { const b = BASICS.find((x) => x[0] === "Playoffs"); return A(`<p><b>Playoffs</b></p><p>${esc(b[1])}</p>`, { src: [["calculator.html#day-playoffs", "See the bracket"]] }); }
    const year = named || wordSeason(ql) || ctx.season || curSeason();
    if (named) ctx.season = named;
    const rulesy = /\b(allowed|legal|illegal|can (we|i|a robot|robots|you|teams?|drivers?|the (coach|driver|human player))|is it ok|rules?|manual|what happens if|penalt(y|ies) for|disqualif\w*|yellow card|red card|inspection|inspector|sizing|starting (size|configuration)|weight|batter(y|ies)|motors?|servos?|cameras?|legal parts?|drive team|human player|coach|g\d{3}|r\d{3})\b/.test(ql);
    const rid = await ruleIdAnswer(q, year, named); if (rid) return rid;
    // Everyday wording for rules that use different words (2026 rule numbers)
    if (/\b(how many|(what|which) number of|limit)\b.*\b(hold|carry|control|have|possess|at once|at a time)\b/.test(ql) && !/\b(motors?|servos?|batter\w*|drivers?|teams?|students?|players?)\b/.test(ql)) {
      const m = await loadManual(year), d = m?.docs.find((x) => /^<?G/.test(x.r || "") && /\b(more than|limit\w*|at a time|up to)\b/i.test(x.t) && /control/i.test(`${x.t} ${x.x.slice(0, 200)}`)); if (d) { ctx.season = year; return manualAnswer(m, d, q); }
    }
    if (year === 2026) {
      const alias = RULES_2026.find(([re]) => re.test(ql))?.[1];
      const al = alias && await ruleIdAnswer(alias, year, named); if (al) return al;
    }

    // Results and team facts first: they are about us, not a game
    const aboutUs = /\b(we|our|us|you|your|steel surge|the team|27254)\b/.test(ql);
    if ((/\b(how did|how('d| are| is) (we|you|steel surge|the team) (do|doing)|record|results?|rank(ed)? at|next (event|competition|match)|upcoming)\b/.test(ql) || (aboutUs && !/\bhow (do|does|can) (you|we|i|a team|teams) win\b/.test(ql) && /\b(win|won|wins|awards?|compete|competition|events?)\b/.test(ql))) && !/\b(rank(ing)? points?|rp)\b/.test(ql) && !/\b(worth|points? (for|is)|how many points)\b/.test(ql)) {
      const r = await resultsAnswer(D, q); if (r) return r;
    }
    if (/\b(walk me through|explain|what happens (in|during)) (a|an|the) (ftc )?match\b/.test(ql) || /\bhow long (is|are|does) (a |an |the |each )?(ftc )?match/.test(ql) || /\bmatch (length|time)\b/.test(ql)) {
      const b = BASICS.find((x) => x[0] === "How a match works");
      return A(`<p><b>${esc(b[0])}</b></p><p>${esc(b[1])}</p><p>That's 2 minutes and 38 seconds in all, including the 8-second transition.</p>`, { src: [["ftc.html", "FTC page"]] });
    }
    const mem = memberAnswer(D, q); if (mem) return mem;
    const tm = teamAnswer(D, q); if (tm) return tm;
    const tr = trophyAnswer(D, q); if (tr) return tr;

    if (named && /\b(last|previous) (year|season)'?s game\b/.test(ql)) { const s = seasonAnswer(D, named); if (s) return s; }

    // A brand-new game has its manual before it has our calculator: point to the official table instead of an older game's points
    const fresh = !D.calc.some((c) => c.year === year) && D.manuals.find((g) => g.year === year);
    if (fresh && !rulesy && /\b(points?|pts|worth|scor(e|es|ing)|value|ranking points?|rps?)\b/.test(ql)) {
      const m = await loadManual(year), pv = m?.docs.find((d) => !d.r && /point values/i.test(d.t));
      if (pv) { ctx.season = year; return A(`<p><b>${esc(fresh.name)}</b> is brand new, so our score calculator for it isn't ready yet. Every point value and ranking point is in the official table on <b>page ${pv.p}</b> of the manual.</p>`, { src: [[`${(m.sources[pv.m] || m.sources[0]).url}#page=${pv.p}`, `Open the manual at page ${pv.p}`, 1]] }); }
    }

    // Points, fouls, ranking points
    if (!rulesy && /\b(points?|pts|worth|scor(e|es|ing)|how much|value|fouls?|penalt\w*|ranking points?|rp|rps|bonus)\b/.test(ql)) {
      let p = pointsAnswer(D, q, year), py = year;
      if (!p && !named) for (const y of D.calc.map((c) => c.year).filter((y) => y !== year)) { p = pointsAnswer(D, q, y); if (p) { py = y; break; } }
      if (p) { ctx.season = py; return p; }
    }
    if (named && /\b(how (do|does|can) (you|i|we|teams?|robots?) score|scoring|ways to score)\b/.test(ql)) {
      const s = D.seasons.find((x) => x.year === named);
      if (s?.scoring) return A(`<p>Main ways to score in <b>${esc(s.name)}</b>:</p><ul>${s.scoring.map(([a, b]) => `<li><b>${esc(a)}</b>: ${esc(b)}</li>`).join("")}</ul>`, { src: [[`calculator.html?season=${named}`, `${s.name} score calculator`]], chips: [`What are the ranking points in ${s.name}?`, `What happens in auto in ${s.name}?`] });
    }
    let man = await manualSearch(q, year);
    // A question with a word that appears nowhere in the manual isn't about the rules ("who won the super bowl")
    if (man && !rulesy && [...new Set(terms(q))].some((w) => /^[a-z]{4,}$/.test(w) && !GENERIC.has(w) && !man.m.index.df[w] && !D.index.df[w])) man = null;
    if (man && !rulesy && man.hits[0].cov < 0.99) man = null; // a rule that only shares a word or two isn't an answer
    const manualReply = () => {
      const top = man.hits[0], others = man.hits.slice(1).filter((h) => h.s > top.s * 0.6 && h.d !== top.d);
      const a = manualAnswer(man.m, top.d, q, others.map((h) => h.d));
      if (!named) a.html = `<p class="ai-dim">From the ${esc(man.m.name)} (${label(year)}) manual. Name a season to search a different one.</p>` + a.html;
      const prev = D.seasons.find((s) => s.year === year - 1);
      if (!named && prev) a.chips = [...(a.chips || []).slice(0, 2), `${q.replace(/[?.!\s]+$/, "")} in ${prev.name}?`];
      ctx.season = year; return a;
    };
    // ...unless a built-in answer covers the whole question better than any rule does
    const kbFull = (() => { const want = [...new Set(terms(q))].filter((w) => !GENERIC.has(w) && w !== "robot"); return search(D, q, 3).some((h) => h.d.kind === "ftc" && !h.d.tags.includes("@manual") && want.every((w) => new Set(terms(`${h.d.title} ${h.d.tags} ${h.d.text}`)).has(w))); })();
    if (rulesy && man && man.hits[0].s >= 4 && !(kbFull && man.hits[0].cov < 1)) return manualReply();

    // Season overview / periods
    if (!named && /\bhow (long|many (seconds|minutes))\b.*\bend ?game\b|\bwhen\b.*\bend ?game\b.*\b(start|begin)|\bend ?game (length|start)/.test(ql)) {
      const s = D.seasons.find((x) => x.year === calSeason()) || D.seasons[0];
      if (s?.endgame) return A(`<p>In <b>${esc(s.name)}</b>, the endgame is the last <b>${s.endgame} seconds</b> of TeleOp. It's different in some games, so name a season to check another one.</p>`, { src: [["ftc.html#match", "How a match works"]], chips: [`What happens in the ${s.name} endgame?`] });
    }
    const part = /\b(auto|autonomous|auton)\b/.test(ql) ? "auto" : /\b(tele-?op|driver[- ]controlled)\b/.test(ql) ? "teleop" : /\bend ?game\b|\blast (30 seconds|60 seconds|minute|\d+ seconds)\b/.test(ql) ? "endgame" : null;
    if (named && (part || /\b(what|about|explain|overview|summary|describe|how do you play|how does|rules?)\b/.test(ql) || terms(q).length <= 2)) {
      const qt = terms(q).filter((w) => !terms(D.seasons.find((s) => s.year === named)?.name || "").includes(w) && !GENERIC.has(w) && !/^\d+$/.test(w) && !["what", "explain", "overview", "summary", "describe", "play", "rule", "autonomous", "teleop", "endgame"].includes(w));
      if (!qt.length || part) { const s = seasonAnswer(D, named, part); if (s) return s; }
    }
    if (!named && /\b(this|current|new) (year'?s? )?(game|season)\b|\bthis year'?s game\b|\bwhat game\b/.test(ql)) { ctx.season = curSeason(); return seasonAnswer(D, curSeason(), part); }
    if (!named && part && (ctx.season || part === "endgame")) return seasonAnswer(D, ctx.season || curSeason(), part);

    const ar = !named && !rulesy && arcadeAnswer(D, q); if (ar) return ar;

    // Everything else: search the knowledge base
    const sq = named ? q : (ctx.season && /\b(it|that|they|this)\b/.test(ql) ? `${q} ${D.seasons.find((s) => s.year === ctx.season)?.name || ""}` : q);
    let hits = search(D, sq, 8);
    if (rulesy) hits = hits.filter((h) => h.d.kind === "season" || h.d.kind === "ftc");
    if (named) { const nm = D.seasons.find((s) => s.year === named)?.name; const pref = hits.filter((h) => h.d.kind !== "season" || h.d.title.startsWith(nm)); if (pref.length) hits = pref; }
    const want = [...new Set(terms(sq))].filter((w) => !GENERIC.has(w));
    hits = hits.filter((h) => { if (!want.length) return true; const have = new Set(terms(`${h.d.title} ${h.d.tags} ${h.d.text}`)); const c = want.filter((w) => have.has(w)).length / want.length; return c >= (want.length <= 2 ? 0.99 : 0.5); });
    const best = hits[0];
    if (man && man.hits[0].s >= 5 && best && best.d.tags.includes("@manual")) return manualReply();
    const definition = !rulesy && /^(what|what's|whats) (is|are)\b/.test(ql);
    if (man && man.hits[0].s >= 6 && (!best || (!definition && (best.s < 4 || man.hits[0].s > best.s * 1.6)))) return manualReply();
    if (!best || best.s < 2.2) {
      if (man && man.hits[0].s >= 4) return manualReply();
      return A(`<p>I'm not sure about that one yet. ${rulesy ? `For rule questions, the official ${link(MANUALS, "Competition Manual", true)} and the ${link(QA, "FTC Q&A forum", true)} have the final word.` : `You can email the team at ${link("mailto:" + (D.content?.team.email || ""), D.content?.team.email || "our team email")} and a real person will answer.`}</p><p>Here are some things I know well:</p>`, { chips: ["What's this year's game?", "How does an FTC match work?", "How can I join the team?", "What games are in the arcade?"], miss: true });
    }
    const d = best.d;
    const others = hits.slice(1).filter((h) => h.s > best.s * 0.55 && h.d.title !== d.title).slice(0, 2);
    const src = [[d.href, d.href.startsWith("http") ? "Official source" : (PAGES.find((p) => p[2] === d.href.split("?")[0].split("#")[0])?.[0] || "Read more"), d.href.startsWith("http")]];
    let html = `<p><b>${esc(d.title)}</b></p><p>${esc(d.text)}</p>`;
    if (rulesy) html += `<p class="ai-note">Rules can be tricky, so check the exact wording in the ${link(MANUALS, "official manual", true)} before a match.</p>`;
    if (d.kind === "season") { const y = D.seasons.find((s) => d.title.startsWith(s.name))?.year; if (y) ctx.season = y; }
    return A(html, { src, chips: others.map((h) => `Tell me about ${h.d.title.replace(/ \(arcade game\)$/, "").replace(/^Trophy: /, "the trophy ")}`) });
  }

  /* ---------------- Widget ---------------- */
  const BOLT = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4 13.5h6.5L9 22l10-12.5h-6.6L13.5 2Z"/></svg>';
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
  const SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path class="ai-wave" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/><path class="ai-mute" d="m16 9 5 6m0-6-5 6"/></svg>';
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const MAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>';
  const START = ["Give me a tour of the site", "What's this year's game?", "How many points is a HIVE TIP?", "How big can a robot be?", "Who is our lead driver?", "How did Steel Surge do this season?", "How can I join the team?"];

  let root, log, input, open = false, busy = false, history = [];
  const save = () => { try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(history.slice(-40))); } catch {} };

  function build() {
    root = document.createElement("div"); root.className = "ai"; root.innerHTML = `
      <button class="ai-fab" type="button" aria-label="Ask Steel AI" aria-expanded="false" aria-controls="ai-panel">${BOLT}<span>Ask Steel AI</span></button>
      <section class="ai-panel" id="ai-panel" role="dialog" aria-label="Steel AI assistant" hidden>
        <div class="ai-head">
          <span class="ai-avatar">${BOLT}</span>
          <div><b>Steel AI</b><small>Answers from our site and FTC game data</small></div>
          <button class="ai-icon" type="button" data-ai="tour" title="Take a site tour" aria-label="Take a site tour">${MAP}</button>
          ${canSpeak ? `<button class="ai-icon ai-voice" type="button" data-ai="voice" aria-pressed="false">${SPEAKER}</button>` : ""}
          <button class="ai-icon" type="button" data-ai="reset" title="New chat" aria-label="Start a new chat">${RESET}</button>
          <button class="ai-icon" type="button" data-ai="close" title="Close" aria-label="Close Steel AI">${X}</button>
        </div>
        <div class="ai-log" aria-live="polite"></div>
        <form class="ai-form">
          <input type="text" maxlength="300" autocomplete="off" placeholder="Ask about the team, FTC, or a game…" aria-label="Your question">
          <button class="ai-mic" type="button" aria-label="Ask out loud" title="Ask out loud" hidden>${MIC}</button>
          <button class="ai-send" type="submit" aria-label="Send">${SEND}</button>
        </form>
        <p class="ai-foot">Steel AI can make mistakes. For official rulings, see the ${link(MANUALS, "game manual", true)}.</p>
      </section>`;
    document.body.append(root);
    log = root.querySelector(".ai-log"); input = root.querySelector("input");
    root.querySelector(".ai-fab").addEventListener("click", () => toggle(!open));
    root.querySelector('[data-ai="close"]').addEventListener("click", () => toggle(false));
    root.querySelector('[data-ai="reset"]').addEventListener("click", () => { hush(); history = []; ctx.season = null; save(); log.innerHTML = ""; welcome(); input.focus(); });
    root.querySelector('[data-ai="tour"]').addEventListener("click", () => { render({ role: "bot", html: `<p>Want me to show you around? I can walk you through every page, or just this one.</p>${tourOffer()}` }).classList.add("in"); });
    if (canSpeak) { root.querySelector('[data-ai="voice"]').addEventListener("click", () => setVoice(!voiceOn)); setVoice(voiceOn, { announce: false }); }
    root.querySelector(".ai-mic").addEventListener("click", () => (listening ? stopListening() : startListening()));
    root.querySelector(".ai-form").addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
    input.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowUp" || input.value) return;
      const last = [...history].reverse().find((m) => m.role === "user"); if (!last) return;
      e.preventDefault(); input.value = last.text; input.setSelectionRange(input.value.length, input.value.length);
    });
    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-ai-ask]"); if (!t) return;
      e.preventDefault(); toggle(true); if (t.dataset.aiAsk) ask(t.dataset.aiAsk);
    });
    log.addEventListener("click", (e) => { const b = e.target.closest(".ai-chip"); if (!b) return; if (b.dataset.tour) startTour(b.dataset.tour); else ask(b.dataset.q); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && open) { toggle(false); root.querySelector(".ai-fab").focus(); } });
    try { history = JSON.parse(sessionStorage.getItem(CHAT_KEY)) || []; } catch { history = []; }
  }

  function toggle(v) {
    open = v; const p = root.querySelector(".ai-panel"), fab = root.querySelector(".ai-fab");
    p.hidden = !v; fab.setAttribute("aria-expanded", String(v)); root.classList.toggle("open", v);
    document.documentElement.classList.toggle("ai-open", v);
    if (!v) { hush(); stopListening(); }
    if (v) {
      if (!log.childElementCount) { if (history.length) history.forEach((m) => render(m, false)); else welcome(); }
      loadData(); setTimeout(() => input.focus(), 60); log.scrollTop = log.scrollHeight;
    }
  }

  function welcome() {
    render({ role: "bot", html: "<p>Hi, I'm <b>Steel AI</b> ⚡ I know about Steel Surge, every FTC game since 2017–18 (including the official game manuals), point values, our results, and the arcade. New here? I can give you a tour. What would you like to know?</p>", chips: START }, false);
  }

  function render(m, keep = true) {
    const el = document.createElement("div"); el.className = `ai-msg ${m.role}`;
    if (m.role === "user") el.textContent = m.text;
    else {
      el.innerHTML = m.html
        + (m.src?.length ? `<div class="ai-src">${m.src.map(([h, t, ext]) => `<a href="${esc(/^https?:/.test(h) ? h : u(h))}"${ext || /^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ""}>${esc(t)} →</a>`).join("")}</div>` : "")
        + (m.chips?.length ? `<div class="ai-chips">${m.chips.map((c) => `<button type="button" class="ai-chip" data-q="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : "");
    }
    log.append(el); log.scrollTop = log.scrollHeight;
    if (keep) { history.push(m); save(); }
    return el;
  }

  async function ask(text) {
    const q = String(text || "").trim(); if (!q || busy) return;
    busy = true; input.value = "";
    log.querySelectorAll(".ai-chips").forEach((c) => c.remove());
    render({ role: "user", text: q });
    const dots = document.createElement("div"); dots.className = "ai-msg bot ai-typing"; dots.innerHTML = "<i></i><i></i><i></i>"; dots.setAttribute("role", "img"); dots.setAttribute("aria-label", "Steel AI is thinking"); log.append(dots); log.scrollTop = log.scrollHeight;
    let a; const t0 = performance.now();
    try { a = await answer(q); } catch (err) { console.error("[Steel AI]", err); a = A("<p>Something went wrong on my end. Try asking again in a moment.</p>"); }
    await new Promise((r) => setTimeout(r, Math.max(0, 450 - (performance.now() - t0))));
    dots.remove();
    render({ role: "bot", ...a }).classList.add("in");
    speak(a.html);
    busy = false; input.focus();
    SS().trophy?.("curious");
  }

  /* ---------------- Voice mode: read answers aloud, and talk instead of typing ---------------- */
  const VOICE_KEY = "ss-ai-voice";
  const canSpeak = "speechSynthesis" in window && typeof SpeechSynthesisUtterance === "function";
  const Recog = window.SpeechRecognition || window.webkitSpeechRecognition;
  let voiceOn = false, recog = null, listening = false;
  try { voiceOn = canSpeak && localStorage.getItem(VOICE_KEY) === "1"; } catch {}

  /** Turns an answer's HTML into something that sounds natural when read aloud. */
  function speechText(html) {
    const d = document.createElement("div"); d.innerHTML = html;
    d.querySelectorAll(".ai-dim, .ai-note, .ai-src, .ai-chips, button, script, style").forEach((x) => x.remove());
    d.querySelectorAll("li").forEach((li) => li.append(". "));
    d.querySelectorAll("h3, h4, .ai-h, br").forEach((h) => (h.tagName === "BR" ? h.replaceWith(". ") : h.append(". ")));
    d.querySelectorAll("p").forEach((p) => { if (!/[.!?:]\s*$/.test(p.textContent)) p.append(". "); });
    d.querySelectorAll("p, h3, h4, div").forEach((p) => p.append(" "));
    let t = d.textContent.replace(/[⚡→←↑↓•·]/g, " ").replace(/\b(\d+)\s?–\s?(\d+)\b/g, "$1 to $2").replace(/\s+/g, " ").replace(/\s+([.,!?])/g, "$1").replace(/([.!?:])(\s*\.)+/g, "$1").trim();
    if (t.length > 650) { const cut = t.lastIndexOf(". ", 620); t = `${t.slice(0, cut > 200 ? cut + 1 : 620)} The rest is on screen.`; }
    return t;
  }
  function pickVoice() {
    const vs = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
    return vs.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) || vs.find((v) => /google us english|samantha|aria|jenny|guy/i.test(v.name)) || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
  }
  function speak(htmlOrText, { html = true } = {}) {
    if (!voiceOn || !canSpeak) return;
    const text = html ? speechText(htmlOrText) : String(htmlOrText);
    if (!text) return;
    speechSynthesis.cancel();
    const say = new SpeechSynthesisUtterance(text), v = pickVoice();
    if (v) say.voice = v; say.lang = v?.lang || "en-US"; say.rate = 1.03; say.pitch = 1;
    say.onstart = () => root?.classList.add("speaking"); say.onend = say.onerror = () => root?.classList.remove("speaking");
    speechSynthesis.speak(say);
  }
  const hush = () => { if (canSpeak) speechSynthesis.cancel(); root?.classList.remove("speaking"); };

  function setVoice(on, { announce = true } = {}) {
    if (!canSpeak || !root) return;
    voiceOn = !!on;
    try { localStorage.setItem(VOICE_KEY, voiceOn ? "1" : "0"); } catch {}
    const b = root.querySelector('[data-ai="voice"]');
    b.setAttribute("aria-pressed", String(voiceOn)); b.classList.toggle("on", voiceOn);
    b.title = voiceOn ? "Voice on (click to turn off)" : "Voice off (click to hear answers read aloud)";
    b.setAttribute("aria-label", voiceOn ? "Turn voice off" : "Turn voice on");
    root.querySelector(".ai-mic").hidden = !(voiceOn && Recog);
    if (!voiceOn) { hush(); stopListening(); }
    if (announce) {
      const msg = voiceOn
        ? `<p>🔊 <b>Voice is on.</b> I'll read my answers out loud.${Recog ? " Tap the microphone to ask out loud instead of typing. Your browser turns your speech into text." : " This browser can't listen, so type your questions and I'll answer out loud."}</p>`
        : "<p>🔇 <b>Voice is off.</b> I'll stay quiet from now on.</p>";
      render({ role: "bot", html: msg }).classList.add("in");
      if (voiceOn) speak(Recog ? "Voice is on. I'll read my answers out loud. Tap the microphone to ask out loud." : "Voice is on. I'll read my answers out loud.", { html: false });
    }
  }

  function startListening() {
    if (!Recog || listening) return;
    hush();
    try {
      recog = new Recog(); recog.lang = "en-US"; recog.interimResults = true; recog.maxAlternatives = 1; recog.continuous = false;
      let final = "";
      recog.onresult = (e) => {
        let interim = ""; final = "";
        for (const r of e.results) (r.isFinal ? (final += r[0].transcript) : (interim += r[0].transcript));
        input.value = (final || interim).trim();
      };
      recog.onerror = (e) => {
        stopListening();
        const why = e.error === "not-allowed" || e.error === "service-not-allowed" ? "I need permission to use your microphone. You can allow it in your browser's site settings, or just type." : e.error === "no-speech" ? "I didn't hear anything. Tap the microphone and try again." : "Voice input isn't working right now. You can type instead.";
        render({ role: "bot", html: `<p>${why}</p>` }).classList.add("in");
      };
      recog.onend = () => { const q = input.value.trim(); stopListening(); if (final && q) ask(q); };
      recog.start(); listening = true;
      const m = root.querySelector(".ai-mic"); m.classList.add("listening"); m.setAttribute("aria-label", "Stop listening");
      input.placeholder = "Listening… ask your question";
    } catch { stopListening(); }
  }
  function stopListening() {
    if (recog) { try { recog.onend = null; recog.abort(); } catch {} recog = null; }
    listening = false;
    const m = root?.querySelector(".ai-mic"); if (m) { m.classList.remove("listening"); m.setAttribute("aria-label", "Ask out loud"); }
    if (input) input.placeholder = "Ask about the team, FTC, or a game…";
  }

  /* ---------------- Site tour: Steel AI walks visitors around the site ---------------- */
  const TOUR_KEY = "ss-ai-tour";
  // [page, selectors (first visible one wins), title, text]
  const TOUR = [
    ["index.html", null, "Welcome to Steel Surge!", "I'm Steel AI. Let's take a quick walk around the site. Use Next to keep going, or End tour any time. The tour picks up where you left off as we move between pages."],
    ["index.html", ["#site-header .nav", "#site-header .menu-btn"], "Getting around", "This menu takes you to every part of the site. On a phone, it's tucked behind the menu button."],
    ["index.html", ["#site-header .find-btn", "#site-header .menu-btn"], "Find anything", "Looking for something specific? Use search (or press Ctrl+K) and type a page, a match tool, or a game. On a phone, it's at the top of the menu."],
    ["index.html", ["#home-season-wrap", "#home-season"], "This season", "Here's this year's FTC game and how Steel Surge is doing at our events. It updates as the season goes on."],
    ["index.html", ["#home-games"], "The arcade", "Fifteen original robotics games you can play right here. More on those in a minute."],
    ["team.html", [".page-hero"], "Meet the team", "The Team page introduces our students and their roles, plus the values that guide us."],
    ["team.html", ["#calendar"], "Team calendar", "Upcoming meetings, events, and competitions. You can add them to your own calendar."],
    ["team.html", ["#milestones"], "Our story", "Milestones and awards from our first season to today."],
    ["ftc.html", ["#what", ".page-hero"], "What is FTC?", "New to FIRST Tech Challenge? This page explains how it all works, from kickoff in September to championships in the spring."],
    ["ftc.html", ["#games"], "Every FTC game, in 3D", "Pick any season since 2017 to read how its game worked, spin around a 3D model of its field, and take a quiz."],
    ["ftc.html", ["#match"], "How a match works", "A quick guide to the 30-second autonomous period, the 2-minute driver period, and how alliances score."],
    ["ftc.html", ["#explore"], "Teams and events", "Look up any FTC team in the world, or find events coming up this season."],
    ["ftc.html", ["#rules"], "Rule finder", "Wondering if something is allowed? Search the official manual for any game since 2017."],
    ["calculator.html", ["[role=tablist][aria-label='Match tools']"], "Match tools", "Tools for competition day: a score calculator, a match timer with a practice log, an event day page, event scouting, scouting sheets, a portfolio checker, and robot math calculators."],
    ["calculator.html", ["#mt-tab-sheet"], "Scouting sheets", "A scouting sheet for every game since 2017. Count what a robot does, draw its autonomous path, and change the questions to fit your team."],
    ["calculator.html", ["#calc-periods", "#calc-select"], "Score calculator", "Tap in what happened in a match and it adds up the points for any FTC game since 2017. Save practice runs to track how your robot improves."],
    ["codelab.html", ["#codelab"], "Code Lab", "Free FTC programming practice: fix bugs in real robot code, write methods that get checked by tests, and drive a simulated robot. There are CAD and outreach lessons too."],
    ["arcade.html", ["#weekly-challenge"], "Weekly challenge", "A new arcade challenge every week. Beat it to earn a trophy."],
    ["arcade.html", ["#arcade-games"], "The arcade", "Every game has five difficulty levels and its own trophies. They work with a keyboard, touch, or a game controller, and every one lets you play online with friends."],
    ["trophies.html", ["#trophy-case"], "Trophies", "Earn trophies by exploring the site and playing games. Your progress is saved in this browser."],
    ["media.html", ["#media-video", ".page-hero"], "Media", "Videos, photos, and team updates from our build season and events."],
    ["sponsors.html", ["#tiers", "#pitch"], "Sponsors", "Our sponsors keep us running. Here's how sponsorship works and what each tier includes."],
    ["contact.html", ["#contact-form"], "Get in touch", "Want to join, sponsor, mentor, or invite us to an event? Send a message here and it goes straight to the team email."],
    ["contact.html", [".ai-fab"], "That's the tour!", "Any time you have a question about the team, FTC rules, point values, or the arcade, just ask me here. Thanks for visiting Steel Surge!"],
  ];
  const here = () => { const f = location.pathname.split("/").pop(); return f && f.endsWith(".html") ? f : "index.html"; };
  let tourEl = null, tourIdx = -1, tourMode = "site", tourSteps = TOUR, tourTarget = null, tourRaf = 0;
  const tourSave = () => { try { sessionStorage.setItem(TOUR_KEY, JSON.stringify({ i: tourIdx, mode: tourMode, page: tourMode === "page" ? here() : null })); } catch {} };

  /** Starts a tour. mode "site" visits every page; "page" covers only this page. */
  function startTour(mode = "site") {
    tourMode = mode;
    tourSteps = mode === "page" ? TOUR.filter((s) => s[0] === here() && s[1]) : TOUR;
    if (!tourSteps.length) { toggle(true); render({ role: "bot", html: "<p>I don't have a tour for this page yet, but the full site tour covers everything.</p>", chips: [] }).classList.add("in"); return; }
    toggle(false);
    tourIdx = 0; // a full tour always starts on the home page
    goStep(tourIdx);
  }
  function endTour() {
    try { sessionStorage.removeItem(TOUR_KEY); } catch {}
    cancelAnimationFrame(tourRaf); tourEl?.remove(); tourEl = null; tourIdx = -1; tourTarget = null; hush();
    removeEventListener("keydown", tourKeys, true); removeEventListener("wheel", onTourScroll); removeEventListener("touchmove", onTourScroll);
    tourTimers.forEach(clearTimeout);
  }
  function goStep(i) {
    if (i < 0) return;
    if (i >= tourSteps.length) return endTour();
    tourIdx = i; tourSave();
    const [page] = tourSteps[i];
    if (page !== here()) { location.href = u(page); return; }
    showStep();
  }
  function findTarget(sels) {
    for (const s of sels || []) {
      const el = document.querySelector(s);
      if (el && el.getClientRects().length && el.offsetWidth > 0 && getComputedStyle(el).visibility !== "hidden") return el;
    }
    return null;
  }
  let tourTimers = [], tourMoved = false;
  const onTourScroll = () => { tourMoved = true; };
  const fixedEl = (el) => !!el.closest("#site-header, .ai-fab, .ai");
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight * .6 && r.bottom > innerHeight * .25; };
  /** Short targets sit in the middle of the screen; tall ones start just under the header. */
  function bringIntoView(smooth) {
    if (!tourTarget || fixedEl(tourTarget)) return;
    const r = tourTarget.getBoundingClientRect(), head = (document.getElementById("site-header")?.getBoundingClientRect().height || 64) + 16;
    const room = innerHeight - head, y = r.height > room * .6 ? r.top - head : r.top - head - (room - r.height) / 2;
    scrollTo({ top: Math.max(0, scrollY + y), behavior: smooth ? "smooth" : "instant" });
  }
  function showStep() {
    const [, sels, title, text] = tourSteps[tourIdx];
    if (!tourEl) {
      tourEl = document.createElement("div"); tourEl.className = "ai-tour";
      tourEl.innerHTML = `<div class="ai-tour-spot" aria-hidden="true"></div>
        <section class="ai-tour-card" role="dialog" aria-modal="false" aria-labelledby="ai-tour-title">
          <div class="ai-tour-top"><span class="ai-avatar">${BOLT}</span><span class="ai-tour-count"></span>
            <button class="ai-icon" type="button" data-tour-act="end" aria-label="End tour" title="End tour">${X}</button></div>
          <h3 id="ai-tour-title"></h3><p></p>
          <div class="ai-tour-btns"><button class="btn sm ghost" type="button" data-tour-act="back">Back</button><button class="btn sm primary" type="button" data-tour-act="next">Next</button></div>
        </section>`;
      document.body.append(tourEl);
      tourEl.addEventListener("click", (e) => {
        const a = e.target.closest("[data-tour-act]")?.dataset.tourAct;
        if (a === "end") endTour(); else if (a === "next") goStep(tourIdx + 1); else if (a === "back") goStep(tourIdx - 1);
      });
      addEventListener("keydown", tourKeys, true);
      addEventListener("wheel", onTourScroll, { passive: true }); addEventListener("touchmove", onTourScroll, { passive: true });
      const follow = () => { place(); tourRaf = requestAnimationFrame(follow); }; tourRaf = requestAnimationFrame(follow);
    }
    const card = tourEl.querySelector(".ai-tour-card");
    const n = tourSteps.length, last = tourIdx === n - 1, nextStep = tourSteps[tourIdx + 1];
    card.querySelector(".ai-tour-count").textContent = `Tour · ${tourIdx + 1} of ${n}`;
    card.querySelector("h3").textContent = title; card.querySelector("p").textContent = text;
    const nb = card.querySelector('[data-tour-act="next"]');
    nb.textContent = last ? "Finish" : nextStep[0] !== here() ? `Next: ${(PAGES.find((p) => p[2] === nextStep[0])?.[0] || "next page").replace(/ page$/, "")} →` : "Next";
    card.querySelector('[data-tour-act="back"]').hidden = tourIdx === 0;
    tourTarget = findTarget(sels);
    tourEl.classList.toggle("no-target", !tourTarget);
    bringIntoView(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    // Pages load content late, which can move the target or make it appear. Check again until the visitor scrolls.
    tourTimers.forEach(clearTimeout); tourMoved = false;
    tourTimers = [800, 1600, 2800].map((ms) => setTimeout(() => {
      if (!tourEl || tourMoved) return;
      const t = findTarget(sels);
      if (t !== tourTarget) { tourTarget = t; tourEl.classList.toggle("no-target", !t); bringIntoView(false); place(); return; }
      if (t && !inView(t)) { bringIntoView(false); place(); }
    }, ms));
    place(); card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    setTimeout(() => nb.focus({ preventScroll: true }), 50);
    speak(`${title}. ${text}`, { html: false });
  }
  // The larger text sizes zoom the page body, so screen positions have to be scaled back for the tour's own layout
  const textZoom = () => parseFloat(getComputedStyle(document.body).zoom) || 1;
  function place() {
    if (!tourEl) return;
    const spot = tourEl.querySelector(".ai-tour-spot"), card = tourEl.querySelector(".ai-tour-card");
    const k = textZoom(), vw = document.documentElement.clientWidth / k, vh = innerHeight / k;
    card.style.maxWidth = `${vw - 24}px`;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    if (!tourTarget || !tourTarget.isConnected) { spot.style.cssText = "opacity:0"; card.style.left = `${(vw - cw) / 2}px`; card.style.top = `${Math.max(16, (vh - ch) / 2)}px`; return; }
    const b = tourTarget.getBoundingClientRect(), r = { top: b.top / k, left: b.left / k, width: b.width / k, height: b.height / k }, pad = 8;
    const top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad), w = Math.min(vw - 8, r.width + pad * 2), h = Math.min(vh - 8 - top, r.height + pad * 2);
    spot.style.cssText = `opacity:1;top:${top}px;left:${left}px;width:${w}px;height:${Math.max(24, h)}px`;
    // Card goes below the target if there's room, else above, else pinned to the bottom of the screen
    let y = top + h + 12; if (y + ch > vh - 12) y = top - ch - 12; if (y < 12 || y + ch > vh - 12) y = vh - ch - 12;
    const x = Math.min(Math.max(12, left + w / 2 - cw / 2), vw - cw - 12);
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  }
  function tourKeys(e) {
    if (!tourEl) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endTour(); }
    else if (e.key === "ArrowRight" && !e.target.closest?.("input, textarea, select")) { e.preventDefault(); goStep(tourIdx + 1); }
    else if (e.key === "ArrowLeft" && !e.target.closest?.("input, textarea, select")) { e.preventDefault(); goStep(tourIdx - 1); }
  }
  function resumeTour() {
    let st = null; try { st = JSON.parse(sessionStorage.getItem(TOUR_KEY)); } catch {}
    if (!st || typeof st.i !== "number") return;
    tourMode = st.mode === "page" ? "page" : "site";
    if (tourMode === "page" && st.page !== here()) { endTour(); return; }
    tourSteps = tourMode === "page" ? TOUR.filter((s) => s[0] === here() && s[1]) : TOUR;
    const s = tourSteps[st.i]; if (!s || s[0] !== here()) { endTour(); return; }
    tourIdx = st.i; setTimeout(showStep, 450); // let the page's own content load first
  }
  const tourOffer = () => `<div class="ai-chips"><button type="button" class="ai-chip" data-tour="site">Tour the whole site</button><button type="button" class="ai-chip" data-tour="page">Tour this page</button></div>`;

  window.SteelAI = { tour: (m) => startTour(m), voice: (on) => setVoice(on, { announce: false }), ask: (q) => { if (!open) toggle(true); return ask(q); }, answer, open: () => toggle(true), forget: () => { ctx.season = null; }, searchManual: (q, y) => manualSearch(q, y || curSeason()) };
  const start = async () => {
    // Stay hidden when the team switches Steel AI off or the site is in maintenance mode.
    try { const c = await SS().loadContent?.(); if (c && SS().siteOff?.(c, "steelAI")) return; } catch {}
    build(); resumeTour(); if (/[?&]tour=(site|page)/.test(location.search)) startTour(location.search.match(/[?&]tour=(site|page)/)[1]); if (/[?&]ask=/.test(location.search)) { const q = new URLSearchParams(location.search).get("ask"); toggle(true); if (q) ask(q); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
