/* ==========================================================================
   Steel Surge Arcade — online play with friends
   One player makes a room and shares its code. Browsers then connect straight
   to the room's host (WebRTC), so there's no server of ours and nothing is
   saved. PeerJS's free public service (peerjs.com) only introduces them.

   Made for students: no accounts and no chat. Players can type a short name,
   which profile.js checks on every device, and build a robot picture. Apart from
   that name, only numbers travel between players (picture parts, scores,
   reactions, and which answer was picked). The host can remove anyone.

   A game joins in with one of these:
     game.begin = fn      start a run. The highest score in the time limit wins.
                          It gets a seed shared by the room (puzzle games use it with
                          game.startRace, so everyone gets the same puzzles).
     game.match = {...}   its own kind of match (see kilovolt.js)
   ========================================================================== */
(() => {
  "use strict";
  const P = typeof module === "object" && module.exports ? require("./profile.js") : window.ArcadeProfile, { nameOf, cleanProfile } = P;
  const REACT = ["👍", "🎉", "😂", "😮", "🔥", "🤖"], REACT_NAMES = ["Thumbs up", "Celebrate", "Laugh", "Wow", "Fire", "Robot"];
  const LETTERS = "BCDFGHJKLMNPQRSTVWXZ", CODE = 5, MAX = 8, SECS = [60, 120, 180, 300]; // no vowels, so codes never spell words
  // These tell each browser its own internet address so the two can connect. Very strict networks would also need a relay (TURN) server, which needs an account.
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
  const int = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo);
  const any = (n) => Math.floor(Math.random() * n);
  const cleanKey = (k) => (typeof k === "string" && /^[a-z0-9]{8,40}$/.test(k) ? k : "");
  const cleanCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE);
  const validCode = (c) => c.length === CODE && [...c].every((x) => LETTERS.includes(x));
  const newCode = () => Array.from({ length: CODE }, () => LETTERS[any(LETTERS.length)]).join("");

  /* ---------------- Connecting browsers ---------------- */
  /** The introduction service. on(type, message) gets OFFER, ANSWER, CANDIDATE, EXPIRE, ID-TAKEN, and "closed". */
  function broker(id, on) {
    const token = Math.random().toString(36).slice(2); let ws = null, beat = 0, shut = false, was = false;
    const connect = () => new Promise((ok, no) => {
      const t = setTimeout(() => { no(new Error("slow")); ws?.close(); }, 12000);
      ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${id}&token=${token}&version=1.5.4`);
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === "OPEN") { clearTimeout(t); was = true; clearInterval(beat); beat = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000); ok(); }
        else if (m.type === "ID-TAKEN") { clearTimeout(t); shut = true; no(new Error("taken")); } else on(m.type, m);
      };
      ws.onclose = () => { clearInterval(beat); clearTimeout(t); no(new Error("closed")); if (!shut && was) setTimeout(() => { if (!shut) connect().catch(() => {}); }, 3000); };
    });
    return { open: connect, send: (type, dst, payload) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ type, dst, payload })); }, close: () => { shut = true; clearInterval(beat); ws?.close(); } };
  }
  /** One connection. send(object), close(); calls onOpen, onData(object), onClose once. */
  function link(post, { onOpen, onData, onClose }, conn = `dc_${Math.random().toString(36).slice(2, 12)}`) {
    const send = (type, x) => post(type, { ...x, type: "data", connectionId: conn, ...(type === "OFFER" ? { label: "game", reliable: true, serialization: "json" } : {}) }); // the format PeerJS's service expects
    const pc = new RTCPeerConnection({ iceServers: ICE }), waiting = []; let ch = null, dead = false, opened = false, lost = 0;
    const end = () => { if (dead) return; dead = true; clearTimeout(lost); clearTimeout(slow); try { ch?.close(); } catch {} pc.close(); onClose?.(opened); };
    const slow = setTimeout(() => { if (!opened) end(); }, 20000);
    const use = (c) => { ch = c; c.onopen = () => { opened = true; clearTimeout(slow); onOpen?.(); }; c.onclose = end; c.onmessage = (e) => { if (typeof e.data !== "string" || e.data.length > 8000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === "object") onData(m); }; };
    pc.ondatachannel = (e) => use(e.channel);
    pc.onicecandidate = (e) => { if (e.candidate) send("CANDIDATE", { candidate: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { clearTimeout(lost); if (pc.connectionState === "failed") end(); else if (pc.connectionState === "disconnected") lost = setTimeout(end, 8000); };
    const ready = async (d) => { await pc.setRemoteDescription(d); for (const c of waiting.splice(0)) await pc.addIceCandidate(c).catch(() => {}); };
    return {
      send: (m) => { if (ch?.readyState === "open") ch.send(JSON.stringify(m)); }, close: end,
      async call() { use(pc.createDataChannel("game")); await pc.setLocalDescription(await pc.createOffer()); send("OFFER", { sdp: pc.localDescription.toJSON() }); },
      async answer(sdp) { await ready(sdp); await pc.setLocalDescription(await pc.createAnswer()); send("ANSWER", { sdp: pc.localDescription.toJSON() }); },
      answered: ready, candidate: (c) => (pc.remoteDescription ? pc.addIceCandidate(c).catch(() => {}) : void waiting.push(c)),
    };
  }
  const peerId = (game, code) => `steelsurge27254-${game}-${code}`;

  /** Makes a room. cb: join(peer), data(peer, message), leave(peer). */
  async function hostRoom(game, cb) {
    const peers = new Map();
    for (let tries = 0; ; tries++) {
      const code = newCode(), b = broker(peerId(game, code), (type, m) => {
        const src = m.src; if (typeof src !== "string") return; let p = peers.get(src);
        if (type === "OFFER" && !p && peers.size < MAX + 4 && m.payload?.sdp) {
          const l = link((t, x) => b.send(t, src, x), { onOpen: () => cb.join(p), onData: (x) => cb.data(p, x), onClose: (was) => { peers.delete(src); if (was) cb.leave(p); } }, String(m.payload.connectionId || "").slice(0, 60));
          p = { send: l.send, close: l.close, l }; peers.set(src, p); l.answer(m.payload.sdp).catch(() => l.close());
        } else if (type === "CANDIDATE" && p && m.payload?.candidate) p.l.candidate(m.payload.candidate);
      });
      try { await b.open(); return { code, close: () => { b.close(); [...peers.values()].forEach((p) => p.close()); } }; }
      catch (e) { b.close(); if (e.message !== "taken" || tries > 3) throw e; }
    }
  }
  /** Joins a room. cb: data(message), leave(). */
  async function joinRoom(game, code, cb) {
    const host = peerId(game, code), b = broker(`steelsurge27254-p-${crypto.randomUUID()}`, (type, m) => {
      if (type === "EXPIRE") { none = true; if (!done) l?.close(); }
      else if (m.src !== host) return; else if (type === "ANSWER" && m.payload?.sdp) l?.answered(m.payload.sdp).catch(() => l.close()); else if (type === "CANDIDATE" && m.payload?.candidate) l?.candidate(m.payload.candidate);
    });
    let l = null, done = false, none = false;
    try { await b.open(); } catch (e) { b.close(); throw e; }
    return new Promise((ok, no) => {
      l = link((t, x) => b.send(t, host, x), { onOpen: () => { done = true; b.close(); ok({ send: l.send, close: l.close }); }, onData: cb.data, onClose: (was) => { b.close(); if (was) cb.leave(); else no(new Error(none ? "none" : "blocked")); } });
      l.call().catch(() => l.close());
    });
  }

  /* ---------------- The room: the host keeps score ---------------- */
  /** No page code and no network in here, so tools/test_features.js can test it. out(id, message) sends to one player. */
  class Room {
    constructor({ level = 2, secs = 120, out, change, now = () => Date.now() }) { Object.assign(this, { level, secs, out, change, now, players: [], phase: "lobby", round: 0, end: 0, next: 1, past: new Map() }); }
    /** Two players never look the same: a name that's taken gets a number. */
    unique(p, id) {
      const taken = new Set(this.players.filter((x) => x.id !== id).map((x) => nameOf(x).toLowerCase())), base = p.s; if (!taken.has(nameOf(p).toLowerCase())) return p;
      if (base) for (let k = 2; k < 20; k++) { const s = `${base.slice(0, P.NAME_MAX - 3).trim()} ${k}`; if (!P.problem(s) && !taken.has(s.toLowerCase())) return { ...p, s }; }
      for (let k = 0; k < 400; k++) { const n = [k % 20, Math.floor(k / 20)]; if (!taken.has(P.robotName(n).toLowerCase())) return { ...p, s: "", n }; } return p;
    }
    /** who: a profile. key: a player's own secret, so someone whose connection drops comes back with their wins. */
    add(who, key = "") {
      if (this.players.length >= MAX) return null; key = cleanKey(key);
      const p = { id: this.next++, ...this.unique(cleanProfile(who), 0), key, v: 0, done: false, wins: (key && this.past.get(key)) || 0, play: false, ans: null, re: 0 }; this.players.push(p); this.sync(); return p;
    }
    edit(id, who) { const p = this.players.find((x) => x.id === id); if (p && this.phase !== "play") { Object.assign(p, this.unique(cleanProfile(who), id)); this.sync(); } }
    react(id, k) { const p = this.players.find((x) => x.id === id), t = this.now(); if (!p || t - p.re < 600) return; p.re = t; for (const x of this.players) this.out(x.id, { t: "re", id, k: int(k, 0, REACT.length - 1) }); }
    drop(id) { const gone = this.players.find((p) => p.id === id); if (!gone) return; if (gone.key) this.past.set(gone.key, gone.wins); this.players = this.players.filter((p) => p.id !== id); this.sync(); this.check(); }
    view() { return { t: "room", phase: this.phase, level: this.level, secs: this.secs, round: this.round, left: this.phase === "play" ? Math.max(0, this.end - this.now()) : 0, players: this.players.map(({ id, n, s, f, v, done, wins, play }) => ({ id, n, s, f, v, done, wins, play })) }; }
    sync() { for (const p of this.players) this.out(p.id, { ...this.view(), you: p.id }); this.change?.(); }
    /** data: what a game's own kind of match needs (plain numbers and ids). */
    start(data = null) {
      if (this.phase === "play" || this.players.length < 2) return false;
      this.phase = "play"; this.round++; this.step = 0; this.asks = data != null; this.end = this.now() + 4000 + this.secs * 1000;
      for (const p of this.players) Object.assign(p, { v: 0, done: false, play: true, ans: null });
      this.sync(); const seed = any(1e9) + 1; for (const p of this.players) this.out(p.id, { t: "start", level: this.level, secs: this.secs, round: this.round, data, seed }); return true;
    }
    /** s: score so far. fin: final score. ans: an answer to prompt i in a question game. */
    got(id, m) {
      if (m.t === "me") return this.edit(id, m.who); if (m.t === "re") return this.react(id, m.k);
      const p = this.players.find((x) => x.id === id); if (!p || this.phase !== "play" || !p.play || m.round !== this.round) return;
      if (m.t === "s" && !p.done) { p.v = int(m.v, 0, 1e9); this.change?.(); this.dirty = true; }
      if (m.t === "fin" && !p.done) { if (!this.asks) p.v = int(m.v, 0, 1e9); p.done = true; this.sync(); this.check(); }
      if (m.t === "ans" && m.i === this.step && !p.ans && !p.done && this.shown !== `${this.round}:${this.step}`) { p.ans = { k: int(m.k, -1, 5), a: int(m.a, -1, 1e6), p: m.k >= 0 ? int(m.p, 0, 100) : 0 }; p.v += p.ans.p; this.sync(); this.check(); }
    }
    playing() { return this.players.filter((p) => p.play); }
    /** Moves on when everyone who's playing is finished. */
    check() {
      if (this.phase !== "play") return; const l = this.playing();
      if (!l.length || l.every((p) => p.done)) return this.finish();
      if (l.every((p) => p.ans || p.done)) this.reveal();
    }
    reveal() {
      if (this.shown === `${this.round}:${this.step}`) return; this.shown = `${this.round}:${this.step}`;
      const rows = this.playing().map((p) => ({ id: p.id, ...(p.ans || { k: -1, a: -1, p: 0 }) })); for (const p of this.players) this.out(p.id, { t: "reveal", i: this.step, rows }); this.onReveal?.();
    }
    advance() { if (this.phase !== "play") return; this.step++; for (const p of this.players) p.ans = null; for (const p of this.playing()) this.out(p.id, { t: "next", i: this.step }); this.sync(); }
    finish() {
      if (this.phase !== "play") return; const l = this.playing(), top = Math.max(0, ...l.map((p) => p.v));
      for (const p of l) { p.done = true; if (top > 0 && p.v === top) p.wins++; } this.phase = "results"; this.sync();
    }
    lobby() { if (this.phase === "results") { this.phase = "lobby"; for (const p of this.players) p.play = false; this.sync(); } }
  }
  /** What a guest accepts from a host. Anything odd becomes harmless numbers. */
  function cleanView(m) {
    return { phase: ["lobby", "play", "results"].includes(m.phase) ? m.phase : "lobby", level: int(m.level, 0, 4), secs: int(m.secs, 10, 3600), round: int(m.round, 0, 1e6), left: int(m.left, 0, 4e6), you: int(m.you, 0, 1e6),
      players: (Array.isArray(m.players) ? m.players : []).slice(0, MAX).map((p) => ({ id: int(p?.id, 0, 1e6), ...cleanProfile(p), v: int(p?.v, 0, 1e9), done: !!p?.done, wins: int(p?.wins, 0, 1e6), play: !!p?.play })) };
  }
  const ranked = (players) => players.filter((p) => p.play).sort((a, b) => b.v - a.v || a.id - b.id);

  const Model = { Room, LETTERS, MAX, SECS, REACT, nameOf, cleanCode, validCode, newCode, cleanView, ranked };
  if (typeof module === "object" && module.exports) { module.exports = Model; return; }

  /* ---------------- On the page ---------------- */
  const { Settings, Sound, LEVELS, store } = window.Arcade;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  function attach(game) {
    if (!game.begin && !game.match) return;
    const M = game.match, fmt = M?.format || ((v) => v.toLocaleString());
    let who = cleanProfile(store.get("ss-online-me", null) || P.randomProfile()), room = null, net = null, host = null, view = null, me = 0, busy = 0;
    let round = 0, live = 0, done = false, until = 0, sentAt = 0, sentV = -1, oldLevel = null, count = 0, secs = M ? null : 120, kind = "", qr = false, tries = 0;
    const key = crypto.getRandomValues(new Uint32Array(4)).join(""), keep = () => store.set("ss-online-me", who), reacts = new Map(); keep();
    const board = document.createElement("div"); board.className = "on-board"; board.hidden = true; board.innerHTML = '<div data-scores></div><button type="button" class="btn sm ghost">Leave match</button>'; game.stage.before(board);
    board.querySelector("button").addEventListener("click", () => menu());
    const allowed = () => typeof RTCPeerConnection === "function" && typeof WebSocket === "function" && window.SS?.controls?.(window.SS.content || {}).online !== false;
    const inRoom = () => !!net, inMatch = () => inRoom() && round > 0 && view?.phase === "play";
    const NEXT = ["data-lv", "data-secs", "data-copy", "data-qr", "data-edit", "data-out", "data-lobby", "data-primary", "data-react"];
    /** Shows a card. Redrawing the same one (someone joined, a score changed) keeps your place and doesn't animate again. */
    function card(html, primary, is = "") {
      const same = is && is === kind && game.overlayOpen() && game.overlay.querySelector(".on-card"), a = same && game.overlay.contains(document.activeElement) ? document.activeElement : null;
      const at = a && NEXT.map((n) => (a.hasAttribute(n) ? `[${n}${a.getAttribute(n) ? `="${a.getAttribute(n)}"` : ""}]` : "")).find(Boolean), top = game.overlay.scrollTop; kind = is;
      if (!same && game.stage.getBoundingClientRect().top < 0) game.root.scrollIntoView({ block: "start" });
      game.overlay.hidden = false; const o = game.showOverlay(html, { onPrimary: primary, online: true, focus: !same }); o.firstElementChild.classList.add("on-card"); o.firstElementChild.classList.toggle("still", !!same);
      if (same) { o.scrollTop = top; if (at) o.querySelector(at)?.focus({ preventScroll: true }); } showReacts(); return o;
    }
    const on = (sel, fn) => game.overlay.querySelector(sel)?.addEventListener("click", (e) => { e.stopPropagation(); Sound.blip(); fn(e.currentTarget); });

    /* ---- Getting into a room ---- */
    /** Your picture and name. ok() is true if the name can be used, and shows why if not. */
    const meRow = () => `<div class="on-me"><button type="button" class="on-picbtn" data-edit aria-label="Edit your picture">${P.picture(who.f, "big")}<span>Edit</span></button><label><span>Your name</span><input class="on-nick" maxlength="${P.NAME_MAX}" autocomplete="off" spellcheck="false" placeholder="${P.robotName(who.n)}" value="${esc(who.s)}"><small>A nickname, not your full name.</small></label></div>`;
    const nick = () => game.overlay.querySelector(".on-nick");
    function ok() { const el = nick(); if (!el) return true; const t = P.tidy(el.value), bad = P.problem(t), err = game.overlay.querySelector(".on-err"); if (bad) { err.textContent = bad; el.setAttribute("aria-invalid", "true"); el.focus(); return false; } err.textContent = ""; el.removeAttribute("aria-invalid"); who.s = t; keep(); return true; }
    /** The picture maker. */
    function editor(back) {
      const start = [...who.f]; let o;
      const draw = (focus) => {
        o = card(`<span class="kicker">Your profile picture</span><div class="on-edit">${P.picture(who.f, "huge")}</div>
          <div class="on-parts">${P.PARTS.map(([t, l], i) => (i < 2 ? `<div class="on-part" role="group" aria-label="${t}"><span>${t}</span><div class="on-sw">${l.map((c, k) => `<button type="button" data-set="${i}:${k}" style="background:${c}" aria-label="${t} ${k + 1}" aria-pressed="${who.f[i] === k}"></button>`).join("")}</div></div>`
            : `<div class="on-part" role="group" aria-label="${t}"><span>${t}</span><div class="on-step"><button type="button" class="btn sm" data-step="${i}:-1" aria-label="Previous ${t.toLowerCase()}">‹</button><b aria-live="polite">${l[who.f[i]][0]}</b><button type="button" class="btn sm" data-step="${i}:1" aria-label="Next ${t.toLowerCase()}">›</button></div></div>`)).join("")}</div>
          <div class="overlay-actions"><button type="button" class="btn primary" data-primary>Save</button><button type="button" class="btn" data-rnd>Surprise me</button><button type="button" class="btn ghost" data-undo>Cancel</button></div>`, () => { keep(); back(); }, "edit");
        o.querySelectorAll("[data-set], [data-step]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); Sound.blip(); const st = b.dataset.step, [i, v] = (st || b.dataset.set).split(":").map(Number), n = P.PARTS[i][1].length; who.f[i] = st ? (who.f[i] + v + n) % n : v; draw(st ? `[data-step="${st}"]` : `[data-set="${b.dataset.set}"]`); }));
        on("[data-rnd]", () => { who.f = P.randomFace(); draw("[data-rnd]"); }); on("[data-undo]", () => { who.f = start; back(); });
        if (focus) o.querySelector(focus)?.focus({ preventScroll: true });
      };
      draw();
    }
    function door(code = "", err = "") {
      leave(true); tries = 0; qr = false;
      const joinBox = `<section class="on-box"><h3>${code ? "Your friend's room" : "Join a room"}</h3><p>${code ? "Check your name, then join." : "Type the code your friend sent you."}</p>
          <form class="on-join"><label class="sr-only" for="on-code">Room code</label><input id="on-code" class="on-code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" value="${esc(code)}"><button class="btn${code ? " primary" : ""}" type="submit">Join</button></form></section>`;
      const o = card(`<span class="kicker">Play with friends</span><h2>${code ? "Join the room" : "Online match"}</h2>
        <p>${M ? M.about : game.onlineAbout || "Everyone plays at the same time on their own screen. The highest score wins."} Up to ${MAX} players.</p>${meRow()}<p class="on-err" role="alert">${esc(err)}</p>
        <div class="on-two">${code ? joinBox : `<section class="on-box"><h3>Host a match</h3><p>You'll get a code to share.</p><button type="button" class="btn primary" data-primary>Make a room</button></section>${joinBox}`}</div>
        <p class="on-fine">Only share the code with people you know. There's no chat.</p>
        <details class="menu-more"><summary>What other players can see</summary><p class="on-fine">Your name, picture, and scores, and only people in your room see them. Your name and picture are saved on this device. Players connect directly, so their devices can see each other's internet address.</p></details>
        <div class="overlay-actions"><button type="button" class="btn ghost" data-out>Back to menu</button></div>`, code ? null : () => { if (ok()) make(); });
      o.firstElementChild.classList.add("wide"); o.querySelector("details").addEventListener("toggle", () => game._fitOverlay());
      on("[data-out]", () => menu()); on("[data-edit]", () => { const c = o.querySelector("#on-code").value; if (ok()) editor(() => door(code || (validCode(cleanCode(c)) ? cleanCode(c) : ""))); });
      nick().addEventListener("change", ok); nick().addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (ok()) o.querySelector(code ? "form button" : "[data-primary]").focus(); } });
      o.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); e.stopPropagation(); if (!ok()) return; const c = cleanCode(o.querySelector("#on-code").value); if (!validCode(c)) { o.querySelector(".on-err").textContent = `Room codes are ${CODE} letters, like ${newCode()}.`; return; } join(c); });
      if (code) setTimeout(() => (who.s ? o.querySelector("form button") : nick())?.focus({ preventScroll: true }), 60);
    }
    /** Changing your name or picture while in the room. */
    function editMe() {
      editing = true; const back = () => { editing = false; net?.send({ t: "me", who }); if (view && net) draw(); };
      card(`<span class="kicker">Room ${host.code}</span><h2>Your profile</h2>${meRow()}<p class="on-err" role="alert"></p><div class="overlay-actions"><button type="button" class="btn primary" data-primary>Save</button></div>`, () => { if (ok()) back(); }, "me");
      on("[data-edit]", () => { if (ok()) editor(editMe); });
    }
    let editing = false;
    /* ---- Reactions: a few fixed emoji instead of chat ---- */
    const reactRow = () => `<div class="on-reacts" role="group" aria-label="Send a reaction">${REACT.map((e, i) => `<button type="button" data-react="${i}" aria-label="${REACT_NAMES[i]}">${e}</button>`).join("")}</div>`;
    function showReacts() { const now = Date.now(); game.root.querySelectorAll("[data-re]").forEach((el) => { const r = reacts.get(+el.dataset.re); el.textContent = r && r.until > now ? REACT[r.k] : ""; }); }
    game.overlay.addEventListener("click", (e) => { const b = e.target.closest("[data-react]"); if (b && net) { e.stopPropagation(); net.send({ t: "re", k: +b.dataset.react }); } });
    const wait = (t) => { card(`<span class="kicker">Play with friends</span><h2>${t}</h2><p>This can take a few seconds.</p><div class="overlay-actions"><button type="button" class="btn ghost" data-out>Cancel</button></div>`); on("[data-out]", () => door()); };
    const why = (e) => (e.message === "none" ? "No room with that code. Check it with your friend, and that they still have the room open." : e.message === "blocked" ? "Found the room, but couldn't connect. Some school networks block this. Try another Wi-Fi or a phone hotspot." : "Couldn't reach the matchmaking service. Check your internet, or try again in a minute.");
    async function make() {
      const t = ++busy; wait("Making a room…"); const ids = new Map(), out = new Set();
      room = new Room({ level: window.Arcade.level(), secs: secs || 120, out: (id, m) => { if (id === 1) { if (t === busy) take(m); } else for (const [p, x] of ids) if (x === id) p.send(m); } });
      const r = room; r.onReveal = () => { clearTimeout(r.timer); r.timer = setTimeout(nextPrompt, 9000); };
      try {
        const h = await hostRoom(game.id, {
          join: (p) => setTimeout(() => { if (!ids.has(p)) p.close(); }, 8000),
          data: (p, m) => { if (m.t === "hi" && !ids.has(p)) {
            const k = cleanKey(m.key), old = k && r.players.find((x) => x.key === k); if (k && out.has(k)) { p.send({ t: "kick" }); setTimeout(p.close, 500); return; }
            if (old) { for (const [q, x] of ids) if (x === old.id) { ids.delete(q); q.close(); } r.drop(old.id); } // the same player coming back
            if (r.players.length >= MAX) { p.send({ t: "full" }); setTimeout(p.close, 500); return; } ids.set(p, r.next); r.add(m.who, k); Sound.pickup(); } else if (ids.has(p)) r.got(ids.get(p), m); },
          leave: (p) => { const id = ids.get(p); ids.delete(p); if (id) r.drop(id); },
        });
        if (t !== busy) return h.close();
        host = { ...h, kick: (id) => { for (const [p, x] of ids) if (x === id) { const k = r.players.find((y) => y.id === id)?.key; if (k) out.add(k); p.send({ t: "kick" }); setTimeout(p.close, 300); } } };
        net = { send: (m) => r.got(1, m), close: () => { clearTimeout(r.timer); for (const p of ids.keys()) p.send({ t: "bye" }); setTimeout(h.close, 250); } }; r.add(who, key);
      } catch (e) { if (t === busy) { room = null; door("", why(e)); } }
    }
    async function join(code) {
      const t = ++busy; wait(tries ? "Reconnecting…" : "Joining…");
      try {
        const l = await joinRoom(game.id, code, { data: (m) => { if (t === busy) take(m); }, leave: () => { if (t === busy) again(code); } });
        if (t !== busy) return l.close(); net = l; host = { code }; l.send({ t: "hi", who, key });
      } catch (e) { if (t === busy) { if (tries) again(code); else door(code, why(e)); } }
    }
    /** The connection dropped: try to get back in a few times before giving up. */
    function again(code) {
      if (tries >= 4) return closed("The room closed."); if (game.running) game.stop(); const n = tries + 1; leave(true); tries = n; wait("Reconnecting…");
      const t = busy; setTimeout(() => { if (t === busy && tries === n) join(code); }, 1500 * n);
    }
    function leave(quiet) {
      busy++; net?.close(); net = host = room = view = null; editing = false; reacts.clear(); round = 0; done = false; until = 0; clearInterval(count); board.hidden = true; M?.leave?.(); game.race = null;
      if (oldLevel != null) { Settings.difficulty = oldLevel; oldLevel = null; game._syncBadge?.(); }
      if (!quiet) menu();
    }
    const menu = () => { tries = 0; pend = ""; if (game.running) game.stop(); leave(true); const u = new URL(location.href); if (u.searchParams.has("room")) { u.searchParams.delete("room"); history.replaceState(null, "", u); } M ? M.menu() : game._menu ? game.showOverlay(...game._menu) : location.reload(); };
    function closed(text) { if (game.running) game.stop(); const won = view?.phase === "results"; leave(true); tries = 0; card(`<span class="kicker">Play with friends</span><h2>${text}</h2><p>${won ? "Thanks for playing!" : "The player who made it left, or the connection dropped."}</p><div class="overlay-actions"><button type="button" class="btn primary" data-primary>OK</button></div>`, menu); }

    /* ---- Messages from the host (the host's own page gets them too) ---- */
    function take(m) {
      if (m.t === "full") { door("", `That room is full (${MAX} players).`); return; }
      if (m.t === "kick") { closed("You were removed."); return; }
      if (m.t === "bye") { closed("The room closed."); return; }
      if (m.t === "re") { const id = int(m.id, 0, 1e6); reacts.set(id, { k: int(m.k, 0, REACT.length - 1), until: Date.now() + 3000 }); showReacts(); setTimeout(showReacts, 3050); return; }
      if (m.t === "room") { const was = view?.phase; view = cleanView(m); me = view.you; if (tries && view.players.length) tries = 0; if (view.phase === "play" && view.left) until = Date.now() + view.left; if (view.phase === "play") editing = false; if (!editing) draw(was); }
      if (m.t === "start") { editing = false; go(m); }
      if (M && round && m.t === "reveal") M.reveal((Array.isArray(m.rows) ? m.rows : []).slice(0, MAX).map((r) => ({ name: label(view.players.find((p) => p.id === r.id)), pic: pic(view.players.find((p) => p.id === r.id)), me: r.id === me, k: int(r.k, -1, 5), a: int(r.a, -1, 1e6), p: int(r.p, 0, 100) })), int(m.i, 0, 99), !!room);
      if (M && round && m.t === "next") M.next(int(m.i, 0, 99));
    }
    const label = (p) => (p ? esc(nameOf(p)) : "A player who left"), pic = (p) => (p ? P.picture(p.f) : "");
    const rows = (list, o = {}) => `<ol class="on-list">${list.map((p, i) => `<li class="${p.id === me ? "me" : ""}">${o.rank ? `<i>${i && list[i - 1].v === p.v ? "=" : i + 1}</i>` : ""}${pic(p)}<span>${label(p)} <em data-re="${p.id}" aria-hidden="true"></em>${p.id === me ? " <small>(you)</small>" : ""}</span>${p.wins ? `<small>${p.wins} win${p.wins === 1 ? "" : "s"}</small>` : ""}${o.rank ? `<b>${fmt(p.v)}</b>` : ""}${o.kick && p.id !== me ? `<button type="button" class="btn sm ghost" data-kick="${p.id}" aria-label="Remove ${label(p)}">Remove</button>` : ""}</li>`).join("")}</ol>`;
    function draw(was) {
      if (view.phase === "lobby") lobby();
      else if (view.phase === "play") { if (!round) late(); else { if (done && !M) waiting(); bar(); } }
      else if (was !== "results" || !game.overlayOpen()) results(); else results(true);
    }
    const url = () => `${location.href.split(/[?#]/)[0]}?room=${host.code}`;
    function lobby() {
      round = 0; done = false; board.hidden = true; if (!host) return;
      const mine = !!room, n = view.players.length;
      card(`<div class="on-two"><section class="on-box"><span class="kicker">Room code</span><h2 class="on-big" aria-label="Room code ${[...host.code].join(" ")}">${host.code}</h2>
        ${mine ? `<p>Friends open ${esc(document.querySelector(".game-title h1")?.textContent || "this game")}, choose Play with friends, and type this code. Or send them the link.</p><div class="overlay-actions"><button type="button" class="btn sm" data-copy>Copy link</button><button type="button" class="btn sm" data-qr>QR code</button></div><div data-qrbox>${qr && window.QR ? `<div class="on-qr">${window.QR.svg(url(), "QR code that opens this room")}</div>` : ""}</div>
        <div class="on-set"><label>Difficulty <select data-lv>${LEVELS.map((l, i) => `<option value="${i}"${i === view.level ? " selected" : ""}>${l.label}</option>`).join("")}</select></label>${M ? "" : `<label>Time limit <select data-secs>${SECS.map((s) => `<option value="${s}"${s === view.secs ? " selected" : ""}>${s / 60} min</option>`).join("")}</select></label>`}</div>` : `<p>You're in! The player who made the room starts the match.</p><p class="on-fine">${LEVELS[view.level].label}${M ? "" : ` · ${view.secs / 60} minute limit`}</p>`}</section>
        <section class="on-box"><h3>${n} of ${MAX} players</h3>${rows(view.players, { kick: mine })}${reactRow()}</section></div>
        <div class="overlay-actions">${mine ? `<button type="button" class="btn primary" data-primary ${n < 2 ? "disabled" : ""}>${n < 2 ? "Waiting for a friend…" : "Start match"}</button>` : ""}<button type="button" class="btn" data-edit>Edit profile</button><button type="button" class="btn ghost" data-out>Leave</button></div>`, mine ? begin : null, "lobby").firstElementChild.classList.add("wide");
      on("[data-edit]", editMe);
      on("[data-out]", () => menu());
      on("[data-copy]", async (b) => { try { await navigator.clipboard.writeText(url()); b.textContent = "Copied!"; } catch { b.textContent = host.code; } });
      on("[data-qr]", async (b) => { b.disabled = true; try { if (!window.QR) await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: "../assets/js/qr.js", onload: ok, onerror: no }))); const box = game.overlay.querySelector("[data-qrbox]"); qr = true; if (box) { box.innerHTML = `<div class="on-qr">${window.QR.svg(url(), "QR code that opens this room")}</div>`; game._fitOverlay(); } } catch { b.textContent = "Couldn't load"; } });
      game.overlay.querySelectorAll("[data-kick]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); host.kick(+b.dataset.kick); }));
      const pick = (sel, fn) => game.overlay.querySelector(sel)?.addEventListener("change", (e) => { fn(+e.target.value); room.sync(); });
      pick("[data-lv]", (v) => (room.level = v)); pick("[data-secs]", (v) => (room.secs = secs = v));
    }
    const late = () => { card(`<span class="kicker">Room ${host?.code || ""}</span><h2>Match in progress</h2><p>You'll play in the next one.</p>${rows(ranked(view.players), { rank: true })}${reactRow()}<div class="overlay-actions"><button type="button" class="btn ghost" data-out>Leave</button></div>`, null, "late"); on("[data-out]", () => menu()); };

    /* ---- Playing ---- */
    function begin() {
      if (!room) return;
      let data = null; if (M) { const keep = Settings.difficulty; Settings.difficulty = LEVELS[room.level].key; data = M.make(); Settings.difficulty = keep; room.secs = 3000; }
      if (room.start(data) && M) arm(12);
    }
    function go(m) {
      round = int(m.round, 1, 1e6); live = 0; done = false; sentV = -1; until = Date.now() + 4000 + int(m.secs, 10, 3600) * 1000;
      oldLevel ??= Settings.difficulty; Settings.difficulty = LEVELS[int(m.level, 0, 4)].key; game._syncBadge?.(); // only for this room; your own setting isn't saved over
      let k = 3; const tick = () => { if (!inRoom()) return clearInterval(count); if (k) { Sound.tick(); card(`<span class="kicker">${LEVELS[int(m.level, 0, 4)].label}</span><h2>Get ready</h2><div class="big-score" aria-live="assertive">${k--}</div>`); return; } clearInterval(count); Sound.tick(true); game.hideOverlay(); game.race = null; M ? M.begin(m.data) : game.begin(int(m.seed, 1, 1e9)); bar(); };
      clearInterval(count); tick(); count = setInterval(tick, 1000);
    }
    function bar() {
      if (!view || !round || view.phase !== "play") { board.hidden = true; return; }
      board.hidden = false; const l = ranked(view.players.map((p) => (p.id === me && !M ? { ...p, v: Math.max(p.v, live) } : p)));
      board.firstElementChild.innerHTML = `${M ? "" : `<span class="on-time">${clock(Math.max(0, Math.min(view.secs * 1000, until - Date.now())))}</span>`}${l.map((p) => `<span class="${p.id === me ? "me" : ""}${p.done ? " done" : ""}">${pic(p)}${label(p)} <em data-re="${p.id}" aria-hidden="true"></em><b>${fmt(p.v)}</b></span>`).join("")}`; showReacts();
    }
    function finish(v) { if (done || !round) return; done = true; live = Math.max(live, int(v, 0, 1e9)); net?.send({ t: "fin", round, v: M ? v : live }); }
    const waiting = () => { card(`<span class="kicker">Your score</span><div class="big-score" data-share>${fmt(live)}</div><p>Waiting for everyone to finish.</p>${rows(ranked(view.players), { rank: true })}${reactRow()}<div class="overlay-actions"><button type="button" class="btn ghost" data-out>Leave</button></div>`, null, "waiting"); on("[data-out]", () => menu()); };
    function results(again) {
      if (game.running) game.stop(); game.race = null; done = true; board.hidden = true; clearInterval(count); M?.leave?.(); const l = ranked(view.players), top = l.filter((p) => p.v > 0 && p.v === l[0].v), mine = l.find((p) => p.id === me), won = top.some((p) => p.id === me);
      if (!again && mine) won ? Sound.win() : Sound.select();
      if (mine && l.length > 1) window.SS?.trophy?.("team-up");
      card(`<span class="kicker">Match over</span><h2>${!top.length ? "Nobody scored" : top.length > 1 ? (won ? "You tied for the win!" : "It's a tie!") : won ? "You win!" : `${label(top[0])} wins!`}</h2>${top.length === 1 ? P.picture(top[0].f, "big") : ""}${rows(l, { rank: true })}${reactRow()}
        <div class="overlay-actions">${room ? `<button type="button" class="btn primary" data-primary ${view.players.length < 2 ? "disabled" : ""}>Play again</button><button type="button" class="btn" data-lobby>Change settings</button>` : ""}<button type="button" class="btn ghost" data-out>Leave</button></div>${room ? "" : '<p class="on-fine">The player who made the room can start another match.</p>'}`, room ? begin : null, "results");
      on("[data-out]", () => menu()); on("[data-lobby]", () => room.lobby());
    }
    /** Question games: don't wait forever for someone whose screen is off. */
    function arm(extra) { const r = room; clearTimeout(r.timer); r.timer = setTimeout(() => { if (room === r && r.phase === "play") r.reveal(); }, (M.secs() + extra) * 1000); }
    function nextPrompt() { if (room?.phase === "play") { room.advance(); if (room.phase === "play") arm(6); } }

    setInterval(() => {
      if (!inMatch()) return; const now = Date.now();
      if (!M) {
        if (!done && live !== sentV && now - sentAt > 450) { sentV = live; sentAt = now; net.send({ t: "s", round, v: live }); }
        if (!done && now >= until) { if (game.running) game.stop(); finish(live); }
      }
      if (room) { if (room.dirty) { room.dirty = false; room.sync(); } if (now > room.end + 6000) room.finish(); }
      bar();
    }, 500);
    addEventListener("pagehide", () => net?.close());

    game.online = {
      open: () => door(), allowed, active: inRoom,
      /** A run ended or a score changed (called by kit.js). */
      best: (v) => { if (inMatch() && !M) finish(v); }, score: (v) => { if (inMatch() && !done && v > live) live = v; },
      /** True if the game's own card (like "Try again") should stay hidden because the room's card is up. */
      blocks: () => { if (!round || !done) return false; if (!M && view?.phase === "play") waiting(); return true; },
      playing: () => round > 0, send: (m) => net?.send({ ...m, round }), finish, next: nextPrompt, isHost: () => !!room,
    };
    game._addOnline(); window.SS?.loadContent?.().then(() => game._addOnline(), () => {});
    // A room link (?room=CODE) opens the join screen. A game that draws its menu again while loading (Kilovolt) would hide it, so it comes back until you join or go back.
    const code = cleanCode(new URLSearchParams(location.search).get("room")); let pend = validCode(code) ? code : "";
    if (pend) { const t = setInterval(() => { if (game._menu) { clearInterval(t); if (allowed() && pend && !inRoom()) door(pend); } }, 100); }
    game.online.menuShown = () => { if (pend && !inRoom() && allowed()) setTimeout(() => { if (pend && !inRoom() && game.overlay.classList.contains("is-menu")) door(pend); }); };
  }

  window.ArcadeOnline = { attach, Model };
})();
