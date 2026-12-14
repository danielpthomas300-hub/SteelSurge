/* ==========================================================================
   Steel Surge Arcade — player names and profile pictures for online play
   A profile is { n: robot name, s: typed name, f: picture }. It's saved in the
   player's own browser and only sent to people in the same room.
   Names: short, letters and numbers only, and checked against a word list on
   every player's device, so a changed copy of the game can't get around it.
   Pictures: a robot built from the parts below. Only part numbers are sent,
   never an image, so nobody can send a photo.
   ========================================================================== */
(function (root) {
  "use strict";
  const ROBOTS = [
    ["Turbo", "Mega", "Nimble", "Steel", "Electric", "Rusty", "Clever", "Cosmic", "Speedy", "Mighty", "Lucky", "Quiet", "Golden", "Bouncy", "Sparky", "Brave", "Neon", "Tiny", "Wobbly", "Super"],
    ["Servo", "Gear", "Sprocket", "Gripper", "Encoder", "Flywheel", "Intake", "Chassis", "Battery", "Bolt", "Pulley", "Sensor", "Axle", "Piston", "Claw", "Motor", "Wrench", "Gyro", "Bearing", "Hexnut"],
  ];
  const NAME_MAX = 14;
  const int = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : lo);

  /* ---------------- Names ---------------- */
  // Words that aren't allowed, scrambled so they aren't sitting here in plain text. First list: anywhere in a name. Second: only as a whole word.
  const LISTS = "pFGduVGags2arBicltmbhdHIrN2bsx2biBSbzF2Zy9GIiJXd0NXYtBCbphGcvRWZwBiZyVGa09WbgIXdvlHbsl2agUGZpNWa1NHIvRGbpRGIi9ma39GbiBiZm92ajFmagknbuFmc0ByajFmY0V2dgIXZsRXaoBSZs9GazNXYgQmchR3chJGI5N3c1BHIuJ3bwBSYul2ZhZHIzlmblBHIkFWZot2YpRGI0VHbzBSZy9Ga3BCZyFGdlJHI092ZnFmZgQ3bnFmZgc2Zp5GI05WdjBCajRXaiBCdph2cgs2YmByajVnZ|zNXY0FmZgM3chRWYiByczF2ajFmagM3chJWb1RGI55mcvhGIzl3agIXZu9mYgsmbph2YgU2aptGIppXYuBSYnlmbgsWdmByajlGZgQHd1JGI09Ga0BiZslWbgQ3boNXb1NGIzl2cpBCZlV2dgUmbpF2YvNGIoRXZtBycsxWYiBSZkVnbgs2YpJHcgQXY3RHI6pXaqBiZ0dHI1ZGdzBybkVGcgM3cpBHIsxWZoBibtFGZgAXYyNGIv12boBSZvhGIltWekBibv92YgMWawNHIr92bnByZhZGI0NXawFmcgUGchJHI5hXZzBCelNHIzVnbhBCbh5WYg0WdjByaj92YgI2bvJGI5RHdpRHI0lGdgU2cyFGIzNXY".split("|").map((x) => x.split("").reverse().join("")).map((x) => (typeof atob === "function" ? atob(x) : Buffer.from(x, "base64").toString()).split(" "));
  const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", 9: "g" };
  const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[01345789]/g, (c) => LEET[c] || c);
  // Each letter may be stretched ("baaad"), but a double letter must really be double, so "Knight" and "Cassie" are fine.
  const stretch = (w) => w.replace(/(.)\1*/g, (run, c) => `${c}{${run.length},}`);
  const ANYWHERE = new RegExp(LISTS[0].map(stretch).join("|")), WHOLE = new RegExp(`^(?:${LISTS[1].map(stretch).join("|")})s?$`);
  const REAL = /^(?:scunthorpe|[a-z]{1,4}shita|(?:har|ak|rak|dar|mo)shith?|shital|shitij)$/; // real names and places the list would catch
  /** Tidies a typed name: letters, numbers, spaces, and - ' _ only. */
  const tidy = (s) => (typeof s === "string" ? s.slice(0, 80).normalize("NFC").replace(/[^\p{Script=Latin}0-9 _'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim() : "");
  /** Why a tidied name can't be used, or "" if it's fine. */
  function problem(s) {
    if (!s) return "";
    if (!/[\p{Script=Latin}]/u.test(s)) return "Use at least one letter.";
    if ((s.match(/\d/g) || []).length > 5) return "That looks like a phone number. Use a nickname.";
    const words = plain(s).split(/[^a-z]+/).filter((w) => w && !REAL.test(w)), joined = words.join("");
    if (ANYWHERE.test(joined) || words.some((w) => WHOLE.test(w)) || (words.every((w) => w.length < 3) && WHOLE.test(joined))) return "Please pick a different name."; // the last part catches spaced-out letters
    return "";
  }
  const cleanNick = (s) => { const t = tidy(s); return problem(t) ? "" : t; };
  const robotName = (n) => `${ROBOTS[0][n[0]]} ${ROBOTS[1][n[1]]}`;
  const nameOf = (p) => p.s || robotName(p.n);

  /* ---------------- Pictures ---------------- */
  const BACK = ["#17456b", "#5b2a86", "#0f6b4f", "#8a3b12", "#7a1f3d", "#334155", "#0e7490", "#a16207", "#101820", "#dbeafe"];
  const BODY = ["#3ba8ff", "#ffb547", "#3ddc97", "#ff7a7a", "#c38bff", "#ff9ed2", "#e9eef4", "#8fa3b8", "#ffe066", "#5eead4"];
  const DARK = "#0b1118";
  const line = (d, c = DARK, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (x, y, r, c = DARK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const box = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const both = (fn) => fn(38) + fn(62);
  const HEAD = [
    ["Rounded", (c) => box(22, 30, 56, 48, 14, c)], ["Square", (c) => box(22, 30, 56, 48, 4, c)], ["Round", (c) => `<ellipse cx="50" cy="54" rx="31" ry="26" fill="${c}"/>`],
    ["Wide", (c) => box(15, 34, 70, 40, 12, c)], ["Tall", (c) => box(27, 24, 46, 58, 16, c)], ["Hex", (c) => `<path d="M34 28h32l16 26-16 26H34L18 54z" fill="${c}"/>`],
  ];
  const EYES = [
    ["Dots", () => both((x) => dot(x, 49, 5))], ["Big", () => both((x) => dot(x, 49, 9, "#fff") + dot(x + 1, 50, 4.5))], ["Visor", () => box(27, 41, 46, 15, 7, DARK) + both((x) => box(x - 5, 45, 10, 7, 3, "#84cdff"))],
    ["Happy", () => both((x) => line(`M${x - 6} 51q6-8 12 0`))], ["Sleepy", () => both((x) => line(`M${x - 6} 48q6 6 12 0`))], ["Wink", () => dot(38, 49, 5) + line("M56 50h12")],
    ["One lens", () => dot(50, 48, 13, DARK) + dot(50, 48, 8, "#84cdff") + dot(53, 45, 2.5, "#fff")], ["Stars", () => both((x) => `<path d="M${x} 40l2.6 6 6.4.5-4.9 4.2 1.6 6.3-5.7-3.4-5.7 3.4 1.6-6.3-4.9-4.2 6.4-.5z" fill="${DARK}"/>`)],
    ["Glasses", () => both((x) => `<circle cx="${x}" cy="49" r="9" fill="#fff" stroke="${DARK}" stroke-width="3"/>` + dot(x, 49, 3.5)) + line("M47 49h6", DARK, 3)],
  ];
  const MOUTH = [
    ["Smile", () => line("M40 64q10 9 20 0")], ["Grin", () => `<path d="M37 62h26q-3 12-13 12t-13-12z" fill="${DARK}"/><path d="M40 62h20v3H40z" fill="#fff"/>`], ["Straight", () => line("M41 66h18")],
    ["Grille", () => box(37, 62, 26, 9, 2, DARK) + line("M43 62v9M50 62v9M57 62v9", "#8fa3b8", 1.8)], ["Surprised", () => `<ellipse cx="50" cy="67" rx="5" ry="6" fill="${DARK}"/>`], ["Smirk", () => line("M42 67q10 2 16-5")], ["Wave", () => line("M37 66l5-4 5 4 5-4 5 4 5-4", DARK, 3)],
  ];
  const TOP = [
    ["Antenna", (c) => line("M50 30V16", "#8fa3b8", 3) + dot(50, 14, 5, c)], ["Two antennas", (c) => line("M38 30l-6-13M62 30l6-13", "#8fa3b8", 3) + dot(32, 16, 4, c) + dot(68, 16, 4, c)], ["None", () => ""],
    ["Bolt", () => '<path d="M54 5L40 22h9l-4 13 15-18h-9z" fill="#ffd23f"/>'], ["Cap", () => '<path d="M26 33q2-19 24-19t24 19z" fill="#e0483e"/><path d="M60 29h27q0 6-6 6H60z" fill="#a92f27"/>'],
    ["Crown", () => '<path d="M31 32V13l10 9 9-12 9 12 10-9v19z" fill="#ffd23f"/>'], ["Safety light", () => box(39, 25, 22, 7, 2, "#334155") + '<path d="M42 25q0-13 8-13t8 13z" fill="#ff8a3d"/>'],
    ["Gear", () => `<g fill="#8fa3b8"><circle cx="50" cy="20" r="9"/><path d="M47 7h6v26h-6zM37 17h26v6H37z"/><path d="M47 7h6v26h-6z" transform="rotate(45 50 20)"/><path d="M47 7h6v26h-6z" transform="rotate(-45 50 20)"/></g>` + dot(50, 20, 4, "#334155")], ["Propeller", () => line("M50 30V19", "#8fa3b8", 3) + '<ellipse cx="38" cy="18" rx="12" ry="4" fill="#ff7a7a"/><ellipse cx="62" cy="18" rx="12" ry="4" fill="#84cdff"/>'],
  ];
  const EXTRA = [
    ["None", () => ""], ["Cheeks", () => dot(29, 60, 4.5, "#ff7a9c") + dot(71, 60, 4.5, "#ff7a9c")], ["Bolts", () => both((x) => dot(x + (x < 50 ? -11 : 11), 71, 2.5, "#334155") + dot(x + (x < 50 ? -11 : 11), 37, 2.5, "#334155"))],
    ["Headphones", () => line("M17 54q0-34 33-34t33 34", "#334155", 5) + box(10, 46, 12, 20, 5, "#334155") + box(78, 46, 12, 20, 5, "#334155")], ["Bow tie", () => '<path d="M50 84l-14-8v16zM50 84l14-8v16z" fill="#e0483e"/>' + dot(50, 84, 4, "#a92f27")], ["Scarf", () => box(26, 78, 48, 9, 4, "#e0483e") + box(60, 80, 10, 18, 3, "#a92f27")],
  ];
  const PARTS = [["Background", BACK], ["Color", BODY], ["Head", HEAD], ["Eyes", EYES], ["Mouth", MOUTH], ["Top", TOP], ["Extra", EXTRA]];
  const cleanFace = (f) => PARTS.map(([, l], i) => int(f?.[i], 0, l.length - 1));
  const randomFace = () => PARTS.map(([, l]) => Math.floor(Math.random() * l.length));
  /** The picture as an SVG. It's decoration: the name is always next to it. */
  function picture(face, cls = "") {
    const f = cleanFace(face), c = BODY[f[1]];
    return `<svg class="on-pic ${cls}" viewBox="0 0 100 100" aria-hidden="true">${box(0, 0, 100, 100, 24, BACK[f[0]])}${box(38, 74, 24, 14, 4, "#8fa3b8")}<path d="M20 100q2-16 18-16h24q16 0 18 16z" fill="${c}"/>${f[6] === 3 ? "" : TOP[f[5]][1](c)}${HEAD[f[2]][1](c)}${EYES[f[3]][1]()}${MOUTH[f[4]][1]()}${f[6] === 3 ? EXTRA[3][1]() + TOP[f[5]][1](c) : EXTRA[f[6]][1]()}</svg>`;
  }
  const cleanProfile = (p) => ({ n: [int(p?.n?.[0], 0, 19), int(p?.n?.[1], 0, 19)], s: cleanNick(p?.s), f: cleanFace(p?.f) });
  const randomProfile = () => ({ n: [Math.floor(Math.random() * 20), Math.floor(Math.random() * 20)], s: "", f: randomFace() });

  const Profile = { ROBOTS, NAME_MAX, PARTS, tidy, problem, cleanNick, robotName, nameOf, cleanFace, randomFace, picture, cleanProfile, randomProfile };
  if (typeof module === "object" && module.exports) module.exports = Profile; else root.ArcadeProfile = Profile;
})(typeof window !== "undefined" ? window : globalThis);
