/* ==========================================================================
   Steel Surge — what the match timer says, season by season
   Two kinds of line:
   · official: the words in FIRST's own documents. "Drivers, pick up your controllers, 3-2-1" is in the
     "Audio cues" table (Table 9-1) of the 2024–25, 2025–26, and 2026–27 Competition Manuals; "This match
     begins in 3, 2, 1, go" was added in 2026–27. The "3, 2, 1, go" start and the announcer's 1 minute,
     30 seconds, 10 seconds, and last-3-seconds calls are from the 2026–27 Emcee and Game Announcer Manual.
     Older game manuals don't list any spoken words, so those seasons use the same ones.
   · ours: calls we wrote for each game, from its real scoring tasks. FIRST has no season-by-season script.
   To change what's said about a game, edit SEASONS. Keep a line under about 60 letters so it ends in time.
   ========================================================================== */
(function (root) {
  "use strict";
  // auto: as autonomous starts. tele: as TeleOp starts. one: 1 minute left (optional). end: as the last warning sounds.
  const SEASONS = {
    2026: { tele: "Pollen and nectar into the hive!", one: "The flowers are unlocked!", end: "Park in the loading zone!" },
    2025: { auto: "Launch those artifacts, and match the motif!", tele: "Fill the ramp, and build your pattern!", end: "Return to base!" },
    2024: { auto: "Samples in the baskets, specimens on the chambers!", tele: "Go for the high basket and the high chamber!", end: "Time to ascend!" },
    2023: { auto: "Purple pixel to the spike mark, yellow to the backdrop!", tele: "Fill the backdrop, and make those mosaics!", end: "Launch your drones, and hang from the rigging!" },
    2022: { auto: "Read the signal, and park in the right zone!", tele: "Cones on the junctions. Connect your circuit!", end: "Beacons on, and finish that circuit!" },
    2021: { auto: "Deliver the duck, and place your pre-load box!", tele: "Load the freight onto the shipping hubs!", end: "Ducks off the carousel, and cap your hub!" },
    2020: { auto: "Wobble goal to the target zone!", tele: "Rings in the high goal!", end: "Power shots and wobble goals!" },
    2019: { auto: "Find the skystones, and move the foundation!", tele: "Deliver the stones, and build that skyscraper!", end: "Capstones on, foundation out, and park!" },
    2018: { auto: "Land, find the gold mineral, and claim the depot!", tele: "Minerals into the right cargo holds!", end: "Get back to the lander, and latch on!" },
    2017: { auto: "Knock off the right jewel, and use the key!", tele: "Glyphs in the cryptobox. Finish that cipher!", end: "Relics out, then balance on the stone!" },
  };
  const LEVELS = { announcer: "Announcer (all lines)", official: "Official lines only", off: "Off" };
  /** Seconds of countdown before a run. BIOBUZZ's official start line needs a little longer. */
  const lead = (year, level) => (level !== "off" && year >= 2026 ? 6 : 3);
  /** Every line for a run of match-model's plan(), in order: [{ at, text, official }]. Below zero is before the start. */
  function lines(plan, year, level = "announcer") {
    if (level === "off") return [];
    const l = [], add = (at, text, official = false) => l.push({ at, text, official }), S = SEASONS[year] || {}, part = (id) => plan.parts.find((p) => p.id === id), all = level === "announcer";
    const count = (t) => ["Three", "Two", "One"].forEach((w, i) => add(t - 3 + i, w, true));
    if (year >= 2026) add(-6, "This match begins in", true); count(0); add(0, "Go!", true);
    const swap = part("swap"); if (swap) { add(swap.from + 1, "Drivers, pick up your controllers", true); count(swap.to); }
    if (!all) return l;
    if (part("auto") && S.auto) add(1.5, S.auto);
    const from = (part("teleop") || part("end"))?.from; if (from == null) return l;
    const len = plan.total - from, last = year >= 2025 ? 20 : 30, left = (n, text, official) => { const t = plan.total - n; if (t >= from) add(t + (t === from ? 1.5 : 0.8), text, official); }; // just after the sound, so both are heard
    if (part("teleop") && S.tele) add(from + 2, S.tele);
    left(60, `One minute left.${S.one ? ` ${S.one}` : ""}`, !S.one); if (last === 20) left(30, "Thirty seconds", true);
    left(last, `${last === 20 ? "Twenty" : "Thirty"} seconds. ${S.end || ""}`.trim()); if (len > 10) add(plan.total - 10, "Ten seconds", true); count(plan.total);
    return l.sort((a, b) => a.at - b.at);
  }
  /* Recorded voices: assets/audio/<id>/<clip name>.mp3, made by tools/record_voice.py with Kokoro, a free
     (Apache 2.0) voice model. Change a line and it needs recording again; until then that run uses the device's voice. */
  const SPEAKERS = { ftc: "FTC style", neutral: "Neutral", deep: "Neutral, deeper", device: "This device's voice" };
  const RECORDED = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
  const clip = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  /** Every different line that can be said in these seasons, for recording. plans: MatchModel.plan for each way to run it. */
  const script = (plans, years = RECORDED) => [...new Set(years.flatMap((y) => plans(y).flatMap((p) => lines(p, y).map((l) => l.text))))];
  /** The most natural English voice a device has. Newer ones say so in their name; the old built-in ones sound like a robot. */
  const GOOD = [/natural|neural/i, /premium/i, /enhanced|siri/i, /^google us english/i, /google.*english/i, /^(ava|samantha|allison|evan|nathan|zoe|aria|jenny|guy)\b/i, /mark|zira/i];
  function best(voices) {
    const rank = (v) => { const i = GOOD.findIndex((g) => g.test(v.name)); return (i < 0 ? GOOD.length : i) + (/^en[-_]US/i.test(v.lang) ? 0 : 0.5); };
    return [...voices].filter((v) => /^en/i.test(v.lang)).sort((a, b) => rank(a) - rank(b))[0] || null;
  }
  const Voice = { SEASONS, LEVELS, SPEAKERS, RECORDED, lead, lines, clip, script, best };
  if (typeof module === "object" && module.exports) module.exports = Voice; else root.MatchVoice = Voice;
})(typeof window === "undefined" ? globalThis : window);
