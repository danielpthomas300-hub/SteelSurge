/* ==========================================================================
   Steel Surge — match timer (Match tools → Match timer)
   Runs a match on the official clock: autonomous, the change of controllers,
   TeleOp, and endgame, with a sound at each point where a real match has one.
   Tap a button for each cycle and it works out how fast they were. The tones
   are made here. The announcer is a set of recordings (assets/audio), or the device's own voice. Every run goes in the practice log, which is saved only on this device.
   The timing itself is in match-model.js.
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("matchtimer"), M = window.MatchModel, V = window.MatchVoice; if (!host || !M || !V) return;
  const $ = (s, el = host) => el.querySelector(s), esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const SEASONS = window.CALC_SEASONS || [], KEY = "ss-timer", RUNS = "ss-timer-runs", KEEP = 400, TAG = 30;
  const now = new Date(), CURRENT = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const S = { year: 0, mode: "full", sound: true, voice: "announcer", speaker: "ftc", rest: 0, tag: "", chart: "n", ...store.get(KEY, {}) };
  if (!SEASONS.some((s) => s.year === S.year)) S.year = (SEASONS.find((s) => s.year === CURRENT) || SEASONS[0]).year;
  if (!M.MODES[S.mode]) S.mode = "full"; if (!V.LEVELS[S.voice]) S.voice = "announcer"; if (!V.SPEAKERS[S.speaker]) S.speaker = "ftc"; if (![0, 30, 60, 90].includes(S.rest)) S.rest = 0;
  const endgame = () => window.SheetModel?.extras?.(S.year)?.endgame || 30, makePlan = () => M.plan(S.mode, { endgame: endgame(), year: S.year }), season = () => SEASONS.find((s) => s.year === S.year);
  const sec = (v) => (v == null ? "–" : `${v.toFixed(1)}s`);

  /* ---------------- Sounds ---------------- */
  let ac = null;
  const wakeAudio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch {} };
  function tone(f, at, dur, { type = "square", vol = 0.16, to = 0 } = {}) {
    if (!ac || !S.sound) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + Math.max(0.02, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const bell = (at) => { tone(1318, at, 0.45, { type: "sine", vol: 0.3 }); tone(2637, at, 0.3, { type: "sine", vol: 0.1 }); };
  const SOUND = {
    lead: () => tone(660, 0, 0.12, { type: "sine", vol: 0.25 }), count: () => tone(880, 0, 0.12, { type: "sine", vol: 0.25 }),
    start: () => [440, 554, 659, 880].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.4 : 0.1, { type: "triangle", vol: 0.3 })),
    autoEnd: () => [0, 0.3, 0.6].forEach((t) => tone(196, t, 0.2, { type: "sawtooth" })), teleop: () => [0, 0.3, 0.6].forEach(bell),
    chime: () => { bell(0); tone(1760, 0.18, 0.6, { type: "sine", vol: 0.22 }); }, warn: () => { for (const f of [494, 622, 740]) { tone(f, 0, 0.35, { type: "triangle", vol: 0.14 }); tone(f, 0.45, 0.7, { type: "triangle", vol: 0.14 }); } },
    end: () => { tone(185, 0, 1.6, { type: "sawtooth", vol: 0.2 }); tone(233, 0, 1.6, { type: "sawtooth", vol: 0.12 }); }, stop: () => tone(220, 0, 0.5, { type: "sawtooth", to: 110 }),
  };
  /* Recorded lines. They're fetched when the timer is opened, so they're ready to play the moment they're needed. */
  const clips = new Map(), clipKey = (t) => `${S.speaker}/${V.clip(t)}`; let decoder = null, playing = [];
  function loadClip(t) {
    const k = clipKey(t); if (!clips.has(k)) { const c = { buf: null }; clips.set(k, c); c.wait = fetch(`assets/audio/${k}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((d) => new Promise((yes, no) => { const r = (decoder ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100)).decodeAudioData(d, yes, no); r?.catch?.(() => {}); })).then((b) => { c.buf = b; }).catch(() => clips.delete(k)); }
    return clips.get(k)?.wait;
  }
  const recorded = () => S.speaker !== "device" && V.RECORDED.includes(S.year) && !!(window.AudioContext || window.webkitAudioContext), hasClips = (l) => recorded() && l.every((x) => clips.get(clipKey(x.text))?.buf);
  const loadLines = () => { if (!recorded() || S.voice === "off") return Promise.resolve(false); const l = V.lines(plan, S.year, S.voice); return Promise.all([...new Set(l.map((x) => x.text))].map(loadClip)).then(() => hasClips(l)).catch(() => false); };
  const hush = () => { for (const n of playing) try { n.stop(); } catch {} playing = []; try { synth?.cancel(); } catch {} };
  /** Plays recorded lines one after another: [[text, seconds from now]]. */
  function play(list) { hush(); if (!ac) return; playing = list.map(([t, at]) => { const n = ac.createBufferSource(); n.buffer = clips.get(clipKey(t)).buf; n.connect(ac.destination); n.start(ac.currentTime + at); return n; }); }
  /** "Hear it" for one row, which can end in a countdown. */
  function hear(text) {
    wakeAudio(); const m = text.match(/^(.*?),? ?(3, 2, 1)(, go!)?$/), said = m ? [...(m[1] ? [m[1]] : []), "Three", "Two", "One", ...(m[3] ? ["Go!"] : [])] : [text]; if (!recorded()) return hush(), say(text);
    Promise.all(said.map(loadClip)).then(() => { if (!hasClips(said.map((t) => ({ text: t })))) return say(text); let at = 0; play(said.map((t) => { const now = at; at += m && t !== m[1] ? 1 : clips.get(clipKey(t)).buf.duration + 0.2; return [t, now]; })); });
  }
  const synth = window.speechSynthesis; let saying = null; synth?.getVoices(); // asking early makes browsers load their voices
  /** Says something. started() runs when the sound really begins, which can take a second the first time. */
  function say(text, started) {
    if (!synth) return; try {
      if (synth.speaking || synth.pending) synth.cancel(); const u = (saying = new SpeechSynthesisUtterance(text)), v = V.best(synth.getVoices()); // kept in a variable, or some browsers drop it halfway
      if (v) u.voice = v; u.lang = v?.lang || "en-US"; u.rate = 1.05; if (started) u.onstart = started; synth.resume(); synth.speak(u);
    } catch {}
  }
  /** Says each line when its time comes. s: seconds into the match (below zero during the countdown). */
  function speak(s) { while (run.line < run.lines.length && run.lines[run.line].at <= s) { const l = run.lines[run.line++]; if (s - l.at < 1) { run.rec ? play([[l.text, 0]]) : say(l.text); caption(l.text); run.quiet = s + 3; } } if (run.quiet && s > run.quiet) { run.quiet = 0; caption(""); } }
  const caption = (t) => { $("[data-say]").textContent = t; };

  /* ---------------- State ---------------- */
  let plan = makePlan(), run = null, last = null, tick = 0, wake = null, scoring = 0, all = false, only = ""; // run: { t0, taps, cue, lead, rest }
  const hidden = () => !!host.closest("[hidden]"), secs = () => (performance.now() - run.t0) / 1000;
  const save = () => store.set(KEY, S), runs = () => { const l = store.get(RUNS, []); return Array.isArray(l) ? l.filter((r) => r && r.at) : []; };

  /** Adds a run to the log, or updates it if it's already there. */
  function keep(r) { const l = runs(), i = l.findIndex((x) => x.at === r.at); if (i < 0) l.push(r); else l[i] = r; store.set(RUNS, l.slice(-KEEP)); }

  function render() {
    host.innerHTML = `<div class="tm">
      <div class="tm-set">
        <label>Season <select class="input" data-set="year">${SEASONS.map((s) => `<option value="${s.year}"${s.year === S.year ? " selected" : ""}>${s.year}–${String(s.year + 1).slice(2)} · ${esc(s.name)}</option>`).join("")}</select></label>
        <label>Run <select class="input" data-set="mode">${Object.entries(M.MODES).map(([k, l]) => `<option value="${k}"${k === S.mode ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Repeat <select class="input" data-set="rest">${[[0, "Once"], [30, "After a 30 s rest"], [60, "After a 60 s rest"], [90, "After a 90 s rest"]].map(([v, l]) => `<option value="${v}"${v === S.rest ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <div class="tm-switches"><label class="tm-check"><input type="checkbox" data-set="sound" ${S.sound ? "checked" : ""}> Sounds</label></div>
        <label>Voice <select class="input" data-set="voice">${Object.entries(V.LEVELS).map(([k, l]) => `<option value="${k}"${k === S.voice ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Speaker <select class="input" data-set="speaker">${Object.entries(V.SPEAKERS).map(([k, l]) => `<option value="${k}"${k === S.speaker ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div data-scrim-top></div>
      <div class="tm-face" data-face data-part="idle">
        <div class="tm-part" data-part-name role="status">Ready</div>
        <div class="tm-clock" data-clock role="timer" aria-label="Match clock"></div>
        <div data-scrim-board></div>
        <div class="tm-sub" data-sub></div>
        <div class="tm-say" data-say aria-hidden="true"></div>
        <div class="tm-track" data-track aria-hidden="true"></div>
        <div class="tm-actions"><button type="button" class="btn primary" data-go>Start</button><button type="button" class="btn tm-tap" data-tap disabled>Cycle <b data-count>0</b></button><button type="button" class="btn ghost" data-untap disabled>Undo cycle</button>${host.requestFullscreen ? '<button type="button" class="btn ghost" data-full>Full screen</button>' : ""}</div>
        <p class="tm-keys">Space starts and stops. C counts a cycle.</p>
      </div>
      <div data-scrim-pad></div>
      <details class="tm-card tm-lines" data-lines><summary><h2>What you'll hear</h2></summary><div data-linelist></div></details>
      <div data-result></div><div data-history></div></div>`;
    fresh(); result(); history();
  }
  /** The clock and the coloured bar before a run. */
  function fresh() {
    plan = makePlan(); const face = $("[data-face]"); face.dataset.part = "idle"; $("[data-part-name]").textContent = "Ready"; $("[data-clock]").textContent = M.clock(M.at(plan, 0).match);
    $("[data-sub]").textContent = plan.parts.map((p) => `${p.label} ${M.clock(p.to - p.from)}`).join(" · "); track(); buttons(); script(); if (!hidden()) loadLines();
  }
  /** The list of lines for this season, each with a button to hear it. */
  function script() {
    const all = V.lines(plan, S.year, S.voice), l = all.filter((x) => !/^(Three|Two|One)$/.test(x.text) && !(x.text === "Go!" && all[0].at < -3)).map((x) => ({ ...x, start: x.at <= 0, text: x.text === "Go!" ? "3, 2, 1, go!" : x.at < -3 ? `${x.text} 3, 2, 1, go!` : /controllers$/.test(x.text) ? `${x.text}, 3, 2, 1` : x.text })); // each countdown on one line
    $("[data-linelist]").innerHTML = S.voice === "off" ? "<p>The voice is off.</p>" : `<p>${esc(season().name)}. Lines marked Official follow FIRST's manuals. Steel Surge wrote the others from this game's scoring rules. The recorded voices are made by a computer.</p><ol>${l.map((x) => `<li><span>${x.start ? "Start" : M.clock(M.at(plan, x.at).match)}</span><b>${esc(x.text)}</b><small>${x.official ? "Official" : ""}</small><button type="button" class="btn sm ghost" data-hear="${esc(x.text)}" aria-label="Hear it: ${esc(x.text)}">Hear it</button></li>`).join("")}</ol>`;
  }
  function track() {
    const pc = (t) => `${((t / plan.total) * 100).toFixed(2)}%`, taps = run?.taps || last?.taps || [];
    $("[data-track]").innerHTML = plan.parts.map((p) => `<i class="p-${p.id}" style="left:${pc(p.from)};width:${pc(p.to - p.from)}"></i>`).join("") + plan.cues.filter((c) => c.id === "warn" || c.id === "chime").map((c) => `<u style="left:${pc(c.at)}"></u>`).join("") + taps.map((t) => `<s style="left:${pc(t)}"></s>`).join("") + '<em data-now style="left:0"></em>';
  }
  function buttons() {
    const going = !!run, on = going && !run.lead && !run.rest, n = run?.taps.length || 0;
    const go = $("[data-go]"); go.textContent = going ? "Stop" : last ? "Start again" : "Start"; go.classList.toggle("primary", !going);
    $("[data-tap]").disabled = !on; $("[data-tap]").classList.toggle("primary", on); $("[data-count]").textContent = n; $("[data-untap]").disabled = !on || !n;
    host.querySelectorAll('select[data-set]').forEach((s) => (s.disabled = going));
  }

  /* ---------------- Running ---------------- */
  function start(rest = 0) {
    wakeAudio(); plan = makePlan(); last = null; const lead = V.lead(S.year, S.voice), wait = rest || lead; run = { t0: performance.now() + wait * 1000, taps: [], cue: 0, lead: !rest, rest: !!rest, from: lead, beep: Math.min(wait, lead) + 1, lines: V.lines(plan, S.year, S.voice), line: 0, quiet: 0, hold: 0, rec: false }; run.rec = hasClips(run.lines);
    // The first line starts the countdown, so a slow voice can't be cut off. If it takes over 2 seconds, go without it.
    const first = run.lines[0], me = run, device = () => { if (synth?.getVoices().length) { run.hold = performance.now() + 2000; run.line = 1; caption(first.text); say(first.text, () => { if (run === me && run.hold) begin(); }); } else if (run.hold) begin(); };
    // Recorded lines play at once. Only a slow first download makes the countdown wait, and then for 2 seconds at most.
    if (first && !rest && !run.rec) { if (recorded()) { run.hold = performance.now() + 2000; loadLines().then((ok) => { if (run !== me || !run.hold) return; if (ok) { run.rec = true; begin(); } else device(); }); } else device(); }
    const f = $("[data-face]").getBoundingClientRect(); if (f.top < 70 || f.bottom > innerHeight) $("[data-face]").scrollIntoView({ block: "start", behavior: document.documentElement.classList.contains("no-motion") ? "auto" : "smooth" }); // keep the clock and the Cycle button in view together
    track(); buttons(); result(); clearInterval(tick); tick = setInterval(step, 50); step(); say2("start");
    if (!wake) navigator.wakeLock?.request("screen").then((w) => { if (run) wake = w; else w.release(); }).catch(() => {});
  }
  function begin() { run.hold = 0; run.t0 = performance.now() + run.from * 1000; run.quiet = -run.from + 3; }
  function release() { wake?.release?.().catch(() => {}); wake = null; }
  function step() {
    if (!run) return; if (run.hold) { if (performance.now() < run.hold) run.t0 = performance.now() + run.from * 1000; else begin(); } const s = secs(), face = $("[data-face]");
    if (s < 0) {
      const k = Math.ceil(-s); face.dataset.part = "lead"; $("[data-clock]").textContent = k; if (k < run.beep) { run.beep = k; if (k <= 3 && S.voice === "off") SOUND.lead(); if (run.rest && k <= run.from) { run.rest = false; run.lead = true; } }
      if (!run.hold) speak(s); const name = run.rest ? "Rest" : "Get ready"; if ($("[data-part-name]").textContent !== name) $("[data-part-name]").textContent = name; $("[data-sub]").textContent = run.rest ? "The next run starts by itself" : M.MODES[S.mode]; return;
    }
    if (run.lead || run.rest) { run.lead = run.rest = false; buttons(); }
    while (run.cue < plan.cues.length && plan.cues[run.cue].at <= s) { const c = plan.cues[run.cue++]; if (s - c.at < 1.5) { if (c.id !== "count" || S.voice === "off") SOUND[c.id]?.(); if (navigator.vibrate && c.id !== "count") try { navigator.vibrate(c.id === "warn" || c.id === "end" ? [120, 80, 120] : 120); } catch {} } }
    speak(s); const a = M.at(plan, s); if (a.over) return finish(plan.total);
    if (face.dataset.part !== a.part.id) { face.dataset.part = a.part.id; $("[data-part-name]").textContent = a.part.label; }
    // During the change of controllers the official clock waits at 2:00, so show those 8 seconds instead
    $("[data-clock]").textContent = M.clock(a.part.id === "swap" ? a.left : a.match);
    const next = plan.parts[plan.parts.indexOf(a.part) + 1], c = run.taps.length ? ` · last cycle ${sec(s - run.taps[run.taps.length - 1])} ago` : ""; $("[data-sub]").textContent = (next ? `${next.label} in ${M.clock(a.left)}` : "Last part of the match") + c;
    $("[data-now]").style.left = `${(s / plan.total) * 100}%`;
  }
  function tap() { if (!run || run.lead || run.rest) return; const s = secs(); if (s < 0 || s - (run.taps[run.taps.length - 1] ?? -1) < 0.4) return; run.taps.push(s); if (navigator.vibrate) try { navigator.vibrate(25); } catch {} track(); buttons(); }
  function untap() { if (run?.taps.pop() != null) { track(); buttons(); } }
  function finish(at, stopped = false) {
    clearInterval(tick); const r = run; run = null; if (!r) return; caption(""); const full = at >= plan.total;
    if (stopped) { SOUND.stop(); hush(); }
    if (at > 0 && (full || r.taps.length)) { const c = M.cycles(r.taps, plan); last = { at: Date.now(), y: S.year, mode: S.mode, full, secs: Math.round(at), taps: r.taps.map((t) => +t.toFixed(1)), n: c.n, avg: c.avg && +c.avg.toFixed(1), best: c.best && +c.best.toFixed(1) }; if (S.tag) last.tag = S.tag; if (c.n) keep(last); }
    if (full && S.rest && !hidden() && !window.MatchTimer.board) { const keep = last; start(S.rest); last = keep; result(); history(); return; }
    release(); const face = $("[data-face]"); face.dataset.part = full ? "over" : "idle"; $("[data-part-name]").textContent = full ? "Match over" : "Stopped"; $("[data-clock]").textContent = full ? "0:00" : M.clock(M.at(plan, Math.max(0, at)).match);
    $("[data-sub]").textContent = ""; track(); buttons(); result(); history(); $("[data-go]").focus({ preventScroll: true }); say2(full ? "over" : "stop");
  }
  const stop = () => finish(Math.max(0, secs()), true);

  /* ---------------- After a run ---------------- */
  function result() {
    const box = $("[data-result]"); if (!last) { box.innerHTML = ""; return; } const p = M.plan(last.mode, { endgame: endgame(), year: last.y }), c = M.cycles(last.taps, p);
    const older = runs().filter((r) => r.y === last.y && r.mode === last.mode && r.full && r.at !== last.at).slice(-5), usual = older.length ? older.reduce((a, r) => a + r.n, 0) / older.length : null;
    const note = !c.n ? "No cycles were counted. Tap Cycle each time the robot scores to see how fast it is." : !last.full ? "You stopped early, so this run isn't compared with full ones." : usual == null ? "Do a few more runs and this will show whether you're speeding up." : c.n > usual + 0.4 ? `More cycles than your last ${older.length === 1 ? "run" : `${older.length} runs`} (${usual.toFixed(1)} on average).` : c.n < usual - 0.4 ? `Fewer cycles than your last ${older.length === 1 ? "run" : `${older.length} runs`} (${usual.toFixed(1)} on average).` : "About the same as your recent runs.";
    box.innerHTML = `<section class="tm-card"><h2>${last.full ? "That run" : "That run (stopped early)"}</h2>
      <div class="tm-stats"><div><b>${c.n}</b><span>cycles</span></div><div><b>${sec(c.avg)}</b><span>average cycle</span></div><div><b>${sec(c.best)}</b><span>fastest</span></div><div><b>${sec(c.worst)}</b><span>slowest</span></div></div>
      ${c.n ? `<p class="tm-by">${c.parts.map((x) => `${esc(x.label)}: <b>${x.n}</b>`).join(" · ")}</p>` : ""}<p>${note}</p>
      <div class="tm-about"><label>Score <input class="input" type="number" min="0" max="9999" inputmode="numeric" data-run="score" placeholder="Points" value="${last.score ?? ""}"></label>
        <label>Driver or label <input class="input" data-run="tag" maxlength="${TAG}" list="tm-tags" autocomplete="off" placeholder="e.g. Driver 1, new claw" value="${esc(last.tag)}"></label>
        <label>Note <input class="input" data-run="note" maxlength="120" autocomplete="off" placeholder="What happened?" value="${esc(last.note)}"></label><datalist id="tm-tags">${tags().map((t) => `<option value="${esc(t)}">`).join("")}</datalist></div>
      <div class="tm-row"><button type="button" class="btn sm primary" data-score>Count the score</button><small>${c.n || last.score != null ? "This run is in your practice log." : "Add a score to put this run in your practice log."}</small></div></section>`;
  }
  const tags = () => [...new Set(runs().map((r) => r.tag).filter(Boolean))].slice(-20);

  /* ---------------- Practice log ---------------- */
  const CHARTS = { n: ["Cycles", (v) => v.toFixed(1).replace(".0", ""), "cycles", 1], avg: ["Cycle time", (v) => sec(v), "average cycle", -1], score: ["Score", (v) => String(Math.round(v)), "points", 1] }; // last: is higher better (1) or lower (-1)?
  const dayName = (t, o = {}) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", ...o });
  const mine = () => runs().filter((r) => r.y === S.year && r.mode === S.mode);
  function history() {
    const box = $("[data-history]"), every = mine(); if (!every.length) { box.innerHTML = `<section class="tm-card"><h2>Practice log</h2><p>Finish a run and it's saved here, so you can see if you're getting faster from week to week.</p></section>`; return; }
    const names = [...new Set(every.map((r) => r.tag).filter(Boolean))]; if (only && !names.includes(only)) only = ""; const l = only ? every.filter((r) => r.tag === only) : every, P = M.practice(l), has = Object.keys(CHARTS).filter((k) => P.days.some((d) => d[k] != null)), kind = has.includes(S.chart) ? S.chart : has[0];
    const f = (k, v) => (v == null ? "–" : CHARTS[k][1](v)), rows = all ? l.slice().reverse() : l.slice(-8).reverse();
    box.innerHTML = `<section class="tm-card tm-log"><h2>Practice log <small>${M.MODES[S.mode]}, ${esc(season().name)}</small></h2>
      ${names.length ? `<label class="tm-only">Show <select class="input" data-only><option value="">Everyone's runs</option>${names.map((n) => `<option${n === only ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
      <div class="tm-stats"><div><b>${P.runs}</b><span>full run${P.runs === 1 ? "" : "s"}</span></div><div><b>${f("n", P.n)}</b><span>cycles a run</span></div><div><b>${f("avg", P.avg)}</b><span>average cycle</span></div><div><b>${f("score", P.score)}</b><span>average score</span></div></div>
      ${P.runs ? `<p>${[P.most && `Most cycles: <b>${P.most}</b>`, P.fastest && `Fastest cycle: <b>${sec(P.fastest)}</b>`, P.top != null && `Best score: <b>${P.top}</b>`].filter(Boolean).join(" · ")}</p>` : ""}
      ${weekly(P)}
      ${has.length ? `<div class="tm-chart"><div class="tm-kinds" role="group" aria-label="What the chart shows">${has.map((k) => `<button type="button" class="chip" data-chart="${k}" aria-pressed="${k === kind}">${CHARTS[k][0]}</button>`).join("")}</div>${chart(P, l.filter((r) => r.full), kind)}</div>` : ""}
      <h3>${all || l.length <= 8 ? "Every run" : "Newest runs"}</h3>
      <ol class="tm-runs">${rows.map((r) => `<li><span>${dayName(r.at)}</span><b>${r.n} cycle${r.n === 1 ? "" : "s"}</b><small>${[r.avg && `${r.avg}s average`, r.score != null && `${r.score} points`, r.tag && esc(r.tag), !r.full && "stopped early"].filter(Boolean).join(" · ")}${r.note ? `<em>${esc(r.note)}</em>` : ""}</small><button type="button" class="icon-btn" data-drop="${r.at}" aria-label="Delete the run from ${new Date(r.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}">×</button></li>`).join("")}</ol>
      <div class="tm-row">${l.length > 8 ? `<button type="button" class="btn sm" data-all>${all ? "Show fewer" : `Show all ${l.length}`}</button>` : ""}<button type="button" class="btn sm ghost" data-csv>Download CSV</button><button type="button" class="btn sm ghost" data-wipe>Clear these runs</button><small>${P.early ? "Runs you stopped early aren't in the averages. " : ""}Saved only on this device.</small></div></section>`;
  }
  /** This practice week against the one before it, in words. */
  function weekly(P) {
    const [a, b] = P.weeks.slice(-2); if (!a) return ""; if (!b) return "<p>Practice in another week and this will show what changed.</p>";
    const out = []; for (const [k, [, show, word, up]] of Object.entries(CHARTS)) { if (a[k] == null || b[k] == null) continue; const d = b[k] - a[k], same = Math.abs(d) < Math.max(k === "score" ? 2 : 0.3, Math.abs(a[k]) * 0.03); out.push(`<li class="${same ? "same" : d * up > 0 ? "good" : "bad"}"><b>${{ n: "Cycles a run", avg: "Average cycle", score: "Average score" }[k]}</b><span>${show(a[k])} → ${show(b[k])}</span><small>${same ? "About the same" : d * up > 0 ? "Better" : "Worse"}</small></li>`); }
    return out.length ? `<div><h3>Week to week</h3><p>Week of ${dayName(a.at)} (${a.runs} run${a.runs === 1 ? "" : "s"}) against the week of ${dayName(b.at)} (${b.runs} run${b.runs === 1 ? "" : "s"}).</p><ul class="tm-weeks">${out.join("")}</ul></div>` : "";
  }
  /** A line of each practice day's average, or of each run if there's only been one day. */
  function chart(P, full, k) {
    const byDay = P.days.filter((d) => d[k] != null).length > 1, pts = (byDay ? P.days : full).filter((d) => d[k] != null).slice(-24), show = CHARTS[k][1]; if (pts.length < 2) return "<p>Two runs make a chart.</p>";
    const W = 600, H = 170, L = 46, R = 14, T = 16, B = 28, v = pts.map((p) => p[k]), lo = Math.min(...v), hi = Math.max(...v), pad = (hi - lo || 1) * 0.15, a = Math.max(0, lo - pad), z = hi + pad, x = (i) => L + (i * (W - L - R)) / (pts.length - 1), y = (n) => H - B - ((n - a) / (z - a)) * (H - T - B);
    const name = (p, i) => (byDay ? dayName(p.at) : `Run ${i + 1}`);
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${CHARTS[k][0]}, ${byDay ? "average for each day" : "each run"}: ${pts.map((p, i) => `${name(p, i)} ${show(p[k])}`).join(", ")}">
      ${[lo, hi].filter((n, i, l) => !i || n !== l[0]).map((n) => `<line x1="${L}" x2="${W - R}" y1="${y(n)}" y2="${y(n)}"/><text x="${L - 8}" y="${y(n) + 4}" text-anchor="end">${show(n)}</text>`).join("")}
      <polyline points="${pts.map((p, i) => `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ")}"/>${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p[k]).toFixed(1)}" r="5"><title>${name(p, i)}: ${show(p[k])}</title></circle>`).join("")}
      <text x="${L}" y="${H - 6}">${name(pts[0], 0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${name(pts.at(-1), pts.length - 1)}</text></svg><small>${byDay ? "Each dot is one day's average." : "Each dot is one run."}${k === "avg" ? " Lower is faster." : ""}</small>`;
  }
  function csv() {
    const q = (v) => { v = String(v ?? ""); if (/^[=+\-@]/.test(v)) v = `'${v}`; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }, l = mine().filter((r) => !only || r.tag === only); // a leading ' stops a spreadsheet from running the text as a formula
    const rows = [["date", "season", "run", "finished", "cycles", "average cycle (s)", "fastest cycle (s)", "score", "driver or label", "note"], ...l.map((r) => [new Date(r.at - new Date(r.at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace("T", " "), season().name, M.MODES[r.mode], r.full ? "yes" : "no", r.n, r.avg, r.best, r.score, r.tag, r.note])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(q).join(",")).join("\n")], { type: "text/csv" })); a.download = `practice-runs-${S.year}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------------- Buttons and keys ---------------- */
  host.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if ("go" in d) run ? stop() : start(); else if ("untap" in d) untap(); else if ("hear" in d) hear(d.hear);
    else if ("full" in d) { const f = $("[data-face]"); document.fullscreenElement ? document.exitFullscreen() : f.requestFullscreen?.().catch(() => {}); }
    else if ("score" in d) { scoring = last?.at || 0; const u = new URL(location.href); if (+u.searchParams.get("season") !== S.year) document.querySelector(`#calc-chips [data-year="${S.year}"]`)?.click(); document.getElementById("mt-tab-calc")?.click(); document.getElementById("mt-tab-calc")?.scrollIntoView({ block: "start" }); const l = document.getElementById("calc-log-label"); if (l && !l.value && last?.n) l.value = `${last.n} cycles${last.avg ? `, ${last.avg}s average` : ""}`; window.SS?.toast?.("Count the points, then press Save to practice log"); }
    else if ("chart" in d) { S.chart = d.chart; save(); history(); $(`[data-chart="${d.chart}"]`)?.focus(); } else if ("all" in d) { all = !all; history(); $("[data-all]")?.focus(); } else if ("csv" in d) csv();
    else if ("drop" in d) { const gone = runs().find((r) => r.at === +d.drop); if (!gone || !confirm("Delete this run? This can't be undone.")) return; store.set(RUNS, runs().filter((r) => r.at !== gone.at)); if (last?.at === gone.at) { last = null; track(); buttons(); result(); } history(); }
    else if ("wipe" in d && confirm(`Delete ${only ? `${only}'s` : "all"} ${M.MODES[S.mode].toLowerCase()} runs for ${season().name}? This can't be undone.`)) { store.set(RUNS, runs().filter((r) => !(r.y === S.year && r.mode === S.mode && (!only || r.tag === only)))); only = ""; history(); }
  });
  host.addEventListener("pointerdown", (e) => { if (e.target.closest("[data-tap]")) tap(); }); // on touch, not on release, so the time is right
  host.addEventListener("keydown", (e) => { if (e.target.closest?.("[data-tap]") && (e.key === "Enter") && !e.repeat) { e.preventDefault(); tap(); } });
  host.addEventListener("change", (e) => {
    if ("only" in e.target.dataset) { only = e.target.value; all = false; history(); $("[data-only]")?.focus(); return; }
    if (e.target.dataset.run && last) { about(e.target.dataset.run, e.target.value); return; }
    const k = e.target.dataset.set; if (!k) return; S[k] = e.target.type === "checkbox" ? e.target.checked : k === "mode" || k === "voice" || k === "speaker" ? e.target.value : +e.target.value; save();
    if (k === "sound") return; if (k === "voice" || k === "speaker") { hush(); loadLines(); return script(); } if (k !== "rest") last = null; fresh(); result(); history();
  });
  /** Saves what was typed about the last run. The driver or label is kept for the next run too. */
  function about(k, v) {
    v = v.trim(); if (k === "score") { const n = Math.round(+v); if (v === "" || !(n >= 0)) delete last.score; else last.score = Math.min(9999, n); } else if (v) last[k] = v.slice(0, 120); else delete last[k];
    if (k === "tag") { S.tag = last.tag || ""; save(); } if (last.n || last.score != null) keep(last); history(); const t = $("[data-result] .tm-row small"); if (t && last.score != null) t.textContent = "This run is in your practice log.";
  }
  document.addEventListener("calc:logged", (e) => { const r = scoring && (last?.at === scoring ? last : runs().find((x) => x.at === scoring)); if (!r || r.y !== e.detail.year) return; r.score = e.detail.total; keep(r); scoring = 0; result(); history(); window.SS?.toast?.(`Saved. ${r.score} points added to your timer run too.`); });
  addEventListener("keydown", (e) => {
    if (hidden() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input, select, textarea, summary, a, [contenteditable]")) return;
    if (e.key === " ") { if (e.target.closest?.("button") && !e.target.closest("[data-go], [data-tap]")) return; e.preventDefault(); run ? stop() : start(); } else if (e.key === "c" || e.key === "C") tap();
  });
  // Space is handled above, so it must not also press the button that has focus
  host.addEventListener("keyup", (e) => { if (e.key === " " && e.target.closest?.("[data-go], [data-tap]")) e.preventDefault(); });
  document.addEventListener("mt:tab", (e) => { if (e.detail !== "time" && run) stop(); if (e.detail === "time") loadLines(); });
  document.addEventListener("visibilitychange", () => { if (run && !document.hidden) { wake = null; navigator.wakeLock?.request("screen").then((w) => { if (run) wake = w; else w.release(); }).catch(() => {}); step(); } });
  /** For scrimmage mode (scrimmage.js), which shows scores next to this clock. "timer:state" says when a run starts or ends. */
  const say2 = (what) => document.dispatchEvent(new CustomEvent("timer:state", { detail: what }));
  window.MatchTimer = { board: false, get year() { return S.year; }, get mode() { return S.mode; }, get running() { return !!run; }, get secs() { return run && !run.hold ? secs() : null; }, start: () => { if (!run) start(); }, stop: () => { if (run) stop(); }, plan: () => plan };
  render();
})();
