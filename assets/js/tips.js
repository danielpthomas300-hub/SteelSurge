/* ==========================================================================
   Steel Surge — explanations that pop up over a tool or button
   Point at it with a mouse, reach it with the Tab key, or press and hold on a
   touchscreen. To add or change one, edit the lists below: a CSS selector,
   then the words. The first match wins.
   ========================================================================== */
(() => {
  "use strict";
  const MATCH_TOOLS = [
    // The seven tools
    ["#mt-tab-calc", "Add up a match score for any FTC game since 2017–18, for one alliance or both."],
    ["#mt-tab-time", "Practice with a real match clock and sounds, and time how fast your robot scores."],
    ["#mt-tab-day", "See your next match, track batteries and repairs, check your robot for inspection, and follow the playoffs."],
    ["#mt-tab-scout", "Look up an event's teams, take notes on them, and build your alliance pick list."],
    ["#mt-tab-sheet", "Count what one robot does in a match, draw its autonomous path, and compare teams."],
    ["#mt-tab-port", "Check your engineering portfolio against the judging rules before you turn it in."],
    ["#mt-tab-bot", "Work out speed, gear ratios, encoder ticks, arm strength, and shooter settings."],
    // Score calculator
    ['[data-side="us"]', "Score your own alliance. The number is its total so far."],
    ['[data-side="them"]', "Score the alliance you're playing against, to see who wins."],
    ["#calc-coach > summary", "The quickest ways to win, reach your goal score, or earn each ranking point."],
    ["#calc-goal", "Type the score you want. You'll see how many more of each task gets you there."],
    ["#calc-opp", "Type the other alliance's final score if you don't want to count it piece by piece."],
    ["#calc-share", "Copies a link that opens this exact score on any device."],
    ["#calc-undo", "Takes back your last change."],
    ["#calc-reset", "Sets everything to zero for this season. Undo brings it back."],
    ["#calc-log-label", "An optional name for this run, so you can tell your runs apart later."],
    ["#calc-log-form button", "Saves this score on this device, so you can see if you're improving."],
    ["[data-log-load]", "Puts this saved run back into the calculator."],
    ["[data-log-del]", "Deletes this saved run."],
    ["[data-log-csv]", "Downloads your saved runs as a file you can open in a spreadsheet."],
    ["[data-log-clear]", "Deletes every saved run for this season from this device."],
    ["#calc-jump", "Jumps to the points breakdown and ranking points."],
    // Match timer
    ['#matchtimer [data-set="year"]', "The endgame starts at a different time in some seasons, so pick the game you're playing."],
    ['#matchtimer [data-set="mode"]', "Run a whole match, or practice just one part of it."],
    ['#matchtimer [data-set="rest"]', "Starts another run by itself after a rest, so nobody has to walk back to the screen."],
    ["#matchtimer .tm-check:has([data-set=sound])", "Plays a sound at each point where a real match has one."],
    ['#matchtimer [data-set="voice"]', "Announcer calls the match with lines for this game. Official says only what FIRST's own system and emcee say."],
    ['#matchtimer [data-set="speaker"]', "Who says the lines. FTC style sounds a bit like the voice at real events. The neutral ones are calmer. Your device's own voice may sound more like a robot."],
    ["#matchtimer .tm-lines > summary", "Every line for this season and when it's said. You can play each one."],
    ["#matchtimer [data-hear]", "Plays this line now."],
    ["#matchtimer [data-go]", "Starts after a 3-second countdown. Press it again to stop early."],
    ["#matchtimer [data-tap]", "Tap each time the robot finishes scoring. A cycle is one trip to pick up and score."],
    ["#matchtimer [data-untap]", "Takes back the last cycle, if you tapped by mistake."],
    ["#matchtimer [data-full]", "Fills the screen with the clock so the whole room can see it."],
    ["#matchtimer [data-track]", "The whole match from start to finish. Each bright line is a cycle you tapped."],
    ["#matchtimer [data-score]", "Opens the score calculator. When you save the score there, it's added to this run too."],
    ["#matchtimer [data-wipe]", "Deletes these saved runs from this device."],
    ['#matchtimer [data-run="score"]', "The points from this run, if you already know them."],
    ['#matchtimer [data-run="tag"]', "Who drove, or what you changed. You can look at just those runs later."],
    ['#matchtimer [data-chart="n"]', "Shows how many times the robot scored in a run. Higher is better."],
    ['#matchtimer [data-chart="avg"]', "Shows the average time for one cycle. Lower is better."],
    ['#matchtimer [data-chart="score"]', "Shows the points you saved for your runs."],
    ["#matchtimer [data-only]", "Shows only the runs with this driver or label."],
    ["#matchtimer [data-csv]", "Downloads your runs as a file you can open in a spreadsheet."],
    ["#matchtimer [data-drop]", "Deletes this run."],
    // Event day
    ["#eventday [data-refresh]", "Gets the latest schedule, scores, and rankings."],
    ["#eventday [data-leave]", "Pick a different event."],
    ["#eventday [data-team]", "Opens this team in Event scouting, with their stats and your notes."],
    ['#teamroom [data-form="start"]', "Makes a code that others type to join you."],
    ['#teamroom [data-form="join"]', "Type the 6 letters from whoever started the room."],
    ['#teamroom [data-form="people"]', "See who's here, and add someone with a QR code."],
    ["#teamroom [data-share]", "Gives each person a different robot, so nobody watches the same one."],
    ["#teamroom [data-leave]", "You keep a copy of everything."],
    ["#teamroom [data-takeover]", "Use this if the host is gone. Everyone else reconnects to you."],
    ["#matchtimer [data-scrim-on]", "Turns the timer into a scoreboard for a practice match."],
    ["#matchtimer [data-final]", "Locks the score, shows who won, and adds it to the standings."],
    ["#matchtimer [data-clear]", "Goes back to zero, or lets you fix a final score."],
    ['#sheets [data-lib="pedro"]', "A popular library that follows smooth paths."],
    ['#sheets [data-lib="rr"]', "Another popular library for driving paths."],
    ["#sheets [data-myspeed]", "Fills in the speed from the motors and wheels you picked there."],
    ['#sheets [data-bot="h"]', "Some parts of the field are high enough for a short robot to go under."],
    ['#sheets [data-bot="v"]', "The fastest it drives in autonomous, usually slower than its true top speed."],
    ['#sheets [data-bot="a"]', "How quickly it gets up to speed. Lower is gentler and slips less."],
    ["#sheets [data-showat]", "Shows the robot on the map at that moment."],
    ['.pc-nav [data-pane="next"]', "Your next match, who you play with and against, and the pre-match checklist."],
    ['.pc-bar', "What the pit knows about your next match: the battery to use, and anything that's still broken."],
    ['.pc-nav [data-pane="pit"]', "Which battery to use next, and a list of what broke and how you fixed it."],
    ['.pc-nav [data-pane="check"]', "The robot rules to check before an inspector does, with a size checker."],
    ['.pc-nav [data-pane="play"]', "The playoff bracket, and where a win or a loss sends you."],
    ['#pitcrew [data-bat][data-to="robot"]', "Marks this battery as the one in the robot. The one that was in there moves to Needs charging."],
    ['#pitcrew [data-bat][data-to="used"]', "Moves it to the batteries that need charging."],
    ['#pitcrew [data-bat][data-to="charging"]', "Remembers when it went on the charger."],
    ['#pitcrew [data-bat][data-to="ready"]', "Moves it to the charged batteries."],
    ['#pitcrew [data-bat][data-to="bad"]', "Keeps it on the list, but never suggests it."],
    ["#pitcrew [data-copy]", "Copies every repair as text, oldest first."],
    ['#pitcrew [data-fix][data-to="watch"]', "It works for now, but look at it again before the next match."],
    ["#pitcrew [data-clearcheck]", "Clears every tick. You can undo it."],
    ["#pitcrew [data-over]", "Clears this bracket, so you can start another. You can undo it."],
    ["#pitcrew [data-ranks]", "Puts the top teams in as captains. Change them if a captain gets picked by someone else."],
    ["#pitcrew [data-us]", "Marks our alliance in the bracket."],
    ["#eventday [data-jump]", "Goes down to the pre-match checklist."],
    ["#eventday [data-brief]", "Opens the longer version in Event scouting."],
    ["#eventday [data-reset]", "Clears every tick, so you can start over for the next match."],
    ["#eventday [data-unreset]", "Puts your ticks back."],
    ["#eventday [data-edit]", "Add, remove, reorder, or reword the items."],
    ["#eventday [data-original]", "Goes back to the list that came with the page."],
    // Event scouting
    ['#scout [data-view="teams"]', "Every team at the event with its rank, record, and scoring stats."],
    ['#scout [data-view="brief"]', "Who you play with and against next, and what to expect from them."],
    ['#scout [data-view="matches"]', "The match schedule, with results and predicted scores."],
    ['#scout [data-view="proj"]', "An estimate of where teams will finish in the rankings."],
    ['#scout [data-view="alli"]', "Plays out alliance selection to show who might pick whom."],
    ['#scout [data-view="picks"]', "Teams in the order you might want to pick them. Cross off teams as they're taken."],
    ['#scout [data-view="share"]', "Send your notes to other scouts, or save a copy."],
    ["#scout [data-refresh]", "Gets the latest scores and rankings."],
    ["#scout [data-change]", "Pick a different event."],
    ['#scout [data-sort="n"]', "Sort by team number."],
    ['#scout [data-sort="rank"]', "Place in the qualification rankings. Click to sort."],
    ['#scout [data-sort="rec"]', "Wins, losses, and ties. Click to sort."],
    ['#scout [data-sort="opr"]', "OPR: about how many points this team adds to its alliance. Click to sort."],
    ['#scout [data-sort="auto"]', "The part of OPR scored in autonomous. Click to sort."],
    ['#scout [data-sort="dc"]', "The part of OPR scored in TeleOp. Click to sort."],
    ['#scout [data-sort="low"]', "About how much this team adds in a bad match. Click to sort."],
    ['#scout [data-sort="cons"]', "How alike the team's matches are. A higher number means fewer surprises. Click to sort."],
    ['#scout [data-sort="max"]', "The best match score this team has been part of. Click to sort."],
    ['[data-flag="want"]', "Marks this team as one you'd like to pick."],
    ['[data-flag="avoid"]', "Marks this team as one you don't want to pick."],
    ["[data-rate]", "How often the robot works without breaking down. 5 is best."],
    ["#scout [data-pick][data-st]", "Marks this team as already picked, so you can skip it. Press again to undo."],
    ["#scout [data-clearpicks]", "Puts every crossed-off team back on the list."],
    ["#scout [data-sharelink]", "Copies a link with your notes. Scouts who open it can add them to their own."],
    ["#scout [data-dl]", "Saves your notes as a file, in case this device is lost."],
    // Scouting sheets
    ['#sheets [data-view="match"]', "Fill this in while you watch one robot play a match."],
    ['#sheets [data-view="pit"]', "Questions to ask a team when you visit them in the pits."],
    ['#sheets [data-view="results"]', "Averages for every team you've scouted, side by side."],
    ['#sheets [data-view="picks"]', "Ranks the teams you've scouted by what matters most to you."],
    ['#sheets [data-view="plan"]', "Shows who should win a match, what to watch for, and room for your plan."],
    ['#sheets [data-view="check"]', "Finds sheets that look wrong and teams nobody has watched yet."],
    ['#sheets [data-mark="want"]', "Marks a team you'd like to pick."],
    ['#sheets [data-mark="no"]', "Moves this team to the bottom of your list."],
    ['#sheets [data-mark="gone"]', "Another alliance picked them. The next team moves up."],
    ["#sheets [data-wreset]", "Puts the sliders back where they started."],
    ["#sheets [data-copypicks]", "Copies the list in order, to paste into a message."],
    ["#sheets [data-printplan]", "Prints one page to take to the field."],
    ['#sheets [data-view="planner"]', "Draw an autonomous path and see if it fits in 30 seconds."],
    ['#sheets [data-view="custom"]', "Choose what your sheet asks, and add your own questions."],
    ['#sheets [data-view="share"]', "Combine sheets from several scouts, back them up, or print paper ones."],
    ["#sheets [data-fullscreen]", "Fills the screen with the sheet, so there's less to tap by mistake."],
    ["#sheets [data-clock-btn]", "Starts a match clock on the sheet, so you know which part of the match it is."],
    ["#sheets [data-lapstop]", "Clears the cycle times for this robot."],
    ["#sheets [data-lap]", "Press each time the robot scores. It works out the average time per cycle."],
    ["#sheets [data-save]", "Saves this sheet on this device."],
    ["#sheets [data-undo-v]", "Takes back your last change."],
    ["#sheets [data-wipe]", "Empties this sheet. Sheets you've saved stay."],
    ["#sheets [data-csv]", "Downloads the sheets as a file you can open in a spreadsheet."],
    ["#sheets [data-link]", "Copies a link that holds your sheets, to send to another scout."],
    ["#sheets [data-backup]", "Saves every sheet to a file, in case this device is lost."],
    ["#sheets [data-pickfile]", "Adds the sheets from a backup file."],
    ["#sheets [data-sharesetup]", "Copies a link that gives other scouts the same questions as you."],
    ["#sheets [data-creset]", "Goes back to the questions that came with the sheet."],
    ["#sheets [data-print]", "Prints empty sheets to fill in with a pen."],
    ["#sheets [data-wipeall]", "Deletes every sheet for this season from this device."],
    ["#sheets [data-newplan]", "Starts an empty path. Your other paths are kept."],
    ["#sheets [data-png]", "Saves the path as a picture."],
    ['[data-level="quick"]', "Only the main questions. Good for a new scout."],
    ['[data-level="standard"]', "The middle choice: more than Quick, less than In depth."],
    ['[data-level="depth"]', "Every question. Best when one scout watches one robot."],
    // Drawing an autonomous path
    ['.as [data-tool="draw"]', "Tap where the robot starts, then drag or tap to draw where it goes."],
    ['.as [data-tool="move"]', "Drag a point to a new place."],
    ['.as [data-tool="erase"]', "Tap a point to remove it."],
    ['.as [data-tool="S"]', "Marks where the robot stops to score. Counts as 1 second."],
    ['.as [data-tool="P"]', "Marks where the robot picks something up. Counts as 1 second."],
    ['.as [data-tool="W"]', "Marks where the robot waits. Counts as 2 seconds."],
    ['.as [data-tool="E"]', "Marks where the robot parks at the end."],
    [".as [data-undo]", "Takes back your last change."], [".as [data-redo]", "Puts back what you just undid."],
    [".as [data-turn]", "Turns the robot 45 degrees at its starting spot."],
    [".as [data-play]", "Shows the robot driving the path."],
    [".as [data-flip]", "Makes the same path for the other alliance's side of the field."],
    [".as [data-clear]", "Erases this path."],
    [".as [data-addroute]", "Draws a second path on the same field."],
    // Portfolio check
    ["#portfolio [data-sample]", "Shows what a finished report looks like, using a made-up portfolio."],
    ["#portfolio [data-readpics]", "Finds words inside photos and screenshots. This can take a minute."],
    ["#portfolio [data-copy]", "Copies the report as text, to paste into a message or document."],
    ["#portfolio [data-clearhist]", "Deletes the record of your past checks from this device."],
    // Robot calculators
    ['#robotcalc [data-tool="dt"]', "How fast your robot can drive, and how hard it can push."],
    ['#robotcalc [data-tool="enc"]', "How many encoder ticks make an inch or a degree, for writing autonomous code."],
    ['#robotcalc [data-tool="mec"]', "How the four mecanum wheels work together to drive in any direction."],
    ['#robotcalc [data-tool="arm"]', "Whether your motor can hold up the arm or lift."],
    ['#robotcalc [data-tool="sh"]', "How fast a flywheel has to spin to score from a distance."],
    ['#robotcalc [data-tool="find"]', "Say what your robot has to do, and it finds motors and gears that can do it."],
    ['#robotcalc [data-tool="sv"]', "Whether a servo is strong enough for your claw or small arm."],
    ['#robotcalc [data-tool="au"]', "Adds up your autonomous, step by step, to see if it fits in 30 seconds."],
    ['#robotcalc [data-tool="sp"]', "How far apart to put two shafts so the belt, chain, or gears fit."],
    ['#robotcalc [data-tool="pw"]', "How much current your whole robot uses, and how long a battery lasts."],
    ["#robotcalc [data-take]", "Opens the full calculator with this motor and your numbers filled in."],
    ["#robotcalc [data-notes]", "Copies your numbers and the answers as text, for your engineering notebook."],
    ["#robotcalc [data-saverobot] button", "Keeps the numbers from every calculator under this name."],
    ["#robotcalc [data-loadrobot]", "Puts this robot's numbers back in every calculator."],
    ["#robotcalc [data-fromdrive]", "Fills in the speeds using your motor and wheels from the Drivetrain calculator."],
    ["#robotcalc [data-addrow]", "Adds a line to the list."],
    ["#robotcalc [data-stage]", "Adds another pair of gears, sprockets, or pulleys after the motor."],
    ["#robotcalc [data-share]", "Copies a link that opens this calculator with your numbers in it."],
    ["#robotcalc [data-reset]", "Puts the starting numbers back."],
  ];
  const ONLINE = [
    ["[data-online]", "Play this game against up to 7 friends, each on their own device."],
    [".on-card [data-edit].on-picbtn, .overlay [data-edit].on-picbtn", "Change the picture other players see."],
    [".overlay .on-join button", "Goes into the room that has this code."],
    ["[data-share-room]", "Opens your device's share menu, to send friends a link to this room."],
    [".on-card [data-copy]", "Copies a link that brings friends straight to this room."],
    ["[data-qr]", "Shows a code friends can scan with a phone camera to join."],
    [".on-set [data-lv]", "How hard the game is. It's the same for everyone in the room."],
    [".on-set [data-secs]", "How long the match lasts."],
    ["[data-ready]", "Tells the player who made the room that you're set. They start the match."],
    ["[data-kick]", "Takes this player out of the room."],
    ["[data-lobby]", "Goes back to the room, to change the difficulty or time limit."],
    ["[data-react]", "Everyone in the room sees this next to your name for a moment."],
    [".overlay .overlay-actions [data-edit]", "Change your name or picture."],
    [".on-board button", "Leaves the match. Your friends can keep playing."],
  ];
  const game = document.getElementById("game"), scope = game || document.getElementById("main") || document.body, LIST = game ? ONLINE : MATCH_TOOLS, ANY = LIST.map((x) => x[0]).join(",") + (game ? "" : ",.calc-help");
  const DELAY = 350, HOLD = 500;

  const tip = document.createElement("div"); tip.className = "ss-tip"; tip.id = "ss-tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
  let on = null, over = null, timer = 0, bye = 0, watch = 0, block = false, start = null, key = 0, spot = "";
  /** What to say about an element, or "" for nothing. */
  function words(el) {
    if (el.matches(".calc-help")) { const t = el.closest(".calc-item")?.querySelector(".calc-help-text"); return t?.hidden ? t.textContent : ""; } // the rule, unless it's already open
    return LIST.find(([s]) => el.matches(s))?.[1] || "";
  }
  /** Greyed-out buttons don't get mouse events in every browser, so look for one under the pointer. */
  const grey = (e) => [...(e.target.closest?.(".calc-actions, .tm-actions, .overlay-actions, .sh-btns, .sh-bar, .as-foot, .sc-share-btns, section, form") || e.target).querySelectorAll?.("button:disabled") || []].find((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  const find = (t) => { const el = t?.closest?.(ANY); return el && (scope.contains(el) || el.closest("dialog")) ? el : null; };
  function show(el) {
    const text = el.isConnected && words(el); if (!text) return; hide(); on = el; el.removeAttribute("title"); // the browser's own pop-up would cover ours
    const full = document.fullscreenElement; (el.closest("dialog[open]") || (full?.contains(el) ? full : el.closest("main") || document.body)).append(tip); // so it's drawn on top there too
    tip.textContent = text; tip.hidden = false; tip.style.left = tip.style.top = "0px";
    el.setAttribute("aria-describedby", [el.getAttribute("aria-describedby"), "ss-tip"].filter(Boolean).join(" "));
    place(); watch = setInterval(() => { if (!on?.isConnected || !on.getClientRects().length) hide(); }, 250);
  }
  function place() {
    const r = on.getBoundingClientRect(), t = tip.getBoundingClientRect(), z = t.width / tip.offsetWidth || 1, gap = 8, w = document.documentElement.clientWidth; // z: the larger-text setting zooms the page
    const x = Math.max(gap, Math.min(w - t.width - gap, r.left + r.width / 2 - t.width / 2)), above = r.top - t.height - gap, below = r.bottom + gap;
    const y = below + t.height <= innerHeight - gap ? below : above >= gap ? above : Math.max(gap, innerHeight - t.height - gap);
    tip.style.left = `${(x - t.left) / z}px`; tip.style.top = `${(y - t.top) / z}px`;
  }
  function hide() {
    clearTimeout(timer); clearTimeout(bye); clearInterval(watch); if (!on) return;
    const ids = (on.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== "ss-tip").join(" "); ids ? on.setAttribute("aria-describedby", ids) : on.removeAttribute("aria-describedby");
    on = null; tip.hidden = true;
  }
  const soon = (el, ms) => { clearTimeout(timer); clearTimeout(bye); if (el !== on) timer = setTimeout(() => show(el), ms); };

  // Mouse
  for (const type of ["pointerover", "pointermove"]) document.addEventListener(type, (e) => {
    if (e.pointerType === "touch" || (type === "pointermove" && e.target.closest?.("canvas"))) return; if (tip.contains(e.target)) return clearTimeout(bye);
    const at = `${e.screenX},${e.screenY}`, still = at === spot; spot = at; if (still && Date.now() - key < 5000) return; // the page moved under a mouse that is sitting still, while the keyboard is in use
    const el = find(e.target) || find(grey(e)); if (el === over) { if (el && el === on) clearTimeout(bye); return; } over = el; clearTimeout(timer);
    if (el) soon(el, on ? 80 : DELAY); else if (on) bye = setTimeout(hide, 180);
  }, { passive: true });
  // Keyboard: only when the person moved there, not when the page moves the focus
  addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") hide(); else if (e.key === "Tab" || e.key.startsWith("Arrow")) key = Date.now(); }, true);
  document.addEventListener("focusin", (e) => { const el = find(e.target) || find(e.target.closest?.("label")); if (el && Date.now() - key < 400) { over = null; soon(el, DELAY); } });
  document.addEventListener("focusout", () => { if (!over) hide(); });
  // Touch: press and hold. The Cycle button is left out, because it has to react at once.
  document.addEventListener("pointerdown", (e) => {
    block = false; if (e.pointerType !== "touch") return tip.contains(e.target) ? undefined : hide();
    hide(); const el = find(e.target); if (!el || el.matches("[data-tap], input, select")) return; start = [e.clientX, e.clientY]; timer = setTimeout(() => { show(el); block = !!on; }, HOLD);
  }, true);
  document.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" && !on && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) clearTimeout(timer); }, { passive: true });
  for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, (e) => { if (e.pointerType === "touch") clearTimeout(timer); });
  document.addEventListener("contextmenu", (e) => { if (block) e.preventDefault(); });
  // Letting go after reading an explanation shouldn't also press the button
  document.addEventListener("click", (e) => { if (block) { block = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener("scroll", () => { if (!on) return; const r = on.getBoundingClientRect(); r.bottom < 0 || r.top > innerHeight ? hide() : place(); }, { passive: true, capture: true }); addEventListener("resize", hide); document.addEventListener("fullscreenchange", hide);
})();
