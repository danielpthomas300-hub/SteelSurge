/* ==========================================================================
   Steel Surge Code Lab — lessons
   Level 1 "Debug it": read real FTC code and find the problem.
   Level 2 "Write it": finish a method; it's checked against test inputs.
   Level 3 "Drive it": program an autonomous for the simulated robot.

   To add a question, drill, or challenge, copy one of the entries below.
   - Debug questions: type "choice" (answer = index into options, from 0) or
     "line" (answer = the line number of the problem, from 1).
   - Drills: `solution` is the reference answer; expected results are worked
     out by running it, so tests only list inputs. Run `node tools/test_codelab.js`.
   - Challenges: field positions are in inches; (0, 0) is the bottom-left corner,
     heading 0 faces up the field and positive headings turn left.
   ========================================================================== */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ Level 1 */
  const DEBUG = [
    {
      id: "wait", topic: "OpMode basics", title: "The early start",
      code: `@Autonomous(name = "Drive Off")
public class DriveOff extends LinearOpMode {
    @Override
    public void runOpMode() {
        DcMotor left = hardwareMap.get(DcMotor.class, "left");
        DcMotor right = hardwareMap.get(DcMotor.class, "right");
        right.setDirection(DcMotor.Direction.REVERSE);

        left.setPower(0.5);
        right.setPower(0.5);
        sleep(2000);
    }
}`,
      prompt: "The robot starts driving the moment the driver presses INIT, before the match begins. That's a penalty. What's missing?",
      type: "choice",
      options: ["waitForStart(); before the robot moves", "telemetry.update(); at the end", "left.setDirection(...) for the left motor", "A while loop around the sleep"],
      answer: 0,
      explain: "Everything in runOpMode() before <code>waitForStart()</code> runs during INIT. Put setup (hardwareMap, directions) first, then <code>waitForStart();</code>, then the code that moves the robot.",
    },
    {
      id: "stick", topic: "Gamepad", title: "Backwards stick",
      code: `while (opModeIsActive()) {
    double drive = gamepad1.left_stick_y;
    left.setPower(drive);
    right.setPower(drive);
}`,
      prompt: "Pushing the left stick forward makes the robot drive backward. Why?",
      type: "choice",
      options: ["The stick's y value is negative when pushed forward", "The motors are plugged into the wrong ports", "It should read left_stick_x", "setPower only works with whole numbers"],
      answer: 0,
      explain: "On gamepads, up on a stick is <b>negative</b> y. That's why most FTC code writes <code>double drive = -gamepad1.left_stick_y;</code>.",
    },
    {
      id: "spin", topic: "Motors", title: "Round and round",
      code: `DcMotor left = hardwareMap.get(DcMotor.class, "left");
DcMotor right = hardwareMap.get(DcMotor.class, "right");

waitForStart();

left.setPower(0.5);
right.setPower(0.5);
sleep(1500);`,
      prompt: "Both motors get the same power, but the robot spins in place instead of driving forward. What's the fix?",
      type: "choice",
      options: ["Reverse one side: right.setDirection(DcMotor.Direction.REVERSE);", "Give the right motor more power", "Add sleep(100) between the two setPower lines", "Use 1.0 instead of 0.5"],
      answer: 0,
      explain: "The motors on each side face opposite directions, so the same power spins the wheels opposite ways. Reversing one side in code makes positive power mean forward for both.",
    },
    {
      id: "intdiv", topic: "Java math", title: "Where did the decimals go?",
      code: `int ticksPerRev = 537;
int wheelCircumference = 12;   // inches
double ticksPerInch = ticksPerRev / wheelCircumference;
telemetry.addData("Ticks per inch", ticksPerInch);`,
      prompt: "Telemetry shows 44.0 instead of 44.75. Why?",
      type: "choice",
      options: ["int / int does whole-number division, so the .75 is dropped before it's stored", "A double can only hold one decimal place", "telemetry rounds every number", "537 should be written 537L"],
      answer: 0,
      explain: "When both sides are <code>int</code>, Java divides and throws away the remainder, <i>then</i> stores 44 in the double. Make one side a double: <code>537.0 / 12</code> or <code>(double) ticksPerRev / wheelCircumference</code>.",
    },
    {
      id: "sleep-teleop", topic: "TeleOp loops", title: "The frozen robot",
      code: `while (opModeIsActive()) {
    left.setPower(-gamepad1.left_stick_y);
    right.setPower(-gamepad1.right_stick_y);

    if (gamepad1.a) {
        claw.setPosition(0.0);
        sleep(1000);
    }
    telemetry.update();
}`,
      prompt: "Drivers say the robot ignores the sticks for a second whenever they close the claw. Click the line that causes it.",
      type: "line", answer: 7,
      explain: "<code>sleep()</code> pauses the whole loop, so the drive motors keep their last power and the sticks are ignored. In TeleOp, never sleep inside the loop. If you need timing, use an <code>ElapsedTime</code> timer.",
    },
    {
      id: "rtp", topic: "Encoders", title: "Crash on start",
      code: `arm.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);
arm.setMode(DcMotor.RunMode.RUN_TO_POSITION);
arm.setTargetPosition(800);
arm.setPower(0.6);
while (opModeIsActive() && arm.isBusy()) {
    idle();
}`,
      prompt: "The OpMode crashes with “TargetPositionNotSetException.” Which line has to move earlier?",
      type: "line", answer: 3,
      explain: "A motor must know its target <i>before</i> it switches to RUN_TO_POSITION. The order is: reset, <code>setTargetPosition</code>, <code>setMode(RUN_TO_POSITION)</code>, then <code>setPower</code>.",
    },
    {
      id: "reset", topic: "Encoders", title: "The move that doesn't move",
      code: `// First move: 1000 ticks forward
while (opModeIsActive() && left.getCurrentPosition() < 1000) {
    left.setPower(0.5);
    right.setPower(0.5);
}
// Second move: another 1000 ticks
while (opModeIsActive() && left.getCurrentPosition() < 1000) {
    left.setPower(0.5);
    right.setPower(0.5);
}
left.setPower(0);
right.setPower(0);`,
      prompt: "The first move works, but the second one ends instantly. Why?",
      type: "choice",
      options: ["The encoder still reads about 1000, so the second condition is already false", "Motors can only use encoders once per OpMode", "The second loop needs sleep() inside it", "getCurrentPosition() returns inches, not ticks"],
      answer: 0,
      explain: "Encoders keep counting. Either reset them (<code>STOP_AND_RESET_ENCODER</code>, then a run mode again), or aim for <code>2000</code>, or save the start position and compare <code>getCurrentPosition() - start</code>.",
    },
    {
      id: "assign", topic: "Java logic", title: "The claw that never opens",
      code: `boolean clawClosed = false;
while (opModeIsActive()) {
    if (clawClosed = true) {
        claw.setPosition(0.0);
    } else {
        claw.setPosition(1.0);
    }
    clawClosed = gamepad1.a;
}`,
      prompt: "The claw stays closed even when A isn't pressed. Click the line with the bug.",
      type: "line", answer: 3,
      explain: "<code>=</code> <i>stores</i> a value, so <code>clawClosed = true</code> sets it to true and the if always runs. Compare with <code>==</code>, or better, just write <code>if (clawClosed)</code>.",
    },
    {
      id: "strings", topic: "Java logic", title: "The color that never matches",
      code: `String color = detectColor();   // returns "red", "blue", or "none"
if (color == "red") {
    telemetry.addLine("Red alliance sample!");
}`,
      prompt: "Sometimes detectColor() returns \"red\" but the message never appears. What should line 2 use?",
      type: "choice",
      options: ['color.equals("red")', 'color = "red"', 'color === "red"', '(int) color == "red"'],
      answer: 0,
      explain: "For text (Strings), <code>==</code> checks whether they're the same object in memory, not the same letters. Use <code>.equals(...)</code> to compare what the text says.",
    },
    {
      id: "toggle", topic: "TeleOp loops", title: "The flickering claw",
      code: `boolean clawOpen = false;
while (opModeIsActive()) {
    if (gamepad1.a) {
        clawOpen = !clawOpen;
    }
    claw.setPosition(clawOpen ? 1.0 : 0.0);
}`,
      prompt: "One quick tap of A makes the claw flicker and land open or closed at random. Why?",
      type: "choice",
      options: ["The loop runs many times while A is held, flipping clawOpen each time", "setPosition can't be called inside a loop", "!clawOpen is not valid Java", "The ? : operator only works with ints"],
      answer: 0,
      explain: "A loop runs about 50+ times a second, so one tap flips the value many times. Only toggle when A is <i>newly</i> pressed: keep <code>boolean lastA</code> and check <code>gamepad1.a && !lastA</code>, then set <code>lastA = gamepad1.a;</code> at the end of the loop.",
    },
    {
      id: "telemetry", topic: "Telemetry", title: "The blank Driver Station",
      code: `while (opModeIsActive()) {
    double power = -gamepad1.left_stick_y;
    left.setPower(power);
    right.setPower(power);
    telemetry.addData("Power", power);
}`,
      prompt: "Nothing ever shows on the Driver Station screen. What's missing?",
      type: "choice",
      options: ["telemetry.update(); after adding the data", "A sleep(50) inside the loop", "telemetry.addLine(); before addData", "Quotes around power"],
      answer: 0,
      explain: "<code>addData</code> only queues the lines. <code>telemetry.update()</code> sends them to the Driver Station, usually once at the end of each loop.",
    },
    {
      id: "stuck", topic: "Encoders", title: "The stop button doesn't work",
      code: `int target = 3000;
left.setPower(0.4);
right.setPower(0.4);
while (left.getCurrentPosition() < target) {
    telemetry.addData("Ticks", left.getCurrentPosition());
    telemetry.update();
}
left.setPower(0);
right.setPower(0);`,
      prompt: "If the robot gets blocked, pressing STOP doesn't end the OpMode, and the app eventually restarts. Click the line to fix.",
      type: "line", answer: 4,
      explain: "The loop never checks whether STOP was pressed. Add it to the condition: <code>while (opModeIsActive() && left.getCurrentPosition() < target)</code>. Every long loop in a LinearOpMode should check <code>opModeIsActive()</code>.",
    },
    {
      id: "servo", topic: "Servos", title: "Servo at 90",
      code: `Servo claw = hardwareMap.get(Servo.class, "claw");
waitForStart();
claw.setPosition(90);   // turn the claw servo 90 degrees`,
      prompt: "This line crashes the OpMode. What does setPosition expect?",
      type: "choice",
      options: ["A number from 0.0 to 1.0 across the servo's range", "Degrees from 0 to 180", "Degrees from -90 to 90", "Encoder ticks"],
      answer: 0,
      explain: "Servo positions go from <code>0.0</code> to <code>1.0</code> over the servo's full range. On a typical 180° servo, 90° is about <code>0.5</code>.",
    },
    {
      id: "scope", topic: "Java basics", title: "Cannot find symbol",
      code: `if (gamepad1.right_bumper) {
    double speed = 0.4;
} else {
    double speed = 1.0;
}
left.setPower(-gamepad1.left_stick_y * speed);
right.setPower(-gamepad1.right_stick_y * speed);`,
      prompt: "Android Studio says “cannot find symbol: speed.” Click the first line where speed is used out of reach.",
      type: "line", answer: 6,
      explain: "A variable only exists inside the <code>{ }</code> where it's created. Declare it once before the if: <code>double speed = 1.0;</code> then set <code>speed = 0.4;</code> inside the if.",
    },
    {
      id: "hwname", topic: "OpMode basics", title: "Crash on INIT",
      code: `// Robot configuration on the phone:
//   Motor port 0: "leftDrive"
//   Motor port 1: "rightDrive"
DcMotor left = hardwareMap.get(DcMotor.class, "left_drive");
DcMotor right = hardwareMap.get(DcMotor.class, "rightDrive");`,
      prompt: "The OpMode crashes as soon as INIT is pressed. Click the line with the problem.",
      type: "line", answer: 4,
      explain: "The name in <code>hardwareMap.get</code> must match the robot configuration exactly, including capital letters and underscores: <code>\"leftDrive\"</code>.",
    },
    {
      id: "mecanum", topic: "Drive code", title: "The wobbly strafe",
      code: `double y = -gamepad1.left_stick_y;
double x = gamepad1.left_stick_x;
double rx = gamepad1.right_stick_x;

frontLeft.setPower(y + x + rx);
backLeft.setPower(y - x + rx);
frontRight.setPower(y - x - rx);
backRight.setPower(y + x - rx);`,
      prompt: "Strafing works, but pushing forward and sideways while turning makes the robot drift off course. Why?",
      type: "choice",
      options: ["Sums can go above 1.0, and the motors can't go faster than full power, so the wheels lose their balance", "x and y are swapped", "rx should be multiplied by 2", "Mecanum wheels can't turn and strafe at the same time"],
      answer: 0,
      explain: "With all three inputs pushed, a wheel can be asked for 2.0 or more, but a motor tops out at full power, so the wheels no longer keep the right ratio. Divide every power by <code>Math.max(Math.abs(y) + Math.abs(x) + Math.abs(rx), 1)</code> to keep the ratio.",
    },
    {
      id: "halfpower", topic: "Java math", title: "Half power, no power",
      code: `waitForStart();
left.setPower(1 / 2);
right.setPower(1 / 2);
sleep(2000);`,
      prompt: "The robot should drive at half power, but it doesn't move at all. Why?",
      type: "choice",
      options: ["1 / 2 is whole-number division, which gives 0", "setPower needs a percentage like 50", "sleep(2000) is too short to see it move", "Two motors can't have the same power"],
      answer: 0,
      explain: "Both 1 and 2 are ints, so Java divides them as whole numbers: <code>1 / 2</code> is <code>0</code>. Write <code>0.5</code>, or <code>1.0 / 2</code>.",
    },
    {
      id: "exact", topic: "IMU", title: "The turn that never ends",
      code: `left.setPower(-0.3);
right.setPower(0.3);
while (opModeIsActive() && heading() != 90) {
    telemetry.addData("Heading", heading());
    telemetry.update();
}
left.setPower(0);
right.setPower(0);`,
      prompt: "The robot spins forever instead of stopping at 90°. Click the line to fix.",
      type: "line", answer: 3,
      explain: "The heading is a double like 89.6 or 90.3, so it almost never equals exactly 90. Compare with a range instead: <code>heading() < 90</code>, or <code>Math.abs(90 - heading()) > 2</code>.",
    },
    {
      id: "nostop", topic: "Encoders", title: "It just keeps going",
      code: `left.setPower(0.5);
right.setPower(0.5);
while (opModeIsActive() && left.getCurrentPosition() < 2000) {
    telemetry.addData("Ticks", left.getCurrentPosition());
    telemetry.update();
}
sleep(1000);
arm.setPower(0.4);`,
      prompt: "The robot drives past its target and keeps going while the arm moves. What's missing right after the loop?",
      type: "choice",
      options: ["left.setPower(0); and right.setPower(0);", "Another waitForStart();", "A second while loop", "telemetry.clear();"],
      answer: 0,
      explain: "Motors keep the last power you gave them. The loop only <i>waits</i>; once it ends, set the drive motors back to <code>0</code>.",
    },
    {
      id: "timer", topic: "Loops and timing", title: "The timer that's already late",
      code: `ElapsedTime timer = new ElapsedTime();
// ...setup code, then the drivers wait for the match...
waitForStart();

left.setPower(0.5);
right.setPower(0.5);
while (opModeIsActive() && timer.seconds() < 2.0) {
    idle();
}`,
      prompt: "In testing the robot drives for 2 seconds, but in a real match it barely moves. Why?",
      type: "choice",
      options: ["The timer started counting during INIT, so 2 seconds had already passed", "ElapsedTime only counts milliseconds", "idle() stops the motors", "The loop needs a sleep() inside it"],
      answer: 0,
      explain: "An <code>ElapsedTime</code> starts counting when it's created. Call <code>timer.reset();</code> right after <code>waitForStart()</code> so it measures from the start of the match.",
    },
    {
      id: "offbyone", topic: "Java basics", title: "One too many",
      code: `DcMotor[] motors = {frontLeft, frontRight, backLeft, backRight};
for (int i = 0; i <= motors.length; i++) {
    motors[i].setPower(0);
}`,
      prompt: "This crashes with an ArrayIndexOutOfBoundsException. Click the line with the bug.",
      type: "line", answer: 2,
      explain: "An array with 4 items has indexes 0, 1, 2, and 3. The loop should stop before 4: use <code>i < motors.length</code>, not <code><=</code>.",
    },
    {
      id: "iterloop", topic: "Loops and timing", title: "The frozen loop()",
      code: `@TeleOp(name = "Drive")
public class Drive extends OpMode {
    // ...init() gets the motors...
    @Override
    public void loop() {
        while (gamepad1.a) {
            arm.setPower(0.5);
        }
        arm.setPower(0);
        left.setPower(-gamepad1.left_stick_y);
    }
}`,
      prompt: "Holding A freezes the whole robot, and the app warns that loop() is stuck. Click the line to change.",
      type: "line", answer: 6,
      explain: "In an OpMode, <code>loop()</code> is called over and over and must finish quickly each time. A <code>while</code> that waits on a button never lets it return. Use <code>if (gamepad1.a)</code>: the next call of loop() checks again.",
    },
    {
      id: "wrap", topic: "IMU", title: "Stuck at 180",
      code: `// Turn around to face the other way
left.setPower(-0.3);
right.setPower(0.3);
while (opModeIsActive() && heading() < 180) {
    idle();
}
left.setPower(0);
right.setPower(0);`,
      prompt: "The robot spins forever when turning to 180°. Why?",
      type: "choice",
      options: ["The heading jumps from 180 to -180, so it never gets above 180", "IMUs can't measure past 90°", "idle() resets the heading", "The motor powers need the same sign"],
      answer: 0,
      explain: "The IMU heading runs from -180 to 180. Turning past 179.9 jumps to -179.9, so <code>heading() < 180</code> stays true forever. Turn to 178 instead, or wrap the error into -180 to 180 (see the <i>Shortest turn</i> drill).",
    },
    {
      id: "gamepad2", topic: "Gamepad", title: "The driver's stick does nothing",
      code: `while (opModeIsActive()) {
    // Driver uses controller 1, operator uses controller 2
    double drive = -gamepad2.left_stick_y;
    double turn = gamepad1.right_stick_x;
    left.setPower(drive + turn);
    right.setPower(drive - turn);
    arm.setPower(-gamepad2.right_stick_y);
}`,
      prompt: "The driver can turn, but pushing their left stick doesn't drive. Click the line with the bug.",
      type: "line", answer: 3,
      explain: "Driving reads <code>gamepad2</code>, the operator's controller. It should be <code>gamepad1.left_stick_y</code>. Mixing up gamepad1 and gamepad2 is a classic!",
    },
    {
      id: "nobreak", topic: "State machines", title: "It skips a step",
      code: `switch (state) {
    case DRIVE:
        drive(0.5);
        if (distance() < 12) {
            state = State.TURN;
        }
    case TURN:
        turn(0.3);
        if (heading() > 88) {
            state = State.DONE;
        }
        break;
    case DONE:
        drive(0);
        break;
}`,
      prompt: "The robot should drive straight first and turn later. Instead it curves right from the start. Why?",
      type: "choice",
      options: ["The DRIVE case has no break, so its code runs and then the TURN code runs too", "The heading is above 88 when the match starts", "A switch can't change state inside a case", "drive() and turn() can't be in the same OpMode"],
      answer: 0,
      explain: "Without <code>break</code>, Java keeps going into the next case. So every loop runs DRIVE <i>and</i> TURN, and the last power wins. Add <code>break;</code> at the end of the DRIVE case.",
    },
    {
      id: "nullunit", topic: "Sensors", title: "Way too close",
      code: `DistanceSensor eyes = hardwareMap.get(DistanceSensor.class, "eyes");
waitForStart();

left.setPower(0.3);
right.setPower(0.3);
while (opModeIsActive() && eyes.getDistance(DistanceUnit.CM) > 8) {
    idle();
}
left.setPower(0);
right.setPower(0);`,
      prompt: "The robot should stop 8 inches from the wall, but it stops about 3 inches away. Click the line with the bug.",
      type: "line", answer: 6,
      explain: "The sensor is read in <b>centimeters</b>, and 8 cm is only about 3 inches. Use <code>DistanceUnit.INCH</code>. Unit mix-ups are easy to miss because the code still runs.",
    },
    {
      id: "shadow", topic: "Classes", title: "The motor that's null",
      code: `public class Lift {
    DcMotor motor;

    public Lift(HardwareMap hw) {
        DcMotor motor = hw.get(DcMotor.class, "lift");
    }

    public void up() {
        motor.setPower(0.6);
    }
}`,
      prompt: "Calling <code>lift.up()</code> crashes with a NullPointerException, even though the name on the robot is right. Click the line with the bug.",
      type: "line", answer: 4,
      explain: "Writing <code>DcMotor</code> again makes a <b>new</b> variable that disappears when the constructor ends, so the class's own <code>motor</code> is never set. Drop the type: <code>motor = hw.get(DcMotor.class, \"lift\");</code>.",
    },
    {
      id: "thisgain", topic: "Classes", title: "The PID that does nothing",
      code: `public class PController {
    double kP;

    public PController(double kP) {
        kP = kP;
    }

    public double power(double target, double now) {
        return kP * (target - now);
    }
}`,
      prompt: "<code>new PController(0.01)</code> always gives a power of 0. Click the line with the bug.",
      type: "line", answer: 4,
      explain: "Both names mean the value in the ( ), so the line copies it onto itself and the class's <code>kP</code> stays 0. Use <code>this.kP = kP;</code>. <code>this.kP</code> is the object's own variable.",
    },
    {
      id: "listend", topic: "Lists", title: "One item too many",
      code: `List<Double> readings = new ArrayList<>();
readings.add(11.8);
readings.add(12.1);
readings.add(12.0);

double newest = readings.get(readings.size());
telemetry.addData("Newest", newest);`,
      prompt: "This crashes with an IndexOutOfBoundsException. What fixes it?",
      type: "choice",
      options: ["Use readings.get(readings.size() - 1)", "Use readings.get(3)", "Use readings.length instead of readings.size()", "Make the list with new ArrayList<>(3)"],
      answer: 0,
      explain: "Positions start at 0, so a list of 3 has items 0, 1, and 2. The last one is always at <code>size() - 1</code>.",
    },
  ];

  /* ------------------------------------------------------------ Level 2 */
  const D = (v) => ({ v, t: "double" }), I = (v) => ({ v, t: "int" }), B = (v) => ({ v, t: "boolean" });
  const A = (elem, vals) => ({ t: "array", v: { elem, items: vals.map((v) => ({ v, t: elem })) } });
  const DRILLS = [
    {
      id: "clip", topic: "Motor power", title: "Keep power in range",
      intro: "Motor power must stay between <code>-1.0</code> and <code>1.0</code>. Return <code>power</code>, but capped: anything above 1.0 becomes 1.0, anything below -1.0 becomes -1.0.",
      method: "clip", returns: "double", params: ["power"],
      template: `double clip(double power) {
    // Your code here

    return power;
}`,
      solution: `double clip(double power) {
    if (power > 1.0) {
        return 1.0;
    }
    if (power < -1.0) {
        return -1.0;
    }
    return power;
}`,
      hint: "Two if statements work: one for <code>power > 1.0</code> and one for <code>power < -1.0</code>. Or try <code>Math.max(-1.0, Math.min(1.0, power))</code>.",
      tests: [[D(0.5)], [D(1.7)], [D(-2.0)], [D(-0.3)], [D(1.0)], [D(0.0)]],
    },
    {
      id: "deadzone", topic: "Gamepad", title: "Joystick deadzone",
      intro: "Worn joysticks don't rest exactly at 0, so robots creep. If the stick is closer to 0 than <code>0.1</code> (either direction), return <code>0.0</code>. Otherwise return the stick value unchanged.",
      method: "deadzone", returns: "double", params: ["stick"],
      template: `double deadzone(double stick) {
    // Your code here

    return stick;
}`,
      solution: `double deadzone(double stick) {
    if (Math.abs(stick) < 0.1) {
        return 0.0;
    }
    return stick;
}`,
      hint: "<code>Math.abs(stick)</code> gives the distance from 0, whether the stick is pushed up or down.",
      tests: [[D(0.05)], [D(-0.08)], [D(0.6)], [D(-0.75)], [D(0.0)], [D(0.25)]],
    },
    {
      id: "average", topic: "Java math", title: "Average of two encoders",
      intro: "Return the average of the left and right encoder readings as a double. Watch out: both inputs are <code>int</code>s, so the average of 100 and 101 should be <code>100.5</code>, not 100.",
      method: "average", returns: "double", params: ["left", "right"],
      template: `double average(int left, int right) {
    // Your code here

    return 0;
}`,
      solution: `double average(int left, int right) {
    return (left + right) / 2.0;
}`,
      hint: "<code>(left + right) / 2</code> is int ÷ int, which drops the .5. Divide by <code>2.0</code> instead.",
      tests: [[I(100), I(101)], [I(0), I(0)], [I(-3), I(4)], [I(1500), I(1480)], [I(7), I(8)]],
    },
    {
      id: "toinches", topic: "Encoders", title: "Ticks to inches",
      intro: "Turn encoder ticks into inches driven. One wheel rotation is <code>TICKS_PER_REV</code> ticks and moves the robot one wheel circumference (π × diameter).",
      method: "ticksToInches", returns: "double", params: ["ticks"],
      template: `static final double TICKS_PER_REV = 537.7;   // goBILDA 312 rpm motor
static final double WHEEL_DIAMETER = 3.78;   // inches (96 mm wheel)

double ticksToInches(int ticks) {
    // Your code here

    return 0;
}`,
      solution: `static final double TICKS_PER_REV = 537.7;   // goBILDA 312 rpm motor
static final double WHEEL_DIAMETER = 3.78;   // inches (96 mm wheel)

double ticksToInches(int ticks) {
    double rotations = ticks / TICKS_PER_REV;
    return rotations * Math.PI * WHEEL_DIAMETER;
}`,
      hint: "First find how many wheel rotations that is: <code>ticks / TICKS_PER_REV</code>. Then multiply by the circumference: <code>Math.PI * WHEEL_DIAMETER</code>.",
      tests: [[I(537)], [I(0)], [I(1000)], [I(-2000)], [I(5377)]],
    },
    {
      id: "toticks", topic: "Encoders", title: "Inches to ticks",
      intro: "The opposite direction: turn a distance in inches into a whole number of encoder ticks, rounded to the nearest tick, for <code>setTargetPosition</code>.",
      method: "inchesToTicks", returns: "int", params: ["inches"],
      template: `static final double TICKS_PER_REV = 537.7;
static final double WHEEL_DIAMETER = 3.78;   // inches

int inchesToTicks(double inches) {
    // Your code here

    return 0;
}`,
      solution: `static final double TICKS_PER_REV = 537.7;
static final double WHEEL_DIAMETER = 3.78;   // inches

int inchesToTicks(double inches) {
    double ticks = inches / (Math.PI * WHEEL_DIAMETER) * TICKS_PER_REV;
    return (int) Math.round(ticks);
}`,
      hint: "Work out the ticks as a double, then round it. <code>Math.round</code> gives a <code>long</code>, so convert it: <code>(int) Math.round(ticks)</code>.",
      tests: [[D(12.0)], [D(0.0)], [D(24.5)], [D(-6.0)], [D(100.0)]],
    },
    {
      id: "slow", topic: "Drive code", title: "Slow mode",
      intro: "Drivers hold a bumper for precise moves. If <code>slow</code> is true, return 40% of the power (<code>power × 0.4</code>). If not, return the power unchanged.",
      method: "scale", returns: "double", params: ["power", "slow"],
      template: `double scale(double power, boolean slow) {
    // Your code here

    return power;
}`,
      solution: `double scale(double power, boolean slow) {
    if (slow) {
        return power * 0.4;
    }
    return power;
}`,
      hint: "<code>slow</code> is already true or false, so you can write <code>if (slow)</code>. You could also use <code>slow ? power * 0.4 : power</code>.",
      tests: [[D(1.0), B(true)], [D(1.0), B(false)], [D(-0.5), B(true)], [D(0.25), B(false)], [D(0.0), B(true)]],
    },
    {
      id: "arcade", topic: "Drive code", title: "Arcade drive (left side)",
      intro: "In arcade drive, one stick moves forward and back (<code>drive</code>) and another turns (<code>turn</code>). The left wheels get <code>drive + turn</code>. Return that, kept between -1.0 and 1.0.",
      method: "leftPower", returns: "double", params: ["drive", "turn"],
      template: `double leftPower(double drive, double turn) {
    // Your code here

    return 0;
}`,
      solution: `double leftPower(double drive, double turn) {
    return Range.clip(drive + turn, -1.0, 1.0);
}`,
      hint: "Add them, then cap the result. FTC has a helper for capping: <code>Range.clip(value, -1.0, 1.0)</code>.",
      tests: [[D(0.5), D(0.0)], [D(0.5), D(0.5)], [D(0.0), D(0.4)], [D(0.8), D(0.6)], [D(-0.5), D(0.2)], [D(-0.9), D(-0.4)]],
    },
    {
      id: "mecanum", topic: "Drive code", title: "Mecanum front-left wheel",
      intro: "For mecanum drive, the front-left wheel gets <code>y + x + rx</code>. To keep every wheel in the right ratio, divide by the bigger of <code>|y| + |x| + |rx|</code> and <code>1</code>.",
      method: "frontLeft", returns: "double", params: ["y", "x", "rx"],
      template: `double frontLeft(double y, double x, double rx) {
    // Your code here

    return 0;
}`,
      solution: `double frontLeft(double y, double x, double rx) {
    double denominator = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(rx), 1);
    return (y + x + rx) / denominator;
}`,
      hint: "Make a variable <code>denominator = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(rx), 1)</code>, then return <code>(y + x + rx) / denominator</code>.",
      tests: [[D(1.0), D(0.0), D(0.0)], [D(0.0), D(1.0), D(0.0)], [D(1.0), D(1.0), D(0.0)], [D(0.5), D(0.5), D(0.5)], [D(0.5), D(-0.5), D(0.0)], [D(0.3), D(0.2), D(0.1)]],
    },
    {
      id: "holdarm", topic: "Control", title: "Hold the arm (P controller)",
      intro: "A proportional controller pushes harder the farther the arm is from its target: power = <code>kP × (target − current)</code>. Use <code>kP = 0.005</code> and keep the power between <code>-0.8</code> and <code>0.8</code>.",
      method: "holdArm", returns: "double", params: ["target", "current"],
      template: `static final double KP = 0.005;

double holdArm(int target, int current) {
    // Your code here

    return 0;
}`,
      solution: `static final double KP = 0.005;

double holdArm(int target, int current) {
    double error = target - current;
    return Range.clip(KP * error, -0.8, 0.8);
}`,
      hint: "The error is <code>target - current</code>. Multiply by <code>KP</code>, then cap it with <code>Range.clip(..., -0.8, 0.8)</code>.",
      tests: [[I(500), I(500)], [I(500), I(400)], [I(500), I(0)], [I(0), I(300)], [I(100), I(140)]],
    },
    {
      id: "attarget", topic: "Control", title: "Close enough",
      intro: "Motors never stop exactly on a number. Return <code>true</code> when <code>position</code> is within 15 ticks of <code>target</code> (either side), otherwise <code>false</code>.",
      method: "atTarget", returns: "boolean", params: ["position", "target"],
      template: `boolean atTarget(int position, int target) {
    // Your code here

    return false;
}`,
      solution: `boolean atTarget(int position, int target) {
    return Math.abs(target - position) <= 15;
}`,
      hint: "<code>Math.abs(target - position)</code> is how far off you are. Compare it with 15 and return the result directly.",
      tests: [[I(100), I(100)], [I(110), I(100)], [I(85), I(100)], [I(84), I(100)], [I(130), I(100)], [I(-10), I(0)]],
    },
    {
      id: "angle", topic: "Control", title: "Shortest turn",
      intro: "The IMU heading runs from -180° to 180°. Return how far to turn from <code>heading</code> to reach <code>target</code>, taking the short way around: always between -180 and 180. From 170° to -170° is <code>20</code>, not -340.",
      method: "angleError", returns: "double", params: ["target", "heading"],
      template: `double angleError(double target, double heading) {
    double error = target - heading;
    // Your code here: wrap error into the range -180 to 180

    return error;
}`,
      solution: `double angleError(double target, double heading) {
    double error = target - heading;
    while (error > 180) {
        error -= 360;
    }
    while (error <= -180) {
        error += 360;
    }
    return error;
}`,
      hint: "If the error is more than 180, subtract 360. If it's -180 or less, add 360. A while loop handles big values too.",
      tests: [[D(90), D(0)], [D(-170), D(170)], [D(170), D(-170)], [D(45), D(-90)], [D(-90), D(135)], [D(0), D(0)]],
    },
    {
      id: "pressed", topic: "Gamepad", title: "Just pressed",
      intro: "To toggle something with one button, you need to know when it was <i>just</i> pressed. Return <code>true</code> only if the button is down now (<code>now</code>) and was up on the last loop (<code>before</code>).",
      method: "justPressed", returns: "boolean", params: ["now", "before"],
      template: `boolean justPressed(boolean now, boolean before) {
    // Your code here

    return false;
}`,
      solution: `boolean justPressed(boolean now, boolean before) {
    return now && !before;
}`,
      hint: "“Down now” is <code>now</code>. “Was up before” is <code>!before</code>. Combine them with <code>&&</code>.",
      tests: [[B(true), B(false)], [B(true), B(true)], [B(false), B(true)], [B(false), B(false)]],
    },
    {
      id: "maxabs", topic: "Loops and arrays", title: "Biggest power",
      intro: "Return the largest <i>size</i> of any power in the array, ignoring the sign. For <code>{0.5, -1.2, 0.8}</code> that's <code>1.2</code>. Mecanum code uses this to scale all four wheel powers.",
      method: "maxAbs", returns: "double", params: ["powers"],
      template: `double maxAbs(double[] powers) {
    double biggest = 0;
    // Your code here: look at every power

    return biggest;
}`,
      solution: `double maxAbs(double[] powers) {
    double biggest = 0;
    for (double p : powers) {
        if (Math.abs(p) > biggest) {
            biggest = Math.abs(p);
        }
    }
    return biggest;
}`,
      hint: "A for-each loop visits every item: <code>for (double p : powers) { ... }</code>. Inside it, if <code>Math.abs(p)</code> is bigger than <code>biggest</code>, store it.",
      tests: [[A("double", [0.5, -1.2, 0.8])], [A("double", [0, 0, 0, 0])], [A("double", [-0.3])], [A("double", [1, 1, -1, 0.2])], [A("double", [0.1, 0.25, -0.05, 0.2])]],
    },
    {
      id: "countabove", topic: "Loops and arrays", title: "Count the readings",
      intro: "A distance sensor saved several readings. Return how many are <b>greater than</b> <code>limit</code>.",
      method: "countAbove", returns: "int", params: ["readings", "limit"],
      template: `int countAbove(int[] readings, int limit) {
    int count = 0;
    // Your code here

    return count;
}`,
      solution: `int countAbove(int[] readings, int limit) {
    int count = 0;
    for (int i = 0; i < readings.length; i++) {
        if (readings[i] > limit) {
            count++;
        }
    }
    return count;
}`,
      hint: "Loop with <code>for (int i = 0; i < readings.length; i++)</code> and add one to <code>count</code> (<code>count++;</code>) whenever <code>readings[i] > limit</code>.",
      tests: [[A("int", [10, 50, 90]), I(40)], [A("int", []), I(0)], [A("int", [5, 5, 5]), I(5)], [A("int", [-3, 2, 8, 100]), I(-5)], [A("int", [7]), I(6)]],
    },
    {
      id: "averageall", topic: "Loops and arrays", title: "Average them all",
      intro: "Return the average of every encoder reading in the array as a double. If the array is empty, return <code>0.0</code>. Careful with whole-number division again!",
      method: "averageAll", returns: "double", params: ["ticks"],
      template: `double averageAll(int[] ticks) {
    int total = 0;
    // Your code here

    return 0;
}`,
      solution: `double averageAll(int[] ticks) {
    if (ticks.length == 0) {
        return 0.0;
    }
    int total = 0;
    for (int t : ticks) {
        total += t;
    }
    return (double) total / ticks.length;
}`,
      hint: "Add every item to <code>total</code> in a loop. Then divide, but make one side a double first: <code>(double) total / ticks.length</code>. Check <code>ticks.length == 0</code> before dividing.",
      tests: [[A("int", [100, 101])], [A("int", [10, 20, 30, 41])], [A("int", [])], [A("int", [-5])], [A("int", [3, 4])]],
    },
    {
      id: "ramp", topic: "Control", title: "Smooth acceleration",
      intro: "Jumping straight to full power makes robots skid. Move <code>current</code> toward <code>target</code> by at most <code>0.05</code> per loop. If it's already within 0.05, return <code>target</code>.",
      method: "ramp", returns: "double", params: ["current", "target"],
      template: `double ramp(double current, double target) {
    // Your code here

    return target;
}`,
      solution: `double ramp(double current, double target) {
    double diff = target - current;
    if (Math.abs(diff) <= 0.05) {
        return target;
    }
    return current + Math.signum(diff) * 0.05;
}`,
      hint: "Find <code>diff = target - current</code>. If it's small, return the target. Otherwise add 0.05 in the right direction: <code>Math.signum(diff)</code> is 1.0 or -1.0.",
      tests: [[D(0), D(1)], [D(0.5), D(0.52)], [D(0.3), D(-1)], [D(1), D(1)], [D(-0.2), D(0)]],
    },
    {
      id: "shootspeed", topic: "Shooter", title: "RPM to ticks per second",
      intro: "<code>setVelocity()</code> on a DcMotorEx wants ticks per second, but shooter speeds are usually planned in RPM (turns per minute). The flywheel is on a bare motor whose encoder counts <code>TICKS_PER_REV</code> ticks each turn. Return the ticks per second for <code>rpm</code>.",
      method: "rpmToTicksPerSecond", returns: "double", params: ["rpm"],
      template: `static final double TICKS_PER_REV = 28;   // bare goBILDA 6000 rpm motor

double rpmToTicksPerSecond(double rpm) {
    // Your code here

    return rpm;
}`,
      solution: `static final double TICKS_PER_REV = 28;   // bare goBILDA 6000 rpm motor

double rpmToTicksPerSecond(double rpm) {
    return rpm / 60.0 * TICKS_PER_REV;
}`,
      hint: "Turns per second is <code>rpm / 60.0</code>. Each turn is <code>TICKS_PER_REV</code> ticks, so multiply.",
      tests: [[D(3000)], [D(6000)], [D(0)], [D(2250)], [D(1234.5)]],
    },
    {
      id: "readyshoot", topic: "Shooter", title: "Up to speed?",
      intro: "Feeding a ball before the flywheel is up to speed makes it fall short. Return <code>true</code> only when <code>target</code> is above 0 and <code>velocity</code> is within 3% of <code>target</code> (either side). For a target of 1000, anything from 970 to 1030 counts.",
      method: "readyToShoot", returns: "boolean", params: ["velocity", "target"],
      template: `boolean readyToShoot(double velocity, double target) {
    // Your code here

    return false;
}`,
      solution: `boolean readyToShoot(double velocity, double target) {
    if (target <= 0) {
        return false;
    }
    return Math.abs(velocity - target) <= target * 0.03;
}`,
      hint: "<code>Math.abs(velocity - target)</code> is how far off the speed is. Compare it with <code>target * 0.03</code>, and check <code>target > 0</code> first.",
      tests: [[D(1000), D(1000)], [D(980), D(1000)], [D(960), D(1000)], [D(1031), D(1000)], [D(0), D(0)], [D(2100), D(2150)], [D(500), D(1050)]],
    },
    {
      id: "isblue", topic: "Sensors", title: "Is it blue?",
      intro: "A color sensor gives three numbers: how much <code>red</code>, <code>green</code>, and <code>blue</code> it sees. Bright light makes all of them bigger, so compare them with each other. Return <code>true</code> when <code>blue</code> is more than <b>1.5 times</b> both of the others.",
      method: "isBlue", returns: "boolean", params: ["red", "green", "blue"],
      template: `boolean isBlue(int red, int green, int blue) {
    // Your code here

    return false;
}`,
      solution: `boolean isBlue(int red, int green, int blue) {
    return blue > red * 1.5 && blue > green * 1.5;
}`,
      hint: "Check both with &&: <code>blue > red * 1.5</code> and <code>blue > green * 1.5</code>.",
      tests: [[I(58), I(118), I(334)], [I(92), I(96), I(94)], [I(348), I(92), I(74)], [I(612), I(640), I(628)], [I(20), I(70), I(100)], [I(100), I(100), I(150)], [I(200), I(410), I(800)]],
    },
    {
      id: "slowdown", topic: "Sensors", title: "Slow down near the wall",
      intro: "Drive fast when the wall is far and slow when it's near. Using the <code>distance</code> in inches, return <code>0.6</code> above 30, <code>0.25</code> above 8 (up to 30), and <code>0.0</code> at 8 or less.",
      method: "approachPower", returns: "double", params: ["distance"],
      template: `double approachPower(double distance) {
    // Your code here

    return 0.6;
}`,
      solution: `double approachPower(double distance) {
    if (distance > 30) {
        return 0.6;
    } else if (distance > 8) {
        return 0.25;
    }
    return 0.0;
}`,
      hint: "Check the biggest distance first: <code>if (distance > 30)</code>, then <code>else if (distance > 8)</code>, then return 0.0.",
      tests: [[D(60)], [D(30)], [D(30.1)], [D(12)], [D(8)], [D(3)], [D(322.4)]],
    },
    {
      id: "nextlift", topic: "State machines", title: "One button, three heights",
      intro: "Each press of a button moves the lift to the next height: <code>0</code> (down), <code>1</code> (middle), <code>2</code> (top), and then back to <code>0</code>. Use a <code>switch</code> to return the encoder target for a <code>level</code>: 0 is <code>0</code>, 1 is <code>1100</code>, 2 is <code>2400</code>. Anything else should return <code>0</code>, so a mistake can't break the lift.",
      method: "liftTarget", returns: "int", params: ["level"],
      template: `int liftTarget(int level) {
    switch (level) {
        case 1:
            // Your code here
            break;
        // Add the other levels
        default:
            return 0;
    }
    return 0;
}`,
      solution: `int liftTarget(int level) {
    switch (level) {
        case 1:
            return 1100;
        case 2:
            return 2400;
        default:
            return 0;
    }
}`,
      hint: "Inside a case you can return right away: <code>case 1: return 1100;</code>. Level 0 can share the <code>default</code>.",
      tests: [[I(0)], [I(1)], [I(2)], [I(3)], [I(-1)]],
    },
    {
      id: "lastthree", topic: "Lists", title: "Smooth out a jumpy sensor",
      intro: "Sensors jump around, so teams average the newest few readings. Return the average of the <b>last three</b> readings. If there are fewer than three, average what's there, and return <code>0</code> if there are none. A list makes it easy to drop the oldest ones.",
      method: "smooth", returns: "double", params: ["readings"],
      template: `double smooth(double[] readings) {
    List<Double> recent = new ArrayList<>();
    for (double r : readings) {
        recent.add(r);
        // Your code here: if there are more than 3, remove the oldest
    }

    // Your code here: return the average
    return 0;
}`,
      solution: `double smooth(double[] readings) {
    List<Double> recent = new ArrayList<>();
    for (double r : readings) {
        recent.add(r);
        if (recent.size() > 3) {
            recent.remove(0);
        }
    }

    if (recent.isEmpty()) {
        return 0;
    }
    double total = 0;
    for (double r : recent) {
        total += r;
    }
    return total / recent.size();
}`,
      hint: "The oldest reading is at position 0: <code>if (recent.size() > 3) { recent.remove(0); }</code>. For the average, add everything up and divide by <code>recent.size()</code>, but check <code>recent.isEmpty()</code> first.",
      tests: [[A("double", [10, 12, 11])], [A("double", [50, 10, 12, 11])], [A("double", [8, 9])], [A("double", [])], [A("double", [1, 2, 3, 4, 5, 6])]],
    },
    {
      id: "pclass", topic: "Classes", title: "Your first controller class",
      intro: "Finish the <code>PController</code> class. The constructor should save <code>kP</code>, and <code>calculate</code> should return <code>kP * (target - now)</code>. <code>armPower</code> uses your class to hold an arm at a target.",
      method: "armPower", returns: "double", params: ["target", "now"],
      template: `class PController {
    double kP;

    PController(double kP) {
        // Your code here: save kP in this object
    }

    double calculate(double target, double now) {
        // Your code here
        return 0;
    }
}

double armPower(double target, double now) {
    PController arm = new PController(0.005);
    return arm.calculate(target, now);
}`,
      solution: `class PController {
    double kP;

    PController(double kP) {
        this.kP = kP;
    }

    double calculate(double target, double now) {
        return kP * (target - now);
    }
}

double armPower(double target, double now) {
    PController arm = new PController(0.005);
    return arm.calculate(target, now);
}`,
      hint: "The object's own variable is <code>this.kP</code>, so the constructor needs <code>this.kP = kP;</code>. In <code>calculate</code>, the error is <code>target - now</code>.",
      tests: [[D(200), D(0)], [D(200), D(200)], [D(100), D(180)], [D(-40), D(20)]],
    },
  ];

  /* ------------------------------------------------------------ Level 3 */
  const SETUP = `        DcMotor left = hardwareMap.get(DcMotor.class, "left");
        DcMotor right = hardwareMap.get(DcMotor.class, "right");`;
  const DRIVE_HELPER = `    // Drives straight for a distance using the left encoder.
    void driveInches(double inches, double power) {
        int start = left.getCurrentPosition();
        int target = (int) Math.round(inches * TICKS_PER_INCH);
        left.setPower(power);
        right.setPower(power);
        while (opModeIsActive() && left.getCurrentPosition() - start < target) {
            idle();
        }
        left.setPower(0);
        right.setPower(0);
        sleep(250);
    }`;
  const HEADING = `    // The robot's heading in degrees. Positive = turned left.
    double heading() {
        return imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES);
    }`;
  const TURN_SOLUTION = `    // Spins in place until the heading is within 1 degree of target.
    void turnTo(double target) {
        double error = target - heading();
        while (opModeIsActive() && Math.abs(error) > 1) {
            double power = Range.clip(error * 0.02, -0.4, 0.4);
            if (Math.abs(power) < 0.08) {
                power = 0.08 * Math.signum(power);
            }
            left.setPower(-power);
            right.setPower(power);
            error = target - heading();
        }
        left.setPower(0);
        right.setPower(0);
        sleep(250);
    }`;
  const FIELDS = (extra = "") => `    DcMotor left, right;
    IMU imu;${extra}
    static final double TICKS_PER_INCH = 45.3;   // goBILDA 312 rpm motor, 96 mm wheel
`;
  const INIT = (extra = "") => `        left = hardwareMap.get(DcMotor.class, "left");
        right = hardwareMap.get(DcMotor.class, "right");
        imu = hardwareMap.get(IMU.class, "imu");${extra}
        imu.initialize(new IMU.Parameters(new RevHubOrientationOnRobot(
                RevHubOrientationOnRobot.LogoFacingDirection.UP,
                RevHubOrientationOnRobot.UsbFacingDirection.FORWARD)));
        right.setDirection(DcMotor.Direction.REVERSE);
        left.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        right.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        imu.resetYaw();`;

  const MEC_SETUP = `        DcMotor frontLeft = hardwareMap.get(DcMotor.class, "frontLeft");
        DcMotor frontRight = hardwareMap.get(DcMotor.class, "frontRight");
        DcMotor backLeft = hardwareMap.get(DcMotor.class, "backLeft");
        DcMotor backRight = hardwareMap.get(DcMotor.class, "backRight");
        frontRight.setDirection(DcMotor.Direction.REVERSE);
        backRight.setDirection(DcMotor.Direction.REVERSE);`;
  const TANK_SETUP = `        DcMotor left = hardwareMap.get(DcMotor.class, "left");
        DcMotor right = hardwareMap.get(DcMotor.class, "right");
        right.setDirection(DcMotor.Direction.REVERSE);`;

  const CHALLENGES = [
    {
      id: "first", title: "First drive", topic: "Motors and sleep",
      brief: "Drive forward into the blue parking zone and stop there. Set both motors' power, wait with <code>sleep()</code>, then set the power back to 0.",
      start: { x: 36, y: 16, h: 0 },
      zones: [{ id: "park", x: 24, y: 60, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "First Drive")
public class FirstDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);

        waitForStart();

        // Drive forward into the parking zone, then stop.
        // Try power 0.5 and sleep(2000), which waits 2000 ms (2 seconds).

    }
}`,
      solution: `@Autonomous(name = "First Drive")
