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
    ["Event day", "The Match tools page has an Event day screen for competitions. It shows your next match and how long until it, who you're with and against and what your scouts wrote about them, the rest of your matches, and a pre-match checklist you can edit and reset for each match.", "calculator.html#day", "event day competition tournament next match schedule checklist pre-match pit queue list"],
    ["Scouting sheets", "The Match tools page has a scouting sheet for every FTC game since 2017–18. Count what one robot does in a match and it adds up the points, with a match clock, a cycle timer, and a place to draw its autonomous path. You can add your own questions, pick a quick or in-depth sheet, combine scouts' sheets with QR codes, download a spreadsheet, or print paper copies. Your sheets also build a pick list with sliders for what matters to you, a plan for each match with a guess at who wins, and a check that finds mistakes and teams nobody has watched. It works on laptops, tablets, and phones, even with no Wi-Fi.", "calculator.html#sheets", "pick list match plan strategy partner scouting sheet sheets scoutsheet form paper print printable pit match customize custom question qr csv spreadsheet cycle timer tablet laptop"],
    ["Autonomous path planner", "The path planner in Match tools lets you draw an autonomous on the field map of any game since 2017–18. Add stops to score, pick up, or wait, and play it back to see if it fits in 30 seconds. Type in your robot's size and speed, and it warns you if the robot would hit the wall, something on the field, or your partner. You can also flip it for the other alliance, save a picture, or copy starter code for Pedro Pathing or Road Runner.", "calculator.html#planner", "autonomous auto path planner sketch draw drawing route plan roadrunner road runner pedro pathing collision crash hit partner map"],
    ["Rule finder", "The rule finder on the FTC page searches the official manual for any game since 2017–18. Type a rule number, like G301, or a topic, like robot size.", "ftc.html#rules", "rule finder search lookup look up manual rules"],
    ["Team and event lookup", "On the FTC page, you can look up any FTC team's results by name or number and find upcoming events, live from FTCScout.", "ftc.html#explore", "lookup look up find search other team teams number event events near upcoming"],
    ["FTC game quiz", "Every season on the FTC page has a short quiz on its point values, field, and rules. You can also put two games side by side to compare them.", "ftc.html#games", "quiz test trivia questions compare comparison games practice"],
    ["CAD and outreach lessons", "The Code Lab's Start here tab has three tracks: Coding, CAD, and Outreach. The CAD track covers Onshape (free for students), sketching and extruding, assemblies with the FTC parts library, and designing for 3D printing. The Outreach track covers planning robot demos, explaining FTC, safety at events, and logging outreach.", "codelab.html#learn", "cad onshape design 3d printing print outreach demo demos lessons learn training trainings"],
    ["Which subteam are you?", "The Team page has a 12-question personality quiz. It matches you with one of six types (The Builder, The Designer, The Coder, The Driver, The Connector, or The Storyteller) and the subteam that fits. Each result has a full profile: what you'd do, a typical build day, how you'd grow over the season, things to try on this site, and who you'd work best with. Share your link and a friend can take it and see how alike you are, or save your result as an image.", "team.html#quiz", "quiz personality subteam which fit join should i what role builder coder designer driver connector storyteller compare friend"],
    ["Robot calculators", "The Match tools page has ten robot calculators. Find a motor: say what your arm, lift, or drivetrain has to do, and it suggests motors and gears. Servo: whether a servo can hold your claw or arm. Battery: current for the whole robot and matches per charge. Belts and gears: how far apart to put the shafts. Auto timer: whether your autonomous fits in 30 seconds. Drivetrain: top speed, pushing force, and time to cross the field for any motor and gear ratio. Encoder ticks: ticks per inch or per degree for autonomous. Mecanum: see how the four wheels combine, with code to copy. Arm & lift: whether a motor can hold the load, plus a gravity feedforward (kG). Shooter: the flywheel speed that scores from a distance, a shooting table by tiles, spin-up time, and the setVelocity() number. You can save whole robots by name, compare them, and copy results for your engineering notebook.", "calculator.html#robot", "servo battery current amps fuse belt chain spacing motor finder robot calculator gear ratio motor rpm speed torque encoder ticks mecanum arm lift shooter flywheel launcher velocity physics math"],
    ["Code Lab", "The Code Lab is free FTC programming practice in your browser. Level 1, Debug it: find the bug in real FTC Java. Level 2, Write it: finish methods like a deadzone, mecanum math, or a P controller, checked by tests. Level 3, Drive it: program an autonomous with motors, encoders, the IMU, and a claw, then watch a simulated robot run it.", "codelab.html", "code lab coding programming practice java learn program code exercises autonomous simulator sim debug drills learn to code"],
    ["Score calculator", "Score a match for any FTC game since 2017–18. It counts every period, fouls, and bonus ranking points, for one alliance or both. \"What would it take?\" shows the quickest ways to win, reach a goal score, or earn a ranking point. You can share a scoresheet with a link.", "calculator.html", "calculator score calculate scoresheet tally count share"],
    ["Media page", "Our videos, photos, and team updates.", "media.html", "media video youtube photo picture"],
    ["Arcade", "Fifteen original robotics games, each with five difficulty levels and trophies to earn. Ten have online matches with friends.", "arcade.html", "arcade game play fun minigame"],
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
      const [content, seasons, calc, manuals] = await Promise.all([
        (SS().loadContent ? SS().loadContent() : fetch(u("content/content.json")).then((r) => r.json())).catch(() => null),
        fetch(u("content/seasons.json") + V).then((r) => r.json()).then((j) => j.seasons || []).catch(() => []),
        loadCalc(),
        fetch(u("content/manuals/index.json") + V).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      const D = { content, seasons, calc, manuals };
      newestGame = Math.max(...[...seasons, ...manuals].map((s) => s.year)); if (!isFinite(newestGame)) newestGame = Infinity;
      D.docs = buildDocs(D); D.index = buildIndex(D.docs);
      return D;
    })());
  }
  let ftcP;
  const loadResults = (c) => (ftcP ||= (SS().loadFTC ? SS().loadFTC(c.team.number, c.team.rookieYear).catch(() => null) : Promise.resolve(null)));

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
    add("Install the site as an app", "You can install this site like an app, and it works offline afterwards. On a computer or Android phone, use \"Install the app\" at the bottom of any page (or your browser's install button). On an iPhone or iPad, tap Share, then \"Add to Home Screen\". Long-press the app icon for quick links to scouting, the calculator, the arcade and the Code Lab.", "index.html", "install app download phone tablet home screen offline pwa internet wifi connection without signal", "site");
    add("Find anything on the site", "Press Ctrl+K (or /) on any page, or tap the search button at the top, then type what you're looking for: a page, a match tool, an arcade game, or a setting. Press Enter to go there.", "index.html", "search find look for where is shortcut ctrl k keyboard", "site");
    (SS().TROPHIES || []).filter((t) => !t.hidden).forEach((t) => add(`Trophy: ${t.name}`, `${t.desc || ""} It's a ${t.tier} trophy.`, "trophies.html", `trophy ${t.name} earn unlock`, "trophy"));
    if (c) {
      const T = c.team;
      // Answers the team wrote in the editor (Site → Steel AI answers) win over everything else.
      // Upcoming events (competitions from FTCScout are answered from live results elsewhere)
      const today = new Date().toISOString().slice(0, 10);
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
    if (/\b(join|sign ?up|be on the team|become a member|tryout|try out|recruit)/.test(ql)) return A(`<p>We'd love to have you! Fill out our ${T.joinFormUrl ? link(T.joinFormUrl, "interest form", true) : "interest form"}, or send us a message on the ${link(u("contact.html"), "Contact page")} and pick "Joining the team". We're students from the Unionville-Chadds Ford School District.</p>`, { src: [["contact.html", "Contact page"]] });
    if (/\b(sponsor|donat|fund|support (the|your|steel)|tier)/.test(ql)) {
      const tiers = (c.sponsorTiers || []).map((t) => `<li><b>${esc(t.name)}</b> ($${Number(t.amount).toLocaleString()}): ${esc(list(t.perks))}</li>`).join("");
      return A(`<p>${esc(c.sponsorPitch || "Sponsors keep our team building.")}</p>${tiers ? `<ul>${tiers}</ul>` : ""}<p>To sponsor us, send a message on the ${link(u("contact.html"), "Contact page")} and choose "Sponsorship".</p>`, { src: [["sponsors.html", "Sponsors page"]], chips: ["Who sponsors Steel Surge?"] });
    }
    if (/\b(who sponsors|our sponsors|your sponsors|sponsors are)/.test(ql)) return A(`<p>Our partners and sponsors: ${esc(list((c.sponsors || []).map((s) => s.name)))}. Thank you!</p>`, { src: [["sponsors.html", "Sponsors page"]] });
    if (/\b(contact|email|reach|message|get in touch)/.test(ql)) return A(`<p>Email the team at ${link("mailto:" + T.email, T.email)} or use the form on the ${link(u("contact.html"), "Contact page")}. Every message goes to the team account.</p>`);
    if (/\b(number|team #|what team)\b/.test(ql)) return A(`<p>We're FIRST Tech Challenge team <b>#${esc(T.number)}</b>, ${esc(T.name)}.</p>`, { src: [[`https://ftcscout.org/teams/${T.number}`, "Team 27254 on FTCScout", 1]] });
    if (/\b(where|located|location|from|school|district)\b/.test(ql)) return A(`<p>We're based in <b>${esc(T.location)}</b>. Our students come from ${esc(T.school)}.</p>`);
    if (/\b(founded|rookie|how old|first season)\b|\bwhen (did|was) (you|we|steel surge|the team)\b/.test(ql)) return A(`<p>Steel Surge was founded in 2024. Our rookie season was <b>${label(T.rookieYear)}</b> (INTO THE DEEP).</p>`, { src: [["team.html#milestones", "Our milestones"]] });
    if (/\b(motto|slogan|mascot)\b/.test(ql)) return A(`<p>Our motto is <b>"${esc(T.motto)}"</b>${T.mascot ? ` and our mascot is <b>${esc(T.mascot)}</b>` : ""}. ⚡</p>`);
    if (/\b(social|instagram|youtube|channel|video)/.test(ql)) return A(`<p>Find us here: ${(T.socials || []).map((s) => link(s.url, s.label, true)).join(" · ")}${T.instagram ? ` · ${link("https://instagram.com/" + T.instagram, "Instagram", true)}` : ""}. Our videos are also on the ${link(u("media.html"), "Media page")}.</p>`);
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
    [/\b(what|which|pick|choose|find|best|right)\b.*\bmotors?\b.*\b(arm|lift|slides?|drive ?train|wheels?|robot|use|need)\b/, "Motor finder", "Use Find a motor in Match tools (Robot calculators tab). Pick driving, an arm, or a lift, and type in the weight, size, and how fast you want it. It suggests motors and gears that can do it safely, best first, and you can open any of them in the full calculator.", "calculator.html#robot-motor", "Find a motor"],
    [/\bservos?\b.*\b(strong|torque|hold|lift|calculat\w*|enough)\b/, "Servo calculator", "Use the Servo calculator in Match tools (Robot calculators tab). Type in your arm's length and weight to see if the servo can hold it, how long it takes to turn, and what to put in setPosition().", "calculator.html#robot-servo", "Servo calculator"],
    [/\b(belts?|chains?|sprockets?|pulleys?|gears?|shafts?)\b.*\b(spac\w*|apart|distance|cent(er|re)|length)\b/, "Belts and gears calculator", "Use Belts and gears in Match tools (Robot calculators tab). Pick your belt, chain, or gear size and type in the teeth, and it tells you how far apart the shafts go and which belt length is closest.", "calculator.html#robot-belts", "Belts and gears"],
    [/\bcode ?lab\b/, "Code Lab", PAGES.find((p) => p[0] === "Code Lab")[1], "codelab.html", "Code Lab"],
    [/\b(multi ?player|online (play|match|game)s?|room code|co-?op|versus|play (online|against|together))\b|\bplay\b.{1,40}\bonline\b|\bplay\b.*\b(with|against) (my |a |some )?(friend|team ?mate|other (people|player)|someone|people)s?\b/, "Playing with friends", "Yes! All 15 arcade games have online matches. In Kilovolt, Overclock, Pit Crew, Signal Lost, Flywheel, Stack Up, Balance, Odometry, Merge Lab, and Surge Dash you go for the best score; in Gridlock, Echo, Autonomous, Wire Up, and Mecanum Rush everyone races through the same puzzles. Open one, choose Play with friends, and make a room. Your friends type its code on their own devices, up to eight players. You can pick a nickname and build a robot profile picture. There's no sign-up and no chat.", "arcade.html", "Open the arcade"],
    [/\bteam room\b|\b(share|sync|combine|connect)\b.*\b(scout\w*|sheets?|notes|checklist|phones)\b/, "Team room", "Open Match tools and press Start a room. Everyone else presses Join a room and types your 6-letter code. Sheets, notes, and the checklist then stay the same on every device. No internet? Use the QR codes under Share and print in Scouting sheets.", "calculator.html#sheets", "Team room"],
    [/\bscrimmages?\b|\bscore ?boards?\b/, "Scrimmage mode", "Open the Match timer in Match tools and turn on Scrimmage mode. You get the clock with red and blue scores on one screen. Start a team room, and helpers can add points from their phones.", "calculator.html#timer", "Match timer"],
    [/\bscout(ing)? ?(sheet|form|paper)s?\b|\b(sheet|form)s? (for|to) scout/, "Scouting sheets", "Match tools has match and pit sheets for every FTC game since 2017–18. Fill them in on a laptop, tablet, or phone, even with no Wi-Fi. Under Customize you can add, hide, rename, and reorder questions. Under Share and print you can combine scouts' sheets with QR codes, download a spreadsheet, or print paper copies.", "calculator.html#sheets", "Scouting sheets"],
    [/\b(draw|sketch|plan|map out)(ing)?\b.*\b(auto|auton|autonomous|path|route)s?\b|\b(auto|autonomous|path|route) (planner|sketch(er|ing)?|drawing)\b/, "Autonomous path planner", "Use the path planner in Match tools. Draw on the field map of any game since 2017–18, add stops to score, pick up, or wait, and play it back to see if it fits in 30 seconds. You can flip it for the other alliance, save a picture, or copy starter code for Road Runner.", "calculator.html#planner", "Path planner"],
    [/\brule (finder|search)\b|\b(search|look up|browse)\b.*\b(rules?|manuals?)\b/, "Rule finder", "Use the rule finder on our FTC page. Search the official manual for any game since 2017–18 by rule number or topic. You can also just ask me, like \"What is rule G301?\"", "ftc.html#rules", "Rule finder"],
    [/\b(start|learn|learning|begin) (to )?(cod(e|ing)|program(ming)?)\b/, "Learning to code", "Start with the Code Lab's \"Start here\" lessons, then try Level 1, where you find the bug in real FTC Java. It all runs in your browser, with nothing to install.", "codelab.html#learn", "Code Lab lessons"],
    [/\b(controller|gamepad)s?\b.*\b(arcade|games|play|website|site)\b|\b(arcade|website|site)\b.*\b(controller|gamepad)s?\b/, "Controllers in the arcade", "Yes! Plug in or pair a game controller and press any button. The D-pad or left stick moves, A is the main button, and Start pauses. Each game's page lists its buttons. Kilovolt is the exception, because you type your answers.", "arcade.html", "Arcade"],
  ];
  function siteAnswer(q) {
    const ql = q.toLowerCase();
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
    if (aw && !/\b(we|our|us|steel surge|won|win|did)\b/.test(ql)) { const [n, t, sec] = AWARD_INFO[aw[1]]; return A(`<p><b>${n} Award</b></p><p>${t}</p><p class="ai-dim">Section ${sec}, 2026–27 Competition Manual</p>`, { src: [["ftc.html#awards", "All awards"], ["calculator.html#portfolio", "Portfolio check"]] }); }
    if (/\bmotivate award\b/.test(ql)) return A("<p>The Motivate Award isn't in the 2026–27 manual. This season, the <b>Reach Award</b> honors teams that bring new people into FIRST, and the <b>Sustain Award</b> honors teams built to last.</p>", { src: [["ftc.html#awards", "All awards"]] });
    if (/\bdean'?s list\b/.test(ql)) return A("<p>The 2026–27 manual lists the <b>FIRST Leadership Award</b> for outstanding students. Dean's List was the student award in earlier seasons.</p>", { src: [["ftc.html#awards", "All awards"]] });
    const f = FEATURES.find(([re]) => re.test(ql)); if (f) return A(`<p><b>${f[1]}</b></p><p>${esc(f[2])}</p>`, { src: [[f[3], f[4]]] });
    return null;
  }

  function smallTalk(q) {
    const ql = q.toLowerCase().trim();
    if (/^(hi|hey|hello|yo|sup|howdy|hiya|good (morning|afternoon|evening))\b[!. ]*$/.test(ql)) return A("<p>Hi! I'm Steel AI. ⚡ Ask me about Steel Surge, FTC, this year's game, point values, or the arcade.</p>");
    if (/\b(thank|thanks|thx|ty)\b/.test(ql)) return A("<p>Anytime! Surge Ahead. ⚡</p>");
    if (/\b(who|what) are you\b|\bare you (an? )?(ai|bot|robot|real|human|chatgpt)\b|\bwhat can you do\b|\bhelp\b$/.test(ql)) return A("<p>I'm <b>Steel AI</b>, Steel Surge's site assistant. I run right in your browser and answer from our site's data: the team, every FTC game since 2017–18, point values and ranking points, our results, the arcade, and trophies. I can also give you a tour of the site and read my answers out loud.</p><p>I'm not a full chatbot, so for official rulings, check the game manual.</p>", { chips: ["What's this year's game?", "How did Steel Surge do this season?", "How many points is a HIVE TIP?"] });
    if (/\bjoke|funny|make me laugh\b/.test(ql)) return A(`<p>${JOKES[Math.floor(Math.random() * JOKES.length)]}</p>`, { chips: ["Tell me another joke"] });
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
    const fixes = [];
    const out = q.replace(/[A-Za-z]{5,}/g, (w) => {
      const lw = w.toLowerCase(), t = terms(lw)[0];
      if (!t || STOP.has(lw) || known(t) || D.seasons.some((s) => s.name.toLowerCase().replace(/ /g, "") === lw)) return w;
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

  async function answer(raw) {
    const D = await loadData();
    const { q, fixed } = await correct(D, raw);
    const a = await answerCore(D, q);
    if (fixed && !a.miss) a.html = `<p class="ai-dim">I read that as "${esc(q)}".</p>` + a.html;
    return a;
  }

  async function answerCore(D, q) {
    const ql = q.toLowerCase();
    const site = siteAnswer(q); if (site) return site;
    const st = smallTalk(q); if (st) return st;
    const named = findSeason(D, q);
    const year = named || ctx.season || curSeason();
    if (named) ctx.season = named;
    const rulesy = /\b(allowed|legal|illegal|can (we|i|a robot|robots|you|teams?|drivers?|the (coach|driver|human player))|is it ok|rules?|manual|what happens if|penalt(y|ies) for|disqualif\w*|yellow card|red card|inspection|inspector|sizing|starting (size|configuration)|weight|batter(y|ies)|motors?|servos?|cameras?|legal parts?|drive team|human player|coach|g\d{3}|r\d{3})\b/.test(ql);
    const rid = await ruleIdAnswer(q, year, named); if (rid) return rid;
    // Everyday wording for rules that use different words (2026 rule numbers)
    if (year === 2026) {
      const alias = /\b(when|how (early|soon|late))\b.*\bflowers?\b/.test(ql) ? "G410" : /\b(block|pin|trap|hold)(s|ning|ping|ing|ned|ped|ed)?\b.*\b(robots?|opponents?|team)\b/.test(ql) ? "G421" : null;
      const al = alias && await ruleIdAnswer(alias, year, named); if (al) return al;
    }

    // Results and team facts first: they are about us, not a game
    const aboutUs = /\b(we|our|us|you|your|steel surge|the team|27254)\b/.test(ql);
    if ((/\b(how did|how('d| are| is) (we|you|steel surge|the team) (do|doing)|record|results?|rank(ed)? at|next (event|competition|match)|upcoming)\b/.test(ql) || (aboutUs && /\b(win|won|wins|awards?|compete|competition|events?)\b/.test(ql))) && !/\b(rank(ing)? points?|rp)\b/.test(ql) && !/\b(worth|points? (for|is)|how many points)\b/.test(ql)) {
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
    const part = /\b(auto|autonomous|auton)\b/.test(ql) ? "auto" : /\b(tele-?op|driver[- ]controlled)\b/.test(ql) ? "teleop" : /\bend ?game\b/.test(ql) ? "endgame" : null;
    if (named && (part || /\b(what|about|explain|overview|summary|describe|how do you play|how does|rules?)\b/.test(ql) || terms(q).length <= 2)) {
      const qt = terms(q).filter((w) => !terms(D.seasons.find((s) => s.year === named)?.name || "").includes(w) && !GENERIC.has(w) && !/^\d+$/.test(w) && !["what", "explain", "overview", "summary", "describe", "play", "rule", "autonomous", "teleop", "endgame"].includes(w));
      if (!qt.length || part) { const s = seasonAnswer(D, named, part); if (s) return s; }
    }
    if (!named && /\b(this|current|new) (year'?s? )?(game|season)\b|\bthis year'?s game\b|\bwhat game\b/.test(ql)) { ctx.season = curSeason(); return seasonAnswer(D, curSeason(), part); }
    if (!named && part && ctx.season) return seasonAnswer(D, ctx.season, part);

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
        <header class="ai-head">
          <span class="ai-avatar">${BOLT}</span>
          <div><b>Steel AI</b><small>Answers from our site and FTC game data</small></div>
          <button class="ai-icon" type="button" data-ai="tour" title="Take a site tour" aria-label="Take a site tour">${MAP}</button>
          ${canSpeak ? `<button class="ai-icon ai-voice" type="button" data-ai="voice" aria-pressed="false">${SPEAKER}</button>` : ""}
          <button class="ai-icon" type="button" data-ai="reset" title="New chat" aria-label="Start a new chat">${RESET}</button>
          <button class="ai-icon" type="button" data-ai="close" title="Close" aria-label="Close Steel AI">${X}</button>
        </header>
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
    const dots = document.createElement("div"); dots.className = "ai-msg bot ai-typing"; dots.innerHTML = "<i></i><i></i><i></i>"; dots.setAttribute("aria-label", "Steel AI is thinking"); log.append(dots); log.scrollTop = log.scrollHeight;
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
