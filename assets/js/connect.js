/* ==========================================================================
   Steel Surge — connecting browsers (used by the arcade's online play and by
   the match tools' team room)
   One browser makes a room and shares its code. The others connect straight to
   it (WebRTC), so there's no server of ours and nothing is saved on one.
   PeerJS's free public service (peerjs.com) only introduces them.

     hostRoom(kind, { join, data, leave }, options) → { code, close }
     joinRoom(kind, code, { data, leave })          → { send, close }
   ========================================================================== */
(() => {
  "use strict";
  // Missing on pages opened without https, such as a copy of the site on a laptop at home
  if (window.crypto && !crypto.randomUUID) crypto.randomUUID = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, "$1-$2-4$3-a$4-$5");
  const LETTERS = "BCDFGHJKLMNPQRSTVWXZ", CODE = 5, MAX = 8; // no vowels, so codes never spell words
  // These tell each browser its own internet address so the two can connect. Very strict networks would also need a relay (TURN) server, which needs an account.
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
  const cleanCode = (c, len = CODE) => String(c || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, len);
  const validCode = (c, len = CODE) => c.length === len && [...c].every((x) => LETTERS.includes(x));
  const newCode = (len = CODE) => Array.from({ length: len }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");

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

  /** Room for about 20 messages a second from one player; a page that sends far more than any game does is ignored. */
  const limiter = (now = () => Date.now(), burst = 60, rate = 20) => { let left = burst, at = now(); return () => { const t = now(); left = Math.min(burst, left + ((t - at) / 1000) * rate); at = t; if (left < 1) return false; left--; return true; }; };

  /** Makes a room. cb: join(peer), data(peer, message), leave(peer).
      len: letters in the code. max: how many can connect. want: open the room with this code again (after a reload). */
  async function hostRoom(game, cb, { len = CODE, max = MAX + 4, want = "", burst, rate } = {}) {
    const peers = new Map();
    for (let tries = 0; ; tries++) {
      const code = want || newCode(len), b = broker(peerId(game, code), (type, m) => {
        const src = m.src; if (typeof src !== "string") return; let p = peers.get(src);
        if (type === "OFFER" && !p && peers.size < max && m.payload?.sdp) {
          const room4 = limiter(undefined, burst, rate), l = link((t, x) => b.send(t, src, x), { onOpen: () => cb.join(p), onData: (x) => { if (room4()) cb.data(p, x); }, onClose: (was) => { peers.delete(src); if (was) cb.leave(p); } }, String(m.payload.connectionId || "").slice(0, 60));
          p = { send: l.send, close: l.close, l }; peers.set(src, p); l.answer(m.payload.sdp).catch(() => l.close());
        } else if (type === "CANDIDATE" && p && m.payload?.candidate) p.l.candidate(m.payload.candidate);
      });
      try { await b.open(); return { code, close: () => { b.close(); [...peers.values()].forEach((p) => p.close()); } }; }
      catch (e) { b.close(); if (e.message !== "taken" || tries > 3) throw e; if (want) await new Promise((r) => setTimeout(r, 2500)); } // our own old connection can take a moment to be forgotten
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

  const Connect = { CODE, LETTERS, newCode, cleanCode, validCode, limiter, hostRoom, joinRoom };
  if (typeof module === "object" && module.exports) module.exports = Connect; else window.Connect = Connect;
})();