public class FirstDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);

        waitForStart();

        left.setPower(0.5);
        right.setPower(0.5);
        sleep(1900);
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["Three steps: <code>left.setPower(0.5);</code> and <code>right.setPower(0.5);</code>, then <code>sleep(2000);</code>, then set both powers to <code>0</code>.", "If you stop short, sleep longer. If you overshoot, sleep less. At power 0.5 this robot drives about 30 inches per second."],
      battery: "full",
    },
    {
      id: "spin", title: "Why does it spin?", topic: "Motor direction",
      brief: "This program should drive straight into the zone, but the robot spins in place. Add <b>one line</b> to fix it.",
      start: { x: 108, y: 16, h: 0 },
      zones: [{ id: "park", x: 96, y: 60, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "Spin Fix")
public class SpinFix extends LinearOpMode {

    @Override
    public void runOpMode() {
${SETUP}

        waitForStart();

        left.setPower(0.5);
        right.setPower(0.5);
        sleep(1900);
        left.setPower(0);
        right.setPower(0);
    }
}`,
      solution: `@Autonomous(name = "Spin Fix")
public class SpinFix extends LinearOpMode {

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);

        waitForStart();

        left.setPower(0.5);
        right.setPower(0.5);
        sleep(1900);
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["The two drive motors face opposite directions on the robot, so the same power turns their wheels opposite ways.", "Before <code>waitForStart()</code>, add <code>right.setDirection(DcMotor.Direction.REVERSE);</code>"],
      battery: "full",
    },
    {
      id: "encoders", title: "Encoders beat timers", topic: "Encoders",
      brief: "The parking zone is only 12 inches deep, and this robot's battery changes every run, so <code>sleep()</code> timing won't be reliable. Drive <b>48 inches</b> using the encoder: keep driving while <code>left.getCurrentPosition()</code> is less than the target.",
      start: { x: 72, y: 16, h: 0 },
      zones: [{ id: "park", x: 60, y: 60, w: 24, h: 12, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "Encoder Drive")
public class EncoderDrive extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;   // goBILDA 312 rpm motor, 96 mm wheel

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);
        left.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);
        left.setMode(DcMotor.RunMode.RUN_WITHOUT_ENCODER);

        waitForStart();

        int target = (int) Math.round(48 * TICKS_PER_INCH);

        // 1. Start both motors.
        // 2. Loop while opModeIsActive() and the left encoder is below target.
        //    Show the encoder with telemetry inside the loop.
        // 3. Stop both motors.

    }
}`,
      solution: `@Autonomous(name = "Encoder Drive")
