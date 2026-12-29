/* ==========================================================================
   Steel Surge — More robot calculators (used by robot-calc.js, Match tools page)
   Motor finder, servo check, battery and current, belt/chain/gear spacing, and
   an autonomous timer. Each tool is { name, defaults, form(), out(), fine } and may
   have rows (a list the team edits). The math lives in robot-math.js.
   ========================================================================== */
window.RobotTools = (x) => {
  "use strict";
  const { S, RM, esc, f, field, gearing, motorPicker, motorOf, seg, stat, code, len, speed, secs, ratioText, IN, LB } = x;
  const num = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e6;
  const pick = (label, key, opts, cur) => `<label class="rc-f"><span>${label}</span><select class="input select" data-pick="${key}">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  const gauge = (tone, pct, title, text, marks = [30, 60]) => `<div class="rc-gauge rc-${tone}"><div class="rc-gauge-bar"><i style="width:${Math.min(100, Math.round(pct))}%"></i>${marks.map((m) => `<span style="left:${m}%"></span>`).join("")}</div><p><b>${title}</b> ${text}</p></div>`;
  const del = (key, i, what) => `<button type="button" class="rc-x" data-delrow="${key}" data-i="${i}" aria-label="Remove ${esc(what)}">×</button>`;
  const allMotors = () => RM.MOTORS.map((m) => [m.id, `${m.brand} ${m.name}`]);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  /* ---------------- Find a motor ---------------- */
  const FIND = {
    drive: () => field("Top speed you want", "find.speed", "speed", { hint: "Most FTC robots: 1.2 to 2 m/s (4 to 6.5 ft/s)" }) + field("Wheel diameter", "find.wheelD", "len") + field("Drive motors", "find.dm", "n", { min: 1, max: 8 }) + field("Robot weight", "find.mass", "mass", { hint: "With battery" }) + `<div class="rc-f"><span>Wheels</span>${seg("find.wheel", [["mecanum", "Mecanum"], ["traction", "Traction"]])}</div>`,
    arm: () => field("Arm length", "find.length", "len", { hint: "Pivot to the load" }) + field("Load at the end", "find.loadKg", "mass", { hint: "Claw plus game pieces" }) + field("Arm's own weight", "find.armKg", "mass") + field("Motors on it", "find.am", "n", { min: 1, max: 4 }) + field("How far it swings", "find.deg", "deg", { min: 1 }) + field("In how many seconds", "find.sec", "n"),
    lift: () => field("Weight lifted", "find.massKg", "mass", { hint: "Slides, claw and pieces" }) + field("How high", "find.height", "len") + field("In how many seconds", "find.sec", "n") + field("Spool diameter", "find.spoolD", "len") + field("Motors on it", "find.am", "n", { min: 1, max: 4 }),
  };
  function findOut() {
    const F = S.find, brand = F.brand === "any" ? "" : F.brand, drive = F.kind === "drive";
    const g = drive ? { speed: F.speed, wheelD: F.wheelD, motors: F.dm, mass: F.mass, mu: F.wheel === "traction" ? 1 : 0.7 } : F.kind === "arm" ? { length: F.length, loadKg: F.loadKg, armKg: F.armKg, motors: F.am, deg: F.deg, sec: F.sec } : { spoolD: F.spoolD, massKg: F.massKg, height: F.height, motors: F.am, sec: F.sec };
    if (Object.entries(g).some(([k, v]) => !(v > 0) && k !== "armKg" && k !== "loadKg")) return `<p class="muted">Fill in every box with a number above zero.</p>`;
    const list = RM.find(F.kind, g, brand); x.found = list;
    if (!list.length) return `<div class="rc-gauge rc-danger"><p><b>Nothing fits.</b> ${drive ? "No motor in the list gets near that speed with these wheels. Try a different speed or wheel size." : "No motor in the list can hold that load safely. Try a lighter load, a shorter arm or smaller spool, or a second motor."}</p></div>`;
    const b = list[0], how = (o) => (o.plain ? "Straight on the motor" : `${o.stages[0].driver} to ${o.stages[0].driven} teeth (${ratioText(o.ext)})`);
    const say = drive ? `It would drive at about ${speed(b.r.top)}${b.r.slips ? ", with enough torque to spin the wheels before the motors stall." : ", but a pushing match could stall the motors."}`
      : `It would ${F.kind === "arm" ? `swing ${f(F.deg, 0)}°` : `lift ${len(F.height)}`} in about ${secs(b.sec)}, using ${Math.round(b.r.share * 100)}% of the torque.${b.ok ? "" : " That's slower than you asked for, but it's the closest safe choice."}`;
    return `<p class="rc-note rc-first"><b>Try this first: ${esc(b.m.brand)} ${esc(b.m.name)}${b.plain ? ", with no extra gears" : `, geared ${b.stages[0].driver} to ${b.stages[0].driven} teeth`}.</b> ${say}</p>
      <div class="rc-table-wrap" tabindex="0" role="region" aria-label="Motors that fit"><table class="rc-table"><thead><tr><th scope="col">Motor</th><th scope="col">Gearing after it</th>${drive ? `<th scope="col">Top speed</th><th scope="col">Across the field</th><th scope="col">Pushing</th>` : `<th scope="col">Time</th><th scope="col">Torque used</th><th scope="col">Current</th>`}<th scope="col"><span class="sr-only">Open it</span></th></tr></thead><tbody>
      ${list.map((o, i) => `<tr class="${i ? "" : "best"}"><th scope="row">${esc(o.m.brand)} ${esc(o.m.name)}</th><td>${how(o)}</td>${drive ? `<td>${speed(o.r.top)}</td><td>${secs(o.r.field)}</td><td>${o.r.slips ? "Good" : '<span class="rc-tag warn">can stall</span>'}</td>` : `<td>${secs(o.sec)}${o.sec > F.sec * 1.001 ? ' <span class="rc-tag warn">slow</span>' : ""}</td><td>${Math.round(o.r.share * 100)}%</td><td>${f(o.r.amps, 1)} A</td>`}<td><button type="button" class="btn sm ghost" data-take="${i}" aria-label="Open the ${esc(o.m.name)} in the ${drive ? "Drivetrain" : "Arm and lift"} calculator">Open</button></td></tr>`).join("")}</tbody></table></div>`;
  }
  /** Puts one of the finder's rows into the full calculator. */
  function take(i) {
    const o = x.found?.[i], F = S.find; if (!o) return;
    const base = { motor: o.m.id, stages: structuredClone(o.stages) };
    if (F.kind === "drive") { Object.assign(S.dt, base, { wheelD: F.wheelD, motors: F.dm, mass: F.mass, wheel: F.wheel }); S.tool = "dt"; }
    else { Object.assign(S.arm, base, { mode: F.kind, motors: F.am }, F.kind === "arm" ? { length: F.length, loadKg: F.loadKg, armKg: F.armKg, angle: 0 } : { spoolD: F.spoolD, massKg: F.massKg }); S.tool = "arm"; }
  }

  /* ---------------- Servo ---------------- */
  const VOLT = { hub: "Hub servo port (about 5 V)", v6: "6 V", v74: "7.4 V" };
  function servoSpec() {
    if (S.sv.servo === "custom") return { ...S.sv.own };
    const s = RM.SERVOS.find((z) => z.id === S.sv.servo) || RM.SERVOS[0], [kgcm, sec60, stallA] = s.at[S.sv.volt] || s.at.hub; return { kgcm, sec60, stallA, range: s.range, name: s.name };
  }
  function servoOut() {
    const A = S.sv, s = servoSpec(), ext = RM.gearRatio(A.stages), o = { ext, count: A.count, length: A.length, loadKg: A.loadKg, armKg: A.armKg, turn: A.turn }, r = RM.servo({ s, ...o });
    if (!r) return `<p class="muted">Fill in the servo and arm length with numbers above zero.</p>`;
    const V = { easy: ["ok", "Easy", "The servo has plenty to spare."], ok: ["ok", "Fine", "It should move well and hold its place."], hard: ["amber", "Working hard", "It may jitter, sag, or get hot. Use a stronger servo, a shorter arm, or gear it down."], stall: ["danger", "Too heavy", "The servo can't lift this. Use a stronger one, gear it down, or make the arm lighter."] }[r.verdict];
    const fix = r.share > 0.5 && A.servo !== "custom" ? RM.SERVOS.map((z) => ({ z, r: RM.servo({ s: { kgcm: z.at[A.volt][0], sec60: z.at[A.volt][1], stallA: z.at[A.volt][2], range: z.range }, ...o }) })).filter((z) => z.r.share <= 0.5 && z.z.id !== A.servo)[0] : null;
    return `${gauge(V[0], r.share * 100, `${V[1]}: ${Math.round(r.share * 100)}% of stall torque.`, V[2], [25, 50])}
      <div class="rc-stats">
        ${stat("Torque needed", `${f(r.need / RM.KGCM, 2)} kg·cm`, "arm held straight out")}
        ${stat("Torque available", `${f(r.have / RM.KGCM, 1)} kg·cm`, `${plural(A.count, "servo")} at stall${ext !== 1 ? `, geared ${ratioText(ext)}` : ""}`)}
        ${stat(`Time to turn ${f(A.turn, 0)}°`, r.share < 1 ? secs(r.sec) : "can't lift it", "with the arm at its heaviest")}
        ${stat("Farthest it can turn", `${f(r.reach, 0)}°`, r.enough ? "enough for this move" : `not enough for ${f(A.turn, 0)}°`)}
        ${stat("Current", `${f(r.amps, 1)} A`, `up to ${f(A.count * s.stallA, 1)} A if it jams`)}
      </div>
      ${r.enough ? "" : `<p class="rc-note"><b>It can't turn that far.</b> Gearing down made it stronger but took away range. Use less gearing, or a servo that turns farther.</p>`}
      ${fix ? `<p class="rc-note">A <b>${esc(fix.z.name)}</b> would do this at ${Math.round(fix.r.share * 100)}% of stall, in ${secs(fix.r.sec)}.</p>` : ""}
      ${A.volt === "hub" && A.count * s.stallA > 2 ? `<p class="rc-note"><b>Watch the servo ports.</b> A hub shares 2 A between each pair of ports (0–1, 2–3, 4–5) and 5 A in total. These servos could pull more than 2 A if they jam, so put them on different pairs or use a servo power module.</p>` : ""}
      ${r.enough ? code(`// ${f(A.turn, 0)}° on ${s.name ? esc(s.name) : "your servo"}: a change of ${f(r.step, 3)} in setPosition().
// Assumes the hub sends the full 500–2500 µs range. Without setPwmRange, the servo turns less.
ServoImplEx servo = hardwareMap.get(ServoImplEx.class, "arm");
servo.setPwmRange(new PwmControl.PwmRange(500, 2500));

static final double DOWN = 0.10;                    // find this on the robot
static final double UP   = DOWN + ${f(r.step, 3)};
servo.setPosition(gamepad1.y ? UP : DOWN);`) : ""}`;
  }

  /* ---------------- Battery and current ---------------- */
  const powRow = (r, i) => `<div class="rc-row rc-pow-row" role="group" aria-label="${esc(r.name || `Part ${i + 1}`)}">
      <label class="rc-grow"><small>Part</small><input class="input" type="text" maxlength="24" data-txt="pw.rows.${i}.name" value="${esc(r.name)}"></label>
      <label class="rc-grow"><small>Motor</small><select class="input select" data-pick="pw.rows.${i}.motor">${allMotors().map(([v, l]) => `<option value="${v}"${v === r.motor ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      ${[["Motors", "n", 1, 8], ["Working how hard, %", "load", 0, 100], ["Running, % of match", "on", 0, 100]].map(([l, k, a, b]) => `<label><small>${l}</small><input class="input" type="number" inputmode="decimal" min="${a}" max="${b}" step="any" data-k="pw.rows.${i}.${k}" data-u="n" value="${r[k]}"></label>`).join("")}${del("pw.rows", i, r.name || "this part")}</div>`;
  function powOut() {
    const P = S.pw, rows = P.rows.map((r) => ({ m: motorOf(r.motor), n: r.n, load: r.load / 100, on: r.on / 100 }));
    if (!rows.length) return `<p class="muted">Add at least one part of your robot.</p>`;
    if (!(P.mah > 0) || !(P.fuse > 0)) return `<p class="muted">Fill in the battery's size and fuse.</p>`;
    const r = RM.power(rows, P), motors = rows.reduce((t, q) => t + q.n, 0), top = r.each.map((e, i) => [e.mah, i]).sort((a, b) => b[0] - a[0])[0][1], pct = r.over * 100;
    const V = pct >= 100 ? ["danger", "Too much at once", "If everything runs together for more than a moment, the fuse can blow and the battery's voltage drops, which can restart the hub. Don't run every part at the same time, or gear them down."] : pct > 70 ? ["amber", "Close to the limit", "Fine for short bursts. Try not to run everything at once for long."] : ["ok", "Comfortable", "There's room left even with every part running at once."];
    return `${gauge(V[0], pct, `${V[1]}: about ${f(r.amps, 0)} A with everything running, ${Math.round(pct)}% of the ${f(P.fuse, 0)} A fuse.`, V[2], [70])}
      <div class="rc-stats">
        ${stat("Everything at once", `${f(r.amps, 0)} A`, "if every part ran together")}
        ${stat("Average in a match", `${f(r.avg, 1)} A`, "with your running times")}
        ${stat("Battery used", `${f(r.mah, 0)} mAh`, `about ${Math.round((r.mah / P.mah) * 100)}% of a full battery`)}
        ${stat("Matches per charge", r.matches >= 1 ? `about ${Math.floor(r.matches)}` : "less than 1", "stopping at 20% left")}
        ${stat("Biggest user", esc(P.rows[top].name || `Part ${top + 1}`), `${f(r.each[top].mah, 0)} mAh a match`)}
        ${stat("If everything jams", `${f(r.stall, 0)} A`, "why you never leave a motor stalled")}
      </div>
      <p class="rc-note">${motors > 8 ? `<b>Too many motors.</b> You have ${motors}. FTC robots may use at most 8 (rule R503).` : `<b>${plural(motors, "motor")} of the 8 allowed.</b> A Control Hub has 4 motor ports${motors > 4 ? ", so you also need an Expansion Hub" : ""}.`} A fresh battery for every match is still the safest plan: motors slow down as the voltage falls.</p>`;
  }

  /* ---------------- Belts, chain and gears ---------------- */
  const BELTS = [["b5", "5 mm belt (HTD)", 0.005], ["b3", "3 mm belt (HTD or GT2)", 0.003], ["b2", "2 mm belt (GT2)", 0.002], ["c25", "#25 chain (1/4 in)", 0.00635], ["c8", "8 mm chain", 0.008]];
  const GEARS = [["m08", "MOD 0.8", 0.0008], ["dp32", "32 pitch (32 DP)", 0.0254 / 32], ["dp20", "20 pitch (20 DP)", 0.0254 / 20], ["m1", "MOD 1", 0.001]];
  function spaceOut() {
    const A = S.sp, big = (v) => (S.metric ? `${f(v * 1000, 2)} mm` : `${f(v / IN, 3)} in`), both = (v) => (S.metric ? `${f(v / IN, 3)} in` : `${f(v * 1000, 2)} mm`);
    if (!(A.a > 0) || !(A.b > 0)) return `<p class="muted">Enter the number of teeth on both.</p>`;
    const ratio = A.b / A.a, note = Math.abs(ratio - 1) < 1e-9 ? "Same speed on both shafts." : ratio > 1 ? `The second shaft turns ${f(ratio, 2)} times slower and ${f(ratio, 2)} times stronger.` : `The second shaft turns ${f(1 / ratio, 2)} times faster and ${f(1 / ratio, 2)} times weaker.`;
    if (A.kind === "gear") {
      const mod = (GEARS.find((g) => g[0] === A.gear) || GEARS[0])[2], c = RM.gearGap(mod, A.a, A.b);
      return `<div class="rc-stats">${stat("Distance between shafts", big(c), both(c))}${stat("Ratio", ratioText(ratio), note)}${stat("Outside size", big(mod * (A.a + 2)), `the second gear is ${big(mod * (A.b + 2))} across`)}</div>
        <p class="rc-note"><b>Measure center to center.</b> If you're drilling your own plate, add about 0.1 mm (0.004 in) so the gears don't bind. Two gears side by side turn in opposite directions.</p>`;
    }
    const [, name, pitch] = BELTS.find((g) => g[0] === A.belt) || BELTS[0], chain = /^c/.test(A.belt), unit = chain ? "links" : "teeth", step = chain ? 2 : 1;
    const want = RM.beltTeeth({ pitch, a: A.a, b: A.b, c: A.dist }), low = Math.floor(want / step) * step;
    const rows = !(A.dist > 0) ? [] : [low - step, low, low + step, low + 2 * step].map((n) => ({ n, r: RM.belt({ pitch, a: A.a, b: A.b, n }) })).filter((o) => o.r), near = [...rows].sort((p, q) => Math.abs(p.r.c - A.dist) - Math.abs(q.r.c - A.dist))[0];
    const own = RM.belt({ pitch, a: A.a, b: A.b, n: A.n });
    return `<div class="rc-stats">
        ${stat(`A ${f(A.n, 0)}-${chain ? "link chain" : "tooth belt"}`, own ? big(own.c) : "too short", own ? `between shafts (${both(own.c)})` : "it can't go around both")}
        ${near ? stat(`For ${big(A.dist)} apart`, `${near.n} ${unit}`, `puts the shafts ${big(near.r.c)} apart`) : ""}
        ${stat("Ratio", ratioText(ratio), note)}
        ${own ? stat("Teeth touching", f(own.mesh, 1), `on the smaller ${chain ? "sprocket" : "pulley"}`) : ""}
      </div>
      ${own && own.mesh < 6 ? `<p class="rc-note"><b>Not many teeth are touching.</b> With fewer than 6, a ${chain ? "chain" : "belt"} can skip under load. Move the shafts farther apart or use a bigger small ${chain ? "sprocket" : "pulley"}.</p>` : ""}
      ${rows.length ? `<div class="rc-table-wrap" tabindex="0" role="region" aria-label="Lengths that fit"><table class="rc-table"><thead><tr><th scope="col">${chain ? "Chain links" : "Belt teeth"}</th><th scope="col">Loop length</th><th scope="col">Shafts apart</th><th scope="col">Off from ${big(A.dist)}</th></tr></thead><tbody>${rows.map((o) => `<tr class="${o === near ? "best" : ""}"><th scope="row">${o.n}${o === near ? ' <span class="rc-tag">closest</span>' : ""}</th><td>${big(o.n * pitch)}</td><td>${big(o.r.c)}</td><td>${o.r.c >= A.dist ? "+" : "−"}${big(Math.abs(o.r.c - A.dist))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Those shafts are too close together for this ${chain ? "chain" : "belt"}.</p>`}
      <p class="rc-note">${chain ? "Use an even number of links, because each master link joins two. Chain stretches, so leave a way to tighten it." : `Belts only come in some lengths, so check that a ${esc(name)} with that many teeth is sold before you drill. Leave a little room to tighten it.`}</p>`;
  }

  /* ---------------- Autonomous timer ---------------- */
  const KIND = { drive: "Drive", turn: "Turn", wait: "Wait or score" };
  const autoRow = (r, i, n) => { const d = r.type === "drive", u = d ? (S.metric ? "cm" : "in") : r.type === "turn" ? "°" : "s", v = d ? +(r.v / (S.metric ? 0.01 : IN)).toFixed(2) : r.v; return `<div class="rc-row rc-auto-row" role="group" aria-label="Step ${i + 1}"><span class="rc-stage-n">${i + 1}</span>
      <label class="rc-grow"><small>What it does</small><select class="input select" data-pick="au.rows.${i}.type">${Object.entries(KIND).map(([k, l]) => `<option value="${k}"${k === r.type ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label><small>How ${d ? "far" : r.type === "turn" ? "much" : "long"}, ${u === "°" ? "degrees" : u === "s" ? "seconds" : u}</small><input class="input" type="number" inputmode="decimal" min="0" step="any" data-k="au.rows.${i}.v" data-u="${d ? "step" : "n"}" value="${v}"></label>
      <label class="rc-grow"><small>Note</small><input class="input" type="text" maxlength="40" data-txt="au.rows.${i}.note" value="${esc(r.note)}"></label>
      <button type="button" class="rc-x" data-uprow="au.rows" data-i="${i}" ${i ? "" : "disabled"} aria-label="Move step ${i + 1} up">↑</button>${del("au.rows", i, `step ${i + 1}`)}</div>`; };
  function autoOut() {
    const A = S.au; if (!A.rows.length) return `<p class="muted">Add the first step of your autonomous.</p>`;
    if (!(A.v > 0) || !(A.a > 0) || !(A.w > 0) || !(A.wa > 0)) return `<p class="muted">Speeds have to be above zero.</p>`;
    const r = RM.autoTime(A.rows, A), left = 30 - r.total, by = {}; r.steps.forEach((s, i) => (by[A.rows[i].type] = (by[A.rows[i].type] || 0) + s.t));
    const V = left < 0 ? ["danger", `Too long by ${f(-left, 1)} s`, "The last steps won't happen. Cut a trip, drive faster, or shorten the waits."] : left < 3 ? ["amber", `Fits, with ${f(left, 1)} s left`, "That's tight. Real robots lose time to slips and low batteries, so aim for 3 seconds spare."] : ["ok", `Fits, with ${f(left, 1)} s left`, left > 8 ? "There may be time to score again." : "A safe amount of spare time."];
    const longest = r.steps.map((s, i) => [s.t, i]).sort((a, b) => b[0] - a[0])[0][1], scale = Math.max(30, r.total);
    return `<div class="rc-gauge rc-${V[0]}"><p><b>${V[1]}.</b> ${V[2]}</p></div>
      <div class="rc-line" role="img" aria-label="Timeline: ${f(r.total, 1)} of 30 seconds">${r.steps.map((s, i) => `<i class="t-${A.rows[i].type}" style="width:${(s.t / scale) * 100}%" title="Step ${i + 1}: ${f(s.t, 1)} s">${(s.t / scale) > 0.045 ? i + 1 : ""}</i>`).join("")}${r.total > 30 ? `<span style="left:${(30 / scale) * 100}%"></span>` : ""}</div>
      <p class="rc-key"><span class="t-drive">Driving ${f(by.drive || 0, 1)} s</span><span class="t-turn">Turning ${f(by.turn || 0, 1)} s</span><span class="t-wait">Waiting or scoring ${f(by.wait || 0, 1)} s</span></p>
      <div class="rc-table-wrap" tabindex="0" role="region" aria-label="Every step"><table class="rc-table"><thead><tr><th scope="col">Step</th><th scope="col">Starts at</th><th scope="col">Takes</th></tr></thead><tbody>${r.steps.map((s, i) => { const q = A.rows[i]; return `<tr class="${s.from + s.t > 30.0001 ? "slow" : ""}"><th scope="row">${i + 1}. ${q.type === "drive" ? `Drive ${len(q.v)}` : q.type === "turn" ? `Turn ${f(q.v, 0)}°` : `Wait ${f(q.v, 1)} s`}${q.note ? ` <small>${esc(q.note)}</small>` : ""}${i === longest ? ' <span class="rc-tag">longest</span>' : ""}</th><td>${f(s.from, 1)} s</td><td>${f(s.t, 1)} s</td></tr>`; }).join("")}</tbody></table></div>`;
  }

  const rowsOf = { pw: (r) => typeof r.name === "string" && (r.motor === "custom" || RM.motor(r.motor)) && num(r.n) && num(r.load) && num(r.on) && { name: r.name.slice(0, 24), motor: r.motor, n: r.n, load: r.load, on: r.on }, au: (r) => KIND[r.type] && num(r.v) && { type: r.type, v: r.v, note: String(r.note || "").slice(0, 40) } };
  return {
    take,
    /** A list from a shared link: only rows that make sense are kept. */
    cleanRows: (tool, v) => (Array.isArray(v) && rowsOf[tool] ? v.slice(0, 24).map((r) => r && typeof r === "object" && rowsOf[tool](r)).filter(Boolean) : []),
    newRow: { pw: () => ({ name: "New part", motor: "gb-312", n: 1, load: 30, on: 30 }), au: () => ({ type: "drive", v: 24 * IN, note: "" }) },
    /** Fills the autonomous timer's speeds in from the Drivetrain calculator. */
    fromDrive() {
      const d = S.dt, r = RM.drivetrain({ m: motorOf(d.motor), ext: RM.gearRatio(d.stages), wheelD: d.wheelD, motors: d.motors, mass: d.mass, mu: d.wheel === "traction" ? 1 : 0.7 }); if (!r) return false;
      S.au.v = +(r.top * 0.8).toFixed(3); S.au.a = +((r.push / d.mass) * 0.5).toFixed(3); return true;
    },
    tools: {
      find: { name: "Find a motor", form: () => `<div class="rc-f rc-wide"><span>What is it for?</span>${seg("find.kind", [["drive", "Driving"], ["arm", "An arm"], ["lift", "A lift"]])}</div>${(FIND[S.find.kind] || FIND.drive)()}<div class="rc-f"><span>Brand</span>${seg("find.brand", [["any", "Any"], ["goBILDA", "goBILDA"], ["REV", "REV"]])}</div>`, out: findOut,
        fine: "Looks at every motor in the list, on its own and with one common pair of gears, belts or sprockets. Arms and lifts are kept at or under half of stall torque when possible, so the motor stays cool. Open a row to see every number and change it." },
      sv: { name: "Servo", form: () => `${pick("Servo", "sv.servo", [...RM.SERVOS.map((s) => [s.id, s.name]), ["custom", "Another servo…"]], S.sv.servo)}
          ${S.sv.servo === "custom" ? `<div class="rc-custom">${field("Stall torque", "sv.own.kgcm", "n", { hint: "kg·cm, at your voltage" })}${field("Speed", "sv.own.sec60", "n", { hint: "seconds to turn 60°" })}${field("Stall current", "sv.own.stallA", "n", { hint: "amps" })}${field("Range", "sv.own.range", "deg", { min: 1 })}</div>` : pick("Power", "sv.volt", Object.entries(VOLT), S.sv.volt)}
          ${gearing("sv.stages", "servo")}${field("Servos on it", "sv.count", "n", { min: 1, max: 6 })}${field("Arm or claw length", "sv.length", "len", { hint: "Servo shaft to the load" })}${field("Load at the end", "sv.loadKg", "mass")}${field("Arm's own weight", "sv.armKg", "mass")}${field("How far it has to turn", "sv.turn", "deg", { min: 1 })}`, out: servoOut,
        fine: "Servo numbers are from the makers' spec tables. A hub's servo ports give about 5 volts, so the hub setting uses the 4.8 V numbers, which are lower than the ones on the box. For another servo, type in what its page says." },
      pw: { name: "Battery", form: () => `<div class="rc-gears rc-wide"><div class="rc-gears-head"><span>Everything with a motor</span></div>${S.pw.rows.map(powRow).join("")}${S.pw.rows.length < 12 ? `<button type="button" class="btn sm ghost" data-addrow="pw">+ Add a part</button>` : ""}</div>
          ${field("Battery size", "pw.mah", "n", { hint: "mAh, on its label" })}${field("Main fuse", "pw.fuse", "n", { hint: "Amps, on the fuse" })}${field("Hub, servos and camera", "pw.extraA", "n", { hint: "Amps. 1 is a fair guess" })}`, out: powOut,
        fine: "\"Working how hard\" is the share of stall torque: about 20 to 40% for normal driving, 100% when a motor is jammed. The Arm & lift calculator tells you that number for an arm. These are estimates, so check the battery's voltage in telemetry too." },
      sp: { name: "Belts and gears", form: () => `<div class="rc-f rc-wide"><span>What joins the shafts?</span>${seg("sp.kind", [["belt", "Belt or chain"], ["gear", "Gears"]])}</div>${S.sp.kind === "gear" ? pick("Gear size", "sp.gear", GEARS, S.sp.gear) : pick("Belt or chain", "sp.belt", BELTS, S.sp.belt)}
          ${field("Teeth on the first", "sp.a", "n", { min: 1, hint: "The motor side" })}${field("Teeth on the second", "sp.b", "n", { min: 1 })}${S.sp.kind === "gear" ? "" : field(/^c/.test(S.sp.belt) ? "Links in the chain" : "Teeth on the belt", "sp.n", "n", { min: 1, hint: "One you already have" }) + field("Distance you want", "sp.dist", "len", { hint: "Between the shafts" })}`, out: spaceOut,
        fine: "Distances are center to center for a snug fit with no slack. Both wheels need the same pitch as the belt, chain or gear." },
      au: { name: "Auto timer", form: () => `${field("Driving speed", "au.v", "speed", { hint: "Top speed in autonomous" })}${field("How fast it speeds up", "au.a", "acc")}${field("Turning speed", "au.w", "n", { hint: "Degrees per second" })}${field("How fast turning speeds up", "au.wa", "n", { hint: "Degrees per second, each second" })}${field("Pause after each move", "au.settle", "n", { hint: "Seconds to settle" })}
          <div class="rc-f"><span>Not sure?</span><button type="button" class="btn sm ghost" data-fromdrive>Use my drivetrain</button></div>
          <div class="rc-gears rc-wide"><div class="rc-gears-head"><span>Steps, in order</span></div>${S.au.rows.map((r, i) => autoRow(r, i, S.au.rows.length)).join("")}${S.au.rows.length < 24 ? `<button type="button" class="btn sm ghost" data-addrow="au">+ Add a step</button>` : ""}</div>`, out: autoOut,
        fine: "Each move speeds up, cruises, then slows down, and nothing overlaps. If your robot drives and raises its arm at the same time, count only the longer one. \"Use my drivetrain\" takes 80% of the Drivetrain calculator's top speed and half its grip, which is easier to drive accurately." },
    },
  };
};
/* Starting numbers, read by robot-calc.js before the tools are built */
window.RobotTools.DEFAULTS = {
  find: { kind: "arm", brand: "any", speed: 1.6, wheelD: 0.096, dm: 4, mass: 14, wheel: "mecanum", length: 0.35, loadKg: 0.4, armKg: 0.4, am: 1, deg: 90, sec: 0.8, massKg: 2.5, height: 0.7, spoolD: 0.038 },
  sv: { servo: "gb-torque", volt: "hub", stages: [], count: 1, length: 0.15, loadKg: 0.2, armKg: 0.1, turn: 90, own: { kgcm: 20, sec60: 0.15, stallA: 2, range: 270 } },
  pw: { mah: 3000, fuse: 20, extraA: 1, rows: [{ name: "Drivetrain", motor: "gb-312", n: 4, load: 25, on: 70 }, { name: "Arm or lift", motor: "gb-117", n: 1, load: 35, on: 40 }, { name: "Intake", motor: "gb-1150", n: 1, load: 20, on: 50 }] },
  sp: { kind: "belt", belt: "b5", gear: "m08", a: 20, b: 40, n: 100, dist: 0.15 },
  au: { v: 1.2, a: 1.5, w: 180, wa: 360, settle: 0.15, rows: [{ type: "drive", v: 36 * 0.0254, note: "To the goal" }, { type: "wait", v: 1.5, note: "Score" }, { type: "turn", v: 90, note: "" }, { type: "drive", v: 48 * 0.0254, note: "To the pieces" }, { type: "wait", v: 1, note: "Pick up" }, { type: "drive", v: 48 * 0.0254, note: "Back" }, { type: "wait", v: 1.5, note: "Score again" }] },
};
