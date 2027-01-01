/* ==========================================================================
   MERGE LAB — slide every part at once; two matching parts merge into the next
   part up the build: screw → bracket → channel → … → a whole robot.
   Steel Surge twist: Surge Bolts upgrade any part they touch, and the parts
   tree on the right shows what you're building toward. Pit stops undo a move.
   ========================================================================== */
(() => {
  "use strict";
  const { Game, Sound, COLORS: C, roundRect, ease, store, onSwipe, pick, level, levelName } = window.Arcade;
  // Phones get a tall layout (board on top, build list underneath) so the parts are big enough to read.
  const TALL = Math.min(innerWidth, screen.width || innerWidth) < 640;
  const W = TALL ? 560 : 960, H = TALL ? 760 : 600, BOARD = 520, BX = TALL ? 20 : 40, BY = TALL ? 20 : 40, ANIM = 0.11;
  const WILD = -1, MAX = 12;
  /** The build, lowest part first. tier n is worth 2^n points when you make it. */
  const PARTS = [null,
    ["Screw", "#6c7d92"], ["Bracket", "#8a9bb0"], ["Channel", "#3ba8ff"], ["Wheel", "#3ddc97"], ["Motor", "#ffb547"], ["Gearbox", "#ff8a3d"],
    ["Drivetrain", "#c38bff"], ["Lift", "#ff6fae"], ["Claw", "#5ee0e0"], ["Control Hub", "#ffd84d"], ["Robot", "#84cdff"], ["Champion", "#fff1a8"]];
  const value = (t) => 2 ** t;

  try { document.fonts?.load(`700 16px "Space Grotesk"`); document.fonts?.load(`600 12px "JetBrains Mono"`); } catch {}
  const game = new Game({ id: "mergelab", width: W, height: H, pausable: false });
  game.modes = [["classic", "Classic", "Build up to a whole robot."], ["orders", "Work Orders", "The shop needs parts. Make what each order asks for before its moves run out, and it ships off the board. Three late orders end the game."]];
  game.padHelp = "D-pad or left stick slides, B takes a pit stop (undo).";
  game.padKeys = { 1: "u", 2: "u" };
  game.puzzle = true;
  game.difficultyNote = "Super Easy plays on a bigger 5×5 board. Higher levels drop fewer Surge Bolts, give fewer pit stops, and spawn more brackets instead of screws.";
  let s, uid = 0;

  const cfg = () => ({ n: pick([5, 4, 4, 4, 4]), wild: pick([0.12, 0.08, 0.05, 0.025, 0]), two: pick([0.05, 0.1, 0.1, 0.2, 0.28]), undos: pick([5, 3, 2, 1, 0]) });
  function newRun() {
    const c = cfg();
    s = { ...c, tiles: [], score: 0, moves: 0, best: 0, over: false, won: false, animAt: 0, undoLeft: c.undos, hist: [], made: new Set(), jobs: null, late: 0, shipped: 0 };
    if (game.mode === "orders") { s.jobs = []; newJob(); newJob(); }
    spawn(); spawn(); updateHud(); game.setHud("undo", String(s.undoLeft));
  }
  /* Work Orders: two orders at a time. Bigger parts are asked for, and deadlines get tighter, as you ship more. */
  function newJob() {
    const top = Math.min(7, 3 + Math.floor(s.shipped / 3)), has = (t) => s.jobs.some((j) => j.t === t) || s.tiles.some((x) => !x.dead && x.t === t);
    const free = []; for (let t = 2; t <= top; t++) if (!has(t)) free.push(t);
    const t = free.length ? free[Math.floor(Math.random() * free.length)] : top + 1 > MAX ? top : top + 1;
    const due = Math.round((5 + 2 ** (t - 1) * 1.6) * pick([1.6, 1.25, 1, 0.9, 0.8]) * Math.max(0.55, 1 - s.shipped * 0.012)); s.jobs.push({ t, due, max: due });
  }
  /** After every move: ship any part an order is waiting for, then count the orders down. */
  function runJobs() {
    for (const j of [...s.jobs]) {
      const tile = s.tiles.find((x) => !x.dead && x.t === j.t); j.due--;
      const at = tile && center(tile.r, tile.c);
      if (tile) {
        tile.dead = true; s.jobs.splice(s.jobs.indexOf(j), 1); s.shipped++; const pts = value(j.t) * 5 + j.due * 2; s.score += pts;
        game.floaters.add(`SHIPPED +${pts}`, ...at, C.ok, 20); game.particles.burst(...at, { n: 26, color: C.ok, speed: 220, life: 0.6, gravity: 0 }); Sound.win(); if (s.shipped >= 15) game.trophy("ml-mode"); newJob();
      } else if (j.due <= 0) { s.jobs.splice(s.jobs.indexOf(j), 1); s.late++; Sound.fail(); game.shake(6); game.setMessage(`The ${PARTS[j.t][0]} order was late. ${s.late} of 3.`); newJob(); }
    }
  }
  const animP = () => (s ? Math.min(1, (performance.now() - s.animAt) / (ANIM * 1000)) : 1);
  const busy = () => s?.sliding || animP() < 1;
  const cell = () => (BOARD - 12) / s.n;
  const at = (r, c) => s.tiles.find((t) => !t.dead && t.r === r && t.c === c);
  function spawn() {
    const free = [];
    for (let r = 0; r < s.n; r++) for (let c = 0; c < s.n; c++) if (!at(r, c)) free.push([r, c]);
    if (!free.length) return;
    const [r, c] = free[Math.floor(Math.random() * free.length)];
    const t = Math.random() < s.wild ? WILD : Math.random() < s.two ? 2 : 1;
    s.tiles.push({ id: ++uid, t, r, c, pr: r, pc: c, born: 1, pop: 0 });
  }
  const snapshot = () => ({ tiles: s.tiles.filter((t) => !t.dead).map(({ id, t, r, c }) => ({ id, t, r, c })), score: s.score, moves: s.moves, jobs: s.jobs?.map((j) => ({ ...j })), late: s.late, shipped: s.shipped });

  /** Slide toward dir (L R U D). Returns true if anything moved. */
  function move(dir) {
    if (!s || s.over || game.overlayOpen()) return false;
    if (busy()) { s.next = dir; return false; } // a quick second press waits for the first slide to finish
    const before = snapshot();
    s.tiles = s.tiles.filter((t) => !t.dead);
    for (const t of s.tiles) { t.pr = t.r; t.pc = t.c; t.merged = false; t.born = 0; t.pop = 0; }
    const N = s.n, vert = dir === "U" || dir === "D", rev = dir === "R" || dir === "D";
    let moved = false, gained = 0;
    for (let line = 0; line < N; line++) {
      const cells = Array.from({ length: N }, (_, i) => (rev ? N - 1 - i : i));
      const row = cells.map((i) => (vert ? at(i, line) : at(line, i))).filter(Boolean);
      let slot = 0, last = null;
      for (const t of row) {
        const can = last && !last.merged && canMerge(last, t);
        if (can) {
          const nt = mergeTier(last, t);
          last.t = nt; last.merged = true; last.pop = 1; t.dead = true;
          const [r, c] = vert ? [cells[slot - 1], line] : [line, cells[slot - 1]]; t.r = r; t.c = c;
          gained += value(nt); moved = true;
          s.made.add(nt); s.best = Math.max(s.best, nt);
        } else {
          const [r, c] = vert ? [cells[slot], line] : [line, cells[slot]];
          if (t.r !== r || t.c !== c) moved = true;
          t.r = r; t.c = c; slot++; last = t;
        }
      }
    }
    if (!moved) { Sound.tone({ f: 180, dur: 0.06, type: "sine", vol: 0.05 }); return false; }
    s.hist.push(before); if (s.hist.length > 6) s.hist.shift();
    s.moves++; s.score += gained; s.animAt = performance.now();
    if (gained) {
      const top = Math.max(...s.tiles.filter((t) => t.merged && !t.dead).map((t) => t.t));
      Sound.combo(Math.min(8, top - 1)); game.shake(top >= 7 ? 4 : 0);
      for (const t of s.tiles) if (t.merged && !t.dead) { const [x, y] = center(t.r, t.c); game.particles.burst(x, y, { n: 8 + t.t * 2, color: PARTS[t.t]?.[1] || C.surge, speed: 160, life: 0.45, gravity: 0 }); }
    } else Sound.tick();
    s.sliding = true;
    game.later(() => { if (s.over) return; s.sliding = false; s.animAt = 0; if (s.jobs) runJobs(); spawn(); afterMove(); const d = s.next; s.next = null; if (d) move(d); }, ANIM * 1000);
    return true;
  }
  function canMerge(a, b) {
    if (a.t === WILD || b.t === WILD) return (a.t === WILD ? b.t : a.t) < MAX;
    return a.t === b.t && a.t < MAX;
  }
  function mergeTier(a, b) {
    if (a.t === WILD && b.t === WILD) return 2;
    if (a.t === WILD || b.t === WILD) return Math.min(MAX, (a.t === WILD ? b.t : a.t) + 1);
    return a.t + 1;
  }
  function afterMove() {
    updateHud();
    const b = s.best;
    if (b >= 5) game.trophy("ml-motor");
    if (b >= 7) game.trophy("ml-drive");
    if (b >= 11) game.trophy("ml-robot");
    if (s.score >= 10000) game.trophy("ml-10k");
    if (level() === 4 && b >= 7) game.trophy("ml-extreme");
    for (const t of s.tiles) if (t.pop && t.t >= 5 && t.t !== WILD) game.floaters.add(PARTS[t.t][0].toUpperCase(), ...center(t.r, t.c), PARTS[t.t][1], 20);
    if (b >= 11 && !s.won) {
      s.won = true; Sound.win();
      game.showOverlay(`<span class="kicker">Robot complete</span><h2>You built a robot!</h2><div class="big-score">${s.score.toLocaleString()}</div>
        <p>points in ${s.moves} moves · ${levelName()}. Keep going for a Champion?</p>
        <div class="overlay-actions"><button class="btn primary" data-primary>Keep building</button><button class="btn" data-end>Finish here</button></div>`, { onPrimary: () => { game.hideOverlay(); checkEnd(); } });
      game.overlay.querySelector("[data-end]")?.addEventListener("click", () => endRun("Shop's done for the day"));
      return;
    }
    checkEnd();
  }
  const stuck = () => (s.jobs && s.late >= 3) || !hasMoves();
  function checkEnd() { if (stuck()) game.later(() => { if (!s.over && stuck()) endRun(); }, 450); } // a pit stop in time still saves the run
  function hasMoves() {
    const live = s.tiles.filter((t) => !t.dead);
    if (live.length < s.n * s.n) return true;
    for (const t of live) for (const [dr, dc] of [[0, 1], [1, 0]]) { const o = at(t.r + dr, t.c + dc); if (o && canMerge(t, o)) return true; }
    return false;
  }
  function undo() {
    if (!s || s.over || !s.undoLeft || !s.hist.length || busy()) { Sound.tone({ f: 160, dur: 0.08, type: "sine", vol: 0.05 }); if (s && !s.undoLeft) game.setMessage(s.undos ? "No pit stops left this game." : "No pit stops on Extreme."); return; }
    const h = s.hist.pop(); s.undoLeft--;
    s.tiles = h.tiles.map((t) => ({ ...t, pr: t.r, pc: t.c, born: 0, pop: 0 })); s.next = null; s.score = h.score; s.moves = h.moves; if (s.jobs) { s.jobs = h.jobs; s.late = h.late; s.shipped = h.shipped; }
    Sound.rewind(); updateHud(); game.setHud("undo", String(s.undoLeft));
    game.setMessage(`Pit stop: last move undone. ${s.undoLeft} left.`);
  }
  function endRun(why) {
    if (s.over) return; s.over = true; game.stop();
    const rec = game.submitBest(s.score, s.score.toLocaleString());
    const top = s.best ? PARTS[s.best][0] : "Screw";
    Sound.gameOver();
    game.showOverlay(`<span class="kicker">${why || (s.late >= 3 ? "Shop closed" : "Out of space")}</span><h2>${s.best >= 11 ? "Robot builder" : s.best >= 7 ? "Drivetrain done" : s.best >= 5 ? "Motor mounted" : "Keep building"}</h2>
      <div class="big-score">${s.score.toLocaleString()}</div><p>points · ${s.jobs ? `${s.shipped} order${s.shipped === 1 ? "" : "s"} shipped` : `best part: <b>${top}</b>`} · ${s.moves} moves · ${levelName()}</p>
      ${rec ? '<span class="record">New personal best</span>' : `<p>Best: ${game.best()?.label ?? "—"}</p>`}
      <div class="overlay-actions"><button class="btn primary" data-primary>Build again</button><a class="btn" href="../arcade.html">More games</a></div>`, { onPrimary: begin });
  }
  function updateHud() { game.setHud("score", s.score.toLocaleString()); game.setHud("part", s.best ? PARTS[s.best][0] : "—"); }

  game.update = (dt) => {
    if (!s) return;
    for (const t of s.tiles) { t.born = Math.max(0, t.born - dt * 6); t.pop = Math.max(0, t.pop - dt * 5); }
  };

  let seen = ""; game.still = () => { if (!s) return true; if (busy() || s.tiles.some((t) => t.born || t.pop)) { seen = ""; return false; } const now = `${s.moves}|${s.score}|${s.tiles.length}|${s.over}`; return now === seen || ((seen = now), false); };

  /* ---------------- Rendering ---------------- */
  const center = (r, c) => { const z = cell(); return [BX + 6 + c * z + z / 2, BY + 6 + r * z + z / 2]; };
  function drawPart(ctx, t, x, y, z, scale = 1) {
    const sz = (z - 10) * scale;
    ctx.save(); ctx.translate(x, y);
    if (t === WILD) {
      ctx.fillStyle = "#14202c"; roundRect(ctx, -sz / 2, -sz / 2, sz, sz, 12); ctx.fill();
      ctx.strokeStyle = C.surge; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = C.surge; ctx.beginPath(); const b = sz * 0.28;
      ctx.moveTo(b * 0.2, -b * 1.2); ctx.lineTo(-b * 0.7, b * 0.15); ctx.lineTo(-b * 0.05, b * 0.15); ctx.lineTo(-b * 0.3, b * 1.2); ctx.lineTo(b * 0.75, -b * 0.25); ctx.lineTo(b * 0.08, -b * 0.25); ctx.closePath(); ctx.fill();
      ctx.font = `700 ${Math.max(10, sz * 0.1)}px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.fillStyle = C.surge2; ctx.fillText("SURGE", 0, sz / 2 - sz * 0.08);
      ctx.restore(); return;
    }
    const [name, col] = PARTS[t];
    const g = ctx.createLinearGradient(0, -sz / 2, 0, sz / 2); g.addColorStop(0, "#26354a"); g.addColorStop(1, "#141e2a");
    ctx.fillStyle = g; roundRect(ctx, -sz / 2, -sz / 2, sz, sz, 12); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = t >= 10 ? 4 : 2.5; ctx.stroke();
    ctx.fillStyle = col; roundRect(ctx, -sz / 2, -sz / 2, sz, 7, 5); ctx.fill();
    // tier pips
    const pips = Math.min(t, 12), pw = Math.min(7, (sz - 20) / 12);
    ctx.globalAlpha = 0.85; for (let i = 0; i < pips; i++) { ctx.beginPath(); ctx.arc(-((pips - 1) * pw) / 2 + i * pw, sz / 2 - 11, 2, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.fillStyle = "#e9eef4"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const fs = Math.max(11, Math.min(sz * 0.19, (sz * 1.6) / Math.max(5, name.length)));
    ctx.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`; ctx.fillText(name, 0, -2);
    ctx.font = `600 ${Math.max(9, sz * 0.1)}px "JetBrains Mono", monospace`; ctx.fillStyle = col; ctx.fillText(value(t).toLocaleString(), 0, fs * 0.95);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  }
  game.render = (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0a111c"); g.addColorStop(1, "#06090d");
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    // board
    ctx.fillStyle = "#0e151d"; roundRect(ctx, BX, BY, BOARD, BOARD, 18); ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    const n = s ? s.n : 4, z = (BOARD - 12) / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { ctx.fillStyle = "#121b26"; roundRect(ctx, BX + 6 + c * z + 5, BY + 6 + r * z + 5, z - 10, z - 10, 12); ctx.fill(); }
    if (s) {
      const p = animP(), k = p < 1 ? ease.outCubic(p) : 1;
      const list = [...s.tiles].sort((a, b) => (a.dead ? -1 : 0) - (b.dead ? -1 : 0));
      for (const t of list) {
        if (t.dead && p >= 1) continue;
        const r = t.pr + (t.r - t.pr) * k, c = t.pc + (t.c - t.pc) * k;
        const [x, y] = [BX + 6 + c * z + z / 2, BY + 6 + r * z + z / 2];
        const sc = t.born > 0 ? 1 - t.born * 0.7 : 1 + Math.sin((1 - t.pop) * Math.PI) * t.pop * 0.12;
        drawPart(ctx, t.t, x, y, z, sc);
      }
    }
    // parts tree: a list on the right (wide screens) or a grid of chips under the board (phones)
    const PX = TALL ? BX : 610, PY = TALL ? BY + BOARD + 14 : 40, CW = TALL ? (BOARD - 15) / 4 : 310, CH = TALL ? 38 : 34, GAP = TALL ? 44 : 40;
    ctx.fillStyle = C.muted; ctx.font = '600 13px "JetBrains Mono", monospace'; ctx.textAlign = "left"; ctx.fillText("THE BUILD", PX, PY + 8);
    const shown = s?.jobs ? 8 : MAX;
    for (let t = 1; t <= shown; t++) {
      const col = TALL ? (t - 1) % 4 : 0, row = TALL ? Math.floor((t - 1) / 4) : t - 1;
      const x = PX + col * (CW + 5), y = PY + 22 + row * GAP, have = s && s.made.has(t), next = s && t === Math.min(MAX, (s.best || 0) + 1);
      ctx.globalAlpha = have || !s || t <= 2 ? 1 : next ? 0.85 : 0.35;
      ctx.fillStyle = have ? "#16222f" : "#0e151d"; roundRect(ctx, x, y, CW, CH, 9); ctx.fill();
      ctx.strokeStyle = next ? PARTS[t][1] : C.line; ctx.lineWidth = next ? 2 : 1; ctx.stroke();
      ctx.fillStyle = PARTS[t][1]; roundRect(ctx, x, y, 6, CH, 3); ctx.fill();
      ctx.fillStyle = C.text; ctx.font = `600 ${TALL ? 14 : 15}px "Space Grotesk", system-ui, sans-serif`; ctx.fillText(PARTS[t][0], x + 14, y + (TALL ? 24 : 22));
      if (!TALL) { ctx.fillStyle = C.dim; ctx.font = '500 12px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.fillText(next && !have ? "NEXT" : value(t).toLocaleString(), x + CW - 12, y + 22); ctx.textAlign = "left"; }
      ctx.globalAlpha = 1;
    }
    if (s?.jobs) s.jobs.forEach((j, i) => {
      const w = TALL ? (BOARD - 5) / 2 : CW, h = TALL ? 40 : 66, x = PX + (TALL ? i * (w + 5) : 0), y = PY + 22 + (TALL ? 2 * GAP : 8 * GAP + 6 + i * 74), low = j.due <= 5, col = PARTS[j.t][1];
      ctx.fillStyle = "#16222f"; roundRect(ctx, x, y, w, h, 10); ctx.fill(); ctx.strokeStyle = low ? C.danger : col; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = "left"; ctx.fillStyle = C.text; ctx.font = `700 ${TALL ? 15 : 18}px "Space Grotesk", system-ui, sans-serif`; ctx.fillText(`Order: ${PARTS[j.t][0]}`, x + 12, y + (TALL ? 25 : 28));
      ctx.textAlign = "right"; ctx.fillStyle = low ? C.danger : C.muted; ctx.font = `600 ${TALL ? 12 : 13}px "JetBrains Mono", monospace`; ctx.fillText(TALL ? `${j.due}` : `${j.due} moves`, x + w - 12, y + (TALL ? 25 : 27)); ctx.textAlign = "left";
      ctx.fillStyle = "#0b1117"; roundRect(ctx, x + 12, y + h - (TALL ? 9 : 20), w - 24, TALL ? 4 : 8, 3); ctx.fill(); ctx.fillStyle = low ? C.danger : C.ok; roundRect(ctx, x + 12, y + h - (TALL ? 9 : 20), Math.max(6, (w - 24) * Math.min(1, j.due / j.max)), TALL ? 4 : 8, 3); ctx.fill();
    });
    if (s?.jobs) { ctx.fillStyle = s.late ? C.danger : C.muted; ctx.font = '600 13px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.fillText(`LATE ${s.late}/3`, PX + (TALL ? BOARD : CW), PY + 8); ctx.textAlign = "left"; }
    if (s && s.wild && !(TALL && s.jobs)) { ctx.fillStyle = C.surge2; ctx.font = '500 12px "JetBrains Mono", monospace'; ctx.fillText("SURGE BOLT = upgrades any part", PX, PY + 22 + (TALL ? 3 * GAP + 4 : MAX * 40 + 14)); }
    game.particles.draw(ctx); game.floaters.draw(ctx);
  };

  /* ---------------- Input ---------------- */
  const KEYMAP = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D", a: "L", d: "R", w: "U", s: "D", A: "L", D: "R", W: "U", S: "D" };
  game.onKey = (e) => {
    if (game.overlayOpen()) return;
    if (KEYMAP[e.key]) { e.preventDefault(); move(KEYMAP[e.key]); }
    else if (e.key === "u" || e.key === "U" || ((e.ctrlKey || e.metaKey) && e.key === "z")) { e.preventDefault(); undo(); }
  };
  onSwipe(game.stage, (d) => { if (!game.overlayOpen()) move(d); });
  document.querySelectorAll("[data-act=undo]").forEach((b) => b.addEventListener("click", undo));
  document.querySelectorAll(".dpad [data-dir]").forEach((b) => b.addEventListener("click", () => { if (!game.overlayOpen()) move(b.dataset.dir); }));
  game.onDifficulty = () => { if (s && !s.moves) newRun(); };

  function begin() { newRun(); game.start(); game.setMessage(s.jobs ? "Make the parts on the order cards before their moves run out. Finished orders ship off the board." : "Slide with the arrow keys or swipe. Match two of the same part to build the next one."); }
  game.begin = begin; // online matches start runs too
  game.setHudBest(game.best()?.label ?? "—");
  game.setMessage("Merge matching parts to build your way up to a whole robot.");
  game.showOverlay(`<span class="kicker">Steel Surge Arcade</span><h2>Merge Lab</h2>
    <p>Every part on the bench slides at once. Push two matching parts together and they become the next part in the build: screws make brackets, brackets make channel, and so on up to a whole robot. Surge Bolts upgrade any part they touch.</p>
    <div class="keys"><span class="kbd">←</span><span class="kbd">↑</span><span class="kbd">↓</span><span class="kbd">→</span><span style="color:#8594a7;font-size:13px;align-self:center">or swipe · U to undo</span></div>
    <div class="overlay-actions"><button class="btn primary" data-primary>Start building</button></div>`, { onPrimary: begin });
})();