public class EncoderDrive extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;   // goBILDA 312 rpm motor, 96 mm wheel

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);
        left.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);
        left.setMode(DcMotor.RunMode.RUN_WITHOUT_ENCODER);

        waitForStart();

        int target = (int) Math.round(48 * TICKS_PER_INCH);

        left.setPower(0.5);
        right.setPower(0.5);
        while (opModeIsActive() && left.getCurrentPosition() < target) {
            telemetry.addData("Ticks", left.getCurrentPosition());
            telemetry.addData("Target", target);
            telemetry.update();
        }
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["Set both powers to 0.5 first. Then write <code>while (opModeIsActive() && left.getCurrentPosition() < target) { ... }</code>.", "Inside the loop, <code>telemetry.addData(\"Ticks\", left.getCurrentPosition());</code> and <code>telemetry.update();</code> let you watch it count. After the loop, set both powers to 0."],
      battery: "random",
    },
    {
      id: "rtp", title: "Run to position", topic: "Encoders",
      brief: "Let the motor controller do the work. Give both motors a target of <b>56 inches</b> in ticks, switch them to <code>RUN_TO_POSITION</code>, set a power, and wait while they're busy.",
      start: { x: 72, y: 16, h: 0 },
      zones: [{ id: "park", x: 60, y: 66, w: 24, h: 12, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "Run To Position")
public class RunToPosition extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);
        left.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);
        right.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);

        waitForStart();

        int target = (int) Math.round(56 * TICKS_PER_INCH);

        // 1. setTargetPosition(target) on both motors
        // 2. setMode(DcMotor.RunMode.RUN_TO_POSITION) on both motors
        // 3. setPower(0.6) on both motors
        // 4. wait while (opModeIsActive() && (left.isBusy() || right.isBusy()))
        // 5. set both powers to 0

    }
}`,
      solution: `@Autonomous(name = "Run To Position")
