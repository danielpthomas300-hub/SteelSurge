/* ==========================================================================
   Steel Surge — engineering portfolio rules (used by portfolio.js, tested by
   tools/test_features.js). What judges look for in each award area, as
   evidence that can be found in a portfolio's text, and how it's scored.
   ========================================================================== */
(function (root) {
  "use strict";
  /* ---------------- What judges look for, as evidence we can find in text ----------------
     Each area lists signals: [label, regex, weight, tip when missing]. A signal found on
     2+ pages counts a little more (it shows depth, not a passing mention). */
  const R = (s) => new RegExp(s, "i");
  const AREAS = [
    { id: "eng", name: "Engineering process", award: "Think · Innovate", blurb: "How you got from the problem to the robot: requirements, ideas you compared, prototypes, tests, and what the data told you.",
      signals: [
        ["Goals or requirements", R("\\b(requirements?|constraints?|design goals?|objectives?|criteria)\\b"), 2, "State what each mechanism had to do (requirements and constraints) before showing the design."],
        ["Ideas compared", R("\\b(brainstorm\\w*|decision matrix|trade-?offs?|pros and cons|alternatives?|options? (we )?(considered|compared))\\b"), 3, "Show the options you considered and why you picked one, e.g. a decision matrix."],
        ["Prototypes", R("\\bprototyp\\w*"), 2, "Include early prototypes (even cardboard or wood) and what they taught you."],
        ["Iterations", R("\\b(iterat\\w*|version \\d|v\\d\\b|revision|redesign\\w*|second design|improved design)\\b"), 3, "Walk through at least one mechanism's versions: what changed between them and why."],
        ["Testing", R("\\b(test(s|ed|ing)?|trials?|experiment\\w*)\\b"), 2, "Describe how you tested designs, not just that you did."],
        ["Data and measurements", R("\\b(data|measur\\w*|results?|recorded|average|graph|chart)\\b"), 2, "Add real numbers: cycle times, success rates, before-and-after measurements."],
        ["Math and science", R("\\b(calculat\\w*|torque|gear ratio|velocity|acceleration|force|equation|formula|physics)\\b"), 2, "Show a calculation that drove a decision (gear ratio, torque, launch angle)."],
        ["Failures and lessons", R("\\b(fail\\w*|broke|didn'?t work|problem we|lessons? learned|we learned|mistake)\\b"), 3, "Judges like honest failures: what broke, what you learned, what you changed."],
      ],
      ask: ["Walk us through how you designed your intake.", "What would you change if you started over?", "Which test changed your design the most?"] },
    { id: "design", name: "Robot design and innovation", award: "Innovate · Design", blurb: "What's clever, reliable, or well built about the robot, and how you designed and made it.",
      signals: [
        ["Mechanisms explained", R("\\b(intake|drivetrain|drive ?train|lift|slides?|arm|claw|gripper|launcher|shooter|turret|outtake)\\b"), 2, "Give each major mechanism its own short section: what it does and how."],
        ["Something unique", R("\\b(unique|innovat\\w*|novel|creative|custom|first of its kind|nobody else)\\b"), 3, "Point out what's different about your solution and why it's better."],
        ["CAD", R("\\b(CAD|onshape|fusion ?360|solidworks|inventor|render\\w*|3d model)\\b"), 2, "Include CAD views or renders with labels."],
        ["Manufacturing", R("\\b(3d[- ]?print\\w*|machin\\w*|laser[- ]?cut\\w*|CNC|fabricat\\w*|lathe|mill)\\b"), 2, "Explain how parts were made and why that method."],
        ["Reliability and weight", R("\\b(reliab\\w*|robust|durab\\w*|weight|lighter|center of (mass|gravity)|wire management|cable)\\b"), 2, "Show how you made the robot reliable: fixes after breakdowns, weight savings, wiring."],
        ["Looks and driver-friendliness", R("\\b(aesthetic\\w*|appearance|ergonomic\\w*|branding|team colou?rs|driver feedback|easy to (repair|service))\\b"), 1, "Mention design choices that make the robot easier to drive, repair, or recognize."],
      ],
      ask: ["What's the most innovative part of your robot?", "How did you make it more reliable over the season?", "Why did you choose this drivetrain?"] },
    { id: "control", name: "Control and programming", award: "Control", blurb: "How sensors and software make the robot smarter in autonomous and TeleOp.",
      signals: [
        ["Sensors", R("\\b(sensors?|encoders?|IMU|gyro|color sensor|distance sensor|limit switch|touch sensor|odometry pods?|dead wheels?)\\b"), 3, "Name the sensors you use and what each one tells the robot."],
        ["Control algorithms", R("\\b(PID|PIDF|feed-?forward|state machine|motion profil\\w*|closed[- ]loop|feedback loop)\\b"), 3, "Explain one control method (like PID on the lift) and how you tuned it."],
        ["Navigation", R("\\b(odometry|locali[sz]ation|path ?(planning|following)|trajector\\w*|road ?runner|pedro|spline)\\b"), 2, "Describe how the robot knows where it is and follows paths in autonomous."],
        ["Vision", R("\\b(vision|camera|webcam|apriltags?|opencv|limelight|pipeline)\\b"), 2, "If you use a camera, explain what it detects and how reliable it is."],
        ["Autonomous routines", R("\\bautonomous\\b|\\bauto (routine|mode|path)s?\\b"), 2, "Show your autonomous routines, with points scored and success rate."],
        ["Driver assists", R("\\b(tele-?op|driver[- ]?(control|assist)|automat\\w*|macro|one-button|button press)\\b"), 2, "Mention automation that helps drivers (one-button scoring, auto-align)."],
        ["Measured results", R("\\b(accura\\w*|consisten\\w*|success rate|\\d+ ?%|percent|cycle time|seconds faster)\\b"), 2, "Back up your code with numbers: accuracy, success rate, time saved."],
      ],
      ask: ["Which sensor matters most to your robot and why?", "How did you tune your PID?", "How consistent is your autonomous?"] },
    { id: "outreach", name: "Outreach and connections", award: "Reach · Connect", blurb: "How you share STEM with your community and learn from engineers and professionals.",
      signals: [
        ["Outreach events", R("\\b(outreach|demo(nstration)?s?|workshops?|summer camp|library|science (night|fair)|STEM (night|event|fair))\\b"), 3, "List outreach events with dates and what you did at each."],
        ["People reached", R("\\b\\d[\\d,]*\\+? ?(students|people|kids|children|attendees|visitors|participants)\\b|\\b(reached|impacted) \\d"), 3, "Count your impact: people reached, hours, events."],
        ["Outreach hours", R("\\b\\d+\\+? ?(outreach |volunteer |team )?hours\\b"), 2, "Total your outreach hours."],
        ["Engineers and professionals", R("\\b(engineers?|professionals?|industry|compan(y|ies)|internship|tour(ed)?|interview\\w*|expert)\\b"), 3, "Describe conversations with engineers or companies and what you learned from them."],
        ["FIRST community", R("\\b(FLL|FIRST LEGO|rookie teams?|mentor(ed|ing) (a |another |other )?teams?|hosted (a )?(scrimmage|meet|workshop)|other teams)\\b"), 2, "Show how you help other FIRST teams (mentoring FLL or rookie FTC teams)."],
        ["Reflection on impact", R("\\b(impact|feedback|we learned|inspired|changed how|reflect\\w*)\\b"), 1, "Say what your outreach changed, for them and for you."],
      ],
      ask: ["What's the outreach you're proudest of?", "What did you learn from working with professionals?", "How do you measure your impact?"] },
    { id: "team", name: "Team, plan, and sustainability", award: "Sustain · Connect", blurb: "Who the team is, how it works, and how it will keep going after this season.",
      signals: [
        ["Team and roles", R("\\b(team members?|roles?|sub-?teams?|captain|leads?|leadership|organi[sz]ation chart)\\b"), 2, "Introduce the team: members, roles, and how decisions get made."],
        ["Goals and plan", R("\\b(goals?|team plan|business plan|strategic plan|timeline|schedule|milestones?)\\b"), 3, "Include a team plan: this season's goals and whether you met them."],
        ["Money and sponsors", R("\\b(budget|fundrais\\w*|sponsors?|grants?|donat\\w*|expenses?)\\b"), 2, "Show your budget and how you raise money."],
        ["Recruiting and training", R("\\b(recruit\\w*|new members|train(ed|ing)|taught|onboard\\w*|knowledge transfer|documentation)\\b"), 3, "Explain how new members learn skills (training, documentation)."],
        ["Future and sustainability", R("\\b(sustainab\\w*|next (year|season)|future|succession|alumni|long-?term)\\b"), 2, "Say how the team will continue when seniors graduate."],
        ["Inclusion and culture", R("\\b(inclusiv\\w*|divers\\w*|welcom\\w*|team culture|gracious professionalism|coopertition|core values)\\b"), 2, "Show how the team is welcoming and lives the FIRST core values."],
      ],
      ask: ["How do new members learn?", "How will the team keep going after this year?", "How do you make decisions as a team?"] },
    { id: "story", name: "Clarity and story", award: "All awards", blurb: "Whether a judge can skim it: a summary up front, clear sections, and pictures that explain.",
      signals: [
        ["Summary or about us", R("\\b(summary|about (us|our team)|who we are|team overview|introduction)\\b"), 3, "Open with a one-page summary: who you are and your highlights this season."],
        ["Table of contents", R("\\b(table of contents|contents)\\b"), 1, "A short table of contents helps judges find sections quickly."],
        ["Pictures and figures", R("\\b(figure|fig\\.|diagram|photo|picture|image|shown (above|below)|see (figure|image))\\b"), 2, "Refer to your pictures in the text (\"Figure 3 shows…\") so they explain something."],
        ["Award connections", R("\\b(think award|connect award|innovate award|control award|design award|inspire award|reach award|sustain award)\\b"), 1, "Some teams label which pages support which award; it helps judges."],
      ],
      ask: ["Give us your 30-second team summary.", "What are you most proud of this season?"] },
  ];

  const words = (t) => (t.match(/[A-Za-z0-9][\w'’-]*/g) || []).length;
  // Short lines with no ending punctuation are headings: end them like a sentence so quotes don't start with them.
  // Longer lines are just wrapped paragraphs, so their line breaks become spaces.
  const sentences = (t) => t.replace(/^([^\n.!?:]{1,60})\n(?=[A-Z0-9"“])/gm, "$1.\n").replace(/\s+/g, " ")
    .replace(/([.!?])\s+(?=[A-Z0-9"“])/g, "$1\0").split("\0").map((s) => s.trim()).filter((s) => s.length > 20);
  const hits = (re, t) => (t.match(new RegExp(re.source, "gi")) || []).length;
  function scoreArea(area, raw, text) {
    const pages = raw.map((t) => t.replace(/\s+/g, " ")); // match across line breaks ("150" + newline + "students")
    const found = [], missing = [], perPage = raw.map(() => []); let got = 0, max = 0;
    for (const [label, re, w, tip] of area.signals) {
      max += w + 1;
      const on = pages.map((t, i) => (re.test(t) ? i + 1 : 0)).filter(Boolean);
      on.forEach((p) => perPage[p - 1].push(label));
      if (!on.length) { missing.push({ label, tip, w }); continue; }
      got += w + (on.length >= 2 ? 1 : 0);
      let quote = "", qp = on[0];
      // Quote from the page with the most evidence (a passing mention on the cover is less useful)
      for (const p of [...on].sort((a, b) => hits(re, pages[b - 1]) - hits(re, pages[a - 1]))) { const s = sentences(raw[p - 1]).find((x) => re.test(x)); if (s) { quote = s; qp = p; break; } }
      if (quote.length > 190) { const m = quote.search(re); const st = Math.max(0, m - 70); quote = (st ? "…" : "") + quote.slice(st, st + 180) + "…"; }
      const fromPic = !!quote && !text[qp - 1].replace(/\s+/g, " ").includes(quote.replace(/^…|…$/g, "").slice(0, 40));
      found.push({ label, pages: on, quote, qp, fromPic });
    }
    return { ...area, score: Math.round((got / max) * 100), found, missing: missing.sort((a, b) => b.w - a.w), perPage };
  }

  /* ---------------- This season's official rules (Competition Manual section 6, rule A201) ----------------
     Update SEASON and AWARDS each September from the new manual. */
  const SEASON = { label: "2026–27", contentPages: 15, sinceYear: 2026, minPt: 10, maxMB: 15 };
  const pl = (list) => `page${list.length === 1 ? "" : "s"} ${list.join(", ")}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  /** Page 1 is the cover unless it's full of text (or it's the only page). */
  const hasCover = (pages) => pages.length > 1 && words(pages[0]) < 200;
  /** Judges don't score the cover, or anything past the content limit: blank those pages before looking for evidence. */
  function judgedPages(pages, limit = SEASON.contentPages) {
    const c = hasCover(pages) ? 1 : 0;
    return pages.map((t, i) => (i < c || i >= c + limit ? "" : t));
  }
  const AI_TOOL = /\b(ChatGPT|OpenAI|Gemini|Claude|Copilot|Grammarly|Midjourney|artificial intelligence|AI[- ](tools?|assist\w*|generated))\b/;
  const URL_RE = /\b(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|org|net|io|gg)\b(\/\S*)?|\bQR code\b/i;
  const ROLE = "(?:[Cc]o-?)?(?:[Cc]aptain|[Dd]river|[Ll]ead|[Pp]rogrammer|[Bb]uilder|[Dd]esigner|[Pp]resident|[Tt]reasurer|[Oo]perator|\\d{1,2}th [Gg]rade|[Gg]rade \\d|[Ff]reshman|[Ss]ophomore|[Jj]unior|[Ss]enior)";
  const NAME_ROLE = new RegExp(`\\b([A-Z][a-z]+ [A-Z][a-z]{2,})\\s*[-–—:,|(]\\s*(?:[A-Z][a-z]+ )?${ROLE}\\b`, "g");

  /** Format checks from rule A201. Returns [kind, text]: bad = breaks a rule, warn = likely to hurt, ok, info.
      d = { pages, sizes: [{w,h}] in points, fonts: [{small,total}] characters per page, links: [count], bytes, team, limit, roster: [full names] } */
  function formatChecks(d) {
    const { pages, sizes = [], fonts = [], links = [], bytes = 0, team = "", limit = SEASON.contentPages, roster = [] } = d, out = [];
    const cover = hasCover(pages), content = pages.length - (cover ? 1 : 0);
    const num = team ? new RegExp(`(^|\\D)${team}(\\D|$)`) : null;
    if (!cover) out.push(["bad", "Page 1 looks like a content page. You need a separate cover page with your team number, or judges may not be able to tell whose portfolio it is."]);
    if (!num) out.push(["warn", "Enter your team number above to check that it's on the cover."]);
    else if (num.test(pages[0])) out.push(["ok", `Team number ${team} is on the first page.`]);
    else out.push(["bad", `We can't find team number ${team} on the first page. The cover must show it (if it's inside a picture, use "Read text in pictures" to check).`]);
    out.push(content <= limit ? ["ok", `${content} content page${content === 1 ? "" : "s"}${cover ? " plus a cover" : ""}. The limit is ${limit}, and the cover doesn't count.`]
      : ["bad", `${content} content pages, ${content - limit} over the limit of ${limit}. Judges won't read past PDF page ${limit + (cover ? 1 : 0)}, so we didn't count those pages as evidence either.`]);
    if (sizes.length) {
      const fits = ({ w, h }, a, b) => { const [s, l] = w < h ? [w, h] : [h, w]; return Math.abs(s - a) <= 4 && Math.abs(l - b) <= 4; };
      const odd = sizes.map((z, i) => (fits(z, 612, 792) || fits(z, 595.3, 841.9) ? 0 : i + 1)).filter(Boolean);
      out.push(odd.length ? ["bad", `${cap(pl(odd))} ${odd.length === 1 ? "isn't" : "aren't"} US Letter or A4 size. Canva and slide decks often export other sizes: change the page size, then export again.`] : ["ok", "Every page is US Letter or A4."]);
    }
    if (bytes) out.push(bytes >= SEASON.maxMB * 1e6 ? ["bad", `The file is ${(bytes / 1e6).toFixed(1)} MB. Digital submissions must be under ${SEASON.maxMB} MB, so compress the pictures.`] : ["ok", `File size is ${Math.max(0.1, bytes / 1e6).toFixed(1)} MB (the limit is ${SEASON.maxMB} MB).`]);
    if (fonts.some((f) => f.total)) {
      const small = fonts.map((f, i) => (f.small >= 60 && f.small / f.total >= 0.1 ? i + 1 : 0)).filter(Boolean);
      out.push(small.length ? ["warn", `${cap(pl(small))} ${small.length === 1 ? "has" : "have"} a lot of text smaller than ${SEASON.minPt} pt. The manual says to avoid it: judges can't score what they can't read.`] : ["ok", `Almost all text is ${SEASON.minPt} pt or larger.`]);
    }
    const linked = pages.map((t, i) => (links[i] || URL_RE.test(t) ? i + 1 : 0)).filter((p) => p > (cover ? 1 : 0));
    if (linked.length) out.push(["warn", `There are links or QR codes on ${pl(linked)}. Judges won't open them, so anything that matters has to be on the page itself.`]);
    const known = [], maybe = [], notName = /\b(Team|Drive|Driver|Robot|Design|Our|The|Lead|Head|Build|Software|Hardware|Mechanical|Programming|Outreach|Business|Control|Award|Match|Season|Autonomous|Engineering)\b/;
    pages.forEach((t, i) => {
      const flat = t.replace(/\s+/g, " "), sure = roster.filter((n) => flat.includes(n)); if (sure.length) known.push([i + 1, sure]);
      const guess = [...new Set([...flat.matchAll(NAME_ROLE)].map((m) => m[1]))].filter((n) => !notName.test(n) && !sure.includes(n)); if (guess.length) maybe.push([i + 1, guess]);
    });
    const names = (l) => l.slice(0, 4).map(([p, n]) => `${n.slice(0, 3).join(", ")}${n.length > 3 ? "…" : ""} (page ${p})`).join("; ");
    if (known.length) out.push(["bad", `Students' full names: ${names(known)}. The rules allow only a first name and last initial, like "Sam R."`]);
    if (maybe.length) out.push(["warn", `These may be full names: ${names(maybe)}. For students, use only a first name and last initial, like "Sam R."`]);
    const contact = pages.map((t, i) => (/[\w.+-]+@[\w-]+\.\w{2,}|\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/.test(t) ? i + 1 : 0)).filter(Boolean);
    if (contact.length) out.push(["warn", `There's an email address or phone number on ${pl(contact)}. Keep personal information out, and use only a team address if you need one.`]);
    // Years before the cutoff, skipping season labels like "2025–26"
    const old = pages.map((t, i) => ((t.replace(/\b20\d\d ?[-–/] ?(20)?\d\d\b/g, "").match(/\b20[12]\d\b/g) || []).some((y) => +y < SEASON.sinceYear) ? i + 1 : 0)).filter((p) => p > (cover ? 1 : 0));
    if (old.length) out.push(["info", `${cap(pl(old))} mention${old.length === 1 ? "s" : ""} a year before ${SEASON.sinceYear}. The portfolio should cover work since January 1, ${SEASON.sinceYear}. Looking back to show growth is fine, but keep the focus on this season.`]);
    const all = pages.join("\n");
    out.push(AI_TOOL.test(all) ? ["info", "You mention an AI tool. If AI helped make the portfolio, the manual asks for a footnote or endnote credit, like \"Portfolio created by Team XXXXX and ChatGPT\"."] : ["info", "Did AI help make this portfolio? That's allowed, but you must credit it in a footnote or endnote."]);
    return out;
  }

  /* ---------------- Judged awards: the manual's own criteria ----------------
     parts = things to find in the text. need "all" (default) or "any". ask = judges decide this in person or at the robot. */
  const P = (label, s) => [label, R(s)];
  const AWARDS = [
    { id: "think", name: "Think", sec: "6.3.2", portfolio: true, about: "An excellent portfolio that records your engineering journey.", criteria: [
      { req: 1, text: "Includes at least one engineering topic", need: "any", parts: [P("engineering process", "\\b(engineering (design )?process|design process|prototyp\\w*|iterat\\w*)\\b"), P("lessons learned", "\\b(lessons? learned|we learned|learned that|mistake)\\b"), P("comparing choices", "\\b(decision matrix|trade-?offs?|pros and cons|compared|alternatives?|instead of|we chose)\\b"), P("math behind a decision", "\\b(calculat\\w*|equation|formula|gear ratio|torque)\\b")], fix: "Show one engineering topic clearly: your process, a lesson you applied, a comparison of ideas, or math behind a decision." },
      { req: 0, text: "Easy to read and easy to find things", ask: "Ask someone new to find your best page in 30 seconds." }] },
    { id: "control", name: "Control", sec: "6.3.7", portfolio: true, about: "Sensors and software that solve game challenges.", criteria: [
      { req: 1, text: "For every control part: what it is, the challenge it solves, and what it does", control: true, fix: "For each sensor or control method, add one line: the challenge it solves and what it does." },
      { req: 1, text: "Uses outside feedback to control the robot", parts: [P("feedback from sensors", "\\b(IMU|gyro\\w*|encoders?|odometry|cameras?|webcam|apriltags?|limelight|(color|distance|touch|proximity) sensors?|limit switch(es)?|sensors?)\\b")], fix: "Name a sensor or camera that changes what the robot does." },
      { req: 0, text: "Explains how reliable it is", parts: [P("reliability numbers", "\\b(\\d+(\\.\\d+)? ?%|\\d+ (out )?of \\d+|success rate|consisten\\w*|accura\\w*|reliab\\w*)")], fix: "Say how often it works, like \"9 of 10 matches\"." },
      { req: 0, text: "Says what you learned while developing it", parts: [P("control work", "\\b(PIDF?|autonomous|sensors?|code|software|program\\w*)\\b"), P("lessons", "\\b(learned|lesson|tun(ed|ing)|fixed|improved|debug\\w*)\\b")], fix: "Add what you learned while tuning or debugging." }] },
    { id: "innovate", name: "Innovate", sec: "6.3.6", about: "A creative, original mechanism or robot that works.", criteria: [
      { req: 1, text: "Shows engineering work that explains how the design developed", parts: [P("development", "\\b(prototyp\\w*|iterat\\w*|version \\d|v\\d\\b|redesign\\w*|tested)\\b"), P("a mechanism", "\\b(intake|lift|slides?|arm|claw|gripper|launcher|shooter|flywheel|turret|drivetrain|hood|mechanism)\\b")], fix: "Follow one mechanism from first prototype to final version." },
      { req: 1, text: "The design is creative or unique", parts: [P("what's different", "\\b(unique|innovat\\w*|novel|creative|original|unlike|custom)\\b")], fix: "Say plainly what's different about your design and why it's better." },
      { req: 1, text: "Stable and reliable most of the time", parts: [P("reliability", "\\b(reliab\\w*|consisten\\w*|stable|success rate|\\d+ ?%|\\d+ out of \\d+)")], fix: "Show it works with a number from matches or testing." },
      { req: 0, text: "Explains how you reduced the risks", parts: [P("risks", "\\b(risks?|backup|fail-?safe|mitigat\\w*|in case|worst case)\\b")], fix: "Name a risk of the design and how you reduced it." }] },
    { id: "design", name: "Design", sec: "6.3.8", about: "Form, function, and looks working together.", criteria: [
      { req: 1, text: "Elegant, efficient, or practical to maintain", need: "any", parts: [P("simple or elegant", "\\b(elegant|simple|simplif\\w*|streamlined|compact)\\b"), P("efficient", "\\b(efficien\\w*|lightweight|lighter|fewer parts)\\b"), P("easy to maintain", "\\b(maintain\\w*|maintenance|serviceab\\w*|easy to (repair|fix|replace|service)|modular|swap)\\b")], fix: "Explain what makes the robot simple, efficient, or quick to repair." },
      { req: 1, text: "Covers the whole robot or your full design process", parts: [P("the whole robot", "\\b(whole robot|entire robot|full robot|overall design|robot overview|robot design|CAD|design process)\\b")], fix: "Include a whole-robot page showing how the parts work together." },
      { req: 0, text: "Reasons behind your design choices", parts: [P("reasons", "\\b(because|we chose|so that|in order to|inspired by)\\b")], fix: "Add a \"because\" to each big design choice." },
      { req: 0, text: "Fits your game strategy", parts: [P("strategy", "\\b(strateg\\w*|game plan|cycles?|match plan)\\b")], fix: "Connect the design to your game plan." }] },
    { id: "connect", name: "Connect", sec: "6.3.3", about: "Partnerships with STEM professionals that build your skills.", criteria: [
      { req: 1, text: "A plan for building members' skills: learning goals and the steps to reach them", parts: [P("learning goals", "\\b(learning goals?|skills? (goals?|plan|development|we wanted)|goals? (was|is|were|are)? ?(for|to) (learn\\w*|train\\w*|improv\\w*)|wanted to learn|professional development)\\b"), P("steps taken", "\\b(workshops?|training|trained|lessons|courses?|taught|steps)\\b")], fix: "Write your team's learning goals and the steps you took for each one." },
      { req: 0, text: "Ongoing relationships with STEM professionals", parts: [P("professionals", "\\b(engineers?|professionals?|professors?|industry|scientists?)\\b")], fix: "Name the professionals you work with and what they taught you." },
      { req: 0, text: "Works with the engineering community", parts: [P("collaboration", "\\b(mentor\\w*|collaborat\\w*|feedback from|design review|shared (our|knowledge))\\b")], fix: "Show knowledge going both ways: advice you got and help you gave." }] },
    { id: "reach", name: "Reach", sec: "6.3.4", about: "Bringing new people into FIRST.", criteria: [
      { req: 1, text: "Outreach objectives, strategy, and how it grows FIRST", parts: [P("objectives", "\\b(outreach (goals?|objectives?|plan)|(goals?|objectives?)\\b[^.]{0,60}\\b(outreach|community|reach))"), P("strategy", "\\b(strateg\\w*|target(ed|ing)? (schools|audience|groups)|plan(ned)? (to|our) (reach|outreach)|outreach plan)\\b"), P("growing FIRST", "\\b(grow\\w* FIRST|FIRST community|new teams?|start(ed)? (a|an|new) (FLL|FTC|FRC|team)|FLL|FIRST LEGO)\\b")], fix: "State your outreach goal, why you chose those activities, and how they grow FIRST." },
      { req: 1, text: "Recruited new teams, coaches, mentors, or volunteers", parts: [P("people recruited", "\\b(recruit\\w*|start(ed)? (a|an|\\d+|two|three)( new)? (FLL|FTC|FRC|rookie)?\\s?teams?|new (mentors?|coach(es)?|volunteers?)|joined (FIRST|our team|as))\\b")], fix: "Count the new people you brought into FIRST." },
      { req: 0, text: "Spreads the word about FIRST", parts: [P("ambassador work", "\\b(demo(nstration)?s?|presentation|presented|booth|parade|news(paper)?|awareness)\\b")], fix: "Show where you introduced FIRST to the public." },
      { req: 0, text: "Creative outreach materials that keep improving", parts: [P("materials", "\\b(flyers?|brochures?|website|social media|instagram|youtube|videos?|posters?|newsletter)\\b")], fix: "Show a flyer, website, or video and how you improved it." }] },
    { id: "sustain", name: "Sustain", sec: "6.3.5", about: "A team built to continue and grow.", criteria: [
      { req: 1, text: "Plans for long-term success", need: "any", parts: [P("money", "\\b(budget|fundrais\\w*|financial|sponsors?|grants?)\\b"), P("season planning", "\\b(season plan\\w*|timeline|schedule|gantt|milestones?)\\b"), P("long-term goals", "\\b(long-?term|sustainab\\w*|succession|next (season|year)|future)\\b")], fix: "Add a plan for money, your season, or the team's future." },
      { req: 1, text: "Measures and tracks progress toward those plans", parts: [P("tracking", "\\b(track(ed|ing|s)?|review(ed)? (our|progress|goals?)|progress (toward|on|chart|tracker)|on track|goals? (we )?met|KPIs?|kanban|trello|notion|weekly (review|meeting|check))\\b")], fix: "Show how you check progress: goals with \"met / not yet\", a tracker, or weekly reviews." },
      { req: 0, text: "Clear roles and a process for future leaders", parts: [P("roles", "\\b(roles?|sub-?teams?|captain|leads?)\\b"), P("future leaders", "\\b(train(ed|ing)? (new|younger|future)|shadow\\w*|succession|future leaders?|next (captain|leads?|leaders?)|pass(ing|ed)? (on|down))\\b")], fix: "Explain how younger members are prepared to lead." },
      { req: 0, text: "Plans for risks and setbacks", parts: [P("risk planning", "\\b(risks?|backup plan|contingency|constraints?|mitigat\\w*|adapted)\\b")], fix: "List a risk to the team and your backup plan." }] },
  ];
  const pagesWith = (re, pages) => pages.map((t, i) => (re.test(t) ? i + 1 : 0)).filter(Boolean);

  /* Control Award: "the PORTFOLIO must include all of": each component, the challenge it solves, and its function */
  const COMPONENTS = [["IMU / gyro", "\\b(IMU|gyro\\w*)\\b"], ["Encoders", "\\bencoders?\\b"], ["Odometry", "\\b(odometry|dead ?wheels?|pinpoint|OTOS)\\b"], ["Camera / AprilTags", "\\b(cameras?|webcam|apriltags?|limelight|opencv|computer vision)\\b"], ["Color sensor", "\\bcolou?r sensors?\\b"], ["Distance sensor", "\\b(distance|proximity|ultrasonic|time-of-flight) sensors?\\b"], ["Touch / limit switch", "\\b(limit switch(es)?|touch sensors?|magnetic sensors?)\\b"], ["PID / feedforward", "\\b(PIDF?|feed-?forward)\\b"], ["State machine", "\\b(finite )?state machines?\\b"], ["Path following", "\\b(road ?runner|pedro ?pathing|path (following|planning)|pure pursuit|splines?)\\b"], ["Driver automation", "\\b(auto-?align\\w*|auto-?aim\\w*|macros?|one-button|driver assist\\w*)\\b"]].map(([n, s]) => [n, R(s)]);
  const CHALLENGE = R("\\b(challenge|problem|issue|struggl\\w*|difficult\\w*|drift\\w*|slip\\w*|miss(ed|ing)?|inaccura\\w*|inconsisten\\w*|too (slow|fast|far|much)|overshoot\\w*|jam(s|med|ming)?|solves?|prevent\\w*|avoid\\w*|instead of|needed to|couldn'?t|without (it|this))\\b");
  const FUNCTION = R("\\b(measur\\w*|detect\\w*|tracks?|tracking|tells?|reads?|senses?|controls?|keeps?|holds?|adjusts?|corrects?|calculat\\w*|stops?|aligns?|aims?|finds?|locat\\w*|follows?|moves?|lets? (us|the)|allows?|used (to|for))\\b");
  function controlTable(pages) {
    const sents = pages.map((t) => t.replace(/\s+/g, " ").replace(/([.!?])\s+/g, "$1\0").split("\0"));
    return COMPONENTS.map(([name, re]) => {
      const named = pagesWith(re, pages); if (!named.length) return null;
      const near = (want) => named.filter((p) => sents[p - 1].some((s, i, all) => re.test(s) && want.test(`${s} ${all[i + 1] || ""}`)));
      return { name, named, challenge: near(CHALLENGE), does: near(FUNCTION) };
    }).filter(Boolean);
  }

  /** Checks every award's criteria. status: met | part | none | ask (judges decide it in person). */
  function checkAwards(raw) {
    const pages = raw.map((t) => t.replace(/\s+/g, " ")), control = controlTable(raw);
    const awards = AWARDS.map((a) => {
      const criteria = a.criteria.map((c) => {
        if (c.ask) return { ...c, status: "ask", found: [], gaps: [] };
        if (c.control) {
          const bad = control.filter((x) => !x.challenge.length || !x.does.length);
          return { ...c, status: !control.length ? "none" : bad.length ? "part" : "met", found: control.filter((x) => !bad.includes(x)).map((x) => ({ label: x.name, pages: x.named })), gaps: control.length ? bad.map((x) => x.name) : ["any control parts"] };
        }
        const parts = c.parts.map(([label, re]) => ({ label, pages: pagesWith(re, pages) })), found = parts.filter((p) => p.pages.length), gaps = parts.filter((p) => !p.pages.length).map((p) => p.label);
        const met = c.need === "any" ? found.length > 0 : !gaps.length;
        return { ...c, status: met ? "met" : found.length ? "part" : "none", found, gaps: met ? [] : gaps };
      });
      const req = criteria.filter((c) => c.req), met = req.filter((c) => c.status === "met").length;
      return { ...a, criteria, required: req.length, met };
    });
    const ready = (ids) => awards.filter((a) => ids.includes(a.id) && a.met === a.required).map((a) => a.name);
    const inspire = [["Machine, Creativity, and Innovation", ready(["innovate", "control", "design"]), "Innovate, Control, or Design"], ["Team Attributes", ready(["connect", "reach", "sustain"]), "Connect, Reach, or Sustain"], ["Think", ready(["think"]), "Think"]].map(([name, got, from]) => ({ name, got, from }));
    return { awards, control, inspire };
  }

  /** Claims with nothing behind them: "very reliable", with no number in that sentence or the next. */
  const CLAIM = R("\\b(very|really|extremely|super|highly|much|more|most|a lot)\\s+(\\w+ )?(reliable|fast(er)?|efficient|accurate|consistent|successful|effective|better|stronger|quicker|improved|people|students)\\b|\\b(greatly|significantly|drastically) (improved|increased|reduced)\\b|\\b(many|lots of|countless|numerous) (people|students|kids|hours|events|tests|iterations|prototypes)\\b");
  function vagueClaims(pages, max = 5) {
    const out = [];
    pages.forEach((t, i) => { const s = sentences(t); s.forEach((x, k) => { if (out.length < max && x.length < 260 && CLAIM.test(x) && !/\d/.test(x) && !/\d/.test(s[k + 1] || "")) out.push({ page: i + 1, text: x }); }); });
    return out;
  }

  /** The short to-do list: rule problems first, then missing required criteria, then readability and evidence gaps. */
  function priorities(checks, awards, areas, vague, max = 6) {
    const list = checks.filter(([k]) => k === "bad").map(([, t]) => ({ level: "Must fix", text: t }));
    const gaps = awards.flatMap((a) => a.criteria.filter((c) => c.req && (c.status === "none" || c.status === "part")).map((c) => ({ a, c, close: a.required - a.met, w: (a.portfolio ? 0 : 1) + (c.status === "part" ? 0 : 0.5) })))
      .sort((x, y) => x.w + x.close - (y.w + y.close));
    const seen = new Set();
    for (const g of gaps) { if (seen.has(g.a.id) || seen.size >= 3) continue; seen.add(g.a.id); list.push({ level: "Big win", text: `${g.a.name} Award: ${g.c.fix}` }); }
    checks.filter(([k]) => k === "warn").slice(0, 2).forEach(([, t]) => list.push({ level: "Worth doing", text: t }));
    if (vague.length) list.push({ level: "Worth doing", text: `Add a number to ${vague.length === 1 ? "a claim" : `${vague.length} claims`} that ${vague.length === 1 ? "has" : "have"} nothing behind ${vague.length === 1 ? "it" : "them"} (listed below).` });
    for (const a of [...areas].sort((x, y) => x.score - y.score)) { if (list.length >= max) break; if (a.missing[0]) list.push({ level: "Worth doing", text: a.missing[0].tip }); }
    return list.slice(0, Math.max(max, checks.filter(([k]) => k === "bad").length));
  }

  const PortfolioRules = { AREAS, AWARDS, SEASON, scoreArea, words, sentences, hasCover, judgedPages, formatChecks, checkAwards, controlTable, vagueClaims, priorities };
  if (typeof module === "object" && module.exports) module.exports = PortfolioRules; else root.PortfolioRules = PortfolioRules;
})(typeof window !== "undefined" ? window : globalThis);
