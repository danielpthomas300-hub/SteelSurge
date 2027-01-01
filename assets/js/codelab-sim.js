/* ==========================================================================
   Steel Surge Code Lab — robot simulator
   A top-down FTC field with a two-wheel (tank) drive robot that runs MiniJava
   OpModes. It models what matters for learning autonomous code:
     - motors with direction, power, encoders (goBILDA 312 rpm, 96 mm wheels),
       RUN_WITHOUT_ENCODER / RUN_USING_ENCODER / RUN_TO_POSITION / STOP_AND_RESET
     - a battery that changes from run to run (so timed driving isn't exact)
     - an IMU (yaw), a claw servo that can pick up a sample, a distance sensor on
       the front, a color sensor that looks at the floor, telemetry,
       sleep(), opModeIsActive(), ElapsedTime, and the 30-second autonomous timer
   Positions are in inches. The field is 144 × 144 with (0, 0) at the bottom-left.
   Heading 0° faces up the field; positive yaw turns left (counter-clockwise),
   like the real IMU.
   ========================================================================== */
(function (root) {
  "use strict";
  const MJ = root.MiniJava || (typeof require === "function" ? require("./minijava.js") : null);
  const { V, VOID, hostObj, CodeError, TICK } = MJ;

  const FIELD = 144, ROBOT = 18, HALF = ROBOT / 2, CLAW_REACH = 12;
  const TPR = 537.7, WHEEL_D = 3.78, TPI = TPR / (Math.PI * WHEEL_D);   // ≈ 45.3 ticks per inch
  const MAX_TPS = (312 / 60) * TPR;                                      // ≈ 2796 ticks per second at full power
  const TRACK = 15;                                                      // inches between left and right wheels
  const TAU = { BRAKE: 0.08, FLOAT: 0.3 };                               // how quickly wheels speed up / slow down
  const AUTO_SECONDS = 30, TELEOP_SECONDS = 120, START_DELAY_MS = 400, SETTLE_S = 0.8;
  const MEC_K = 14;          // half track + half wheelbase (inches), for mecanum turning
  const STRAFE_EFF = 0.85;   // mecanum wheels strafe a little slower than they drive
  /** Gamepad state the page fills in (keyboard, on-screen pad, or a real controller). */
  const blankPad = () => ({ lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, a: false, b: false, x: false, y: false, lb: false, rb: false, up: false, down: false, left: false, right: false, start: false, back: false, ls: false, rs: false });
  const newInput = () => ({ g1: blankPad(), g2: blankPad() });
  const COST = { cost: 1 }, COST2 = { cost: 2 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapDeg = (d) => { d = ((d + 180) % 360 + 360) % 360 - 180; return d === -180 ? 180 : d; };

  /* ---------- enums shared by every run ---------- */
  const ENUMS = {};
  function enumGroup(owner, group, names) {
    const f = {};
    names.forEach((n, i) => { f[n] = V(hostObj(`${owner}.${group}`, { m: { name: () => V(n, "String"), toString: () => V(n, "String"), ordinal: () => V(i, "int"), equals: (a) => V(a[0]?.v === f[n].v, "boolean") } }, { __enum: n, __group: group, __str: () => n }), "obj"); });
    ENUMS[`${owner}.${group}`] = f;
    return V(hostObj(`${owner}.${group}`, { f, m: { values: () => V({ elem: `${owner}.${group}`, items: Object.values(f) }, "array") } }), "obj");
  }
  const DIRECTION = enumGroup("DcMotor", "Direction", ["FORWARD", "REVERSE"]);
  const RUNMODE = enumGroup("DcMotor", "RunMode", ["RUN_WITHOUT_ENCODER", "RUN_USING_ENCODER", "RUN_TO_POSITION", "STOP_AND_RESET_ENCODER"]);
  const ZPB = enumGroup("DcMotor", "ZeroPowerBehavior", ["BRAKE", "FLOAT"]);
  const ANGLE = enumGroup("AngleUnit", "Unit", ["DEGREES", "RADIANS"]);
  const LOGO = enumGroup("RevHubOrientationOnRobot", "LogoFacingDirection", ["UP", "DOWN", "LEFT", "RIGHT", "FORWARD", "BACKWARD"]);
  const USB = enumGroup("RevHubOrientationOnRobot", "UsbFacingDirection", ["UP", "DOWN", "LEFT", "RIGHT", "FORWARD", "BACKWARD"]);
  const DISTANCE = enumGroup("DistanceUnit", "DistanceUnit", ["INCH", "CM", "MM", "METER"]);
  const PER_INCH = { INCH: 1, CM: 2.54, MM: 25.4, METER: 0.0254 };
  const RESOLUTION = enumGroup("ElapsedTime", "Resolution", ["SECONDS", "MILLISECONDS"]);
  const CACHING = enumGroup("LynxModule", "BulkCachingMode", ["OFF", "AUTO", "MANUAL"]);
  const CURRENT = enumGroup("CurrentUnit", "CurrentUnit", ["AMPS", "MILLIAMPS"]);
  const deg = (r) => (r * 180) / Math.PI, rad = (d) => (d * Math.PI) / 180, turn = (d, full) => { d %= full; return d > full / 2 ? d - full : d <= -full / 2 ? d + full : d; };
  const one = (fn) => (a, line, name) => { if (a.length !== 1) throw new CodeError(`${name} needs 1 value in the ( ), but got ${a.length}.`, line); return V(fn(numArg(a[0], line, name)), "double"); };
  // DistanceUnit.INCH.fromCm(10), AngleUnit.DEGREES.fromRadians(x), AngleUnit.normalizeDegrees(270)
  for (const [n, u] of Object.entries(DISTANCE.v.__f)) for (const [m, from] of [["fromInches", "INCH"], ["fromCm", "CM"], ["fromMm", "MM"], ["fromMeters", "METER"]]) { u.v.__m[m] = one((x) => (x / PER_INCH[from]) * PER_INCH[n]); u.v.__m[m.replace("from", "to")] = one((x) => (x / PER_INCH[n]) * PER_INCH[from]); }
  Object.assign(ANGLE.v.__f.DEGREES.v.__m, { fromRadians: one(deg), fromDegrees: one((x) => x), toRadians: one(rad), toDegrees: one((x) => x), normalize: one((x) => turn(x, 360)) });
  Object.assign(ANGLE.v.__f.RADIANS.v.__m, { fromRadians: one((x) => x), fromDegrees: one(rad), toRadians: one((x) => x), toDegrees: one(deg), normalize: one((x) => turn(x, 2 * Math.PI)) });
  const EYE_RANGE = 78.7, EYE_NOTHING = 322.4;   // inches: a 2 m sensor, and what it reads (8190 mm) when nothing is close enough
  const FLOOR = { tile: [92, 96, 94], blue: [58, 118, 334], red: [348, 92, 74], white: [612, 640, 628], yellow: [420, 388, 96] };
  const classToken = (n) => V(hostObj("Class", {}, { __classOf: n, __str: () => `${n}.class` }), "obj");
  const enumName = (x, group, line, what) => {
    if (x?.t === "obj" && x.v.__group === group) return x.v.__enum;
    throw new CodeError(`${what} needs a ${group} value, like ${group === "Direction" ? "DcMotor.Direction.REVERSE" : group === "RunMode" ? "DcMotor.RunMode.RUN_TO_POSITION" : group === "ZeroPowerBehavior" ? "DcMotor.ZeroPowerBehavior.BRAKE" : group === "DistanceUnit" ? "DistanceUnit.INCH" : "AngleUnit.DEGREES"}.`, line);
  };
  const numArg = (x, line, what) => {
    if (!x || !["int", "long", "double", "char"].includes(x.t)) throw new CodeError(`${what} needs a number${x ? `, but got a ${x.t === "String" ? "String (text)" : x.t}` : ""}.`, line);
    return x.v;
  };
  const argc = (a, n, line, what) => { if (a.length !== n) throw new CodeError(`${what} needs ${n === 0 ? "no values" : n + " value" + (n === 1 ? "" : "s")} in the ( ), but got ${a.length}.`, line); };
  /** Hardware calls take a little time on a real robot (about 1 ms each). */
  const hw = (fn, cost = COST) => (args, line, name, interp) => (function* () { yield cost; return fn(args, line, name, interp) ?? VOID; })();

  /* ---------- world ---------- */
  /** Which wheel a motor name means: "leftFront", "fl", "back_right_drive" -> frontLeft, backRight. "left_drive" -> left. Null when it's something else, like an arm. */
  function wheelOf(name) {
    const words = String(name).replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ").trim();
    if (/arm|lift|slide|intake|shoot|fly|launch|elevator|extend|wrist|climb|hang|odo|encoder|spin|roller|turret|viper|pivot|claw|feed|index|transfer/.test(words)) return null;
    const flat = words.replace(/ /g, ""), side = /left/.test(flat) ? "Left" : /right/.test(flat) ? "Right" : "", end = /front/.test(flat) ? "front" : /back|rear/.test(flat) ? "back" : "";
    if (side && end) return end + side;
    const short = flat.replace(/drive|motor|wheel|mtr|dt/g, "").replace(/^m([a-z]{2})$|^([a-z]{2})m$/, "$1$2");
    const two = { fl: "frontLeft", lf: "frontLeft", fr: "frontRight", rf: "frontRight", bl: "backLeft", lb: "backLeft", rl: "backLeft", lr: "backLeft", br: "backRight", rb: "backRight", rr: "backRight" }[short];
    if (two) return two;
    if (side) { const e = short.replace(/left|right/, ""); return e === "f" ? `front${side}` : e === "b" || e === "r" ? `back${side}` : e === "" ? side.toLowerCase() : null; }
    return { l: "left", r: "right" }[short] || null;
  }

  function createWorld(ch, opts = {}) {
    const battery = opts.battery ?? (ch.battery === "random" ? 0.7 + Math.random() * 0.3 : 1);
    const drift = ch.drift || 0;
    const s = { ...(ch.start || { x: 72, y: 16, h: 0 }) };
    // Some challenges start in a slightly different spot every run, so only a sensor can solve them
    const rand = opts.rand ?? (opts.battery != null ? 0.5 : Math.random());
    if (ch.startVary) for (const [k, d] of Object.entries(ch.startVary)) s[k] += (rand * 2 - 1) * d;
    const w = {
      ch, battery, start: s, t: 0, startT: null, started: false, stopRequested: false, programDone: false, clock0: 0,
      robot: { x: s.x, y: s.y, h: (s.h * Math.PI) / 180, v: 0, vs: 0, w: 0 },
      input: opts.input || newInput(), teleop: ch.mode === "teleop", iterative: false, barrierHit: false,
      drive: ch.devices && "frontLeft" in ch.devices ? "mecanum" : "tank",
      motors: {}, servos: {}, wheels: {}, yawOffset: ch.own ? s.h : 0, // a real IMU starts at 0, whichever way the robot faces
       devices: {}, telemetry: [], pending: [], log: [],
      spinners: {}, trail: [{ x: s.x, y: s.y }], wallHits: 0, movedBeforeStart: false, cp: 0,
      sample: ch.sample ? { x: ch.sample.x, y: ch.sample.y, held: false } : null,
    };
    const say = (kind, text) => w.log.push({ kind, text, t: w.t });

    /* motors */
    const makeMotor = (name) => {
      const m = { name, dir: 1, power: 0, mode: "RUN_WITHOUT_ENCODER", target: null, raw: 0, vel: 0, rawOffset: 0, zpb: "BRAKE" };
      w.motors[name] = m;
      const pos = () => Math.round(m.dir * (m.raw - m.rawOffset));
      const obj = hostObj("DcMotor", { m: {
        setPower: hw((a, line) => { argc(a, 1, line, "setPower"); const p = numArg(a[0], line, "setPower"); m.power = clamp(p, -1, 1); if (!w.started && p !== 0) w.powerBeforeStart = line; }),
        getPower: hw(() => V(m.mode === "STOP_AND_RESET_ENCODER" ? 0 : m.power, "double")),
        setDirection: hw((a, line) => { argc(a, 1, line, "setDirection"); m.dir = enumName(a[0], "Direction", line, "setDirection") === "REVERSE" ? -1 : 1; }),
        getDirection: hw(() => DIRECTION.v.__f[m.dir === 1 ? "FORWARD" : "REVERSE"]),
        getCurrentPosition: hw(() => V(pos(), "int")),
        setMode: hw((a, line) => {
          argc(a, 1, line, "setMode");
          const mode = enumName(a[0], "RunMode", line, "setMode");
          if (mode === "RUN_TO_POSITION" && m.target == null) throw new CodeError(`TargetPositionNotSetException: ${name} needs setTargetPosition(...) before you switch it to RUN_TO_POSITION.`, line);
          if (mode === "STOP_AND_RESET_ENCODER") { m.rawOffset = m.raw; m.vel *= 0.2; }
          m.mode = mode;
        }),
        getMode: hw(() => RUNMODE.v.__f[m.mode]),
        setTargetPosition: hw((a, line) => {
          argc(a, 1, line, "setTargetPosition");
          if (a[0].t === "double") throw new CodeError("setTargetPosition needs a whole number (int) of encoder ticks, but this is a double. Use (int) Math.round(...) to convert it.", line);
          m.target = numArg(a[0], line, "setTargetPosition");
        }),
        getTargetPosition: hw(() => V(m.target ?? 0, "int")),
        isBusy: hw(() => V(m.mode === "RUN_TO_POSITION" && m.power !== 0 && Math.abs((m.target ?? 0) - pos()) > (m.tol ?? 10), "boolean")),
        setZeroPowerBehavior: hw((a, line) => { m.zpb = enumName(a[0], "ZeroPowerBehavior", line, "setZeroPowerBehavior"); }),
        getZeroPowerBehavior: hw(() => ZPB.v.__f[m.zpb]),
        getVelocity: hw(() => V(Math.round(m.dir * m.vel), "double")),
        getCurrent: hw((a, line) => { argc(a, 1, line, "getCurrent"); const amps = 0.25 + 8.95 * Math.abs(m.power - (m.dir * m.vel) / MAX_TPS) * (m.power ? 1 : 0); return V(Math.round(amps * (enumName(a[0], "CurrentUnit", line, "getCurrent") === "MILLIAMPS" ? 1000 : 1) * 1000) / 1000, "double"); }),
        setTargetPositionTolerance: hw((a, line) => { argc(a, 1, line, "setTargetPositionTolerance"); m.tol = numArg(a[0], line, "setTargetPositionTolerance"); }), getTargetPositionTolerance: hw(() => V(m.tol ?? 10, "int")),
        setPIDFCoefficients: hw(() => {}), setVelocityPIDFCoefficients: hw(() => {}), setPositionPIDFCoefficients: hw(() => {}), setMotorEnable: hw(() => {}), getDeviceName: () => V("Motor", "String"), getPortNumber: () => V(Object.keys(w.motors).indexOf(name), "int"),
        setVelocity: hw((a, line) => { m.power = clamp(numArg(a[0], line, "setVelocity") / (MAX_TPS * 0.86), -1, 1); if (m.mode === "RUN_WITHOUT_ENCODER") m.mode = "RUN_USING_ENCODER"; }),
      } }, { __alias: ["DcMotorEx", "DcMotorSimple"], __str: () => `DcMotor "${name}"` });
      return { cls: "DcMotor", obj: V(obj, "obj") };
    };
    const makeServo = (name) => {
      const sv = { name, target: null, pos: 1, dir: 1 };
      w.servos[name] = sv;
      const obj = hostObj("Servo", { m: {
        setPosition: hw((a, line) => {
          argc(a, 1, line, "setPosition");
          const p = numArg(a[0], line, "setPosition");
          if (p < 0 || p > 1) throw new CodeError(`IllegalArgumentException: servo position ${MJ.fmtDouble(p)} is out of range. Servo positions go from 0.0 to 1.0, not degrees.`, line);
          sv.target = p;
        }),
        getPosition: hw(() => V(sv.target ?? 0, "double")),
        setDirection: hw(() => {}), scaleRange: hw(() => {}), setPwmRange: hw(() => {}), setPwmEnable: hw(() => {}), setPwmDisable: hw(() => {}), isPwmEnabled: hw(() => V(true, "boolean")),
      } }, { __alias: ["ServoImplEx"], __str: () => `Servo "${name}"` });
      return { cls: "Servo", obj: V(obj, "obj") };
    };
    /** A servo that keeps spinning. It has a power, like a motor. */
    const makeSpinner = (name) => {
      const sv = { name, power: 0 }; w.spinners[name] = sv;
      const obj = hostObj("CRServo", { m: { setPower: hw((a, line) => { argc(a, 1, line, "setPower"); sv.power = clamp(numArg(a[0], line, "setPower"), -1, 1); }), getPower: hw(() => V(sv.power, "double")), setDirection: hw(() => {}) } }, { __str: () => `CRServo "${name}"` });
      return { cls: "CRServo", obj: V(obj, "obj") };
    };
    /** Buttons and switches. Nothing on this field presses them. */
    const makeSwitch = (cls) => (name) => ({ cls, obj: V(hostObj(cls, { m: cls === "TouchSensor" ? { isPressed: hw(() => V(false, "boolean")), getValue: hw(() => V(0, "double")) } : cls === "AnalogInput" ? { getVoltage: hw(() => V(0, "double")), getMaxVoltage: hw(() => V(3.3, "double")) } : cls === "LED" ? { enable: hw(() => {}), enableLight: hw(() => {}), on: hw(() => {}), off: hw(() => {}), isLightOn: hw(() => V(false, "boolean")) } : { getState: hw(() => V(true, "boolean")), setState: hw(() => {}), setMode: hw(() => {}) } }, { __str: () => `${cls} "${name}"` }), "obj") });
    const makeEye = (name) => {
      const obj = hostObj("DistanceSensor", { m: { getDistance: hw((a, line) => { argc(a, 1, line, "getDistance"); return V(w.eye() * PER_INCH[enumName(a[0], "DistanceUnit", line, "getDistance")], "double"); }, COST2) } }, { __str: () => `DistanceSensor "${name}"` });
      return { cls: "DistanceSensor", obj: V(obj, "obj") };
    };
    const makeFloor = (name) => {
      const read = (i) => hw(() => V(i == null ? Math.round(w.floor().reduce((t, v) => t + v, 0) / 2) : w.floor()[i], "int"));
      const part = (i) => { const c = w.floor(); return V(Math.round(Math.min(1, (i == null ? c.reduce((t, v) => t + v, 0) / 2 : c[i]) / 1500) * 1e4) / 1e4, "double"); };
      const obj = hostObj("ColorSensor", { m: { getNormalizedColors: hw(() => V(hostObj("NormalizedRGBA", { f: { red: part(0), green: part(1), blue: part(2), alpha: part(null) } }), "obj")), setGain: hw(() => {}), getGain: hw(() => V(1, "double")), getDistance: hw((a, line) => { argc(a, 1, line, "getDistance"); return V(0.6 * PER_INCH[enumName(a[0], "DistanceUnit", line, "getDistance")], "double"); }), red: read(0), green: read(1), blue: read(2), alpha: read(null), argb: hw(() => { const c = w.floor().map((v) => Math.min(255, Math.round(v / 3))); return V((255 << 24) | (c[0] << 16) | (c[1] << 8) | c[2], "int"); }), enableLed: hw(() => {}) } }, { __alias: ["NormalizedColorSensor", "RevColorSensorV3", "DistanceSensor"], __str: () => `ColorSensor "${name}"` });
      return { cls: "ColorSensor", obj: V(obj, "obj") };
    };
    const yawDeg = () => wrapDeg((w.robot.h * 180) / Math.PI - w.yawOffset);
    const makeImu = () => {
      const angles = (unitArg, line) => {
        const unit = unitArg ? enumName(unitArg, "Unit", line, "getYaw") : "DEGREES";
        const d = yawDeg(); return V(unit === "RADIANS" ? (d * Math.PI) / 180 : d, "double");
      };
      const ypr = () => V(hostObj("YawPitchRollAngles", { m: {
        getYaw: (a, line) => angles(a[0], line), getPitch: () => V(0, "double"), getRoll: () => V(0, "double"),
      } }), "obj");
      const obj = hostObj("IMU", { m: {
        initialize: hw(() => V(true, "boolean")), resetYaw: hw(() => { w.yawOffset = (w.robot.h * 180) / Math.PI; }),
        getRobotYawPitchRollAngles: hw(() => ypr()),
        getRobotAngularVelocity: hw((a, line) => { argc(a, 1, line, "getRobotAngularVelocity"); const r = enumName(a[0], "Unit", line, "getRobotAngularVelocity") === "RADIANS" ? w.robot.w : deg(w.robot.w); return V(hostObj("AngularVelocity", { f: { zRotationRate: V(r, "double"), xRotationRate: V(0, "double"), yRotationRate: V(0, "double") } }), "obj"); }),
      } }, { __alias: ["BHI260IMU", "BNO055IMU"], __str: () => "IMU" });
      return { cls: "IMU", obj: V(obj, "obj") };
    };
    for (const [name, kind] of Object.entries(ch.devices || (ch.own ? {} : 0) || { left: "motor", right: "motor", imu: "imu" })) {
      w.devices[name] = kind === "motor" ? makeMotor(name) : kind === "servo" ? makeServo(name) : kind === "distance" ? makeEye(name) : kind === "color" ? makeFloor(name) : makeImu();
    }
    /** On the "Your own code" field, the robot gets whatever parts the program asks for. */
    const MAKE = { DcMotor: makeMotor, DcMotorEx: makeMotor, DcMotorSimple: makeMotor, Servo: makeServo, CRServo: makeSpinner, DistanceSensor: makeEye, ColorSensor: makeFloor, IMU: makeImu, TouchSensor: makeSwitch("TouchSensor"), DigitalChannel: makeSwitch("DigitalChannel"), AnalogInput: makeSwitch("AnalogInput"), LED: makeSwitch("LED"), ServoImplEx: makeServo, NormalizedColorSensor: makeFloor, RevColorSensorV3: makeFloor };
    const addPart = (cls, name) => {
      w.devices[name] = MAKE[cls](name);
      const spot = MAKE[cls] === makeMotor && wheelOf(name);
      if (spot && !w.wheels[spot]) w.wheels[spot] = w.motors[name];
      if (["frontLeft", "frontRight", "backLeft", "backRight"].every((k) => w.wheels[k])) w.drive = "mecanum";
    };
    w.addPart = (cls, name) => { addPart(cls, name); return w.devices[name].obj; };
    const deviceList = () => Object.entries(w.devices).map(([n, d]) => `${n} (${d.cls})`).join(", ");
    const getDevice = (clsName, name, line) => {
      if (typeof name !== "string") throw new CodeError('The device name must be text in quotes, like "left".', line);
      if (ch.own && !w.devices[name] && MAKE[clsName]) addPart(clsName, name);
      const d = w.devices[name];
      if (!d) {
        const near = MJ.suggest(name, Object.keys(w.devices));
        throw new CodeError(`Unable to find a hardware device with the name "${name}".${near ? ` Did you mean "${near}"?` : ""} This robot's configuration has: ${deviceList()}.`, line);
      }
      const ok = clsName === d.cls || d.obj.v.__alias?.includes(clsName) || (d.cls === "DcMotor" && ["DcMotorEx", "DcMotorSimple"].includes(clsName)) || (d.cls === "IMU" && ["BHI260IMU", "BNO055IMU"].includes(clsName));
      if (!ok) throw new CodeError(`"${name}" is a ${d.cls}, but the code asks for a ${clsName}.`, line);
      return d.obj;
    };
    const lookupBy = (cls) => V(hostObj("DeviceMapping", { m: { get: hw((a, line) => { argc(a, 1, line, "get"); return getDevice(cls, a[0].t === "String" ? a[0].v : null, line); }) } }), "obj");

    /* telemetry */
    let keepLines = false; // telemetry.setAutoClear(false)
    const dataText = (a, line) => (a.length > 1 && a[0].t === "String" ? MJ.jformat(a[0].v, a.slice(1), line) : MJ.toStr(a[0]));
    /** What addLine and addData give back, so more can go on the same line or the value can change later. */
    const lineObj = (i, at, caption) => {
      const row = V(hostObj(caption == null ? "Line" : "Item", { m: {
        addData: (b, line) => { telemetry.__m.addData(b, line); const t = w.pending.pop(); if (at === w.pending) at[i] += (at[i] ? (caption == null ? " " : " | ") : "") + t; return row; },
        ...(caption == null ? {} : { setValue: (b, line) => { if (!b.length) throw new CodeError("setValue needs a value.", line); if (at === w.pending) at[i] = `${caption} : ${dataText(b, line)}`; return row; }, setCaption: () => row, setRetained: () => row }),
      } }, { __alias: [caption == null ? "Telemetry.Line" : "Telemetry.Item"] }), "obj"); return row;
    };
    const telemetry = hostObj("Telemetry", { m: {
      addData: (a, line) => {
        if (a.length < 2) throw new CodeError('telemetry.addData needs a caption and a value, like telemetry.addData("Power", power).', line);
        const caption = MJ.toStr(a[0]); return lineObj(w.pending.push(`${caption} : ${dataText(a.slice(1), line)}`) - 1, w.pending, caption);
      },
      addLine: (a) => { // addLine("Pose ").addData("x", x) puts both on one line
        return lineObj(w.pending.push(a.length ? MJ.toStr(a[0]) : "") - 1, w.pending, null);
      },
      update: hw(() => { w.telemetry = w.pending.slice(-14); if (!keepLines) w.pending = []; return V(true, "boolean"); }, COST2),
      clear: () => { w.pending = []; return VOID; },
      clearAll: () => { w.pending = []; w.telemetry = []; return VOID; },
      setAutoClear: (a) => { keepLines = a[0]?.v === false; return VOID; }, isAutoClear: () => V(!keepLines, "boolean"), speak: () => VOID, setMsTransmissionInterval: () => VOID, setDisplayFormat: () => VOID, setItemSeparator: () => VOID, setCaptionValueSeparator: () => VOID,
      log: () => V(hostObj("Log", { m: { add: (a) => { say("info", `Log: ${MJ.toStr(a[0])}`); return VOID; }, clear: () => VOID, setCapacity: () => VOID } }), "obj"),
    } });
    const AXES = { left_stick_x: "lx", left_stick_y: "ly", right_stick_x: "rx", right_stick_y: "ry", left_trigger: "lt", right_trigger: "rt" };
    const BUTTONS = { a: "a", b: "b", x: "x", y: "y", dpad_up: "up", dpad_down: "down", dpad_left: "left", dpad_right: "right", left_bumper: "lb", right_bumper: "rb", start: "start", options: "start", back: "back", share: "back", left_stick_button: "ls", right_stick_button: "rs",
      cross: "a", circle: "b", square: "x", triangle: "y" };
    const pad = (which) => {
      const f = {};
      for (const [k, s] of Object.entries(AXES)) f[k] = () => V(w.started || w.ch.mode === "teleop" ? Math.round((w.input[which][s] || 0) * 1000) / 1000 : 0, "double");
      for (const [k, s] of Object.entries(BUTTONS)) f[k] = () => V(!!w.input[which][s], "boolean");
      const last = {}, m = { rumble: () => VOID, rumbleBlips: () => VOID, setLedColor: () => VOID };
      // gamepad1.rightBumperWasPressed(): true once for each press
      const edge = (k, on) => { const name = k.replace(/_(\w)/g, (x, c) => c.toUpperCase()); for (const [word, want] of [["WasPressed", true], ["WasReleased", false]]) m[name + word] = () => { const now = on(), was = last[name + word] ?? false; last[name + word] = now; return V(now !== was && now === want, "boolean"); }; };
      for (const k of Object.keys(BUTTONS)) edge(k, () => f[k]().v); for (const k of ["left_trigger", "right_trigger"]) edge(k, () => f[k]().v > 0.5);
      return V(hostObj("Gamepad", { f, m }), "obj");
    };
    /** new Gamepad(), used with copy() to remember what was pressed last time around the loop. */
    const padCopy = () => {
      const f = {}; for (const k of Object.keys(AXES)) f[k] = V(0, "double"); for (const k of Object.keys(BUTTONS)) f[k] = V(false, "boolean");
      return V(hostObj("Gamepad", { f, m: { copy: (a, line) => { const from = a[0]?.v?.__cls === "Gamepad" ? a[0].v.__f : null; if (!from) throw new CodeError("copy needs a gamepad, like last.copy(gamepad1).", line); for (const k of Object.keys(f)) f[k] = typeof from[k] === "function" ? from[k]() : from[k]; return VOID; } } }), "obj");
    };

    const elapsed = (ms = false) => {
      let t0 = w.t;
      const o = hostObj("ElapsedTime", { m: {
        reset: () => { t0 = w.t; return VOID; }, seconds: () => V(w.t - t0, "double"), time: () => V((w.t - t0) * (ms ? 1000 : 1), "double"), nanoseconds: () => V(Math.round((w.t - t0) * 1e9), "long"),
        milliseconds: () => V((w.t - t0) * 1000, "double"), startTime: () => V(t0, "double"),
      } }, { __str: () => `${(w.t - t0).toFixed(4)} seconds` });
      return V(o, "obj");
    };

    const hub = V(hostObj("LynxModule", { m: { setBulkCachingMode: hw((a, line) => { argc(a, 1, line, "setBulkCachingMode"); enumName(a[0], "BulkCachingMode", line, "setBulkCachingMode"); }), clearBulkCache: hw(() => {}), getDeviceName: () => V("Control Hub", "String"), isParent: () => V(true, "boolean") } }, { __str: () => "Control Hub" }), "obj");
    const volts = V(hostObj("VoltageSensor", { m: { getVoltage: hw(() => V(Math.round((11.6 + 2 * w.battery - 0.5 * Math.max(0, ...Object.values(w.motors).map((x) => Math.abs(x.power)))) * 100) / 100, "double")) } }), "obj");
    const every = (cls) => (cls === "LynxModule" ? [hub] : cls === "VoltageSensor" ? [volts] : Object.values(w.devices).filter((d) => d.cls === cls || d.obj.v.__alias?.includes(cls)).map((d) => d.obj));
    const voltList = V(hostObj("DeviceMapping", { m: { get: () => volts, iterator: () => { let i = 0; return V(hostObj("Iterator", { m: { hasNext: () => V(i < 1, "boolean"), next: () => { i++; return volts; } } }), "obj"); } } }, { __items: () => [volts] }), "obj");
    /** Some programs wait with while (opModeInInit()) instead of waitForStart(), so START gets pressed for them too. */
    const autoStart = () => { w.askedAt ??= w.t; if (w.started || w.iterative || (w.t - w.askedAt) * 1000 < START_DELAY_MS) return; w.started = true; w.startT = w.t; say("info", w.teleop ? "START pressed. TeleOp is running." : "START pressed. Autonomous is running."); };
    const board = MJ.construct("HashMap<String,Object>", [], 0);

    w.host = {
      types: ["ServoImplEx", "PwmControl", "PwmControl.PwmRange", "NormalizedColorSensor", "NormalizedRGBA", "RevColorSensorV3", "AnalogInput", "LED", "CRServo", "TouchSensor", "DigitalChannel", "DigitalChannel.Mode", "LynxModule", "LynxModule.BulkCachingMode", "VoltageSensor", "CurrentUnit", "ElapsedTime.Resolution", "Telemetry.Line", "Telemetry.Item", "PIDFCoefficients", "AngularVelocity", "DcMotor", "DcMotorEx", "DcMotorSimple", "Servo", "IMU", "BHI260IMU", "BNO055IMU", "DistanceSensor", "ColorSensor", "DistanceUnit", "ElapsedTime", "Telemetry", "Gamepad", "HardwareMap", "YawPitchRollAngles",
        "AngleUnit", "Range", "Math", "IMU.Parameters", "RevHubOrientationOnRobot", "DcMotor.Direction", "DcMotor.RunMode", "DcMotor.ZeroPowerBehavior", "DcMotorSimple.Direction"],
      constructible: ["PwmControl.PwmRange", "Gamepad", "ElapsedTime", "IMU.Parameters", "RevHubOrientationOnRobot"],
      globals: {
        hardwareMap: V(hostObj("HardwareMap", {
          m: { get: hw((a, line) => {
            if (a.length !== 2 || a[0].t !== "obj" || !a[0].v.__classOf) throw new CodeError('hardwareMap.get needs a type and a name, like hardwareMap.get(DcMotor.class, "left").', line);
            if (a[1].t !== "String") throw new CodeError('The device name must be text in quotes, like "left".', line);
            if (a[0].v.__classOf === "VoltageSensor") return volts; if (a[0].v.__classOf === "LynxModule") return hub;
            return getDevice(a[0].v.__classOf, a[1].v, line);
          }),
          tryGet: hw((a, line) => (a[1]?.t === "String" && (ch.own || w.devices[a[1].v]) ? getDevice(a[0].v.__classOf, a[1].v, line) : V(null, "null"))),
          getAll: hw((a, line) => { if (a.length !== 1 || !a[0].v?.__classOf) throw new CodeError("hardwareMap.getAll needs a type, like hardwareMap.getAll(DcMotor.class).", line); return V(MJ.listObj("ArrayList", every(a[0].v.__classOf)), "obj"); }) },
          f: { dcMotor: lookupBy("DcMotor"), servo: lookupBy("Servo"), colorSensor: lookupBy("ColorSensor"), ...(ch.own ? { crservo: lookupBy("CRServo"), touchSensor: lookupBy("TouchSensor"), digitalChannel: lookupBy("DigitalChannel"), analogInput: lookupBy("AnalogInput"), led: lookupBy("LED") } : {}), voltageSensor: voltList },
        }), "obj"),
        telemetry: V(telemetry, "obj"),
        gamepad1: pad("g1"), gamepad2: pad("g2"),
        DcMotor: V(hostObj("DcMotor", { f: { Direction: DIRECTION, RunMode: RUNMODE, ZeroPowerBehavior: ZPB, class: classToken("DcMotor") } }), "obj"),
        DcMotorSimple: V(hostObj("DcMotorSimple", { f: { Direction: DIRECTION, class: classToken("DcMotorSimple") } }), "obj"),
        DcMotorEx: V(hostObj("DcMotorEx", { f: { Direction: DIRECTION, RunMode: RUNMODE, ZeroPowerBehavior: ZPB, class: classToken("DcMotorEx") } }), "obj"),
        ...Object.fromEntries(["ServoImplEx", "NormalizedColorSensor", "RevColorSensorV3", "AnalogInput", "LED"].map((n) => [n, V(hostObj(n, { f: { class: classToken(n) } }), "obj")])),
        CRServo: V(hostObj("CRServo", { f: { Direction: DIRECTION, class: classToken("CRServo") } }), "obj"), TouchSensor: V(hostObj("TouchSensor", { f: { class: classToken("TouchSensor") } }), "obj"),
        DigitalChannel: V(hostObj("DigitalChannel", { f: { class: classToken("DigitalChannel"), Mode: enumGroup("DigitalChannel", "Mode", ["INPUT", "OUTPUT"]) } }), "obj"),
        Servo: V(hostObj("Servo", { f: { class: classToken("Servo") } }), "obj"),
        IMU: V(hostObj("IMU", { f: { class: classToken("IMU") } }), "obj"),
        DistanceSensor: V(hostObj("DistanceSensor", { f: { class: classToken("DistanceSensor") } }), "obj"),
        ColorSensor: V(hostObj("ColorSensor", { f: { class: classToken("ColorSensor") } }), "obj"),
        DistanceUnit: V(hostObj("DistanceUnit", { f: DISTANCE.v.__f }), "obj"),
        AngleUnit: V(hostObj("AngleUnit", { f: ANGLE.v.__f, m: { normalizeDegrees: one((x) => turn(x, 360)), normalizeRadians: one((x) => turn(x, 2 * Math.PI)) } }), "obj"),
        CurrentUnit: V(hostObj("CurrentUnit", { f: CURRENT.v.__f }), "obj"), blackboard: board,
        LynxModule: V(hostObj("LynxModule", { f: { BulkCachingMode: CACHING, class: classToken("LynxModule") } }), "obj"), VoltageSensor: V(hostObj("VoltageSensor", { f: { class: classToken("VoltageSensor") } }), "obj"),
        ElapsedTime: V(hostObj("ElapsedTime", { f: { Resolution: RESOLUTION } }), "obj"),
        System: V(hostObj("System", { m: { currentTimeMillis: () => V(Math.round(1.7e12 + w.t * 1000), "long"), nanoTime: () => V(Math.round(w.t * 1e9), "long") }, f: { out: V(hostObj("PrintStream", { m: { println: (a) => { say("info", `Printed: ${a.length ? MJ.toStr(a[0]) : ""}`); return VOID; }, print: (a) => { say("info", `Printed: ${MJ.toStr(a[0])}`); return VOID; }, printf: (a, line) => { say("info", `Printed: ${MJ.jformat(a[0].v, a.slice(1), line)}`); return VOID; } } }), "obj") } }), "obj"),
        Thread: V(hostObj("Thread", { m: { sleep: (a, line) => w.host.builtins.sleep(a, line), currentThread: () => V(hostObj("Thread", { m: { interrupt: () => VOID, isInterrupted: () => V(w.stopRequested, "boolean") } }), "obj") } }), "obj"),
        RevHubOrientationOnRobot: V(hostObj("RevHubOrientationOnRobot", { f: { LogoFacingDirection: LOGO, UsbFacingDirection: USB } }), "obj"),
      },
      construct: (type, args) => {
        if (type === "ElapsedTime") return elapsed(args[0]?.v?.__enum === "MILLISECONDS");
        if (type === "Gamepad") return padCopy(); if (type === "PIDFCoefficients" || type === "PwmControl.PwmRange") return V(hostObj(type, {}), "obj");
        if (type === "IMU.Parameters" || type === "RevHubOrientationOnRobot") return V(hostObj(type, {}), "obj");
        return null;
      },
      builtins: {
        waitForStart: (a, line) => (function* () {
          if (w.iterative) throw new CodeError("waitForStart() only exists in a LinearOpMode. In an OpMode with init() and loop(), the robot starts calling loop() by itself after START.", line);
          argc(a, 0, line, "waitForStart");
          if (w.started) return VOID;
          yield { wait: START_DELAY_MS, line };
          w.started = true; w.startT = w.t; say("info", w.teleop ? "START pressed. TeleOp is running." : "START pressed. Autonomous is running.");
          return VOID;
        })(),
        sleep: (a, line) => (function* () {
          if (w.iterative) throw new CodeError("sleep() isn't allowed in an OpMode with init() and loop(): loop() must finish quickly every time. Use an ElapsedTime timer to wait instead.", line);
          argc(a, 1, line, "sleep");
          if (a[0].t === "double") throw new CodeError("sleep needs a whole number of milliseconds (a long), but this is a double. Use sleep(500) or sleep((long) ms).", line);
          const ms = numArg(a[0], line, "sleep");
          if (ms < 0) throw new CodeError("sleep can't use a negative time.", line);
          if (w.stopRequested) return VOID;
          yield { wait: ms, line };
          return VOID;
        })(),
        opModeIsActive: hw((a, line) => { if (w.iterative) throw new CodeError("opModeIsActive() is for LinearOpMode. In an OpMode with loop(), you don't need it: loop() simply stops being called when the match ends.", line); return V(w.started && !w.stopRequested, "boolean"); }),
        opModeInInit: hw(() => { autoStart(); return V(!w.started && !w.stopRequested, "boolean"); }),
        isStarted: hw(() => { autoStart(); return V(w.started, "boolean"); }),
        isStopRequested: hw(() => V(w.stopRequested, "boolean")),
        idle: hw(() => VOID),
        getRuntime: () => V(w.t - w.clock0, "double"),
        resetRuntime: () => { w.clock0 = w.t; return VOID; },
        requestOpModeStop: () => { w.stopRequested = true; return VOID; },
        terminateOpModeNow: () => { w.stopRequested = true; return VOID; },
        telemetry: undefined,
      },
    };
    delete w.host.builtins.telemetry;

    /** OpMode (with loop()) sends telemetry by itself after every call, like the real SDK. */
    w.autoTelemetry = () => { if (w.pending.length) { w.telemetry = w.pending.slice(-14); w.pending = []; } };

    /* sensors */
    /** Inches from the front of the robot to the first wall or barrier straight ahead. */
    w.look = () => {
      const r = w.robot, dx = -Math.sin(r.h), dy = Math.cos(r.h), ox = r.x + dx * HALF, oy = r.y + dy * HALF;
      let best = Infinity;
      const slab = (x0, x1, y0, y1, inside) => {
        let lo = -Infinity, hi = Infinity;
        for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1]]) {
          if (Math.abs(d) < 1e-9) { if (o < a || o > b) return; continue; }
          const t0 = (a - o) / d, t1 = (b - o) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
        }
        if (inside) best = Math.min(best, Math.max(0, hi)); else if (lo <= hi && hi >= 0) best = Math.min(best, Math.max(0, lo));
      };
      slab(0, FIELD, 0, FIELD, true);
      for (const o of ch.obstacles || []) slab(o.x, o.x + o.w, o.y, o.y + o.h, false);
      return best;
    };
    w.eye = () => { const d = w.look(); return d > EYE_RANGE ? EYE_NOTHING : Math.round(d * 25.4) / 25.4; }; // whole millimeters, like the real sensor
    w.floor = () => { const r = w.robot, t = (ch.tapes || []).find((q) => r.x >= q.x && r.x <= q.x + q.w && r.y >= q.y && r.y <= q.y + q.h); return FLOOR[t?.color || "tile"]; };

    /* physics, one small step */
    w.clawPoint = () => ({ x: w.robot.x - Math.sin(w.robot.h) * CLAW_REACH, y: w.robot.y + Math.cos(w.robot.h) * CLAW_REACH });
    w.step = (dt) => {
      const stopped = w.programDone || w.stopRequested;
      for (const m of Object.values(w.motors)) {
        let cmd;
        if (stopped || m.mode === "STOP_AND_RESET_ENCODER") cmd = 0;
        else if (m.mode === "RUN_TO_POSITION") {
          const err = (m.target ?? 0) - Math.round(m.dir * (m.raw - m.rawOffset));
          cmd = Math.abs(err) <= 4 ? 0 : clamp(err / 140, -1, 1) * Math.abs(m.power);
          if (cmd !== 0 && Math.abs(cmd) < 0.06) cmd = 0.06 * Math.sign(cmd);
        } else cmd = m.power;
        const supply = m.mode === "RUN_WITHOUT_ENCODER" ? w.battery : 0.86; // encoder modes regulate speed, so the battery matters less
        const target = m.dir * cmd * supply * MAX_TPS;
        const tau = cmd === 0 ? TAU[m.zpb] : 0.08;
        m.vel += (target - m.vel) * (1 - Math.exp(-dt / tau));
        m.raw += m.vel * dt;
      }
      const L = w.motors.left, R = w.motors.right, FL = w.motors.frontLeft;
      let moved = false;
      const r = w.robot;
      if (w.ch.own) {
        // A team's own code already matches how its motors are mounted, so positive power always means forward here
        const wh = w.wheels, v = (m) => (m ? (m.dir * m.vel) / TPI : 0);
        if (w.drive === "mecanum") {
          const fl = v(wh.frontLeft), bl = v(wh.backLeft), fr = v(wh.frontRight), br = v(wh.backRight);
          r.v = (fl + bl + fr + br) / 4; r.vs = ((fl - bl - fr + br) / 4) * STRAFE_EFF; r.w = -((fl + bl - fr - br) / 4) / MEC_K; moved = true;
        } else {
          const l = wh.left || wh.frontLeft || wh.backLeft, rt = wh.right || wh.frontRight || wh.backRight;
          if (l && rt) { r.v = (v(l) + v(rt)) / 2; r.vs = 0; r.w = (v(rt) - v(l)) / TRACK; moved = true; }
        }
      } else if (FL) {
        // Mecanum: right-side motors are mounted mirrored, like the tank robot
        const fl = FL.vel / TPI, bl = w.motors.backLeft.vel / TPI, fr = -w.motors.frontRight.vel / TPI, br = -w.motors.backRight.vel / TPI;
        r.v = (fl + bl + fr + br) / 4; r.vs = ((fl - bl - fr + br) / 4) * STRAFE_EFF; r.w = -((fl + bl - fr - br) / 4) / MEC_K;
        moved = true;
      } else if (L && R) {
        const vl = (L.vel / TPI) * (1 - drift), vr = -(R.vel / TPI); // the right motor is mounted mirrored
        r.v = (vl + vr) / 2; r.vs = 0; r.w = (vr - vl) / TRACK;
        moved = true;
      }
      if (moved) {
        r.h += r.w * dt;
        let nx = r.x - Math.sin(r.h) * r.v * dt + Math.cos(r.h) * r.vs * dt, ny = r.y + Math.cos(r.h) * r.v * dt + Math.sin(r.h) * r.vs * dt;
        let hitBarrier = false;
        for (const o of w.ch.obstacles || []) {
          const x0 = o.x - HALF, x1 = o.x + o.w + HALF, y0 = o.y - HALF, y1 = o.y + o.h + HALF;
          if (nx > x0 && nx < x1 && ny > y0 && ny < y1) {
            hitBarrier = true;
            const pen = [nx - x0, x1 - nx, ny - y0, y1 - ny], m = Math.min(...pen);
            if (m === pen[0]) nx = x0; else if (m === pen[1]) nx = x1; else if (m === pen[2]) ny = y0; else ny = y1;
          }
        }
        if (hitBarrier && !w.barrierHit) { w.wallHits++; say("warn", "The robot ran into a barrier."); }
        w.barrierHit = hitBarrier;
        const lim = HALF + 0.5;
        if (nx < lim || nx > FIELD - lim || ny < lim || ny > FIELD - lim) {
          if (!w.touchingWall) { w.wallHits++; say("warn", "The robot hit the field wall."); }
          w.touchingWall = true;
        } else w.touchingWall = false;
        r.x = clamp(nx, lim, FIELD - lim); r.y = clamp(ny, lim, FIELD - lim);
        if (!w.started && Math.hypot(r.v, r.vs, r.w * 9) > 1 && !w.movedBeforeStart) { w.movedBeforeStart = true; say("warn", "The robot moved before START. In a real match that's a penalty: call waitForStart() before setting power."); }
        const last = w.trail[w.trail.length - 1];
        if (Math.hypot(last.x - r.x, last.y - r.y) > 1.2) w.trail.push({ x: r.x, y: r.y });
      }
      // servos move toward their target at about 2.5 units per second
      for (const sv of Object.values(w.servos)) if (sv.target != null) sv.pos += clamp(sv.target - sv.pos, -2.5 * dt, 2.5 * dt);
      const claw = w.servos.claw;
      if (claw && w.sample) {
        const cp = w.clawPoint(), closed = claw.pos <= 0.3;
        if (w.sample.held) { if (!closed) { w.sample.held = false; say("info", "Sample released."); } else { w.sample.x = cp.x; w.sample.y = cp.y; } }
        else if (closed && w.wasOpen && Math.hypot(cp.x - w.sample.x, cp.y - w.sample.y) <= 6) { w.sample.held = true; say("good", "Sample picked up!"); }
        w.wasOpen = !closed;
      }
      // checkpoints in order
      const cps = w.ch.checkpoints || [];
      if (w.cp < cps.length) { const c = cps[w.cp]; if (Math.hypot(w.robot.x - c.x, w.robot.y - c.y) <= (c.r || 8)) { w.cp++; say("good", `Checkpoint ${c.label || w.cp} reached.`); } }
      w.t += dt;
    };
    w.yaw = yawDeg;
    w.ticksPerInch = TPI;
    return w;
  }

  /* ---------- goals ---------- */
  const inZone = (z, x, y) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
  /** Returns [{ text, state: "done" | "todo" | "fail", detail }] for the challenge's goals. final = after the run. */
  function goals(w, final) {
    const ch = w.ch, out = [], r = w.robot;
    for (const g of ch.goals || []) {
      if (g.type === "park") {
        const z = ch.zones.find((q) => q.id === g.zone), inside = inZone(z, r.x, r.y), still = Math.hypot(r.v, r.vs || 0) < 1.5 && Math.abs(r.w) < 0.1;
        const cx = z.x + z.w / 2, cy = z.y + z.h / 2;
        let detail = "";
        if (!inside) { const dx = r.x - cx, dy = r.y - cy; const far = Math.hypot(dx, dy); detail = `The robot ended ${far.toFixed(1)} in from the center of the zone.`; }
        out.push({ text: g.text || `Park in the ${z.label || "zone"}`, state: inside && (still || !final) ? "done" : final ? "fail" : "todo", detail });
      } else if (g.type === "checkpoints") {
        const n = (ch.checkpoints || []).length;
        out.push({ text: g.text || `Pass every checkpoint in order (${w.cp}/${n})`, state: w.cp >= n ? "done" : final ? "fail" : "todo", detail: w.cp < n ? `Next one: checkpoint ${ch.checkpoints[w.cp].label}.` : "" });
      } else if (g.type === "sample") {
        const z = ch.zones.find((q) => q.id === g.zone), s = w.sample, inside = s && !s.held && inZone(z, s.x, s.y);
        out.push({ text: g.text || "Drop the sample in the basket", state: inside ? "done" : final ? "fail" : "todo", detail: s?.held ? "The robot is still holding the sample. Open the claw to drop it." : "" });
      } else if (g.type === "noWall") {
        out.push({ text: g.text || "Don't hit the walls", state: w.wallHits ? "fail" : final ? "done" : "todo" });
      }
    }
    return out;
  }

  /* ---------- running a program ---------- */
  /** The methods each part has, so a misspelled one is found before the run. */
  let methodsOf = null;
  function partMethods() {
    if (methodsOf) return methodsOf; methodsOf = {};
    const w = createWorld({ own: true }, { battery: 1 }), of = (x) => Object.keys(x.v.__m);
    for (const c of ["DcMotor", "DcMotorEx", "Servo", "ServoImplEx", "NormalizedColorSensor", "RevColorSensorV3", "AnalogInput", "LED", "CRServo", "DistanceSensor", "ColorSensor", "IMU", "TouchSensor", "DigitalChannel"]) methodsOf[c] = of(w.addPart(c, c));
    methodsOf.ElapsedTime = of(w.host.construct("ElapsedTime", [], 0)); methodsOf.Gamepad = [...of(w.host.globals.gamepad1), "copy"];
    return methodsOf;
  }
  /**
   * Compiles and prepares a run. Throws CodeError for compile problems.
   * run.advance(seconds) moves time forward; check run.over, run.error, run.result.
   */
  function createRun(src, ch, opts = {}) {
    if (/(^|[{};])\s*(override\s+)?fun\s+\w+\s*\(/m.test(src)) throw new CodeError("This looks like Kotlin. The Code Lab only runs Java.", 1);
    const prog = MJ.compile(src);
    if (prog.superName && MJ.addOn(prog.superName)) throw new CodeError(MJ.addOn(prog.superName), 1);
    if (!prog.className) throw new CodeError("Put your code inside a class: public class MyAuto extends LinearOpMode { ... }", 1);
    const iterative = !!prog.superName && /(^|\.)OpMode$/.test(prog.superName);
    if (iterative && !prog.methods.has("loop")) throw new CodeError("An OpMode that extends OpMode needs a loop() method (and usually init()). Or write extends LinearOpMode and use runOpMode().", 1);
    if (!iterative && !prog.methods.has("runOpMode")) throw new CodeError("Your class needs a runOpMode() method. That's where a LinearOpMode starts: public void runOpMode() { ... }", 1);
    const w = createWorld(ch, opts);
    w.iterative = iterative;
    w.host.own = !!ch.own; w.host.members = partMethods(); const interp = new MJ.Interp(prog, w.host); MJ.check(interp);
    const has = (n) => prog.methods.has(n);
    const gen = iterative
      ? (function* () {
        yield* interp.init();
        if (has("init")) { yield* interp.call("init", [], null); w.autoTelemetry(); }
        if (has("init_loop")) { const until = w.t * 1000 + START_DELAY_MS; while (w.t * 1000 < until) { yield* interp.call("init_loop", [], null); w.autoTelemetry(); yield { cost: 10 }; } }
        else yield { wait: START_DELAY_MS };
        w.started = true; w.startT = w.t; w.log.push({ kind: "info", text: "START pressed. loop() is running.", t: w.t });
        if (has("start")) { yield* interp.call("start", [], null); w.autoTelemetry(); }
        while (!w.stopRequested) { yield* interp.call("loop", [], null); w.autoTelemetry(); yield { cost: 10 }; }
        if (has("stop")) yield* interp.call("stop", [], null);
      })()
      : (function* () { yield* interp.init(); yield* interp.call("runOpMode", [], null); })();
    const run = { world: w, interp, prog, over: false, error: null, endReason: "", result: null, progMs: 0, endedAt: null, stepMode: false, stepAllow: 0, paused: false, pausedLine: 0 };
    const limit = w.teleop ? TELEOP_SECONDS : AUTO_SECONDS;
    /** Step mode: pause before each line. step() runs one line; resume() runs freely again. */
    run.pause = () => { run.stepMode = true; run.stepAllow = 0; };
    /** The Pause button: everything stops right away, even in the middle of a sleep(). */
    run.freeze = () => { if (run.over || w.programDone) return; run.pause(); run.paused = true; run.pausedLine = interp.curLine; };
    run.step = () => { run.stepMode = true; run.stepAllow = 0; run.paused = false; }; // runs the line it is paused on, then pauses at the next one
    run.resume = () => { run.stepMode = false; run.paused = false; };
    let spin = 0;
    const finish = (reason) => { if (w.programDone) return; w.programDone = true; run.endedAt = w.t; run.endReason = reason; };
    run.stop = () => { w.stopRequested = true; finish("stopped"); run.over = true; run.result = null; };
    run.advance = (seconds) => {
      if (run.paused) return;
      const end = w.t + seconds;
      while (w.t < end - 1e-9 && !run.over) {
        while (!w.programDone && run.progMs <= w.t * 1000 + 1e-6) {
          let r;
          try { r = gen.next(); } catch (e) {
            run.error = e instanceof CodeError ? e : new CodeError(`Something went wrong: ${e.message}`, interp.curLine);
            if (!run.error.line) run.error.line = interp.curLine;
            finish("error"); break;
          }
          if (r.done) { finish(w.started ? "finished" : "noStart"); break; }
          const y = r.value;
          if (y === TICK || y.stmt != null) {
            if (++spin > 600000) { run.error = new CodeError(w.iterative ? "loop() never finishes. In an OpMode with init() and loop(), loop() must end quickly every time: don't put long while loops inside it." : "Your code is stuck in a loop that never gives the robot time to move. Add opModeIsActive() to the loop's condition, or a sleep() inside it.", interp.curLine); finish("error"); }
            if (y.stmt != null && run.stepMode) { if (run.stepAllow > 0) run.stepAllow--; else { run.paused = true; run.pausedLine = y.stmt; return; } }
            continue;
          }
          spin = 0;
          if (y.cost) run.progMs += y.cost;
          if (y.wait != null) run.progMs = Math.max(run.progMs, w.t * 1000) + y.wait;
        }
        w.step(Math.min(0.005, end - w.t));
        if (w.started && !w.programDone && w.t - w.startT >= limit) {
          w.stopRequested = true; finish("timeout");
          w.log.push({ kind: "warn", text: w.teleop ? "The 2-minute TeleOp period ended." : "The 30-second autonomous period ended, so the OpMode was stopped.", t: w.t });
        }
        // TeleOp challenges finish as soon as every goal is met
        if (w.teleop && w.started && !w.programDone) {
          const gs = goals(w, true);
          if (gs.length && gs.every((g) => g.state === "done")) { w.stopRequested = true; finish("goals"); w.log.push({ kind: "good", text: "Every goal is done!", t: w.t }); }
        }
        if (w.programDone && w.t - run.endedAt >= (run.error ? 0 : SETTLE_S)) {
          run.over = true;
          if (!run.error && run.endReason !== "stopped") {
            const gs = goals(w, true);
            run.result = { pass: gs.length > 0 && gs.every((g) => g.state === "done"), goals: gs, time: w.startT == null ? 0 : (run.endedAt - w.startT) };
          }
        }
      }
    };
    return run;
  }

  /** Runs a whole program as fast as possible (tests and quick checks). */
  function runToEnd(src, ch, opts = {}) {
    const run = createRun(src, ch, opts);
    let guard = 0;
    while (!run.over && guard++ < 4000) run.advance(0.05);
    return run;
  }

  const api = { wheelOf, createWorld, createRun, runToEnd, goals, newInput, blankPad, FIELD, ROBOT, HALF, CLAW_REACH, TPI, TPR, WHEEL_D, AUTO_SECONDS, TELEOP_SECONDS, EYE_RANGE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RobotSim = api;
})(typeof window !== "undefined" ? window : globalThis);