public class RunToPosition extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;

    @Override
    public void runOpMode() {
${SETUP}
        right.setDirection(DcMotor.Direction.REVERSE);
        left.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);
        right.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);

        waitForStart();

        int target = (int) Math.round(56 * TICKS_PER_INCH);

        left.setTargetPosition(target);
        right.setTargetPosition(target);
        left.setMode(DcMotor.RunMode.RUN_TO_POSITION);
        right.setMode(DcMotor.RunMode.RUN_TO_POSITION);
        left.setPower(0.6);
        right.setPower(0.6);
        while (opModeIsActive() && (left.isBusy() || right.isBusy())) {
            telemetry.addData("Left", left.getCurrentPosition());
            telemetry.addData("Right", right.getCurrentPosition());
            telemetry.update();
        }
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["Order matters: <code>setTargetPosition</code> must come <i>before</i> <code>setMode(DcMotor.RunMode.RUN_TO_POSITION)</code>, or the motor throws an error.", "In RUN_TO_POSITION, <code>setPower(0.6)</code> is the top speed. The motor slows down by itself near the target. <code>isBusy()</code> turns false once it arrives."],
      battery: "random",
    },
    {
      id: "turn", title: "Turn with the IMU", topic: "IMU and methods",
      brief: "Drive up, turn left 90°, and park in the zone. <code>driveInches</code> and <code>heading()</code> are written for you. Finish <code>turnTo(target)</code>: spin in place until <code>heading()</code> is close to the target. Watch out: the robot keeps turning a little after the motors stop.",
      start: { x: 108, y: 16, h: 0 },
      zones: [{ id: "park", x: 36, y: 60, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "IMU Turn")
public class ImuTurn extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        driveInches(56, 0.5);
        turnTo(90);           // 90 = a quarter turn to the left
        driveInches(60, 0.5);
    }

${DRIVE_HELPER}

${HEADING}

    // Spin in place until heading() is within a degree or two of target.
    // To turn left: left motor backward (negative), right motor forward.
    void turnTo(double target) {
        // Your code here

    }
}`,
      solution: `@Autonomous(name = "IMU Turn")
