/* ==========================================================================
   Steel Surge — team room (Match tools)
   One person starts a room and the others join with a 6-letter code. While
   they're connected, scouting sheets, event notes, the pick list's crossed-off
   teams, and the pre-match checklist stay the same on every device.

   Phones connect straight to the host's device (connect.js), so nothing is
   saved on a server. If the host leaves, everyone still has everything, and
   anyone can press "Host it from here" to carry on with the same code.
   The rules are in room-model.js. Other tools use window.TeamRoom:

     register(name, store)   something to keep in step (sheets.js, scouting.js, event-day.js)
     changed(name, keys)     tell the others
     say(channel, data), hear(channel, fn)   live messages (scrimmage.js)
     "team:room" event       the room, the people, or a seat changed
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("teamroom"), C = window.Connect, M = window.RoomModel; if (!host || !C || !M) return;
  const $ = (s, el = host) => el.querySelector(s), esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KEY = "ss-room", LEN = 6, HOURS = 14, NET = { len: LEN, max: 30, burst: 800, rate: 200 }, SEAT = { red1: "Red 1", red2: "Red 2", blue1: "Blue 1", blue2: "Blue 2" };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const toast = (m) => window.SS?.toast?.(m), able = "RTCPeerConnection" in window && "WebSocket" in window;
  const myId = store.get("ss-room-id") || (() => { const id = `d${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`; store.set("ss-room-id", id); return id; })();
  const stores = {}, ears = {}; let room = null, code = "", state = "off", net = null, turn = 0, tries = 0, retry = 0, news = "", opened = "", err = "", unlock = null, wake = null, lostAt = 0; // state: off, joining, on, lost
  const saved = () => { const s = store.get(KEY); return s && C.validCode(s.code || "", LEN) && Date.now() - s.at < HOURS * 36e5 ? s : null; };
  const remember = () => store.set(KEY, room && { code, host: room.host, name: room.name, seat: room.seat, scope: room.scope, at: Date.now() });
  const tell = () => document.dispatchEvent(new CustomEvent("team:room"));
  const eventsHere = () => { const l = [], add = (e) => { if (e?.ev && !l.some((x) => x.y === e.y && x.ev === e.ev)) l.push(e); }; add(window.EventScout?.last?.()); add(window.ScoutSheets?.where?.()); return l; };
  const season = () => window.ScoutSheets?.where?.().y || new Date().getFullYear();

  /* ---------------- Connecting ---------------- */
  /** Only one tab of a browser may be in the room, because tabs share their saved data. */
  async function alone() { if (unlock || !navigator.locks) return true; return new Promise((ok) => { navigator.locks.request("ss-team-room", { ifAvailable: true }, (l) => { if (!l) return void ok(false); ok(true); return new Promise((r) => { unlock = r; }); }); }); }
  async function awake() { if (wake || document.hidden || !navigator.wakeLock) return; try { const w = await navigator.wakeLock.request("screen"); if (!room) return void w.release(); wake = w; w.addEventListener("release", () => { wake = null; }); } catch {} }
  function make(o) {
    return new M.Room({ id: myId, stores, now: () => Date.now(), people: () => { draw(); tell(); }, ended: (why) => why === "away" ? lost() : leave(why === "removed" ? "The host removed this device from the room. Everything saved here is still here." : why === "full" ? "That room is full." : "The host closed the room. Everything is still saved on this device."),
      scoped: (s) => { const was = room?.known; if (room) room.known = `${s.y}:${s.ev}`; if (was !== room?.known) follow(s); remember(); draw(); }, seated: () => { remember(); tell(); if (room?.seat) toast(`You're scouting ${SEAT[room.seat]}.`); }, say: (ch, d, p) => { for (const f of ears[ch] || []) f(d, p); if (d === null && ch === "join") for (const f of ears.joined || []) f(); }, ...o });
  }
  /** Opens the room's event in the scouting tools. */
  async function follow(s) { try { const ok = await window.ScoutSheets?.go?.(s.y, s.ev); if (ok && s.ev) await window.EventScout?.open(s.y, s.ev); } catch {} }
  const unpack = () => { const j = M.Pieces.joiner(); return (m) => j(m); };
  async function open({ name, seat = "", scope, want = "" }) {
    const me = ++turn; state = "joining"; opened = ""; err = ""; const peers = new Map(); let sent = 0; draw();
    const r = make({ host: true, name, seat, scope, send: (p, m) => { for (const x of M.Pieces.cut(m, ++sent)) p.send(x); }, drop: (p) => setTimeout(() => p.close(), 300) });
    if (!(await alone())) return fail("This site is open in another tab that's already in a room. Use that tab, or close it.");
    try {
      const n = await C.hostRoom("team", { join: (p) => { peers.set(p, unpack()); }, data: (p, m) => { const w = peers.get(p)?.(m); if (w) r.hear(p, w); }, leave: (p) => { peers.delete(p); r.left(p); } }, { ...NET, want });
      if (me !== turn) return n.close(); net = n; code = n.code; room = r; room.known = `${scope.y}:${scope.ev}`; state = "on"; tries = lostAt = 0; remember(); awake(); draw(); tell(); follow(scope);
    } catch (e) {
      if (me !== turn) return; if (want && e.message === "taken") return join({ code: want, name, seat }); // someone else took over while we were gone
      if (want) { code = want; return later(() => open({ name, seat, scope, want })); } fail("Couldn't start a room. Check your internet connection and try again.");
    }
  }
  async function join({ code: c, name, seat = "", first = false }) {
    const me = ++turn; code = c; state = tries ? "lost" : "joining"; opened = ""; err = ""; let link = null, sent = 0; draw();
    if (!(await alone())) return fail("This site is open in another tab that's already in a room. Use that tab, or close it.");
    const r = make({ host: false, name, seat, scope: saved()?.scope, send: (_, m) => { for (const x of M.Pieces.cut(m, ++sent)) link?.send(x); } }), read = unpack(); if (r.scope && !first) r.known = `${r.scope.y}:${r.scope.ev}`;
    try {
      link = await C.joinRoom("team", c, { data: (m) => { const w = me === turn && read(m); if (w) r.hear(null, w); }, leave: () => { if (me === turn) lost(); } });
      if (me !== turn) return link.close(); if (first) for (const s of Object.values(stores)) s.fresh?.();
      net = link; room = r; state = "on"; tries = lostAt = 0; r.hello(); remember(); awake(); draw(); tell();
    } catch (e) {
      if (me !== turn) return; if (!first) return lost();
      fail(e.message === "none" ? "No room has that code right now. Check the letters, and that the host's page is still open." : e.message === "blocked" ? "Found the room, but this network wouldn't let the devices connect. Try the same Wi-Fi, or a phone hotspot. QR codes in Scouting sheets work without internet." : "Couldn't connect. Check your internet connection and try again.");
    }
  }
  function fail(text) { turn++; state = "off"; room = null; net = null; if (!saved()) free(); err = text; opened ||= "join"; draw(); tell(); }
  function later(fn) { clearTimeout(retry); state = "lost"; draw(); retry = setTimeout(fn, [1500, 3000, 6000, 10000][Math.min(tries++, 3)]); }
  function lost() { const s = saved(); if (!s) return leave(); turn++; const n = net; setTimeout(() => n?.close(), 100); net = null; if (!lostAt) { lostAt = Date.now(); setTimeout(() => { if (state === "lost") draw(); }, 8200); } const seat = room?.seat ?? s.seat, name = room?.name || s.name; later(() => join({ code: s.code, name, seat })); tell(); }
  function free() { unlock?.(); unlock = null; wake?.release?.().catch(() => {}); wake = null; }
  function leave(why = "") { turn++; clearTimeout(retry); tries = lostAt = 0; if (room?.host) room.end(); const n = net; setTimeout(() => n?.close(), 250); room = null; net = null; code = ""; state = "off"; news = ""; opened = ""; store.set(KEY, null); free(); err = why; draw(); tell(); }

  /* ---------------- On screen ---------------- */
  const link = () => `${location.origin}${location.pathname}?team=${code}#sheets`;
  const nameBox = (v) => `<label>Your first name <input class="input" name="name" maxlength="30" autocomplete="off" required value="${esc(v)}"></label>`;
  const myName = () => store.get(KEY)?.name || window.ScoutSheets?.where?.().by || "";
  function people() {
    const l = room.list(), twice = Object.keys(SEAT).filter((s) => l.filter((p) => p.seat === s).length > 1);
    return `<div class="tr-more"><div><h2>In the room</h2><ul class="tr-people">${l.map((p) => `<li><b>${esc(p.name) || "No name"}</b><small>${[p.me && "you", p.host && "host", p.seat && `scouting ${SEAT[p.seat]}`].filter(Boolean).join(", ")}</small>${room.host && !p.me ? `<button type="button" class="icon-btn" data-kick="${esc(p.id)}" aria-label="Remove ${esc(p.name) || "this device"}">×</button>` : ""}</li>`).join("")}</ul>
      ${twice.length ? `<p class="tr-warn">Two people are scouting ${twice.map((s) => SEAT[s]).join(" and ")}. Change one in Scouting sheets, under Scouting.</p>` : ""}
      ${room.host ? `<button type="button" class="btn sm" data-share>Give everyone else a robot to scout</button>` : ""}</div>
      <div class="tr-join"><h2>Add someone</h2>${qr()}<p>Scan this, or open <b>Match tools</b> and type <b>${code}</b>.</p><button type="button" class="btn sm" data-copy>Copy the link</button></div></div>`;
  }
  function qr() { try { return `<div class="tr-qr">${window.QR.svg(link(), "QR code to join the room")}</div>`; } catch { return ""; } }
  function draw() {
    const f = document.activeElement, keep = host.contains(f) && f.matches("button") ? Object.keys(f.dataset)[0] : "", typing = host.contains(f) && f.matches("input, select"); if (typing && (state === "off" || opened) && $("form")) return; // don't wipe what's being typed
    host.className = `tr tr-${state}`; let h = "";
    if (state === "off") {
      const evs = eventsHere();
      h = `<div class="tr-bar"><div class="tr-what"><b>Team room</b><span>Keep sheets, notes, the pit, and the playoffs the same on all your phones and laptops.</span></div>${able ? `<div class="tr-acts"><button type="button" class="btn sm" data-form="start" aria-expanded="${opened === "start"}">Start a room</button><button type="button" class="btn sm" data-form="join" aria-expanded="${opened === "join"}">Join a room</button></div>` : "<span>This browser can't connect to other devices.</span>"}</div>
        ${err ? `<p class="tr-err" role="alert">${esc(err)}</p>` : ""}
        ${opened === "start" ? `<form class="tr-form" data-start>${nameBox(myName())}<label>Event <select class="input" name="ev">${evs.map((e, i) => `<option value="${i}">${esc(e.name || e.ev)}</option>`).join("")}<option value="-1">No event, just practicing</option></select></label><button class="btn primary">Start the room</button><p>${evs.length ? "" : "At a competition? Open your event in Event day first, then start the room. "}Keep this page open on this device. A laptop works best.</p></form>` : ""}
        ${opened === "join" ? `<form class="tr-form" data-join>${nameBox(myName())}<label>Room code <input class="input tr-code" name="code" maxlength="8" required autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="6 letters" value="${esc(want)}"></label><button class="btn primary">Join the room</button><p>Your sheets and notes for this event are shared with everyone in the room. Everyone can see the first name you type.</p></form>` : ""}`;
    } else if (state === "joining") h = `<div class="tr-bar"><div class="tr-what" role="status"><b>Team room</b><span>Connecting…</span></div><button type="button" class="btn sm ghost" data-leave>Cancel</button></div>`;
    else if (state === "lost") h = `<div class="tr-bar"><div class="tr-what" role="status"><b>Room ${code}</b><span>Lost the connection. Trying again… Keep working: everything is saved here and is sent when it's back.</span></div><div class="tr-acts">${Date.now() - lostAt > 8000 && !saved()?.host ? '<button type="button" class="btn sm" data-takeover>Host it from here</button>' : ""}<button type="button" class="btn sm ghost" data-leave>Leave</button></div></div>`;
    else {
      const l = room.list(); h = `<div class="tr-bar"><div class="tr-what"><b>Room ${code}</b><span>${l.length === 1 ? "Only you so far. Press People to add someone." : `${l.length} people connected`}${room.scope?.ev ? `, ${esc(room.scope.name || room.scope.ev)}` : ""}</span><span class="tr-news" role="status">${esc(news)}</span></div>
        <div class="tr-acts"><button type="button" class="btn sm" data-form="people" aria-expanded="${opened === "people"}">People</button><button type="button" class="btn sm ghost" data-leave>${room.host ? "Close room" : "Leave"}</button></div></div>${opened === "people" ? people() : ""}`;
    }
    host.innerHTML = h; if (keep) $(`[data-${keep.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`)?.focus();
  }
  let want = "";
  host.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.form) { opened = opened === d.form ? "" : d.form; err = ""; draw(); $("form input")?.focus(); if (!$("form")) $(`[data-form="${d.form}"]`)?.focus(); }
    else if ("leave" in d) { if (room?.host && room.peers.size && !confirm("Close the room for everyone? Each device keeps its own copy of everything.")) return; leave(); $("[data-form]")?.focus(); }
    else if ("takeover" in d) { const s = saved(); if (!s) return leave(); clearTimeout(retry); tries = 0; open({ name: s.name, seat: s.seat, scope: s.scope || { y: season(), ev: "", name: "" }, want: s.code }); }
    else if (d.kick) { const p = room.list().find((x) => x.id === d.kick); if (p && confirm(`Remove ${p.name || "this device"} from the room?`)) room.kick(d.kick); }
    else if ("share" in d) { const n = room.share([myId]); toast(n ? n > 4 ? "Four people have a robot. The others can rest or swap in." : `${n} ${n === 1 ? "person has" : "people have"} a robot to scout.` : "Nobody else is in the room yet."); }
    else if ("copy" in d) navigator.clipboard?.writeText(link()).then(() => toast("Link copied. Send it to your team."), () => prompt("Copy this link:", link()));
  });
  host.addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target, name = M.cleanName(f.elements.name.value); if (!name) { err = "Type a first name so your team knows who's who."; f.elements.name.value = ""; toast(err); f.elements.name.focus(); return; }
    if ("start" in f.dataset) { const v = eventsHere()[+f.elements.ev.value]; document.activeElement?.blur(); open({ name, scope: v ? { y: v.y, ev: v.ev, name: v.name || v.ev } : { y: season(), ev: "", name: "" } }); }
    else { const c = C.cleanCode(f.elements.code.value, LEN); want = c; document.activeElement?.blur(); if (!C.validCode(c, LEN)) { err = "Room codes are 6 letters, with no vowels."; return draw(); } tries = 0; join({ code: c, name, seat: "", first: true }); }
  });
  addEventListener("pagehide", () => { if (room?.host) room.end("away"); }); // so the others know at once, and start looking for the room again
  document.addEventListener("visibilitychange", () => { if (document.hidden || state === "off") return; awake(); if (state === "lost") { const s = saved(); if (s && !s.host) { clearTimeout(retry); join({ code: s.code, name: s.name, seat: s.seat }); } } });

  /* ---------------- For the other tools ---------------- */
  const waiting = new Map(); let flush = 0;
  window.TeamRoom = {
    get on() { return state === "on"; }, get inRoom() { return state === "on" || state === "lost"; }, get host() { return !!room?.host && state === "on"; }, get scope() { return room?.scope || null; }, get code() { return code; }, get people() { return room ? room.list() : []; },
    register(name, s) { stores[name] = s; },
    /** Waits a moment, so typing sends one message and not one for each letter. */
    changed(name, keys) { if (state !== "on") return; const w = waiting.get(name) || new Set(); keys.forEach((k) => w.add(k)); waiting.set(name, w); clearTimeout(flush); flush = setTimeout(() => { for (const [n, s] of waiting) room?.changed(n, [...s]); waiting.clear(); }, 300); },
    me(o) { if (room) { room.me(o); remember(); } }, news(t) { news = t; const el = $(".tr-news"); if (el) el.textContent = t; },
    say: (ch, d) => { if (state === "on") room.say(ch, d); }, hear: (ch, fn) => { (ears[ch] ||= []).push(fn); },
  };
  /** After every tool has loaded: open a link's join form, or go back into the room this device was in. */
  document.addEventListener("DOMContentLoaded", () => {
    const u = new URL(location.href), c = C.cleanCode(u.searchParams.get("team"), LEN); if (u.searchParams.has("team")) { u.searchParams.delete("team"); history.replaceState(null, "", u); }
    const s = saved(); if (able && s && (!c || c === s.code)) { s.host ? open({ name: s.name, seat: s.seat, scope: s.scope, want: s.code }) : join({ code: s.code, name: s.name, seat: s.seat }); return; }
    if (C.validCode(c, LEN)) { want = c; opened = "join"; } draw();
  });
  draw();
})();
