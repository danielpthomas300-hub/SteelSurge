/* ==========================================================================
   Steel Surge — Autonomous sketcher
   Draw a robot's autonomous on a real top-down map of any season's field, with
   a finger, pen, mouse, or the keyboard. Used in the scouting sheets and the
   path planner. Maps: assets/img/fields/<year>.webp (tools/make_fields.mjs).

     const pad = AutoSketch.mount(host, { year, name, data, flip, full, onChange });
     pad.set(data)  pad.get()  pad.destroy()
     AutoSketch.picture(year, [sketch, …])  → a small <svg> with every path on it
   Math (length, time, simplifying, flipping): sheet-model.js
   ========================================================================== */
(() => {
  "use strict";
  const M = window.SheetModel;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ASSET_V = (document.querySelector('script[src*="auto-sketch.js"]')?.src.match(/\?v=\w+/) || [""])[0];
  const map = (y) => new URL(`assets/img/fields/${Number(y)}.webp${ASSET_V}`, new URL(".", location.href)).href;
  const VIEW = 152, HALF = VIEW / 2; // inches shown: the field plus 4 in. of border on each side
  const X = (x) => x + HALF, Y = (y) => HALF - y;
  const COLORS = ["#ffd23f", "#5ef2a2", "#ff8ad8", "#8fd3ff"];
  const STOP = { S: { c: "#3ddc97", i: "S" }, P: { c: "#ffb547", i: "P" }, W: { c: "#c9a6ff", i: "W" }, E: { c: "#ffffff", i: "E" } };
  const r1 = (v) => Math.round(v * 10) / 10;

  const line = (pts, color, w = 2.2, extra = "") => (pts.length > 1 ? `<polyline points="${pts.map((p) => `${r1(X(p[0]))},${r1(Y(p[1]))}`).join(" ")}" fill="none" stroke="#0b0f14" stroke-opacity=".55" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pts.map((p) => `${r1(X(p[0]))},${r1(Y(p[1]))}`).join(" ")}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>` : "");
  const stopDot = (p, r = 3.6) => `<circle cx="${r1(X(p[0]))}" cy="${r1(Y(p[1]))}" r="${r}" fill="${STOP[p[2]].c}" stroke="#0b0f14" stroke-width=".8"/><text x="${r1(X(p[0]))}" y="${r1(Y(p[1]) + r * 0.45)}" font-size="${r * 1.3}" font-weight="700" text-anchor="middle" fill="#0b0f14" font-family="system-ui,sans-serif">${STOP[p[2]].i}</text>`;
  /** size: { w, l } in inches. The arrow points at the robot's front. */
  const robot = (x, y, h, color, o = 1, { w = 18, l = 18 } = {}) => `<g transform="translate(${r1(X(x))} ${r1(Y(y))}) rotate(${r1(-h)})" opacity="${o}"><rect x="${-l / 2}" y="${-w / 2}" width="${l}" height="${w}" rx="2.5" fill="${color}" fill-opacity=".28" stroke="${color}" stroke-width="1.3"/><path d="M${l / 2 - 5} ${-w / 4} ${l / 2 - 1} 0 ${l / 2 - 5} ${w / 4}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const background = (year) => `<rect width="${VIEW}" height="${VIEW}" fill="#767d85"/><g stroke="#5c636b" stroke-width=".4">${Array.from({ length: 7 }, (_, i) => `<path d="M${4 + i * 24} 4v144M4 ${4 + i * 24}h144"/>`).join("")}</g><image href="${esc(map(year))}" width="${VIEW}" height="${VIEW}"/>`;

  /** A small picture of one or more sketches. */
  function picture(year, list, label = "Autonomous path") {
    const body = (list || []).flatMap((s, i) => M.cleanSketch(s).routes.filter((r) => r.pts.length).map((r, k) => { const c = COLORS[(i + k) % COLORS.length]; return line(r.pts, c, 2.4) + robot(r.pts[0][0], r.pts[0][1], r.h, c, 0.9) + r.pts.filter((p) => p[2]).map((p) => stopDot(p, 4.4)).join(""); })).join("");
    return `<svg class="as-pic" viewBox="0 0 ${VIEW} ${VIEW}" role="img" aria-label="${esc(label)}">${background(year)}${body}</svg>`;
  }
  const isEmpty = (s) => !M.cleanSketch(s).routes.some((r) => r.pts.length);

  function mount(host, opts) {
    const o = { year: 2026, name: "", data: null, flip: "mirror", full: false, onChange: () => {}, robot: null, onRobot: () => {}, ...opts };
    // The planner (full) knows the robot's size and speed, so it can check the path. The small sketcher in a scouting sheet doesn't.
    const PM = o.full ? window.PathModel : null, solids = window.FIELD_SOLIDS?.[o.year] || null; let bot = PM?.clean(o.robot), partner = null, trip = null, found = [], checkAt = 0;
    let S = M.cleanSketch(o.data), cur = 0, tool = "draw", undo = [], redo = [], speed = 30, follow = false, drag = null, raf = 0, at = [0, 0], kb = false, pen = false;
    const R = () => S.routes[cur] || (S.routes[cur] = { h: 90, pts: [] });
    const TOOLS = [["draw", "Draw", '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'], ["move", "Move", '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>'], ["erase", "Erase", '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4L13 5a2 2 0 0 1 2.8 0L20 9.2a2 2 0 0 1 0 2.8L11 21z"/><path d="M22 21H7M8 10l7 7"/>']];
    host.classList.add("as"); host.classList.toggle("as-full", !!o.full);
    host.innerHTML = `
      <div class="as-tools" role="toolbar" aria-label="Drawing tools">
        <div class="as-group">${TOOLS.map(([k, l, d]) => `<button type="button" class="as-btn" data-tool="${k}" aria-pressed="${k === tool}">${I(d)}<span>${l}</span></button>`).join("")}</div>
        <div class="as-group" role="group" aria-label="Stops">${Object.entries(STOP).map(([k, s]) => `<button type="button" class="as-btn as-stop" data-tool="${k}" aria-pressed="false"><i style="background:${s.c}">${s.i}</i><span>${M.STOPS[k].label}</span></button>`).join("")}</div>
      </div>
      <div class="as-stage"><svg class="as-svg" viewBox="0 0 ${VIEW} ${VIEW}" tabindex="0" role="application" aria-label="${esc(o.name)} field map. Use the arrow keys to move the marker, Enter to add a point, Backspace to undo.">${background(o.year)}<g data-live></g></svg></div>
      <div class="as-foot">
        <div class="as-routes" role="group" aria-label="Paths"></div>
        <div class="as-group"><button type="button" class="as-btn icon" data-undo aria-label="Undo">${I('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>')}</button><button type="button" class="as-btn icon" data-redo aria-label="Redo">${I('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>')}</button><button type="button" class="as-btn icon" data-turn aria-label="Turn the robot 45 degrees" title="Turn the robot 45°">${I('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>')}</button><button type="button" class="as-btn" data-play>${I('<path d="M7 4.5v15l12.5-7.5z"/>')}<span>Play</span></button><button type="button" class="as-btn" data-flip title="Same path for the other alliance">${I('<path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5"/>')}<span>Flip side</span></button><button type="button" class="as-btn" data-clear>${I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')}<span>Clear</span></button></div>
      </div>
      ${o.full ? `<div class="as-opts">${PM ? `${[["l", "Length", "in."], ["w", "Width", "in."], ["h", "Height", "in."], ["v", "Top speed", "in/s"], ["a", "Speeds up by", "in/s²"]].map(([k, l, u]) => `<label>${l}<span class="as-num"><input class="input" type="number" inputmode="decimal" min="${PM.LIMIT[k][0]}" max="${PM.LIMIT[k][1]}" step="${k === "a" || k === "v" ? 1 : 0.5}" value="${bot[k]}" data-bot="${k}"><small>${u}</small></span></label>`).join("")}` : ""}<label class="as-check"><input type="checkbox" data-follow> Robot faces the way it drives</label></div>` : ""}
      <p class="as-info" aria-live="polite"></p>${PM ? '<div class="as-found" data-found role="status"></div>' : ""}`;
    if (PM) { follow = bot.follow; host.querySelector("[data-follow]").checked = follow; }
    const $ = (s) => host.querySelector(s), svg = $(".as-svg"), live = $("[data-live]");
    const push = () => { undo.push(JSON.stringify(S)); if (undo.length > 60) undo.shift(); redo = []; };
    let ghost = null; // the partner's robot, timed the same way as ours
    const changed = () => { check(); draw(); o.onChange(M.cleanSketch(S)); };
    /** Drives the path in the background and lists what goes wrong. */
    function check() {
      if (!PM) return; bot.follow = follow; const r = R(); trip = r.pts.length > 1 ? PM.drive(r, bot) : null; ghost = partner?.pts.length ? PM.drive(partner, { v: bot.v, a: bot.a }) : null; clearTimeout(checkAt); checkAt = setTimeout(() => { found = r.pts.length ? PM.problems(r, bot, { solids, partner }) : []; if (svg.isConnected) { if (!raf && !drag) draw(); report(); } }, 120);
    }
    const tell = (f) => ({ wall: ["Hits the wall", `The robot goes into the field wall at ${f.t} s.`], field: [`Hits the ${esc(f.what)}`, `At ${f.t} s. ${f.up > 5 ? `Go around it. A robot under ${f.up} in. tall fits below this spot.` : "Go around it."}`], partner: ["Runs into your partner", `At ${f.t} s, both robots are in the same place. Wait first, or take another way.`], start: [f.what === "your partner" ? "Starts on top of your partner" : `Starts touching the ${esc(f.what)}`, "Move the starting spot."], late: ["Too long for autonomous", `It takes ${f.t} s, and autonomous is 30 s.`] })[f.kind];
    function report() {
      const box = $("[data-found]"); if (!box) return; const r = R(); if (r.pts.length < 2) { box.innerHTML = ""; return; }
      const html = found.length ? `<b>${found.length === 1 ? "1 thing to fix" : `${found.length} things to fix`}</b><ul>${found.slice(0, 6).map((f) => { const [a, b] = tell(f); return `<li><span><b>${a}</b> ${b}</span>${f.kind === "late" ? "" : `<button type="button" class="btn ghost sm" data-showat="${f.t}" aria-label="Show ${a.toLowerCase()} at ${f.t} seconds">Show</button>`}</li>`; }).join("")}</ul>` : `<p class="ok"><b>Looks clear.</b> It doesn't hit the walls${solids?.parts.length ? " or anything on the field" : ""}${partner?.pts.length ? ", or your partner" : ""}. Loose game pieces aren't checked.</p>`;
      if (box.innerHTML !== html) box.innerHTML = html;
    }

    function draw(play) {
      if (!svg.isConnected) return; // the sheet was closed while a path was playing
      live.innerHTML = S.routes.map((r, i) => (i === cur || !r.pts.length ? "" : `<g opacity=".45">${line(r.pts, COLORS[i], 1.8)}${robot(r.pts[0][0], r.pts[0][1], r.h, COLORS[i], 0.8)}</g>`)).join("")
        + (partner?.pts.length ? `<g opacity=".8">${line(partner.pts, "#ffffff", 1.6, 'stroke-dasharray="4 3"')}${(() => { const q = play && ghost ? ghost.at(play.t) : { x: partner.pts[0][0], y: partner.pts[0][1], h: partner.h }; return robot(q.x, q.y, q.h, "#ffffff", 0.9); })()}</g>` : "")
        + (() => { const r = R(), c = COLORS[cur]; if (!r.pts.length) return ""; return line(r.pts, c) + (play ? "" : robot(r.pts[0][0], r.pts[0][1], trip && follow ? trip.at(0).h : r.h, c, 1, bot)) + r.pts.map((p, i) => (p[2] ? stopDot(p) : tool === "move" || tool === "erase" ? `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i ? 1.8 : 2.4}" fill="${c}" stroke="#0b0f14" stroke-width=".6"/>` : "")).join(""); })()
        + (!play && PM ? found.filter((f) => f.kind !== "late").map((f) => `<g transform="translate(${r1(X(f.x))} ${r1(Y(f.y))})"><circle r="4.6" fill="#ff4d4d" stroke="#fff" stroke-width="1"/><path d="M0 -2.4V.6M0 2.2v.2" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></g>`).join("") : "")
        + (play ? robot(play.x, play.y, play.h, COLORS[cur], 1, bot) + (play.stop ? `<text x="${X(play.x)}" y="${Math.max(8, Y(play.y) - 13)}" font-size="6" font-weight="700" text-anchor="middle" fill="#fff" stroke="#0b0f14" stroke-width="1.6" paint-order="stroke" font-family="system-ui,sans-serif">${M.STOPS[play.stop].label}</text>` : "") : "")
        + (kb ? `<path d="M${X(at[0]) - 4} ${Y(at[1])}h8M${X(at[0])} ${Y(at[1]) - 4}v8" stroke="#fff" stroke-width="1"/><circle cx="${X(at[0])}" cy="${Y(at[1])}" r="3" fill="none" stroke="#fff" stroke-width="1"/>` : "");
      if (play) return;
      const r = R(), len = M.routeLength(r.pts), t = trip ? trip.t : M.routeTime(r.pts, speed), stops = r.pts.filter((p) => p[2]).length;
      $(".as-info").innerHTML = !r.pts.length ? "Tap where the robot starts, then draw its path." : r.pts.length === 1 ? "Now draw from the robot. Drag for a curve, or tap for straight lines. Pick a stop, then tap where it happens." :
        `<b>${Math.round(len)} in.</b> driven${stops ? `, <b>${stops}</b> stop${stops === 1 ? "" : "s"}` : ""}. About <b class="${t > 30 ? "as-late" : ""}">${r1(t)} s</b> at ${PM ? `up to ${bot.v}` : speed} in. per second${t > 30 ? ": too long for a 30-second autonomous" : ""}.`;
      $(".as-routes").innerHTML = S.routes.map((_, i) => `<button type="button" class="as-route" data-route="${i}" aria-pressed="${i === cur}"><i style="background:${COLORS[i]}"></i>Path ${"ABCD"[i]}</button>`).join("") + (S.routes.length < 4 && S.routes.every((x) => x.pts.length) ? `<button type="button" class="as-route" data-addroute>+ Another</button>` : "");
      $("[data-undo]").disabled = !undo.length; $("[data-redo]").disabled = !redo.length; $("[data-play]").disabled = r.pts.length < 2; $("[data-flip]").disabled = $("[data-clear]").disabled = $("[data-turn]").disabled = !r.pts.length;
    }

    const clamp = (v) => Math.max(-72, Math.min(72, v));
    const pos = (e) => { const m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [clamp(p.x - HALF), clamp(HALF - p.y)]; };
    const near = (p, max) => { let best = -1, d = max; R().pts.forEach((q, i) => { const k = Math.hypot(p[0] - q[0], p[1] - q[1]); if (k < d) { d = k; best = i; } }); return best; };
    const half = (p) => [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2, ...p.slice(2)];
    const inside = (p) => [Math.max(-63, Math.min(63, p[0])), Math.max(-63, Math.min(63, p[1]))]; // an 18 in. robot has to fit when it starts
    /** One tap (or Enter) with the current tool. */
    function tap(p) {
      const r = R(); stopPlay();
      if (tool === "erase") { const i = near(p, 8); if (i < 0) return; push(); if (r.pts[i][2] && i) r.pts[i] = r.pts[i].slice(0, 2); else r.pts.splice(i, 1); return changed(); }
      if (tool === "move") return;
      push();
      if (!r.pts.length) { const s = inside(p); r.h = Math.abs(s[0]) > Math.abs(s[1]) ? (s[0] < 0 ? 0 : 180) : s[1] < 0 ? 90 : 270; r.pts.push(half(s)); if (tool === "draw") return changed(); }
      if (STOP[tool]) { const i = near(p, 5), st = [tool, M.STOPS[tool].secs]; if (i >= 0) r.pts[i] = [r.pts[i][0], r.pts[i][1], ...st]; else r.pts.push([...half(p), ...st]); }
      else r.pts.push(half(p));
      if (r.pts.length > 200) r.pts.length = 200;
      changed();
    }
    svg.addEventListener("pointerdown", (e) => {
      if (e.button) return; if (e.pointerType === "pen") pen = true; if (pen && e.pointerType === "touch") return; // a palm resting on the screen
      e.preventDefault(); svg.focus({ preventScroll: true }); kb = false; svg.setPointerCapture(e.pointerId); const p = pos(e);
      drag = { id: e.pointerId, from: p, last: p, pts: [p], moved: false, i: tool === "move" ? near(p, 9) : -1, before: JSON.stringify(S) }; stopPlay();
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return; const p = pos(e);
      if (!drag.moved && Math.hypot(p[0] - drag.from[0], p[1] - drag.from[1]) < 2.5) return;
      drag.moved = true;
      if (tool === "move" && drag.i >= 0) { const q = R().pts[drag.i]; [q[0], q[1]] = half(drag.i ? p : inside(p)); return draw(); }
      if (tool !== "draw") return;
      if (Math.hypot(p[0] - drag.last[0], p[1] - drag.last[1]) > 0.8) { drag.pts.push(p); drag.last = p; }
      draw(); const r = R(), all = [...(r.pts.length ? [r.pts[r.pts.length - 1]] : []), ...drag.pts]; live.insertAdjacentHTML("beforeend", line(all, COLORS[cur]));
    });
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
      if (e.type === "pointercancel") { S = JSON.parse(d.before); return draw(); }
      if (!d.moved) return tap(d.from);
      if (tool === "move") { if (d.i >= 0) { undo.push(d.before); redo = []; changed(); } return; }
      if (tool !== "draw") return tap(d.last);
      push(); const r = R(); let pts = M.simplify(d.pts).map(half);
      if (!r.pts.length) { const s = inside(pts[0]); r.h = Math.abs(s[0]) > Math.abs(s[1]) ? (s[0] < 0 ? 0 : 180) : s[1] < 0 ? 90 : 270; pts[0] = half(s); }
      else if (Math.hypot(pts[0][0] - r.pts[r.pts.length - 1][0], pts[0][1] - r.pts[r.pts.length - 1][1]) < 12) pts = pts.slice(1); // continued from the end (or anywhere on the robot)
      r.pts.push(...pts); if (r.pts.length > 200) r.pts.length = 200; changed();
    };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    svg.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 12 : 3, go = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (go) { e.preventDefault(); e.stopPropagation(); kb = true; at = [clamp(at[0] + go[0]), clamp(at[1] + go[1])]; draw(); $(".as-info").textContent = `Marker ${Math.abs(at[0])} in. ${at[0] < 0 ? "left" : "right"}, ${Math.abs(at[1])} in. ${at[1] < 0 ? "toward" : "away from"} the audience.`; }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); kb = true; tap(at); }
      else if (e.key === "Backspace") { e.preventDefault(); e.stopPropagation(); $("[data-undo]").click(); }
    });
    svg.addEventListener("blur", () => { if (kb) { kb = false; draw(); } });

    const setTool = (k) => { tool = k; host.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === k))); svg.dataset.tool = k; draw(); };
    function stopPlay() { if (raf) { cancelAnimationFrame(raf); raf = 0; const b = $("[data-play] span"); if (b) b.textContent = "Play"; draw(); } }
    function play() {
      if (raf) return stopPlay();
      const t0 = performance.now(), route = JSON.parse(JSON.stringify(R())), moving = trip, rate = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 2.5; $("[data-play] span").textContent = "Stop";
      const tick = () => { if (!svg.isConnected) return; const s = ((performance.now() - t0) / 1000) * rate, p = moving ? { ...moving.at(s), t: s } : M.routeAt(route, s, speed, follow); draw(p); if (p.done) { raf = setTimeoutFrame(); return; } raf = requestAnimationFrame(tick); };
      const setTimeoutFrame = () => { setTimeout(() => { if (raf === -1) { raf = 0; const b = $("[data-play] span"); if (b) b.textContent = "Play"; draw(); } }, 900); return -1; };
      raf = requestAnimationFrame(tick);
    }
    host.addEventListener("click", onClick); host.addEventListener("input", onInput);
    function onClick(e) {
      const b = e.target.closest("button"); if (!b || !host.contains(b)) return; const d = b.dataset;
      if (d.tool) setTool(d.tool);
      else if ("undo" in d && undo.length) { stopPlay(); redo.push(JSON.stringify(S)); S = JSON.parse(undo.pop()); cur = Math.min(cur, S.routes.length - 1); changed(); }
      else if ("redo" in d && redo.length) { stopPlay(); undo.push(JSON.stringify(S)); S = JSON.parse(redo.pop()); cur = Math.min(cur, S.routes.length - 1); changed(); }
      else if ("turn" in d) { push(); R().h = (R().h + 45) % 360; changed(); }
      else if ("flip" in d) { stopPlay(); push(); S.routes[cur] = M.flip(R(), o.flip); changed(); }
      else if ("clear" in d) { stopPlay(); push(); if (S.routes.length > 1) { S.routes.splice(cur, 1); cur = 0; } else S.routes = [{ h: 90, pts: [] }]; changed(); }
      else if ("play" in d) play();
      else if (d.showat) { stopPlay(); const t = +d.showat; draw({ ...trip.at(t), t }); svg.scrollIntoView({ block: "nearest" }); }
      else if (d.route) { stopPlay(); cur = +d.route; check(); draw(); host.querySelector(`[data-route="${cur}"]`)?.focus(); }
      else if ("addroute" in d) { push(); S.routes.push({ h: 90, pts: [] }); cur = S.routes.length - 1; setTool("draw"); changed(); svg.focus({ preventScroll: true }); }
    }
    function onInput(e) { if ("speed" in e.target.dataset) { speed = +e.target.value; e.target.nextElementSibling.textContent = `${speed} in/s`; draw(); } if ("follow" in e.target.dataset) { follow = e.target.checked; if (PM) { stopPlay(); bot.follow = follow; o.onRobot(bot); check(); draw(); } }
      if (e.target.dataset.bot && e.target.value !== "") { stopPlay(); bot = PM.clean({ ...bot, [e.target.dataset.bot]: +e.target.value }); o.onRobot(bot); check(); draw(); } }
    host.addEventListener("focusout", onOut); function onOut(e) { const k = e.target.dataset?.bot; if (k) e.target.value = bot[k]; } // shows the number that's really used
    check(); setTool("draw");
    return {
      /** Another route to check against, or null. */
      setPartner(r) { partner = r?.pts?.length ? r : null; stopPlay(); check(); draw(); }, setRobot(r) { bot = PM.clean({ ...bot, ...r }); for (const i of host.querySelectorAll("[data-bot]")) i.value = bot[i.dataset.bot]; o.onRobot(bot); check(); draw(); }, robot: () => bot, current: () => cur,
      busy: () => !!drag, get: () => M.cleanSketch(S), route: () => R(), speed: () => speed,
      set(data) { stopPlay(); S = M.cleanSketch(data); cur = 0; undo = []; redo = []; check(); draw(); },
      destroy() { if (raf > 0) cancelAnimationFrame(raf); host.removeEventListener("click", onClick); host.removeEventListener("input", onInput); host.removeEventListener("focusout", onOut); clearTimeout(checkAt); host.innerHTML = ""; },
    };
  }

  /** Saves a sketch as a PNG picture. */
  async function download(year, sketch, name) {
    const box = document.createElement("div"); box.innerHTML = picture(year, [sketch]); const el = box.firstElementChild;
    const bg = await (await fetch(map(year))).blob().catch(() => null); // pictures inside an SVG file have to be embedded
    if (bg) el.querySelector("image").setAttribute("href", await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(bg); }));
    el.setAttribute("xmlns", "http://www.w3.org/2000/svg"); el.setAttribute("width", 1216); el.setAttribute("height", 1216);
    const img = new Image(); img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: "image/svg+xml" })); await img.decode();
    const c = document.createElement("canvas"); c.width = c.height = 1216; c.getContext("2d").drawImage(img, 0, 0); URL.revokeObjectURL(img.src);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${name}.png`; document.body.append(a); a.click(); a.remove();
  }

  window.AutoSketch = { mount, picture, download, isEmpty, map };
})();