public class ImuTurn extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        driveInches(56, 0.5);
        turnTo(90);           // 90 = a quarter turn to the left
        driveInches(60, 0.5);
    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      hints: ["Start simple: set <code>left.setPower(-0.3)</code> and <code>right.setPower(0.3)</code>, loop <code>while (opModeIsActive() && heading() < target)</code>, then stop. Run it and look at where it ends up.", "It overshoots because the robot coasts. Slow down near the target: make the power proportional to the error, like <code>double power = Range.clip((target - heading()) * 0.02, -0.4, 0.4);</code>, and loop until the error is under 1°."],
      battery: "random",
    },
    {
      id: "sample", title: "Score a sample", topic: "Servos and sequencing",
      brief: "Drive up to the yellow sample, close the claw to grab it, turn toward the basket, drive there, and open the claw to drop it in. The claw is <code>1.0</code> open and <code>0.0</code> closed. The claw reaches 12 inches in front of the robot's center. Both helpers are ready to use.",
      start: { x: 72, y: 16, h: 0 },
      sample: { x: 72, y: 72 },
      zones: [{ id: "basket", x: 108, y: 108, w: 36, h: 36, label: "basket", color: "yellow" }],
      goals: [{ type: "sample", zone: "basket" }, { type: "noWall" }],
      devices: { left: "motor", right: "motor", imu: "imu", claw: "servo" },
      template: `@Autonomous(name = "Score Sample")
public class ScoreSample extends LinearOpMode {

${FIELDS("\n    Servo claw;")}
    @Override
    public void runOpMode() {
${INIT('\n        claw = hardwareMap.get(Servo.class, "claw");')}
        claw.setPosition(1.0);   // start with the claw open

        waitForStart();

        // 1. Drive until the claw reaches the sample (about 44 inches).
        // 2. Close the claw and give it half a second.
        // 3. Turn to face the basket (turning right = negative heading).
        // 4. Drive to the basket and open the claw.

    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      solution: `@Autonomous(name = "Score Sample")
public class ScoreSample extends LinearOpMode {

${FIELDS("\n    Servo claw;")}
    @Override
    public void runOpMode() {
${INIT('\n        claw = hardwareMap.get(Servo.class, "claw");')}
        claw.setPosition(1.0);   // start with the claw open

        waitForStart();

        driveInches(44, 0.5);
        claw.setPosition(0.0);   // grab
        sleep(500);
        turnTo(-45);
        driveInches(64, 0.5);
        claw.setPosition(1.0);   // drop
        sleep(500);
    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      hints: ["<code>driveInches(44, 0.5);</code> brings the claw to the sample. Then <code>claw.setPosition(0.0);</code> and <code>sleep(500);</code> so it has time to close.", "The basket is up and to the right, so turn to <code>-45</code> degrees (negative = right), then drive about 64 inches before opening the claw."],
      battery: "random",
    },
    {
      id: "route", title: "The long route", topic: "Methods",
      brief: "Pass checkpoint A, then B, then park in the zone. This time there are no helpers: write your own <code>driveInches</code> and <code>turnTo</code> methods (you can reuse what you learned), then call them from <code>runOpMode()</code>.",
      start: { x: 24, y: 16, h: 0 },
      checkpoints: [{ x: 24, y: 64, label: "A" }, { x: 100, y: 64, label: "B" }],
      zones: [{ id: "park", x: 88, y: 112, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "checkpoints" }, { type: "park", zone: "park" }, { type: "noWall" }],
      template: `@Autonomous(name = "Long Route")
public class LongRoute extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        // Plan: up 48 in to A, turn right to face B (-90), drive 76 in,
        // turn back to 0, then drive 60 in into the zone.

    }

    // Write your helper methods here: driveInches, heading, turnTo...

}`,
      solution: `@Autonomous(name = "Long Route")
public class LongRoute extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        driveInches(48, 0.5);
        turnTo(-90);
        driveInches(76, 0.5);
        turnTo(0);
        driveInches(60, 0.5);
    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      hints: ["A method is a named block you can call again and again. Start by copying <code>driveInches</code> and <code>heading()</code> from the earlier challenges, below runOpMode() but inside the class.", "The route: <code>driveInches(48, 0.5)</code>, <code>turnTo(-90)</code>, <code>driveInches(76, 0.5)</code>, <code>turnTo(0)</code>, <code>driveInches(60, 0.5)</code>."],
      battery: "random",
    },
    {
      id: "strafe", title: "Strafe to park", topic: "Mecanum drive",
      brief: "This robot has <b>mecanum wheels</b>, so it can slide sideways. Strafe <b>72 inches to the right</b> into the zone without turning. Strafing covers about 85% as much ground as driving forward, so it needs more encoder ticks per inch.",
      start: { x: 36, y: 40, h: 0 },
      zones: [{ id: "park", x: 96, y: 28, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      devices: { frontLeft: "motor", frontRight: "motor", backLeft: "motor", backRight: "motor", imu: "imu" },
      template: `@Autonomous(name = "Strafe Park")
public class StrafePark extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;

    @Override
    public void runOpMode() {
${MEC_SETUP}

        waitForStart();

        int target = (int) Math.round(72 * TICKS_PER_INCH / 0.85);

        // Strafe right: frontLeft +, backLeft -, frontRight -, backRight +
        // Keep going while frontLeft's encoder is below target, then stop all four.

    }
}`,
      solution: `@Autonomous(name = "Strafe Park")
public class StrafePark extends LinearOpMode {

    static final double TICKS_PER_INCH = 45.3;

    @Override
    public void runOpMode() {
${MEC_SETUP}

        waitForStart();

        int target = (int) Math.round(72 * TICKS_PER_INCH / 0.85);

        frontLeft.setPower(0.5);
        backLeft.setPower(-0.5);
        frontRight.setPower(-0.5);
        backRight.setPower(0.5);
        while (opModeIsActive() && frontLeft.getCurrentPosition() < target) {
            telemetry.addData("Ticks", frontLeft.getCurrentPosition());
            telemetry.update();
        }
        frontLeft.setPower(0);
        backLeft.setPower(0);
        frontRight.setPower(0);
        backRight.setPower(0);
    }
}`,
      hints: ["Strafing right means the front-left and back-right wheels spin forward while the other two spin backward: <code>frontLeft.setPower(0.5); backLeft.setPower(-0.5); frontRight.setPower(-0.5); backRight.setPower(0.5);</code>", "Loop <code>while (opModeIsActive() && frontLeft.getCurrentPosition() < target)</code>, then set all four powers to 0."],
      battery: "random",
    },
    {
      id: "barrier", title: "Around the barrier", topic: "Planning a path",
      brief: "A barrier blocks the way to the parking zone. Plan a path around it with the helpers: up a little, left past the barrier, up the side, then right into the zone. Touching the barrier or a wall fails the run.",
      start: { x: 72, y: 16, h: 0 },
      obstacles: [{ x: 48, y: 56, w: 48, h: 8 }],
      zones: [{ id: "park", x: 60, y: 100, w: 24, h: 24, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall", text: "Don't touch the barrier or the walls" }],
      template: `@Autonomous(name = "Around The Barrier")
public class AroundTheBarrier extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        // Plan: forward 24 in, turn left (90), drive 40 in,
        // turn back to 0, drive 72 in, turn right (-90), drive 40 in.

    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      solution: `@Autonomous(name = "Around The Barrier")
public class AroundTheBarrier extends LinearOpMode {

${FIELDS()}
    @Override
    public void runOpMode() {
${INIT()}

        waitForStart();

        driveInches(24, 0.5);
        turnTo(90);
        driveInches(40, 0.5);
        turnTo(0);
        driveInches(72, 0.5);
        turnTo(-90);
        driveInches(40, 0.5);
    }

${DRIVE_HELPER}

${HEADING}

${TURN_SOLUTION}
}`,
      hints: ["Sketch it first: the barrier is 48 inches wide in the middle of the field. Going around the left side needs about 40 inches of clearance from the center.", "<code>driveInches(24, 0.5); turnTo(90); driveInches(40, 0.5); turnTo(0); driveInches(72, 0.5); turnTo(-90); driveInches(40, 0.5);</code>"],
      battery: "random",
    },
    {
      id: "wallstop", title: "Stop before the wall", topic: "Sensors",
      brief: "This robot has a <b>distance sensor</b> called <code>eyes</code> on its front. It starts in a <b>different spot every run</b>, so counting inches won't work. Drive toward the wall and stop about <b>8 inches</b> away. Slow down when you get close, because the robot rolls a little after the motors stop.",
      start: { x: 60, y: 34, h: 0 }, startVary: { y: 20 },
      zones: [{ id: "park", x: 48, y: 123, w: 24, h: 8, label: "stop here", color: "blue" }],
      goals: [{ type: "park", zone: "park", text: "Stop about 8 inches from the wall" }, { type: "noWall" }],
      devices: { left: "motor", right: "motor", imu: "imu", eyes: "distance" },
      snips: [{ label: "getDistance", insert: "eyes.getDistance(DistanceUnit.INCH)" }],
      template: `@Autonomous(name = "Stop Before The Wall")
public class StopBeforeTheWall extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        DistanceSensor eyes = hardwareMap.get(DistanceSensor.class, "eyes");

        waitForStart();

        // 1. Drive fast while the wall is more than 30 inches away.
        // 2. Drive slowly while it's more than 8 inches away.
        // 3. Stop.

        telemetry.addData("Distance", "%.1f in", eyes.getDistance(DistanceUnit.INCH));
        telemetry.update();
    }
}`,
      solution: `@Autonomous(name = "Stop Before The Wall")
public class StopBeforeTheWall extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        DistanceSensor eyes = hardwareMap.get(DistanceSensor.class, "eyes");

        waitForStart();

        double distance = eyes.getDistance(DistanceUnit.INCH);
        while (opModeIsActive() && distance > 8) {
            double power = distance > 30 ? 0.6 : 0.2;   // slow down near the wall
            left.setPower(power);
            right.setPower(power);
            telemetry.addData("Distance", "%.1f in", distance);
            telemetry.update();
            distance = eyes.getDistance(DistanceUnit.INCH);
        }
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["Read the sensor again every time around the loop: <code>while (opModeIsActive() && eyes.getDistance(DistanceUnit.INCH) > 8) { … }</code>", "Pick the power from the distance: <code>double power = distance > 30 ? 0.6 : 0.2;</code> The sensor sees about 79 inches. Farther than that, it reads 322, which still counts as \"more than 30\"."],
      battery: "random",
    },
    {
      id: "tapeline", title: "Find the line", topic: "Sensors",
      brief: "A <b>color sensor</b> called <code>floor</code> looks down at the tiles. Drive forward and stop on the <b>blue tape</b>. There's red tape on the way, so check the color and don't stop there. The robot starts in a different spot every run.",
      start: { x: 84, y: 26, h: 0 }, startVary: { y: 10 },
      tapes: [{ x: 60, y: 58, w: 48, h: 3, color: "red" }, { x: 60, y: 97, w: 48, h: 3, color: "blue" }],
      zones: [{ id: "park", x: 60, y: 95, w: 48, h: 8, label: "blue line", color: "blue" }],
      goals: [{ type: "park", zone: "park", text: "Stop on the blue tape" }, { type: "noWall" }],
      devices: { left: "motor", right: "motor", imu: "imu", floor: "color" },
      snips: [{ label: "floor.red", insert: "floor.red()" }, { label: "floor.blue", insert: "floor.blue()" }],
      template: `@Autonomous(name = "Find The Line")
public class FindTheLine extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        ColorSensor floor = hardwareMap.get(ColorSensor.class, "floor");

        waitForStart();

        // Drive slowly until the sensor sees much more blue than red.
        // Then stop. Watch the numbers on telemetry as the robot crosses each line.

        telemetry.addData("Red", floor.red());
        telemetry.addData("Blue", floor.blue());
        telemetry.update();
    }
}`,
      solution: `@Autonomous(name = "Find The Line")
