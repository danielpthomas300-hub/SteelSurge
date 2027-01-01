/* ==========================================================================
   Steel Surge Code Lab: extra practice for the lessons in codelab-lessons.js
   window.CODELAB_EXTRAS = { words, more, order }
     words  the key words of each lesson: [word, what it means]
     more   a second, harder program for each coding lesson. Same shape as a lesson's
            "try", with the whole finished program in "answer".
     order  steps to put in the right order: { q, steps (already in the right order), why }
   ========================================================================== */
(function (root) {
  "use strict";
  const WORDS = {
    opmode: [["OpMode", "One program on the robot that a driver can pick and run."], ["INIT", "The button that gets the program ready. The robot shouldn't move yet."], ["Autonomous", "The first 30 seconds of a match, when the robot runs on code alone."], ["TeleOp", "The part of a match when drivers control the robot."]],
    telemetry: [["Telemetry", "Messages the robot sends to the Driver Station screen."], ["Driver Station", "The phone or Driver Hub the drive team holds to start programs and read messages."], ["Caption", "The label in front of a number, like \"Battery\"."]],
    java: [["Variable", "A named box that holds a value, like a number."], ["int", "A whole number, like 7."], ["double", "A number that can have a decimal point, like 0.5."], ["boolean", "Either true or false, and nothing else."]],
    if: [["Condition", "A question in code whose answer is true or false."], ["else", "What to do when the answer is false."], ["==", "Asks if two values are equal. One = stores a value instead."]],
    loops: [["Loop", "Code that repeats."], ["for", "A loop that usually runs a set number of times."], ["while", "A loop that keeps going as long as something is true."], ["opModeIsActive()", "True until the program is stopped."]],
    debugging: [["Bug", "A mistake that makes a program do the wrong thing."], ["Error message", "A note from the computer that says what went wrong and where."], ["Crash", "When a program stops because of a mistake it can't get past."]],
    motors: [["DcMotor", "The code's name for a motor."], ["hardwareMap", "The list that connects names in your code to real parts."], ["Power", "How hard a motor pushes, from -1 (full reverse) to 1 (full forward)."], ["Reverse", "Flip which way a motor counts as forward."]],
    gamepad: [["Gamepad", "The controller a driver holds."], ["Axis", "One direction a stick moves, like left and right. It reads from -1 to 1."], ["Dead zone", "A small area around the stick's center that counts as zero."]],
    encoders: [["Encoder", "A sensor that counts how far a motor has turned."], ["Tick", "One count from an encoder."], ["RUN_TO_POSITION", "A motor mode that drives to a tick count by itself."]],
    methods: [["Method", "A named set of steps you can run whenever you need it."], ["Call", "To run a method by writing its name."], ["Parameter", "A value you hand to a method, like how far to drive."], ["Return", "To hand an answer back from a method."]],
    imu: [["IMU", "A sensor in the hub that knows which way the robot is turned."], ["Heading", "The direction the robot faces, in degrees."], ["Yaw", "Another word for turning left or right. Left counts up."]],
    control: [["Error", "How far you are from where you want to be."], ["Feedback", "Measuring what happened and using it to choose what to do next."], ["kP", "The number you multiply the error by to get a power."], ["Overshoot", "Going past the target before coming back."]],
    mecanum: [["Mecanum wheel", "A wheel with angled rollers, so a robot can slide sideways."], ["Strafe", "To drive sideways without turning."], ["Denominator", "The number you divide by. Here it keeps every power at 1 or less."]],
    realrobot: [["Control Hub", "The robot's computer, which runs your code."], ["Configuration", "The list on the robot that gives every motor and sensor its name."], ["Deploy", "To send your program to the robot."]],
    servos: [["Servo", "A motor that goes to a position and holds it."], ["Position", "Where a servo goes, from 0.0 to 1.0."], ["Constant", "A value with a name that never changes, written in CAPITALS."]],
    sensors: [["Sensor", "A part that measures something and tells your code."], ["Distance sensor", "Measures how far away something is."], ["Color sensor", "Measures how much red, green, and blue it sees."], ["Threshold", "The number where your code changes its mind."]],
    shooter: [["Flywheel", "A heavy, fast wheel that launches things."], ["Velocity", "Speed. For motors, it's measured in ticks per second."], ["Tolerance", "How close is close enough."]],
    apriltags: [["AprilTag", "A printed square a camera can find and measure."], ["Range", "How far away the tag is."], ["Bearing", "How far you'd have to turn to point at the tag."], ["Null", "Nothing. Here it means no tag was found."]],
    lists: [["Array", "A row of values with a fixed length."], ["Index", "An item's place in the row. The first one is 0."], ["List", "A row of values that can grow and shrink."]],
    states: [["State", "The step the robot is on right now."], ["State machine", "Code that remembers its step and decides when to move to the next one."], ["enum", "A short list of names you choose, like DOWN, RAISING, and UP."], ["switch", "Picks which code to run based on one value."]],
    classes: [["Class", "A plan for something, with its values and its methods."], ["Object", "One real thing made from a class."], ["Constructor", "The code that runs when you make a new object."]],
    odometry: [["Odometry", "Working out where the robot is by adding up small movements."], ["Dead wheel", "A free-spinning wheel that only measures. No motor turns it."], ["Radians", "Another way to measure angles. Java's sin and cos need them."], ["Drift", "Small mistakes that add up over time."]],
    "cad-why": [["CAD", "Drawing parts and robots on a computer, in 3D."], ["Onshape", "A CAD program that runs in your web browser."], ["Document", "One Onshape project, with all its parts and drawings."]],
    "cad-sketch": [["Sketch", "A flat drawing that you turn into a 3D part."], ["Extrude", "To pull a flat shape into a solid one."], ["Dimension", "A measurement that sets a size."], ["Fillet", "A rounded corner."]],
    "cad-assembly": [["Assembly", "Parts put together in one drawing."], ["Mate", "A connection that says how two parts fit and move."], ["COTS", "Short for \"commercial off-the-shelf\": a part you can buy ready-made."]],
    "cad-print": [["Slicer", "The program that cuts a part into layers for the printer."], ["Clearance", "A little extra space so parts fit together."], ["Infill", "The pattern inside a print. More of it is stronger and slower."], ["Overhang", "A part of a print with nothing under it."]],
    "cad-portfolio": [["Portfolio", "The short document that tells judges about your season."], ["Version", "A saved copy of a design that you can go back to."], ["Iteration", "One round of trying, testing, and improving."]],
    "out-why": [["Outreach", "Sharing robotics with people outside your team."], ["FIRST", "The organization that runs FTC."], ["STEM", "Science, technology, engineering, and math."]],
    "out-demo": [["Demo", "Showing people how your robot works."], ["Host", "The person or place that invited you."], ["Handout", "A small sheet visitors can take home."]],
    "out-pitch": [["Pitch", "A short talk that gets someone interested."], ["Audience", "The people you're talking to."], ["Jargon", "Words only insiders know. Swap them for everyday ones."]],
    "out-safety": [["Main switch", "The switch on the robot that cuts all its power."], ["Driving area", "The marked space where the robot is allowed to drive."], ["Spotter", "A person who only watches for danger."]],
    "out-log": [["Outreach hours", "Team members × hours."], ["People reached", "People who stopped, watched, or talked with you."], ["Reflection", "Thinking about what went well and what to change."]],
  };

  const DRIVE_TO = `        left = hardwareMap.get(DcMotor.class, "left");
        right = hardwareMap.get(DcMotor.class, "right");
        right.setDirection(DcMotor.Direction.REVERSE);
        waitForStart();
`;
  const more = (o, from, to) => ({ ...o, code: o.code, answer: (Array.isArray(from) ? from : [[from, to]]).reduce((c, [a, b]) => c.replace(a, () => b), o.code) });
  const MORE = {
    opmode: more({ full: true, secs: 3, task: "Show Go! first. Then wait one second and show Done!", hint: "After the last update, add sleep(1000);. Then write \"Done!\" with addLine, and send it with update.", ok: (r) => r.frames.some((f) => /Go!/.test(f.tel)) && /Done!$/.test(r.tel), code: `@Autonomous(name = "Two Messages")
public class TwoMessages extends LinearOpMode {
    @Override
    public void runOpMode() {
        waitForStart();

        telemetry.addLine("Go!");
        telemetry.update();
        // your code goes here
    }
}` }, "// your code goes here", `sleep(1000);
        telemetry.addLine("Done!");
        telemetry.update();`),
    telemetry: more({ setup: "none", task: "Show the battery with one decimal and a V after it, like this: Battery : 12.6 V", hint: "addData can take a pattern in the middle. \"%.1f V\" means one decimal, then a space and a V.", ok: (r) => /Battery : 12\.6 V$/.test(r.tel), code: `double volts = 12.6432;

telemetry.addData("Battery", volts);
telemetry.update();` }, `"Battery", volts`, `"Battery", "%.1f V", volts`),
    java: more({ setup: "none", task: "Work out the average of the three scores. It should be 52.0.", hint: "Add all three inside brackets, then divide by 3.0. Dividing by 3 works here too, but it would cut off any decimals.", ok: (r) => /Average : 52\.0$/.test(r.tel), code: `int first = 40;
int second = 55;
int third = 61;

double average = 0;   // change this line

telemetry.addData("Average", average);
telemetry.update();` }, "= 0;   // change this line", "= (first + second + third) / 3.0;"),
    if: more({ setup: "none", about: "This checks three distances, one after another.", task: "Say Stop under 6 inches, Slow under 24 inches, and Go for everything else.", hint: "Check the smallest number first: if (distance < 6), then else if (distance < 24), then else.", ok: (r) => /^Go\nSlow\nStop$/.test(r.tel.trim()), code: `double[] distances = {40, 12, 3};

for (double distance : distances) {
    if (distance < 6) {
        telemetry.addLine("Stop");
    } else {
        telemetry.addLine("Go");
    }
}
telemetry.update();` }, "    } else {", `    } else if (distance < 24) {
        telemetry.addLine("Slow");
    } else {`),
    loops: more({ setup: "none", task: "Count down: 5, 4, 3, 2, 1, and then GO!", hint: "Start i at 5, keep going while i >= 1, and use i-- to take one away each time.", ok: (r) => /^5\n4\n3\n2\n1\nGO!$/.test(r.tel.trim().replace(/Count : /g, "")), code: `for (int i = 1; i <= 5; i++) {
    telemetry.addData("Count", i);
}
telemetry.addLine("GO!");
telemetry.update();` }, "int i = 1; i <= 5; i++", "int i = 5; i >= 1; i--"),
    debugging: more({ setup: "none", about: "This one has no error message. It just gives the wrong answer.", task: "It should add 1 + 2 + 3 + 4, so the last total should be 10. Find out why it's 4, and fix it.", hint: "Line 2 runs every time around the loop, so the total goes back to 0. Where should it be?", ok: (r) => /Total : 10$/.test(r.tel), code: `for (int i = 1; i <= 4; i++) {
    int total = 0;
    total += i;
    telemetry.addData("Total", total);
}
telemetry.update();` }, `for (int i = 1; i <= 4; i++) {
    int total = 0;`, `int total = 0;
for (int i = 1; i <= 4; i++) {`),
    motors: more({ setup: "robot", field: true, task: "Drive forward, stop, and then back up to where you started.", hint: "Copy the last five lines. In the copy, use -0.5 for both motors.", ok: (r) => Math.max(...r.frames.map((f) => f.y)) - r.start.y > 12 && Math.abs(r.forward) < 4, code: `left.setPower(0.5);
right.setPower(0.5);
sleep(1000);
left.setPower(0);
right.setPower(0);
sleep(500);` }, /$/, `

left.setPower(-0.5);
right.setPower(-0.5);
sleep(1000);
left.setPower(0);
right.setPower(0);
sleep(500);`),
    gamepad: more({ setup: "robot", field: true, secs: 1.5, pads: [["Stick up + right bumper", { ly: -0.8, rb: true }], ["Stick up", { ly: -0.8 }]], task: "Add a slow mode: while the driver holds the right bumper, drive at 30% of the power.", hint: "Under line 2, add an if that checks gamepad1.right_bumper. Inside it, write drive = drive * 0.3;", ok: (r) => r.pad.rb && r.forward > 4 && r.forward < 35, code: `while (opModeIsActive()) {
    double drive = -gamepad1.left_stick_y;

    left.setPower(drive);
    right.setPower(drive);
}` }, "-gamepad1.left_stick_y;", `-gamepad1.left_stick_y;
    if (gamepad1.right_bumper) {
        drive = drive * 0.3;
    }`),
    encoders: more({ setup: "robot", field: true, task: "This drives forward 30 inches. Now make it back up to 12 inches from the start.", hint: "Going back, the ticks get smaller. Set both powers to -0.4, wait while the position is > the new target, then stop.", ok: (r) => Math.max(...r.frames.map((f) => f.y)) - r.start.y > 28 && r.forward > 7 && r.forward < 15, code: `int far = (int) Math.round(30 * 45.3);
int back = (int) Math.round(12 * 45.3);

left.setPower(0.4);
right.setPower(0.4);
while (opModeIsActive() && left.getCurrentPosition() < far) {
    idle();
}
left.setPower(0);
right.setPower(0);
sleep(300);` }, /$/, `

left.setPower(-0.4);
right.setPower(-0.4);
while (opModeIsActive() && left.getCurrentPosition() > back) {
    idle();
}
left.setPower(0);
right.setPower(0);
sleep(300);`),
    methods: more({ full: true, field: true, starts: "error", about: "driveInches uses a method called toTicks, but nobody has written it yet.", task: "Write toTicks. It takes inches and returns ticks: inches times 45.3, rounded to an int.", hint: "It hands back an int, so it starts with int toTicks(double inches). Inside, return (int) Math.round(inches * 45.3);", ok: (r) => r.forward > 20 && r.forward < 30, code: `@Autonomous(name = "To Ticks")
public class ToTicks extends LinearOpMode {
    DcMotor left, right;

    @Override
    public void runOpMode() {
${DRIVE_TO}
        driveInches(24, 0.4);
    }

    void driveInches(double inches, double power) {
        int target = left.getCurrentPosition() + toTicks(inches);
        left.setPower(power);
        right.setPower(power);
        while (opModeIsActive() && left.getCurrentPosition() < target) {
            idle();
        }
        left.setPower(0);
        right.setPower(0);
    }

    // write toTicks here
}` }, "// write toTicks here", `int toTicks(double inches) {
        return (int) Math.round(inches * 45.3);
    }`),
    imu: more({ setup: "robot", field: true, task: "This turns 90° left. Now make it drive forward for one second, so its path is a corner.", hint: "After the turn, set both motors to 0.5, sleep(1000), and set both to 0.", ok: (r) => Math.abs(r.turn - 90) < 6 && r.right < -12, start: { x: 90, y: 50, h: 0 }, code: `imu.resetYaw();
double error = 90 - heading();

while (opModeIsActive() && Math.abs(error) > 1) {
    double power = Range.clip(error * 0.01, -0.3, 0.3);
    left.setPower(-power);
    right.setPower(power);
    error = 90 - heading();
}
left.setPower(0);
right.setPower(0);` }, /$/, `

left.setPower(0.5);
right.setPower(0.5);
sleep(1000);
left.setPower(0);
right.setPower(0);
sleep(300);`),
    control: more({ setup: "robot", secs: 4, task: "This loop never ends, so the last message never shows. Make the loop stop when the arm is within 10 ticks of the target.", hint: "Make the error before the loop, and add && Math.abs(error) > 10 to the while. Inside the loop, update it without writing double again.", ok: (r) => /There!/.test(r.tel), code: `double target = 600;

while (opModeIsActive()) {
    double error = target - arm.getCurrentPosition();
    arm.setPower(Range.clip(0.004 * error, -0.8, 0.8));
}
arm.setPower(0);
telemetry.addLine("There!");
telemetry.update();` }, `while (opModeIsActive()) {
    double error = target - arm.getCurrentPosition();
    arm.setPower(Range.clip(0.004 * error, -0.8, 0.8));`, `double error = target - arm.getCurrentPosition();

while (opModeIsActive() && Math.abs(error) > 10) {
    arm.setPower(Range.clip(0.004 * error, -0.8, 0.8));
    error = target - arm.getCurrentPosition();`),
    mecanum: more({ setup: "mecanum", field: true, mecanum: true, secs: 1, pads: [["Stick up and right, all the way", { ly: -1, lx: 1 }], ["Stick up", { ly: -1 }]], task: "The front left wheel is asked for 2.00, but a motor can only do 1. Make a number called max and divide every power by it.", hint: "double max = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(turn), 1); Then put brackets around each sum and divide: (y + x + turn) / max", ok: (r) => r.pad.lx === 1 && /Front left : 1\.00/.test(r.tel) && r.right > 5 && r.forward > 5, code: `while (opModeIsActive()) {
    double y = -gamepad1.left_stick_y;
    double x = gamepad1.left_stick_x;
    double turn = gamepad1.right_stick_x;

    double frontLeftPower = y + x + turn;
    frontLeft.setPower(frontLeftPower);
    backLeft.setPower(y - x + turn);
    frontRight.setPower(y - x - turn);
    backRight.setPower(y + x - turn);

    telemetry.addData("Front left", "%.2f", frontLeftPower);
    telemetry.update();
}` }, [["    double frontLeftPower = y + x + turn;", "    double max = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(turn), 1);\n    double frontLeftPower = (y + x + turn) / max;"], ["(y - x + turn)", "((y - x + turn) / max)"], ["(y - x - turn)", "((y - x - turn) / max)"], ["(y + x - turn)", "((y + x - turn) / max)"]]),
    servos: more({ setup: "robot", show: "claw", task: "Close the claw (0.0), give it half a second to grab, and then lift the arm for one second.", hint: "Order matters: claw.setPosition(0.0); then sleep(500); then arm.setPower(0.6);, sleep(1000);, and arm.setPower(0);", ok: (r) => { const m = /Arm : (-?\d+)/.exec(r.tel); return r.w.servos.claw.pos < 0.05 && !!m && m[1] > 300; }, code: `claw.setPosition(1.0);
sleep(500);

// close the claw, wait, then lift the arm

telemetry.addData("Arm", arm.getCurrentPosition());
telemetry.update();` }, "// close the claw, wait, then lift the arm", `claw.setPosition(0.0);
sleep(500);
arm.setPower(0.6);
sleep(1000);
arm.setPower(0);`),
    sensors: more({ setup: "robot", field: true, about: "The robot drives fast and only stops when the wall is 12 inches away, so it slides too close.", task: "Make it slow down to 0.2 when the wall is less than 36 inches away. It should end up 9 to 12 inches from the wall.", hint: "Inside the loop, add an if: when eyes.getDistance(DistanceUnit.INCH) < 36, set both motors to 0.2.", ok: (r) => { const m = /Wall : ([\d.]+)/.exec(r.tel); return !!m && m[1] >= 9 && m[1] <= 12; }, code: `left.setPower(0.9);
right.setPower(0.9);
while (opModeIsActive() && eyes.getDistance(DistanceUnit.INCH) > 12) {
    idle();
}
left.setPower(0);
right.setPower(0);
sleep(800);

telemetry.addData("Wall", "%.1f in", eyes.getDistance(DistanceUnit.INCH));
telemetry.update();` }, "    idle();", `    if (eyes.getDistance(DistanceUnit.INCH) < 36) {
        left.setPower(0.2);
        right.setPower(0.2);
    }
    idle();`),
    shooter: more({ setup: "robot", secs: 2, task: "The feeder pushes right away, even when the wheel is slow. Make it run only when the wheel is ready.", hint: "Put feeder.setPower(1); inside if (ready). In the else, set the feeder to 0.", ok: (r) => r.frames.some((f) => /Feeder : 0/.test(f.tel)) && /Feeder : 1/.test(r.tel), code: `shooter.setMode(DcMotor.RunMode.RUN_USING_ENCODER);
shooter.setVelocity(1050);

while (opModeIsActive()) {
    boolean ready = Math.abs(shooter.getVelocity() - 1050) < 30;

    feeder.setPower(1);

    telemetry.addData("Speed", "%.0f", shooter.getVelocity());
    telemetry.addData("Feeder", "%.0f", feeder.getPower());
    telemetry.update();
}` }, "    feeder.setPower(1);", `    if (ready) {
        feeder.setPower(1);
    } else {
        feeder.setPower(0);
    }`),
    apriltags: more({ setup: "none", about: "The camera sees three tags. ids holds their numbers, and ranges holds how far away each one is.", task: "Find the closest tag. The answer should be 12.", hint: "In the loop, check if ranges[i] < ranges[best]. If it is, set best = i;", ok: (r) => /Closest tag : 12$/.test(r.tel), code: `int[] ids = {11, 12, 13};
double[] ranges = {40.5, 22.0, 31.0};

int best = 0;
for (int i = 1; i < ids.length; i++) {
    // is this tag closer than the best one so far?
}
telemetry.addData("Closest tag", ids[best]);
telemetry.update();` }, "// is this tag closer than the best one so far?", `if (ranges[i] < ranges[best]) {
        best = i;
    }`),
    lists: more({ setup: "none", task: "Find the highest score. The answer should be 71.", hint: "For each score, check if (score > best). If it is, set best = score;", ok: (r) => /Best : 71$/.test(r.tel), code: `int[] scores = {42, 67, 55, 71, 38};

int best = 0;
for (int score : scores) {
    // your code goes here
}
telemetry.addData("Best", best);
telemetry.update();` }, "// your code goes here", `if (score > best) {
        best = score;
    }`),
    states: more({ full: true, setup: "robot", secs: 5, about: "The arm goes up and stays there.", task: "When the arm has been UP for one second, lower it. Use the LOWERING step, and stop it below 50.", hint: "In UP: if (timer.seconds() > 1), set the arm to -0.5 and lift to LOWERING. In LOWERING: if the position is under 50, set the arm to 0 and lift to DONE.", ok: (r) => r.frames.some((f) => /Step : UP/.test(f.tel)) && /Step : DONE/.test(r.tel) && Number(/Arm : (-?\d+)/.exec(r.tel)[1]) < 120, code: `@Autonomous(name = "Up and Down")
public class UpAndDown extends LinearOpMode {
    enum Lift { RAISING, UP, LOWERING, DONE }

    @Override
    public void runOpMode() {
        DcMotor arm = hardwareMap.get(DcMotor.class, "arm");
        ElapsedTime timer = new ElapsedTime();
        Lift lift = Lift.RAISING;
        waitForStart();
        arm.setPower(0.6);

        while (opModeIsActive()) {
            switch (lift) {
                case RAISING:
                    if (arm.getCurrentPosition() > 800) {
                        arm.setPower(0);
                        timer.reset();
                        lift = Lift.UP;
                    }
                    break;
                case UP:
                    // after one second, start going down
                    break;
                case LOWERING:
                    // stop below 50
                    break;
                case DONE:
                    break;
            }
            telemetry.addData("Step", lift);
            telemetry.addData("Arm", arm.getCurrentPosition());
            telemetry.update();
        }
    }
}` }, [["// after one second, start going down", `if (timer.seconds() > 1) {
                        arm.setPower(-0.5);
                        lift = Lift.LOWERING;
                    }`], ["// stop below 50", `if (arm.getCurrentPosition() < 50) {
                        arm.setPower(0);
                        lift = Lift.DONE;
                    }`]]),
    classes: more({ full: true, setup: "robot", show: "claw", starts: "error", about: "The program uses claw.open() and claw.close(), but the Claw class doesn't have them yet.", task: "Add both methods to Claw. Open is 1.0, and closed is 0.0.", hint: "void open() { servo.setPosition(1.0); } and the same idea for close.", ok: (r) => r.w.servos.claw.pos < 0.05 && /Closed/.test(r.tel), code: `class Claw {
    Servo servo;

    Claw(HardwareMap hardwareMap) {
        servo = hardwareMap.get(Servo.class, "claw");
    }

    // add open() and close() here
}

@Autonomous(name = "Claw Test")
public class ClawTest extends LinearOpMode {
    @Override
    public void runOpMode() {
        Claw claw = new Claw(hardwareMap);
        waitForStart();

        claw.open();
        sleep(700);
        claw.close();
        sleep(700);
        telemetry.addLine("Closed");
        telemetry.update();
    }
}` }, "// add open() and close() here", `void open() {
        servo.setPosition(1.0);
    }

    void close() {
        servo.setPosition(0.0);
    }`),
    odometry: more({ setup: "robot", field: true, secs: 4, about: "The robot keeps track of how far forward it is, in y. Right now it never stops.", task: "Stop when y reaches 30 inches.", hint: "Add a second condition to the while: keep going while the program is active && y < 30.", ok: (r) => r.forward > 27 && r.forward < 37 && /y : 3\d/.test(r.tel), code: `double y = 0;
int last = left.getCurrentPosition();
left.setPower(0.4);
right.setPower(0.4);

while (opModeIsActive()) {
    int now = left.getCurrentPosition();
    double step = (now - last) / 45.3;
    last = now;
    y += step * Math.cos(Math.toRadians(heading()));

    telemetry.addData("y", "%.0f", y);
    telemetry.update();
}
left.setPower(0);
right.setPower(0);
sleep(300);` }, "while (opModeIsActive())", "while (opModeIsActive() && y < 30)"),
  };

  const ORDER = {
    realrobot: { q: "You have a new program. What's the safest order to try it?", steps: ["Give every motor and sensor a name in the configuration", "Send the program to the robot", "Lift the robot so its wheels are off the ground", "Run it and check that the wheels turn the right way", "Run it on the floor at low power"], why: "With the wheels in the air, a wrong direction is only a small surprise." },
    "cad-why": { q: "A new robot arm goes from idea to robot. What comes first?", steps: ["Say what the arm has to do", "Draw it on the computer", "Check that it fits and doesn't hit anything", "Make the parts", "Put it on the robot and test it"], why: "Mistakes on a screen take minutes to fix. Mistakes in metal take days." },
    "cad-sketch": { q: "Put the steps for a simple bracket in order.", steps: ["Pick a flat plane to draw on", "Draw the rectangle and the holes", "Add dimensions until the lines turn black", "Extrude it to make it solid", "Round the corners with a fillet"], why: "The sketch has to be fully pinned down before you build on top of it." },
    "cad-assembly": { q: "You're putting a wheel and a motor on a channel. What's the order?", steps: ["Insert the channel, and fix it in place", "Insert the motor from the parts library", "Fasten the motor to the channel with a mate", "Add the wheel with a mate that lets it spin", "Spin the wheel and look for crashes"], why: "Start with one part that doesn't move, and attach everything else to it." },
    "cad-print": { q: "Get a part from the screen to your hand.", steps: ["Export the part as a file", "Open it in the slicer", "Choose which side lies flat", "Look through the layers in the preview", "Print it, and test the fit"], why: "The preview takes ten seconds and can save a print that takes hours." },
    "cad-portfolio": { q: "Tell the story of one design change. Which part comes first?", steps: ["The problem: what went wrong", "The idea: what you thought would fix it", "The test: how you tried it", "The result: what happened, with a number if you can"], why: "Judges can follow the story because each part answers the question before it." },
    "out-why": { q: "Your team wants to do its first event. What's the order?", steps: ["List places nearby that might like a robot demo", "Find out if anyone on the team knows someone there", "Choose who will contact them", "Agree on a date and a time", "Do the event, and say thank you afterward"], why: "It's much easier to get a yes when you already know someone." },
    "out-demo": { q: "Plan a demo from start to finish.", steps: ["Ask the host about space, power, and time", "Give everyone on the team a job", "Charge the batteries the night before", "Tape off the driving area", "Run the demo", "Pack up, and thank the host"], why: "The space decides what you can do, so ask about it first." },
    "out-pitch": { q: "Build a 30-second pitch in order.", steps: ["Say hello, and say who you are", "Say what your team does, in everyday words", "Show or tell one thing that's fun to picture", "Ask them a question, or invite them to drive"], why: "Ending with a question turns a speech into a conversation." },
    "out-safety": { q: "The robot does something strange during a demo. What do you do?", steps: ["Say \"stop\" loudly, and press STOP", "Turn off the main switch", "Check that everyone is okay", "Find out what happened", "Start again only when you know it's safe"], why: "STOP ends the program. The main switch takes away the power." },
    "out-log": { q: "The event is over. What's the order?", steps: ["Count the people and hours before you leave", "Write it down the same day", "Add it to the outreach log on the website", "Post an update with a photo", "Use the story in your portfolio"], why: "Numbers get fuzzy fast, so they come first." },
  };

  const api = { words: WORDS, more: MORE, order: ORDER };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CODELAB_EXTRAS = api;
})(typeof window !== "undefined" ? window : globalThis);
