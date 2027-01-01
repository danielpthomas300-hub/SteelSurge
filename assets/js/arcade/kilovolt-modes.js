/* ==========================================================================
   KILOVOLT — more ways to play, built from the same lists:
   Short Circuit   Three answers fit and one doesn't. Tap the odd one out. No typing.
   A to Z          One list, 26 letters: name one thing for as many letters as you can.
   Pass and Play   2 to 6 people on one device take turns naming things from one list.
   kilovolt.js passes in what they need (k) and calls update() every frame.
   ========================================================================== */
window.KilovoltModes = (k) => {
  "use strict";
  const { game, ui, esc, volts, saved, save, Sound, pick, levelName, KM } = k;
  const $ = (q) => ui.querySelector(q), on = (el, fn) => el?.addEventListener("click", () => { Sound.select(); fn(); });
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  let m = null; // the mode being played: { kind, t, max, phase, … }
  const lower = (c) => { const x = k.titleOf(c); return /^(FTC|FIRST|U\.S\.|NBA|NFL|NHL)/.test(x) ? x : x[0].toLowerCase() + x.slice(1); };

  /** Starts a mode's screen. head: what goes on the top line. */
  function open(kind, state, html) {
    m = { kind, phase: "ask", t: state.max, ...state }; k.begin(); game.start(); ui.hidden = false; ui.innerHTML = html; k.toTop();
  }
  const top = (name) => `<div class="kv-top"><span class="kv-mode">${name}</span><span class="kv-step" data-step></span><span class="kv-diff">${levelName()}</span></div><div class="kv-timer"><i style="width:100%"></i></div>`;
  const over = (html, onPrimary) => { m.phase = "done"; game.stop(); ui.hidden = true; const ov = game.showOverlay(html, { onPrimary }); k.toTop(); return ov; };
  /** Says why an answer wasn't taken. */
  const say = (text, warn) => { const b = $(".kv-hint"); b.textContent = text; b.classList.toggle("warn", !!warn); };
  const missed = (r, raw) => (r?.ambiguous ? `“${raw}” is close to more than one answer. Check the spelling.` : `“${raw}” isn't on our list.`);
  const form = (label) => `<form class="kv-form" autocomplete="off"><label class="sr-only" for="kv-in">Your answer</label><input id="kv-in" type="text" maxlength="80" placeholder="${label}" spellcheck="false" autocapitalize="words"><button class="btn primary" type="submit">Add</button></form><p class="kv-hint" role="status"></p>`;
  const wire = (fn) => { const i = $("#kv-in"); $(".kv-form").addEventListener("submit", (e) => { e.preventDefault(); if (i.value.trim()) fn(i.value.trim(), i); }); setTimeout(() => i.focus({ preventScroll: true }), 30); };

  /* ---------------- Short Circuit ---------------- */
  const LIVES = 3, oddTime = () => pick([20, 15, 11, 8, 6]);
  // Left out here because people disagree about them, or their names are too close to call
  const SKIP = new Set(["Jerusalem", "Tel Aviv", "Ramallah", "Palestine", "Taiwan", "Taipei", "Kosovo", "Pristina", "Siberian", "Arnold Schoenberg"].map(KM.fkey));
  /** A question for one list: { cat, options: [{ name, odd, from }] }, or null. */
  function question(id, reach = 1) {
    const cat = k.cat(id), src = window.KilovoltOdd[id]; if (!cat || !src) return null;
    const mine = new Set(cat.items.flatMap((it) => it.keys)), free = (it) => !SKIP.has(it.keys[0]) && !it.keys.some((x) => mine.has(x));
    const near = (items) => items.filter((it) => it.rank < Math.max(8, Math.min(360, items.length) * reach));
    const from = src[0] === "=" ? null : k.cat(any(src.split(" "))); if (src[0] !== "=" && !from) return null;
    const odd = near(from ? from.items : KM.readList(src.slice(1)).map((it) => ({ ...it, rank: 0 }))).filter(free); if (!odd.length) return null;
    const good = shuffle(near(cat.items).filter((it) => !SKIP.has(it.keys[0]))).slice(0, 3); if (good.length < 3) return null;
    return { cat, options: shuffle([...good.map((it) => ({ name: it.name })), { name: any(odd).name, odd: true, from }]) };
  }
  function startOdd() {
    open("odd", { lives: LIVES, right: 0, run: 0, bestRun: 0, max: oddTime(), bag: [], log: [] }, "");
    game.setHud("charge", volts(0)); nextOdd();
  }
  function nextOdd() {
    if (m.lives <= 0) return endOdd();
    let q = null;
    // Go through every list once, in a random order, before any comes back. Harder levels reach deeper into the lists.
    while (!q) { if (!m.bag.length) m.bag = shuffle(Object.keys(window.KilovoltOdd)); q = question(m.bag.pop(), pick([0.25, 0.4, 0.6, 1, 1])); }
    m.q = q; m.max = m.t = oddTime(); m.phase = "ask"; game.setHud("round", `#${m.log.length + 1}`);
    ui.innerHTML = `${top("Short Circuit")}<h2 class="kv-prompt">Which one is <em>not</em> ${esc(q.cat.text.replace(/^Name /, "").replace(/\.$/, ""))}?</h2>
      <div class="kv-odd">${q.options.map((o, i) => `<button type="button" data-i="${i}"><kbd>${i + 1}</kbd><b>${esc(o.name)}</b></button>`).join("")}</div><p class="kv-hint" role="status"></p><div class="kv-actions" hidden><button class="btn primary" type="button" data-next>Next</button></div>`;
    $("[data-step]").innerHTML = k.livesHtml(m.lives, LIVES);
    ui.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => tapOdd(+b.dataset.i)));
    $("[data-next]").addEventListener("click", nextOdd); setTimeout(() => $("[data-i]")?.focus({ preventScroll: true }), 30);
  }
  /** i: the button tapped, or -1 when time ran out. */
  function tapOdd(i) {
    if (m?.kind !== "odd" || m.phase !== "ask") return;
    m.phase = "shown"; const { cat, options } = m.q, odd = options.find((o) => o.odd), ok = options[i]?.odd;
    m.log.push({ ok, name: odd.name, cat, from: odd.from });
    if (ok) { m.right++; m.run++; m.bestRun = Math.max(m.bestRun, m.run); Sound.pickup(); if (m.run % 5 === 0) Sound.zap(); } else { m.lives--; m.run = 0; Sound.miss(); }
    if (m.right >= 20) game.trophy("kv-odd");
    ui.querySelectorAll("[data-i]").forEach((b, n) => { b.disabled = true; b.classList.toggle("right", !!options[n].odd); b.classList.toggle("wrong", n === i && !ok); });
    say(`${ok ? "Yes!" : i < 0 ? "Time's up." : "Not that one."} ${odd.name} ${odd.from ? `is from a different list: ${lower(odd.from)}.` : "doesn't belong."}`, !ok);
    $("[data-step]").innerHTML = k.livesHtml(m.lives, LIVES); game.setHud("charge", volts(m.right * 10));
    $(".kv-actions").hidden = false; $("[data-next]").textContent = m.lives > 0 ? "Next" : "See results"; setTimeout(() => $("[data-next]")?.focus({ preventScroll: true }), 30);
  }
  function endOdd() {
    const n = m.right, was = saved.odd || 0; if (n > was) { saved.odd = n; save(); }
    const wrong = m.log.filter((x) => !x.ok);
    over(`<span class="kicker">Short Circuit · ${levelName()}</span><h2>${n} right</h2><div class="big-score">${volts(n * 10)}</div>${n > was && was ? '<span class="record">New best</span>' : ""}
      <p>Longest run without a miss: <b>${m.bestRun}</b>${was && n <= was ? ` · Your best: <b>${was}</b>` : ""}</p>
      <div class="overlay-actions"><button class="btn primary" data-primary>Play again</button></div>
      <h3 class="kv-set-h">The ones you missed</h3><ol class="kv-recap">${wrong.map((x) => `<li style="--tc:#ff8a8e"><span>Odd one</span><b>${esc(x.name)}</b><small>is not ${esc(x.cat.text.replace(/^Name /, "").replace(/\.$/, ""))}</small></li>`).join("")}</ol>`, startOdd);
  }

  /* ---------------- A to Z ---------------- */
  const ABC = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], azTime = () => pick([300, 240, 180, 150, 120]);
  const letterOf = (it) => { const c = KM.norm(it.name).replace(/^the /, "")[0].toUpperCase(); return /[A-Z]/.test(c) ? c : ""; };
  const letters = (c) => new Set(c.items.map(letterOf).filter(Boolean));
  const azLists = () => k.lists().filter((c) => letters(c).size >= 20);
  function startAz(c) {
    const have = letters(c);
    open("az", { cat: c, got: new Map(), have, max: azTime() }, `${top("A to Z")}<h2 class="kv-prompt">${esc(c.text)}</h2>
      <p class="kv-sub">Find one for as many letters as you can, in any order. <b data-got>0</b> of ${have.size} letters.</p>${form("Any letter, then press Enter…")}
      <ul class="kv-abc" aria-label="Letters">${ABC.map((L) => `<li data-l="${L}" class="${have.has(L) ? "" : "none"}"><b>${L}</b><small></small></li>`).join("")}</ul>
      <p class="kv-small">Dimmed letters have no answer on our list.</p><div class="kv-actions"><button class="btn sm ghost" type="button" data-stop>I'm done</button></div>`);
    game.setHud("round", `0/${have.size}`); game.setHud("charge", volts(0)); $("[data-stop]").addEventListener("click", endAz);
    wire(addAz);
  }
  function addAz(raw, input) {
    if (m?.kind !== "az" || m.phase !== "ask") return;
    const r = KM.matchList(m.cat.items, raw), it = r?.item, L = it && letterOf(it);
    if (!it || !L) { say(it ? `${it.name} doesn't start with a letter.` : missed(r, raw), true); Sound.error(); return input.select(); }
    if (m.got.has(L)) { say(`You already have ${m.got.get(L).name} for ${L}.`, true); return input.select(); }
    m.got.set(L, it); k.collect(m.cat, it); input.value = ""; input.focus({ preventScroll: true }); say(`${L}: ${it.name}`); Sound.pickup();
    const li = $(`[data-l="${L}"]`); li.classList.add("got"); li.querySelector("small").textContent = it.name;
    $("[data-got]").textContent = m.got.size; game.setHud("round", `${m.got.size}/${m.have.size}`); game.setHud("charge", volts(m.got.size * 10));
    if (m.got.size === m.have.size) endAz();
  }
  function endAz() {
    if (m?.kind !== "az" || m.phase !== "ask") return;
    const c = m.cat, n = m.got.size, was = saved.az?.[c.id] || 0, left = ABC.filter((L) => m.have.has(L) && !m.got.has(L));
    if (n > was) { (saved.az ||= {})[c.id] = n; save(); }
    if (n >= 15) game.trophy("kv-az"); if (!left.length) Sound.win();
    over(`<span class="kicker">A to Z · ${levelName()}</span><h2>${n} of ${m.have.size} letters</h2><div class="big-score">${volts(n * 10)}</div>${n > was && was ? '<span class="record">New best</span>' : ""}
      <p>${left.length ? esc(k.titleOf(c)) : "You got every letter!"}${was && n <= was ? ` · Your best: ${was}` : ""}</p>
      <div class="overlay-actions"><button class="btn primary" data-primary>Try this list again</button><button class="btn" data-lists>Pick another list</button></div>
      ${left.length ? `<h3 class="kv-set-h">You could have said</h3><ul class="kv-found all">${left.map((L) => `<li style="--tc:#3ba8ff"><b>${L}</b> ${esc(c.items.find((it) => letterOf(it) === L).name)}</li>`).join("")}</ul>` : ""}
      ${n ? `<h3 class="kv-set-h">The ones you found</h3><ul class="kv-found all">${[...m.got].sort().map(([L, it]) => `<li class="got" style="--tc:#3ddc97"><b>${L}</b> ${esc(it.name)}</li>`).join("")}</ul>` : ""}`, () => startAz(c));
    on(game.overlay.querySelector("[data-lists]"), () => k.showLists("az"));
  }

  /* ---------------- Pass and Play ---------------- */
  const passTime = () => pick([40, 30, 20, 14, 9]), HEARTS = 2;
  const passLists = () => k.lists().filter((c) => c.items.length >= 20);
  let names = ["", ""];
  function setupPass() {
    const ov = game.showOverlay(`<span class="kicker">Kilovolt</span><h2>Pass and Play</h2><p>Everyone shares this device. Take turns naming things from one list. You get ${passTime()} seconds a turn, and no repeats. Run out of time twice and you're out. The last player left wins.</p>
      <div class="kv-names">${names.map((n, i) => `<label><span>Player ${i + 1}</span><input type="text" maxlength="14" value="${esc(n)}" placeholder="Player ${i + 1}" data-name="${i}" autocomplete="off"></label>`).join("")}</div>
      <div class="menu-links">${names.length < 6 ? '<button class="btn sm" type="button" data-more>Add a player</button>' : ""}${names.length > 2 ? '<button class="btn sm" type="button" data-less>Remove a player</button>' : ""}</div>
      <div class="overlay-actions"><button class="btn primary" data-primary>Surprise us with a list</button><button class="btn" data-lists>Pick a list</button><button class="btn ghost" data-back>Back</button></div>`, { focus: false, onPrimary: () => startPass(any(passLists())) });
    ov.querySelectorAll("[data-name]").forEach((i) => i.addEventListener("input", () => { names[+i.dataset.name] = i.value; }));
    on(ov.querySelector("[data-more]"), () => { names.push(""); setupPass(); }); on(ov.querySelector("[data-less]"), () => { names.pop(); setupPass(); });
    on(ov.querySelector("[data-lists]"), () => k.showLists("pass")); on(ov.querySelector("[data-back]"), k.menu); k.toTop();
  }
  function startPass(c) {
    open("pass", { cat: c, used: new Set(), at: 0, max: passTime(), who: names.map((n, i) => ({ name: n.trim() || `Player ${i + 1}`, hearts: HEARTS, n: 0 })) }, `${top("Pass and Play")}<p class="kv-turn" role="status"></p><h2 class="kv-prompt small">${esc(c.text)}</h2>
      <ul class="kv-players"></ul>${form("Name one, then press Enter…")}<ul class="kv-found" aria-label="Already said"></ul><div class="kv-actions"><button class="btn sm ghost" type="button" data-give>I'm stuck</button></div>`);
    $("[data-give]").addEventListener("click", () => { loseHeart("gave up"); $("#kv-in").focus({ preventScroll: true }); }); wire(addPass); turn();
  }
  const alive = () => m.who.filter((p) => p.hearts > 0);
  function turn() {
    m.t = m.max = passTime(); const p = m.who[m.at];
    $(".kv-turn").innerHTML = `<b>${esc(p.name)}</b>, it's your turn`; $("#kv-in").value = "";
    $(".kv-players").innerHTML = m.who.map((x, i) => `<li class="${i === m.at ? "now" : ""}${x.hearts ? "" : " out"}"><b>${esc(x.name)}</b> ${x.hearts ? k.livesHtml(x.hearts, HEARTS) : "<small>Out</small>"} <small>${x.n} named</small></li>`).join("");
    game.setHud("round", `${m.used.size}/${m.cat.items.length}`); game.setHud("charge", volts(p.n * 10));
  }
  const pass = () => { do m.at = (m.at + 1) % m.who.length; while (!m.who[m.at].hearts); turn(); };
  function addPass(raw, input) {
    if (m?.kind !== "pass" || m.phase !== "ask") return;
    const r = KM.matchList(m.cat.items, raw), it = r?.item;
    if (!it) { say(`${missed(r, raw)} Try another!`, true); Sound.error(); return input.select(); }
    if (m.used.has(it)) { say(`${it.name} has been said. Try another!`, true); Sound.error(); return input.select(); }
    m.used.add(it); m.who[m.at].n++; Sound.pickup(); say(`${m.who[m.at].name} said ${it.name}.`);
    $(".kv-found").insertAdjacentHTML("afterbegin", `<li style="--tc:#3ba8ff">${esc(it.name)}</li>`);
    if (m.used.size === m.cat.items.length) return endPass(); pass(); input.focus({ preventScroll: true });
  }
  function loseHeart(why) {
    if (m?.kind !== "pass" || m.phase !== "ask") return;
    const p = m.who[m.at]; p.hearts--; Sound.miss(); say(`${p.name} ${why}${p.hearts ? "." : " and is out."}`, true);
    if (alive().length <= 1) return endPass(); pass();
  }
  function endPass() {
    const c = m.cat, rank = m.who.slice().sort((a, b) => b.hearts - a.hearts || b.n - a.n), win = rank[0], tie = m.used.size === c.items.length && rank[1].hearts === win.hearts && rank[1].n === win.n; Sound.win();
    const left = c.items.filter((it) => !m.used.has(it));
    over(`<span class="kicker">Pass and Play · ${levelName()}</span><h2>${tie ? "It's a tie!" : `${esc(win.name)} wins!`}</h2><p>${esc(k.titleOf(c))} · ${m.used.size} named together</p>
      <ol class="kv-recap">${rank.map((p) => `<li style="--tc:${p === win ? "#ffd166" : "#8a99ab"}"><span>${p.hearts ? "Still in" : "Out"}</span><b>${esc(p.name)}</b><small>${p.n} named</small></li>`).join("")}</ol>
      <div class="overlay-actions"><button class="btn primary" data-primary>New list</button><button class="btn" data-again>Same list again</button><button class="btn ghost" data-setup>Change players</button></div>
      ${left.length ? `<h3 class="kv-set-h">Some nobody said</h3><ul class="kv-found all">${shuffle(left).slice(0, 20).map((it) => `<li style="--tc:#3ba8ff">${esc(it.name)}</li>`).join("")}</ul>` : ""}`, () => { const l = passLists().filter((x) => x !== c); startPass(any(l)); });
    on(game.overlay.querySelector("[data-again]"), () => startPass(c)); on(game.overlay.querySelector("[data-setup]"), setupPass);
  }

  /* ---------------- Shared ---------------- */
  document.addEventListener("keydown", (e) => { if (m?.kind === "odd" && m.phase === "ask" && !ui.hidden && /^[1-4]$/.test(e.key) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); tapOdd(+e.key - 1); } });
  return {
    startOdd, startAz, setupPass, startPass, azLists, passLists, question, letters,
    azBest: (c) => saved.az?.[c.id] || 0,
    active: () => !!m && m.phase !== "done",
    stop: () => { if (m) m.phase = "done"; },
    onDifficulty: () => { if (!m || m.phase === "done") return; m.max = { odd: oddTime, az: azTime, pass: passTime }[m.kind](); m.t = Math.min(m.t, m.max); const d = $(".kv-diff"); if (d) d.textContent = levelName(); },
    update(dt) {
      if (m.phase !== "ask") return;
      m.t -= dt; const bar = $(".kv-timer i"), secs = `${Math.max(0, Math.ceil(m.t))} s`; bar.style.width = `${Math.max(0, m.t / m.max) * 100}%`; bar.classList.toggle("low", m.t < Math.min(10, m.max / 3));
      if (m.kind !== "odd" && $("[data-step]").textContent !== secs) $("[data-step]").textContent = secs;
      if (m.t > 0) return;
      const i = $("#kv-in"), raw = i?.value.trim();
      // A right answer that was typed but not entered still counts
      if (m.kind === "odd") tapOdd(-1); else if (m.kind === "az") { if (raw) addAz(raw, i); endAz(); } else { const was = m.used.size; if (raw) addPass(raw, i); if (m.used.size === was) loseHeart("ran out of time"); }
    },
  };
};
