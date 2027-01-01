/* ==========================================================================
   SURGE DASH — an endless run across the field. Jump crates and drones, duck
   under trusses, and grab batteries: the charge drains every second, and the
   run ends when the battery is flat or the robot crashes too many times.
   Steel Surge twist: battery management, like a real match.
   ========================================================================== */
(() => {
  "use strict";
  const { Game, Sound, COLORS: C, drawBot, roundRect, clamp, rand, pick, level, levelName, diff } = window.Arcade;
  const W = 960, H = 540, GROUND = 440, BOT_X = 190, TILE = 120;
  const GRAV = 2700, JUMP = -930, BOT_H = 58, DUCK_H = 30, BOT_W = 64;

  const game = new Game({ id: "surgedash", width: W, height: H });
  game.modes = [["classic", "Classic", "Drive until the battery is flat or you crash."], ["sprint", "Sprint", "60 seconds, no crashing out. Batteries give a speed boost, and hitting something slows you way down."]];

  game.padHelp = "A jumps, hold down to duck.";
  game.bestHud = "dist";
  game.difficultyNote = "Higher levels start faster, speed up sooner, drain the battery quicker, and give fewer shields. Super Easy and Easy show a warning before trusses.";
  let s, holdDown = false;

  function newRun() {
    s = {
      sprint: game.mode === "sprint", left: 60, boost: 0, base: 380 * diff(),
      x: 0, speed: 380 * diff(), maxSpeed: 980, ramp: pick([5, 7, 9, 12, 15]), drain: pick([2.5, 3.5, 4.5, 6, 7.5]),
      y: GROUND, vy: 0, jumps: 0, duck: false, charge: 100, shields: pick([3, 2, 1, 1, 0]), hurt: 0,
      obs: [], cells: [], nextObs: 700, nextCell: 500, batteries: 0, over: false, t: 0, lastTile: 0, warn: level() <= 1,
    };
    updateHud();
  }
  const tiles = () => Math.floor(s.x / TILE);

  function jump() {
    if (!game.running || game.paused || !s || s.over) return;
    if (s.y >= GROUND - 0.5) { s.vy = JUMP; s.jumps = 1; Sound.tone({ f: 300, f2: 620, dur: 0.12, type: "triangle", vol: 0.1 }); }
    else if (s.jumps === 1) { s.vy = JUMP * 0.85; s.jumps = 2; Sound.tone({ f: 420, f2: 820, dur: 0.12, type: "triangle", vol: 0.1 }); game.particles.burst(BOT_X, s.y, { n: 10, color: C.surge2, speed: 140, life: 0.35, gravity: 300, angle: Math.PI / 2, spread: 1.4 }); }
  }

  /* Obstacles: crate (jump), tall stack (double jump), drone (jump or duck), truss (duck). */
  function addObstacle() {
    const t = tiles(), opts = ["crate", "crate", "drone"];
    if (t > 15) opts.push("truss", "truss");
    if (t > 40) opts.push("tall");
    const kind = opts[Math.floor(Math.random() * opts.length)], x = W + 60;
    if (kind === "crate") s.obs.push({ kind, x, w: rand(44, 70), h: rand(40, 62) });
    else if (kind === "tall") s.obs.push({ kind, x, w: 56, h: 112 });
    else if (kind === "drone") s.obs.push({ kind, x, w: 54, h: 30, y: GROUND - rand(70, 120), bob: rand(0, 6) });
    else s.obs.push({ kind, x, w: rand(120, 200), h: 26, y: GROUND - 50 - 26 });
    const gap = rand(420, 760) * (0.75 + 0.25 * (380 / Math.max(380, s.speed))) + s.speed * 0.35;
    s.nextObs = gap;
    if (Math.random() < 0.35) s.nextCell = Math.min(s.nextCell, gap * 0.5);
  }
  function addCell() {
    const high = Math.random() < 0.45;
    s.cells.push({ x: W + 40, y: high ? GROUND - rand(140, 200) : GROUND - 30, spin: 0 });
    s.nextCell = rand(520, 980);
  }
  function box(o) {
    if (o.kind === "drone") return { x: o.x, y: o.y + Math.sin(s.t * 4 + o.bob) * 6, w: o.w, h: o.h };
    if (o.kind === "truss") return { x: o.x, y: o.y, w: o.w, h: o.h };
    return { x: o.x, y: GROUND - o.h, w: o.w, h: o.h };
  }
  const botBox = () => { const h = s.duck ? DUCK_H : BOT_H; return { x: BOT_X - BOT_W / 2 + 6, y: s.y - h + 4, w: BOT_W - 12, h: h - 6 }; };
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function crash(o) {
    if (s.hurt > 0) return;
    game.shake(12); Sound.hit();
    game.particles.burst(BOT_X, s.y - 30, { n: 26, color: C.danger, speed: 260, life: 0.6, gravity: 500 });
    o.gone = true;
    if (s.sprint) { s.speed = s.base * 0.6; s.boost = 0; s.hurt = 1.2; game.floaters.add("SLOWED", BOT_X, s.y - 80, C.danger, 18); return; }
    if (s.shields > 0) { s.shields--; s.hurt = 1.4; game.floaters.add("SHIELD USED", BOT_X, s.y - 80, C.amber, 18); updateHud(); return; }
    endRun("Crashed");
  }

  function endRun(why) {
    if (s.over) return; s.over = true; game.stop();
    const d = tiles(), rec = game.submitBest(d, `${d} tiles`);
    Sound.gameOver();
    game.showOverlay(`<span class="kicker">${why === "Battery" ? "Battery flat" : why === "Time" ? "Time" : "Robot down"}</span><h2>${d >= 1000 ? "Marathon machine" : d >= 500 ? "Long haul" : d >= 100 ? "Good run" : "Keep driving"}</h2>
      <div class="big-score">${d}</div><p>tiles driven · ${s.batteries} batter${s.batteries === 1 ? "y" : "ies"} grabbed · ${levelName()}</p>
      ${why === "Battery" ? "<p>Tip: grab batteries early. The charge drains faster than you think, just like a real match.</p>" : ""}
      ${rec ? '<span class="record">New personal best</span>' : `<p>Best: ${game.best()?.label ?? "—"}</p>`}
      <div class="overlay-actions"><button class="btn primary" data-primary>Run again</button><a class="btn" href="../arcade.html">More games</a></div>`, { onPrimary: begin });
  }
  function updateHud() {
    game.setHud("dist", String(tiles())); game.setHud("charge", s.sprint ? "—" : `${Math.ceil(s.charge)}%`); game.setHud("shields", s.sprint ? "—" : String(s.shields));
  }

  game.update = (dt) => {
    if (!s || s.over) return;
    s.t += dt; s.hurt = Math.max(0, s.hurt - dt);
    s.speed = Math.min(s.maxSpeed, s.speed + (s.sprint ? Math.max(s.ramp * 1.4, s.speed < s.base ? 160 : 0) : s.ramp) * dt);
    s.boost = Math.max(0, s.boost - dt);
    if (s.sprint && game.runClock(s, dt)) { updateHud(); return endRun("Time"); }
    const dx = s.speed * (s.boost > 0 ? 1.3 : 1) * dt; s.x += dx;
    // physics
    s.duck = holdDown && s.y >= GROUND - 0.5;
    if (holdDown && s.y < GROUND - 0.5) s.vy += GRAV * 1.6 * dt; // fast-fall
    s.vy += GRAV * dt; s.y += s.vy * dt;
    if (s.y >= GROUND) { if (s.vy > 600) Sound.thud(); s.y = GROUND; s.vy = 0; s.jumps = 0; }
    // battery
    if (!s.sprint) s.charge -= s.drain * dt;
    if (s.charge <= 20 && Math.floor(s.t * 2) !== Math.floor((s.t - dt) * 2)) Sound.warn?.();
    if (s.charge <= 0) { s.charge = 0; updateHud(); return endRun("Battery"); }
    // spawn
    s.nextObs -= dx; s.nextCell -= dx;
    if (s.nextObs <= 0) addObstacle();
    if (s.nextCell <= 0) addCell();
    const bb = botBox();
    for (const o of s.obs) { o.x -= dx; if (!o.gone && hit(bb, box(o))) crash(o); }
    s.obs = s.obs.filter((o) => o.x + o.w > -40 && !o.gone);
    for (const c of s.cells) {
      c.x -= dx; c.spin += dt * 3;
      if (!c.got && hit(bb, { x: c.x - 16, y: c.y - 22, w: 32, h: 44 })) {
        c.got = true; s.batteries++; s.charge = Math.min(100, s.charge + 25);
        if (s.sprint) s.boost = 2.5; Sound.pickup(); game.floaters.add(s.sprint ? "BOOST" : "+25%", c.x, c.y - 30, C.ok, 18);
        game.particles.burst(c.x, c.y, { n: 14, color: C.ok, speed: 160, life: 0.4, gravity: 0 });
        if (s.batteries >= 15) game.trophy("sd-charge");
      }
    }
    s.cells = s.cells.filter((c) => c.x > -40 && !c.got);
    // milestones
    const t = tiles();
    if (t !== s.lastTile) {
      s.lastTile = t;
      if (t % 100 === 0) { game.floaters.add(`${t} TILES`, W / 2, 120, C.amber, 26); Sound.win(); }
      if (s.sprint && t >= 250) game.trophy("sd-mode");
      if (t >= 100) game.trophy("sd-100");
      if (t >= 500) game.trophy("sd-500");
      if (t >= 1000) game.trophy("sd-1000");
      if (level() === 4 && t >= 300) game.trophy("sd-extreme");
    }
    if (Math.floor(s.t * 10) !== Math.floor((s.t - dt) * 10)) updateHud();
  };

  /* ---------------- Rendering ---------------- */
  game.render = (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0a111c"); g.addColorStop(1, "#06090d");
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    const off = s ? s.x : 0;
    // far wall: field perimeter panels
    ctx.fillStyle = "#0d1520"; ctx.fillRect(-20, GROUND - 210, W + 40, 80);
    ctx.strokeStyle = "#16212e"; ctx.lineWidth = 2;
    for (let x = -(off * 0.3 % 160); x < W + 160; x += 160) { ctx.strokeRect(x, GROUND - 210, 160, 80); }
    // field tiles
    ctx.fillStyle = "#0e151d"; ctx.fillRect(-20, GROUND, W + 40, H - GROUND + 20);
    ctx.fillStyle = C.steel; ctx.fillRect(-20, GROUND, W + 40, 3);
    ctx.strokeStyle = "#16202b"; ctx.lineWidth = 1;
    for (let x = -(off % TILE); x < W + TILE; x += TILE) { ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 60, H); ctx.stroke(); }
    if (!s) { drawBot(ctx, BOT_X, GROUND - BOT_W * 0.41, BOT_W, { glow: 12 }); return; }
    // Your best run: a flag on the field where it ended
    const bestT = game.best()?.value;
    if (bestT > 0) {
      const fx = BOT_X + bestT * TILE - s.x;
      if (fx > -40 && fx < W + 40) {
        ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, GROUND); ctx.lineTo(fx, GROUND - 150); ctx.stroke();
        ctx.fillStyle = C.amber; ctx.beginPath(); ctx.moveTo(fx, GROUND - 150); ctx.lineTo(fx + 46, GROUND - 136); ctx.lineTo(fx, GROUND - 122); ctx.closePath(); ctx.fill();
        ctx.font = '700 12px "JetBrains Mono", monospace'; ctx.textAlign = "center"; ctx.fillText(`BEST ${bestT}`, fx, GROUND - 160); ctx.textAlign = "left";
      }
    }
    // batteries
    for (const c of s.cells) {
      ctx.save(); ctx.translate(c.x, c.y + Math.sin(c.spin) * 4);
      ctx.fillStyle = "#13202b"; roundRect(ctx, -14, -20, 28, 40, 6); ctx.fill(); ctx.strokeStyle = C.ok; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = C.ok; ctx.fillRect(-6, -25, 12, 5); ctx.fillRect(-9, 2, 18, 14);
      ctx.restore();
    }
    // obstacles
    for (const o of s.obs) {
      const b = box(o);
      if (o.kind === "drone") {
        ctx.fillStyle = "#2a1a22"; roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill(); ctx.strokeStyle = C.danger; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = C.steelHi; ctx.beginPath(); ctx.moveTo(b.x - 6, b.y - 4); ctx.lineTo(b.x + 18, b.y - 4); ctx.moveTo(b.x + b.w - 18, b.y - 4); ctx.lineTo(b.x + b.w + 6, b.y - 4); ctx.stroke();
        ctx.fillStyle = C.danger; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 5, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === "truss") {
        if (s.warn && b.x > W - 260) { ctx.fillStyle = C.amber; ctx.font = '700 13px "JetBrains Mono", monospace'; ctx.textAlign = "center"; ctx.fillText("DUCK ↓", Math.min(W - 50, b.x + b.w / 2), b.y - 14); }
        ctx.fillStyle = C.steel; ctx.fillRect(b.x - 6, -20, 10, b.y + 20); ctx.fillRect(b.x + b.w - 4, -20, 10, b.y + 20);
        ctx.fillStyle = "#3a4a5e"; roundRect(ctx, b.x, b.y, b.w, b.h, 4); ctx.fill();
        ctx.strokeStyle = C.amber; ctx.lineWidth = 2;
        for (let x = b.x + 8; x < b.x + b.w - 8; x += 18) { ctx.beginPath(); ctx.moveTo(x, b.y + 4); ctx.lineTo(x + 9, b.y + b.h - 4); ctx.stroke(); }
      } else {
        const col = o.kind === "tall" ? C.violet : C.amber;
        for (let y = b.y + b.h; y > b.y + 6; y -= 28) {
          const h = Math.min(28, y - b.y);
          ctx.fillStyle = "#1f2a38"; roundRect(ctx, b.x, y - h, b.w, h - 2, 5); ctx.fill();
          ctx.fillStyle = col; roundRect(ctx, b.x, y - h, b.w, 5, 3); ctx.fill();
        }
      }
    }
    // robot
    const sq = s.duck ? 0.45 : s.y < GROUND - 1 ? -0.06 : 0, hh = BOT_W * 0.82 * (1 - sq), blink = s.hurt > 0 && Math.floor(s.hurt * 12) % 2 === 0;
    if (!blink) drawBot(ctx, BOT_X, s.y - hh / 2, BOT_W, { glow: 12, squash: sq, hot: s.charge < 20 ? 0.6 : 0 });
    if (s.boost > 0) { ctx.strokeStyle = C.surge2; ctx.lineWidth = 3; ctx.globalAlpha = Math.min(1, s.boost); for (let i = 0; i < 4; i++) { const y = s.y - 12 - i * 14, x = BOT_X - 44 - ((s.t * 400 + i * 37) % 60); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 40, y); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (s.sprint) { game.drawClock(ctx, s.left, W - 80); game.particles.draw(ctx); game.floaters.draw(ctx); return; }
    // battery bar
    const bw = 220, bx = W - bw - 24, by = 22;
    ctx.fillStyle = "#0e151d"; roundRect(ctx, bx, by, bw, 20, 6); ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = s.charge > 40 ? C.ok : s.charge > 20 ? C.amber : C.danger; roundRect(ctx, bx + 3, by + 3, (bw - 6) * clamp(s.charge / 100, 0, 1), 14, 4); ctx.fill();
    ctx.fillStyle = C.muted; ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.fillText("BATTERY", bx - 8, by + 14); ctx.textAlign = "left";
    game.particles.draw(ctx); game.floaters.draw(ctx);
  };

  /* ---------------- Input ---------------- */
  game.onKey = (e) => {
    if (game.overlayOpen()) return;
    if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") { e.preventDefault(); jump(); }
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") { e.preventDefault(); holdDown = true; }
  };
  game.onKeyUp = (e) => { if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") holdDown = false; };
  game.stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".overlay") || game.overlayOpen()) return; e.preventDefault(); Sound.ensure();
    const r = game.stage.getBoundingClientRect();
    if (e.clientY - r.top > r.height * 0.72) { holdDown = true; } else jump();
  });
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => { holdDown = false; });
  const jb = document.querySelector("[data-pad=jump]"), db = document.querySelector("[data-pad=duck]");
  jb?.addEventListener("pointerdown", (e) => { e.preventDefault(); Sound.ensure(); jump(); });
  db?.addEventListener("pointerdown", (e) => { e.preventDefault(); Sound.ensure(); holdDown = true; });
  db?.addEventListener("pointerleave", () => { holdDown = false; });

  function begin() { holdDown = false; newRun(); game.start(); game.setMessage("Space or tap to jump (twice for a double jump). Hold ↓ to duck. Grab batteries!" + (s.sprint ? " They speed you up." : "")); }
  game.begin = begin; // online matches start runs too
  game.setHudBest(game.best()?.label ?? "—");
  game.setMessage("Drive as far as you can before the battery runs out.");
  game.showOverlay(`<span class="kicker">Steel Surge Arcade</span><h2>Surge Dash</h2>
    <p>Our robot is racing across the field. Jump crates and drones, duck under trusses, and grab batteries: the charge drains every second, just like in a real match. How many tiles can you drive?</p>
    <div class="keys"><span class="kbd">Space</span><span class="kbd">↓</span><span style="color:#8594a7;font-size:13px;align-self:center">or tap to jump · tap low to duck</span></div>
    <div class="overlay-actions"><button class="btn primary" data-primary>Start driving</button></div>`, { onPrimary: begin });
})();
