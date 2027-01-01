// Tests for the Code Lab:  node tools/test_codelab.js
// - the MiniJava interpreter follows Java's rules (integer division, casts, errors)
// - every Debug question has a valid answer
// - every drill: the template compiles and fails, the reference solution passes
// - every robot challenge: the template compiles, the solution passes on a weak,
//   medium, and full battery, and the starting template does not pass
const M = require("../assets/js/minijava.js");
const S = require("../assets/js/codelab-sim.js");
const MJ = require("../assets/js/minijava.js");
const { OWN, DEBUG, DRILLS, CHALLENGES, LESSONS, TOPIC_LESSON } = require("../assets/js/codelab-data.js");

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log("FAIL", msg); } };
const D = (v) => ({ v, t: "double" }), I = (v) => ({ v, t: "int" });
const run = (src, name, args) => { try { return M.callMethod(M.compile(src), name, args); } catch (e) { return { err: e.message, line: e.line }; } };
const errOf = (src, name = "f", args = []) => run(src, name, args).err || "";

/* ---------- interpreter ---------- */
const same = (a, b) => a && b && a.t === b.t && (a.v === b.v || (typeof a.v === "number" && Math.abs(a.v - b.v) < 1e-9));
ok(same(run("int f(){ return 7 / 2; }", "f", []), I(3)), "int division truncates");
ok(same(run("int f(){ return -7 / 2; }", "f", []), I(-3)), "int division truncates toward zero");
ok(same(run("int f(){ return -7 % 3; }", "f", []), I(-1)), "Java remainder sign");
ok(same(run("double f(){ return 7 / 2.0; }", "f", []), D(3.5)), "double division");
ok(same(run("double f(){ double x = 537 / 12; return x; }", "f", []), D(44)), "int division before widening");
ok(same(run("int f(){ return (int) 3.99; }", "f", []), I(3)), "cast truncates");
ok(same(run("int f(){ return (int) -3.99; }", "f", []), I(-3)), "cast truncates toward zero");
ok(same(run("long f(){ return Math.round(-2.5); }", "f", []), { v: -2, t: "long" }), "Math.round(-2.5) is -2 like Java");
ok(same(run("int f(){ int x = 2147483647; x++; return x; }", "f", []), I(-2147483648)), "int overflow wraps");
ok(same(run("int f(){ int x = 5; x += 2.7; return x; }", "f", []), I(7)), "compound assignment casts");
ok(same(run('String f(){ return "v" + 1.0 + 2; }', "f", []), { v: "v1.02", t: "String" }), "string concat left to right");
ok(same(run('String f(){ return 1 + 2 + "v"; }', "f", []), { v: "3v", t: "String" }), "numbers add before text");
ok(same(run('String f(){ return String.format("%5.2f|%d|%s", 3.14159, 42, true); }', "f", []), { v: " 3.14|42|true", t: "String" }), "String.format");
ok(same(run("double f(){ double[] a = {1, 2, 3}; double s = 0; for (double v : a) { s += v; } return s / a.length; }", "f", []), D(2)), "arrays and for-each");
ok(same(run("int f(){ int s = 0; for (int i = 0; i < 10; i++) { if (i == 5) continue; if (i == 8) break; s += i; } return s; }", "f", []), I(23)), "break and continue");
ok(same(run("int f(){ int i = 0; do { i++; } while (i < 3); return i; }", "f", []), I(3)), "do-while");
ok(same(run("boolean f(){ return 3 > 2 && !(1 == 2) || false; }", "f", []), { v: true, t: "boolean" }), "boolean logic");
ok(same(run("double f(){ return true ? 1 : 2.5; }", "f", []), D(1)) || same(run("double f(){ return true ? 1 : 2.5; }", "f", []), I(1)) === false, "ternary");
ok(same(run("int g(int n){ return n <= 1 ? 1 : n * g(n - 1); }\nint f(){ return g(5); }", "f", []), I(120)), "recursion");
ok(same(run("static final int K = 3;\nint f(){ return K * 2; }", "f", []), I(6)), "class constants");
ok(/whole numbers only/.test(errOf("int f(){ int y = 2.5; return y; }")), "lossy double to int is an error");
ok(/Math\.round/.test(errOf("int f(){ return Math.round(2.4); }")), "long to int is an error with a hint");
ok(/use ==/.test(errOf("boolean f(){ int a = 1; if (a = 5) { return true; } return false; }")), "= in if gives a hint");
ok(/Missing ;/.test(errOf("int f(){\n  int a = 1\n  return a;\n}")) && run("int f(){\n  int a = 1\n  return a;\n}", "f", []).line === 2, "missing semicolon points at the right line");
ok(/Did you mean power/.test(errOf("double f(double power){ return pwer; }", "f", [D(1)])), "spelling suggestions");
ok(/never closed/.test(errOf("int f(){\n  if (true) {\n    return 1;\n}")), "unclosed brace");
ok(/too long/.test(errOf("int f(){ while (true) { } }")), "infinite loop is caught");
ok(/ArrayIndexOutOfBounds/.test(errOf("int f(){ int[] a = new int[2]; return a[2]; }")), "array bounds");
ok(/by zero/.test(errOf("int f(){ int z = 0; return 5 / z; }")), "int divide by zero");
ok(/must return/.test(errOf("int f(){ int a = 1; }")), "missing return");
ok(/already exists/.test(errOf("int f(){ int a = 1; int a = 2; return a; }")), "duplicate variable");
ok(/doesn't do anything|doesn't use the result/.test(errOf("int f(){ int a = 1; a == 2; return a; }")) && /doesn't do anything/.test(errOf("int f(){ int a = 1; a + 2; return a; }")), "not a statement");
ok(/text in quotes/.test(errOf('int f(){ int a = "5"; return a; }')), "string to int hint");
ok(/length\(\)/.test(errOf('int f(){ String s = "ab"; return s.length; }')), "String length hint");

/* ---------- switch and enum ---------- */
const sw = "int f(int n){ switch (n) { case 1: return 10; case 2: case 3: return 20; default: return 30; } }";
ok(same(run(sw, "f", [I(1)]), I(10)) && same(run(sw, "f", [I(2)]), I(20)) && same(run(sw, "f", [I(3)]), I(20)) && same(run(sw, "f", [I(9)]), I(30)), "switch picks the right case, and labels can share one");
ok(same(run("int f(){ int s = 0; switch (1) { case 1: s += 1; case 2: s += 10; break; case 3: s += 100; } return s; }", "f", []), I(11)), "a case without break runs into the next one");
ok(same(run("int f(){ int s = 0; for (int i = 0; i < 5; i++) { switch (i) { case 1: continue; case 3: break; default: s += 1; } s += 10; } return s; }", "f", []), I(43)), "break leaves the switch, continue goes to the loop");
ok(same(run('int f(){ switch ("up") { case "down": return 1; case "up": return 2; } return 3; }', "f", []), I(2)), "switch on text");
ok(same(run("int f(){ int s = 0; switch (5) { default: s = 1; break; case 6: s = 2; } return s; }", "f", []), I(1)), "default can come first");
ok(same(run("static final int UP = 4;\nint f(){ switch (4) { case UP: return 1; } return 0; }", "f", []), I(1)), "a constant works as a case");
ok(same(run("enum S { A, B, C }\nS s = S.B;\nString f(){ switch (s) { case A: return \"a\"; case B: return \"b\" + s; } return \"-\"; }", "f", []), { v: "bB", t: "String" }), "switch on an enum");
ok(same(run("enum S { A, B, C; }\nint f(){ S s = S.C; if (s == S.C && s != S.A && s.equals(S.C)) { return s.ordinal() + S.values().length; } return -1; }", "f", []), I(5)), "enum values compare, count, and list");
ok(same(run("enum S { A, B }\nS f0(S s){ return s == S.A ? S.B : S.A; }\nboolean f(){ return f0(S.A) == S.B; }", "f", []), { v: true, t: "boolean" }), "enums go in and out of methods");
ok(/only the value's name/.test(errOf("enum S { A }\nint f(){ S s = S.A; switch (s) { case S.A: return 1; } return 0; }")), "case S.A gets a hint");
ok(/Did you mean DRIVE/.test(errOf("enum S { DRIVE, TURN }\nint f(){ S s = S.TURN; switch (s) { case DRVE: return 1; } return 0; }")) && /Did you mean TURN/.test(errOf("enum S { DRIVE, TURN }\nint f(){ S s = S.TURNN; return 0; }")), "misspelled enum values get a suggestion");
ok(/two cases for 1/.test(errOf("int f(){ switch (2) { case 1: return 1; case 1: return 2; } return 0; }")), "the same case twice is an error");
ok(/fixed value/.test(errOf("int f(){ int a = 1; switch (1) { case a: return 1; } return 0; }")), "a case can't use a changing variable");
ok(/if \/ else if/.test(errOf("int f(){ double d = 1; switch (d) { case 1: return 1; } return 0; }")), "switch on a double is an error");
ok(/null/.test(errOf("enum S { A }\nS s;\nint f(){ switch (s) { case A: return 1; } return 0; }")), "switch on null is an error");
ok(/older Java/.test(errOf("int f(){ switch (1) { case 1 -> { return 1; } } return 0; }")), "arrow cases get a hint");
ok(/belongs to a case/.test(errOf("int f(){ switch (1) { return 1; } }")) && /isn't inside a switch/.test(errOf("int f(){ case 1: return 1; }")), "loose lines and loose cases are explained");
ok(/missing its closing/.test(errOf("int f(){ switch (1) { case 1: return 1;")), "an unclosed switch is explained");
ok(/S, but the value is a T/.test(errOf("enum S { A }\nenum T { B }\nint f(){ S s = T.B; return 0; }")), "two enums don't mix");

/* ---------- sensors ---------- */
{
  const dev = { left: "motor", right: "motor", eyes: "distance", floor: "color" }, at = (x, y, h, more = {}) => S.createWorld({ devices: dev, start: { x, y, h }, ...more }, { battery: 1 });
  const near = (a, b) => Math.abs(a - b) < 0.05;
  ok(near(at(72, 100, 0).eye(), 35) && near(at(50, 72, 90).eye(), 41) && near(at(100, 72, -90).eye(), 35) && near(at(72, 60, 180).eye(), 51), "the distance sensor measures to each wall");
  ok(at(72, 20, 0).eye() > 300, "past its range, the distance sensor reads a very big number");
  ok(near(at(72, 20, 0, { obstacles: [{ x: 60, y: 60, w: 24, h: 8 }] }).eye(), 31) && at(20, 20, 0, { obstacles: [{ x: 60, y: 60, w: 24, h: 8 }] }).eye() > 300, "it sees a barrier straight ahead, but not one off to the side");
  ok(near(at(72, 100, 45).eye(), 35 * Math.SQRT2 + 9 * (Math.SQRT2 - 1)), "it works at an angle");
  const tape = { tapes: [{ x: 60, y: 70, w: 24, h: 4, color: "blue" }] }; const [r1, , b1] = at(72, 72, 0, tape).floor(), [r2, , b2] = at(72, 90, 0, tape).floor();
  ok(b1 > r1 * 3 && Math.abs(b2 - r2) < 10, "the color sensor sees tape and plain tile");
  const src = (body) => `public class T extends LinearOpMode { public void runOpMode() { DistanceSensor e = hardwareMap.get(DistanceSensor.class, "eyes"); ColorSensor c = hardwareMap.get(ColorSensor.class, "floor"); waitForStart(); ${body} telemetry.update(); } }`;
  const go = (body) => S.runToEnd(src(body), { devices: dev, start: { x: 72, y: 100, h: 0 }, zones: [], goals: [] }, { battery: 1 });
  ok(/35\.0 \| 88\.9 \| 889/.test(go('telemetry.addData("d", "%.1f | %.1f | %.0f", e.getDistance(DistanceUnit.INCH), e.getDistance(DistanceUnit.CM), e.getDistance(DistanceUnit.MM));').world.telemetry[0]), "distance units convert");
  ok(/DistanceUnit\.INCH/.test(go('double d = e.getDistance(5);').error?.message) && /needs 1 value/.test(go("double d = e.getDistance();").error?.message), "a missing distance unit is explained");
}

/* ---------- Level 1 ---------- */
for (const q of DEBUG) {
  const lines = q.code.split("\n").length;
  ok(q.id && q.title && q.prompt && q.explain, `debug ${q.id}: has text`);
  if (q.type === "choice") ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `debug ${q.id}: answer index`);
  else ok(Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= lines && q.code.split("\n")[q.answer - 1].trim() !== "", `debug ${q.id}: answer line ${q.answer} of ${lines}`);
}
ok(new Set(DEBUG.map((q) => q.id)).size === DEBUG.length, "debug ids are unique");

/* ---------- Level 2 ---------- */
const reference = {
  clip: (p) => Math.max(-1, Math.min(1, p)), deadzone: (s) => (Math.abs(s) < 0.1 ? 0 : s), average: (a, b) => (a + b) / 2,
  ticksToInches: (t) => (t / 537.7) * Math.PI * 3.78, inchesToTicks: (i) => Math.floor((i / (Math.PI * 3.78)) * 537.7 + 0.5), scale: (p, s) => (s ? p * 0.4 : p),
  leftPower: (d, t) => Math.max(-1, Math.min(1, d + t)), frontLeft: (y, x, r) => (y + x + r) / Math.max(Math.abs(y) + Math.abs(x) + Math.abs(r), 1),
  holdArm: (t, c) => Math.max(-0.8, Math.min(0.8, 0.005 * (t - c))), atTarget: (p, t) => Math.abs(t - p) <= 15,
  angleError: (t, h) => { let e = t - h; while (e > 180) e -= 360; while (e <= -180) e += 360; return e; }, justPressed: (n, b) => n && !b,
  maxAbs: (a) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0), countAbove: (a, l) => a.filter((x) => x > l).length,
  averageAll: (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : 0), ramp: (c, t) => (Math.abs(t - c) <= 0.05 ? t : c + Math.sign(t - c) * 0.05),
  rpmToTicksPerSecond: (r) => (r / 60) * 28, isBlue: (r, g, b) => b > r * 1.5 && b > g * 1.5, approachPower: (d) => (d > 30 ? 0.6 : d > 8 ? 0.25 : 0), liftTarget: (l) => [0, 1100, 2400][l] || 0,
  smooth: (a) => { const l = a.slice(-3); return l.length ? l.reduce((t, x) => t + x, 0) / l.length : 0; }, armPower: (t, n) => 0.005 * (t - n),
  readyToShoot: (v, t) => t > 0 && Math.abs(v - t) <= t * 0.03,
};
const raw = (a) => (a.t === "array" ? a.v.items.map((x) => x.v) : a.v);
for (const d of DRILLS) {
  const sol = M.compile(d.solution), tpl = M.compile(d.template);
  let templateFails = false;
  for (const args of d.tests) {
    const r = M.callMethod(sol, d.method, args);
    const exp = reference[d.method](...args.map(raw));
    ok(r.t === d.returns && (typeof exp === "boolean" ? r.v === exp : Math.abs(r.v - exp) < 1e-9), `drill ${d.id}: solution ${JSON.stringify(args.map(raw))} -> ${r.v} (want ${exp})`);
    try { const t = M.callMethod(tpl, d.method, args); if (t.v !== r.v) templateFails = true; } catch { templateFails = true; }
  }
  ok(templateFails, `drill ${d.id}: the starting template should not already pass`);
}
// The classic mistake really is caught
ok(M.callMethod(M.compile("double average(int left, int right){ return (left + right) / 2; }"), "average", [I(100), I(101)]).v === 100, "drill average: int division mistake gives 100");

/* ---------- Level 3 ---------- */
for (const ch of CHALLENGES.filter((c) => c.mode !== "teleop")) {
  for (const rand of ch.startVary ? [0, 0.37, 0.5, 0.8, 1] : [0.5]) for (const battery of ch.battery === "random" ? [0.7, 0.85, 1] : [1]) {
    const r = S.runToEnd(ch.solution, ch, { battery, rand });
    const w = r.world;
    ok(!r.error && r.result && r.result.pass, `challenge ${ch.id}: solution passes on battery ${battery} ` +
      `(${r.error ? "error line " + r.error.line + ": " + r.error.message : r.result ? r.result.goals.map((g) => g.text + "=" + g.state + (g.detail ? " " + g.detail : "")).join("; ") : "no result"}; robot at ${w.robot.x.toFixed(1)},${w.robot.y.toFixed(1)} heading ${(w.robot.h * 57.2958).toFixed(1)}; ${r.endReason})`);
  }
  const t = S.runToEnd(ch.template, ch, { battery: 0.85 });
  ok(!t.error, `challenge ${ch.id}: template runs without errors${t.error ? " (line " + t.error.line + ": " + t.error.message + ")" : ""}`);
  ok(!(t.result && t.result.pass), `challenge ${ch.id}: template should not already pass`);
}
// Timing-only driving should be unreliable on the encoder challenge
const enc = CHALLENGES.find((c) => c.id === "encoders");
const timed = enc.template.replace("// 1. Start both motors.", "left.setPower(0.5);\n        right.setPower(0.5);\n        sleep(1550);\n        left.setPower(0);\n        right.setPower(0);");
ok(S.runToEnd(timed, enc, { battery: 1 }).result.pass && !S.runToEnd(timed, enc, { battery: 0.7 }).result.pass, "challenge encoders: sleep() timing passes on a full battery but fails on a weak one");
// Common mistakes give helpful errors
const first = CHALLENGES[0];
const badName = S.runToEnd(first.template.replace('"left"', '"Left"'), first);
ok(badName.error && /Did you mean "left"/.test(badName.error.message), "wrong device name suggests the right one");
const rtpOrder = CHALLENGES.find((c) => c.id === "rtp");
const wrongOrder = S.runToEnd(rtpOrder.template.replace("// 1. setTargetPosition(target) on both motors", "left.setMode(DcMotor.RunMode.RUN_TO_POSITION);"), rtpOrder);
ok(wrongOrder.error && /TargetPositionNotSet/.test(wrongOrder.error.message), "RUN_TO_POSITION before a target throws like the real SDK");
const stuck = S.runToEnd(first.template.replace("// Drive forward into the parking zone, then stop.", "while (true) { }"), first);
ok(stuck.error && /stuck in a loop/.test(stuck.error.message), "busy loop without time is caught");
const early = S.runToEnd(first.solution.replace("        waitForStart();\n", ""), first);
ok(early.world.log.some((l) => /before START/.test(l.text)) || early.error, "moving before waitForStart is flagged");

// Links into the Code Lab from anywhere on the site lead to something that exists
{
  const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), lists = { learn: LESSONS, debug: DEBUG, write: DRILLS, drive: [...CHALLENGES, OWN] };
  const files = ["assets/js", "assets/js/pages", "tools"].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => /\.(js|py)$/.test(f)).map((f) => path.join(root, d, f)));
  for (const f of files) for (const [, tab, id] of fs.readFileSync(f, "utf8").matchAll(/codelab\.html#(learn|debug|write|drive)-([a-z0-9-]+)/g)) ok(lists[tab].some((x) => x.id === id), `${path.basename(f)} links to codelab.html#${tab}-${id}, which doesn't exist`);
}

/* ---------- Your own code: parts and libraries teams really use ---------- */
{
  const tele = (body, fields = "") => `@TeleOp public class A extends LinearOpMode { ${fields} public void runOpMode() { ${body} waitForStart(); telemetry.addData("ok", 1); telemetry.update(); } }`;
  const tryIt = (src) => { try { const r = S.createRun(src, { ...OWN, mode: "teleop" }, { battery: 1 }); r.advance(2); return r.error ? r.error.message : r.world.telemetry.join("|"); } catch (e) { return e.message; } };
  for (const [what, body] of [["ServoImplEx", 'ServoImplEx s = hardwareMap.get(ServoImplEx.class, "claw"); s.setPwmRange(new PwmControl.PwmRange(500, 2500)); s.setPosition(0.5);'], ["NormalizedColorSensor", 'NormalizedColorSensor c = hardwareMap.get(NormalizedColorSensor.class, "c"); NormalizedRGBA k = c.getNormalizedColors(); telemetry.addData("r", k.red);'],
    ["RevColorSensorV3", 'RevColorSensorV3 c = hardwareMap.get(RevColorSensorV3.class, "c"); telemetry.addData("d", c.getDistance(DistanceUnit.CM));'], ["AnalogInput", 'AnalogInput a = hardwareMap.get(AnalogInput.class, "pot"); telemetry.addData("v", a.getVoltage());'], ["LED", 'LED l = hardwareMap.get(LED.class, "g"); l.enable(true);']]) ok(/ok : 1/.test(tryIt(tele(body))), `${what} works on the open field: ${tryIt(tele(body))}`);
  for (const [name, body] of [["Road Runner", "MecanumDrive d = new MecanumDrive(hardwareMap, new Pose2d(0, 0, 0));"], ["Pedro Pathing", "Follower f = Constants.createFollower(hardwareMap);"], ["FTC Dashboard", "FtcDashboard d = FtcDashboard.getInstance();"], ["FTCLib", "PIDController p = new PIDController(0.1, 0, 0);"], ["a camera", "VisionPortal v = null;"], ["Road Runner", "Actions.runBlocking(null);"], ["older way to read the IMU", "Orientation o = null;"]]) ok(tryIt(tele(body)).includes(name), `add-on message names ${name}: ${tryIt(tele(body))}`);
  ok(/FTCLib/.test(tryIt("public class A extends CommandOpMode { public void initialize() { } }")), "a CommandOpMode says it needs FTCLib");
  ok(/Kotlin/.test(tryIt("class A : LinearOpMode() { override fun runOpMode() { } }")), "Kotlin is recognized");
  ok(/ok : 1/.test(tryIt(tele("// fun game (not Kotlin)\n"))), "the word fun in a comment is fine");
  const said = (body, fields) => tryIt(tele(body, fields));
  ok(/^n : 1 \| m : 2/.test(said('telemetry.addData("n", 1).addData("m", 2); telemetry.update(); sleep(10);')) || /n : 1 \| m : 2/.test(said('telemetry.addData("n", 1).addData("m", 2);')), "addData can be chained: " + said('telemetry.addData("n", 1).addData("m", 2);'));
  ok(/^score : 7\|ok : 1/.test(said('telemetry.setAutoClear(false); Telemetry.Item it = telemetry.addData("score", 1); telemetry.update(); it.setValue(7); telemetry.update();')), "setAutoClear(false) keeps lines, and setValue changes one: " + said('telemetry.setAutoClear(false); Telemetry.Item it = telemetry.addData("score", 1); telemetry.update(); it.setValue(7); telemetry.update();'));
  ok(/s : C\|/.test(said('S s = S.B; telemetry.addData("s", s.next());', "enum S { A(1), B(2), C(3); final int t; S(int t) { this.t = t; } S next() { return values()[(ordinal() + 1) % values().length]; } }")), "values() and ordinal() inside an enum");
  ok(/ok : 1/.test(said('CRServo r = hardwareMap.crservo.get("roller"); TouchSensor t = hardwareMap.touchSensor.get("stop");')), "hardwareMap.crservo and touchSensor");
  ok(/90° +ok : 1/.test(said('telemetry.addLine("90\\u00b0 ").addData("ok", 1);')), "a unicode escape makes the right character: " + said('telemetry.addLine("90\\u00b0 ").addData("ok", 1);'));
  ok(/b : 101\|h : ff\|/.test(said('telemetry.addData("b", Integer.toBinaryString(5)); telemetry.addData("h", Integer.toHexString(255));')), "toBinaryString and toHexString");
  ok(/m : 3\|/.test(said('Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.merge("a", 2, Integer::sum); telemetry.addData("m", m.get("a"));')), "Map.merge: " + said('Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.merge("a", 2, Integer::sum); telemetry.addData("m", m.get("a"));'));
  ok(/for loop/.test(said("List<Integer> l = new ArrayList<>(); l.stream();")), "streams explain themselves");
  ok(/older Java/.test(said("String q = switch (2) { default -> 1; };")), "a switch with a value explains itself");
  // A team's own class with the same name as a library's still works
  ok(/ok : 1/.test(tryIt(tele("PIDController p = new PIDController(); telemetry.addData(\"k\", p.k);") + " class PIDController { double k = 2; }")), "your own PIDController class is used, not the library message");
}

/* ---------- TeleOp: an autopilot drives the gamepad to prove each challenge can be finished ---------- */
const wrapRad = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function autopilot(ch, src, scheme, path, seconds = 110) {
  const input = S.newInput(), run = S.createRun(src, ch, { input, battery: 1 });
  let i = 0, hold = 0;
  for (let k = 0; k < seconds * 50 && !run.over; k++) {
    const w = run.world, rb = w.robot, g = input.g1;
    Object.assign(g, S.blankPad());
    const st = path[i];
    if (st && w.started) {
      if (st.press) { g[st.press] = hold < 0.1; hold += 0.02; if (hold > 0.8) { i++; hold = 0; } }
      else {
        const p = st.claw ? w.clawPoint() : rb, dx = st.x - p.x, dy = st.y - p.y, dist = Math.hypot(dx, dy);
        if (dist < (st.tol || 4)) { i++; }
        else if (scheme === "mecanum") {
          const f = -dx * Math.sin(rb.h) + dy * Math.cos(rb.h), sr = dx * Math.cos(rb.h) + dy * Math.sin(rb.h), m = Math.max(Math.abs(f), Math.abs(sr)), sp = clampN(dist * 0.05, 0.15, 0.6);
          g.ly = -(f / m) * sp; g.lx = (sr / m) * sp; g.rx = clampN(rb.h * 1.2, -0.3, 0.3);
        } else {
          const err = wrapRad(Math.atan2(-dx, dy) - rb.h), t = clampN(err * 1.2, -0.45, 0.45);
          const fwd = Math.abs(err) > 0.35 ? 0 : clampN(dist * 0.04, 0.12, st.slow ? 0.3 : 0.6) * Math.cos(err);
          if (scheme === "tank") { g.ly = -(fwd - t); g.ry = -(fwd + t); }
          else { g.ly = -fwd; g.rx = -t; if (st.slow) { g.rb = true; g.ly = -fwd / 0.4 * 0.4; } }
        }
      }
    }
    run.advance(0.02);
  }
  return run;
}
const TELE = {
  tank: { scheme: "tank", path: [{ x: 72, y: 60 }, { x: 112, y: 100 }, { x: 26, y: 122, tol: 3 }] },
  arcade: { scheme: "arcade", path: [{ x: 104, y: 24 }, { x: 112, y: 46 }, { x: 112, y: 72 }, { x: 50, y: 72 }, { x: 30, y: 96 }, { x: 36, y: 122 }, { x: 110, y: 125, tol: 3 }] },
  mecanumtele: { scheme: "mecanum", path: [{ x: 24, y: 64 }, { x: 120, y: 64 }, { x: 72, y: 122, tol: 3 }] },
  toggle: { scheme: "arcade", path: [{ x: 72, y: 80, claw: true, tol: 3 }, { press: "a" }, { x: 124, y: 124, claw: true, tol: 4 }, { press: "a" }] },
};
for (const ch of CHALLENGES.filter((c) => c.mode === "teleop")) {
  const plan = TELE[ch.id];
  ok(plan, `teleop ${ch.id}: has an autopilot plan in the test`);
  if (!plan) continue;
  const run = autopilot(ch, ch.solution, plan.scheme, plan.path);
  const w = run.world;
  ok(!run.error && run.result && run.result.pass, `teleop ${ch.id}: solution can finish the challenge (${run.error ? "error line " + run.error.line + ": " + run.error.message : run.result ? run.result.goals.map((g) => g.text + "=" + g.state).join("; ") : "not finished, reason " + run.endReason}; robot at ${w.robot.x.toFixed(1)},${w.robot.y.toFixed(1)}, cp ${w.cp}, wall hits ${w.wallHits})`);
  const t = autopilot(ch, ch.template, plan.scheme, plan.path, 6);
  ok(!t.error, `teleop ${ch.id}: template runs without errors${t.error ? " (line " + t.error.line + ": " + t.error.message + ")" : ""}`);
  ok(!(t.result && t.result.pass), `teleop ${ch.id}: template should not already pass`);
}
// The flicker bug really flickers: holding A in the naive version toggles many times
const tog = CHALLENGES.find((c) => c.id === "toggle");
const naive = tog.solution.replace("if (gamepad1.a && !lastA) {", "if (gamepad1.a) {");
{
  const input = S.newInput(), run = S.createRun(naive, tog, { input }); let flips = 0, last = null;
  for (let k = 0; k < 80; k++) { input.g1.a = k > 30 && k < 45; run.advance(0.02); const tgt = run.world.servos.claw.target; if (last !== null && tgt !== last) flips++; last = tgt; }
  ok(flips > 2, `naive toggle flickers when A is held (${flips} flips)`);
}

/* ---------- engine features ---------- */
{
  const ch0 = { start: { x: 72, y: 40, h: 0 }, zones: [], goals: [] };
  const src = `public class T extends LinearOpMode {
    DcMotor left;
    public void runOpMode() {
        left = hardwareMap.get(DcMotor.class, "left");
        waitForStart();
        int count = 0;
        count = count + 2;
        left.setPower(0.2);
    }
}`;
  const run = S.createRun(src, ch0); run.pause(); run.advance(0.1);
  const lines = [run.pausedLine];
  for (let k = 0; k < 4; k++) { run.step(); run.advance(1); lines.push(run.pausedLine); }
  ok(JSON.stringify(lines) === "[4,5,6,7,8]", `step mode runs one line at a time (${lines})`);
  const snap = run.interp.snapshot();
  ok(snap.method === "runOpMode" && snap.locals.some((l) => l.name === "count" && l.v.v === 2) && snap.fields.some((f) => f.name === "left"), "variable snapshot shows locals, fields, and the method");
}
{
  const it = `@TeleOp(name = "It")
public class It extends OpMode {
    DcMotor left, right;
    int loops = 0;
    @Override
    public void init() { left = hardwareMap.get(DcMotor.class, "left"); right = hardwareMap.get(DcMotor.class, "right"); right.setDirection(DcMotor.Direction.REVERSE); }
    @Override
    public void loop() { loops++; left.setPower(0.3); right.setPower(0.3); }
}`;
  const chT = { mode: "teleop", start: { x: 72, y: 20, h: 0 }, zones: [], goals: [] };
  const run = S.createRun(it, chT); for (let k = 0; k < 50; k++) run.advance(0.02);
  ok(!run.error && run.world.robot.y > 25 && run.interp.cls.vars.get("loops").v.v > 20, "OpMode with init() and loop() runs loop() repeatedly");
  const bad = S.createRun(it.replace("loops++;", "loops++; sleep(100);"), chT); for (let k = 0; k < 50; k++) bad.advance(0.02);
  ok(bad.error && /sleep\(\) isn't allowed/.test(bad.error.message), "sleep() inside loop() gives a helpful error");
}
{
  const imuSrc = CHALLENGES.find((c) => c.id === "turn").solution;
  ok(/imu\.initialize\(new IMU\.Parameters\(new RevHubOrientationOnRobot/.test(imuSrc), "IMU templates initialize the IMU like real code");
}
{
  /* small Java programs: what the engine prints must match real Java */
  const run = (body) => { try { return MJ.toStr(MJ.callMethod(MJ.compile(`public class T { String f() { ${body} } }`), "f", [])); } catch (e) { return "ERR " + e.message; } };
  const same = (body, want) => ok(run(body) === want, `Java: ${body} gives ${want} (got ${run(body)})`);
  same('return "" + 0xFF;', "255");
  same('int x = (int) 1e20; return "" + x;', "2147483647");
  same("char c = 'a'; c++; return \"\" + c;", "b");
  same('return "" + "apple".compareTo("banana");', "-1");
  same('int[] a = {1, 2, 3}; int i = 0; a[i++] += 5; return a[0] + "," + a[1] + "," + i;', "6,2,1");
  same('int[] a = {1, 2, 3}; int i = 0; a[i++]++; return a[0] + "," + a[1] + "," + i;', "2,2,1");
  same('int i = 0; int[] a = {0, 0, 0}; a[i++] = i; return a[0] + "," + a[1];', "1,0");
  same('return "a".toString() + String.valueOf(2.0);', "a2.0");
  ok(/needs 1 value|needs a value|needs/.test(run('return "" + Math.abs();')), "a missing value gives a clear message");
  ok(/doesn't have a method called constructor/.test(run('return "a".constructor();')), "names from JavaScript don't leak into Java");
  const arg = { t: "array", v: { elem: "int", items: [{ v: 3, t: "int" }] } };
  MJ.callMethod(MJ.compile("public class T { int f(int[] a) { a[0] = 99; return a[0]; } }"), "f", [arg]);
  ok(arg.v.items[0].v === 3, "code that changes its input array can't spoil the next test");
}
{
  const src = `public class T extends OpMode { int n = 0; public void init() { telemetry.addData("State", "ready"); } public void loop() { n++; telemetry.addData("Loops", n); } }`;
  const run = S.createRun(src, { mode: "teleop", devices: { left: "motor" }, start: { x: 72, y: 40, h: 0 }, zones: [], goals: [] });
  run.advance(0.2); ok(/ready/.test(run.world.telemetry.join()), "OpMode shows telemetry from init() by itself");
  run.advance(1); ok(/Loops : \d+/.test(run.world.telemetry.join()), "OpMode shows telemetry from loop() by itself");
  const nap = S.createRun(`public class T extends LinearOpMode { public void runOpMode() { waitForStart(); sleep(5000); telemetry.addLine("x"); } }`, { devices: { left: "motor" }, start: { x: 72, y: 40, h: 0 }, zones: [], goals: [] });
  nap.advance(1); nap.freeze(); const t0 = nap.world.t; nap.advance(1);
  ok(nap.world.t === t0 && nap.paused, "Pause stops the clock right away, even during sleep()");
  nap.resume(); nap.advance(1); ok(nap.world.t > t0 + 0.9, "Continue carries on after a pause");
}
/* ---------- your own classes, lists, enums with values, try/catch ---------- */
{
  const all = (members) => { try { return MJ.toStr(MJ.callMethod(MJ.compile(`public class T { ${members} }`), "f", [])); } catch (e) { return "ERR " + e.message; } };
  const same = (what, members, want) => { const got = all(members); ok(got === want, `${what}: wanted ${want}, got ${got}`); };
  const fails = (what, members, re) => { const got = all(members); ok(got.startsWith("ERR") && re.test(got), `${what}: got ${got}`); };
  same("constructor and fields", `class P { double x, y = 2; P(double x) { this.x = x; } double sum() { return x + y; } } String f() { P a = new P(3), b = new P(10); a.y = 5; return a.sum() + " " + b.sum(); }`, "8.0 12.0");
  same("constructor calls another", `class P { int a, b; P() { this(1, 2); a++; } P(int a, int b) { this.a = a; this.b = b; } } String f() { P p = new P(); return p.a + "," + p.b; }`, "2,2");
  same("inheritance order", `static String log = ""; static class A { A() { log += "A"; hi(); } void hi() { log += "a"; } } static class B extends A { int n = 5; B() { super(); log += "B" + n; } void hi() { log += "b" + n; } } String f() { new B(); return log; }`, "Ab0B5");
  same("super.method()", `class A { String who() { return "A"; } String hi() { return "hi " + who(); } } class B extends A { String who() { return "B" + super.who(); } } String f() { A x = new B(); return x.hi(); }`, "hi BA");
  same("interface and default method", `interface S { double area(); default String show() { return "area " + area(); } } class Sq implements S { double s = 3; public double area() { return s * s; } } String f() { S s = new Sq(); return s.show(); }`, "area 9.0");
  same("static counter", `static class C { static int n = 0; final int id; C() { id = ++n; } static int count() { return n; } } String f() { new C(); C c = new C(); return c.id + "/" + C.count() + "/" + C.n; }`, "2/2/2");
  same("objects are shared, not copied", `class P { int v; } void bump(P p) { p.v += 5; } String f() { P a = new P(), b = a; bump(b); a.v++; return a.v + " " + (a == b) + " " + a.equals(new P()); }`, "6 true false");
  same("array of objects", `class P { int v; P(int v) { this.v = v; } } String f() { P[] l = {new P(1), new P(2)}; int s = 0; for (P p : l) s += p.v; l[1].v = 9; P[] e = new P[2]; return s + " " + l[1].v + " " + (e[0] == null); }`, "3 9 true");
  same("toString", `class P { int x = 4; public String toString() { return "P(" + x + ")"; } } String f() { P p = new P(); String s = "it is "; s += p; return s + "! " + p; }`, "it is P(4)! P(4)");
  same("methods with the same name", `String g(int a) { return "int"; } String g(double a) { return "double"; } String g(String a) { return "text"; } String f() { return g(1) + g(1.0) + g("x"); }`, "intdoubletext");
  same("any number of values", `int sum(int... v) { int s = 0; for (int x : v) s += x; return s; } String f() { return sum() + " " + sum(1) + " " + sum(1, 2, 3) + " " + sum(new int[]{4, 5}); }`, "0 1 6 9");
  same("class uses the OpMode's variables", `int k = 3; class A { int k2() { return k * 2 + g(); } } int g() { return 100; } String f() { return "" + new A().k2(); }`, "106");
  same("enum with values", `enum L { LOW(1, 0.5), HIGH(4, 1); final int t; final double p; L(int t, double p) { this.t = t; this.p = p; } double both() { return t * p; } boolean top() { return this == HIGH; } } String f() { L x = L.HIGH; String s = ""; for (L l : L.values()) s += l.name() + l.t; switch (x) { case HIGH: s += "!"; break; default: s += "?"; } return s + x.both() + x.top() + L.valueOf("LOW").ordinal() + x.name(); }`, "LOW1HIGH4!4.0true0HIGH");
  same("list", `String f() { List<Integer> a = new ArrayList<>(); a.add(5); a.add(7); a.add(1, 6); a.set(0, 4); a.remove(2); int s = 0; for (int x : a) s += x; return a + " " + s + " " + a.size() + a.contains(6) + a.indexOf(6) + a.get(1); }`, "[4, 6] 10 2true16");
  same("list of doubles keeps doubles", `String f() { ArrayList<Double> a = new ArrayList<Double>(); a.add(2.0); a.add(0.5); Collections.sort(a); return a + "" + Collections.max(a) + (a.get(0) + a.get(1)); }`, "[0.5, 2.0]2.02.5");
  same("sort with a rule", `class P { String n; double x; P(String n, double x) { this.n = n; this.x = x; } } String f() { List<P> l = new ArrayList<>(); l.add(new P("a", 3)); l.add(new P("b", 1)); l.add(new P("c", 2)); l.sort((p, q) -> Double.compare(p.x, q.x)); String s = ""; for (P p : l) s += p.n; return s; }`, "bca");
  same("Comparator", `class P { String n; double x; P(String n, double x) { this.n = n; this.x = x; } double x() { return x; } } String show(List<P> l) { String s = ""; for (P p : l) s += p.n; return s; } String f() { List<P> l = new ArrayList<>(Arrays.asList(new P("a", 3), new P("c", 1), new P("b", 1))); l.sort(Comparator.comparingDouble(p -> p.x)); String s = show(l); l.sort(Comparator.comparingDouble(P::x).reversed()); s += " " + show(l); l.sort(Comparator.comparingDouble((P p) -> p.x).thenComparing(p -> p.n)); List<Integer> k = new ArrayList<>(Arrays.asList(2, 3, 1)); k.sort(Comparator.reverseOrder()); Collections.sort(l, Comparator.comparing(p -> p.n)); return s + k + show(l) + Collections.max(l, Comparator.comparingDouble(p -> p.x)).n; }`, "cba acb[3, 2, 1]abca");
  same("map", `String f() { Map<String, Integer> m = new HashMap<>(); m.put("a", 1); m.put("b", 2); m.put("a", 9); int s = 0; for (Map.Entry<String, Integer> e : m.entrySet()) s += e.getValue(); for (String k : m.keySet()) s += k.length(); return s + " " + m.get("z") + m.getOrDefault("z", 7) + m.containsKey("b") + m.size(); }`, "13 null7true2");
  same("enum as a map key", `enum S { A, B } String f() { Map<S, List<Integer>> m = new HashMap<>(); m.put(S.A, new ArrayList<>()); m.get(S.A).add(3); return "" + m.get(S.A).get(0) + m.containsKey(S.B); }`, "3false");
  same("queue and stack", `String f() { Deque<Integer> q = new ArrayDeque<>(); q.add(1); q.add(2); q.addFirst(0); Stack<Integer> s = new Stack<>(); s.push(1); s.push(2); return "" + q.poll() + q.peek() + q.size() + s.pop() + s.peek() + s.size(); }`, "012211");
  same("arrays in arrays", `String f() { int[][] g = new int[2][3]; g[1][2] = 5; double[][] h = {{1}, {2, 3}}; String[] w = new String[1]; return g[1][2] + "" + g[0].length + h[1][1] + h.length + w[0] + Arrays.toString(g[1]); }`, "533.02null[0, 0, 5]");
  same("try, catch, finally", `String f() { String s = ""; try { int[] a = new int[2]; a[2] = 1; s += "no"; } catch (ArrayIndexOutOfBoundsException e) { s += "caught"; } finally { s += "!"; } try { throw new IllegalStateException("boom"); } catch (Exception e) { s += e.getMessage(); } return s; }`, "caught!boom");
  same("finally runs before return", `static String log = ""; int g() { try { return 1; } finally { log += "F"; } } String f() { return g() + log; }`, "1F");
  same("catch the right one", `String f() { try { try { int x = 1 / 0; } catch (NullPointerException e) { return "wrong"; } } catch (ArithmeticException e) { return "right"; } return "none"; }`, "right");
  same("lambdas", `interface Op { double go(double a, double b); } double use(Op o) { return o.go(6, 3); } String f() { double k = 10; Runnable r = () -> {}; r.run(); return use((a, b) -> a / b) + " " + use((a, b) -> { double c = a - b; return c * k; }) + " " + use(Math::max); }`, "2.0 30.0 6.0");
  same("anonymous class", `interface A { int go(); } String f() { final int n = 4; A a = new A() { int k = 2; public int go() { return n * k; } }; return "" + a.go(); }`, "8");
  same("instanceof and casts", `class A {} class B extends A { int z = 7; } String f() { A a = new B(), c = new A(); return (a instanceof B) + "" + (c instanceof B) + ((B) a).z + (null instanceof A) + (double) 1 + (int) 2.9; }`, "truefalse7false1.02");
  same("bits", `String f() { int a = 6; a |= 1; a <<= 2; long b = 1L << 40; return a + " " + (a & 12) + " " + (5 ^ 1) + " " + ~5 + " " + (-16 >> 2) + " " + (-16 >>> 28) + " " + b + (true ^ false) + 0b101; }`, "28 12 4 -6 -4 15 1099511627776true5");
  same("labels", `String f() { int n = 0; out: for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) { if (j == 2) continue out; if (i == 3) break out; n++; } return "" + n; }`, "6");
  same("text tools", `String f() { StringBuilder b = new StringBuilder("a"); b.append(1).append(2.5).append('c'); return b + " " + b.length() + " " + "a,b,,".split(",").length + String.join("-", "x", "y") + "robot".lastIndexOf("o") + Integer.valueOf(5) + Math.floorMod(-1, 4); }`, "a12.5c 6 2x-y353");
  same("linked nodes", `class N { int v; N next; N(int v, N next) { this.v = v; this.next = next; } } String f() { N n = null; for (int i = 0; i < 3; i++) n = new N(i, n); String s = ""; for (N x = n; x != null; x = x.next) s += x.v; return s; }`, "210");
  same("a value named like a field", `class A { int n = 1; int g(int n) { return this.n * 10 + n; } } String f() { return "" + new A().g(2); }`, "12");
  same("a helper class outside the main one", `int one() { return 1; } String f() { return "" + new H().two(one()); } } class H { int two(int a) { return a + 1; }`, "2");
  fails("wrong constructor values", `class P { P(int a) {} } String f() { new P(); return ""; }`, /new P needs 1 value/);
  fails("missing method gets a hint", `class P { void drive() {} } String f() { new P().drvie(); return ""; }`, /Did you mean drive/);
  fails("missing field gets a hint", `class P { int speed; } String f() { return "" + new P().sped; }`, /Did you mean speed/);
  fails("abstract class", `abstract class A { abstract void go(); } String f() { new A(); return ""; }`, /abstract/);
  fails("interface method missing", `interface A { void go(); } class B implements A { } String f() { new B(); return ""; }`, /doesn't have the method go/);
  fails("list of a small type", `String f() { List<int> a = new ArrayList<>(); return ""; }`, /capital letter/);
  fails("list position", `String f() { List<Integer> a = new ArrayList<>(); return "" + a.get(0); }`, /IndexOutOfBoundsException.*start at 0/);
  fails("wrong thing in a list", `String f() { List<Integer> a = new ArrayList<>(); a.add("x"); return ""; }`, /Each item in this list/);
  fails("final field", `class A { final int n = 1; } String f() { A a = new A(); a.n = 2; return ""; }`, /final/);
  fails("not static", `class A { void go() {} } String f() { A.go(); return ""; }`, /isn't static/);
  fails("null object", `class A { int n; } A a; String f() { return "" + a.n; }`, /NullPointerException/);
  fails("uncaught exception", `String f() { throw new IllegalStateException("arm jammed"); }`, /IllegalStateException: arm jammed/);
  fails("a mistake isn't caught by try", `String f() { try { int x = 2.5; } catch (Exception e) { return "hidden"; } return ""; }`, /whole numbers only/);
  fails("a class that makes itself forever", `class A { A a = new A(); } String f() { new A(); return ""; }`, /StackOverflowError/);
  fails("lambda with too many values", `interface O { int g(int a); } String f() { O o = (a, b) -> a; return "" + o.g(1); }`, /takes 2 values/);
  fails("bad cast", `class A {} class B extends A {} String f() { A a = new A(); B b = (B) a; return ""; }`, /ClassCastException/);
  // whole robot programs, the way teams write them
  const robot = (body, rest = "", ch = {}) => S.runToEnd(`package org.firstinspires.ftc.teamcode;\nimport com.qualcomm.robotcore.hardware.*;\n@Autonomous(name = "T")\npublic class T extends LinearOpMode { DcMotorEx left, right; ${rest} public void runOpMode() throws InterruptedException { left = hardwareMap.get(DcMotorEx.class, "left"); right = (DcMotorEx) hardwareMap.get(DcMotor.class, "right"); right.setDirection(DcMotorSimple.Direction.REVERSE); waitForStart(); ${body} telemetry.update(); } }`, { devices: { left: "motor", right: "motor", imu: "imu" }, start: { x: 72, y: 30, h: 0 }, zones: [], goals: [], ...ch }, { battery: 1 });
  const shows = (what, r, re) => ok(!r.error && re.test(r.world.telemetry.join("|")), `${what}: ${r.error?.message || r.world.telemetry.join("|") || "no telemetry"}`);
  shows("a PID class drives the robot", robot(`PID pid = new PID(0.005, 0.0002); ElapsedTime t = new ElapsedTime(); while (opModeIsActive() && t.seconds() < 4) { double p = Range.clip(pid.update(1000 - left.getCurrentPosition()), -0.6, 0.6); left.setPower(p); right.setPower(p); } telemetry.addData("near", Math.abs(1000 - left.getCurrentPosition()) < 60);`, `static class PID { final double kP, kD; double last; ElapsedTime dt = new ElapsedTime(); PID(double kP, double kD) { this.kP = kP; this.kD = kD; } double update(double e) { double s = Math.max(dt.seconds(), 0.001), out = kP * e + kD * (e - last) / s; last = e; dt.reset(); return out; } }`), /near : true/);
  shows("a robot class that gets the OpMode", robot(`Bot bot = new Bot(this); bot.go(0.5, 500); telemetry.addData("moved", left.getCurrentPosition() > 200);`, `class Bot { LinearOpMode op; DcMotor l, r; Bot(LinearOpMode op) { this.op = op; l = op.hardwareMap.get(DcMotor.class, "left"); r = op.hardwareMap.get(DcMotor.class, "right"); } void go(double p, long ms) { for (DcMotor m : new DcMotor[]{l, r}) m.setPower(p); op.sleep(ms); l.setPower(0); r.setPower(0); } }`), /moved : true/);
  shows("timer in milliseconds", robot(`ElapsedTime t = new ElapsedTime(ElapsedTime.Resolution.MILLISECONDS); sleep(300); telemetry.addData("ok", t.time() > 290 && t.time() < 400);`), /ok : true/);
  shows("battery, current, and units", robot(`double v = hardwareMap.voltageSensor.iterator().next().getVoltage(); left.setPower(1); telemetry.addData("ok", v > 11 && v < 14.5 && left.getCurrent(CurrentUnit.AMPS) > 1); telemetry.addData("in", DistanceUnit.INCH.fromCm(25.4)); telemetry.addData("turn", AngleUnit.normalizeDegrees(270));`), /ok : true\|in : 10\.0\|turn : -90\.0/);
  shows("every motor at once", robot(`for (LynxModule h : hardwareMap.getAll(LynxModule.class)) h.setBulkCachingMode(LynxModule.BulkCachingMode.AUTO); List<DcMotorEx> all = Arrays.asList(left, right); all.forEach(m -> m.setPower(0.3)); sleep(400); telemetry.addData("n", all.size()); telemetry.addLine("p ").addData("L", left.getCurrentPosition() > 50).addData("R", right.getCurrentPosition() > 50);`), /n : 2\|p\s+L : true R : true/);
  const pad = S.createRun(`public class T extends OpMode { int n = 0, k = 0; Gamepad now = new Gamepad(), was = new Gamepad(); public void init() {} public void loop() { was.copy(now); now.copy(gamepad1); if (now.a && !was.a) n++; if (gamepad1.rightBumperWasPressed()) k++; telemetry.addData("n", n + "/" + k); } }`, { mode: "teleop", devices: { left: "motor" }, start: { x: 72, y: 40, h: 0 }, zones: [], goals: [] });
  for (const on of [false, true, true, false, true]) { pad.world.input.g1.a = pad.world.input.g1.rb = on; pad.advance(0.5); }
  ok(!pad.error && /n : 2\/2/.test(pad.world.telemetry.join()), `button presses count once: ${pad.error?.message || pad.world.telemetry.join()}`);
  const base = S.runToEnd(`abstract class Base extends LinearOpMode { DcMotor left; void setup() { left = hardwareMap.get(DcMotor.class, "left"); } abstract void go(); public void runOpMode() { setup(); waitForStart(); go(); telemetry.update(); } }\n@Autonomous public class Red extends Base { void go() { left.setPower(0.4); telemetry.addLine("red"); } }`, { devices: { left: "motor", right: "motor" }, start: { x: 72, y: 30, h: 0 }, zones: [], goals: [] }, { battery: 1 });
  shows("a shared base OpMode", base, /red/);
}
/* ---------- Integer, Double, and Boolean can be null; int, double, and boolean can't ---------- */
for (const [c, w] of [["Integer k; String f(){ return \"\"+k; }","null"],
  ["String f(){ Integer x=null; return \"\"+(x==null); }","true"],
  ["String f(){ Map<String,Integer> m=new HashMap<>(); Integer x=m.get(\"z\"); return x==null?\"none\":\"\"+x; }","none"],
  ["Double t=null; String f(){ if(t==null) t=2.0; return \"\"+(t+1); }","3.0"],
  ["String f(){ Double d=1.5; double e=d; Integer i=3; return \"\"+(d+e+i); }","6.0"],
  ["Boolean b; String f(){ return \"\"+(b==null); }","true"],
  ["Integer g(){ return null; } String f(){ return \"\"+g(); }","null"],
  ["String f(){ Integer x=null; int y=x; return \"\"+y; }","ERR NullPointerException"],
  ["String f(){ Integer x=null; return \"\"+(x+1); }","ERR NullPointerException"],
  ["int a; double d; boolean b; String s; String f(){ return a+\" \"+d+\" \"+b+\" \"+s; }","0 0.0 false null"],
  ["String f(){ Integer x=5; x++; x+=2; return x+\"\"+x.equals(8)+x.compareTo(3)+x.intValue(); }","8true18"],
  ["String g(Integer n){ return n==null?\"no\":\"\"+n; } String f(){ return g(null)+g(4); }","no4"],
  ["String f(){ Integer[] a=new Integer[2]; Double[] d={1.0,2.5}; return a[0]+\" \"+d[1]; }","null 2.5"],
  ["String f(){ int x=null; return \"\"; }","ERR x is an int, which"],
  ["String f(){ Long l=5L; Character c='x'; return \"\"+l+c; }","5x"]]) {
  let g; try { g = MJ.toStr(MJ.callMethod(MJ.compile(`public class T { ${c} }`), "f", [])); } catch (e) { g = "ERR " + e.message; }
  ok(w.startsWith("ERR") ? g.startsWith(w) : g === w, `${c}: wanted ${w}, got ${g}`);
}

/* ---------- "Your own code": parts come from the names in the program ---------- */
{
  const want = { fl: "frontLeft", LF: "frontLeft", leftFront: "frontLeft", left_front_drive: "frontLeft", motorFL: "frontLeft", FrontLeft: "frontLeft", rf: "frontRight", rightRear: "backRight", rr: "backRight", back_left_drive: "backLeft", lr: "backLeft", left_drive: "left", motorRight: "right", leftB: "backLeft", arm: null, left_lift: null, flywheel: null, motor0: null, leftSlide: null };
  for (const [k, v] of Object.entries(want)) ok(S.wheelOf(k) === v, `wheelOf ${k}: wanted ${v}, got ${S.wheelOf(k)}`);
  const own = (src, mode = "auto", start) => { const r = S.createRun(src, { ...OWN, mode, ...(start ? { start } : {}) }, { battery: 1 }); r.world.input.g1.ly = -0.5; for (let i = 0; i < 80 && !r.over; i++) r.advance(0.05); return r; };
  const t = own(OWN.template, "teleop"); ok(!t.error && t.world.drive === "mecanum" && t.world.robot.y > 60 && Math.abs(t.world.robot.x - 72) < 3, `the example drives forward: ${t.error?.message || t.world.robot.y}`);
  const two = (rev) => own(`@Autonomous public class A extends LinearOpMode { public void runOpMode() { DcMotor l = hardwareMap.dcMotor.get("left_drive"), r = hardwareMap.dcMotor.get("right_drive"); IMU i = hardwareMap.get(IMU.class, "imu"); CRServo c = hardwareMap.get(CRServo.class, "roller"); ${rev}.setDirection(DcMotor.Direction.REVERSE); waitForStart(); c.setPower(1); l.setPower(0.4); r.setPower(0.4); sleep(1000); l.setPower(0); r.setPower(0); telemetry.addData("yaw", Math.round(i.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES))); telemetry.update(); } }`, "auto", { x: 72, y: 30, h: 90 });
  for (const rev of ["l", "r"]) { const r = two(rev); ok(!r.error && r.world.robot.x < 60 && /yaw : 0/.test(r.world.telemetry.join()), `either side reversed drives forward, and the IMU starts at 0: ${r.error?.message || r.world.robot.x + " " + r.world.telemetry}`); }
  let msg = ""; try { msg = S.runToEnd(CHALLENGES[0].solution.replace(/"left"/, '"lefft"'), CHALLENGES[0], { battery: 1 }).error.message; } catch (e) { msg = e.message; }
  ok(/Did you mean "left"/.test(msg), `challenges still check names: ${msg}`);
}

/* ---------- every line is checked before the run, like Java's compiler ---------- */
{
  const early = (body, rest = "") => { try { S.createRun(`@TeleOp public class A extends LinearOpMode { double x; void help(int a) {} ${rest} public void runOpMode() { DcMotor left = hardwareMap.get(DcMotor.class, "left"); waitForStart(); ${body} } }`, { ...OWN, mode: "teleop" }, { battery: 1 }); return ""; } catch (e) { return e.message; } };
  // mistakes on lines that wouldn't have run
  for (const [code, re, rest] of [["if (gamepad1.b) spede = 3;", /can't find a variable called spede/], ["if (gamepad1.b) go();", /no method called go/], ["if (gamepad1.b) left.setPwer(1);", /Did you mean setPower/], ["if (gamepad1.b) { int q = 2.5; }", /whole numbers only/], ["if (gamepad1.b) { String s = 5; }", /s is a String/], ["if (gamepad1.b) { Foo f = null; }", /type called Foo/],
    ["if (gamepad1.b) { int a = 1; int a = 2; }", /already exists/], ["if (gamepad1.b) sleep(1.5);", /whole number of milliseconds/], ["if (gamepad1.b) help(1, 2);", /help needs 1 value/], ["if (gamepad1.b) help(2.5);", /parameter a of help/], ["return; left.setPower(0);", /can never run/], ["while (opModeIsActive()) { break; x = 1; }", /can never run/], ["if (gamepad1.b) { if (x) x = 1; }", /An if needs/],
    ["if (gamepad1.b) x = \"5\" * 2;", /needs numbers on both sides/], ["", /must return a double/, "double f(int a) { if (a > 1) return 2; }"], ["", /void, so it can't return/, "void f() { return 5; }"], ["if (gamepad1.b) new P().g();", /doesn't have a method called g/, "class P { void go() {} }"], ["if (gamepad1.b) x = new P(1).v;", /new P needs 0 values|new P needs no values/, "class P { double v; }"], ["if (gamepad1.b) x = P.v;", /isn't static/, "class P { double v; }"], ["if (gamepad1.b) K = 4;", /final/, "static final int K = 3;"],
    ["if (gamepad1.b) telemetry.addDat(\"a\", 1);", /Did you mean addData/], ["if (gamepad1.b) x = gamepad1.left_stick;", /doesn't have anything called left_stick/], ["int n = 3; if (gamepad1.b) x = n.length();", /An int doesn't have methods/], ["if (gamepad1.b) left.setMode(DcMotor.RunMode.RUN_TO_POS);", /RUN_TO_POS/]]) { const m = early(code, rest); ok(re.test(m), `checked early: ${code || rest}: got ${m || "nothing"}`); }
  // correct code that looks unusual must be let through
  for (const [code, rest] of [["for (;;) { if (isStopRequested()) return; idle(); }"], ["int i; for (i = 0; i < 3; i++) {} x = i;"], ["for (int i = 0; i < 2; i++) {} for (int i = 0; i < 2; i++) {}"], ["{ int a = 1; } { int a = 2; }"], ["x = 'a' + 1; char c = 'b'; c++; x += c;"], ["long t = 5; t += 2.5; int q = 7; q *= 1.5; q /= 2; x = q % 3;"], ["int k = (int) 2.5 + (int) x; short s = 4; byte b = 2; float f = 2; x = s + b + f;"],
    ["", "double f(int a) { while (true) { if (a > 3) return a; a++; } }"], ["", "double f(int a) { switch (a) { case 1: return 1; default: return 2; } }"], ["", "int f() { try { return 1; } catch (Exception e) { return 2; } }"], ["", "int f(int a) { if (a > 1) { return 1; } else if (a < 0) { throw new IllegalStateException(\"no\"); } else return 3; }"], ["", "int f(boolean a) { do { if (a) return 1; } while (true); }"], ["", "int f() { synchronizedName: while (true) { while (true) { break synchronizedName; } } return 4; }"],
    ["Runnable r = () -> { return; }; r.run();"], ["Comparator<Integer> c = (a, b) -> b - a; List<Integer> l = new ArrayList<>(Arrays.asList(1, 2)); l.sort(c); l.sort(Comparator.reverseOrder()); int n = l.get(0);"], ["Supplier<Double> s = () -> x; x = s.get(); BooleanSupplier b = () -> gamepad1.a; if (b.getAsBoolean()) x = 1;", ""], ["Integer n = null; if (n == null) n = 4; int m = n; x = n * 2; n++; boolean same = n.equals(m);"], ["Object o = 5; String t = \"a\" + o + null; boolean q = t.equals(o); t += 1; t += 'c';"],
    ["double[][] g = {{1, 2}, {3}}; int[] e = {}; x = g[0][1] + e.length; for (double[] row : g) for (double v : row) x += v;"], ["P p = new P(); p.next = new P(); p.next.v = 3; x = p.next.v + P.count + P.make().v; p.setV(2).setV(3);", "static class P { double v; P next; static int count; static P make() { return new P(); } P setV(double a) { v = a; return this; } }"], ["B b = new B(); x = b.v + b.get(); b.v = 2; A2 a = b; a.v++;", "abstract class A2 { protected double v = 1; abstract double get(); } class B extends A2 { double get() { return v + super.v; } }".replace("super.v", "this.v")],
    ["S2 s = S2.UP; s = s.next(); x = s.p + s.ordinal() + S2.values().length; switch (s) { case UP: x = 1; break; case DOWN: x = 2; }", "enum S2 { UP(1), DOWN(0.5); final double p; S2(double p) { this.p = p; } S2 next() { return this == UP ? DOWN : UP; } }"], ["Step s = new Step() { int n = 0; public boolean done() { n++; return n > x; } }; s.done(); Step q = () -> x > 1; q.done();", "interface Step { boolean done(); }"], ["final double z; if (gamepad1.a) z = 1; else z = 2; x = z;"], ["double x = 3; this.x = x; A.this.x = x + 1;"],
    ["DcMotorEx m = (DcMotorEx) left; m.setVelocity(5); DcMotorSimple q = left; q.setPower(0); x = m.getCurrent(CurrentUnit.AMPS);"], ["DcMotor[] all = {left, hardwareMap.dcMotor.get(\"right\")}; for (DcMotor m : all) { m.setPower(0); } all[0].setPower(0);"], ["ElapsedTime t = new ElapsedTime(); if (t.seconds() > 1 && t.milliseconds() < 5) t.reset(); telemetry.addData(\"t\", t);"], ["Map<String, List<Double>> m = new HashMap<>(); m.computeIfAbsent(\"a\", k -> new ArrayList<>()).add(1.0); for (Map.Entry<String, List<Double>> e : m.entrySet()) x += e.getValue().get(0);"], ["x = Math.max(1, 2.5); int r = (int) Math.round(x); long l = Math.round(x); int a = Math.abs(-3); int b = Math.max(a, r);"], ["int v = gamepad1.a ? 1 : 0; double w = gamepad1.a ? 1 : 0.5; String s = gamepad1.a ? \"on\" : null; x = v + w;"]]) { const m = early(code, rest); ok(!m, `correct code is let through: ${code || rest}: got ${m}`); }
}

/* ---------- lessons ---------- */
ok(LESSONS.length >= 10 && new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, "lessons have unique ids");
const lessonIds = new Set(LESSONS.map((l) => l.id));
for (const item of [...DEBUG, ...DRILLS, ...CHALLENGES]) ok(lessonIds.has(TOPIC_LESSON[item.topic]), `topic "${item.topic}" (${item.id}) links to a lesson`);
const TEACH = require("../assets/js/codelab-lessons.js"), EXTRA = require("../assets/js/codelab-extras.js");
for (const part of ["words", "more", "order"]) ok(Object.keys(EXTRA[part]).every((id) => lessonIds.has(id)), `extras: every "${part}" belongs to a lesson`);
for (const { id } of LESSONS) {
  ok((EXTRA.words[id] || []).length >= 3 && EXTRA.words[id].every(([w, x]) => w && /[.!]$/.test(x)), `lesson ${id} has words to know`);
  const t = EXTRA.more[id], o = EXTRA.order[id]; ok(t || o, `lesson ${id} has a harder program or steps to put in order`);
  if (o) ok(o.q && o.why && o.steps.length >= 4 && new Set(o.steps).size === o.steps.length, `lesson ${id}: the steps to order are all different`);
  if (!t) continue;
  const a = TEACH.runTry(S, t, t.code), b = TEACH.runTry(S, t, TEACH.solved(t));
  ok(!!a.error === (t.starts === "error") && !a.done && t.task && t.hint, `lesson ${id}, harder program: starts unfinished ${a.error?.message || ""}`);
  ok(b.done && !b.error, `lesson ${id}, harder program: "Show me" finishes it: ${b.error?.message || b.tel}`);
}
ok(Object.keys(TEACH.lessons).every((id) => lessonIds.has(id)), "every written lesson is in the list");
for (const { id } of LESSONS) {
  const l = TEACH.lessons[id];
  if (!l) { ok(false, `lesson ${id} has nothing written`); continue; }
  ok(l.goals.length >= 2 && l.parts.length >= 3 && l.slips.length >= 2 && l.recap.length >= 3 && l.quiz.length === 3, `lesson ${id} has every section`);
  ok(!l.after || (lessonIds.has(l.after) && LESSONS.findIndex((x) => x.id === l.after) < LESSONS.findIndex((x) => x.id === id)), `lesson ${id}: the lesson to do first comes earlier`);
  ok(l.quiz.every(([q, o, a, why]) => q && why && o.length === 3 && new Set(o).size === 3 && a >= 0 && a < 3), `lesson ${id}: each question has one right answer and a reason`);
  for (const p of l.parts) {
    ok(!p.fig || TEACH.figures[p.fig], `lesson ${id}: picture ${p.fig} exists`);
    if (!p.code) continue;
    try { M.lex(p.code); ok(true, ""); } catch (e) { ok(false, `lesson ${id} code doesn't tokenize: ${e.message}`); }
    const n = p.code.split("\n").length; ok((p.notes || []).every(([a, b, t]) => a >= 1 && a <= b && b <= n && t), `lesson ${id}: notes point at lines that exist (${p.h})`);
  }
  const t = l.try; if (!t) continue;
  const before = TEACH.runTry(S, t, t.code), after = TEACH.runTry(S, t, TEACH.solved(t));
  ok(!!before.error === (t.starts === "error"), `lesson ${id}: the starting program ${t.starts === "error" ? "stops with a message" : "runs"}: ${before.error?.message || ""}`);
  ok(!before.done, `lesson ${id}: the task isn't done before any changes`);
  ok(after.done && !after.error, `lesson ${id}: "Show me" finishes the task: ${after.error?.message || after.tel}`);
}

console.log(`\nCode Lab tests: ${passes} passed, ${fails} failed.`);
process.exit(fails ? 1 : 0);
