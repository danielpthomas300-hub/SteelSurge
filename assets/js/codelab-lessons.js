/* ==========================================================================
   Steel Surge Code Lab — what's inside each lesson
   The list of lessons (title, track, group) is in codelab-data.js. This file has
   the teaching: CODELAB_LESSONS.lessons[id] = {
     goals   what you'll be able to do
     after   the lesson to do first
     parts   [{ h, p, fig, code, notes: [[from line, to line, what it does]], tip }]
     try     a small program to change and run (see runTry at the bottom)
     slips   [[what goes wrong, how to fix it]]
     quiz    [[question, [answers], index of the right one, why]]
     recap   the short version
     checklist, links   things to do away from the screen, and where to read more
   }
   Every program here is run by tools/test_codelab.js.
   ========================================================================== */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ Pictures */
  const fig = (h, label, inner) => `<svg class="lf" viewBox="0 0 420 ${h}" role="img" aria-label="${label}"><defs><marker id="lf-a" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="lf-head" d="M0 0 8 4 0 8Z"/></marker></defs>${inner}</svg>`;
  const box = (x, y, w, h, t, c = "", sub = "") => `<rect class="lf-box ${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/><text class="lf-t" x="${x + w / 2}" y="${y + h / 2 + (sub ? -3 : 5)}">${t}</text>${sub ? `<text class="lf-s" x="${x + w / 2}" y="${y + h / 2 + 14}">${sub}</text>` : ""}`;
  const txt = (x, y, t, c = "lf-s") => `<text class="${c}" x="${x}" y="${y}">${t}</text>`;
  const arrow = (d, c = "") => `<path class="lf-arrow ${c}" d="${d}" marker-end="url(#lf-a)"/>`;
  const robot = (x, y, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect class="lf-bot" x="-22" y="-22" width="44" height="44" rx="7"/><path class="lf-nose" d="M-8 -12 0 -20 8 -12Z"/><rect class="lf-wheel" x="-28" y="-14" width="7" height="28" rx="3"/><rect class="lf-wheel" x="21" y="-14" width="7" height="28" rx="3"/></g>`;
  const FIG = {
    timeline: fig(130, "A program's timeline: INIT gets ready, waitForStart waits, START begins the match code, STOP ends it.",
      box(4, 34, 118, 52, "Get ready", "", "don't move") + box(151, 34, 118, 52, "waitForStart()", "hot", "waits here") + box(298, 34, 118, 52, "Match code", "ok", "robot moves") +
      arrow("M124 60H146") + arrow("M271 60H293") + txt(63, 22, "INIT pressed") + txt(357, 22, "START pressed") + txt(357, 108, "STOP ends it")),
    vars: fig(120, "Four labeled boxes: ticks holds 1200, power holds 0.75, slow holds false, and name holds the text Surge.",
      box(4, 26, 94, 50, "1200", "hot") + box(111, 26, 94, 50, "0.75", "hot") + box(218, 26, 94, 50, "false", "hot") + box(325, 26, 91, 50, "\"Surge\"", "hot") +
      txt(51, 18, "int") + txt(158, 18, "double") + txt(265, 18, "boolean") + txt(370, 18, "String") + txt(51, 97, "ticks", "lf-t") + txt(158, 97, "power", "lf-t") + txt(265, 97, "slow", "lf-t") + txt(370, 97, "name", "lf-t")),
    branch: fig(190, "The question 'distance less than 8?' leads to stop when true and to keep driving when false.",
      box(125, 8, 170, 50, "inches &lt; 8 ?", "hot") + box(20, 122, 150, 50, "Stop", "", "the if part") + box(250, 122, 150, 50, "Keep driving", "", "the else part") +
      arrow("M170 60 104 116") + arrow("M250 60 316 116") + txt(112, 88, "true") + txt(310, 88, "false")),
    loop: fig(170, "A loop: check if the OpMode is still running, read sensors and sticks, set motor power, show telemetry, then go back to the check.",
      box(4, 56, 92, 50, "Running?", "hot") + box(118, 8, 130, 48, "Read", "", "sticks, sensors") + box(286, 56, 130, 50, "Act", "", "set power") + box(118, 112, 130, 48, "Show", "", "telemetry") +
      arrow("M60 52Q70 32 112 32") + arrow("M250 32Q330 30 348 51") + arrow("M340 108Q320 136 254 136") + arrow("M116 136Q66 136 56 111")),
    mirror: fig(170, "Seen from above, the left and right motors point away from each other, so the same spin moves the wheels opposite ways until one is reversed.",
      robot(80, 86, 0, 1.6) + arrow("M20 62V112") + arrow("M140 112V62") + txt(80, 160, "Same spin: it turns") + robot(330, 86, 0, 1.6) + arrow("M270 112V62", "ok") + arrow("M390 112V62", "ok") + txt(330, 160, "One reversed: straight")),
    power: fig(92, "Motor power from minus 1, full reverse, through 0, stopped, to plus 1, full forward.",
      `<path class="lf-line" d="M24 42H396"/><circle class="lf-dot" cx="24" cy="42" r="7"/><circle class="lf-dot dim" cx="210" cy="42" r="7"/><circle class="lf-dot" cx="396" cy="42" r="7"/><circle class="lf-dot dim" cx="303" cy="42" r="5"/>` +
      `<text class="lf-t" x="8" y="24" style="text-anchor:start">-1.0</text>` + txt(210, 24, "0", "lf-t") + txt(303, 24, "0.5", "lf-t") + `<text class="lf-t" x="412" y="24" style="text-anchor:end">1.0</text><text class="lf-s" x="8" y="72" style="text-anchor:start">full reverse</text>` + txt(210, 72, "stopped") + `<text class="lf-s" x="412" y="72" style="text-anchor:end">full forward</text>`),
    stick: fig(190, "A gamepad stick: pushing up gives y of minus 1, down gives plus 1, left gives x of minus 1, and right gives plus 1.",
      `<circle class="lf-box" cx="210" cy="95" r="52"/><circle class="lf-dot dim" cx="210" cy="95" r="17"/>` + arrow("M210 72V40", "hot") + arrow("M210 118V150") + arrow("M187 95H155") + arrow("M233 95H265") +
      txt(210, 26, "up: y = -1", "lf-t") + txt(210, 180, "down: y = 1", "lf-t") + txt(92, 100, "left: x = -1", "lf-t") + txt(330, 100, "right: x = 1", "lf-t")),
    wheel: fig(150, "One full turn of the wheel is 537.7 ticks, and it rolls the robot 11.9 inches.",
      `<circle class="lf-box hot" cx="70" cy="70" r="46"/><circle class="lf-dot" cx="70" cy="70" r="6"/>` + arrow("M70 36A34 34 0 1 1 41 52", "hot") + `<path class="lf-line" d="M24 118H400"/>` + arrow("M126 70H388") + txt(256, 56, "1 turn = 537.7 ticks", "lf-t") + txt(256, 94, "rolls π × 3.78 in = 11.9 in") + txt(210, 141, "537.7 ÷ 11.9 = about 45.3 ticks for each inch")),
    heading: fig(210, "Headings from above: straight ahead is 0 degrees, left is plus 90, right is minus 90, and behind is 180 or minus 180.",
      robot(210, 104, 0, 1.1) + arrow("M210 68V34", "ok") + arrow("M172 104H122") + arrow("M248 104H298") + arrow("M210 140V174") + txt(210, 22, "0° (start)", "lf-t") + txt(76, 109, "90°", "lf-t") + txt(344, 109, "-90°", "lf-t") + txt(210, 198, "180° or -180°", "lf-t") + arrow("M176 62A54 54 0 0 0 156 88", "hot") + txt(118, 64, "left is +")),
    pcontrol: fig(200, "A graph: far from the target the power is high. As the robot gets closer the power shrinks to zero.",
      `<path class="lf-line" d="M48 18V160H400"/><path class="lf-plot" d="M48 44H190L384 160"/><circle class="lf-dot ok" cx="384" cy="160" r="7"/>` + txt(120, 34, "capped at full speed") + txt(346, 84, "slowing down", "lf-t") + txt(384, 184, "target") + txt(90, 184, "far away") + `<text class="lf-s" x="26" y="92" transform="rotate(-90 26 92)">power</text>`),
    mecanum: fig(200, "Mecanum driving: all four wheels forward drives forward. Front left and back right forward with the other two back slides right. Left wheels forward and right wheels back turns right.",
      [[70, "Forward", [1, 1, 1, 1]], [210, "Slide right", [1, -1, -1, 1]], [350, "Turn right", [1, -1, 1, -1]]].map(([x, t, d]) => `<rect class="lf-bot" x="${x - 26}" y="44" width="52" height="92" rx="8"/><path class="lf-nose" d="M${x - 8} 62 ${x} 52 ${x + 8} 62Z"/>` + d.map((v, i) => { const wx = x + (i % 2 ? 42 : -42), wy = i < 2 ? 62 : 118; return `<rect class="lf-box" x="${wx - 8}" y="${wy - 20}" width="16" height="40" rx="4"/>` + arrow(`M${wx} ${wy + 11 * v}V${wy - 10 * v}`, v > 0 ? "ok" : "hot"); }).join("") + txt(x, 180, t, "lf-t")).join("")),
    servo: fig(150, "A servo's arm swings from position 0.0 on the left, through 0.5 straight up, to 1.0 on the right.",
      `<path class="lf-line" d="M130 118A80 80 0 0 1 290 118"/><rect class="lf-box hot" x="182" y="106" width="56" height="34" rx="6"/>` + arrow("M210 112 142 104") + arrow("M210 112V46", "ok") + arrow("M210 112 278 104") + txt(92, 112, "0.0", "lf-t") + txt(210, 28, "0.5", "lf-t") + txt(328, 112, "1.0", "lf-t")),
    eyes: fig(120, "A distance sensor on the front of the robot measures the gap to the wall, here 14.2 inches.",
      robot(70, 62, 90, 1.2) + `<path class="lf-beam" d="M100 62 356 40V84Z"/><rect class="lf-box hot" x="356" y="14" width="16" height="92" rx="3"/>` + txt(238, 67, "14.2 inches", "lf-t") + txt(392, 64, "wall")),
    dip: fig(180, "Flywheel speed over time: it climbs to the target, drops with each shot, then recovers. Feed the next ball only after it recovers.",
      `<path class="lf-line" d="M40 14V146H408"/><path class="lf-dash" d="M40 44H408"/><path class="lf-plot" d="M40 146Q80 46 140 44H176L186 92Q206 46 244 44H270L280 92Q300 46 338 44H400"/>` + txt(364, 34, "target speed") + txt(186, 114, "shot 1") + txt(280, 114, "shot 2") + txt(224, 169, "time")),
    tag: fig(190, "A robot looking at an AprilTag: range is the distance to it, and bearing is the angle to turn to face it.",
      robot(120, 158, 0, 1) + `<rect class="lf-box hot" x="286" y="14" width="40" height="40" rx="3"/><path class="lf-tag" d="M294 22h24v24h-24z M300 28v6h6v-6z M306 34v6h6v-6z"/>` + `<path class="lf-dash" d="M120 130V24"/>` + arrow("M120 130 280 44", "hot") + arrow("M120 74A56 56 0 0 1 168 100", "ok") + txt(278, 122, "range: 38.0 in", "lf-t") + txt(160, 62, "bearing", "lf-t") + txt(346, 40, "tag")),
    array: fig(112, "An array with four boxes holding 0.2, 0.5, 0.8, and 1.0. Their positions are 0, 1, 2, and 3.",
      ["0.2", "0.5", "0.8", "1.0"].map((v, i) => box(14 + i * 100, 30, 92, 44, v, i === 3 ? "hot" : "") + txt(60 + i * 100, 96, `[${i}]`, "lf-t")).join("") + txt(210, 20, "length is 4, so the last one is at 3")),
    states: fig(130, "Three steps: DOWN goes to RAISING when A is pressed, and RAISING goes to UP when the arm is high enough.",
      box(4, 42, 96, 46, "DOWN") + box(162, 42, 96, 46, "RAISING", "hot") + box(320, 42, 96, 46, "UP", "ok") + arrow("M102 65H156") + arrow("M260 65H314") + txt(129, 34, "A pressed") + txt(288, 34, "high enough") + txt(210, 114, "The loop checks only the step it's on")),
    classes: fig(170, "One class, Lift, is the plan. From it you make two objects, leftLift and rightLift, each with its own motor.",
      box(4, 48, 130, 72, "class Lift", "hot", "the plan") + box(262, 8, 154, 64, "leftLift", "", "its own motor") + box(262, 98, 154, 64, "rightLift", "", "its own motor") + arrow("M136 74 256 44") + arrow("M136 94 256 126") + txt(192, 48, "new") + txt(192, 128, "new")),
    odo: fig(200, "The robot moves a small step while facing left of straight ahead. Cosine gives the forward part, and sine gives the sideways part.",
      robot(290, 160, -35, 1) + arrow("M274 137 190 28", "hot") + `<path class="lf-dash" d="M274 137V28H194"/>` + txt(196, 92, "step", "lf-t") + txt(346, 84, "step × cos(h)", "lf-t") + txt(232, 18, "step × sin(h)", "lf-t") + txt(70, 110, "forward adds to y") + txt(70, 130, "left takes from x")),
    sketch: fig(150, "Three stages of a part: a flat rectangle sketch with two holes, the same shape pulled into a solid block, then the block with rounded corners.",
      `<rect class="lf-dash" x="14" y="40" width="96" height="56"/><circle class="lf-dash" cx="38" cy="68" r="8"/><circle class="lf-dash" cx="86" cy="68" r="8"/>` + arrow("M122 68H146") + `<path class="lf-box hot" d="M158 52h96v50h-96z M158 52l16 -16h96l-16 16 M270 36v50l-16 16"/><circle class="lf-dot dim" cx="182" cy="77" r="8"/><circle class="lf-dot dim" cx="230" cy="77" r="8"/>` + arrow("M282 68H302") + `<rect class="lf-box ok" x="314" y="42" width="98" height="56" rx="16"/><circle class="lf-dot dim" cx="340" cy="70" r="8"/><circle class="lf-dot dim" cx="386" cy="70" r="8"/>` + txt(62, 130, "1. Sketch", "lf-t") + txt(212, 130, "2. Extrude", "lf-t") + txt(363, 130, "3. Fillet", "lf-t")),
    layers: fig(160, "A hook printed standing up snaps between its layers. Printed lying flat, the layers run along the hook and it holds.",
      Array.from({ length: 8 }, (_, i) => `<rect class="lf-box hot" x="80" y="${22 + i * 11}" width="34" height="9" rx="2"/>`).join("") + arrow("M150 34H122", "hot") + txt(190, 38, "push") + txt(97, 134, "Standing: weak", "lf-t") + Array.from({ length: 4 }, (_, i) => `<rect class="lf-box ok" x="262" y="${62 + i * 11}" width="120" height="9" rx="2"/>`).join("") + arrow("M322 26V56", "hot") + txt(354, 40, "push") + txt(322, 134, "Lying flat: strong", "lf-t")),
    demo: fig(200, "A demo space from above: the robot drives inside a taped square, visitors stand outside it, and a table with handouts is by the entrance.",
      `<rect class="lf-dash" x="120" y="24" width="180" height="130" rx="4"/>` + robot(200, 88, 25, .9) + txt(210, 178, "Taped driving area", "lf-t") + box(8, 60, 88, 56, "Table", "", "handouts") + [[330, 50], [356, 78], [334, 106], [364, 130]].map(([x, y]) => `<circle class="lf-dot" cx="${x}" cy="${y}" r="8"/>`).join("") + txt(352, 26, "Visitors")),
  };

  /* ------------------------------------------------------------ Lessons */
  const LESSONS = {
    /* ================ Coding: the basics ================ */
    opmode: {
      goals: ["Say what an OpMode is, and the two kinds", "Know what runs after INIT and what runs after START", "Read the outline that every robot program shares"],
      parts: [
        { h: "A program the driver picks", p: `<p>A robot can hold many programs. Each one is called an <b>OpMode</b> (short for "operation mode"). Before a match, the driver picks one from a list on the <b>Driver Station</b>, the phone or tablet that controls the robot.</p>
<p>There are two kinds:</p><ul><li><b>Autonomous</b> runs by itself for the first 30 seconds of a match. Nobody touches the controllers.</li><li><b>TeleOp</b> lets the drivers control the robot for the next 2 minutes.</li></ul>` },
        { h: "INIT, then START", fig: "timeline", p: `<p>Every program begins in two steps, like a runner at a race: get set, then go.</p>
<p>When the driver presses <b>INIT</b>, the program starts and gets things ready. The robot must <b>stay still</b> here. At <code>waitForStart()</code> the program stops and waits. When the driver presses <b>START</b>, it carries on, and now the robot may move.</p>` },
        { h: "The outline of every program", p: `<p>Here's a whole program. You don't need to memorize it, because every OpMode looks nearly the same. Tap a note to see the lines it's about.</p>`,
          code: `@Autonomous(name = "My Auto")
public class MyAuto extends LinearOpMode {

    @Override
    public void runOpMode() {
        telemetry.addLine("Ready!");
        telemetry.update();

        waitForStart();

        while (opModeIsActive()) {
            telemetry.addLine("Running!");
            telemetry.update();
        }
    }
}`,
          notes: [[1, 1, "The kind of program, and the name the driver sees in the list. For driver control, write <code>@TeleOp</code>."], [2, 2, "The program's own name. <code>LinearOpMode</code> means it runs from top to bottom, one line after another."], [4, 5, "The code goes inside <code>runOpMode()</code>. The robot starts here when INIT is pressed."], [6, 7, "Before START: get ready. This one just shows a message."], [9, 9, "Wait here until the driver presses START."], [11, 14, "Keep repeating while the match is on. <code>opModeIsActive()</code> turns false when STOP is pressed, so the loop ends."], [15, 16, "Every <code>{</code> needs a <code>}</code> to close it. These close the method and the class."]] },
      ],
      try: { full: true, secs: 3, code: `@Autonomous(name = "My Auto")
public class MyAuto extends LinearOpMode {
    @Override
    public void runOpMode() {
        telemetry.addLine("Getting ready");
        telemetry.update();

        waitForStart();

        telemetry.addLine("Go!");
        telemetry.update();
    }
}`, task: "Press Run and watch the message change after START. Then make it say your team's name instead of Go!", hint: "Change the words inside the quotes on line 10. Keep both quote marks.", fix: ["Go!", "Steel Surge"], ok: (r) => r.tel && !/^(Go!|Getting ready)$/.test(r.tel) },
      slips: [["The robot moves as soon as INIT is pressed.", "Something sets motor power above <code>waitForStart()</code>. Move it below. Moving early can get your team a penalty."], ["The STOP button does nothing.", "A loop is missing <code>opModeIsActive()</code>. Put it in the condition of every long loop."], ["The program isn't in the Driver Station's list.", "It's missing <code>@TeleOp</code> or <code>@Autonomous</code>, or there's a line that says <code>@Disabled</code>."]],
      quiz: [["Which code runs before the driver presses START?", ["Everything below waitForStart()", "Everything above waitForStart()", "None of it"], 1, "The program starts at INIT and runs down to waitForStart(), where it waits."],
        ["Which kind of program runs with nobody touching the controllers?", ["Autonomous", "TeleOp", "Telemetry"], 0, "Autonomous is the first 30 seconds, when the robot drives itself."],
        ["What does opModeIsActive() tell you?", ["The battery is charged", "The motors are turning", "The program should still be running"], 2, "It's true after START and turns false when STOP is pressed or time runs out."]],
      recap: ["An OpMode is one program, picked on the Driver Station.", "INIT: get ready and stay still. START: go.", "<code>waitForStart()</code> is the line between the two."],
    },
    telemetry: {
      after: "opmode",
      goals: ["Show words and numbers on the Driver Station", "Know why nothing shows without <code>update()</code>", "Use telemetry to find out what's going wrong"],
      parts: [
        { h: "Let the robot talk to you", p: `<p>A robot can't tell you what it's thinking, unless you make it. <b>Telemetry</b> is text your program sends to the Driver Station's screen. It's the best tool you have for finding problems, so it's worth learning first.</p>` },
        { h: "Write it, then send it", p: `<p>Showing something takes two steps. First you add lines. Then you send them all together with <code>update()</code>. Think of writing a note and then handing it over: until you hand it over, nobody can read it.</p>`,
          code: `telemetry.addLine("Hello, team!");
telemetry.addData("Power", 0.75);
telemetry.update();`,
          notes: [[1, 1, "<code>addLine</code> adds a line of plain words."], [2, 2, "<code>addData</code> adds a label and a value. It shows as <b>Power : 0.75</b>."], [3, 3, "Send everything to the screen. Without this line, nothing shows."]] },
        { h: "Make numbers easy to read", p: `<p>A sensor might say 14.203937. You can choose how many decimals to show with a <b>format</b>: <code>%.1f</code> means "a number with 1 decimal", and <code>%.2f</code> means 2.</p>`,
          code: `double inches = 14.203937;
telemetry.addData("Wall", "%.1f inches", inches);
telemetry.update();`, notes: [[2, 2, "The number takes the place of <code>%.1f</code>, so the screen says <b>Wall : 14.2 inches</b>."]], tip: "Call <code>update()</code> once each time around a loop, after adding all your lines. Each update clears the old lines and shows the new ones." },
      ],
      try: { setup: "none", code: `telemetry.addLine("Hello, team!");
telemetry.addData("Wheels", 4);`, task: "Run it. Nothing shows! Add the missing line so both messages appear.", hint: "Add telemetry.update(); as line 3.", fix: [`"Wheels", 4);`, `"Wheels", 4);\ntelemetry.update();`], ok: (r) => /Hello/.test(r.tel) && /Wheels : 4/.test(r.tel) },
      slips: [["The screen stays blank.", "Add <code>telemetry.update();</code> after your lines."], ["Only the last line shows.", "You're calling <code>update()</code> after every line, and each one clears the screen. Add all the lines, then update once."], ["It shows the word <code>power</code>, not the number.", "Quotes mean plain text. Write <code>addData(\"Power\", power)</code>, with no quotes around the second one."]],
      quiz: [["What does telemetry.update() do?", ["Restarts the robot", "Sends the lines you added to the screen", "Reads the gamepad"], 1, "addLine and addData only get the lines ready. update() sends them."],
        ["What shows for addData(\"Ticks\", 500)?", ["Ticks : 500", "500 Ticks", "Just 500"], 0, "The label comes first, then a colon, then the value."],
        ["Your robot stops too early. What should you try first?", ["Buy a new motor", "Rewrite the program", "Show the numbers it's using with telemetry"], 2, "Seeing the numbers usually shows you where things go wrong."]],
      recap: ["<code>addLine</code> for words, <code>addData</code> for a label and a value.", "<code>update()</code> sends them. Once per loop.", "When something's wrong, show the numbers first."],
    },
    java: {
      after: "telemetry",
      goals: ["Make a variable and change it", "Choose between int, double, boolean, and String", "Avoid the dividing mistake that catches everyone"],
      parts: [
        { h: "Boxes with labels", fig: "vars", p: `<p>A <b>variable</b> is like a labeled box that holds one value. You can look inside it, or swap in a new value. Its <b>type</b> says what kind of thing fits in the box.</p>
<ul><li><code>int</code>: a whole number, like 1200 encoder ticks</li><li><code>double</code>: a number with decimals, like 0.75 power</li><li><code>boolean</code>: only <code>true</code> or <code>false</code>, like a button</li><li><code>String</code>: text, always in "double quotes"</li></ul>` },
        { h: "Making and changing one", p: `<p>Say the type only the <b>first</b> time, when you make the box. After that, just use its name.</p>`,
          code: `double power = 0.5;
power = 0.8;
power = power + 0.1;
boolean slow = false;`,
          notes: [[1, 1, "Make a box called <code>power</code> and put 0.5 in it. <code>=</code> means \"put this in the box\"."], [2, 2, "Swap in a new value. No <code>double</code> this time, because the box already exists."], [3, 3, "Work out the right side first (0.8 + 0.1), then store it. Now it's 0.9."], [4, 4, "A box that holds true or false."]] },
        { h: "The dividing trap", p: `<p>When Java divides two whole numbers, it throws away the part after the decimal point. So <code>7 / 2</code> is <code>3</code>, not 3.5! To keep the decimals, make one of the numbers a double.</p>`,
          code: `double wrong = 7 / 2;
double right = 7 / 2.0;
int ticks = (int) Math.round(48.6);`,
          notes: [[1, 1, "7 and 2 are both ints, so this gives 3.0. The .5 is already gone."], [2, 2, "2.0 is a double, so this gives 3.5."], [3, 3, "Going from a double to an int needs a <b>cast</b>: <code>(int)</code>. <code>Math.round</code> first rounds to the closest whole number, so this is 49."]] },
      ],
      try: { setup: "none", code: `int wins = 7;
int matches = 10;
double rate = wins / matches;

telemetry.addData("Win rate", rate);
telemetry.update();`, task: "The team won 7 of 10 matches, but it says 0.0. Fix line 3 so it says 0.7.", hint: "One of the two numbers has to be a double. Try wins * 1.0 / matches, or (double) wins / matches.", fix: ["wins / matches", "(double) wins / matches"], ok: (r) => /: 0\.7$/.test(r.tel) },
      slips: [["\"There's already a variable called power.\"", "You wrote the type twice. Use <code>double power</code> the first time and just <code>power</code> after that."], ["A calculation always gives 0.", "Two ints are being divided. Make one a double, like <code>2.0</code>."], ["\"Can't find a variable\", but you can see it right there.", "Capital letters count: <code>leftPower</code> and <code>leftpower</code> are different. A variable also only exists inside the <code>{ }</code> where you made it."]],
      quiz: [["Which type is best for motor power?", ["int", "boolean", "double"], 2, "Power is a number with decimals, like 0.75."],
        ["What is 9 / 4 in Java?", ["2", "2.25", "3"], 0, "Both are ints, so the .25 is dropped. It isn't rounded up."],
        ["speed is already made. How do you change it to 0.3?", ["double speed = 0.3;", "speed = 0.3;", "speed == 0.3;"], 1, "Only write the type the first time. And == asks a question. It doesn't store anything."]],
      recap: ["Type first, then a name, then a value: <code>double power = 0.5;</code>", "<code>int</code> whole, <code>double</code> decimals, <code>boolean</code> true or false, <code>String</code> text.", "int ÷ int drops the decimals. Use <code>2.0</code>."],
    },
    if: {
      after: "java",
      goals: ["Make the robot choose what to do", "Compare numbers the right way", "Join two questions with and, or, and not"],
      parts: [
        { h: "Asking a question", fig: "branch", p: `<p>So far, every line runs. With <code>if</code>, the robot asks a question that's either true or false, and only does something when the answer is true. You do this all day: <i>if</i> it's raining, take an umbrella.</p>`,
          code: `double inches = 5.0;

if (inches < 8) {
    telemetry.addLine("Stop");
} else {
    telemetry.addLine("Keep driving");
}
telemetry.update();`,
          notes: [[3, 3, "The question goes in ( ). Here: is <code>inches</code> less than 8?"], [4, 4, "Runs only when it's true."], [5, 7, "<code>else</code> means \"otherwise\". It runs when the answer is false. You can leave it out."]] },
        { h: "Ways to compare", p: `<ul><li><code>a &lt; b</code> less than, <code>a &gt; b</code> greater than</li><li><code>a &lt;= b</code> less than or the same, <code>a &gt;= b</code> greater than or the same</li><li><code>a == b</code> the same (two equals signs!)</li><li><code>a != b</code> not the same</li></ul>
<p>One <code>=</code> <b>stores</b> a value. Two <code>==</code> <b>ask</b> if things are the same. Mixing these up is the most common mistake in Java.</p>` },
        { h: "And, or, not", p: `<p>You can join questions together:</p><ul><li><code>&amp;&amp;</code> means <b>and</b>: both must be true</li><li><code>||</code> means <b>or</b>: at least one must be true</li><li><code>!</code> means <b>not</b>: it flips true and false</li></ul>`,
          code: `if (gamepad1.a && !gamepad1.b) {
    claw.setPosition(0.0);
} else if (gamepad1.b) {
    claw.setPosition(1.0);
}`, notes: [[1, 1, "A is pressed <b>and</b> B is <b>not</b> pressed. A button is already true or false, so it doesn't need <code>== true</code>."], [3, 3, "<code>else if</code> asks a second question, but only when the first answer was false."]] },
      ],
      try: { setup: "none", code: `double battery = 11.8;

if (battery > 12.5) {
    telemetry.addLine("Battery is good");
} else {
    telemetry.addLine("Change the battery!");
}
telemetry.update();`, task: "Run it, then change the battery number on line 1 so it says the battery is good.", hint: "The question is: is battery more than 12.5? Try 13.0.", fix: ["11.8", "13.0"], ok: (r) => /good/.test(r.tel) },
      slips: [["\"Use == to compare.\"", "You wrote <code>if (x = 5)</code>. One = stores. Write <code>if (x == 5)</code>."], ["The code inside always runs.", "Check for a <code>;</code> right after the ( ). In <code>if (a);</code> the semicolon ends the if early."], ["Checking if a measurement is exactly right never works.", "Sensor numbers are almost never exactly 24.0. Ask if it's close: <code>Math.abs(x - 24) &lt; 1</code>."]],
      quiz: [["Which one asks if count is 3?", ["count = 3", "count == 3", "count != 3"], 1, "Two equals signs compare. One equals sign stores."],
        ["When is (gamepad1.a || gamepad1.b) true?", ["Only when both are pressed", "When neither is pressed", "When either one is pressed"], 2, "|| means or. It's also true when both are pressed."],
        ["inches is 10. What does if (inches < 8) { stop } else { drive } do?", ["Drives", "Stops", "Both"], 0, "10 is not less than 8, so the answer is false and the else part runs."]],
      recap: ["<code>if (question) { ... } else { ... }</code>", "<code>==</code> asks, <code>=</code> stores.", "<code>&amp;&amp;</code> and, <code>||</code> or, <code>!</code> not."],
    },
    loops: {
      after: "if",
      goals: ["Repeat code with while and for", "Know when sleep() is fine and when it isn't", "Time things without freezing the robot"],
      parts: [
        { h: "Do it again, and again", fig: "loop", p: `<p>A robot that reads its controller once isn't much use. It has to look at the sticks, set the motors, and look again, many times a second. A <b>loop</b> repeats code for you.</p>
<p><code>while</code> repeats for as long as its question is true. It checks the question, runs the code inside, then goes back to the top.</p>`,
          code: `while (opModeIsActive()) {
    telemetry.addData("Time", getRuntime());
    telemetry.update();
}`, notes: [[1, 1, "Is the match still on? If so, go in. If not, skip past the <code>}</code>."], [4, 4, "Jump back up to line 1 and ask again."]] },
        { h: "A set number of times", p: `<p>When you know how many times to repeat, use <code>for</code>. It keeps a counter for you.</p>`,
          code: `for (int i = 1; i <= 3; i++) {
    telemetry.addData("Lap", i);
}
telemetry.update();`, notes: [[1, 1, "Three parts: start at 1, keep going while <code>i</code> is 3 or less, and add 1 each time (<code>i++</code>)."], [2, 2, "Runs three times, with <code>i</code> as 1, then 2, then 3."]] },
        { h: "Waiting without freezing", p: `<p><code>sleep(1000)</code> stops your <b>whole program</b> for 1 second (1000 milliseconds). In autonomous that's often fine. In TeleOp it's bad: for that second, the robot ignores the drivers.</p>
<p>To wait and still do other things, use a stopwatch, called <code>ElapsedTime</code>.</p>`,
          code: `ElapsedTime timer = new ElapsedTime();

while (opModeIsActive() && timer.seconds() < 2.0) {
    telemetry.addData("Time", "%.1f", timer.seconds());
    telemetry.update();
}`, notes: [[1, 1, "Make a stopwatch. It starts at 0 right away. Use <code>timer.reset()</code> to start it over."], [3, 3, "Two questions: is the match on, <b>and</b> have less than 2 seconds gone by?"], [4, 5, "The loop keeps running, so the robot can still read sticks and sensors here."]] },
      ],
      try: { setup: "none", code: `for (int i = 1; i <= 3; i++) {
    telemetry.addData("Lap", i);
}
telemetry.update();`, task: "Make it count 5 laps, not 3.", hint: "Change the 3 on line 1. The loop goes on while i is that number or less.", fix: ["i <= 3", "i <= 5"], ok: (r) => /Lap : 5$/.test(r.tel) && !/Lap : 6/.test(r.tel) },
      slips: [["The robot ignores the drivers for a moment.", "There's a <code>sleep()</code> in your TeleOp loop. Use an <code>ElapsedTime</code> timer."], ["The program never ends, even after STOP.", "The loop is missing <code>opModeIsActive()</code>."], ["It repeats one time too many or too few.", "Check <code>&lt;</code> against <code>&lt;=</code>. From 0, <code>i &lt; 3</code> runs 3 times and <code>i &lt;= 3</code> runs 4 times."]],
      quiz: [["How many times does for (int i = 0; i < 4; i++) run?", ["3", "4", "5"], 1, "i is 0, 1, 2, 3. That's four times."],
        ["Why is sleep() bad in a TeleOp loop?", ["The robot can't react while it sleeps", "It uses up the battery", "It breaks the motors"], 0, "Nothing else in the program runs during a sleep, not even reading the sticks."],
        ["What does timer.seconds() give you?", ["The time of day", "The match time left", "Seconds since the timer was made or reset"], 2, "ElapsedTime is a stopwatch."]],
      recap: ["<code>while</code>: repeat as long as something is true.", "<code>for</code>: repeat a set number of times.", "Always include <code>opModeIsActive()</code>, and never <code>sleep()</code> in TeleOp."],
    },
    debugging: {
      after: "loops",
      goals: ["Read an error message without panicking", "Know the three kinds of problems", "Find a bug by checking one thing at a time"],
      parts: [
        { h: "Errors are clues", p: `<p>Everyone's code breaks, including people who've done this for 30 years. An error message isn't telling you off. It's telling you <b>where to look</b>. Problems come in three kinds:</p>
<ul><li><b>It won't build.</b> Java can't understand the code, often because of a missing <code>;</code> or a spelling mistake.</li><li><b>It stops while running.</b> Java understood it, but hit something impossible, like a motor that isn't there.</li><li><b>It runs but does the wrong thing.</b> There's no message at all. This is where telemetry helps.</li></ul>` },
        { h: "How to read a message", p: `<p>Look for two things: the <b>line number</b>, and the <b>first</b> error. One mistake can cause a long list, so fix the first and build again.</p>`,
          code: `int laps = 3
telemetry.addData("Laps", lap);
telemetry.update();`,
          notes: [[1, 1, "<b>';' expected</b>. The line needs a semicolon at the end. Java sometimes points at the next line, so check the line above too."], [2, 2, "<b>cannot find symbol: lap</b>. Nothing is called <code>lap</code>. It should be <code>laps</code>."]] },
        { h: "When there's no message", p: `<p>Be a detective, and change <b>one thing at a time</b>:</p>
<ol><li><b>Say what should happen, and what happens instead.</b> "It should turn left, but it turns right."</li><li><b>Show the numbers.</b> Put the important values in telemetry and watch them.</li><li><b>Guess, then test the guess.</b> "Maybe the heading has the wrong sign." Check it.</li><li><b>Fix it and run it again.</b> If it didn't help, undo it before trying something else.</li></ol>`, tip: "Stuck? Explain your code out loud to a teammate, line by line. You'll often find the mistake before they say a word." },
      ],
      try: { setup: "none", code: `double inches = 24;
double perInch = 45.3
double ticks = inches * perinch;

telemetry.addData("Ticks", "%.0f", ticks);
telemetry.update();`, task: "This has two mistakes. Run it, read the message, fix it, and run it again until it shows the ticks.", hint: "Line 2 is missing a semicolon. Line 3 spells perInch with a small i.", fix: ["45.3\ndouble ticks = inches * perinch", "45.3;\ndouble ticks = inches * perInch"], starts: "error", ok: (r) => /Ticks : 1087/.test(r.tel) },
      slips: [["\"NullPointerException\"", "Something was used before it was set up. Look for a motor or sensor that never got its <code>hardwareMap.get</code> line."], ["\"Unable to find a hardware device\"", "The name in the code doesn't match the robot's configuration. Capital letters count."], ["You changed five things, and now it's worse.", "Go back to the last version that worked, then change one thing at a time. Saving with Git makes this easy."]],
      quiz: [["You get 12 errors. What should you do first?", ["Start the program over", "Fix the first one and build again", "Fix the last one"], 1, "One mistake often causes many errors. The rest may disappear."],
        ["The robot runs, but turns the wrong way. What helps most?", ["Showing the heading and power with telemetry", "Reading the error message", "Adding more motors"], 0, "There's no error message when code runs but does the wrong thing, so look at the numbers."],
        ["\"';' expected\" on line 8, but line 8 looks fine. Where else should you look?", ["Line 1", "The last line", "Line 7"], 2, "Java often notices a missing semicolon only when it gets to the next line."]],
      recap: ["Read the first error and its line number.", "No error? Show the numbers with telemetry.", "Change one thing at a time."],
    },
    /* ================ Coding: driving ================ */
    motors: {
      after: "loops",
      goals: ["Connect your code to the robot's motors", "Make the robot drive, turn, and stop", "Know why one side is reversed"],
      parts: [
        { h: "Find the motor by name", p: `<p>Each motor plugs into the Control Hub, and someone on the team gives it a name in the robot's <b>configuration</b> on the Driver Station. Your code asks for it by that name. <code>hardwareMap</code> is the list of everything plugged in.</p>`,
          code: `DcMotor left = hardwareMap.get(DcMotor.class, "left");`,
          notes: [[1, 1, "Read it from the right: find the <code>DcMotor</code> named <code>\"left\"</code>, and keep it in a variable called <code>left</code>. The name in quotes must match the configuration exactly."]] },
        { h: "Set the power", fig: "power", p: `<p><code>setPower</code> takes a number from <code>-1.0</code> to <code>1.0</code>. The motor keeps going at that power <b>until you change it</b>, so always set it back to 0 when you're done.</p>` },
        { h: "Why one side is reversed", fig: "mirror", p: `<p>The left and right motors face away from each other, like your two hands. If both spin the same way, one wheel rolls forward and the other rolls back, and the robot spins in place. Reversing one side fixes it, and then positive power means forward for both.</p>` },
        { h: "Drive forward, then stop", p: `<p>Putting it together:</p>`,
          code: `DcMotor left = hardwareMap.get(DcMotor.class, "left");
DcMotor right = hardwareMap.get(DcMotor.class, "right");
right.setDirection(DcMotor.Direction.REVERSE);
waitForStart();

left.setPower(0.5);
right.setPower(0.5);
sleep(1000);
left.setPower(0);
right.setPower(0);`,
          notes: [[1, 2, "Find both motors."], [3, 3, "Flip the right side. On your own robot it might be the left. Try it and see."], [6, 7, "Start both at half power."], [8, 8, "Wait 1000 milliseconds (1 second). The motors keep turning while the program waits."], [9, 10, "Stop."]], tip: "To turn, give the sides different powers. Left 0.4 and right -0.4 turns right in place." },
      ],
      try: { field: true, setup: "bare", code: `DcMotor left = hardwareMap.get(DcMotor.class, "left");
DcMotor right = hardwareMap.get(DcMotor.class, "right");
waitForStart();

left.setPower(0.5);
right.setPower(0.5);
sleep(1000);
left.setPower(0);
right.setPower(0);`, task: "Run it: the robot spins! Reverse the right motor so it drives straight.", hint: "Add this after line 2: right.setDirection(DcMotor.Direction.REVERSE);", fix: [`"right");`, `"right");\nright.setDirection(DcMotor.Direction.REVERSE);`], ok: (r) => r.forward > 15 && Math.abs(r.turn) < 5 },
      slips: [["The robot spins when it should drive straight.", "Reverse one side with <code>setDirection</code>."], ["The robot drives backward.", "You reversed the wrong side. Take <code>REVERSE</code> off one side and put it on the other."], ["It never stops.", "Motors remember their power. Add <code>setPower(0)</code> for both."]],
      quiz: [["What does setPower(-0.5) do?", ["Runs the motor backward at half power", "Makes the motor slow down by half", "Stops the motor"], 0, "The minus sign means reverse, and 0.5 is half power."],
        ["left is 0.5 and right is 0.5. How do you stop?", ["Wait for the program to finish the next line", "Call sleep(0)", "Set both powers to 0"], 2, "Motors keep the last power until you change it."],
        ["Where does the name \"left\" in quotes come from?", ["Java makes it up", "The robot's configuration on the Driver Station", "The motor's label"], 1, "It has to match the configuration exactly, including capital letters."]],
      recap: ["<code>hardwareMap.get(DcMotor.class, \"name\")</code> finds a motor.", "Power goes from -1 to 1, and stays until you change it.", "Reverse one side so positive means forward."],
    },
    gamepad: {
      after: "motors",
      goals: ["Read sticks and buttons", "Know why up on the stick is negative", "Drive a robot with one or two sticks"],
      parts: [
        { h: "Two controllers", p: `<p><code>gamepad1</code> is the driver's controller, and <code>gamepad2</code> belongs to the second driver, who usually runs the arm or intake. Your code can read any stick or button at any time:</p>
<ul><li><b>Sticks</b> give a double from -1.0 to 1.0, like <code>gamepad1.left_stick_x</code></li><li><b>Triggers</b> give a double from 0.0 to 1.0, like <code>gamepad1.right_trigger</code></li><li><b>Buttons</b> are true while held, like <code>gamepad1.a</code></li></ul>` },
        { h: "Up is negative!", fig: "stick", p: `<p>This surprises everyone. Pushing a stick <b>up</b> gives a <b>negative</b> y. So for driving, flip it with a minus sign: <code>-gamepad1.left_stick_y</code>. Now up means forward.</p>` },
        { h: "Driving with sticks", p: `<p>One stick for forward and back, another for turning. To turn right, the left side goes faster and the right side goes slower, so add the turn to one side and take it from the other.</p>`,
          code: `while (opModeIsActive()) {
    double drive = -gamepad1.left_stick_y;
    double turn = gamepad1.right_stick_x;

    left.setPower(drive + turn);
    right.setPower(drive - turn);

    if (gamepad1.a) {
        claw.setPosition(0.0);
    }
}`,
          notes: [[1, 1, "Read the sticks <b>inside</b> the loop, so the robot reacts right away."], [2, 2, "The minus sign makes up mean forward."], [5, 6, "Mix the two. With drive 0.5 and turn 0.2, left gets 0.7 and right gets 0.3, so it curves right."], [8, 10, "A button is true or false, so it goes straight into an <code>if</code>."]] },
      ],
      try: { field: true, setup: "robot", secs: 1.5, pads: [["Left stick up", { ly: -0.6 }], ["Left stick down", { ly: 0.6 }], ["Right stick right", { rx: 0.4 }], ["Up and right", { ly: -0.5, rx: 0.2 }]], code: `while (opModeIsActive()) {
    double drive = gamepad1.left_stick_y;
    double turn = gamepad1.right_stick_x;

    left.setPower(drive + turn);
    right.setPower(drive - turn);
}`, task: "Run it with the left stick up. The robot backs up! Fix line 2 so up drives forward.", hint: "Put a minus sign in front of gamepad1.left_stick_y.", fix: ["= gamepad1.left_stick_y", "= -gamepad1.left_stick_y"], ok: (r) => r.pad.ly < 0 && r.forward > 8 },
      slips: [["The robot drives backward when you push up.", "Add the minus sign: <code>-gamepad1.left_stick_y</code>."], ["The robot moves once and then ignores you.", "The sticks are read above the loop. Move those lines inside it."], ["The robot creeps when nobody touches the stick.", "Old sticks don't come back to exactly 0. Ignore tiny values: <code>if (Math.abs(drive) &lt; 0.05) drive = 0;</code>"]],
      quiz: [["You push the left stick all the way up. What is gamepad1.left_stick_y?", ["1.0", "0.0", "-1.0"], 2, "Up is negative on the y axis. That's why drive code flips it."],
        ["drive is 0.5 and turn is 0.3. What power does the right side get?", ["0.2", "0.8", "0.3"], 0, "Right gets drive - turn, which is 0.5 - 0.3."],
        ["Where should you read the gamepad?", ["Before waitForStart()", "Inside the loop", "After the loop"], 1, "You want the newest stick position every time around."]],
      recap: ["Sticks: -1 to 1. Triggers: 0 to 1. Buttons: true or false.", "Up is negative, so write <code>-gamepad1.left_stick_y</code>.", "Left = drive + turn. Right = drive - turn."],
    },
    encoders: {
      after: "gamepad",
      goals: ["Know what a tick is", "Turn inches into ticks", "Drive an exact distance, two ways"],
      parts: [
        { h: "Why not just use time?", p: `<p>"Drive for 1 second" sounds simple, but a full battery drives farther in 1 second than a tired one. Your autonomous would stop in a different place every match.</p>
<p>An <b>encoder</b> fixes this. It's a counter built into the motor that counts how far it has turned, in small steps called <b>ticks</b>. Counting ticks is like counting your steps: it doesn't matter how fast you walk.</p>` },
        { h: "From inches to ticks", fig: "wheel", p: `<p>You think in inches, and the motor counts in ticks. To switch between them, find out how many ticks make one inch. For the Code Lab's robot, it's about <b>45.3</b>. So 24 inches is 24 × 45.3, or 1087 ticks.</p>
<p>Your robot may be different. It depends on the motor's gearbox and the wheel's size, and the motor's product page lists its ticks per turn. The <a href="calculator.html#robot">robot calculators</a> can do this math for you.</p>` },
        { h: "Way 1: loop until you're there", p: `<p>Start driving, keep checking the encoder, and stop when it's far enough.</p>`,
          code: `int target = (int) Math.round(24 * 45.3);

left.setPower(0.5);
right.setPower(0.5);
while (opModeIsActive() && left.getCurrentPosition() < target) {
    idle();
}
left.setPower(0);
right.setPower(0);`,
          notes: [[1, 1, "24 inches in ticks. Encoders use whole numbers, so round it and make it an int."], [5, 7, "Keep waiting while there's still distance to go. <code>idle()</code> means \"nothing to do right now\"."], [8, 9, "Far enough. Stop."]] },
        { h: "Way 2: let the motor do it", p: `<p>The motor can also drive to a target by itself, and it slows down as it arrives. The order matters: <b>target, mode, power</b>.</p>`,
          code: `left.setTargetPosition(target);
left.setMode(DcMotor.RunMode.RUN_TO_POSITION);
left.setPower(0.5);
while (opModeIsActive() && left.isBusy()) {
    idle();
}`,
          notes: [[1, 1, "Where to go, in ticks. Set this <b>first</b>, or the program crashes."], [2, 2, "Tell the motor to go there by itself."], [3, 3, "How hard it may push. It works out the direction by itself."], [4, 6, "<code>isBusy()</code> is true until it gets there. Do the same for the right motor."]] },
      ],
      try: { field: true, setup: "robot", code: `int target = (int) Math.round(12 * 45.3);

left.setPower(0.4);
right.setPower(0.4);
while (opModeIsActive() && left.getCurrentPosition() < target) {
    idle();
}
left.setPower(0);
right.setPower(0);

telemetry.addData("Ticks", left.getCurrentPosition());
telemetry.update();`, task: "This drives 12 inches. Make it drive 36 inches.", hint: "Change the 12 on line 1. The rest works out by itself.", fix: ["12 * 45.3", "36 * 45.3"], ok: (r) => r.forward > 34 && r.forward < 42 },
      slips: [["The robot goes a little too far.", "It coasts after the motors stop. Drive slower near the end, or use <code>RUN_TO_POSITION</code>."], ["The second move doesn't go anywhere.", "The encoder still holds the first move's count. Reset it with <code>STOP_AND_RESET_ENCODER</code>, or add the new distance to the current position."], ["The position is always 0.", "Check that the small encoder cable is plugged in at both ends."]],
      quiz: [["Why are encoders better than timing?", ["They make the robot faster", "They measure how far the wheel really turned", "They save battery"], 1, "A weak battery changes the time a move takes, but not the number of ticks."],
        ["One inch is 45.3 ticks. About how many ticks is 10 inches?", ["453", "4.5", "55"], 0, "10 × 45.3 = 453."],
        ["Which order is right for RUN_TO_POSITION?", ["Mode, target, power", "Power, mode, target", "Target, mode, power"], 2, "The motor needs to know the target before you switch it to RUN_TO_POSITION."]],
      recap: ["Encoders count ticks. Ticks = inches × 45.3 on this robot.", "Loop until you reach the target, or use <code>RUN_TO_POSITION</code>.", "Target, then mode, then power."],
    },
    methods: {
      after: "encoders",
      goals: ["Give a block of code a name and reuse it", "Pass values in and get an answer back", "Turn a long autonomous into a few clear lines"],
      parts: [
        { h: "Stop copying and pasting", p: `<p>Say your autonomous drives five times. You could paste the same nine lines five times, but then fixing one mistake means fixing it in five places.</p>
<p>A <b>method</b> is a block of code with a name, like a recipe. Write it once, then <b>call</b> it by name whenever you need it.</p>` },
        { h: "What's in a method", p: `<p>This one works something out and gives back the answer.</p>`,
          code: `int toTicks(double inches) {
    return (int) Math.round(inches * 45.3);
}`,
          notes: [[1, 1, "<code>int</code> is the type of the answer. <code>toTicks</code> is the name. <code>double inches</code> is a value you hand in, called a <b>parameter</b>."], [2, 2, "<code>return</code> sends the answer back and ends the method."]] },
        { h: "A method that does something", p: `<p>If a method just does a job and has no answer to give, its type is <code>void</code>.</p>`,
          code: `void driveInches(double inches, double power) {
    int target = left.getCurrentPosition() + toTicks(inches);
    left.setPower(power);
    right.setPower(power);
    while (opModeIsActive() && left.getCurrentPosition() < target) {
        idle();
    }
    left.setPower(0);
    right.setPower(0);
}`,
          notes: [[1, 1, "<code>void</code> means no answer. It takes two values: how far, and how fast."], [2, 2, "A method can use another one. Adding the current position means it works again and again without a reset."]], tip: "Now your autonomous reads like plain English: <code>driveInches(24, 0.5);</code>" },
        { h: "Where to put it", p: `<p>Methods go <b>inside the class</b>, but <b>outside</b> <code>runOpMode()</code>. If a method uses your motors, make those variables at the top of the class so every method can see them.</p>` },
      ],
      try: { full: true, field: true, code: `@Autonomous(name = "Methods")
public class Methods extends LinearOpMode {
    DcMotor left, right;

    @Override
    public void runOpMode() {
        left = hardwareMap.get(DcMotor.class, "left");
        right = hardwareMap.get(DcMotor.class, "right");
        right.setDirection(DcMotor.Direction.REVERSE);
        waitForStart();

        driveInches(20, 0.4);
        sleep(500);
    }

    void driveInches(double inches, double power) {
        int target = left.getCurrentPosition() + (int) Math.round(inches * 45.3);
        left.setPower(power);
        right.setPower(power);
        while (opModeIsActive() && left.getCurrentPosition() < target) {
            idle();
        }
        left.setPower(0);
        right.setPower(0);
    }
}`, task: "Add a second call, so the robot drives 20 inches, waits, then drives 30 more.", hint: "After sleep(500); add driveInches(30, 0.4);", fix: ["sleep(500);", "sleep(500);\n        driveInches(30, 0.4);"], ok: (r) => r.forward > 48 && r.forward < 62 },
      slips: [["\"Must return a value\"", "Your method promises an answer, but some way through it never reaches <code>return</code>."], ["\"Can't find a variable called left\" inside a method.", "It was made inside <code>runOpMode()</code>, so only that method can see it. Make it at the top of the class."], ["The method never does anything.", "Writing it isn't enough. You have to call it, with its name and ( )."]],
      quiz: [["What does void mean?", ["The method is empty", "The method doesn't give back an answer", "The method is broken"], 1, "A void method does a job but returns nothing."],
        ["Look at driveInches(24, 0.5). What is 24?", ["The power", "The number of times", "The distance, because it's first"], 2, "Values go in the same order as the parameters: inches, then power."],
        ["Where do you write a method?", ["Inside the class, outside runOpMode()", "Inside runOpMode()", "Above the class"], 0, "Java doesn't allow a method inside another method."]],
      recap: ["A method is a named block of code. Write once, use many times.", "Parameters go in, <code>return</code> sends an answer back.", "Put methods in the class, outside <code>runOpMode()</code>."],
    },
    imu: {
      after: "methods",
      goals: ["Read which way the robot is facing", "Work out how far there is left to turn", "Turn without going past the target"],
      parts: [
        { h: "A compass inside the hub", fig: "heading", p: `<p>The Control Hub has a sensor called an <b>IMU</b>. It feels the robot turning and keeps track of which way it's facing. That angle is called the <b>heading</b>, or <b>yaw</b>.</p>
<p>Straight ahead at the start is 0°. Turning <b>left</b> makes it go <b>up</b>, and turning right makes it go below zero.</p>` },
        { h: "Reading the heading", p: `<p>Reset it at the start, so wherever the robot is pointing becomes 0. The line that reads it is long, so most teams put it in a method.</p>`,
          code: `imu.resetYaw();

double heading = imu.getRobotYawPitchRollAngles()
                    .getYaw(AngleUnit.DEGREES);`,
          notes: [[1, 1, "This way is now 0°. Do it once, not in the loop."], [3, 4, "Ask for all the angles, then take just the yaw, in degrees."]], tip: "On a real robot, you also tell the IMU which way the hub is mounted, with <code>imu.initialize(...)</code>. FTC's sample programs show how." },
        { h: "Slow down as you get close", p: `<p>If you turn at full power and stop at exactly 90°, the robot slides past, like a bike that can't stop at once. So ask: <b>how much is left?</b> That number is the <b>error</b>. Use lots of power when it's big, and less when it's small.</p>`,
          code: `double error = 90 - heading();
while (opModeIsActive() && Math.abs(error) > 1) {
    double power = Range.clip(error * 0.01, -0.3, 0.3);
    left.setPower(-power);
    right.setPower(power);
    error = 90 - heading();
}
left.setPower(0);
right.setPower(0);`,
          notes: [[1, 1, "How many degrees are left. At the start, it's all 90."], [2, 2, "Keep going until it's within 1 degree. <code>Math.abs</code> drops the minus sign, so it works both ways."], [3, 3, "Smaller error, smaller power. <code>Range.clip</code> keeps it between -0.3 and 0.3."], [4, 5, "To turn left, the left side goes back and the right side goes forward."], [6, 6, "Measure again. Without this line, the loop would never end."]] },
      ],
      try: { field: true, setup: "robot", code: `imu.resetYaw();
double target = 45;
double error = target - heading();

while (opModeIsActive() && Math.abs(error) > 1) {
    double power = Range.clip(error * 0.01, -0.3, 0.3);
    left.setPower(-power);
    right.setPower(power);
    error = target - heading();
}
left.setPower(0);
right.setPower(0);`, task: "This turns 45° left. Make the robot turn 90° to the right.", hint: "Right is negative. Change the target on line 2 to -90.", fix: ["target = 45", "target = -90"], ok: (r) => Math.abs(r.turn + 90) < 4 },
      slips: [["The robot spins forever.", "The left and right signs are swapped, so it turns away from the target. Swap the minus sign to the other motor."], ["It stops a little early.", "The power gets too small to move the robot. Raise 0.01 a little, or add a small smallest power."], ["Turning to 180° goes crazy.", "The heading jumps from 180 to -180. Use <code>AngleUnit.normalizeDegrees(error)</code> to always take the short way."]],
      quiz: [["The robot turns left a quarter turn from 0°. What's the heading?", ["90", "-90", "180"], 0, "Left is positive, and a quarter turn is 90 degrees."],
        ["The target is 90 and the heading is 70. What's the error?", ["160", "-20", "20"], 2, "Error = target - heading = 90 - 70 = 20 degrees left to turn."],
        ["Why shrink the power near the target?", ["To save the battery", "So the robot doesn't slide past it", "Because the IMU is slow"], 1, "A heavy robot can't stop at once, so it needs to arrive slowly."]],
      recap: ["Heading: 0 at the start, left is positive.", "Error = target - heading.", "Power = error × a small number, so it slows down as it gets close."],
    },
    control: {
      after: "imu",
      goals: ["Understand a P controller, the idea behind most good robot code", "Choose a good number for kP", "Know what I and D are for"],
      parts: [
        { h: "Like stopping at a line", fig: "pcontrol", p: `<p>Imagine walking up to a line on the floor. Far away, you walk fast. As you get near it, you slow down, and you stop right on it. You're always checking how far is left.</p>
<p>That's a <b>P controller</b>. P is for <b>proportional</b>: the power goes up and down with the distance left. It works for arms, lifts, turning, and driving.</p>` },
        { h: "Two lines of math", p: `<p>Every time around the loop, measure how far is left (the <b>error</b>) and multiply it by a small number called <b>kP</b>.</p>`,
          code: `while (opModeIsActive()) {
    double error = target - arm.getCurrentPosition();
    double power = Range.clip(0.005 * error, -0.8, 0.8);
    arm.setPower(power);
}`,
          notes: [[2, 2, "How many ticks are left. If the arm is too high, this is negative, so it comes back down."], [3, 3, "kP is 0.005. At 100 ticks away, the power is 0.5. At 20 ticks away, it's 0.1."], [3, 3, "<code>Range.clip</code> stops it from ever going past 0.8."]] },
        { h: "Choosing kP", p: `<p>There's no perfect number to copy. You find it by trying, which is called <b>tuning</b>:</p>
<ol><li>Start small. The arm moves slowly and may stop short.</li><li>Double it. Try again.</li><li>When the arm starts to shake back and forth, it's too big. Go back about halfway.</li></ol>
<p>Show the target and the position with telemetry while you do this, so you can see what's happening.</p>`, tip: "Heard of <b>PID</b>? P is what you just learned. <b>D</b> calms down the shaking, and <b>I</b> pushes through the last little bit. Try P by itself first, because it's often enough." },
      ],
      try: { setup: "robot", secs: 2, code: `double target = 600;

while (opModeIsActive()) {
    double error = target - arm.getCurrentPosition();
    double power = Range.clip(0.0002 * error, -0.8, 0.8);
    arm.setPower(power);

    telemetry.addData("Target", target);
    telemetry.addData("Position", arm.getCurrentPosition());
    telemetry.update();
}`, task: "The arm gets 2 seconds, but it's too slow. Raise kP on line 5 until it gets close to 600.", hint: "Try 0.002, then 0.005.", fix: ["0.0002", "0.005"], ok: (r) => { const m = /Position : (-?\d+)/.exec(r.tel); return !!m && Math.abs(m[1] - 600) < 15; } },
      slips: [["The arm shakes back and forth.", "kP is too big. Make it smaller."], ["The arm stops just short.", "kP is too small, or gravity is pulling it down. Raise kP a little, or add a small power that holds the arm up."], ["It runs away in the wrong direction.", "The motor and encoder disagree about which way is up. Reverse the motor, or swap the order to <code>position - target</code>. Don't do both."]],
      quiz: [["kP is 0.01 and the error is 50. What's the power?", ["0.5", "5", "0.05"], 0, "0.01 × 50 = 0.5."],
        ["The arm swings past the target, back, and past it again. What should you do?", ["Raise kP", "Lower kP", "Raise the target"], 1, "It's pushing too hard for how close it is."],
        ["What happens to the power as the error gets smaller?", ["It stays the same", "It gets bigger", "It gets smaller"], 2, "Power = kP × error, so they shrink together."]],
      recap: ["Error = target - where you are.", "Power = kP × error, with a limit.", "Too small is slow. Too big shakes. Tune it by trying."],
    },
    mecanum: {
      after: "control",
      goals: ["Know how mecanum wheels move a robot sideways", "Read the four lines of mecanum math", "Understand why everything is divided at the end"],
      parts: [
        { h: "Wheels with rollers", fig: "mecanum", p: `<p><b>Mecanum wheels</b> have small rollers set at an angle around the edge. When a wheel turns, it pushes the robot a bit forward and a bit sideways. With four of them working together, some pushes cancel out and the rest add up, so the robot can drive in any direction without turning first.</p>
<p>In the picture, green arrows are wheels turning forward and orange arrows are wheels turning backward. Sliding sideways is called <b>strafing</b>.</p>` },
        { h: "Three moves, mixed", p: `<p>Each wheel's power is the three moves added up. The only difference between the wheels is the plus and minus signs, and they come straight from the picture.</p>`,
          code: `double y = -gamepad1.left_stick_y;
double x = gamepad1.left_stick_x;
double turn = gamepad1.right_stick_x;

double most = Math.max(Math.abs(y) + Math.abs(x) + Math.abs(turn), 1);

frontLeft.setPower((y + x + turn) / most);
backLeft.setPower((y - x + turn) / most);
frontRight.setPower((y - x - turn) / most);
backRight.setPower((y + x - turn) / most);`,
          notes: [[1, 3, "Forward, sideways, and turning, from the two sticks."], [5, 5, "The biggest total any wheel could get, but never less than 1."], [7, 10, "<code>y</code> is plus everywhere, because all wheels help drive forward. Look at <code>x</code>: plus on one diagonal, minus on the other."], [7, 10, "Dividing by <code>most</code> keeps the powers at 1 or less."]] },
        { h: "Why divide?", p: `<p>Say you push forward and sideways all the way. One wheel would get 1 + 1 = 2, but motors stop at 1. That wheel gets cut off and the others don't, so the robot drives at the wrong angle. Dividing them all by the same number keeps the mix right.</p>`, tip: "Check your wheels from above: the rollers should form an <b>X</b>. If they make a diamond, the robot won't turn properly." },
      ],
      try: { field: true, mecanum: true, setup: "mecanum", secs: 1.6, pads: [["Left stick right", { lx: 0.6 }], ["Left stick up", { ly: -0.6 }], ["Up and right", { lx: 0.5, ly: -0.5 }], ["Right stick right", { rx: 0.4 }]], code: `while (opModeIsActive()) {
    double y = -gamepad1.left_stick_y;
    double x = gamepad1.left_stick_x;
    double turn = gamepad1.right_stick_x;

    frontLeft.setPower(y + x + turn);
    backLeft.setPower(y + x + turn);
    frontRight.setPower(y - x - turn);
    backRight.setPower(y + x - turn);
}`, task: "Run it with the left stick pushed right. It should slide sideways, but one wheel has a wrong sign. Fix it.", hint: "Look at backLeft on line 7. On the back left wheel, x should be taken away.", fix: ["backLeft.setPower(y + x", "backLeft.setPower(y - x"], ok: (r) => r.pad.lx === 0.6 && r.right > 12 && Math.abs(r.turn) < 4 && Math.abs(r.forward) < 4 },
      slips: [["It drives fine, but turns when it should slide.", "One wheel has the wrong sign, or one motor needs reversing. Lift the robot and test the wheels one at a time."], ["Sliding sideways is slower than driving.", "That's normal for mecanum wheels. Many teams multiply <code>x</code> by 1.1 to make up for it."], ["It drifts while sliding.", "Check that the weight is balanced and all four wheels touch the floor."]],
      quiz: [["To slide right, which wheels turn forward?", ["Both left wheels", "Front left and back right", "All four"], 1, "One diagonal goes forward and the other goes back."],
        ["Why divide by the biggest total?", ["To make the robot faster", "To save power", "So every wheel stays in proportion"], 2, "Without it, one wheel gets cut off at 1 and the robot goes at the wrong angle."],
        ["Which stick value usually needs a minus sign?", ["left_stick_y", "left_stick_x", "right_stick_x"], 0, "Up on a stick is negative, so y gets flipped."]],
      recap: ["Every wheel: forward, plus or minus sideways, plus or minus turn.", "One diagonal gets + x, the other gets - x.", "Divide by the biggest total so no wheel is cut off."],
    },
    realrobot: {
      after: "motors",
      goals: ["Name the motors on your robot", "Put a program on the Control Hub", "Run it safely the first time"],
      parts: [
        { h: "Name everything first", p: `<p>Your code finds parts by name, so somebody has to give them names. On the Driver Station:</p>
<ol><li>Open the menu (three dots) and choose <b>Configure Robot</b>.</li><li>Make a new configuration, or edit the one you have.</li><li>Open the Control Hub, then <b>Motors</b>. Pick the motor type for each port and type a name.</li><li>Do the same for servos and sensors, then save it.</li></ol>
<p>Use simple names, like <code>left</code> and <code>right</code>. Write them on tape next to each port. Spelling and capital letters have to match your code exactly.</p>` },
        { h: "Put your program on the hub", p: `<p>There are two common ways, and both use Java:</p>
<ul><li><b>OnBot Java</b> runs in a web browser. Join the robot's Wi-Fi, go to <code>http://192.168.43.1:8080</code>, paste your code, and press the build button (the wrench). There's nothing to install.</li><li><b>Android Studio</b> is a full coding app for your computer. Put your file in the <code>TeamCode</code> folder, connect to the hub, and press Run. It takes longer to set up, but it catches more mistakes as you type.</li></ul>
<p>In the Code Lab's <b>Drive it</b> level, you can download your program as a <code>.java</code> file with the imports already in it.</p>` },
        { h: "The first run", p: `<p>New code can surprise you. Do these every time:</p>
<ol><li>Put the robot on blocks, so its wheels can spin without going anywhere.</li><li>Keep hands, hair, and sleeves away from it.</li><li>Have one person ready to press <b>STOP</b>.</li><li>Use low power, like 0.3, until you trust it.</li></ol>`, tip: "Drives backward? Spins? That's normal the first time. Switch which side is reversed and try again." },
      ],
      checklist: ["Write down the name of every motor, servo, and sensor", "Check the names in the code match, letter for letter", "Run it with the wheels off the ground", "Run it on the floor at low power"],
      slips: [["\"Unable to find a hardware device\"", "The name doesn't match, or the wrong configuration is active. The Driver Station shows which one is active."], ["You can't open the OnBot Java page.", "Your laptop isn't on the robot's Wi-Fi. While you're on it, you won't have internet. That's normal."], ["Your changes don't show up.", "Build it again after you save, and make sure the build says it worked."]],
      quiz: [["The configuration says \"leftDrive\". What should the code say?", ["\"leftdrive\"", "\"leftDrive\"", "\"left drive\""], 1, "Names have to match exactly, including capital letters."],
        ["What should you do the first time you run new code?", ["Drive it at full power", "Hold the robot in your hands", "Put it on blocks, with someone ready to press STOP"], 2, "Then it can't run off or hurt anyone if something's wrong."],
        ["Which one needs only a web browser?", ["OnBot Java", "Android Studio", "Neither"], 0, "OnBot Java runs on the hub, and you open it in a browser over the robot's Wi-Fi."]],
      recap: ["Configure, then code, then build.", "Names must match exactly.", "First run: wheels up, low power, finger on STOP."],
      links: [["FTC Docs: programming resources", "https://ftc-docs.firstinspires.org/en/latest/programming_resources/index.html"]],
    },
    /* ================ Coding: arms, sensors, and cameras ================ */
    servos: {
      after: "motors",
      goals: ["Know how a servo is different from a motor", "Open and close a claw", "Give a servo time to finish"],
      parts: [
        { h: "Go to a place and hold it", fig: "servo", p: `<p>A motor spins until you stop it. A <b>servo</b> is different: you tell it a <b>position</b>, and it goes there and holds on. That makes it great for claws, wrists, and little doors.</p>
<p>Positions go from <code>0.0</code> to <code>1.0</code>, one end of its range to the other. On many servos that's about half a turn or more. <code>0.5</code> is the middle.</p>` },
        { h: "Open and close", p: `<p>It's nearly the same as a motor, but you use <code>setPosition</code> and not <code>setPower</code>.</p>`,
          code: `Servo claw = hardwareMap.get(Servo.class, "claw");

claw.setPosition(1.0);
sleep(500);
claw.setPosition(0.0);
sleep(500);`,
          notes: [[1, 1, "Find the servo by its name in the configuration."], [3, 3, "Open. Your claw's numbers will be different, so test to find them."], [4, 4, "The program doesn't wait for the servo. Give it half a second to get there before doing the next thing."], [5, 6, "Close, and wait again before driving away."]] },
        { h: "Give your positions names", p: `<p>What does 0.35 mean? Nobody remembers in March. Put your positions at the top of the class with clear names. Then if you change the claw, you fix one line.</p>`,
          code: `static final double OPEN = 0.8;
static final double CLOSED = 0.35;`, notes: [[1, 2, "<code>static final</code> means this value never changes. Names in CAPITALS tell other people that. Then you can write <code>claw.setPosition(OPEN);</code>"]], tip: "Don't make a servo push against something it can't move. It keeps straining, gets hot, and can burn out. Choose a closed position that just grips." },
      ],
      try: { setup: "robot", show: "claw", code: `claw.setPosition(1.0);
sleep(500);
claw.setPosition(0.5);`, task: "This leaves the claw half closed. Make it finish fully closed, at 0.0.", hint: "Change 0.5 on line 3. The servo also needs time to get there, so add a sleep(500); at the end.", fix: ["claw.setPosition(0.5);", "claw.setPosition(0.0);\nsleep(500);"], ok: (r) => r.w.servos.claw.pos < 0.03 },
      slips: [["The robot drives off before the claw closes.", "Add a short <code>sleep</code> after <code>setPosition</code> in autonomous."], ["The servo buzzes and gets hot.", "It's trying to reach a place it can't. Change the position so it isn't pushing."], ["It moves the wrong way.", "Swap your open and closed numbers, or use <code>setDirection(Servo.Direction.REVERSE)</code>."]],
      quiz: [["What does setPosition(0.5) do?", ["Runs the servo at half speed", "Moves the servo to the middle and holds it", "Moves the servo for half a second"], 1, "A servo takes a place to go, not a speed."],
        ["Why add sleep(500) after closing the claw in autonomous?", ["The servo needs time to get there", "The battery needs a rest", "Java requires it"], 0, "The program moves on right away, but the claw is still closing."],
        ["Which part should you use for driving wheels?", ["A servo", "Either one", "A motor"], 2, "Wheels need to keep spinning, which is a motor's job."]],
      recap: ["Motors get power. Servos get a position from 0.0 to 1.0.", "Give a servo time to move.", "Name your positions, like OPEN and CLOSED."],
    },
    sensors: {
      after: "if",
      goals: ["Measure how far away a wall is", "Tell colors apart, even when the lights change", "Pick good limits by testing"],
      parts: [
        { h: "Eyes for your robot", fig: "eyes", p: `<p>Encoders tell you how far the wheels turned. But what if another robot bumps you? Sensors tell you what's <b>really around</b> the robot, so your code can fix small mistakes by itself.</p>` },
        { h: "How far away is it?", p: `<p>A <b>distance sensor</b> sends out light and times how long it takes to bounce back. Ask it in inches:</p>`,
          code: `DistanceSensor eyes = hardwareMap.get(DistanceSensor.class, "eyes");

left.setPower(0.3);
right.setPower(0.3);
while (opModeIsActive() && eyes.getDistance(DistanceUnit.INCH) > 8) {
    idle();
}
left.setPower(0);
right.setPower(0);`,
          notes: [[1, 1, "Find the sensor by name, just like a motor."], [5, 5, "Keep driving while the wall is more than 8 inches away. When nothing is in range, the sensor gives a very big number, so this still works."], [8, 9, "Close enough. Stop."]] },
        { h: "What color is it?", p: `<p>A <b>color sensor</b> gives three numbers: how much red, green, and blue it sees. Room lights change these a lot, so don't write "blue is more than 300". <b>Compare</b> the colors with each other instead.</p>`,
          code: `ColorSensor floor = hardwareMap.get(ColorSensor.class, "floor");

boolean onBlue = floor.blue() > floor.red() * 2;
telemetry.addData("On blue tape", onBlue);
telemetry.update();`,
          notes: [[3, 3, "Is there at least twice as much blue as red? This works in bright rooms and dark ones."]] },
        { h: "Find your numbers by testing", p: `<p>Don't guess. Show the sensor's numbers with telemetry, hold each thing in front of it, and write down what you see. Then choose a limit about halfway between. Test again at the event, because its lights will be different from your room's.</p>` },
      ],
      try: { field: true, setup: "robot", start: { x: 72, y: 70, h: 0 }, code: `left.setPower(0.3);
right.setPower(0.3);
while (opModeIsActive() && eyes.getDistance(DistanceUnit.INCH) > 4) {
    idle();
}
left.setPower(0);
right.setPower(0);

telemetry.addData("Wall", "%.1f in", eyes.getDistance(DistanceUnit.INCH));
telemetry.update();`, task: "It stops very close to the wall. Make it stop about 20 inches away.", hint: "Change the 4 on line 3. The robot coasts a little, so 21 works well too.", fix: ["> 4", "> 21"], ok: (r) => { const m = /Wall : ([\d.]+)/.exec(r.tel); return !!m && m[1] > 17 && m[1] < 22; } },
      slips: [["The distance is a huge number.", "Nothing is close enough to see, or the sensor is pointing at the floor or at something shiny or clear."], ["Color works in your room but not at the event.", "The lights are different. Compare colors with each other, and turn on the sensor's own light if it has one."], ["The loop is slow.", "Reading sensors takes time. Read each one once per loop, and keep the answer in a variable."]],
      quiz: [["Why use a distance sensor and not only encoders?", ["It's cheaper", "It sees the real wall, even if the robot got bumped", "Encoders don't work in autonomous"], 1, "Encoders only know how far the wheels turned."],
        ["Which check works best under different lights?", ["blue() > 300", "blue() == 300", "blue() > red() * 2"], 2, "Comparing two colors still works when everything gets brighter or darker."],
        ["How do you choose a good limit?", ["Show the numbers, test, and pick one in between", "Copy it from another team", "Use 100"], 0, "Every robot and sensor position is a little different."]],
      recap: ["<code>getDistance(DistanceUnit.INCH)</code> measures the gap.", "Compare colors with each other, not with a fixed number.", "Test with telemetry, then choose your limits."],
    },
    shooter: {
      after: "control",
      goals: ["Know why shots fall short late in a match", "Hold a wheel at a steady speed", "Wait until the wheel is ready before shooting"],
      parts: [
        { h: "Power isn't speed", p: `<p>A shooter throws with a fast spinning wheel. For every shot to go the same distance, the wheel has to spin at the same <b>speed</b> each time.</p>
<p>But <code>setPower(0.7)</code> doesn't set a speed. It's like pressing a car's gas pedal to one spot: you go slower uphill. As the battery drains, the same power spins the wheel slower, and shots fall short.</p>` },
        { h: "Ask for a speed", p: `<p><code>DcMotorEx</code> is a motor with extra features. With <code>setVelocity</code>, you ask for a speed in <b>ticks per second</b>, and the hub changes the power by itself to hold it, like cruise control.</p>`,
          code: `DcMotorEx shooter = hardwareMap.get(DcMotorEx.class, "shooter");
shooter.setMode(DcMotor.RunMode.RUN_USING_ENCODER);
shooter.setVelocity(1050);`,
          notes: [[1, 1, "The same motor, but with <code>Ex</code> for the extra features."], [2, 2, "Use the encoder to watch the speed. The motor's encoder cable has to be plugged in."], [3, 3, "Hold 1050 ticks per second."]], tip: "To turn RPM into ticks per second: RPM ÷ 60 × ticks per turn. The <a href=\"calculator.html#robot-shooter\">Shooter calculator</a> works out the speed you need for a distance." },
        { h: "Wait until it's ready", fig: "dip", p: `<p>Each shot slows the wheel down. If you feed the next ball too soon, it falls short. So check the speed first, and only feed when it's close to the target.</p>`,
          code: `double off = Math.abs(shooter.getVelocity() - 1050);
if (off < 30) {
    feeder.setPower(1);
} else {
    feeder.setPower(0);
}`, notes: [[1, 1, "How far off the speed is. <code>Math.abs</code> makes it positive, so too fast and too slow both count."], [2, 3, "Within 30? Ready. Feed the ball."], [4, 6, "Not ready. Hold the ball back."]] },
      ],
      try: { setup: "robot", secs: 2, code: `shooter.setMode(DcMotor.RunMode.RUN_USING_ENCODER);
shooter.setVelocity(1050);

while (opModeIsActive()) {
    double off = Math.abs(shooter.getVelocity() - 1050);
    boolean ready = off > 30;

    telemetry.addData("Speed", "%.0f", shooter.getVelocity());
    telemetry.addData("Ready", ready);
    telemetry.update();
}`, task: "The wheel gets up to speed, but Ready says false. Fix line 6.", hint: "The wheel is ready when it's close, so the difference should be less than 30.", fix: ["off > 30", "off < 30"], ok: (r) => /Ready : true/.test(r.tel) && /Speed : 10[2-8]\d/.test(r.tel) },
      slips: [["The first shot is good and the next ones are short.", "Wait for the wheel to get back up to speed before each shot."], ["The wheel runs at full speed no matter what.", "Check the encoder cable. Without it, the hub thinks the wheel isn't turning, so it pushes harder."], ["It never says ready.", "Your target may be faster than the motor can go, or 30 is too strict. Show the speed and see how close it gets."]],
      quiz: [["Why do shots fall short late in a match?", ["The ball gets heavier", "The battery is weaker, so the same power spins slower", "The code slows down"], 1, "That's why you set a speed and not a power."],
        ["What does setVelocity use?", ["Miles per hour", "A number from 0 to 1", "Ticks per second"], 2, "How many encoder ticks go by each second."],
        ["When should you feed the next ball?", ["When the speed is close to the target again", "Right after the last one", "Every 5 seconds"], 0, "Each shot slows the wheel, so give it time to recover."]],
      recap: ["Same speed, same shot. Power alone changes with the battery.", "<code>setVelocity</code> holds a speed in ticks per second.", "Check <code>getVelocity</code> before each shot."],
    },
    apriltags: {
      after: "sensors",
      goals: ["Know what an AprilTag tells your robot", "Read a tag's number, distance, and angle", "Use the angle to line up"],
      parts: [
        { h: "A sign the robot can read", fig: "tag", p: `<p>An <b>AprilTag</b> is a black and white square, a bit like a QR code. The field has several, each with its own number. A webcam on your robot can read a tag and work out where the robot is compared to it.</p>
<p>That gives you three useful things:</p><ul><li><b>id</b>: which tag it is</li><li><b>range</b>: how far away it is, in inches</li><li><b>bearing</b>: how many degrees to turn to face it. Left is positive, the same as the heading.</li></ul>` },
        { h: "Set up the camera", p: `<p>The FTC software does the hard part. You make two things: a <b>processor</b> that finds tags, and a <b>portal</b> that connects it to the camera.</p>`,
          code: `AprilTagProcessor tags = AprilTagProcessor.easyCreateWithDefaults();
VisionPortal portal = VisionPortal.easyCreateWithDefaults(
        hardwareMap.get(WebcamName.class, "Webcam 1"), tags);`,
          notes: [[1, 1, "The part that looks for tags."], [2, 3, "Send the webcam's picture to it. <code>\"Webcam 1\"</code> is the usual name in the configuration."]] },
        { h: "See what's there", p: `<p>Each time around the loop, ask for the list of tags it can see. The list may be empty, and that's fine.</p>`,
          code: `for (AprilTagDetection tag : tags.getDetections()) {
    if (tag.ftcPose != null) {
        telemetry.addData("Tag " + tag.id, "%.1f in, turn %.0f deg",
                tag.ftcPose.range, tag.ftcPose.bearing);
    }
}
telemetry.update();`,
          notes: [[1, 1, "For every tag in the list, do this. No tags means it's skipped."], [2, 2, "<code>null</code> means \"nothing here\". Some tags don't have a known size, so they have no position. Always check first."], [3, 4, "Show the number, the distance, and the angle."]] },
        { h: "Line up with it", p: `<p>The bearing is how far you have left to turn. That's the <b>error</b> from the feedback control lesson! Multiply it by a small number to get the turning power, and the robot faces the tag by itself.</p>`, tip: "The camera needs a clear, steady picture. Drive slowly near a tag, and try different spots for the camera early in the season." },
      ],
      try: { setup: "none", code: `double range = 38.0;
double bearing = 12.0;

double turn = Range.clip(bearing * 0.2, -0.3, 0.3);
double drive = Range.clip((range - 12) * 0.02, -0.5, 0.5);

telemetry.addData("Turn", "%.2f", turn);
telemetry.addData("Drive", "%.2f", drive);
telemetry.update();`, about: "The Code Lab's robot has no camera, so this uses made-up numbers. It works out how to drive to 12 inches from the tag.", task: "The turn is stuck at its limit, so the robot would shake. Lower the 0.2 on line 4 until the turn is under 0.2.", hint: "Try 0.01. Then 12 degrees gives 0.12.", fix: ["bearing * 0.2", "bearing * 0.01"], ok: (r) => { const m = /Turn : ([\d.]+)/.exec(r.tel); return !!m && m[1] > 0.02 && m[1] < 0.2; } },
      slips: [["The program crashes when it sees a tag.", "Check <code>tag.ftcPose != null</code> before you use it."], ["It never finds a tag.", "Check that the webcam is plugged in and in the configuration, the lens is in focus, and the whole tag is in view."], ["The distances are wrong.", "The camera may need calibrating, or the tag you printed is the wrong size. Tags have to be printed at full size."]],
      quiz: [["What does bearing tell you?", ["The tag's number", "How far away the tag is", "How many degrees to turn to face it"], 2, "Range is the distance, and id is the number."],
        ["Why check that ftcPose isn't null?", ["Some tags have no position, and using it would crash", "It makes the camera faster", "It turns the camera on"], 0, "null means there's nothing there to read."],
        ["The bearing is 10 degrees. Which way should you turn?", ["Right", "Left", "You're already lined up"], 1, "Positive is left, the same as the heading."]],
      recap: ["Tags tell you which one, how far, and what angle.", "Processor finds tags. Portal connects the camera.", "Use bearing as the error in a P controller."],
      links: [["FTC Docs: AprilTags", "https://ftc-docs.firstinspires.org/en/latest/apriltag/vision_portal/apriltag_intro/apriltag-intro.html"]],
    },

    /* ================ Coding: bigger programs ================ */
    lists: {
      after: "loops",
      goals: ["Keep many values under one name", "Go through them all with a loop", "Choose between an array and a list"],
      parts: [
        { h: "A row of boxes", fig: "array", p: `<p>A variable holds one value. An <b>array</b> holds a whole row of them under one name. You pick one by its position, and <b>positions start at 0</b>, not 1.</p>`,
          code: `double[] powers = {0.2, 0.5, 0.8, 1.0};

double first = powers[0];
double last = powers[powers.length - 1];`,
          notes: [[1, 1, "<code>double[]</code> means \"a row of doubles\"."], [3, 3, "The first one is at 0. This is 0.2."], [4, 4, "<code>length</code> is 4, but the last position is 3. So the last one is always at <code>length - 1</code>."]] },
        { h: "Go through all of them", p: `<p>A <b>for-each</b> loop visits every value in order. There are no positions to get wrong, so use it whenever you can.</p>`,
          code: `double total = 0;
for (double p : powers) {
    total += p;
}
telemetry.addData("Average", total / powers.length);
telemetry.update();`,
          notes: [[1, 1, "Start the total at 0."], [2, 2, "Read it as \"for each <code>p</code> in <code>powers</code>\"."], [3, 3, "<code>total += p</code> is short for <code>total = total + p</code>."]] },
        { h: "When you don't know how many", p: `<p>An array's size is fixed when you make it. A <b>list</b> can grow and shrink, which is handy for things like sensor readings.</p>`,
          code: `List<Double> readings = new ArrayList<>();
readings.add(11.8);
readings.add(12.1);

double newest = readings.get(readings.size() - 1);
readings.remove(0);`,
          notes: [[1, 1, "An empty list of decimals. Lists need the capital-letter types: <code>Double</code>, <code>Integer</code>, <code>String</code>."], [2, 3, "Put values on the end."], [5, 5, "Lists use <code>get( )</code> and <code>size()</code>, where arrays use <code>[ ]</code> and <code>length</code>."], [6, 6, "Take out the first one. Everything else moves up a spot."]] },
      ],
      try: { setup: "none", code: `double[] inches = {24, 12, 36, 8};

double total = 0;
for (int i = 0; i <= inches.length; i++) {
    total += inches[i];
}
telemetry.addData("Total inches", total);
telemetry.update();`, task: "This adds up the moves in an autonomous, but it crashes. Fix the loop so the total is 80.", hint: "The last position is length - 1, so i has to stay less than length. Change <= to <.", fix: ["i <= inches", "i < inches"], starts: "error", ok: (r) => /: 80\.0$/.test(r.tel) },
      slips: [["\"ArrayIndexOutOfBoundsException\"", "You asked for a position that isn't there. The last one is <code>length - 1</code>."], ["<code>List&lt;double&gt;</code> doesn't work.", "Lists need a capital letter: <code>List&lt;Double&gt;</code>."], ["Mixing up <code>length</code> and <code>size()</code>.", "Arrays: <code>powers.length</code>, no ( ). Lists: <code>readings.size()</code>, with ( )."]],
      quiz: [["int[] a = {5, 6, 7}. What is a[1]?", ["5", "6", "7"], 1, "Positions start at 0, so a[0] is 5 and a[1] is 6."],
        ["An array has 10 values. What's the last position?", ["9", "10", "11"], 0, "It goes from 0 to 9."],
        ["You want to save every sensor reading in a match. What fits best?", ["One variable", "An array of 3", "A list"], 2, "You don't know how many there will be, and a list can grow."]],
      recap: ["Positions start at 0. The last is <code>length - 1</code>.", "<code>for (double p : powers)</code> visits them all.", "Fixed size: array. Growing: list."],
    },
    states: {
      after: "loops",
      goals: ["Do two things at the same time", "Break a job into named steps", "Use enum and switch"],
      parts: [
        { h: "The trouble with waiting", p: `<p>Say the driver presses A to raise the lift, and your code waits with <code>sleep</code> until it's up. For that whole time, the robot can't drive. The drivers will not be happy.</p>
<p>A <b>state machine</b> fixes this. It remembers <b>which step it's on</b>. Each time around the loop, it takes a quick look, does a tiny bit, and moves on. It's like cooking dinner: you don't stare at the pot until it boils. You check it now and then while you chop.</p>` },
        { h: "Name the steps", fig: "states", p: `<p>First, list the steps. An <code>enum</code> is a set of names you make up. Then keep a variable that says which one you're on.</p>`,
          code: `enum Lift { DOWN, RAISING, UP }
Lift lift = Lift.DOWN;`, notes: [[1, 1, "Three possible steps, and no others. Put this in your class, outside <code>runOpMode()</code>."], [2, 2, "Begin at DOWN."]] },
        { h: "Do the right step", p: `<p>A <code>switch</code> jumps to the code for the current step. This goes inside your main loop, next to your driving code.</p>`,
          code: `switch (lift) {
    case DOWN:
        if (gamepad1.a) {
            arm.setPower(0.6);
            lift = Lift.RAISING;
        }
        break;
    case RAISING:
        if (arm.getCurrentPosition() > 1100) {
            arm.setPower(0.05);
            lift = Lift.UP;
        }
        break;
    case UP:
        break;
}`,
          notes: [[1, 1, "Look at which step we're on."], [2, 6, "DOWN: wait for the A button. When it's pressed, start the motor and move to the next step."], [7, 7, "<code>break</code> means \"done, leave the switch\". Without it, Java keeps going into the next case."], [8, 12, "RAISING: is it high enough yet? If not, do nothing and check again next time. There's no waiting."], [10, 10, "Just enough power to hold it up."], [14, 15, "UP: nothing to do."]], tip: "Before you write any code, draw the steps on paper as boxes, with an arrow for each change. If you can draw it, you can code it." },
      ],
      try: { full: true, secs: 3, setup: "robot", code: `@Autonomous(name = "States")
public class States extends LinearOpMode {
    enum Lift { DOWN, RAISING, UP }

    @Override
    public void runOpMode() {
        DcMotor arm = hardwareMap.get(DcMotor.class, "arm");
        Lift lift = Lift.DOWN;
        waitForStart();

        while (opModeIsActive()) {
            switch (lift) {
                case DOWN:
                    arm.setPower(0.6);
                    lift = Lift.RAISING;
                    break;
                case RAISING:
                    if (arm.getCurrentPosition() > 1100) {
                        arm.setPower(0);
                    }
                    break;
                case UP:
                    break;
            }
            telemetry.addData("Step", lift);
            telemetry.addData("Arm", arm.getCurrentPosition());
            telemetry.update();
        }
    }
}`, task: "The arm stops at the top, but the step still says RAISING. Make it change to UP.", hint: "After arm.setPower(0); add lift = Lift.UP;", fix: ["arm.setPower(0);", "arm.setPower(0);\n                        lift = Lift.UP;"], ok: (r) => /Step : UP/.test(r.tel) },
      slips: [["Two steps happen at once.", "A case is missing its <code>break</code>."], ["It gets stuck on one step.", "Nothing changes the variable, or its check is never true. Show the step and the numbers with telemetry."], ["There's a <code>sleep</code> or a <code>while</code> inside a case.", "That brings back the waiting. Use an <code>if</code>, and let the main loop do the repeating."]],
      quiz: [["Why use a state machine and not sleep()?", ["It uses less battery", "It's always shorter", "The robot can do other things at the same time"], 2, "The loop keeps running, so driving still works while the lift moves."],
        ["What does break do at the end of a case?", ["Stops the robot", "Leaves the switch", "Ends the program"], 1, "Without it, the next case runs too."],
        ["What is an enum?", ["A list of names you make up", "A kind of motor", "A type of loop"], 0, "Like DOWN, RAISING, and UP."]],
      recap: ["Remember which step you're on, and check it each loop.", "<code>enum</code> names the steps. <code>switch</code> picks the code.", "Every case ends with <code>break</code>."],
    },
    classes: {
      after: "methods",
      goals: ["Know the difference between a class and an object", "Write a small class for one part of the robot", "Share robot code between all your programs"],
      parts: [
        { h: "A plan and the real thing", fig: "classes", p: `<p>A <b>class</b> is a plan, like the drawing for a house. An <b>object</b> is a real house built from it. From one plan, you can build many, and each one has its own front door.</p>
<p>In code, a class keeps some variables and the methods that use them together in one place. You've been writing one already: every OpMode is a class.</p>` },
        { h: "Write one", p: `<p>Here's a class for a lift. It knows its motor, and it knows how to go up and stop.</p>`,
          code: `public class Lift {
    static final int TOP = 2400;
    final DcMotor motor;

    public Lift(HardwareMap hardwareMap) {
        motor = hardwareMap.get(DcMotor.class, "lift");
    }

    public void up() { motor.setPower(0.6); }
    public void stop() { motor.setPower(0); }
    public boolean atTop() {
        return motor.getCurrentPosition() >= TOP;
    }
}`,
          notes: [[2, 2, "<code>static final</code>: one value that everybody shares and that never changes."], [3, 3, "Each Lift object has its own motor."], [5, 7, "The <b>constructor</b>. It has the same name as the class, and it runs once, when you make a Lift. This is where it gets set up."], [9, 13, "What a Lift can do. These are methods, just like before."]] },
        { h: "Use it", p: `<p><code>new</code> builds an object from the plan. After that, use a dot to ask it to do things.</p>`,
          code: `Lift lift = new Lift(hardwareMap);

lift.up();
while (opModeIsActive() && !lift.atTop()) {
    idle();
}
lift.stop();`, notes: [[1, 1, "Build a Lift. This runs the constructor."], [3, 7, "Reads almost like English. The details are hidden inside the class."]] },
        { h: "Why teams love this", p: `<p>Many teams put the <b>whole robot</b> in one class. Then every autonomous and TeleOp uses the same one. If a motor gets a new name, you change one line, not eight programs.</p>`, tip: "If a value you pass in has the same name as the object's own variable, write <code>this.speed = speed;</code>. <code>this</code> means \"the one that belongs to me\"." },
      ],
      try: { full: true, field: true, code: `class Drive {
    DcMotor left, right;

    Drive(HardwareMap hardwareMap) {
        left = hardwareMap.get(DcMotor.class, "left");
        right = hardwareMap.get(DcMotor.class, "right");
        right.setDirection(DcMotor.Direction.REVERSE);
    }

    void forward(double power) {
        left.setPower(power);
        right.setPower(power);
    }

    void stop() {
        forward(0);
    }
}

@Autonomous(name = "Classes")
public class Classes extends LinearOpMode {
    @Override
    public void runOpMode() {
        Drive drive = new Drive(hardwareMap);
        waitForStart();

        drive.forward(0.5);
        sleep(1000);
        drive.stop();
        sleep(300);
    }
}`, task: "Run it. Then add a turnRight(double power) method to Drive, and use it so the robot ends up facing right.", hint: "In turnRight, set left to power and right to -power. At the end of runOpMode, call drive.turnRight(0.3); then sleep(500); then drive.stop();", fix: [["    void stop() {", "    void turnRight(double power) {\n        left.setPower(power);\n        right.setPower(-power);\n    }\n\n    void stop() {"], ["sleep(300);", "sleep(300);\n        drive.turnRight(0.3);\n        sleep(500);\n        drive.stop();"]], ok: (r) => r.forward > 15 && r.turn < -15 },
      slips: [["\"NullPointerException\" when you use the object.", "You named the variable but never built it. You need <code>new Lift(hardwareMap)</code>."], ["The object's value stays 0.", "In the constructor, <code>kP = kP;</code> does nothing. Write <code>this.kP = kP;</code>"], ["Two objects share a value when they shouldn't.", "It's marked <code>static</code>, so there's only one for all of them. Take <code>static</code> off."]],
      quiz: [["What does new Lift(hardwareMap) do?", ["Writes a new class", "Builds a Lift object and runs its constructor", "Raises the lift"], 1, "The class is the plan. new builds a real one from it."],
        ["What is a constructor's name?", ["Always setup", "Anything you like", "The same as the class"], 2, "class Lift has a constructor called Lift."],
        ["Why put the whole robot in one class?", ["Every program can share it, so changes happen once", "It makes the robot faster", "FTC rules say so"], 0, "Change a motor's name in one place, and every program is fixed."]],
      recap: ["A class is the plan. An object is one built from it.", "The constructor sets it up, and runs once.", "One robot class for all your programs saves a lot of fixing."],
    },
    odometry: {
      after: "imu",
      goals: ["Know what odometry means", "Turn small moves into a position on the field", "Know which tools teams use for this"],
      parts: [
        { h: "Where am I?", p: `<p>Close your eyes and take three steps forward, then turn right and take two more. You have a good idea of where you are, because you kept track of each step. <b>Odometry</b> is the same thing for a robot.</p>
<p>It keeps two numbers: <b>x</b>, how far sideways, and <b>y</b>, how far forward. Many times a second, it asks: <i>how far did I just move, and which way was I facing?</i></p>` },
        { h: "Splitting a step", fig: "odo", p: `<p>If the robot faces straight ahead, a step only changes y. If it faces fully sideways, a step only changes x. In between, it's some of each. <b>Cosine</b> gives the forward part, and <b>sine</b> gives the sideways part.</p>
<p>One catch: Java's <code>Math.sin</code> and <code>Math.cos</code> want angles in <b>radians</b>, not degrees. <code>Math.toRadians</code> changes them for you.</p>` },
        { h: "The code", p: `<p>Start at 0, 0, and add up every small step.</p>`,
          code: `double x = 0, y = 0;
int last = left.getCurrentPosition();

while (opModeIsActive()) {
    int now = left.getCurrentPosition();
    double step = (now - last) / 45.3;
    last = now;

    double h = Math.toRadians(heading());
    x -= step * Math.sin(h);
    y += step * Math.cos(h);
}`,
          notes: [[2, 2, "Remember where the encoder was."], [5, 7, "How far it moved since last time, in inches. Then save the new spot for next time."], [9, 9, "Which way we're facing, in radians."], [10, 10, "The sideways part. Left is a positive heading, but left on the field makes x smaller, so take it away."], [11, 11, "The forward part."]] },
        { h: "What good teams use", p: `<p>Drive wheels can slip, and then the count is wrong. So many teams add small wheels that spin freely and only measure, called <b>dead wheels</b>. A small computer, like goBILDA's Pinpoint, can do the math for you.</p>
<p>Once your robot knows where it is, libraries like <b>Road Runner</b> and <b>Pedro Pathing</b> can drive smooth curves from place to place.</p>`, tip: "Small mistakes add up over 30 seconds. Good robots fix their position when they can, by touching a wall or reading an AprilTag." },
      ],
      try: { field: true, setup: "robot", secs: 1.6, code: `double x = 0, y = 0;
int last = left.getCurrentPosition();
left.setPower(-0.2);
right.setPower(0.2);
sleep(300);
left.setPower(0.5);
right.setPower(0.5);

while (opModeIsActive()) {
    int now = left.getCurrentPosition();
    double step = (now - last) / 45.3;
    last = now;

    double h = heading();
    x -= step * Math.sin(h);
    y += step * Math.cos(h);

    telemetry.addData("Robot thinks", "%.0f, %.0f", x, y);
    telemetry.update();
}`, about: "The robot turns a little left, then drives.", task: "It thinks it's in the wrong place, because the heading is in degrees. Fix line 14, then compare it with where the robot really went.", hint: "Wrap it: Math.toRadians(heading()).", fix: ["double h = heading();", "double h = Math.toRadians(heading());"], ok: (r) => { const m = /thinks : (-?\d+), (-?\d+)/.exec(r.tel); return !!m && Math.abs(m[1] - r.right) < 4 && Math.abs(m[2] - r.forward) < 4; } },
      slips: [["The position is nonsense as soon as the robot turns.", "You forgot <code>Math.toRadians</code>."], ["It's right at first, then drifts away.", "Wheels are slipping, or the loop is slow. Try dead wheels, and avoid <code>sleep</code> while tracking."], ["Turning in place changes the position.", "This simple version only watches the left wheel, which moves when you turn. Use the average of the left and right wheels."]],
      quiz: [["The robot faces straight ahead and drives 10 inches. What changes?", ["Only x", "Only y", "Both"], 1, "Straight ahead is all y."],
        ["Why use Math.toRadians?", ["Math.sin and Math.cos expect radians", "The IMU only works in radians", "Radians are more exact"], 0, "The IMU can give degrees, but Java's sin and cos want radians."],
        ["What's good about dead wheels?", ["They make the robot faster", "They hold the robot still", "They only measure, so they don't slip much"], 2, "Drive wheels push hard and can slip. Dead wheels just roll along."]],
      recap: ["Every loop: how far, and which way? Add it up.", "Forward is cos, sideways is sin, and both need radians.", "Fix your position with walls or AprilTags when you can."],
      links: [["Game Manual 0: odometry", "https://gm0.org/en/latest/docs/software/concepts/odometry.html"]],
    },

    /* ================ CAD ================ */
    "cad-why": {
      goals: ["Know what CAD is for", "Get a free Onshape account", "Look around a robot model"],
      parts: [
        { h: "Build it on screen first", p: `<p><b>CAD</b> stands for computer-aided design. You build the whole robot on a computer before you cut a single piece of metal. Think of it as LEGO with unlimited pieces and an undo button.</p>
<p>It saves you from the three most common surprises: a part that doesn't fit, a motor with no room, and a robot that's too big for the size limit. On screen, fixing those takes a minute. On the real robot, it can take a week.</p>` },
        { h: "Which program?", p: `<p>Many FTC teams use <b>Onshape</b>. It runs in a web browser, even on a Chromebook, and it saves by itself. The whole team can work on the same robot at the same time, like a shared document. Students and teachers can use it free with an education account.</p>
<p>Fusion and SolidWorks are good too. Use whatever your team already uses, because sharing matters more than the brand.</p>` },
        { h: "Find your way around", p: `<p>Before you draw anything, get used to moving the view in Onshape:</p><ul><li><b>Turn it:</b> hold the right mouse button and move</li><li><b>Slide it:</b> hold the middle button, or Ctrl and the right button</li><li><b>Zoom:</b> use the scroll wheel</li><li><b>Fit it on screen:</b> press F</li></ul><p>Open your team's robot and look at it from every side. Click a part to see its name in the list.</p>`, tip: "A mouse with a scroll wheel makes CAD much easier than a laptop's touchpad." },
      ],
      checklist: ["Create a free Onshape education account", "Ask a CAD lead to share the team's robot document with you", "Open it and turn the robot around with the right mouse button", "Find one motor and read its name in the parts list"],
      slips: [["You can't edit the team's robot.", "You have view-only access. Ask the owner to let you edit, or make your own copy to practice on."], ["You lost the model off the screen.", "Press F to fit everything back in view."]],
      quiz: [["What's the biggest reason to design in CAD first?", ["It looks nice", "Judges require it", "You find problems before you build"], 2, "A mistake on screen costs a minute, not a week."],
        ["What do you need to use Onshape?", ["A web browser", "A powerful gaming computer", "A 3D printer"], 0, "It runs online, even on a Chromebook."],
        ["Two teammates want to work on the robot at once. Can they?", ["No, only one at a time", "Yes, in the same document", "Only on the same computer"], 1, "Onshape works like a shared online document."]],
      recap: ["CAD finds problems while they're still cheap to fix.", "Onshape is free for students and runs in a browser.", "Right mouse to turn, scroll to zoom, F to fit."],
      links: [["Onshape for education (free accounts)", "https://www.onshape.com/en/education"], ["Onshape for robotics teams", "https://www.onshape.com/en/education/robotics"], ["Game Manual 0: CAD", "https://gm0.org/en/latest/docs/design-skills/cad.html"]],
    },
    "cad-sketch": {
      after: "cad-why",
      goals: ["Turn a flat drawing into a solid part", "Use dimensions and constraints", "Know what a fully defined sketch is"],
      parts: [
        { h: "Draw flat, then pull it up", fig: "sketch", p: `<p>Almost every part starts the same way. You draw a flat shape, called a <b>sketch</b>. Then you <b>extrude</b> it, which means pulling it up into a solid, like squeezing dough through a cookie cutter. Last, you add details, like a <b>fillet</b>, which rounds off an edge.</p>` },
        { h: "Make your first bracket", p: `<ol><li>In a new document, click <b>Sketch</b> and pick the <b>Top</b> plane. A plane is a flat surface to draw on.</li><li>Choose the rectangle tool and draw one, any size.</li><li>Choose <b>Dimension</b>, click one side, and type 2 in. Click the next side and type 1 in.</li><li>Draw two circles inside. Give each a 4.3 mm dimension, so a 4 mm screw fits through.</li><li>Click the green check mark to finish the sketch.</li><li>Click <b>Extrude</b>, pick the area between the rectangle and the circles, and type 0.25 in.</li><li>Click <b>Fillet</b>, pick the four corner edges, and type 0.1 in.</li></ol><p>That's a real part you could print and bolt on.</p>` },
        { h: "Pin everything down", p: `<p><b>Dimensions</b> are sizes. <b>Constraints</b> are rules, like "these two lines are the same length" or "this hole is on the center line".</p>
<p>In Onshape, lines that can still move are <b>blue</b>. When the sketch is pinned down completely, they turn <b>black</b>, and it's called <b>fully defined</b>. Always aim for black. Then if you change one number later, the rest of the part follows and nothing slides out of place.</p>`, tip: "Screw holes need a little room. An M4 screw is 4 mm wide, so a hole of about 4.3 mm lets it slide through easily." },
      ],
      checklist: ["Sketch a rectangle and dimension it 2 in × 1 in", "Add two 4.3 mm holes and make the sketch fully defined (black)", "Extrude it 0.25 in", "Round the corners with a fillet", "Go back, change 2 in to 3 in, and watch the part update"],
      slips: [["Extrude won't work.", "The shape isn't closed. Zoom in on the corners and look for a small gap."], ["Lines jump around when you drag something.", "The sketch isn't fully defined. Add dimensions or constraints until it turns black."], ["Lines turn red.", "Two rules disagree with each other. Undo the last one you added."]],
      quiz: [["What does extrude do?", ["Rounds an edge", "Pulls a flat sketch into a solid", "Cuts a hole"], 1, "Sketch first, then extrude."],
        ["Lines in your Onshape sketch are blue. What does that mean?", ["They can still move", "They're finished", "They're broken"], 0, "Blue means not fully defined yet. Black means pinned down."],
        ["Why add constraints?", ["To make the part lighter", "To change its color", "So the part stays correct when you change a size"], 2, "Rules like \"centered\" keep working after you change a number."]],
      recap: ["Sketch, extrude, add details.", "Dimensions are sizes, and constraints are rules.", "Blue can move. Black is done."],
      links: [["Onshape Learning Center: free courses", "https://learn.onshape.com/courses"], ["Onshape Fundamentals: CAD (free course)", "https://learn.onshape.com/learn/course/fundamentals-cad"], ["Game Manual 0: CAD tutorials", "https://gm0.org/en/latest/docs/design-skills/cad-tutorials.html"]],
    },
    "cad-assembly": {
      after: "cad-sketch",
      goals: ["Put parts together in an assembly", "Make things move with mates", "Use ready-made models of parts you buy"],
      parts: [
        { h: "Two kinds of tabs", p: `<p>In Onshape, a <b>Part Studio</b> is where you make parts. An <b>Assembly</b> is where you put them together, like a workbench. Your robot will have many Part Studios and one big Assembly.</p>` },
        { h: "Mates hold parts together", p: `<p>In an assembly, parts float around until you connect them with a <b>mate</b>. A mate says how two parts are joined, and how they're allowed to move:</p>
<ul><li><b>Fastened:</b> stuck together, like two bolted pieces</li><li><b>Revolute:</b> spins around one point, like a wheel or an arm</li><li><b>Slider:</b> slides along a line, like a lift</li></ul>
<p>To add one, choose the mate type, click a point on the first part, then a point on the second. The middle of a hole is usually a good point.</p>` },
        { h: "Don't draw what you can buy", p: `<p>Someone has already modeled the motors, channels, gears, and wheels you use. The free FTC parts library for Onshape has goBILDA, REV, and other common parts, all at the right size. Drop them in, and your screen matches your real robot, right down to the hole spacing.</p>` },
        { h: "Check for crashes", p: `<p>Drag your arm or lift through its whole range. Does it hit anything? Is there room for a wrench? Can a hand reach the battery? These are free to fix now.</p>`, tip: "Make a small assembly for each mechanism, like the intake or the lift. Then put those in the main robot. It's faster to load and easier to share the work." },
      ],
      checklist: ["Insert a motor and a channel from the parts library", "Fasten the motor to the channel with a mate", "Add a wheel with a revolute mate and spin it", "Drag a moving part and check that it doesn't hit anything"],
      slips: [["The whole robot moves when you drag one part.", "Nothing is holding it in place. Right-click the main frame and choose <b>Fix</b>."], ["A part won't move at all.", "It has a fastened mate where it needs a revolute or a slider."], ["The assembly is very slow.", "Too many small screws. Leave most of them out, or put them in smaller assemblies."]],
      quiz: [["Which mate should a wheel have?", ["Fastened", "Slider", "Revolute"], 2, "Revolute lets it spin around its center."],
        ["You need a goBILDA motor in your model. What should you do?", ["Insert it from the FTC parts library", "Measure one and draw it", "Leave a box-shaped gap"], 0, "It's already modeled at the right size."],
        ["Where do you put parts together?", ["In a Part Studio", "In an Assembly", "In a Sketch"], 1, "Part Studio to make parts, Assembly to join them."]],
      recap: ["Part Studio makes parts. Assembly joins them.", "Fastened is stuck, revolute spins, slider slides.", "Use the parts library, and test the movement."],
      links: [["FTC parts library for Onshape", "https://ftconshape.com/introduction-to-the-ftc-parts-library/"], ["Game Manual 0: CAD", "https://gm0.org/en/latest/docs/design-skills/cad.html"]],
    },
    "cad-print": {
      after: "cad-sketch",
      goals: ["Choose the strongest way to lay a part down", "Make holes that really fit", "Go from Onshape to a finished print"],
      parts: [
        { h: "Prints are made of layers", fig: "layers", p: `<p>A 3D printer draws your part one thin layer at a time, like a stack of paper. The part is strong along the layers, but it can split <b>between</b> them. So lay it down with the layers running along the part, not across it.</p>` },
        { h: "Leave a little space", p: `<p>Printed holes come out slightly too small. If a shaft is 8 mm, an 8 mm hole won't fit. This extra room is called <b>clearance</b>. Good starting points:</p>
<ul><li><b>Tight fit</b> (pushed in once): add about 0.1 to 0.2 mm</li><li><b>Loose fit</b> (slides or spins): add about 0.3 to 0.5 mm</li></ul>
<p>Every printer is a bit different. Print a small test piece with a few hole sizes, see which one fits, and write the number down for the team.</p>` },
        { h: "Make it easy to print", p: `<ul><li><b>Give it a flat bottom</b>, so it sticks to the bed.</li><li><b>Avoid steep overhangs.</b> The printer can't draw in mid-air. Slopes up to about 45° are fine. Steeper ones need <b>supports</b>, which you have to pick off afterward.</li><li><b>Add walls, not just infill.</b> The outside walls carry most of the load. Going from 2 walls to 4 usually helps more than filling the inside.</li></ul>` },
        { h: "From screen to part", p: `<ol><li>In Onshape, right-click the part and choose <b>Export</b>. Pick STL or 3MF.</li><li>Open the file in a <b>slicer</b>, the program that turns it into layers.</li><li>Turn the part so it lies the strong way, on its flat side.</li><li>Check the print time and the preview, layer by layer.</li><li>Print, test the fit, fix the CAD, and print again.</li></ol><p>Printing something two or three times is normal, even for experts.</p>`, tip: "PLA is easy to print and fine for most parts. PETG bends before it breaks, so it's better for parts that take hits." },
      ],
      checklist: ["Choose which way a part should lie, and explain why", "Print a test piece with a few hole sizes", "Export a part and slice it", "Look through the layers in the preview"],
      slips: [["The part snaps in a clean, flat line.", "It split between layers. Turn it so the force runs along the layers."], ["The shaft doesn't fit.", "Add more clearance, about 0.2 mm at a time."], ["The corners lift off the bed.", "Clean the bed, and add a <b>brim</b> (a thin edge around the bottom) in the slicer."]],
      quiz: [["Where is a 3D print weakest?", ["Along the layers", "Between the layers", "At the bottom"], 1, "Layers can peel apart, like a stack of paper."],
        ["You want an 8 mm shaft to spin freely. How big should the hole be?", ["About 8.4 mm", "Exactly 8 mm", "7.8 mm"], 0, "Printed holes come out small, so leave some room."],
        ["What usually makes a part stronger?", ["A brighter color", "Printing it faster", "More walls"], 2, "The walls carry most of the load."]],
      recap: ["Layers should run along the force.", "Add clearance to holes, and test your printer.", "Flat bottom, gentle slopes, more walls."],
      links: [["Game Manual 0: CAD tutorials", "https://gm0.org/en/latest/docs/design-skills/cad-tutorials.html"]],
    },
    "cad-portfolio": {
      after: "cad-assembly",
      goals: ["Save the story of a design as you go", "Explain why you changed something", "Make pictures that judges understand quickly"],
      parts: [
        { h: "Judges like the messy middle", p: `<p>A picture of a perfect robot tells judges very little. They want to know <b>how you got there</b>: what you tried, what broke, and what you learned. The version that failed is often the best part of the story.</p>` },
        { h: "Save it while it happens", p: `<p>Nobody remembers in February what the intake looked like in October. So:</p>
<ul><li><b>Name a version</b> in Onshape each time you finish a change. It keeps that moment forever, and you can go back to it.</li><li><b>Take a screenshot</b> from the same angle every time, so the changes are easy to compare.</li><li><b>Name your parts clearly</b>, like <i>intake-roller-v3</i> and not <i>Part 27</i>.</li></ul>` },
        { h: "Tell it in four lines", p: `<p>For each big change, write four short sentences. Here's a made-up example:</p>
<ul><li><b>Problem:</b> "The intake dropped 4 out of 10 pieces."</li><li><b>Idea:</b> "We thought softer rollers would grip better."</li><li><b>Test:</b> "We tried three materials, 20 times each."</li><li><b>Result:</b> "Silicone picked up 19 of 20, so we switched."</li></ul>
<p>Real numbers make it much stronger than "it works better now". Only use numbers you really measured.</p>`, tip: "Put arrows and a few words right on the picture. Judges read many portfolios, so make yours easy to understand in ten seconds." },
      ],
      checklist: ["Make a named version after your next design change", "Take a before and an after picture from the same angle", "Write the four lines: problem, idea, test, result"],
      slips: [["The portfolio only shows the finished robot.", "Add at least one design that didn't work, and what it taught you."], ["\"We made it better.\"", "Better how? Add a number: faster by 2 seconds, or 5 fewer drops out of 20."]],
      quiz: [["What do judges most want to see?", ["Only the final robot", "How the design changed, and why", "As many pictures as possible"], 1, "The process shows what you learned."],
        ["Which sentence is strongest?", ["\"It picked up 19 of 20 after we changed the rollers.\"", "\"The new intake is much better.\"", "\"We worked really hard on it.\""], 0, "It has a real number and says what changed."],
        ["When should you save pictures of your designs?", ["The night before the event", "Only when it's finished", "Each time you finish a change"], 2, "It's nearly impossible to remember months later."]],
      recap: ["Show the change, not just the ending.", "Name versions, and take matching pictures.", "Problem, idea, test, result."],
      links: [["Game Manual 0: the engineering portfolio", "https://gm0.org/en/latest/docs/awards/portfolio.html"]],
    },

    /* ================ Outreach ================ */
    "out-why": {
      goals: ["Know what counts as outreach", "Explain why it matters", "Choose a first idea that fits your team"],
      parts: [
        { h: "Sharing what you do", p: `<p><b>Outreach</b> means sharing robotics and STEM with people outside your team. (STEM is science, technology, engineering, and math.) Some examples:</p>
<ul><li>Driving your robot at a library, school, or fair</li><li>Helping a younger team with their first robot</li><li>Teaching a short class, like building something from cardboard</li><li>Showing local businesses what students can do</li></ul>` },
        { h: "Why teams do it", p: `<p>Sharing is one of the main ideas behind <i>FIRST</i>. It helps in both directions:</p>
<ul><li><b>For them:</b> a kid who drives a robot for one minute may join a team next year.</li><li><b>For you:</b> you get better at explaining things, and you meet people who might help your team.</li><li><b>For awards:</b> judges look at what a team does outside its own workshop, and several awards depend on it.</li></ul>` },
        { h: "Start small", p: `<p>You don't need a huge event. A good first one is close by, short, and with people you know. Ask yourselves:</p>
<ol><li>Who already knows someone on our team? A teacher, a librarian, a scout leader?</li><li>What do they need? Maybe a library wants something for kids to do on a Saturday.</li><li>What can we do well in one hour?</li></ol>`, tip: "One event done well, then done again, beats five rushed ones. Going back to the same place builds real friendships." },
      ],
      checklist: ["List three places nearby that might like a robot demo", "Ask the team who knows someone there", "Pick one, and choose who will contact them"],
      slips: [["Planning only for the award.", "People can tell. Start with what would really help them, and the award story takes care of itself."], ["Everyone thinks somebody else is sending the email.", "Give every job one name and one date."]],
      quiz: [["Which one is outreach?", ["Fixing your own robot", "Practicing for a match", "Showing your robot at a library"], 2, "Outreach is with people outside your team."],
        ["What's a good first event?", ["A small one, close by, with people you know", "The biggest fair in the state", "One in every town"], 0, "Do one well, then grow."],
        ["Who gets something out of outreach?", ["Only the visitors", "The visitors and your team", "Only the judges"], 1, "They learn something new, and you get better at explaining your work."]],
      recap: ["Outreach is sharing STEM outside your team.", "It helps the people you meet, and it helps you.", "Start small, do it well, and go back."],
      links: [["Game Manual 0: outreach basics", "https://gm0.org/en/latest/docs/being-a-team/outreach-basics.html"], ["Game Manual 0: FTC award types", "https://gm0.org/en/latest/docs/awards/award-types.html"]],
    },
    "out-demo": {
      after: "out-why",
      goals: ["Plan a demo from start to finish", "Give everyone a job", "Be ready when something breaks"],
      parts: [
        { h: "Ask the host", p: `<p>Most demo problems come from things nobody asked about. A week or more ahead, send one message with every question:</p>
<ul><li>What day, and what time can we come in to set up?</li><li>Where exactly, and who do we look for when we get there?</li><li>How much floor space is there? Is it carpet, tile, or grass?</li><li>Is there a power outlet for our chargers?</li><li>About how many people, and how old are they?</li></ul>` },
        { h: "Set up the space", fig: "demo", p: `<p>Mark a driving area with tape. A square about 10 feet on each side works well. Keep the crowd on one or two sides, so your drivers can see everyone. Put the table with handouts near the entrance, away from the robot.</p>` },
        { h: "Everyone has a job", p: `<ul><li><b>Driver:</b> watches the robot, not the crowd</li><li><b>Talker:</b> explains what's happening and answers questions</li><li><b>Safety:</b> watches the tape line and says "stop" when needed</li><li><b>Greeter:</b> welcomes people and gives out handouts</li></ul><p>Swap every 20 to 30 minutes. Everybody gets tired, and everybody should learn each job.</p>` },
        { h: "A plan for one hour", p: `<ul><li><b>45 minutes before:</b> arrive, tape the area, test the robot</li><li><b>0:00</b> Say hello, and give your 30-second explanation</li><li><b>0:05</b> Show the robot's best trick</li><li><b>0:15</b> Let visitors try driving, one at a time</li><li><b>0:50</b> Say thank you, and tell people how to join or follow the team</li><li><b>After:</b> clean up, thank the host, and write it in your log</li></ul>`, tip: "Robots break at demos. Bring something that always works, like a video, a spare part to pass around, or a small challenge for kids." },
      ],
      checklist: ["Confirm the date, time, and a contact person", "Check there's space to drive and an outlet", "Charge every battery the night before", "Pack the controller, Driver Station, tools, and tape", "Bring handouts with the team's website and email", "Ask before taking photos of anyone, especially kids"],
      slips: [["The robot won't connect.", "Arrive early enough to fix it. Test everything in the same room before people come in."], ["Kids get bored.", "Talk less and let them drive sooner. One minute of driving beats ten minutes of explaining."], ["The batteries run out.", "Bring all of them, plus the charger, and mark the used ones."]],
      quiz: [["Who should watch the tape line?", ["The driver", "Nobody, the tape is enough", "One person with only that job"], 2, "The driver is busy watching the robot."],
        ["What should you do before you agree to a demo?", ["Ask about space, power, and the crowd", "Buy a new robot", "Print 500 handouts"], 0, "Most problems come from things nobody asked."],
        ["What's a good backup if the robot breaks?", ["Go home early", "A video, or parts people can hold", "Keep restarting it for an hour"], 1, "You can still have a great demo without a working robot."]],
      recap: ["Ask the host everything in one message.", "Tape an area, and give everyone a job.", "Bring a backup for when the robot breaks."],
    },
    "out-pitch": {
      after: "out-why",
      goals: ["Explain your team in 30 seconds", "Change what you say for kids, parents, and businesses", "Answer common questions"],
      parts: [
        { h: "Thirty seconds", p: `<p>People decide quickly if they want to hear more. Have a short version ready that anyone can say. It answers four questions:</p>
<ol><li><b>Who are you?</b> "We're Steel Surge, a student robotics team."</li><li><b>What do you do?</b> "Every year there's a new game, and we design, build, and code a robot to play it."</li><li><b>Why is it cool?</b> "For the first 30 seconds, it drives all by itself."</li><li><b>What's next?</b> "Would you like to try driving it?"</li></ol>
<p>That last question matters most. It turns a speech into a conversation.</p>` },
        { h: "Who are you talking to?", p: `<ul><li><b>Kids</b> want to drive. Say one sentence and hand them the controller.</li><li><b>Parents</b> want to know how their kid can join, how much time it takes, and what they'd learn.</li><li><b>Teachers</b> want to know how it fits with school, and if you can visit.</li><li><b>Businesses</b> want to know what students learn and how their help would be used. Be specific: "This would pay for our wheels."</li></ul>` },
        { h: "Use everyday words", p: `<p>Words you use every day may mean nothing to visitors. Swap them:</p>
<ul><li>"Autonomous" becomes "it drives by itself"</li><li>"Odometry" becomes "it keeps track of where it is"</li><li>"Mecanum" becomes "it can slide sideways"</li><li>"Alliance" becomes "two teams working together"</li></ul>` },
        { h: "Questions you'll get", p: `<ul><li><b>"How long did it take?"</b> Have a real answer ready.</li><li><b>"How much does it cost?"</b> Know a rough number, and say how you pay for it.</li><li><b>"Does it fight other robots?"</b> "No, it scores points in a game."</li><li><b>You don't know?</b> Say "I'm not sure, but let me ask someone." That's a great answer.</li></ul>`, tip: "Practice on someone who knows nothing about robots. If they can explain it back to you, it's working." },
      ],
      checklist: ["Write your own 30-second version", "Practice it on someone outside the team", "Learn the answers to three common questions"],
      slips: [["You talk for five minutes without stopping.", "Stop after 30 seconds and ask a question."], ["People's eyes glaze over.", "You're using team words. Say what it does, not what it's called."], ["You say it exactly the same way every time.", "Look at who's in front of you, and start with what they care about."]],
      quiz: [["How should a 30-second pitch end?", ["With the robot's weight", "With a question, like \"Want to try driving?\"", "With the team's schedule"], 1, "A question starts a conversation."],
        ["What does a parent usually want to know?", ["How their kid could join", "Which motors you use", "Your best score"], 0, "Tell them how it works and what kids learn."],
        ["Someone asks something you don't know. What's best?", ["Make something up", "Change the subject", "Say you're not sure, and find someone who knows"], 2, "Being honest is better than being wrong."]],
      recap: ["Who, what, why it's cool, and a question.", "Match what you say to who's listening.", "Everyday words beat team words."],
    },
    "out-safety": {
      after: "out-demo",
      goals: ["Set up a safe driving area", "Know who can drive, and when to stop", "Handle batteries safely"],
      parts: [
        { h: "A robot is a machine", p: `<p>An FTC robot can weigh over 30 pounds and move faster than a person walks. It's strong enough to hurt a hand or a foot. Small children don't know that, so your team has to think for them.</p>` },
        { h: "Before people arrive", p: `<ul><li>Tape the driving area, and agree that visitors stay outside it.</li><li>Lower the robot's top speed for demos. In your code, multiply the drive powers by 0.4.</li><li>Look for loose wires, sharp edges, and loose screws.</li><li>Check the batteries. If one is swollen, cracked, leaking, or hot, <b>don't use it</b>. Tell an adult.</li><li>Make sure there's an adult or mentor with you, and that everyone knows who it is.</li></ul>` },
        { h: "While you're driving", p: `<ul><li>One person drives, and one person watches the line. Always both.</li><li>The Driver Station stays in a team member's hands, ready to press <b>STOP</b>.</li><li>When a visitor drives, a team member stands right next to them.</li><li>Nobody reaches into the robot unless its main switch is <b>off</b>. Pressing STOP isn't enough.</li><li>Tie back long hair and loose sleeves near moving parts.</li></ul>` },
        { h: "If something goes wrong", p: `<ol><li>Say "stop" loudly, and press STOP.</li><li>Turn off the main switch.</li><li>If someone is hurt, get the adult in charge right away.</li><li>Don't start again until you know what happened.</li></ol>`, tip: "Safety glasses are a good idea near a working robot, and events require them. Bring a few extra pairs." },
      ],
      checklist: ["Agree on the driving area before visitors arrive", "Lower the robot's top speed", "Choose who drives and who watches the line", "Check batteries and wiring", "Know who the adult in charge is"],
      slips: [["\"It's only for a second.\"", "Most accidents happen while someone reaches in quickly. Main switch off, every time."], ["A toddler runs into the area.", "That's why one person only watches the line. They say \"stop\", and the driver stops at once."]],
      quiz: [["Someone needs to fix a wire on the robot. What comes first?", ["Press STOP and reach in", "Turn off the main switch", "Ask the visitors to step back"], 1, "STOP ends the program, but the robot still has power."],
        ["A battery looks swollen. What should you do?", ["Charge it slowly", "Use it for one short demo", "Don't use it, and tell an adult"], 2, "A damaged battery can catch fire."],
        ["A visitor is driving. Where should a team member be?", ["Right next to them, ready to press STOP", "At the handout table", "Behind the robot"], 0, "You're still in charge of the robot."]],
      recap: ["Tape, slow speed, and one person watching the line.", "Main switch off before anyone reaches in.", "Damaged battery? Don't use it."],
    },
    "out-log": {
      after: "out-demo",
      goals: ["Write down an event before you forget it", "Count hours and people honestly", "Turn it into a story worth reading"],
      parts: [
        { h: "Do it the same day", p: `<p>Two weeks later, nobody remembers if it was 40 people or 80. Before you leave, write down:</p>
<ul><li>The date, the place, and the name of the event</li><li>How many team members helped, and for how long</li><li>About how many people you met</li><li>One thing that went well, and one to change next time</li><li>One small moment, like something a kid said</li></ul>` },
        { h: "Count fairly", p: `<p><b>People reached</b> means people who stopped, watched, or talked with you. It doesn't mean everyone who walked past. A simple way to count is to give each visitor one sticker, then count how many are gone.</p>
<p><b>Outreach hours</b> are usually team members × hours. If 6 people helped for 2 hours, that's 12. Judges may ask how you counted, so use the same way every time.</p>` },
        { h: "Put it on the website", p: `<p>Add it to the <b>outreach log</b> in the Team editor. The site adds up the season's hours by itself and lists every event on the Team page. Then post a short update with a photo.</p>` },
        { h: "Tell the story", p: `<p>Numbers show how much. Stories show why. Compare these two:</p>
<ul><li>"We did a demo at the library for 2 hours."</li><li>"A girl drove our robot four times, then asked how old you have to be to join."</li></ul>
<p>People remember the second one. Use both kinds in your portfolio, and only write things that really happened.</p>`, tip: "Don't put a child's name or face online unless a parent says it's okay. A photo of the robot and the crowd from behind works well." },
      ],
      checklist: ["Log the event in the Team editor (Season → Outreach)", "Post a team update with a photo", "Send a thank-you note to the host", "Add a paragraph to the portfolio notes"],
      slips: [["The numbers in your portfolio don't match the website.", "Keep one log, and copy from it every time."], ["Every entry says \"it went well\".", "Write one specific thing. It helps next time, and it makes better stories."]],
      quiz: [["Five members help for 3 hours. How many outreach hours is that?", ["8", "3", "15"], 2, "5 people × 3 hours = 15."],
        ["When should you write it down?", ["The same day", "At the end of the season", "When a judge asks"], 0, "The details fade fast."],
        ["Who counts as a person you reached?", ["Everyone who walked past", "People who stopped, watched, or talked with you", "Everyone in town"], 1, "Be ready to explain how you counted."]],
      recap: ["Write it down the same day.", "Count the same honest way each time.", "A number and a story work best together."],
      links: [["Game Manual 0: outreach basics", "https://gm0.org/en/latest/docs/being-a-team/outreach-basics.html"], ["Game Manual 0: the engineering portfolio", "https://gm0.org/en/latest/docs/awards/portfolio.html"], ["Steel Surge outreach log", "team.html#outreach"]],
    },
  };

  /* ------------------------------------------------------------ Running a "Try it" program */
  const TANK = { left: "motor", right: "motor", arm: "motor", shooter: "motor", feeder: "motor", imu: "imu", claw: "servo", eyes: "distance", floor: "color" };
  const MEC = { frontLeft: "motor", backLeft: "motor", frontRight: "motor", backRight: "motor", imu: "imu" };
  const get = (t, n) => `${n} = hardwareMap.get(${t}.class, "${n}");`;
  // Everything before the student's first line goes on that same line, so error line numbers match what they see
  const BEFORE = {
    none: "", bare: "",
    robot: { fields: `DcMotor left, right, arm; DcMotorEx shooter; DcMotor feeder; Servo claw; IMU imu; DistanceSensor eyes; ColorSensor floor; double heading() { return imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES); }`,
      start: `${["left", "right", "arm", "feeder"].map((n) => get("DcMotor", n)).join(" ")} ${get("DcMotorEx", "shooter")} ${get("Servo", "claw")} ${get("IMU", "imu")} ${get("DistanceSensor", "eyes")} ${get("ColorSensor", "floor")} right.setDirection(DcMotor.Direction.REVERSE); waitForStart(); ` },
    mecanum: { fields: "DcMotor frontLeft, backLeft, frontRight, backRight;", start: `${Object.keys(MEC).slice(0, 4).map((n) => get("DcMotor", n)).join(" ")} frontRight.setDirection(DcMotor.Direction.REVERSE); backRight.setDirection(DcMotor.Direction.REVERSE); waitForStart(); ` },
  };
  const whole = (t, code) => { if (t.full) return code; const b = BEFORE[t.setup] || {}; return `public class Lesson extends LinearOpMode { ${b.fields || ""} public void runOpMode() { ${b.start || (t.setup === "none" ? "waitForStart(); " : "")}${code}\n}}`; };
  /** Runs a lesson's program on the simulator. Returns what happened, with frames to play back. */
  function runTry(SIM, t, code, padIndex = 0) {
    const pad = t.pads ? t.pads[padIndex][1] : {}, input = SIM.newInput(); Object.assign(input.g1, pad);
    const start = t.start || { x: 72, y: t.field ? 40 : 72, h: 0 }, lines = code.split("\n").length;
    const ch = { id: "lesson", devices: t.mecanum ? MEC : TANK, start, zones: [], goals: [], battery: "full" };
    const out = { pad, frames: [], tel: "", log: [], error: null, w: null, start, forward: 0, right: 0, turn: 0 };
    const fail = (e) => { out.error = { message: e.message, line: Math.min(Math.max(e.line || 1, 1), lines) }; return out; };
    let run; try { run = SIM.createRun(whole(t, code), ch, { battery: 1, input }); } catch (e) { return fail(e); }
    const w = run.world, snap = () => out.frames.push({ x: w.robot.x, y: w.robot.y, h: (w.robot.h * 180) / Math.PI, tel: w.telemetry.join("\n") });
    let turn = 0, h = w.robot.h, guard = 0; snap();
    while (!run.over && guard++ < 640) {
      run.advance(0.05); turn += w.robot.h - h; h = w.robot.h; snap();
      if (t.secs && w.started && w.t - w.startT >= t.secs) break;
    }
    if (!run.over) run.stop();
    out.w = w; out.tel = w.telemetry.join("\n"); out.log = w.log.filter((l) => l.kind === "warn").map((l) => l.text);
    out.forward = w.robot.y - start.y; out.right = w.robot.x - start.x; out.turn = (turn * 180) / Math.PI;
    if (run.error) fail(run.error);
    else out.done = !!t.ok(out);
    return out;
  }
  /** The finished version of a lesson's program (for "Show me" and the tests). */
  const solved = (t) => t.answer ?? (Array.isArray(t.fix[0]) ? t.fix : [t.fix]).reduce((c, [a, b]) => c.replace(a, () => b), t.code);
  /** About how long a lesson takes: reading, plus time to try things. */
  const minutes = (l) => { const text = [l.goals, l.recap, l.parts.map((p) => [p.h, p.p, p.tip, (p.notes || []).map((n) => n[2])]), l.slips, l.quiz].flat(5).filter((x) => typeof x === "string").join(" ").replace(/<[^>]+>/g, " "); return Math.max(3, Math.round(text.split(/\s+/).length / 170 + (l.try ? 2 : 1))); };

  const api = { lessons: LESSONS, figures: FIG, runTry, solved, minutes };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CODELAB_LESSONS = api;
})(typeof window !== "undefined" ? window : globalThis);
