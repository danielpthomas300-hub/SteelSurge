// Verifies every puzzle level is solvable:  node tools/check_levels.js
const echo = require("../assets/js/arcade/echo.js");
let ok = true;
echo.LEVELS.forEach((l, i) => {
  const solved = echo.verify(l, l.solution), alone = echo.solvableAlone(l);
  console.log(`Echo ${i + 1} ${l.name.padEnd(13)} solution ${solved ? "OK" : "FAIL"}  ${alone ? "(solvable without echoes!)" : ""}`);
  if (!solved || alone) ok = false;
});
const auto = require("../assets/js/arcade/autonomous.js"); // before window exists, so only its rules load
global.window = {}; require("../assets/js/arcade/autonomous-levels.js"); const AUTO = window.AUTONOMOUS_LEVELS;
let bad = 0;
AUTO.forEach(([map, start, par, , sol], i) => { const L = auto.parse({ map: map.split("/"), start: start.split(",").map(Number) }), end = auto.run(L, [...sol]); if (sol.length !== par || end.scored !== L.samples.length) { bad++; console.log(`Autonomous ${i + 1} FAIL`); } });
console.log(`Autonomous: ${AUTO.length - bad} of ${AUTO.length} solutions OK`); if (bad) ok = false;
console.log("Gridlock and Autonomous levels are self-checked by their generators (tools/gridlock_levels.js, tools/autonomous_levels.js).");
process.exit(ok ? 0 : 1);
