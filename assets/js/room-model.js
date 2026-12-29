/* ==========================================================================
   Steel Surge — team room rules (used by team-room.js, tested by
   tools/test_features.js). No page code and no network in here.

   Every device keeps a full copy. One device (the host) passes changes on.
   When a device connects, the two compare what they have and swap only what's
   different, so a phone that lost its signal catches up by itself.

     Ledger   remembers when each saved thing last changed, so the newest wins
     Room     what the devices say to each other
     Pieces   cuts big messages into small ones, and puts them back together
     Notes / Ticks   turn scouting notes and the checklist into { key: value }
   ========================================================================== */
(() => {
  "use strict";
  const VERSION = 1, NAME = 30;
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  const KEY = /^[\w.:-]{1,60}$/, okKey = (k) => typeof k === "string" && KEY.test(k) && k !== "__proto__";
  const cleanName = (s) => str(s, 200).replace(/[^\p{L}\p{N} .'_-]/gu, "").replace(/\s+/g, " ").trim().slice(0, NAME);
  const hash = (v) => { const s = JSON.stringify(v ?? null); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; };
  /** Is a newer than b? Each is [time, hash]. The same time is settled by the hash, so every device picks the same one. */
  const newer = (a, b) => !b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

  /** When each key last changed: { key: [time, hash of the value, 1 if nobody else has it yet] }. */
  class Ledger {
    constructor(saved) { this.m = {}; for (const [k, v] of Object.entries(saved && typeof saved === "object" ? saved : {})) if (okKey(k) && Array.isArray(v) && Number.isFinite(v[0])) this.m[k] = v; }
    /** Finds what changed since last time. first: things from before there was a ledger, which count as very old. */
    scan(flat, now, first = false) {
      const out = [];
      for (const k of new Set([...Object.keys(flat), ...Object.keys(this.m)])) { const h = hash(flat[k]), was = this.m[k]; if (was ? was[1] === h : flat[k] == null) continue; this.m[k] = [first ? 1 : Math.max(now, (was?.[0] || 0) + 1), h, 1]; out.push(k); }
      return out;
    }
    have() { return Object.entries(this.m).map(([k, v]) => [k, v[0], v[1]]); }
    get(keys, flat) { return keys.filter((k) => this.m[k]).map((k) => { this.m[k][2] = 0; return { k, at: this.m[k][0], x: flat[k] ?? null }; }); }
    wants(k, at, x) { return newer([at, hash(x)], this.m[k]); }
    unshared(k) { return !!this.m[k]?.[2]; }
    took(k, at, x) { this.m[k] = [at, hash(x), 0]; }
  }

  /** Two people wrote different notes while apart: keep both. */
  const both = (theirs, mine) => (!mine || theirs?.includes(mine) ? theirs : !theirs || mine.includes(theirs) ? mine : `${theirs}\n${mine}`);

  /* ---------------- Scouting notes ⇄ { "27254.text": "…", "27254.m.1700000000000": { m, text }, "p.27254": "picked" } ---------------- */
  const FIELDS = { drive: (v) => str(v, 40), auton: (v) => str(v, 40), text: (v) => str(v, 4000), strong: (v) => (Array.isArray(v) ? [...new Set(v.map((x) => str(x, 40)).filter(Boolean))].slice(0, 12) : []), rel: (v) => (v >= 1 && v <= 5 ? Math.round(v) : 0), want: (v) => !!v, avoid: (v) => !!v };
  const empty = (v) => v == null || v === "" || v === false || v === 0 || (Array.isArray(v) && !v.length);
  const Notes = {
    flat(notes, picks) {
      const f = {};
      for (const [n, t] of Object.entries(notes || {})) { if (!/^\d{1,6}$/.test(n) || !t) continue; for (const k of Object.keys(FIELDS)) if (!empty(t[k])) f[`${n}.${k}`] = t[k]; (t.matches || []).forEach((m, i) => { if (m?.text) f[`${n}.m.${Number.isFinite(m.at) ? m.at : i + 1}`] = { m: m.m || null, text: m.text }; }); }
      for (const [n, v] of Object.entries(picks || {})) if (v && /^\d{1,6}$/.test(n)) f[`p.${n}`] = String(v);
      return f;
    },
    /** The value if it's something notes can hold, null if it was cleared, or undefined if it makes no sense. */
    clean(k, x) {
      let m; if (/^p\.\d{1,6}$/.test(k)) return x === "picked" ? x : x == null ? null : undefined;
      if ((m = /^\d{1,6}\.(\w+)$/.exec(k)) && Object.hasOwn(FIELDS, m[1])) { const v = x == null ? null : FIELDS[m[1]](x); return empty(v) ? null : v; }
      if (/^\d{1,6}\.m\.\d{1,16}$/.test(k)) { if (x == null) return null; const text = str(x?.text, 500); return text ? { m: +x.m > 0 ? Math.floor(+x.m) : null, text } : undefined; }
      return undefined;
    },
    set(notes, picks, k, v) {
      const [a, b, c] = k.split("."); if (a === "p") { if (v == null) delete picks[b]; else picks[b] = v; return; }
      const t = (notes[a] ||= {}); if (b !== "m") { if (v == null) delete t[b]; else t[b] = v; return; }
      const l = (t.matches ||= []), i = l.findIndex((q, j) => (Number.isFinite(q.at) ? q.at : j + 1) === +c); if (v == null) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) Object.assign(l[i], v); else { l.push({ ...v, at: +c }); l.sort((p, q) => (p.at || 0) - (q.at || 0)); }
    },
  };

  /* ---------------- The checklist ⇄ { list: [{ id, g, t }], "d.battery": true } ---------------- */
  const Ticks = {
    flat: (items, done) => ({ ...(items ? { list: items.map(({ id, g, t }) => ({ id, g, t })) } : {}), ...Object.fromEntries(done.map((id) => [`d.${id}`, true])) }),
    clean(k, x) {
      if (/^d\.[\w-]{1,40}$/.test(k)) return x ? true : null; if (k !== "list") return undefined; if (x == null) return null; if (!Array.isArray(x)) return undefined;
      return x.slice(0, 60).filter((q) => q && /^[\w-]{1,40}$/.test(q.id || "") && (q.g === "pit" || q.g === "field") && str(q.t, 90).trim()).map((q) => ({ id: q.id, g: q.g, t: str(q.t, 90) }));
    },
  };

  /* ---------------- Big messages ---------------- */
  const PIECE = 3400, BIG = 4e6;
  const Pieces = {
    cut(m, id) { const s = JSON.stringify(m); if (s.length <= PIECE * 2) return [m]; const n = Math.ceil(s.length / PIECE); return Array.from({ length: n }, (_, i) => ({ t: "#", id, i, n, s: s.slice(i * PIECE, (i + 1) * PIECE) })); },
    /** A function that takes each message as it arrives, and gives back a whole one, or null while it waits for the rest. */
    joiner() {
      let id = null, parts = [], n = 0;
      return (m) => { if (m?.t !== "#") return m; if (typeof m.s !== "string" || !(m.n > 0 && m.n * PIECE <= BIG)) return null; if (m.i === 0) { id = m.id; parts = []; n = m.n; } if (m.id !== id || m.i !== parts.length || m.n !== n) return null; parts.push(m.s); if (parts.length < n) return null; id = null; try { return JSON.parse(parts.join("")); } catch { return null; } finally { parts = []; } };
    },
  };

  /* ---------------- The room ----------------
     stores: { name: { have(), get(keys), put(items) → the items that changed something here } }
     send(peer, message): peer is null on a device that joined, which can only talk to the host. */
  const SEATS = ["", "red1", "red2", "blue1", "blue2"], MOST = 24;
  class Room {
    constructor({ host, id, name = "", seat = "", scope, stores = {}, send, now = () => Date.now(), people = () => {}, scoped = () => {}, say = () => {}, ended = () => {}, seated = () => {}, drop = () => {} }) {
      Object.assign(this, { host, id, name: cleanName(name), seat, scope, stores, send, now, cb: { people, scoped, say, ended, seated, drop } }); this.peers = new Map(); this.others = [];
    }
    /** Everyone here, this device first. */
    list() { const me = { id: this.id, name: this.name, seat: this.seat, host: this.host, me: true }; return this.host ? [me, ...[...this.peers.values()].filter((p) => p.id).map((p) => ({ id: p.id, name: p.name, seat: p.seat, host: false, me: false }))] : [me, ...this.others]; }
    hello() { this.send(null, { t: "hi", v: VERSION, id: this.id, name: this.name, seat: this.seat }); }
    me({ name = this.name, seat = this.seat } = {}) { name = cleanName(name); if (name === this.name && seat === this.seat) return; this.name = name; this.seat = SEATS.includes(seat) ? seat : ""; if (this.host) this.tellPeople(); else this.send(null, { t: "me", name: this.name, seat: this.seat }); this.cb.people(); }
    tellPeople() { for (const [p, x] of this.peers) if (x.id) this.send(p, { t: "people", l: this.list().filter((q) => q.id !== x.id).map(({ id, name, seat, host }) => ({ id, name, seat, host })) }); this.cb.people(); }
    left(p) { if (this.peers.delete(p)) this.tellPeople(); }
    /** The host removes someone. */
    kick(id) { for (const [p, x] of this.peers) if (x.id === id) { this.send(p, { t: "bye", why: "removed" }); this.peers.delete(p); this.cb.drop(p); } this.tellPeople(); }
    end(why = "ended") { for (const p of this.peers.keys()) this.send(p, { t: "bye", why }); }
    give(id, seat) { if (id === this.id) { this.seat = seat; this.cb.seated(seat); } else for (const [p, x] of this.peers) if (x.id === id) { x.seat = seat; this.send(p, { t: "seat", seat }); } }
    /** Shares the four robots out between everyone but `skip`. Extra people get no seat. */
    share(skip = []) { const l = this.list().filter((p) => !skip.includes(p.id)); l.forEach((p, i) => this.give(p.id, SEATS[i + 1] || "")); this.tellPeople(); return l.length; }
    /** Something changed here. */
    changed(store, keys) { const s = this.stores[store]; if (s && keys.length) this.pass(store, s.get(keys)); }
    pass(store, items, but) { for (let i = 0; i < items.length; i += 40) { const m = { t: "put", k: store, x: items.slice(i, i + 40) }; if (!this.host) this.send(null, m); else for (const [p, x] of this.peers) if (x.id && p !== but) this.send(p, m); } }
    /** A message for the other tools, like a scrimmage score. Host → everyone, or anyone → the host. */
    say(ch, d) { const m = { t: "say", ch, d }; if (!this.host) this.send(null, m); else for (const [p, x] of this.peers) if (x.id) this.send(p, m); }
    hear(p, m) {
      if (!m || typeof m !== "object") return; const x = this.host ? this.peers.get(p) : null;
      if (this.host && !x?.id) { if (m.t !== "hi" || !okKey(m.id)) return; for (const [q, y] of this.peers) if (y.id === m.id && q !== p) { this.peers.delete(q); this.cb.drop(q); } if (this.peers.size >= MOST) { this.send(p, { t: "bye", why: "full" }); return; }
        this.peers.set(p, { id: m.id, name: cleanName(m.name), seat: SEATS.includes(m.seat) ? m.seat : "" }); this.send(p, { t: "scope", v: VERSION, s: this.scope }); for (const [k, s] of Object.entries(this.stores)) this.send(p, { t: "have", k, h: s.have() }); this.tellPeople(); this.cb.say("join", null, p); return; }
      const s = Object.hasOwn(this.stores, m.k ?? "") ? this.stores[m.k] : null;
      if (m.t === "put" && s) { const l = (Array.isArray(m.x) ? m.x : []).slice(0, 80).filter((q) => q && okKey(q.k) && Number.isFinite(q.at) && q.at > 0 && q.at < this.now() + 9e8).map((q) => ({ ...q })), got = s.put(l); if (this.host && got.length) this.pass(m.k, got, p); }
      else if (m.t === "want" && s) { const l = s.get((Array.isArray(m.w) ? m.w : []).filter(okKey).slice(0, 5000)); for (let i = 0; i < l.length; i += 40) this.send(this.host ? p : null, { t: "put", k: m.k, x: l.slice(i, i + 40) }); }
      else if (m.t === "have" && s && !this.host) { // compare: ask for what's newer there, send what's newer here
        const there = new Map((Array.isArray(m.h) ? m.h : []).filter((q) => Array.isArray(q) && okKey(q[0]) && Number.isFinite(q[1])).map((q) => [q[0], [q[1], q[2] || 0]])), here = new Map(s.have().map((q) => [q[0], [q[1], q[2] || 0]]));
        const want = [...there].filter(([k, v]) => newer(v, here.get(k))).map(([k]) => k), mine = [...here].filter(([k, v]) => newer(v, there.get(k))).map(([k]) => k); if (want.length) this.send(null, { t: "want", k: m.k, w: want }); if (mine.length) this.pass(m.k, s.get(mine)); }
      else if (m.t === "me" && x) { x.name = cleanName(m.name); x.seat = SEATS.includes(m.seat) ? m.seat : ""; this.tellPeople(); }
      else if (m.t === "people" && !this.host) { this.others = (Array.isArray(m.l) ? m.l : []).slice(0, MOST + 1).filter((q) => okKey(q?.id)).map((q) => ({ id: q.id, name: cleanName(q.name), seat: SEATS.includes(q.seat) ? q.seat : "", host: !!q.host, me: false })); this.cb.people(); }
      else if (m.t === "scope" && !this.host) { const y = +m.s?.y; if (y >= 2017 && y < 2100) { this.scope = { y, ev: /^[\w -]{0,40}$/.test(m.s.ev) ? m.s.ev : "", name: str(m.s.name, 80) }; this.cb.scoped(this.scope); } }
      else if (m.t === "seat" && !this.host && SEATS.includes(m.seat)) { this.seat = m.seat; this.cb.seated(m.seat); this.cb.people(); }
      else if (m.t === "bye" && !this.host) this.cb.ended(["removed", "ended", "full", "away"].includes(m.why) ? m.why : "ended");
      else if (m.t === "say" && typeof m.ch === "string") this.cb.say(m.ch.slice(0, 20), m.d, p);
    }
  }
  const RoomModel = { Room, Ledger, Notes, Ticks, Pieces, SEATS, cleanName, both, hash };
  if (typeof module === "object" && module.exports) module.exports = RoomModel; else window.RoomModel = RoomModel;
})();
