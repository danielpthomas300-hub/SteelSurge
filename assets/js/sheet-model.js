/* ==========================================================================
   Steel Surge — Scouting sheet model (used by sheets.js, tested by tools/test_features.js)
   No page code here. A sheet for any season is built from that season's point
   data in calc-data.js, so a new game gets a working sheet the moment its
   calculator is added. EXTRAS below adds questions only that game needs.

   A field:  { id, type, label, pts, max, options, help, lvl }
     count  toggle  choice (options: [[label, pts]])  multi (options: [label])
     rating (1–5)  number  text  laps (seconds per cycle)  sketch
   lvl: 1 = quick sheet, 2 = standard, 3 = in depth
   A team's changes are stored apart from the built-in sheet ("custom"), so
   corrected point values still reach sheets people have changed.
   ========================================================================== */
(function (root) {
  "use strict";
  const f = (id, type, label, more = {}) => ({ id, type, label, lvl: 2, ...more });
  const pick = (...l) => l.map((x) => [x, 0]);

  /* flip: how a path moves to the other alliance (mirror left–right, or rotate half a turn).
     endgame: seconds left when the endgame starts. */
  const EXTRAS = {
    2026: {
      flip: "rotate", endgame: 60,
      auto: [f("xaIn", "count", "Elements launched into the CELL", { max: 40 }), f("xaMiss", "count", "Launches missed", { max: 40 }), f("xaFlower", "toggle", "Pulled POLLEN from a FLOWER", { lvl: 3 })],
      teleop: [f("xtIn", "count", "Elements launched into the CELL", { max: 99 }), f("xtMiss", "count", "Launches missed", { max: 99 }), f("xtFrom", "choice", "Launches mostly from", { options: pick("Right by the HIVE", "Mid field", "Far away", "All over"), lvl: 3 }), f("xtGet", "multi", "Picked up", { options: ["POLLEN", "NECTAR"], lvl: 3 })],
      end: [f("xeFl", "count", "FLOWERS they scored in", { max: 4 }), f("xeTop", "toggle", "Put NECTAR on top of a FLOWER to own it", { lvl: 3 })],
      pit: [f("pGet", "multi", "Can pick up", { options: ["POLLEN", "NECTAR"] }), f("pHold", "number", "Elements held at once", { max: 40 }), f("pRange", "choice", "Launches from", { options: pick("Right by the HIVE", "Mid field", "Anywhere", "Can't launch") }), f("pFlower", "choice", "FLOWER scoring", { options: pick("No", "POLLEN only", "POLLEN and NECTAR") }), f("pTips", "number", "HIVE TIPS they expect per match", { max: 30 })],
    },
    2025: {
      flip: "mirror", endgame: 20,
      auto: [f("xaMotif", "toggle", "Sorted ARTIFACTS to match the MOTIF"), f("xaRows", "count", "Rows of ARTIFACTS collected", { max: 6 }), f("xaMiss", "count", "Launches missed", { max: 40 })],
      teleop: [f("xtMiss", "count", "Launches missed", { max: 99 }), f("xtZone", "choice", "Launches mostly from", { options: pick("Near the GOAL", "Far LAUNCH ZONE", "Both"), lvl: 3 }), f("xtGate", "count", "Times they opened the GATE", { max: 30, lvl: 3 }), f("xtSort", "toggle", "Sorts by color", { lvl: 3 })],
      end: [f("xeShare", "toggle", "Left room for a partner in the BASE", { lvl: 3 })],
      pit: [f("pHold", "number", "ARTIFACTS held at once", { max: 3 }), f("pRange", "choice", "Launches from", { options: pick("Near only", "Far only", "Near and far", "Can't launch") }), f("pSort", "choice", "Can sort by color", { options: pick("No", "In TeleOp", "In auto and TeleOp") }), f("pBase", "choice", "BASE plan", { options: pick("Partly in", "Fully in", "Fully in, and lifts so a partner fits") })],
    },
    2024: {
      flip: "rotate", endgame: 30,
      auto: [f("xaPlan", "choice", "Auto plan", { options: pick("SAMPLES", "SPECIMENS", "Both", "Park only") }), f("xaDrop", "count", "Dropped or missed", { max: 20 })],
      teleop: [f("xtDrop", "count", "Dropped or missed", { max: 50 }), f("xtFrom", "multi", "Picked up from", { options: ["SUBMERSIBLE", "OBSERVATION ZONE wall", "Floor"], lvl: 3 }), f("xtFeed", "count", "SAMPLES delivered to the human player", { max: 40, lvl: 3 })],
      end: [f("xeFail", "toggle", "Tried to ASCEND but didn't make it"), f("xeTime", "number", "Seconds the ASCENT took", { max: 60, lvl: 3 })],
      pit: [f("pRole", "choice", "Main job", { options: pick("SAMPLES", "SPECIMENS", "Both well") }), f("pBask", "choice", "Highest BASKET", { options: pick("None", "Low", "High") }), f("pCham", "choice", "Highest CHAMBER", { options: pick("None", "Low", "High") }), f("pAsc", "choice", "Highest ASCENT", { options: pick("None", "LEVEL 1", "LEVEL 2", "LEVEL 3") })],
    },
    2023: {
      flip: "mirror", endgame: 30,
      auto: [f("xaSide", "choice", "Started on", { options: pick("BACKDROP side", "Audience side") }), f("xaStack", "toggle", "Went for the PIXEL stacks", { lvl: 3 })],
      teleop: [f("xtRoute", "choice", "Crossed the field", { options: pick("Under the TRUSS", "Through the STAGE DOOR", "Both ways", "Didn't cross"), lvl: 3 }), f("xtDrop", "count", "PIXELS dropped", { max: 40 }), f("xtMos", "toggle", "Built MOSAICS on purpose", { lvl: 3 })],
      end: [f("xeDrone", "choice", "DRONE", { options: pick("Didn't try", "Launched, no points", "Landed in a zone") }), f("xeTime", "number", "Seconds the climb took", { max: 60, lvl: 3 })],
      pit: [f("pHold", "number", "PIXELS held at once", { max: 2 }), f("pRoute", "multi", "Fits", { options: ["Under the TRUSS", "Through the STAGE DOOR"] }), f("pHigh", "choice", "Highest SET LINE it reaches", { options: pick("None", "First", "Second", "Third") }), f("pHang", "toggle", "Can suspend from the RIGGING"), f("pDrone", "toggle", "Has a DRONE launcher")],
    },
    2022: {
      flip: "mirror", endgame: 30,
      auto: [f("xaSig", "toggle", "Read the SIGNAL correctly"), f("xaStack", "count", "CONES taken from the stack", { max: 5 }), f("xaDrop", "count", "CONES missed or dropped", { max: 20 })],
      teleop: [f("xtDrop", "count", "CONES missed or dropped", { max: 40 }), f("xtFrom", "multi", "Picked up from", { options: ["SUBSTATION", "Floor", "Stack"], lvl: 3 }), f("xtOwn", "count", "JUNCTIONS taken from the other alliance", { max: 30, lvl: 3 })],
      end: [f("xeBeacon", "toggle", "Placed a BEACON"), f("xeCirc", "toggle", "Worked on the CIRCUIT", { lvl: 3 })],
      pit: [f("pHigh", "choice", "Highest JUNCTION", { options: pick("GROUND", "LOW", "MEDIUM", "HIGH") }), f("pSleeve", "toggle", "Has its own SIGNAL SLEEVE"), f("pTipped", "toggle", "Can pick up tipped CONES"), f("pBeacon", "toggle", "Can place a BEACON")],
    },
    2021: {
      flip: "mirror", endgame: 30,
      auto: [f("xaSide", "choice", "Started near", { options: pick("WAREHOUSE", "CAROUSEL") }), f("xaCycle", "count", "Trips to the WAREHOUSE", { max: 12 })],
      teleop: [f("xtHub", "choice", "Worked mostly on", { options: pick("ALLIANCE HUB", "SHARED HUB", "Both"), lvl: 3 }), f("xtWay", "choice", "Got into the WAREHOUSE", { options: pick("Over the BARRIER", "Through the gap", "Both"), lvl: 3 }), f("xtDrop", "count", "FREIGHT dropped", { max: 40 })],
      end: [f("xeSpin", "toggle", "Spun the CAROUSEL")],
      pit: [f("pLevel", "choice", "Highest HUB level", { options: pick("1", "2", "3") }), f("pBarrier", "toggle", "Drives over the BARRIER"), f("pDuck", "toggle", "Can spin the CAROUSEL"), f("pCap", "toggle", "Can cap with a team shipping element")],
    },
    2020: {
      flip: "mirror", endgame: 30,
      auto: [f("xaStack", "toggle", "Read the STARTER STACK correctly"), f("xaMiss", "count", "RINGS missed", { max: 30 })],
      teleop: [f("xtMiss", "count", "RINGS missed", { max: 80 }), f("xtGoal", "choice", "Aimed mostly at", { options: pick("LOW GOAL", "MID GOAL", "HIGH GOAL"), lvl: 3 })],
      end: [f("xeMiss", "count", "POWER SHOTS missed", { max: 9, lvl: 3 })],
      pit: [f("pGoal", "choice", "Highest goal", { options: pick("LOW", "MID", "HIGH", "Can't launch") }), f("pPower", "toggle", "Can hit POWER SHOTS"), f("pWob", "choice", "WOBBLE GOALS", { options: pick("No", "Pushes them", "Lifts over the wall") }), f("pIn", "toggle", "Picks up RINGS from the floor")],
    },
    2019: {
      flip: "mirror", endgame: 30,
      auto: [f("xaSide", "choice", "Started on the side of the", { options: pick("QUARRY", "FOUNDATION") }), f("xaDrop", "count", "STONES dropped", { max: 12, lvl: 3 })],
      teleop: [f("xtDrop", "count", "STONES dropped or knocked off", { max: 40 }), f("xtHigh", "number", "Highest level they placed a STONE on", { max: 30 }), f("xtRole", "choice", "Main job", { options: pick("Delivering", "Stacking", "Both"), lvl: 3 })],
      end: [],
      pit: [f("pHigh", "number", "Levels they can stack", { max: 30 }), f("pBridge", "toggle", "Fits under the alliance SKYBRIDGE"), f("pCap", "toggle", "Has a CAPSTONE"), f("pFound", "toggle", "Can move the FOUNDATION")],
    },
    2018: {
      flip: "rotate", endgame: 30,
      auto: [f("xaSide", "choice", "Started facing the", { options: pick("CRATER", "DEPOT") }), f("xaGold", "toggle", "Found the gold mineral itself", { lvl: 3 })],
      teleop: [f("xtWrong", "count", "Minerals in the wrong hold or dropped", { max: 60 }), f("xtSort", "toggle", "Sorts gold from silver", { lvl: 3 })],
      end: [f("xeFail", "toggle", "Tried to LATCH but didn't make it"), f("xeTime", "number", "Seconds LATCHING took", { max: 60, lvl: 3 })],
      pit: [f("pLatch", "choice", "LANDER", { options: pick("No latch", "Lands only", "Lands and latches") }), f("pReach", "choice", "Collects", { options: pick("Reaches into the CRATER", "Drives into the CRATER", "Doesn't collect") }), f("pMark", "toggle", "Has a team marker")],
    },
    2017: {
      flip: "mirror", endgame: 30,
      auto: [f("xaStone", "choice", "Started on", { options: pick("Audience-side stone", "Far-side stone") }), f("xaWrong", "toggle", "Knocked off the wrong JEWEL")],
      teleop: [f("xtDrop", "count", "GLYPHS dropped", { max: 24 }), f("xtTwo", "toggle", "Carries two GLYPHS at once", { lvl: 3 })],
      end: [f("xeFail", "toggle", "Tried to balance but didn't make it")],
      pit: [f("pRelic", "choice", "RELIC reach", { options: pick("None", "Zone 1", "Zone 2", "Zone 3") }), f("pBal", "toggle", "Can balance on a stone"), f("pKey", "toggle", "Reads the pictograph"), f("pTwo", "toggle", "Carries two GLYPHS at once")],
    },
  };
  const extras = (year) => ({ flip: "mirror", endgame: 30, auto: [], teleop: [], end: [], pit: [], ...(EXTRAS[year] || {}) });

  /** One robot's version of an alliance's scoring item. */
  function fromCalc(it) {
    const base = { lvl: 1, calc: true, help: it.help || "" };
    if (it.type === "robots" || it.type === "toggle") return [{ ...base, id: it.id, type: "toggle", label: it.label, pts: it.pts }];
    if (it.type === "count") return [{ ...base, id: it.id, type: "count", label: it.label, pts: it.pts, max: it.max }];
    if (it.type === "slots") {
      const one = /^robot/i.test(it.slots[0] || "");
      return (one ? [null] : it.slots).map((s, i) => ({ ...base, id: one ? it.id : `${it.id}_${i}`, type: "choice", label: one ? it.label : `${it.label}: ${s}`, options: it.options.map((o) => [o[0], o[1]]) }));
    }
    return [];
  }

  /** The built-in sheet for a season. kind: "match" or "pit". */
  function base(calc, kind) {
    const x = extras(calc.year);
    if (kind === "pit") return [
      { id: "robot", label: "The robot", sub: "Ask in the pit", fields: [
        f("drive", "choice", "Drivetrain", { lvl: 1, options: pick("Mecanum", "Tank", "Swerve", "Other") }),
        f("weight", "number", "Weight (lb)", { max: 60 }),
        f("sensors", "multi", "Knows where it is with", { lvl: 3, options: ["Wheel encoders", "Odometry pods", "IMU", "AprilTags", "Distance sensors"] }),
        f("lang", "choice", "Programmed in", { lvl: 3, options: pick("Blocks", "Java", "Kotlin", "Not sure") }),
        f("build", "rating", "How solid does it look?", { help: "1 = loose wires and wobbly parts, 5 = ready for anything" }),
      ] },
      { id: "game", label: `Playing ${calc.name}`, sub: "What they say it can do", fields: [...x.pit.map((q) => ({ ...q })), f("avg", "number", "Points they say they score alone", { max: 400 })] },
      { id: "auto", label: "Autonomous", sub: "Have them show you the path", fields: [
        f("autos", "number", "Autonomous programs they have", { max: 20 }),
        f("side", "choice", "Can start on", { options: pick("One side only", "Either side", "Anywhere") }),
        f("sketch", "sketch", "Draw their autonomous", { lvl: 1 }),
      ] },
      { id: "people", label: "Working together", sub: "", fields: [
        f("want", "text", "What do they want in a partner?", { lvl: 3 }), f("worry", "text", "What breaks or worries them?", { lvl: 3 }),
        f("talk", "rating", "Easy to work with", { lvl: 3 }), f("notes", "text", "Notes", { lvl: 1 }),
      ] },
    ];
    const [a, t, e] = ["auto", "teleop", "end"].map((id) => calc.periods.find((p) => p.id === id));
    const sec = (p, id, label, more) => ({ id, label: p?.label || label, sub: p?.sub || "", fields: [...(p?.items || []).flatMap(fromCalc), ...more.map((q) => ({ ...q }))] });
    return [
      sec(a, "auto", "Autonomous", [
        ...x.auto, f("autoRan", "choice", "How did auto go?", { options: pick("Didn't move", "Stopped early", "Partly worked", "Worked") }),
        f("autoHit", "toggle", "Ran into another robot", { lvl: 3 }), f("sketch", "sketch", "Draw the path they took", { lvl: 1 })]),
      sec(t, "teleop", "TeleOp", [
        ...x.teleop, f("laps", "laps", "Cycle timer", { help: "Tap every time they score. It works out the seconds per cycle." }),
        f("role", "choice", "Mostly", { lvl: 3, options: pick("Scored", "Played defense", "Helped a partner", "Did a bit of everything") })]),
      sec(e, "end", "Endgame", x.end),
      { id: "robot", label: "Robot and drivers", sub: "Fill in right after the match", fields: [
        f("driver", "rating", "Driver skill"), f("speed", "rating", "Speed", { lvl: 3 }), f("defense", "rating", "Defense they played", { lvl: 3, help: "Leave empty if they didn't" }), f("under", "rating", "Scoring while defended", { lvl: 3 }),
        f("trouble", "multi", "Problems", { lvl: 1, options: ["No-show", "Lost connection", "Got stuck", "Tipped over", "Something broke"] }),
        f("minor", "count", "MINOR fouls", { max: 20 }), f("major", "count", "MAJOR fouls", { max: 20 }),
        f("again", "choice", "Would you want them as a partner?", { options: pick("No", "Maybe", "Yes") }),
        f("notes", "text", "Notes", { lvl: 1 })] },
    ];
  }

  const LEVELS = { quick: 1, standard: 2, depth: 3 };
  const TYPES = { count: "Counter", toggle: "Yes / no", choice: "Pick one", multi: "Pick any", rating: "1–5 stars", number: "Number", text: "Text", laps: "Cycle timer" };
  /** The sheet a team sees: the built-in one plus their changes.
      custom: { level, off: {id: true|false}, label: {id}, order: {section: [ids]}, added: {section: [fields]} } */
  function sheet(calc, kind, custom = {}) {
    const lvl = LEVELS[custom.level] || 3;
    return base(calc, kind).map((s) => {
      const all = [...s.fields, ...((custom.added || {})[s.id] || []).map((q) => ({ ...q, lvl: 1, own: true }))];
      const ord = (custom.order || {})[s.id] || [], at = (q, i) => { const k = ord.indexOf(q.id); return k < 0 ? ord.length + i : k; };
      const fields = all.map((q, i) => [at(q, i), { ...q, label: custom.label?.[q.id] || q.label, on: custom.off?.[q.id] == null ? q.lvl <= lvl : !custom.off[q.id] }]).sort((m, n) => m[0] - n[0]).map((m) => m[1]);
      return { ...s, fields };
    });
  }

  const num = (v) => (Number.isFinite(+v) ? +v : 0);
  function fieldPts(q, v) {
    if (v == null) return 0;
    if (q.type === "count") return num(q.pts) * num(v);
    if (q.type === "toggle") return v ? num(q.pts) : 0;
    if (q.type === "choice") return num(q.options?.[v]?.[1]);
    return 0;
  }
  /** Points this robot scored, by section. Hidden fields don't count. */
  function points(sections, v) {
    const out = { total: 0 };
    for (const s of sections) { out[s.id] = s.fields.reduce((t, q) => t + (q.on === false ? 0 : fieldPts(q, v?.[q.id])), 0); out.total += out[s.id]; }
    return out;
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const filled = (v) => !(v == null || v === "" || v === 0 || v === false || (Array.isArray(v) && !v.length));
  const lapAvg = (laps) => (Array.isArray(laps) && laps.length ? mean(laps) : null);

  /** Everything known about one team from its match sheets (all from the same season). */
  function summary(sections, entries) {
    const played = entries.filter((e) => !(e.v?.trouble || []).includes("No-show")), pts = played.map((e) => ({ e, ...points(sections, e.v) }));
    if (!pts.length) return { n: 0, noShow: entries.length, list: [] };
    const avg = (k) => mean(pts.map((p) => p[k] || 0)), totals = pts.map((p) => p.total), m = mean(totals);
    const rate = (id) => mean(played.map((e) => e.v?.[id]).filter((x) => x > 0));
    const ran = played.map((e) => e.v?.autoRan).filter((x) => x != null), trouble = {};
    for (const e of entries) for (const t of e.v?.trouble || []) trouble[t] = (trouble[t] || 0) + 1;
    return {
      n: pts.length, noShow: entries.length - played.length, total: m, auto: avg("auto"), teleop: avg("teleop"), end: avg("end"), best: Math.max(...totals), low: Math.min(...totals),
      sd: totals.length > 1 ? Math.sqrt(totals.reduce((t, x) => t + (x - m) ** 2, 0) / (totals.length - 1)) : null,
      driver: rate("driver"), defense: rate("defense"), autoWorked: ran.length ? ran.filter((x) => x === 3).length / ran.length : null, autoSeen: ran.length,
      cycle: mean(played.map((e) => lapAvg(e.v?.laps)).filter((x) => x != null)), fouls: mean(played.map((e) => num(e.v?.minor) + num(e.v?.major))),
      want: played.filter((e) => e.v?.again === 2).length, trouble, list: pts,
    };
  }
  /** The same thing in plain words. */
  function describe(s) {
    if (!s?.n) return s?.noShow ? ["Didn't show up for the matches you scouted."] : [];
    const r = (x) => String(Math.round(x * 10) / 10), out = [`Scores about ${r(s.total)} points a match alone: ${r(s.auto)} in auto, ${r(s.teleop)} in TeleOp, and ${r(s.end)} at the end.`];
    if (s.n > 2 && s.best > 0) out.push(s.sd <= Math.max(5, s.total * 0.2) ? `Very steady (${r(s.low)} to ${r(s.best)}).` : s.sd > Math.max(10, s.total * 0.5) ? `Swings a lot, from ${r(s.low)} to ${r(s.best)}.` : `Between ${r(s.low)} and ${r(s.best)}.`);
    if (s.autoWorked != null) out.push(`Auto fully worked ${Math.round(s.autoWorked * s.autoSeen)} of ${s.autoSeen} time${s.autoSeen === 1 ? "" : "s"}.`);
    if (s.cycle) out.push(`Scores every ${r(s.cycle)} seconds.`);
    if (s.fouls >= 0.75) out.push(`Watch out: about ${r(s.fouls)} fouls a match.`);
    for (const [t, n] of Object.entries(s.trouble)) out.push(t === "No-show" ? `Missed ${n} match${n === 1 ? "" : "es"}.` : `${t} in ${n} of ${s.n + s.noShow}.`);
    return out;
  }

  /** Who scouts which robot: shares the work evenly and gives breaks. Returns [{ m, seats: [{ team, color, who }] }].
      Our own robot isn't scouted. */
  function assign(matches, names, us) {
    const load = names.map(() => 0), last = names.map(() => -9);
    return matches.map((m, i) => {
      const used = new Set(), robots = [...m.red.map((t) => [t, "red"]), ...m.blue.map((t) => [t, "blue"])].filter(([t]) => t !== us);
      return { m, seats: robots.map(([team, color]) => {
        const k = names.map((_, j) => j).filter((j) => !used.has(j)).sort((a, b) => load[a] - load[b] || last[a] - last[b] || a - b)[0];
        if (k == null) return { team, color, who: null };
        used.add(k); load[k]++; last[k] = i; return { team, color, who: names[k] };
      }) };
    });
  }
  /** The team in a seat ("red1", "blue2"…) for a match, from the schedule. */
  const seatTeam = (m, seat) => (m && /^(red|blue)\d$/.test(seat) ? m[seat.slice(0, -1)]?.[+seat.slice(-1) - 1] ?? null : null);

  /** A spreadsheet (CSV) of entries. Text that a spreadsheet could run as a formula is made safe. */
  function csv(sections, entries) {
    const cols = sections.flatMap((s) => s.fields.filter((q) => q.type !== "sketch").map((q) => ({ s, q })));
    const cell = (q, v) => (v == null ? "" : q.type === "choice" ? q.options?.[v]?.[0] ?? "" : q.type === "toggle" ? (v ? "Yes" : "No") : q.type === "laps" ? (lapAvg(v)?.toFixed(1) ?? "") : Array.isArray(v) ? v.join("; ") : v);
    const safe = (v) => { let t = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const rows = [["Season", "Event", "Team", "Match", "Alliance", "Scout", "Time", "Points", ...cols.map(({ s, q }) => `${s.label}: ${q.label}`)]];
    for (const e of entries) rows.push([e.y, e.ev || "", e.t, e.m || "", e.a || "", e.by || "", new Date(e.at - new Date(e.at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace("T", " "), e.k === "p" ? "" : points(sections, e.v).total, ...cols.map(({ q }) => cell(q, e.v?.[q.id]))]);
    return rows.map((r) => r.map(safe).join(",")).join("\r\n");
  }

  /** Adds sheets from another device. Same sheet twice: the newer copy wins. Anything malformed is dropped. */
  function merge(mine, incoming) {
    const by = new Map(mine.map((e) => [e.id, e])); let added = 0, updated = 0;
    for (const e of Array.isArray(incoming) ? incoming : []) {
      const x = cleanEntry(e); if (!x) continue;
      const old = by.get(x.id); if (!old) { by.set(x.id, x); added++; } else if (x.at > old.at) { by.set(x.id, x); updated++; }
    }
    return { entries: [...by.values()], added, updated };
  }
  /** One question a team added, or null if it isn't usable. Shared setups go through here too. */
  function cleanField(q) {
    if (!q || typeof q !== "object" || !/^own\w{1,30}$/.test(q.id || "") || !Object.hasOwn(TYPES, q.type) || q.type === "laps") return null;
    const label = str(q.label, 80).trim(); if (!label) return null;
    const out = { id: q.id, type: q.type, label };
    if (q.type === "count" || q.type === "toggle") out.pts = Math.max(0, Math.min(200, num(q.pts)));
    if (q.type === "choice" || q.type === "multi") {
      const names = (Array.isArray(q.options) ? q.options : []).slice(0, 12).map((o) => str(Array.isArray(o) ? o[0] : o, 60).trim()).filter(Boolean); if (names.length < 2) return null;
      out.options = q.type === "choice" ? names.map((n) => [n, 0]) : names;
    }
    return out;
  }
  function cleanCustom(c) {
    const out = {}, ok = (k) => /^\w{1,40}$/.test(k) && k !== "__proto__", each = (o, fn) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k]) => ok(k)).slice(0, 300).map(([k, v]) => [k, fn(v)]));
    if (Object.hasOwn(LEVELS, c?.level)) out.level = c.level;
    if (c?.off) out.off = each(c.off, (v) => !!v);
    if (c?.label) out.label = each(c.label, (v) => str(v, 80));
    if (c?.order) out.order = each(c.order, (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && ok(x)).slice(0, 200) : []));
    if (c?.added) out.added = each(c.added, (v) => (Array.isArray(v) ? v.slice(0, 40).map(cleanField).filter(Boolean) : []));
    return out;
  }
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  function cleanEntry(e) {
    if (!e || typeof e !== "object" || !/^[\w-]{4,40}$/.test(e.id || "")) return null;
    const y = +e.y, t = +e.t; if (!(y >= 2017 && y < 2100) || !(t > 0 && t < 1e6) || !Number.isFinite(+e.at)) return null;
    const v = {};
    for (const [k, x] of Object.entries(e.v && typeof e.v === "object" ? e.v : {})) {
      if (!/^\w{1,40}$/.test(k) || k === "__proto__") continue;
      if (typeof x === "number" ? Number.isFinite(x) : typeof x === "boolean") v[k] = x;
      else if (typeof x === "string") v[k] = x.slice(0, 2000);
      else if (Array.isArray(x) && k === "laps") v[k] = x.slice(0, 60).filter((q) => Number.isFinite(q) && q > 0);
      else if (Array.isArray(x)) v[k] = x.slice(0, 60).filter((q) => typeof q === "string" || Number.isFinite(q)).map((q) => (typeof q === "string" ? q.slice(0, 80) : q));
      else if (x && typeof x === "object" && k === "sketch") v[k] = cleanSketch(x);
    }
    for (const k of ["trouble", "laps"]) if (v[k] != null && !Array.isArray(v[k])) delete v[k]; // the answers other parts of the site read must be the right kind
    for (const k of ["driver", "defense", "autoRan", "again", "minor", "major"]) if (v[k] != null && typeof v[k] !== "number") delete v[k];
    return { id: e.id, y, k: e.k === "p" ? "p" : "m", ev: str(e.ev, 40), t, m: +e.m > 0 ? Math.floor(+e.m) : 0, a: e.a === "red" || e.a === "blue" ? e.a : "", by: str(e.by, 30), at: +e.at, v };
  }

  /* ---------------- Autonomous paths ----------------
     { routes: [{ h: starting heading in degrees (0 = right, 90 = away from the audience), pts: [[x, y, stop?, seconds?], …] }] }
     Inches from the middle of the field: x to the right, y away from the audience. The first point is the start. */
  const STOPS = { S: { label: "Score", secs: 1 }, P: { label: "Pick up", secs: 1 }, W: { label: "Wait", secs: 2 }, E: { label: "Park", secs: 0 } };
  const lim = (v) => Math.max(-72, Math.min(72, Math.round(v * 2) / 2));
  function cleanSketch(s) {
    const routes = (Array.isArray(s?.routes) ? s.routes : []).slice(0, 4).map((r) => ({
      h: Number.isFinite(+r?.h) ? ((Math.round(+r.h) % 360) + 360) % 360 : 90,
      pts: (Array.isArray(r?.pts) ? r.pts : []).slice(0, 200).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => (Object.hasOwn(STOPS, p[2]) ? [lim(p[0]), lim(p[1]), p[2], Math.max(0, Math.min(30, num(p[3])))] : [lim(p[0]), lim(p[1])])),
    }));
    return { routes: routes.length ? routes : [{ h: 90, pts: [] }] };
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** Fewer points, same shape (Ramer–Douglas–Peucker). */
  function simplify(pts, eps = 1.2) {
    if (pts.length < 3) return pts.slice();
    const [a, b] = [pts[0], pts[pts.length - 1]], L = dist(a, b) || 1e-9; let worst = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = dist(a, b) < 1e-6 ? dist(pts[i], a) : Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
      if (d > worst) { worst = d; at = i; }
    }
    return worst <= eps ? [a, b] : [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
  }
  const routeLength = (pts) => pts.slice(1).reduce((t, p, i) => t + dist(pts[i], p), 0);
  const routeTime = (pts, speed = 30) => routeLength(pts) / Math.max(1, speed) + pts.reduce((t, p) => t + (p[2] ? num(p[3]) : 0), 0);
  /** Where the robot is after `t` seconds: { x, y, h, stop, done }. */
  function routeAt(route, t, speed = 30, follow = false) {
    const p = route.pts; if (!p.length) return null;
    let h = route.h, left = t;
    for (let i = 0; i < p.length; i++) {
      if (i) {
        const L = dist(p[i - 1], p[i]), d = L / speed; if (follow && L > 0.5) h = (Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) * 180) / Math.PI;
        if (left < d) { const k = left / d; return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k, h, stop: "", done: false }; }
        left -= d;
      }
      const wait = p[i][2] ? num(p[i][3]) : 0; if (left < wait) return { x: p[i][0], y: p[i][1], h, stop: p[i][2], done: false }; left -= wait;
    }
    const z = p[p.length - 1]; return { x: z[0], y: z[1], h, stop: z[2] || "", done: true };
  }
  /** The same path for the other alliance. */
  function flip(route, how) {
    return how === "rotate" ? { h: (route.h + 180) % 360, pts: route.pts.map((p) => [-p[0], -p[1], ...p.slice(2)].map((v) => (v === 0 ? 0 : v))) }
      : { h: (540 - route.h) % 360, pts: route.pts.map((p) => [p[0] === 0 ? 0 : -p[0], ...p.slice(1)]) };
  }
  /** Would two robots on these paths touch? Both start together and drive at `speed`.
      Returns { start: they begin in the same place, at: seconds in (or null), gap: closest the two centers get }. */
  function clash(a, b, speed = 30) {
    if (!a?.pts?.length || !b?.pts?.length) return null;
    const end = Math.min(30, Math.max(routeTime(a.pts, speed), routeTime(b.pts, speed))), start = dist(a.pts[0], b.pts[0]) < 18; let gap = Infinity, at = null;
    for (let t = 0; t <= end + 0.001; t += 0.1) { const p = routeAt(a, t, speed), q = routeAt(b, t, speed), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < gap) gap = d; if (d < 18 && at == null) at = Math.round(t * 10) / 10; }
    return { start, at, gap };
  }
  /** Road Runner 1.0 code for a route. */
  function toRoadRunner(route) {
    const p = route.pts; if (p.length < 2) return "";
    const n = (v) => String(Math.round(v * 10) / 10), out = [`Action auto = drive.actionBuilder(new Pose2d(${n(p[0][0])}, ${n(p[0][1])}, Math.toRadians(${n(route.h)})))`];
    const stop = (q) => { if (q[2] && q[3]) out.push(`        .waitSeconds(${n(q[3])}) // ${STOPS[q[2]].label.toLowerCase()}`); else if (q[2]) out.push(`        // ${STOPS[q[2]].label.toLowerCase()} here`); };
    stop(p[0]); for (const q of p.slice(1)) { out.push(`        .strafeTo(new Vector2d(${n(q[0])}, ${n(q[1])}))`); stop(q); }
    out.push("        .build();"); return out.join("\n");
  }

  const SheetModel = { EXTRAS, extras, base, sheet, points, fieldPts, summary, describe, assign, seatTeam, csv, merge, cleanEntry, cleanField, cleanCustom, cleanSketch, filled, lapAvg, simplify, routeLength, routeTime, routeAt, flip, clash, toRoadRunner, STOPS, TYPES, LEVELS };
  if (typeof module === "object" && module.exports) module.exports = SheetModel; else root.SheetModel = SheetModel;
})(typeof window !== "undefined" ? window : globalThis);
