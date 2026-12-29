/* ==========================================================================
   Steel Surge — Robot calculator math (used by robot-calc.js, tested by tools/test_features.js)
   No page code here: just numbers in, numbers out. Everything inside is SI
   (metres, kilograms, newtons, N·m, seconds); the page converts inches, mm and pounds.
     MOTORS          motor specs from goBILDA's and REV's own product pages
     gearRatio()     overall reduction from gear stages
     drivetrain()    wheel speed, top speed, pushing force, time to cross the field
     encoder()       ticks per inch/mm of travel or per degree of an arm
     mecanum()       wheel powers for drive / strafe / turn, and the reverse
     arm(), lift()   torque needed vs. what the motor has
     servo()         whether a servo can hold and move a claw or arm
     power()         current and battery use of the whole robot
     belt(), gearGap()  how far apart to put the shafts
     profile(), autoTime()  time for one move, and for a whole autonomous
     find()          motors and gearing that meet a goal
     shooter()       flywheel speed needed to score from a distance, spin-up and recovery time
   ========================================================================== */
(function (root) {
  "use strict";
  const G = 9.80665, KGCM = 0.0980665; // kg·cm → N·m

  /* Motor specs at 12 V, copied from the makers' pages (checked November 2026):
       goBILDA 5203 Yellow Jacket: gobilda.com product pages ("Specs" table on each ratio's page)
       REV HD Hex, Core Hex, 40:1 spur: revrobotics.com/rev-41-1291, rev-41-1300, rev-41-1301
       REV HD Hex + UltraPlanetary: docs.revrobotics.com HD Hex page (its table of combinations)
     cpr = encoder counts per OUTPUT shaft revolution, as the FTC SDK counts them.
     For REV gearboxes the page gives 28 counts per motor turn, so cpr = 28 × the actual ratio. */
  const gb = (ratio, rpm, kgcm, cpr) => ({ id: `gb-${rpm}`, brand: "goBILDA", name: `Yellow Jacket ${ratio}:1 (${rpm} RPM)`, ratio, rpm, stallNm: kgcm * KGCM, stallA: 9.2, freeA: 0.25, cpr });
  const MOTORS = [
    gb(1, 6000, 1.47, 28), gb(3.7, 1620, 5.4, 103.8), gb(5.2, 1150, 7.9, 145.1), gb(13.7, 435, 18.7, 384.5),
    gb(19.2, 312, 24.3, 537.7), gb(26.9, 223, 38.0, 751.8), gb(50.9, 117, 68.4, 1425.1), gb(71.2, 84, 93.6, 1993.6),
    gb(99.5, 60, 133.2, 2786.2), gb(139, 43, 185, 3895.9), gb(188, 30, 250, 5281.1),
    { id: "rev-hd", brand: "REV", name: "HD Hex, no gearbox (6000 RPM)", ratio: 1, rpm: 6000, stallNm: 0.105, stallA: 8.5, freeA: 0.4, cpr: 28 },
    { id: "rev-up5", brand: "REV", name: "HD Hex + UltraPlanetary 5:1 (5.23:1, 1147 RPM)", ratio: 5.23, rpm: 1147, stallNm: 0.55, stallA: 8.5, freeA: 0.4, cpr: 28 * 5.23 },
    { id: "rev-up20", brand: "REV", name: "HD Hex + UltraPlanetary 20:1 (18.9:1, 317 RPM)", ratio: 18.9, rpm: 317, stallNm: 1.98, stallA: 8.5, freeA: 0.4, cpr: 28 * 18.9 },
    { id: "rev-up60", brand: "REV", name: "HD Hex + UltraPlanetary 60:1 (54.8:1, 109.5 RPM)", ratio: 54.8, rpm: 109.5, stallNm: 5.75, stallA: 8.5, freeA: 0.4, cpr: 28 * 54.8 },
    { id: "rev-spur40", brand: "REV", name: "HD Hex + 40:1 spur gearbox (150 RPM)", ratio: 40, rpm: 150, stallNm: 4.2, stallA: 8.5, freeA: 0.4, cpr: 28 * 40 },
    { id: "rev-core", brand: "REV", name: "Core Hex (72:1, 125 RPM)", ratio: 72, rpm: 125, stallNm: 3.2, stallA: 4.4, freeA: null, cpr: 288 },
  ];
  const motor = (id) => MOTORS.find((m) => m.id === id) || null;

  /** Overall reduction from gear (or belt/sprocket) stages: [{ driver, driven }] in teeth.
      Above 1 = slower and stronger at the output. Bad or empty stages count as 1:1. */
  const gearRatio = (stages = []) => stages.reduce((r, s) => (s && s.driver > 0 && s.driven > 0 ? r * (s.driven / s.driver) : r), 1);

  /* Losses: real drivetrains don't reach free speed or full stall force. These are the usual
     FTC rules of thumb, shown on the page so nobody mistakes them for measurements. */
  const EFF = 0.85, SPEED_LOSS = 0.8;

  /** Drivetrain: motor, extra reduction after the motor, wheel diameter (m), number of drive motors,
      robot mass (kg) and wheel grip (mu: about 1.0 for grippy traction wheels, 0.7 for mecanum). */
  function drivetrain({ m, ext = 1, wheelD, motors = 4, mass = 14, mu = 0.7 }) {
    if (!m || !(wheelD > 0) || !(ext > 0)) return null;
    const wheelRpm = m.rpm / ext, r = wheelD / 2;
    const free = (wheelRpm / 60) * Math.PI * wheelD;           // m/s, no load
    const top = free * SPEED_LOSS;                              // m/s, what robots usually reach
    const motorForce = (motors * m.stallNm * ext * EFF) / r;    // N at the wheels, motors stalled
    const grip = mu * mass * G;                                 // N before the wheels slip
    const push = Math.min(motorForce, grip);
    const cross = (d) => timeTo(d, { top, force: motorForce, grip, mass });
    return { ratio: m.ratio * ext, wheelRpm, free, top, motorForce, grip, push, slips: motorForce > grip, stallA: motors * m.stallA, tile: cross(0.6096), twoTiles: cross(1.2192), field: cross(3.6576) };
  }
  /** Time (s) to cover distance d from a standstill: force falls off linearly with speed, as a DC
      motor's does, and is capped by grip. Small steps; stops at 30 s for robots that can't move. */
  function timeTo(d, { top, force, grip, mass }) {
    if (!(top > 0) || !(force > 0) || !(mass > 0)) return Infinity;
    let v = 0, x = 0, t = 0; const dt = 0.001;
    while (x < d && t < 30) { const f = Math.min(force * Math.max(0, 1 - v / top), grip); v += (f / mass) * dt; x += v * dt; t += dt; }
    return x >= d ? t : Infinity;
  }

  /** Encoder ticks. With a wheel (or spool) diameter: ticks per metre of travel.
      Always: ticks per output revolution and per degree. */
  function encoder({ cpr, ext = 1, wheelD = 0 }) {
    if (!(cpr > 0) || !(ext > 0)) return null;
    const perRev = cpr * ext;
    return { perRev, perDeg: perRev / 360, perM: wheelD > 0 ? perRev / (Math.PI * wheelD) : null };
  }

  /** Mecanum wheel powers. drive = forward, strafe = right, turn = clockwise, each -1..1.
      Scaled so no wheel goes past 1 (the same as the common FTC sample code). Rollers make an X
      when seen from above. */
  function mecanum(drive, strafe, turn) {
    const raw = { fl: drive + strafe + turn, fr: drive - strafe - turn, bl: drive - strafe + turn, br: drive + strafe - turn };
    const k = Math.max(1, ...Object.values(raw).map(Math.abs));
    const out = {}; for (const w in raw) out[w] = raw[w] / k + 0; // + 0 turns -0 into 0
    return out;
  }
  /** The reverse: given the four wheel powers, how the robot moves (same units as mecanum()'s inputs). */
  const mecanumMotion = ({ fl, fr, bl, br }) => ({ drive: (fl + fr + bl + br) / 4, strafe: (fl - fr - bl + br) / 4, turn: (fl - fr + bl - br) / 4 });
  /** Field-centric driving: turns a stick push meant for the field into one for the robot.
      heading = the robot's yaw in degrees, counter-clockwise positive (as the FTC IMU reports it). */
  function fieldCentric(drive, strafe, heading) {
    const a = (-heading * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), z = (v) => (Math.abs(v) < 1e-12 ? 0 : v);
    return { drive: z(strafe * s + drive * c), strafe: z(strafe * c - drive * s) };
  }

  /** How hard a motor works at a given output torque: share of stall, current, and speed under that load. */
  function load(m, motors, ext, need) {
    const have = motors * m.stallNm * ext * EFF, share = need / have;
    const rpm = (m.rpm / ext) * Math.max(0, 1 - share);
    const amps = share >= 1 ? m.stallA : (m.freeA ?? 0) + (m.stallA - (m.freeA ?? 0)) * share;
    const verdict = share >= 1 ? "stall" : share > 0.6 ? "hard" : share > 0.3 ? "ok" : "easy";
    return { need, have, share, rpm, amps, verdict };
  }
  /** Arm held straight out (the worst case): load (kg) at length (m), plus the arm's own mass,
      which acts at about half its length. */
  function arm({ m, ext = 1, motors = 1, length, loadKg = 0, armKg = 0, angle = 0 }) {
    if (!m || !(length > 0) || !(ext > 0)) return null;
    const flat = G * (loadKg * length + armKg * length / 2);       // straight out: the most it ever needs
    const need = flat * Math.abs(Math.cos((angle * Math.PI) / 180)); // at the angle asked about (0 = straight out)
    const res = load(m, motors, ext, need);
    // kG: motor power that just holds the arm straight out. Power ≈ share of stall torque at standstill.
    return { ...res, flat, kG: flat / (motors * m.stallNm * ext * EFF), sec90: res.rpm > 0 ? 0.25 / (res.rpm / 60) : Infinity };
  }
  /** Lift on a spool or pulley: lifts mass (kg) straight up; diameter (m) of the spool. */
  function lift({ m, ext = 1, motors = 1, spoolD, massKg = 0 }) {
    if (!m || !(spoolD > 0) || !(ext > 0)) return null;
    const need = massKg * G * (spoolD / 2);
    const res = load(m, motors, ext, need);
    return { ...res, speed: (res.rpm / 60) * Math.PI * spoolD };
  }

  /** Exit speed (m/s) a launched piece needs to pass through a target dist (m) away and rise (m)
      above the launch point, fired at angle (degrees above level). No air drag. null if that angle
      can't reach it (aiming below the target, or straight up). */
  function launchSpeed(dist, rise, angle) {
    const a = (angle * Math.PI) / 180, c = Math.cos(a), drop = dist * Math.tan(a) - rise;
    if (!(dist > 0) || !(c > 1e-6) || !(drop > 0)) return null;
    return Math.sqrt((G * dist * dist) / (2 * c * c * drop));
  }
  /* How much of the wheel's surface speed the piece leaves with (FTC and FRC rules of thumb):
     one wheel against a fixed hood rolls the piece, so it leaves at about half; two wheels
     spinning against each other pass on most of their speed. */
  const SLIP = { hood: 0.5, double: 0.9 };
  /** Flywheel shooter. m: motor, ext: gearing after the motor (below 1 = geared up for speed),
      wheelD (m), motors on the wheel, wheelKg: everything that spins (wheels, added flywheel mass),
      pieceKg, type "hood" or "double", angle (°), dist (m) to the goal, rise (m) from launch to goal. */
  function shooter({ m, ext = 1, motors = 1, wheelD, wheelKg = 0.2, pieceKg = 0.07, type = "hood", angle = 45, dist, rise = 0 }) {
    if (!m || !(wheelD > 0) || !(ext > 0)) return null;
    const r = wheelD / 2, slip = SLIP[type] || SLIP.hood;
    const freeRpm = m.rpm / ext, w0 = (freeRpm / 60) * 2 * Math.PI;       // wheel speed with no load, rad/s
    const exit = launchSpeed(dist, rise, angle);
    const needRpm = exit == null ? null : (exit / slip / (Math.PI * wheelD)) * 60;
    const share = needRpm == null ? null : needRpm / freeRpm;               // of free speed: keep under ~0.85 so the PID has headroom
    // Spin-up: torque falls off linearly with speed, so speed rises as w0 (1 - e^(-t/tau)).
    const I = 0.5 * Math.max(wheelKg, 0.01) * r * r;                        // solid wheel; real wheels sit a little higher
    const stall = motors * m.stallNm * ext * EFF;                           // N·m at the wheel
    const tau = (I * w0) / stall;
    const timeTo = (p) => (p > 0 && p < 1 ? -tau * Math.log(1 - p) : Infinity);
    let spinUp = Infinity, drop = null, recover = Infinity;
    if (share != null && share < 1) {
      spinUp = timeTo(share);
      // One shot takes the piece's energy out of the wheel (with the same slip losses).
      const w = share * w0, eWheel = 0.5 * I * w * w, ePiece = (0.5 * pieceKg * exit * exit) / slip;
      const after = eWheel > ePiece ? Math.sqrt(1 - ePiece / eWheel) : 0;    // fraction of speed left
      drop = 1 - after;
      recover = after > 0 ? tau * Math.log((1 - share * after) / (1 - share)) : spinUp;
    }
    const ticksPerSec = needRpm == null ? null : (needRpm * ext / 60) * m.cpr; // what DcMotorEx.setVelocity() wants (motor encoder)
    return { freeRpm, freeSurface: (freeRpm / 60) * Math.PI * wheelD, exit, needRpm, share, ticksPerSec, spinUp, drop, recover, tau, slip };
  }

  /* goBILDA 2000 series dual mode servos, from the makers' spec tables (checked December 2026).
     Each voltage: [stall torque kg·cm, seconds per 60°, stall amps]. A Control or Expansion Hub
     supplies about 5 V, so the 4.8 V row is what a hub-powered servo really does. */
  const SERVOS = [
    { id: "gb-torque", name: "goBILDA 2000 Torque (25-2)", range: 300, at: { hub: [17.2, 0.25, 2], v6: [21.6, 0.2, 2.5], v74: [25.2, 0.17, 3] } },
    { id: "gb-speed", name: "goBILDA 2000 Speed (25-3)", range: 300, at: { hub: [7.9, 0.11, 2], v6: [9.3, 0.09, 2.5], v74: [10.8, 0.07, 3] } },
    { id: "gb-super", name: "goBILDA 2000 Super Speed (25-4)", range: 300, at: { hub: [4.0, 0.055, 2], v6: [4.7, 0.043, 2.5], v74: [5.4, 0.035, 3] } },
  ];
  /** A servo turning a claw, wrist or arm that sticks straight out (the worst case).
      s: { kgcm, sec60, stallA, range }, ext: reduction after the servo, turn: degrees the arm has to move. */
  function servo({ s, ext = 1, count = 1, length, loadKg = 0, armKg = 0, turn = 90 }) {
    if (!s || !(s.kgcm > 0) || !(s.sec60 > 0) || !(length > 0) || !(ext > 0) || !(count > 0)) return null;
    const need = G * (loadKg * length + (armKg * length) / 2), have = count * s.kgcm * KGCM * ext, share = need / have;
    const reach = s.range / ext, sec = share < 1 ? ((s.sec60 / 60) * turn * ext) / (1 - share) : Infinity;
    return { need, have, share, reach, enough: reach >= turn, sec, step: (turn * ext) / s.range, amps: count * s.stallA * Math.min(1, share),
      verdict: share >= 1 ? "stall" : share > 0.5 ? "hard" : share > 0.25 ? "ok" : "easy" };
  }

  /** The whole robot's current. rows: [{ m, n: motors, load: 0-1 of stall torque, on: 0-1 share of the match }].
      mAh is what one 2:30 match takes; `matches` is how many a battery lasts using 80% of it. */
  function power(rows, { mah = 3000, fuse = 20, extraA = 1 } = {}) {
    const each = rows.map((r) => { const free = r.m.freeA ?? 0, amps = r.n * (free + (r.m.stallA - free) * Math.min(1, Math.max(0, r.load))); return { amps, stall: r.n * r.m.stallA, mah: (amps * r.on * 150) / 3.6 }; });
    const sum = (k) => each.reduce((t, x) => t + x[k], 0), use = sum("mah") + (extraA * 150) / 3.6;
    return { each, amps: sum("amps") + extraA, stall: sum("stall") + extraA, avg: (use * 3.6) / 150, mah: use, matches: use > 0 ? (mah * 0.8) / use : Infinity, over: (sum("amps") + extraA) / fuse };
  }

  /** Belt or chain around two wheels. pitch in m, a and b in teeth, n = teeth on the belt (links of chain).
      Returns the distance between the shafts, or null when the belt is too short to go around. */
  function belt({ pitch, a, b, n }) {
    if (!(pitch > 0) || !(a > 0) || !(b > 0) || !(n > 0)) return null;
    const B = pitch * n - (pitch * (a + b)) / 2, K = (pitch * (b - a)) ** 2 / (4 * Math.PI ** 2), d = B * B - 8 * K; if (B <= 0 || d < 0) return null;
    const c = (B + Math.sqrt(d)) / 4, ra = (pitch * a) / (2 * Math.PI), rb = (pitch * b) / (2 * Math.PI); if (c <= ra + rb) return null; // the two pulleys would touch
    const wrap = Math.PI - 2 * Math.asin(Math.abs(rb - ra) / c), small = Math.min(a, b);
    return { c, wrap: (wrap * 180) / Math.PI, mesh: (small * wrap) / (2 * Math.PI) };
  }
  /** Belt teeth (not rounded) for shafts a distance c apart. */
  const beltTeeth = ({ pitch, a, b, c }) => (2 * c + (pitch * (a + b)) / 2 + (pitch * (b - a)) ** 2 / (4 * Math.PI ** 2 * c)) / pitch;
  /** Gears that mesh: module in m (32 DP = 0.79375 mm). */
  const gearGap = (mod, a, b) => (mod * (a + b)) / 2;

  /** A move that speeds up, cruises and slows down again. Works for metres or degrees. */
  function profile(d, vmax, amax) {
    d = Math.abs(d); if (!(vmax > 0) || !(amax > 0)) return { t: Infinity, peak: 0 }; if (!d) return { t: 0, peak: 0 };
    const ramp = (vmax * vmax) / amax; // distance spent speeding up and slowing down
    return ramp >= d ? { t: 2 * Math.sqrt(d / amax), peak: Math.sqrt(d * amax) } : { t: d / vmax + vmax / amax, peak: vmax };
  }
  /** A whole autonomous. rows: [{ type: "drive" | "turn" | "wait", v }], v in metres, degrees or seconds. */
  function autoTime(rows, { v, a, w, wa, settle = 0 }) {
    let at = 0; const steps = rows.map((r) => { const t = r.type === "wait" ? Math.max(0, r.v) : r.v ? (r.type === "turn" ? profile(r.v, w, wa) : profile(r.v, v, a)).t + settle : 0, s = { from: at, t }; at += t; return s; });
    return { steps, total: at };
  }

  /* Gearing to try after the motor, as [motor side, output side] in teeth */
  const PAIRS = [[60, 20], [40, 20], [30, 20], [20, 20], [20, 30], [20, 40], [20, 60], [20, 80], [20, 100]];
  /** Motors and gearing for a goal, best first.
      drive: { speed (m/s), wheelD, motors, mass, mu }   arm: { length, loadKg, armKg, motors, deg, sec }
      lift: { spoolD, massKg, motors, height, sec } */
  function find(kind, g, brand) {
    const out = [];
    for (const m of MOTORS) if (!brand || m.brand === brand) for (const [a, b] of PAIRS) {
      const ext = b / a, x = { m, stages: a === b ? [] : [{ driver: a, driven: b }], ext, plain: a === b }, fuss = x.plain ? 0 : 0.12 + 0.05 * Math.abs(Math.log2(ext)); // fewer parts is better
      if (kind === "drive") {
        if (m.ratio < 3 || m.ratio > 60) continue; // bare motors and very slow ones don't belong on wheels
        const r = drivetrain({ m, ext, ...g }); if (!r) continue;
        const off = Math.abs(r.top - g.speed) / g.speed; if (off > 0.2) continue;
        out.push({ ...x, r, ok: r.slips, cost: off + (r.slips ? 0 : 0.5) + fuss });
      } else {
        if (ext < 1 || (m.ratio === 1 && x.plain)) continue; // gearing up a slow motor makes no sense here
        const r = kind === "arm" ? arm({ m, ext, ...g, angle: 0 }) : lift({ m, ext, ...g }); if (!r || r.share >= 0.6) continue;
        const sec = kind === "arm" ? (r.sec90 * g.deg) / 90 : g.height / r.speed, late = Math.max(0, sec / g.sec - 1);
        out.push({ ...x, r, sec, ok: !late && r.share <= 0.5, cost: late * 3 + r.share + fuss + Math.max(0, 0.4 - sec / g.sec) * 0.3 });
      }
    }
    out.sort((p, q) => q.ok - p.ok || p.cost - q.cost);
    const seen = {}; return out.filter((o) => (seen[o.m.id] = (seen[o.m.id] || 0) + 1) <= 1).slice(0, 6); // one gearing per motor keeps the list short
  }

  const RobotMath = { SERVOS, servo, power, belt, beltTeeth, gearGap, profile, autoTime, find, PAIRS, G, KGCM, EFF, SPEED_LOSS, MOTORS, motor, gearRatio, drivetrain, timeTo, encoder, mecanum, mecanumMotion, fieldCentric, arm, lift, launchSpeed, shooter };
  if (typeof module === "object" && module.exports) module.exports = RobotMath; else root.RobotMath = RobotMath;
})(typeof window !== "undefined" ? window : globalThis);