public class FindTheLine extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        ColorSensor floor = hardwareMap.get(ColorSensor.class, "floor");

        waitForStart();

        left.setPower(0.3);
        right.setPower(0.3);
        while (opModeIsActive() && floor.blue() < floor.red() * 2) {
            telemetry.addData("Red", floor.red());
            telemetry.addData("Blue", floor.blue());
            telemetry.update();
        }
        left.setPower(0);
        right.setPower(0);
    }
}`,
      hints: ["On a plain tile, red and blue are almost the same. On blue tape, blue is several times bigger than red.", "Keep driving while it is <b>not</b> blue: <code>while (opModeIsActive() && floor.blue() < floor.red() * 2) { … }</code> A power of 0.3 is slow enough not to miss the tape."],
      battery: "random",
    },
    {
      id: "states", title: "Build a state machine", topic: "State machines",
      brief: "Drive up, turn left, drive across, and park, but with only <b>one loop</b> and no waiting. A <code>State</code> variable remembers which step the robot is on. <code>DRIVE_UP</code> is done for you. Finish the other steps: turn left until the heading is about 90°, then drive until the wall is about 12 inches away.",
      start: { x: 108, y: 30, h: 0 }, startVary: { y: 12 },
      zones: [{ id: "park", x: 12, y: 90, w: 20, h: 32, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      devices: { left: "motor", right: "motor", imu: "imu", eyes: "distance" },
      snips: [{ label: "case", insert: "case :\n    \n    break;", back: 17 }, { label: "state =", insert: "state = State.;", back: 1 }],
      template: `@Autonomous(name = "State Machine")
