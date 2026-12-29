/* ==========================================================================
   Steel Surge — path planner math (used by auto-sketch.js and sheets.js,
   tested by tools/test_features.js). No page code in here.
     drive       where the robot is at each moment, with speeding up, slowing for corners, and stops
     problems    where it would hit the wall, the field, or the partner's robot
     pedro, roadRunner   starter code for the two most-used FTC path libraries
   Inches from the middle of the field: x to the right, y away from the audience.
   Headings in degrees: 0 faces right, 90 faces away from the audience.
   ========================================================================== */
(() => {
  "use strict";
  const SM = typeof module === "object" && module.exports ? require("./sheet-model.js") : window.SheetModel;
  const ROBOT = { w: 18, l: 18, h: 18, v: 40, a: 50, follow: false }, LIMIT = { w: [6, 18], l: [6, 18], h: [4, 18], v: [5, 100], a: [10, 200] };
  const clean = (r) => ({ ...Object.fromEntries(Object.entries(LIMIT).map(([k, [lo, hi]]) => [k, Number.isFinite(+r?.[k]) && +r[k] > 0 ? Math.max(lo, Math.min(hi, Math.round(+r[k] * 10) / 10)) : ROBOT[k]])), follow: !!r?.follow });
  const DT = 0.05, rad = Math.PI / 180, turnTo = (a, b) => ((b - a + 540) % 360) - 180;

  /** { t, len, at(seconds) → { x, y, h, stop, done } } for a route. The robot starts and stops smoothly, and slows down for sharp corners. */
  function drive(route, robot) {
    const R = clean(robot), P = route.pts; if (!P.length) return null;
    // 1 in. steps along the path, each with the fastest speed allowed there
    const S = [{ x: P[0][0], y: P[0][1], v: 0, i: 0 }]; let len = 0;
    for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.01) { if (b[2]) { S[S.length - 1].v = 0; S[S.length - 1].i = i; } continue; } len += d; const n = Math.max(1, Math.ceil(d)); for (let k = 1; k <= n; k++) S.push({ x: a[0] + ((b[0] - a[0]) * k) / n, y: a[1] + ((b[1] - a[1]) * k) / n, v: R.v, i: k === n ? i : -1 }); }
    const dir = (k) => Math.atan2(S[k].y - S[k - 1].y, S[k].x - S[k - 1].x) / rad;
    for (let k = 1; k < S.length - 1; k++) if (S[k].i >= 0) S[k].v = P[S[k].i][2] ? 0 : R.v * Math.max(0.12, Math.cos(Math.min(90, Math.abs(turnTo(dir(k), dir(k + 1)))) * rad));
    S[S.length - 1].v = 0;
    const gap = (k) => Math.hypot(S[k].x - S[k - 1].x, S[k].y - S[k - 1].y);
    for (let k = 1; k < S.length; k++) S[k].v = Math.min(S[k].v, Math.sqrt(S[k - 1].v ** 2 + 2 * R.a * gap(k))); for (let k = S.length - 2; k >= 0; k--) S[k].v = Math.min(S[k].v, Math.sqrt(S[k + 1].v ** 2 + 2 * R.a * gap(k + 1)));
    let t = 0; const T = [], wait = (i) => (i >= 0 && P[i][2] ? Math.max(0, +P[i][3] || 0) : 0);
    S.forEach((s, k) => { if (k) t += (2 * gap(k)) / Math.max(0.5, S[k - 1].v + s.v); const w = wait(s.i); T.push({ t, w, h: R.follow && S.length > 1 ? dir(Math.max(1, k)) : route.h }); t += w; });
    const at = (q) => {
      let lo = 0, hi = S.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m].t <= q) lo = m; else hi = m - 1; } const s = S[lo], z = T[lo], n = S[lo + 1], stop = s.i >= 0 ? P[s.i][2] || "" : "";
      if (!n || q < z.t + z.w) return { x: s.x, y: s.y, h: z.h, stop, done: !n && q >= z.t + z.w }; const f = Math.min(1, (q - z.t - z.w) / Math.max(1e-6, T[lo + 1].t - z.t - z.w)); return { x: s.x + (n.x - s.x) * f, y: s.y + (n.y - s.y) * f, h: z.h + turnTo(z.h, T[lo + 1].h) * f, stop: "", done: false };
    };
    return { t, len, at };
  }

  /* ---------------- What it would hit ---------------- */
  const maps = new Map();
  /** A season's solid squares: { parts, at(col, row) → [part, height] or null }. */
  function field(data) {
    if (!data?.map) return null; if (maps.has(data)) return maps.get(data);
    const g = []; for (const s of data.map.split(" ")) { const m = /^(\d*)(?:\.|([A-Z])([0-9a-z]))$/.exec(s); if (!m) continue; const v = m[2] ? [data.parts[m[2].charCodeAt(0) - 65], parseInt(m[3], 36)] : null; for (let i = 0; i < (+m[1] || 1); i++) g.push(v); }
    const f = { parts: data.parts, at: (c, r) => (c < 0 || r < 0 || c > 75 || r > 75 ? null : g[r * 76 + c]) }; maps.set(data, f); return f;
  }
  const corners = (p, w, l) => { const c = Math.cos(p.h * rad), s = Math.sin(p.h * rad); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [p.x + (a * l * c) / 2 - (b * w * s) / 2, p.y + (a * l * s) / 2 + (b * w * c) / 2]); };
  /** Do two turned rectangles overlap? */
  function touch(A, B) { for (const Q of [A, B]) for (let i = 0; i < 2; i++) { const nx = Q[i + 1][1] - Q[i][1], ny = Q[i][0] - Q[i + 1][0], on = (q) => q.map(([x, y]) => x * nx + y * ny), a = on(A), b = on(B); if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false; } return true; }
  /** The part of the field a robot is touching, as [part, how high its bottom is], or null. Half an inch of grace on each side, because the map is made of 2 in. squares. */
  function bump(p, R, F) {
    if (!F) return null; const w = R.w / 2 - 0.5, l = R.l / 2 - 0.5, far = Math.hypot(w, l), c = Math.cos(p.h * rad), s = Math.sin(p.h * rad), c0 = Math.floor((p.x - far + 76) / 2), c1 = Math.floor((p.x + far + 76) / 2), r0 = Math.floor((76 - p.y - far) / 2), r1 = Math.floor((76 - p.y + far) / 2);
    for (let r = r0; r <= r1; r++) for (let k = c0; k <= c1; k++) { const q = F.at(k, r); if (!q || q[1] >= R.h) continue; const x = k * 2 - 75 - p.x, y = 75 - r * 2 - p.y; if (Math.abs(x * c + y * s) < l && Math.abs(-x * s + y * c) < w) return q; } return null;
  }
  /** What goes wrong and when: [{ kind: "wall" | "field" | "partner" | "start" | "late", what, up, t, x, y }] (up: how high the thing's bottom is). solids: window.FIELD_SOLIDS[year]. partner: another route. */
  function problems(route, robot, { solids = null, partner = null, limit = 30 } = {}) {
    const R = clean(robot), D = drive(route, R); if (!D) return []; const F = field(solids), Q = partner?.pts?.length ? drive(partner, { ...R, w: 18, l: 18 }) : null, out = [], was = {};
    const add = (kind, what, t, p, up = 0) => out.push({ kind, what, up, t: Math.round(t * 10) / 10, x: p.x, y: p.y });
    for (let t = 0; t <= Math.max(D.t, Q ? Math.min(Q.t, limit) : 0) + DT / 2; t += DT) {
      const p = D.at(t), box = corners(p, R.w, R.l), now = {};
      now.wall = box.some(([x, y]) => Math.abs(x) > 72.6 || Math.abs(y) > 72.6) ? "the wall" : ""; const hit = bump(p, R, F); now.field = hit?.[0] || ""; if (Q && t <= limit) now.partner = touch(box, corners(Q.at(t), 18, 18)) ? "your partner" : "";
      for (const k of Object.keys(now)) { if (now[k] && now[k] !== was[k]) add(t === 0 && k !== "wall" ? "start" : k, now[k], t, p, k === "field" ? hit[1] : 0); was[k] = now[k]; }
      if (out.length > 11) break;
    }
    if (D.t > limit) add("late", "", D.t, D.at(limit)); return out;
  }

  /* ---------------- Starter code ---------------- */
  const n1 = (v) => String(Math.round(v * 10) / 10 + 0), label = (k) => SM.STOPS[k].label.toLowerCase(), face = (a, b) => ((Math.atan2(b[1] - a[1], b[0] - a[0]) / rad) + 360) % 360;
  /** Road Runner 1.0. */
  function roadRunner(route, { follow = false } = {}) {
    const p = route.pts; if (p.length < 2) return ""; if (!follow) return SM.toRoadRunner(route);
    const out = [`Action auto = drive.actionBuilder(new Pose2d(${n1(p[0][0])}, ${n1(p[0][1])}, Math.toRadians(${n1(face(p[0], p[1]))})))`], stop = (q) => { if (q[2]) out.push(q[3] ? `        .waitSeconds(${n1(q[3])}) // ${label(q[2])}` : `        // ${label(q[2])} here`); };
    stop(p[0]); p.slice(1).forEach((q, i) => { out.push(`        .strafeToLinearHeading(new Vector2d(${n1(q[0])}, ${n1(q[1])}), Math.toRadians(${n1(face(p[i], q))}))`); stop(q); }); out.push("        .build();"); return out.join("\n");
  }
  /** A whole autonomous for Pedro Pathing 3 with its Ivy commands. Pedro measures from the corner on the audience's left, so 72 is added to x and y. */
  function pedro(route, { follow = false, name = "PlannedAuto" } = {}) {
    const P = route.pts.filter((q, i, l) => !i || q[2] || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.4); if (P.length < 2) return "";
    const cls = (String(name).replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("") || "PlannedAuto").replace(/^(\d)/, "Auto$1"), hd = (i) => (follow ? face(P[Math.max(0, i - 1)], P[Math.max(1, i)]) : route.h);
    // One path from each stop to the next
    const legs = [], used = {}; let from = 0; P.forEach((q, i) => { if (i && (q[2] || i === P.length - 1)) { let base = q[2] ? { S: "toScore", P: "toPickup", W: "toWait", E: "toPark" }[q[2]] : "toEnd"; used[base] = (used[base] || 0) + 1; legs.push({ from, to: i, name: used[base] > 1 ? `${base}${used[base]}` : base }); from = i; } });
    const pose = P.map((q, i) => `    private final Pose p${i} = poses.of(${n1(q[0] + 72)}, ${n1(q[1] + 72)}, ${n1(hd(i))});${i ? q[2] ? ` // ${label(q[2])}` : "" : " // start"}`), wait = (q) => (q[2] && q[3] ? [`                waitMs(${Math.round(q[3] * 1000)}) /* ${label(q[2])}: put your robot's own commands here */`] : []);
    const lines = (l) => Array.from({ length: l.to - l.from }, (_, k) => `line(p${l.from + k}, p${l.from + k + 1})`), steps = [...wait(P[0]), ...legs.flatMap((l) => [`                follow(follower, ${l.name}())`, ...wait(P[l.to])])];
    return `import com.pedropathing.api.PoseFactory;
import com.pedropathing.ivy.Command;
import com.pedropathing.ivy.Scheduler;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.eventloop.opmode.Autonomous;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import static com.pedropathing.api.Paths.*;
import static com.pedropathing.ivy.Scheduler.schedule;
import static com.pedropathing.ivy.commands.Commands.*;
import static com.pedropathing.ivy.groups.Groups.sequential;
import static com.pedropathing.ivy.pedro.PedroCommands.follow;
// Android Studio adds the imports for Follower and your Constants class (Alt+Enter)

@Autonomous(name = "${String(name).replace(/["\\\n\r]/g, "").slice(0, 40)}")
public class ${cls} extends OpMode {
    private Follower follower;
    private final PoseFactory poses = PoseFactory.degrees();
${pose.join("\n")}

${legs.map((l) => { const s = lines(l), end = follow ? ".tangent()" : `.constant(p${l.from})`; return `    private Path ${l.name}() {\n        return ${s.length > 1 ? `path(\n                ${s.join(",\n                ")})` : s[0]}${end};\n    }`; }).join("\n\n")}

    private Command autoRoutine() {
        return sequential(
${steps.join(",\n")});
    }

    @Override
    public void init() {
        Scheduler.reset();
        follower = Constants.create(hardwareMap);
        follower.setPose(p0);
        follower.update();
    }

    @Override
    public void start() {
        schedule(autoRoutine());
    }

    @Override
    public void loop() {
        follower.update();
        Scheduler.execute();
    }
}`;
  }
  const PathModel = { ROBOT, LIMIT, clean, drive, field, bump, corners, touch, problems, roadRunner, pedro };
  if (typeof module === "object" && module.exports) module.exports = PathModel; else window.PathModel = PathModel;
})();