public class StateMachine extends LinearOpMode {

    enum State { DRIVE_UP, TURN_LEFT, DRIVE_ACROSS, DONE }

    DcMotor left, right;
    DistanceSensor eyes;
    IMU imu;

    @Override
    public void runOpMode() {
${INIT(`
        eyes = hardwareMap.get(DistanceSensor.class, "eyes");`)}

        State state = State.DRIVE_UP;
        waitForStart();

        while (opModeIsActive() && state != State.DONE) {
            double distance = eyes.getDistance(DistanceUnit.INCH);

            switch (state) {
                case DRIVE_UP:
                    drive(0.4, 0.4);
                    if (distance < 30) {
                        state = State.TURN_LEFT;
                    }
                    break;
                case TURN_LEFT:
                    // Turn left. When heading() is near 90, go to DRIVE_ACROSS.
                    state = State.DONE;   // replace this line
                    break;
                // Add a case for DRIVE_ACROSS
            }

            telemetry.addData("State", state);
            telemetry.addData("Distance", "%.1f in", distance);
            telemetry.update();
        }
        drive(0, 0);
    }

    void drive(double l, double r) {
        left.setPower(l);
        right.setPower(r);
    }

${HEADING}
}`,
      solution: `@Autonomous(name = "State Machine")
public class StateMachine extends LinearOpMode {

    enum State { DRIVE_UP, TURN_LEFT, DRIVE_ACROSS, DONE }

    DcMotor left, right;
    DistanceSensor eyes;
    IMU imu;

    @Override
    public void runOpMode() {
${INIT(`
        eyes = hardwareMap.get(DistanceSensor.class, "eyes");`)}

        State state = State.DRIVE_UP;
        waitForStart();

        while (opModeIsActive() && state != State.DONE) {
            double distance = eyes.getDistance(DistanceUnit.INCH);

            switch (state) {
                case DRIVE_UP:
                    drive(0.4, 0.4);
                    if (distance < 30) {
                        state = State.TURN_LEFT;
                    }
                    break;
                case TURN_LEFT:
                    drive(-0.2, 0.2);
                    if (heading() > 87) {
                        state = State.DRIVE_ACROSS;
                    }
                    break;
                case DRIVE_ACROSS:
                    drive(0.4, 0.4);
                    if (distance < 12) {
                        state = State.DONE;
                    }
                    break;
            }

            telemetry.addData("State", state);
            telemetry.addData("Distance", "%.1f in", distance);
            telemetry.update();
        }
        drive(0, 0);
    }

    void drive(double l, double r) {
        left.setPower(l);
        right.setPower(r);
    }

${HEADING}
}`,
      hints: ["Every case does two things: set the motors, then check if it's time for the next state. <code>drive(-0.2, 0.2)</code> turns left.", "<code>case TURN_LEFT: drive(-0.2, 0.2); if (heading() > 87) { state = State.DRIVE_ACROSS; } break;</code> Then <code>DRIVE_ACROSS</code> looks like <code>DRIVE_UP</code>, but it stops at 12 inches and goes to <code>State.DONE</code>."],
      battery: "random",
    },
    {
      id: "robotclass", title: "Make a robot class", topic: "Classes",
      brief: "Big programs keep the robot's motors and moves in a class of their own, so every OpMode can use them. The <code>Robot</code> class can already turn. Finish <code>driveInches</code>, then use your robot to drive up 75 inches, turn left, drive across 86 inches, and park.",
      start: { x: 108, y: 30, h: 0 },
      zones: [{ id: "park", x: 12, y: 90, w: 20, h: 32, label: "parking zone", color: "blue" }],
      goals: [{ type: "park", zone: "park" }, { type: "noWall" }],
      devices: { left: "motor", right: "motor", imu: "imu" },
      snips: [{ label: "robot.", insert: "robot.", back: 0 }, { label: "driveInches", insert: "robot.driveInches();", back: 2 }],
      template: `@Autonomous(name = "Robot Class")
public class RobotClassAuto extends LinearOpMode {

    @Override
    public void runOpMode() {
        Robot robot = new Robot(this);
        waitForStart();

        robot.driveInches(75);
        // Your code here: turn left to 90, then drive across 86 inches
    }
}

class Robot {
    static final double TICKS_PER_INCH = 45.3;
    LinearOpMode op;
    DcMotor left, right;
    IMU imu;

    Robot(LinearOpMode op) {
        this.op = op;
        left = op.hardwareMap.get(DcMotor.class, "left");
        right = op.hardwareMap.get(DcMotor.class, "right");
        imu = op.hardwareMap.get(IMU.class, "imu");
        right.setDirection(DcMotor.Direction.REVERSE);
        imu.resetYaw();
    }

    double heading() {
        return imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES);
    }

    void drive(double leftPower, double rightPower) {
        left.setPower(leftPower);
        right.setPower(rightPower);
    }

    void driveInches(double inches) {
        int start = left.getCurrentPosition();
        // Your code here: drive until the left motor has moved far enough, then stop
    }

    void turnTo(double degrees) {
        double error = degrees - heading();
        while (op.opModeIsActive() && Math.abs(error) > 1) {
            double power = Range.clip(error * 0.012, -0.4, 0.4) + 0.05 * Math.signum(error);
            drive(-power, power);
            error = degrees - heading();
        }
        drive(0, 0);
    }
}
`,
      solution: `@Autonomous(name = "Robot Class")
public class RobotClassAuto extends LinearOpMode {

    @Override
    public void runOpMode() {
        Robot robot = new Robot(this);
        waitForStart();

        robot.driveInches(75);
        robot.turnTo(90);
        robot.driveInches(86);
    }
}

class Robot {
    static final double TICKS_PER_INCH = 45.3;
    LinearOpMode op;
    DcMotor left, right;
    IMU imu;

    Robot(LinearOpMode op) {
        this.op = op;
        left = op.hardwareMap.get(DcMotor.class, "left");
        right = op.hardwareMap.get(DcMotor.class, "right");
        imu = op.hardwareMap.get(IMU.class, "imu");
        right.setDirection(DcMotor.Direction.REVERSE);
        imu.resetYaw();
    }

    double heading() {
        return imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES);
    }

    void drive(double leftPower, double rightPower) {
        left.setPower(leftPower);
        right.setPower(rightPower);
    }

    void driveInches(double inches) {
        int start = left.getCurrentPosition();
        double target = inches * TICKS_PER_INCH;
        drive(0.5, 0.5);
        while (op.opModeIsActive() && left.getCurrentPosition() - start < target) {
            op.idle();
        }
        drive(0, 0);
    }

    void turnTo(double degrees) {
        double error = degrees - heading();
        while (op.opModeIsActive() && Math.abs(error) > 1) {
            double power = Range.clip(error * 0.012, -0.4, 0.4) + 0.05 * Math.signum(error);
            drive(-power, power);
            error = degrees - heading();
        }
        drive(0, 0);
    }
}
`,
      hints: [
        "In <code>driveInches</code>: set both motors with <code>drive(0.5, 0.5);</code>, loop while <code>left.getCurrentPosition() - start < inches * TICKS_PER_INCH</code>, then <code>drive(0, 0);</code>. The loop also needs <code>op.opModeIsActive()</code>, because this class isn't the OpMode.",
        "Back in <code>runOpMode()</code>, two lines finish it: <code>robot.turnTo(90);</code> and <code>robot.driveInches(86);</code>.",
      ],
      battery: "random",
    },
    {
      id: "tank", mode: "teleop", title: "Tank drive", topic: "Gamepad",
      brief: "Your first <b>TeleOp</b>: you drive! The left stick powers the left wheels and the right stick the right wheels. Write the code inside the loop, press Run, then drive through A and B and park. Use the on-screen sticks, the keyboard (W/S and ↑/↓), or plug in a controller.",
      start: { x: 72, y: 16, h: 0 },
      checkpoints: [{ x: 72, y: 60, label: "A" }, { x: 112, y: 100, label: "B" }],
      zones: [{ id: "park", x: 12, y: 108, w: 28, h: 28, label: "parking zone", color: "blue" }],
      goals: [{ type: "checkpoints" }, { type: "park", zone: "park" }],
      template: `@TeleOp(name = "Tank Drive")
public class TankDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            // Left stick drives the left wheels, right stick the right wheels.
            // Pushing a stick forward gives a NEGATIVE y value.


            telemetry.update();
        }
    }
}`,
      solution: `@TeleOp(name = "Tank Drive")
public class TankDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            double leftPower = -gamepad1.left_stick_y;
            double rightPower = -gamepad1.right_stick_y;
            left.setPower(leftPower);
            right.setPower(rightPower);

            telemetry.addData("Left", leftPower);
            telemetry.addData("Right", rightPower);
            telemetry.update();
        }
    }
}`,
      hints: ["Inside the loop: <code>left.setPower(-gamepad1.left_stick_y);</code> and <code>right.setPower(-gamepad1.right_stick_y);</code> The minus sign makes forward on the stick mean forward on the robot.", "Keyboard: W and S move the left stick, ↑ and ↓ move the right stick. Push both forward to drive straight, one forward and one back to spin."],
      battery: "full",
    },
    {
      id: "arcade", mode: "teleop", title: "Arcade drive + slow mode", topic: "Gamepad",
      brief: "Arcade drive: the <b>left stick</b> moves forward and back, the <b>right stick</b> turns. Hold the <b>right bumper</b> for slow mode (40% power) to thread between the barriers without touching them.",
      start: { x: 24, y: 16, h: 0 },
      obstacles: [{ x: 0, y: 44, w: 76, h: 6 }, { x: 68, y: 92, w: 76, h: 6 }],
      checkpoints: [{ x: 112, y: 46, label: "A" }, { x: 30, y: 96, label: "B" }],
      zones: [{ id: "park", x: 96, y: 112, w: 28, h: 26, label: "parking zone", color: "blue" }],
      goals: [{ type: "checkpoints" }, { type: "park", zone: "park" }, { type: "noWall", text: "Don't touch the barriers or the walls" }],
      template: `@TeleOp(name = "Arcade Drive")
public class ArcadeDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            double drive = -gamepad1.left_stick_y;   // forward and back
            double turn = gamepad1.right_stick_x;    // left and right

            // 1. If the right bumper is held, multiply drive and turn by 0.4.
            // 2. Left wheels get drive + turn, right wheels get drive - turn.


            telemetry.update();
        }
    }
}`,
      solution: `@TeleOp(name = "Arcade Drive")
public class ArcadeDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            double drive = -gamepad1.left_stick_y;   // forward and back
            double turn = gamepad1.right_stick_x;    // left and right

            if (gamepad1.right_bumper) {
                drive = drive * 0.4;
                turn = turn * 0.4;
            }
            left.setPower(Range.clip(drive + turn, -1.0, 1.0));
            right.setPower(Range.clip(drive - turn, -1.0, 1.0));

            telemetry.addData("Slow mode", gamepad1.right_bumper);
            telemetry.update();
        }
    }
}`,
      hints: ["<code>if (gamepad1.right_bumper) { drive = drive * 0.4; turn = turn * 0.4; }</code>", "<code>left.setPower(drive + turn);</code> and <code>right.setPower(drive - turn);</code> Wrap each in <code>Range.clip(..., -1.0, 1.0)</code> to keep it in range. Keyboard: W/S drive, ←/→ turn, E is the right bumper."],
      battery: "full",
    },
    {
      id: "mecanumtele", mode: "teleop", title: "Mecanum TeleOp", topic: "Mecanum drive",
      brief: "Drive a mecanum robot: left stick moves (including sideways), right stick turns. Finish the four wheel powers, keeping them in proportion. Then slide through A and B without turning much, and park.",
      start: { x: 72, y: 20, h: 0 },
      devices: { frontLeft: "motor", frontRight: "motor", backLeft: "motor", backRight: "motor", imu: "imu" },
      checkpoints: [{ x: 24, y: 64, label: "A" }, { x: 120, y: 64, label: "B" }],
      zones: [{ id: "park", x: 58, y: 108, w: 28, h: 28, label: "parking zone", color: "blue" }],
      goals: [{ type: "checkpoints" }, { type: "park", zone: "park" }],
      template: `@TeleOp(name = "Mecanum Drive")
public class MecanumDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${MEC_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            double y = -gamepad1.left_stick_y;   // forward
            double x = gamepad1.left_stick_x;    // strafe right
            double rx = gamepad1.right_stick_x;  // turn right

            double denominator = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(rx), 1);
            // frontLeft = (y + x + rx), backLeft = (y - x + rx),
            // frontRight = (y - x - rx), backRight = (y + x - rx), each divided by denominator


            telemetry.update();
        }
    }
}`,
      solution: `@TeleOp(name = "Mecanum Drive")
public class MecanumDrive extends LinearOpMode {

    @Override
    public void runOpMode() {
${MEC_SETUP}

        waitForStart();

        while (opModeIsActive()) {
            double y = -gamepad1.left_stick_y;   // forward
            double x = gamepad1.left_stick_x;    // strafe right
            double rx = gamepad1.right_stick_x;  // turn right

            double denominator = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(rx), 1);
            frontLeft.setPower((y + x + rx) / denominator);
            backLeft.setPower((y - x + rx) / denominator);
            frontRight.setPower((y - x - rx) / denominator);
            backRight.setPower((y + x - rx) / denominator);

            telemetry.addData("Forward", y);
            telemetry.addData("Strafe", x);
            telemetry.update();
        }
    }
}`,
      hints: ["Four lines, one per wheel: <code>frontLeft.setPower((y + x + rx) / denominator);</code> and so on, following the comments.", "Keyboard: W/A/S/D is the left stick (A and D strafe), ←/→ turn."],
      battery: "full",
    },
    {
      id: "toggle", mode: "teleop", title: "Claw toggle", topic: "TeleOp buttons",
      brief: "Driving works already. Make the <b>A button</b> toggle the claw: one press closes it, the next press opens it. Then grab the sample and drop it in the basket. If you just flip it whenever A is down, it'll flicker, so only toggle when A was <i>just</i> pressed.",
      start: { x: 72, y: 16, h: 0 },
      sample: { x: 72, y: 80 },
      zones: [{ id: "basket", x: 108, y: 108, w: 36, h: 36, label: "basket", color: "yellow" }],
      goals: [{ type: "sample", zone: "basket" }],
      devices: { left: "motor", right: "motor", imu: "imu", claw: "servo" },
      template: `@TeleOp(name = "Claw Toggle")
public class ClawToggle extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        Servo claw = hardwareMap.get(Servo.class, "claw");

        boolean clawClosed = false;
        boolean lastA = false;

        waitForStart();

        while (opModeIsActive()) {
            double drive = -gamepad1.left_stick_y;
            double turn = gamepad1.right_stick_x;
            left.setPower(Range.clip(drive + turn, -1.0, 1.0));
            right.setPower(Range.clip(drive - turn, -1.0, 1.0));

            // Toggle clawClosed only when A was just pressed (down now, up last loop).
            // Then set the claw: 0.0 is closed, 1.0 is open.


            telemetry.addData("Claw closed", clawClosed);
            telemetry.update();
        }
    }
}`,
      solution: `@TeleOp(name = "Claw Toggle")
public class ClawToggle extends LinearOpMode {

    @Override
    public void runOpMode() {
${TANK_SETUP}
        Servo claw = hardwareMap.get(Servo.class, "claw");

        boolean clawClosed = false;
        boolean lastA = false;

        waitForStart();

        while (opModeIsActive()) {
            double drive = -gamepad1.left_stick_y;
            double turn = gamepad1.right_stick_x;
            left.setPower(Range.clip(drive + turn, -1.0, 1.0));
            right.setPower(Range.clip(drive - turn, -1.0, 1.0));

            if (gamepad1.a && !lastA) {
                clawClosed = !clawClosed;
            }
            lastA = gamepad1.a;
            claw.setPosition(clawClosed ? 0.0 : 1.0);

            telemetry.addData("Claw closed", clawClosed);
            telemetry.update();
        }
    }
}`,
      hints: ["<code>if (gamepad1.a && !lastA) { clawClosed = !clawClosed; }</code> then <code>lastA = gamepad1.a;</code>", "Set the servo every loop: <code>claw.setPosition(clawClosed ? 0.0 : 1.0);</code> Keyboard: J is the A button."],
      battery: "full",
    },
  ];

  /* ------------------------------------------------------------ Lessons */
  /** The list of lessons, in order. What each one teaches is in codelab-lessons.js. words = extra words for the site search. */
  const LESSONS = [
    { id: "opmode", group: "Basics", title: "What's an OpMode?", words: "init start autonomous teleop linearopmode" },
    { id: "telemetry", group: "Basics", title: "Telemetry", words: "driver station screen show print" },
    { id: "java", group: "Basics", title: "Variables and types", words: "int double boolean string variable" },
    { id: "if", group: "Basics", title: "Making decisions", words: "if else compare and or not boolean logic conditions" },
    { id: "loops", group: "Basics", title: "Loops and timing", words: "while for sleep elapsedtime timer" },
    { id: "debugging", group: "Basics", title: "Fixing broken code", words: "debug error message troubleshoot null semicolon crash" },
    { id: "motors", group: "Driving", title: "Motors and power", words: "dcmotor setpower reverse hardwaremap" },
    { id: "gamepad", group: "Driving", title: "Reading the gamepad", words: "controller joystick stick button" },
    { id: "encoders", group: "Driving", title: "Encoders", words: "ticks inches run to position distance" },
    { id: "methods", group: "Driving", title: "Methods", words: "function parameter return void" },
    { id: "imu", group: "Driving", title: "The IMU and turning", words: "gyro heading yaw turn degrees" },
    { id: "control", group: "Driving", title: "Feedback control", words: "pid p controller kp tuning arm" },
    { id: "mecanum", group: "Driving", title: "Mecanum drive", words: "strafe sideways wheels" },
    { id: "realrobot", group: "Driving", title: "Running code on a real robot", words: "configuration configure onbot java android studio upload download deploy control hub wiring real robot" },
    { id: "servos", group: "Arms and sensors", title: "Servos", words: "claw position wrist" },
    { id: "sensors", group: "Arms and sensors", title: "Distance and color sensors", words: "wall color distance tape" },
    { id: "shooter", group: "Arms and sensors", title: "Flywheel shooters", words: "flywheel velocity rpm" },
    { id: "apriltags", group: "Arms and sensors", title: "Seeing AprilTags", words: "camera webcam vision tag" },
    { id: "lists", group: "Bigger programs", title: "Arrays and lists", words: "array arraylist for-each index" },
    { id: "states", group: "Bigger programs", title: "State machines", words: "enum switch fsm break" },
    { id: "classes", group: "Bigger programs", title: "Your own classes", words: "object constructor new this" },
    { id: "odometry", group: "Bigger programs", title: "Knowing where you are", words: "position dead wheels pinpoint road runner pedro pathing" },
    { id: "cad-why", track: "cad", title: "Why design in CAD?", words: "onshape start" },
    { id: "cad-sketch", track: "cad", title: "Sketch, extrude, repeat", words: "onshape extrude fillet dimension constraint" },
    { id: "cad-assembly", track: "cad", title: "Parts, assemblies, and kit parts", words: "onshape mate parts library" },
    { id: "cad-print", track: "cad", title: "Designing for 3D printing", words: "3d print layers infill clearance slicer" },
    { id: "cad-portfolio", track: "cad", title: "Showing your design work", words: "engineering portfolio judges versions" },
    { id: "out-why", track: "outreach", title: "What outreach is (and why it matters)", words: "outreach community first" },
    { id: "out-demo", track: "outreach", title: "Planning a robot demo", words: "demo event plan roles table" },
    { id: "out-pitch", track: "outreach", title: "Explaining FTC to anyone", words: "pitch explain talk visitors" },
    { id: "out-safety", track: "outreach", title: "Safety at events", words: "battery stop crowd" },
    { id: "out-log", track: "outreach", title: "Log it and tell the story", words: "hours people reached" },
  ];
  /** Which lesson explains each topic (used for "Review the lesson" links). */
  const TOPIC_LESSON = {
    "OpMode basics": "opmode", "Gamepad": "gamepad", "Motors": "motors", "Motor power": "motors", "Motors and sleep": "motors", "Motor direction": "motors",
    "Java math": "java", "Java logic": "if", "Java basics": "java", "TeleOp loops": "loops", "Loops and timing": "loops", "Loops and arrays": "lists",
    "Encoders": "encoders", "Telemetry": "telemetry", "Servos": "servos", "Servos and sequencing": "servos", "Drive code": "mecanum", "Mecanum drive": "mecanum",
    "Control": "control", "Shooter": "shooter", "IMU": "imu", "IMU and methods": "imu", "Methods": "methods", "Planning a path": "methods", "TeleOp buttons": "gamepad", "Sensors": "sensors", "State machines": "states", "Classes": "classes", "Lists": "lists",
  };

  /** An open field for any program. The robot gets the parts the code asks for (see addPart in codelab-sim.js). */
  const OWN = {
    id: "own", own: true, title: "Your own code", topic: "Open field",
    brief: "Paste a program from your real robot, or write one. Motors, servos, and sensors are set up from the names in your code. Names like <code>leftFront</code>, <code>fl</code>, or <code>left_drive</code> become wheels, and everything else shows under Parts.",
    start: { x: 72, y: 20, h: 0 }, zones: [], goals: [], battery: "full",
    template: `@TeleOp(name = "My TeleOp")
public class MyTeleOp extends LinearOpMode {

    @Override
    public void runOpMode() {
        DcMotor leftFront = hardwareMap.get(DcMotor.class, "leftFront");
        DcMotor leftBack = hardwareMap.get(DcMotor.class, "leftBack");
        DcMotor rightFront = hardwareMap.get(DcMotor.class, "rightFront");
        DcMotor rightBack = hardwareMap.get(DcMotor.class, "rightBack");
        DcMotor arm = hardwareMap.get(DcMotor.class, "arm");
        leftFront.setDirection(DcMotor.Direction.REVERSE);
        leftBack.setDirection(DcMotor.Direction.REVERSE);

        waitForStart();

        while (opModeIsActive()) {
            double y = -gamepad1.left_stick_y;
            double x = gamepad1.left_stick_x;
            double turn = gamepad1.right_stick_x;
            double most = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(turn), 1);

            leftFront.setPower((y + x + turn) / most);
            leftBack.setPower((y - x + turn) / most);
            rightFront.setPower((y - x - turn) / most);
            rightBack.setPower((y + x - turn) / most);

            if (gamepad1.a) arm.setPower(0.5);
            else if (gamepad1.b) arm.setPower(-0.5);
            else arm.setPower(0);

            telemetry.addData("Arm", arm.getCurrentPosition());
            telemetry.update();
        }
    }
}
`,
  };
  const api = { OWN, DEBUG, DRILLS, CHALLENGES, LESSONS, TOPIC_LESSON };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CODELAB = api;
})(typeof window !== "undefined" ? window : globalThis);
