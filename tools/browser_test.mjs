// Opens the site in a real browser and uses it the way a visitor would.
//
//   node tools/browser_test.mjs                 full test of this folder (starts its own small server)
//   node tools/browser_test.mjs --live URL      quick health check of a published site; changes nothing
//   add  --only words / --skip words           run just some tests, by name (a regular expression)
//   add  --report file.md                       also write the problems to a file (only if there are any)
//
// Full test: every page loads without errors in dark and light, passes the axe accessibility rules,
// fits a phone (normal and largest text), and every button can be clicked; all games start; Steel AI
// answers; its tour reaches every stop; scouting sheets and the FTC page's tools work; the portfolio sample report opens; and editor changes show up on the site.
// Needs: npm install --no-save playwright axe-core && npx playwright install chromium
import { chromium } from "playwright";
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const LIVE = arg("--live"), REPORT = arg("--report");
const problems = [], passed = [];
const bad = (where, what) => { const t = `${where}: ${what}`; if (!problems.includes(t)) { problems.push(t); console.log("  ✗ " + t); if (process.env.GITHUB_ACTIONS) console.log(`::error title=Site check::${t.replace(/[\r\n%]/g, " ")}`); } }; // GitHub shows these on the run page, no sign-in needed
const good = (t) => { passed.push(t); console.log("✓ " + t); };

/* ---------- A small server for this folder ---------- */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".xml": "text/xml", ".wasm": "application/wasm" };
const TEST_PASS = "browser-test-only"; // only ever works in this test's own copy of the content
let contentOverride = null;
async function answer(pathname) {
  const p = decodeURIComponent(pathname), file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
  if (!file.startsWith(ROOT)) return { status: 403, headers: {}, body: "" };
  try {
    const body = p === "/content/content.json" && contentOverride ? JSON.stringify(contentOverride) : await readFile(file);
    return { status: 200, headers: { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" }, body };
  } catch { return { status: 404, headers: {}, body: "Not found" }; }
}
async function serve() {
  const srv = http.createServer(async (q, r) => { const a = await answer(new URL(q.url, "http://x").pathname); r.writeHead(a.status, a.headers).end(a.body); });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  return { base: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
}

/* ---------- Browser helpers ---------- */
const server = LIVE ? null : await serve();
const SHOTS = process.env.SHOTS || ""; // a folder to save pictures of some screens in
const BASE = LIVE ? LIVE.replace(/\/?$/, "/") : server.base, origin = new URL(BASE).origin;
const browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {}); // BROWSER_PATH: use a Chromium that's already installed
const axeSrc = LIVE ? "" : await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

async function open(page, where, { theme = "dark", a11y = null, width = 1280, height = 850, storage = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", reducedMotion: "no-preference" });
  await ctx.addInitScript(([t, a, st]) => {
    try { if (!localStorage.getItem("ss-theme")) localStorage.setItem("ss-theme", JSON.stringify(t)); if (a) localStorage.setItem("ss-a11y", JSON.stringify(a)); for (const k in st) if (!localStorage.getItem(k)) localStorage.setItem(k, st[k]); } catch {}
    window.print = () => {}; window.open = () => null;
  }, [theme, a11y, storage]);
  // Nothing is ever sent anywhere (contact form, etc.). Reading FTCScout's public stats is fine on the live check.
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url());
    if (u.origin === origin && q.method() !== "GET" && q.method() !== "HEAD") return route.abort();
    if (u.origin === origin) return LIVE ? route.continue() : route.fulfill(await answer(u.pathname)); // straight from disk: quicker, and a busy computer's network can't stall it
    return LIVE && /(^|\.)ftcscout\.org$/.test(u.hostname) ? route.continue() : route.abort();
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => bad(where, `script error: ${e.message.split("\n")[0]}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_FAILED|CORS|net::/.test(m.text())) bad(where, `console error: ${m.text().slice(0, 160)}`); });
  p.on("response", (r) => { if (r.status() >= 400 && new URL(r.url()).origin === origin && !page.startsWith("404")) bad(where, `missing file: ${r.url().slice(BASE.length)} (${r.status()})`); });
  p.on("dialog", (d) => d.dismiss().catch(() => {}));
  const res = await p.goto(BASE + page, { waitUntil: "load" }).catch((e) => { bad(where, `didn't load (${e.message.split("\n")[0]})`); return null; });
  if (res && res.status() >= 400 && !page.startsWith("404")) bad(where, `answered ${res.status()}`);
  await p.waitForTimeout(700);
  return { p, done: () => ctx.close() };
}
const aiReady = (p) => p.waitForFunction(() => !!window.SteelAI, null, { timeout: 15000 });
/** Runs one test; a crash counts as a problem instead of stopping the rest. */
const ONLY = arg("--only") && new RegExp(arg("--only"), "i"), SKIP = arg("--skip") && new RegExp(arg("--skip"), "i");
async function test(name, fn) { if ((ONLY && !ONLY.test(name)) || SKIP?.test(name)) return; const n = problems.length; try { await fn(); } catch (e) { bad(name, e.message.split("\n")[0]); } if (problems.length === n) good(name); }

const sitemap = await (await fetch(BASE + "sitemap.xml")).text();
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const root = locs.reduce((a, b) => (b.length < a.length ? b : a)).replace(/[^/]*$/, "");
const PAGES = [...new Set([...locs.map((l) => l.slice(root.length) || "index.html"), "404.html", "editor.html"])];
const GAMES = PAGES.filter((p) => p.startsWith("arcade/"));
if (PAGES.length < 20 || GAMES.length < 15) bad("Sitemap", `only lists ${PAGES.length} pages and ${GAMES.length} games`);

/* ---------- Tests for both modes ---------- */
await test(`All ${PAGES.length} pages load without errors`, async () => {
  for (const pg of PAGES) { const { p, done } = await open(pg, pg); if (!(await p.title())) bad(pg, "no title"); if ((await p.locator("body").innerText()).trim().length < 80) bad(pg, "looks empty"); await done(); }
});
await test("Steel AI answers questions", async () => {
  const { p, done } = await open("index.html", "Steel AI"); await aiReady(p);
  for (const [q, want] of [["How many pages can my portfolio be?", /15/], ["What's this year's game?", /presented|season/i], ["What is rule G301?", /G301/], ["Give me a tour of the site", /tour/i]]) {
    const a = await p.evaluate(async (x) => JSON.stringify(await window.SteelAI.answer(x)), q);
    if (!want.test(a)) bad("Steel AI", `unexpected answer to "${q}"`);
  }
  await done();
});
await test("Portfolio sample report opens", async () => {
  const { p, done } = await open("calculator.html#portfolio", "Portfolio check");
  await p.locator("[data-sample]").click(); await p.locator(".pf-award").first().waitFor();
  if ((await p.locator(".pf-award").count()) < 8) bad("Portfolio check", "some awards are missing from the report");
  await done();
});

await test("Scouting sheets load for every season", async () => {
  const { p, done } = await open("calculator.html#sheets", "Scouting sheets"); await p.locator("#sheets .as-svg").first().waitFor();
  for (const y of await p.evaluate(() => window.CALC_SEASONS.map((s) => s.year))) {
    await p.goto(`${BASE}calculator.html?season=${y}#sheets`); await p.locator("#sheets .as-svg").first().waitFor();
    if ((await p.locator("#sheets .sh-form [data-f]").count()) < 10) bad("Scouting sheets", `the ${y} sheet is missing questions`);
  }
  await done();
});
await test("Rule finder and quiz work on the FTC page", async () => {
  const { p, done } = await open("ftc.html", "FTC page");
  await p.locator("#rule-finder").evaluate((e) => e.scrollIntoView({ behavior: "instant" })); await p.locator("#rule-finder input").fill("robot size"); await p.locator(".fx-rules li").first().waitFor();
  await p.locator("#season-tools [data-start]").click(); await p.locator(".fx-opts button").first().click(); await p.locator(".fx-opts .ok").waitFor();
  await done();
});

await test("Find anything opens pages, tools, and games", async () => {
  const { p, done } = await open("index.html", "Find anything");
  await p.keyboard.press("Control+k"); await p.locator("#find-dialog .find-input").waitFor();
  await p.keyboard.type("robot calc"); await p.keyboard.press("Enter"); await p.waitForURL(/calculator\.html#robot/);
  await p.locator("#mt-bot:not([hidden])").waitFor();
  await p.locator(".find-btn").click(); await p.keyboard.type("gridlock"); await p.keyboard.press("Enter"); await p.waitForURL(/arcade\/gridlock\.html/);
  await p.setViewportSize({ width: 375, height: 800 }); await p.locator(".menu-btn").click(); await p.locator(".mobile-find").click();
  await p.keyboard.type("zzqx"); if (!(await p.locator("#find-list .find-ai").isVisible())) bad("Find anything", "no Steel AI fallback for an unknown search");
  await done();
});

await test("The subteam quiz gives a result", async () => {
  const { p, done } = await open("team.html", "Subteam quiz");
  await p.locator("#subteam-quiz [data-go]").click();
  for (let i = 0; i < 20 && !(await p.locator(".sq-result").count()); i++) { await p.locator(".sq-opt").nth(i % 4).click(); await p.waitForTimeout(300); }
  await p.locator(".sq-result h3").waitFor();
  if (!(await p.locator(".sq-dept b").textContent())) bad("Subteam quiz", "no subteam in the result");
  for (const t of ["day", "grow", "team", "overview"]) { await p.locator(`[data-tab="${t}"]`).click(); if (!(await p.locator("#sq-panel").textContent()).trim()) bad("Subteam quiz", `the ${t} tab is empty`); }
  await p.locator("[data-show]").click(); if ((await p.locator('#team-filter [aria-pressed="true"]').getAttribute("data-filter")) === "all") bad("Subteam quiz", "See the subteam didn't filter the team");
  await done();
});

/* ---------- Full test only ---------- */
if (!LIVE) {
  await test("Accessibility rules pass in dark and light", async () => {
    for (const theme of ["dark", "light"]) for (const pg of PAGES) {
      const { p, done } = await open(pg, pg, { theme });
      await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" });
      await p.evaluate(axeSrc); await p.waitForTimeout(150);
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((x) => `${x.help} (${x.id}), ${x.nodes.length}×, e.g. ${x.nodes[0].target.join(" ")}`));
      v.forEach((x) => bad(`${pg} [${theme}]`, x)); await done();
    }
  });
  await test("Every page fits a phone, even with the largest text", async () => {
    for (const a11y of [null, { text: 2, read: true }]) for (const pg of PAGES) {
      const { p, done } = await open(pg, pg, { width: 360, height: 780, a11y });
      const over = await p.evaluate(() => { scrollTo(500, 0); return scrollX; });
      if (over > 1) bad(`${pg} on a phone${a11y ? " with large text" : ""}`, `scrolls sideways by ${Math.round(over)}px`); await done();
    }
  });
  let clicks = 0;
  await test("Every button can be clicked without errors", async () => {
    for (const pg of PAGES.filter((x) => x !== "editor.html")) {
      const { p, done } = await open(pg, pg);
      clicks += await p.evaluate(async () => {
        const z = (ms) => new Promise((r) => setTimeout(r, ms)), seen = new Set(); let n = 0;
        document.addEventListener("click", (e) => { if (e.target.closest?.("a[href]")) e.preventDefault(); }, true);
        document.addEventListener("submit", (e) => { if (e.target.id === "contact-form") { e.preventDefault(); e.stopPropagation(); } }, true);
        const name = (b) => (b.getAttribute("aria-label") || b.innerText || b.title || "").replace(/\s+/g, " ").trim(), key = (b) => `${b.id}|${name(b)}|${JSON.stringify({ ...b.dataset })}`;
        const usable = (b) => b.getClientRects().length && !b.disabled && getComputedStyle(b).visibility !== "hidden" && !/send message/i.test(name(b));
        while (n < 140) {
          const dlg = [...document.querySelectorAll("dialog[open]")].pop();
          const b = [...(dlg || document).querySelectorAll("button, summary, [role=tab]")].find((x) => usable(x) && !seen.has(key(x)));
          if (!b) { if (dlg) { dlg.close(); continue; } break; }
          seen.add(key(b)); b.click(); n++; await z(25);
        }
        return n;
      });
      await done();
    }
  });
  console.log(`  (${clicks} clicks)`);
  await test(`All ${GAMES.length} games start and react`, async () => {
    for (const pg of GAMES) {
      const { p, done } = await open(pg, pg);
      const go = p.getByRole("button", { name: /^(start|play(?! instead)|lock|new)/i }).first();
      if (await go.count()) await go.click().catch(() => {}); else await p.keyboard.press("Enter");
      const shot = () => p.evaluate(() => document.querySelector("#game canvas, canvas")?.toDataURL().length + "|" + (document.querySelector("#game") || document.body).innerText);
      const a = await shot();
      for (const k of ["ArrowUp", "ArrowRight", "Space", "ArrowLeft", "ArrowDown", "Enter", "1", "a"]) { await p.keyboard.press(k, { delay: 40 }); await p.waitForTimeout(40); }
      if ((await shot()) === a) bad(pg, "nothing happened after starting it and pressing keys");
      await done();
    }
  });
  await test("A scouting sheet can be filled in, saved, and drawn on at every size", async () => {
    for (const [w, h] of [[1366, 768], [1024, 768], [820, 1180], [390, 844]]) {
      const where = `Scouting sheets at ${w}×${h}`, { p, done } = await open("calculator.html?season=2025#sheets", where, { width: w, height: h });
      const map = p.locator("#sheets .as-svg").first(); await map.waitFor(); await map.evaluate((e) => e.scrollIntoView({ behavior: "instant", block: "center" }));
      const r = await map.boundingBox(); await p.locator('#sheets button[data-tool="draw"]').first().click(); await map.evaluate((e) => e.scrollIntoView({ behavior: "instant", block: "center" }));
      const at = (await map.boundingBox()) || r; await p.mouse.move(at.x + at.width * 0.3, at.y + at.height * 0.8); await p.mouse.down(); for (let i = 1; i < 15; i++) await p.mouse.move(at.x + at.width * (0.3 + i * 0.02), at.y + at.height * (0.8 - i * 0.02)); await p.mouse.up();
      await p.locator('#sheets [data-m="t"]').fill("27254"); await p.locator('#sheets [data-m="m"]').fill("4"); await p.locator("#sheets [data-save]").click();
      const e = await p.waitForFunction(() => JSON.parse(localStorage.getItem("ss-sheets") || "{}").entries?.[0]).then((x) => x.jsonValue());
      if (e.t !== 27254 || e.m !== 4 || !(e.v.sketch?.routes[0].pts.length > 1)) bad(where, "the saved sheet is missing something");
      await p.locator('#sheets [data-view="results"]').click(); await p.locator("#sheets .sh-table tbody tr").first().waitFor(); await done();
    }
  });
  await test("Every scouting sheet screen passes accessibility rules and fits a phone", async () => {
    const entry = JSON.stringify({ year: 2025, view: "match", entries: ["aaaa", "bbbb"].map((id, i) => ({ id, y: 2025, k: "m", ev: "", t: 100 + i, m: 1, a: "red", by: "A", at: 1e12, v: { driver: 4, autoRan: 3, sketch: { routes: [{ h: 90, pts: [[-40 + i * 60, -60], [0, 0, "S", 1]] }] } } })) });
    for (const [label, o] of [["dark", {}], ["light", { theme: "light" }], ["phone with large text", { width: 360, height: 780, a11y: { text: 2, read: true } }]]) {
      const { p, done } = await open("calculator.html?season=2025#sheets", `Scouting sheets (${label})`, { ...o, storage: { "ss-sheets": entry } });
      await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" }); await p.evaluate(axeSrc);
      for (const v of await p.locator("#sheets [data-view]").evaluateAll((l) => [...new Set(l.map((b) => b.dataset.view))])) {
        await p.locator(`#sheets [data-view="${v}"]`).first().click(); await p.waitForTimeout(400);
        for (const x of await p.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((z) => `${z.help} (${z.id}), ${z.nodes.length}×, e.g. ${z.nodes[0].target.join(" ")}`))) bad(`Scouting sheets, ${v} (${label})`, x);
        const over = await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }); if (over > 1) bad(`Scouting sheets, ${v} (${label})`, `scrolls sideways by ${Math.round(over)}px`);
      }
      await done();
    }
  });
  await test("Every game can be left and started again from its menu", async () => {
    for (const g of GAMES) {
      const { p, done } = await open(g, g, { width: 390, height: 844 }); const start = p.locator(".game-menu [data-primary]"); await start.waitFor(); await p.waitForTimeout(300);
      await start.click(); await p.waitForTimeout(600); if (await p.locator(".game-menu:visible").count()) bad(g, "the menu didn't close");
      await p.locator('[data-act="settings"]').first().click(); await p.locator("[data-quit]").click(); await start.waitFor(); await p.waitForTimeout(300);
      await p.locator(".menu-tro summary").click(); if (!(await p.locator(".menu-trophies li:visible").count())) bad(g, "trophies didn't open");
      await start.click(); await p.waitForTimeout(400); if (await p.locator(".game-menu:visible").count()) bad(g, "didn't start again from the menu"); await done();
    }
  });
  await test("Tools and buttons explain themselves", async () => {
    const said = (p) => p.evaluate(() => { const t = document.querySelector(".ss-tip"); if (!t || t.hidden) return ""; const r = t.getBoundingClientRect(); return (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? "OFF SCREEN " : "") + t.textContent; });
    for (const o of [{}, { theme: "light", a11y: { text: 2 } }]) {
      const { p, done } = await open("calculator.html", "calculator.html?season=2026", o);
      const point = async (s, want) => { const l = p.locator(s).first(); await l.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.mouse.move(1, 450); await p.waitForTimeout(300); const q = await l.boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2, { steps: 3 }); await p.waitForTimeout(550); const t = await said(p); if (!t.startsWith(want)) bad("Explanations", `${s} says "${t}"`); };
      for (const [t, w] of [["calc", "Add up"], ["time", "Practice"], ["scout", "Look up"], ["sheet", "Count what"], ["port", "Check your"], ["bot", "Work out"]]) await point(`#mt-tab-${t}`, w);
      await point("#calc-undo", "Takes back"); await point('[data-side="them"]', "Score the alliance"); await point(".calc-help", "The robot"); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run(".ss-tip")).violations.map((z) => z.help))) bad("Explanations", x);
      await p.keyboard.press("Escape"); if (await said(p)) bad("Explanations", "Escape doesn't close it"); await p.locator("#mt-tab-calc").focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(550); if (!(await said(p)).startsWith("Practice")) bad("Explanations", "nothing when using the keyboard");
      await point("[data-go]", "Starts after"); await point("[data-untap]", "Takes back the last"); await done();
    }
    const { p, done } = await open("arcade/gridlock.html", "arcade/gridlock.html"); await p.locator("[data-online]").hover(); await p.waitForTimeout(550); if (!(await said(p)).startsWith("Play this game")) bad("Explanations", "nothing on Play with friends"); await done();
  });
  await test("Robot calculators: every tool, saved robots, accessibility", async () => {
    for (const [where, o] of [["robot calculators", {}], ["robot calculators (light phone, large text)", { theme: "light", width: 360, height: 780, a11y: { text: 2, read: true } }]]) {
      const { p, done } = await open("calculator.html#robot-motor", where, o), R = p.locator("#robotcalc"); await p.evaluate(axeSrc); await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" });
      await R.locator('[name="name"]').fill("Robot one"); await R.locator("[data-saverobot] button").click(); await R.locator("[data-loadrobot]").waitFor();
      for (const t of await R.locator("[data-tool]").evaluateAll((l) => l.map((b) => b.dataset.tool))) {
        await R.locator(`[data-tool="${t}"]`).click(); await p.waitForTimeout(150); const text = await R.innerText(); if (/undefined|NaN|\[object/.test(text)) bad(where, `${t} shows a broken value`);
        for (const x of await p.evaluate(async () => (await window.axe.run("#robotcalc", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`${where}, ${t}`, x);
        const over = await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }); if (over > 1) bad(`${where}, ${t}`, `scrolls sideways by ${Math.round(over)}px`);
      }
      await R.locator('[data-tool="find"]').click(); const motor = await R.locator(".rc-table tr.best th").first().innerText(); await R.locator("[data-take]").first().click(); if (!motor.includes((await R.locator("[data-motor] option:checked").innerText()).trim())) bad(where, "Open doesn't carry the motor over");
      await R.locator('[data-tool="dt"]').click(); await R.locator('[data-k="dt.motors"]').fill("2"); await R.locator("[data-loadrobot]").click(); await R.locator('[data-tool="dt"]').click(); if ((await R.locator('[data-k="dt.motors"]').inputValue()) !== "4") bad(where, "opening a saved robot doesn't bring its numbers back");
      await R.locator('[data-tool="au"]').click(); const n = await R.locator("[data-delrow]").count(); await R.locator("[data-addrow]").click(); await R.locator('[data-pick$=".type"]').last().selectOption("wait"); await R.locator('[data-k^="au.rows"]').last().fill("40"); if (!/Too long/.test(await R.locator("[data-results]").innerText()) || (await R.locator("[data-delrow]").count()) !== n + 1) bad(where, "a long autonomous isn't caught");
      await p.reload(); await R.locator("[data-loadrobot]").waitFor(); await done();
    }
  });
  await test("Pick list, match plan and data check", async () => {
    const T = [27254, 101, 102, 103], sheet = (id, t, m, a, tClass, by) => ({ id, y: 2025, k: "m", ev: "TEST", t, m, a, by, at: 1e12, v: { tClass, driver: 4, autoRan: 3 } });
    const storage = { "ss-sheets": JSON.stringify({ year: 2025, view: "picks", ev: { 2025: "TEST" }, entries: [sheet("aaaa", 101, 1, "red", 10, "A"), sheet("bbbb", 102, 1, "blue", 4, "B"), sheet("cccc", 103, 1, "blue", 6, "C"), sheet("dddd", 101, 1, "red", 1, "D"), sheet("eeee", 999, 1, "red", 1, "D")] }),
      "ss-scout-cache:2025:TEST": JSON.stringify({ season: 2025, code: "TEST", name: "Test event", start: "2025-12-01", end: "2025-12-01", teams: T.map((n) => ({ n, name: `Team <b>${n}</b>`, opr: 20 })), matches: [{ n: 1, level: "Quals", red: [27254, 101], blue: [102, 103], rs: 70, bs: 30 }, { n: 2, level: "Quals", red: [101, 102], blue: [27254, 103], rs: null, bs: null }], fetched: 1 }) };
    for (const [where, o] of [["scouting plans", {}], ["scouting plans (light phone, large text)", { theme: "light", width: 360, height: 780, a11y: { text: 2, read: true } }]]) {
      const { p, done } = await open("calculator.html?season=2025#sheets", where, { ...o, storage }), H = p.locator("#sheets"); await p.evaluate(axeSrc); await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" });
      const check = async (v) => { for (const x of await p.evaluate(async () => (await window.axe.run("#sheets", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`${where}, ${v}`, x); const over = await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }); if (over > 1) bad(`${where}, ${v}`, `scrolls sideways by ${Math.round(over)}px`); if (/undefined|NaN/.test(await H.innerText())) bad(`${where}, ${v}`, "shows a broken value"); };
      const tab = (v) => H.locator(`[role="tab"][data-view="${v}"]`).click();
      await tab("picks"); await H.locator(".sh-picks li").first().waitFor(); const first = () => H.locator(".sh-picks li .sh-teambtn > b").first().innerText(); if ((await H.locator(".sh-picks li").count()) !== 3) bad(where, "the pick list should have the three other teams, without the typo"); const best = await first(); await H.locator('.sh-picks [data-mark="gone"]').first().click(); if ((await first()) === best) bad(where, "a taken team stays on top"); await check("pick list");
      await tab("plan"); await H.locator(".sh-winbar").waitFor(); if (!/Q2/.test(await H.locator("[data-planm] option:checked").innerText()) || !/Our chance/.test(await H.locator(".sh-win").innerText())) bad(where, "the plan should open on our next match"); await H.locator("[data-plannote]").fill("Start on the left"); await check("match plan"); await H.locator("[data-printplan]").click(); if (!/Start on the left/.test(await p.locator(".sh-paper").evaluate((e) => e.textContent))) bad(where, "the printed plan has no notes"); await p.evaluate(() => dispatchEvent(new Event("afterprint")));
      await tab("check"); const issues = await H.locator(".sh-issues").first().innerText(); for (const w of ["999 wasn't in match 1", "Two scouts disagree about 101"]) if (!issues.includes(w)) bad(where, `the check misses: ${w}`); await check("data check"); await H.locator("[data-pitfor]").first().click(); if (!(await H.locator('[data-m="t"]').inputValue())) bad(where, "the pit sheet doesn't get the team number");
      await tab("results"); await H.locator("[data-open]").first().click(); await H.locator(".sh-trend, .sc-dlg").first().waitFor(); await check("team details"); await done();
    }
  });
  await test("Match timer and scoring both alliances", async () => {
    for (const o of [{}, { theme: "light", width: 375, height: 780 }]) {
      const { p, done } = await open("404.html", "404", { ...o, storage: { "ss-timer": JSON.stringify({ speaker: "device" }) } }); await p.addInitScript(() => { window.__said = []; Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => { window.__said.push(u.text); if (u.onstart) setTimeout(u.onstart, 900); }, cancel() {}, resume() {}, getVoices: () => [{ name: "Test", lang: "en-US" }] } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
      await p.clock.install(); await p.goto(`${BASE}calculator.html?season=2026#timer`); await p.locator(".tm-clock").waitFor();
      const shows = async (t, part) => { const c = await p.locator(".tm-clock").innerText(), n = await p.locator(".tm-part").innerText(); if (c !== t || n !== part) bad("Match timer", `shows ${c} ${n}, not ${t} ${part}`); };
      const axe = async (what) => { await p.waitForTimeout(500); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("main")).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(what, x); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad(what, "wider than the screen"); };
      await p.locator(".tm-lines summary").click(); if ((await p.locator("[data-hear]").count()) !== 7) bad("Match timer", "wrong number of voice lines"); await axe("Match timer voice lines"); await p.locator('[data-set="year"]').selectOption("2018"); if (!(await p.locator("[data-linelist]").innerText()).includes("latch on")) bad("Match timer", "the lines don't change with the season"); await p.locator('[data-set="year"]').selectOption("2026"); await p.locator(".tm-lines summary").click();
      await shows("2:30", "Ready"); await p.locator("[data-go]").click(); await p.clock.runFor(4900); await shows("2", "Get ready"); await p.clock.runFor(12000); await shows("2:20", "Autonomous");
      await p.locator("[data-tap]").click(); await p.clock.runFor(23000); await shows("0:05", "Pick up controllers"); await p.clock.runFor(15000); await shows("1:50", "TeleOp");
      for (let i = 0; i < 3; i++) { await p.locator("[data-tap]").click(); await p.clock.runFor(10000); } await p.locator("[data-untap]").click(); if (o.width) await p.waitForTimeout(100); await axe("Match timer while running"); await p.clock.runFor(100000); await shows("0:00", "Match over"); const said = (await p.evaluate(() => window.__said)).join("|"); for (const w of ["This match begins in|Three|Two|One|Go!|Drivers", "Drivers, pick up your controllers|Three|Two|One|Pollen", "One minute left. The flowers are unlocked!|Thirty seconds|Twenty seconds. Park in the loading zone!|Ten seconds|Three|Two|One"]) if (!said.includes(w)) bad("Match timer", `didn't say "${w}" but "${said}"`);
      const got = await p.locator("[data-result] .tm-stats b").allInnerTexts(); if (got[0] !== "3" || got.slice(1).some((x) => Math.abs(parseFloat(x) - 10) > 1.5)) bad("Match timer", `worked out ${got.join("|")}`); if ((await p.locator(".tm-runs li").count()) !== 1) bad("Match timer", "the run wasn't saved"); await axe("Match timer results");
      await p.locator("[data-score]").click(); if (!(await p.inputValue("#calc-log-label")).startsWith("3 cycles")) bad("Match timer", "the label wasn't filled in"); const tot = () => p.locator("#calc-total").innerText();
      for (let i = 0; i < 2; i++) await p.locator('[data-step="tTip"] [data-d="1"]').click(); await p.locator('[data-side="them"]').click(); if ((await tot()) !== "0") bad("Calculator", "the other alliance started with our score");
      for (let i = 0; i < 3; i++) await p.locator('[data-step="tTip"] [data-d="1"]').click(); await p.locator('[data-step="ownMinor"] [data-d="1"]').click(); if ((await tot()) !== "65") bad("Calculator", `the other alliance has ${await tot()}, not 65`);
      if (!(await p.locator("#calc-result").innerText()).includes("loses by 25")) bad("Calculator", "wrong match result"); await p.locator('[data-side="us"]').click(); if ((await tot()) !== "40" || !(await p.locator("#calc-coach-body").innerText()).includes("To win (26 more points)")) bad("Calculator", "What would it take? is wrong");
      await p.fill("#calc-goal", "200"); await axe("Score calculator with both alliances"); await p.locator("#calc-undo").click(); if (!(await p.locator("#calc-result").innerText()).includes("loses by 20")) bad("Calculator", "Undo didn't work");
      await p.locator("#calc-log-form button").click(); await p.locator("#mt-tab-time").click(); if (!/40 points/.test(await p.locator(".tm-runs li").innerText())) bad("Match timer", "the score wasn't added to the run"); await done();
    }
  });
  await test("Event day, checklist and practice log", async () => {
    const day = new Date(), pad = (n) => String(n).padStart(2, "0"), today = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`, soon = (m) => new Date(Date.now() + m * 60000).toISOString(), T = [27254, 101, 102, 103], names = "Team <b>x</b>";
    const match = (n, red, blue, rs, bs, m) => ({ n, level: "Quals", series: 0, red, blue, rs, bs, time: soon(m) }), at = (back, h) => new Date(day.getFullYear(), day.getMonth(), day.getDate() - back, h).getTime(), run = (back, n, avg, o) => ({ at: at(back, 9) + n, y: 2026, mode: "full", full: true, secs: 158, taps: [10, 20], n, avg, best: avg - 1, ...o });
    const storage = { "ss-scout": JSON.stringify({ last: { season: 2025, code: "TEST" }, notes: { "2025:TEST": { 101: { text: "Great <i>lift</i>", auton: "Scores a lot" } } } }),
      "ss-scout-cache:2025:TEST": JSON.stringify({ season: 2025, code: "TEST", name: "Test event", start: today, end: today, teams: T.map((n, i) => ({ n, name: names, opr: 20 + i, auto: 8, dc: 12, rank: i + 1, w: 1, l: 0, t: 0, played: 1 })), matches: [match(1, [27254, 101], [102, 103], 70, 30, -60), match(2, [102, 103], [27254, 101], null, null, 25), match(5, [27254, 102], [101, 103], null, null, 60)], fetched: Date.now() }),
      "ss-timer-runs": JSON.stringify([run(8, 4, 14, { tag: "Ana", score: 60 }), run(8, 5, 12, { tag: "Ben" }), run(1, 7, 9, { tag: "Ana", score: 90, note: "=New claw" }), run(1, 8, 8, { tag: "Ben" })]), "ss-timer": JSON.stringify({ year: 2026 }) };
    for (const [where, o] of [["event day", {}], ["event day (light phone, large text)", { theme: "light", width: 360, height: 780, a11y: { text: 2, read: true } }]]) {
      const { p, done } = await open("calculator.html#day", where, { ...o, storage }), E = p.locator("#eventday"); await p.evaluate(axeSrc); await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" });
      const check = async (v) => { for (const x of await p.evaluate(async () => (await window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`${where}, ${v}`, x); const over = await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }); if (over > 1) bad(`${where}, ${v}`, `scrolls sideways by ${Math.round(over)}px`); };
      await E.locator(".ed-next").waitFor(); const text = await E.innerText(); for (const w of ["Next: Q2", "Blue alliance", "in 25 minutes", "Great <i>lift</i>", "Team <b>x</b>", "Q5", "35 min after", "Won", "70–30"]) if (!text.includes(w)) bad(where, `doesn't show "${w}"`); if (/undefined|NaN/.test(text)) bad(where, "shows a broken value"); await check("next match");
      const n = await E.locator("[data-tick]").count(); for (let i = 0; i < n; i++) await E.locator("[data-tick]").nth(i).check(); if (!/Ready for Q2/.test(await E.locator(".ed-ready").innerText())) bad(where, "a finished checklist doesn't say Ready"); await p.reload(); await E.locator("[data-tick]").first().waitFor(); await p.evaluate(axeSrc); await p.addStyleTag({ content: "*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}" }); if ((await E.locator("[data-tick]:checked").count()) !== n) bad(where, "the ticks aren't kept");
      await E.locator("[data-reset]").click(); if (await E.locator("[data-tick]:checked").count()) bad(where, "Reset doesn't clear the ticks"); await E.locator("[data-unreset]").click(); if ((await E.locator("[data-tick]:checked").count()) !== n) bad(where, "Undo reset doesn't work"); await E.locator("[data-reset]").click();
      await E.locator("[data-edit]").click(); await E.locator('[data-add="field"] input').fill("Wave <b>hi</b>"); await E.locator('[data-add="field"] button').click(); await E.locator("[data-del]").first().click(); await E.locator("[data-down]").first().click(); await check("editing the checklist"); await E.locator("[data-edit]").click();
      const items = await E.locator(".ed-item").allInnerTexts(); if (items.length !== n || items.at(-1) !== "Wave <b>hi</b>" || !items[1].startsWith("No loose wires")) bad(where, `editing gave ${items.length} items: ${items.slice(0, 2).join(" | ")}`);
      await E.locator('[data-team="101"]').click(); await p.locator("#scout dialog[open]").waitFor(); if (!(await p.locator("#scout dialog textarea").inputValue()).includes("Great")) bad(where, "Notes opens the wrong team"); await p.keyboard.press("Escape"); await p.locator("#mt-tab-day").click(); await E.locator("[data-brief]").click(); await p.locator("#scout .sc-brief-head").waitFor();
      await p.locator("#mt-tab-day").click(); await E.locator("[data-leave]").click(); await E.locator("[data-code]").waitFor(); await check("picking an event"); await E.locator('[name="code"]').fill("??"); await E.locator("[data-code] button").click(); if (!/letters and numbers/.test(await E.locator(".ed-err").innerText())) bad(where, "a wrong code isn't explained");
      await p.locator("#mt-tab-time").click(); const L = p.locator(".tm-log"), stats = async () => (await L.locator(".tm-stats b").allInnerTexts()).join("|"); if ((await stats()) !== "4|6|10.8s|75") bad(where, `the practice log says ${await stats()}`); if ((await L.locator(".tm-weeks .good").count()) !== 3) bad(where, "week to week doesn't show the improvement");
      for (const k of ["avg", "score", "n"]) { await L.locator(`[data-chart="${k}"]`).click(); await L.locator(".tm-chart svg").waitFor(); } await check("practice log"); await L.locator("[data-only]").selectOption("Ben"); if ((await stats()) !== "2|6.5|10.0s|–") bad(where, `Ben's log says ${await stats()}`);
      const [file] = await Promise.all([p.waitForEvent("download"), L.locator("[data-csv]").click()]); if (!/practice-runs/.test(file.suggestedFilename())) bad(where, "the practice log doesn't download"); await done();
    }
  });
  await test("Team room and scrimmage between devices", async () => {
    // Stands in for the public matchmaking service. The devices' connections to each other are real.
    const socks = new Map(), meet = (ws) => { const id = new URL(ws.url()).searchParams.get("id"); socks.set(id, ws); ws.onMessage((t) => { const m = JSON.parse(t), to = socks.get(m.dst); if (m.dst) (to || ws).send(JSON.stringify(to ? { ...m, src: id } : { type: "EXPIRE", src: m.dst })); }); ws.onClose(() => { if (socks.get(id) === ws) socks.delete(id); }); ws.send('{"type":"OPEN"}'); };
    const today = new Date().toISOString().slice(0, 10), T = [27254, 101, 102, 103], ev = JSON.stringify({ season: 2025, code: "TEST", name: "Test event", start: today, end: today, teams: T.map((n, i) => ({ n, name: `Team ${n}`, opr: 20 + i, auto: 8, dc: 12, rank: i + 1, w: 1, l: 0, t: 0, played: 1 })), matches: [{ n: 2, level: "Quals", series: 0, red: [102, 103], blue: [27254, 101], rs: null, bs: null, time: new Date(Date.now() + 9e5).toISOString() }], fetched: Date.now() });
    const sheet = (id, t, by, at) => ({ id, y: 2025, k: "m", ev: "TEST", t, m: 1, a: "red", by, at, v: {} }), dev = (scout, sheets, extra = {}) => ({ "ss-timer": JSON.stringify({ year: 2026, voice: "off" }), "ss-scout-cache:2025:TEST": ev, "ss-scout": JSON.stringify({ last: { season: 2025, code: "TEST" }, notes: { "2025:TEST": scout } }), "ss-sheets": JSON.stringify({ year: 2025, ev: { 2025: "TEST" }, entries: sheets }), ...extra });
    const A = await open("404.html", "team room, host", { storage: dev({ 101: { text: "Host saw a lift" } }, [sheet("host-1", 101, "Ana", 1000)]) }), B = await open("404.html", "team room, phone", { width: 390, height: 844, theme: "light", storage: dev({ 101: { text: "Phone saw a claw", rel: 4 } }, [sheet("phone-1", 102, "Ben", 1000)], { "ss-checklist": JSON.stringify({ items: null, done: ["wires"] }) }) }), Z = await open("404.html", "team room, third", { width: 390, height: 844 });
    for (const x of [A, B, Z]) await x.p.routeWebSocket(/peerjs\.com/, meet); const a = A.p, b = B.p, z = Z.p, R = (p) => p.locator("#teamroom");
    const saved = (p, k) => p.evaluate((q) => JSON.parse(localStorage.getItem(q) || "null"), k), until = async (what, fn) => { for (let i = 0; i < 60; i++) { if (await fn().catch(() => false)) return; await new Promise((r) => setTimeout(r, 100)); } bad("Team room", what); };
    const axe = async (p, what) => { await p.waitForTimeout(500); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((q) => `${q.help} (${q.id}), e.g. ${q.nodes[0].target.join(" ")}`))) bad(what, x); if (await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }) > 1) bad(what, "scrolls sideways"); };
    await a.goto(`${BASE}calculator.html#sheets`); await R(a).locator('[data-form="start"]').click(); await axe(a, "Starting a room"); await R(a).locator('[name="name"]').fill("Ana <b>"); await R(a).locator("form .primary").click(); await R(a).locator('[data-form="people"]').click(); const code = (await R(a).locator(".tr-join p b").last().innerText()).trim(); if (!/^[A-Z]{6}$/.test(code)) bad("Team room", `the code is "${code}"`);
    await b.goto(`${BASE}calculator.html?team=${code}#sheets`); await R(b).locator('[name="name"]').fill("Ben"); await axe(b, "Joining a room"); await R(b).locator("form .primary").click(); await R(b).locator('[data-form="people"]').waitFor();
    // What each device had before ends up on both
    for (const [n, p] of [["host", a], ["phone", b]]) { await until(`the ${n} doesn't have both sheets`, async () => (await saved(p, "ss-sheets")).entries.length === 2); await until(`the ${n} lost someone's note`, async () => { const t = (await saved(p, "ss-scout")).notes["2025:TEST"][101]; return /lift/.test(t.text) && /claw/.test(t.text) && t.rel === 4; }); }
    await until("old ticks from a phone land on the team's checklist", async () => !(await saved(a, "ss-checklist"))?.done?.length && !(await saved(b, "ss-checklist"))?.done?.length);
    // A new sheet, a note, and a tick while connected
    await b.locator('#sheets [data-m="t"]').fill("103"); await b.locator("#sheets [data-save]").first().click(); await until("a new sheet doesn't reach the host", async () => (await saved(a, "ss-sheets")).entries.some((e) => e.t === 103)); if (!/103/.test(await R(a).locator(".tr-news").innerText())) bad("Team room", "the host isn't told about a new sheet");
    await b.locator("#mt-tab-day").click(); await b.locator('#eventday [data-tick="battery"]').check(); await a.locator("#mt-tab-day").click(); await until("a tick doesn't reach the host", () => a.locator('#eventday [data-tick="battery"]').isChecked()); await a.locator("#eventday [data-reset]").click(); await until("a reset doesn't reach the phone", async () => !(await b.locator('#eventday [data-tick="battery"]').isChecked()));
    // A third person, robots shared out, and the host's page reloading
    await z.goto(`${BASE}calculator.html#sheets`); await R(z).locator('[data-form="join"]').click(); await R(z).locator('[name="name"]').fill("Cam"); await R(z).locator('[name="code"]').fill(code.toLowerCase()); await R(z).locator("form .primary").click(); await until("the third device doesn't catch up", async () => (await saved(z, "ss-sheets"))?.entries?.length === 3);
    await R(a).locator("[data-share]").click(); await until("sharing out robots doesn't work", async () => (await saved(b, "ss-sheets")).seat === "red1" && (await saved(z, "ss-sheets")).seat === "red2"); await axe(a, "People in the room");
 await a.reload(); await until("the room doesn't come back after the host reloads", async () => /3 people/.test(await R(a).innerText())); await until("the phone doesn't reconnect", async () => /3 people/.test(await R(b).innerText()));
    // Scrimmage: the phones add points on the host's scoreboard
    await a.locator("#mt-tab-time").click(); await a.locator('#matchtimer select[data-set="year"]').selectOption("2026"); await a.locator("[data-scrim-on]").check(); await a.locator('[data-team="red.0"]').fill("27254"); await a.locator('[data-team="blue.0"]').fill("<i>101</i>");
    await b.locator("#mt-tab-time").click(); await b.locator(".sb-pad").waitFor(); await z.locator("#mt-tab-time").click(); await z.locator('[data-side="blue"]').click(); const pts = (p, s) => p.locator(`[data-sb="${s}"] [data-sb-pts]`).innerText(), plus = (p) => p.locator(".sb-pad .sb-plus").first();
    await a.locator("[data-go]").click(); await until("the phone's clock doesn't start", async () => /Autonomous|Get ready/.test(await b.locator("[data-part-name]").innerText())); for (let i = 0; i < 5; i++) await plus(b).click(); for (let i = 0; i < 2; i++) await plus(z).click();
    await until("the scores differ between devices", async () => { const l = await Promise.all([a, b, z].map(async (p) => `${await pts(p, "red")}-${await pts(p, "blue")}`)); return +(await pts(a, "red")) > +(await pts(a, "blue")) && +(await pts(a, "blue")) > 0 && l[0] === l[1] && l[1] === l[2]; }); await axe(b, "Scoring from a phone"); await axe(a, "Scoreboard");
    await a.locator("[data-go]").click(); await a.locator("[data-final]").click(); if (!/Red wins/.test(await a.locator("[data-sb-win]").innerText())) bad("Scrimmage", "the winner isn't shown"); await until("the phone doesn't show the winner", async () => /Red wins/.test(await b.locator("[data-sb-win]").innerText())); if ((await a.locator("[data-scrim-list] tbody tr").count()) !== 2) bad("Scrimmage", "the standings are wrong"); await axe(a, "Scrimmage results"); await a.locator("[data-final]").click(); await until("the next match doesn't start at zero", async () => (await pts(b, "red")) === "0");
    // The host leaves for good. A phone takes over, and the other finds it.
    await a.goto("about:blank"); await A.done(); await R(b).locator("[data-takeover]").click({ timeout: 45000 }); await until("nobody can take over the room", async () => /people connected/.test(await R(b).innerText()) || /Only you/.test(await R(b).innerText())); for (let i = 0; i < 60 && !/2 people/.test(await R(z).innerText()); i++) await z.waitForTimeout(1000); if (!/2 people/.test(await R(z).innerText())) bad("Team room", "the others don't find the new host");
 await b.evaluate(() => { window.confirm = () => true; }); await R(b).locator("[data-leave]").click(); await until("closing the room doesn't tell the others", async () => /closed the room/.test(await R(z).innerText())); if ((await saved(z, "ss-sheets")).entries.length !== 3) bad("Team room", "leaving loses sheets"); await B.done(); await Z.done();
  });
  await test("Kilovolt's List Rush and science prompts", async () => {
    for (const [where, o] of [["Kilovolt", {}], ["Kilovolt (phone)", { width: 375, height: 800 }]]) {
      const { p, done } = await open("arcade/kilovolt.html", where, { ...o, storage: { "ss-kilovolt-opts": JSON.stringify({ topics: ["places"], length: 7 }) } }), O = p.locator(".overlay:not([hidden])"), add = async (x) => { await p.locator("#kv-in").fill(x); await p.keyboard.press("Enter"); };
      const check = async (v) => { await p.waitForTimeout(500); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`${where}, ${v}`, x); if (await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }) > 1) bad(`${where}, ${v}`, "scrolls sideways"); };
      await O.locator("[data-rush]").click(); await check("lists"); if ((await O.locator("[data-list]").count()) < 200) bad(where, "List Rush has too few lists"); await O.locator("[data-find]").fill("zzzz"); if (!/No list matches/.test(await O.locator("[data-none]").innerText())) bad(where, "a search with no results isn't explained"); await O.locator("[data-find]").fill("planet in"); await p.evaluate(() => new Promise((r) => { scrollTo({ top: 1500, behavior: "smooth" }); setTimeout(() => { document.querySelector('[data-list="s-planets"]').click(); r(); }, 80); })); await p.waitForTimeout(1500); /* picked while the page was still gliding */ if (!(await p.locator(".kv-timer").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; }))) bad(where, "the clock is off the screen when a list starts");
      await add("Mars"); await add("mars"); if (!/already have/.test(await p.locator(".kv-hint").innerText())) bad(where, "a repeat isn't explained"); await add("Pluto"); if (!/isn't on our list/.test(await p.locator(".kv-hint").innerText())) bad(where, "a wrong answer isn't explained"); await add("Satrun"); if ((await p.locator("[data-got]").innerText()) !== "2") bad(where, "found the wrong number of planets"); await check("List Rush");
      await p.locator("[data-stop]").click(); if (!/2 of 8/.test(await O.innerText()) || !/Uranus/.test(await O.innerText())) bad(where, "the List Rush result is wrong"); await check("List Rush result"); await O.locator("[data-primary]").click(); for (const x of ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]) await add(x); await O.getByText("You named every one!").waitFor();
      await O.locator("[data-lists]").click(); if (!/Best: 8 of 8/.test(await O.locator('[data-list="s-planets"]').textContent())) bad(where, "the best isn't saved"); await O.locator("[data-back]").click(); await O.locator("[data-settings]").click(); if (!(await O.locator('[data-topic="science"]').isChecked()) || (await O.locator('[data-topic="names"]').isChecked())) bad(where, "saved topics aren't kept, or new ones aren't on");
      await O.locator('[data-mix="stem"]').click(); await O.locator("[data-primary]").click(); for (let i = 0; i < 7; i++) { if (!/answers on our list/.test(await p.locator(".kv-sub").innerText())) bad(where, "Science & engineering asks about teams"); await p.locator("[data-skip]").click(); await p.locator("[data-next]").click(); }
      await O.locator("[data-settings]").click(); await O.locator("[data-back]").click(); await done();
    }
  });
  await test("Arcade modes: every second way to play starts, ends, and keeps its own best", async () => {
    // [game, mode, its name, keys a player might press, most game seconds it should need]
    const list = [["stackup", "blitz", "Blitz", [" "], 90], ["balance", "delivery", "Delivery", ["ArrowLeft", "ArrowRight"], 400], ["pitcrew", "checklist", "Checklist", ["1", "2", "3", "4"], 300], ["flywheel", "quick", "Quick Fire", [" "], 90], ["surgedash", "sprint", "Sprint", [" "], 65], ["overclock", "nofans", "No Fans", [" "], 200], ["signal", "lowbatt", "Low Battery", ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "], 900], ["mergelab", "orders", "Work Orders", ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"], 0], ["odometry", "return", "Return Trip", ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"], 0]];
    await Promise.all([0, 1, 2].map(async (lane) => { for (let i = lane; i < list.length; i += 3) {
      const [g, mode, name, keys, secs] = list[i], phone = i % 2 === 1, where = `${g} (${name})`, { p, done } = await open(`arcade/${g}.html`, where, { ...(phone ? { width: 390, height: 844 } : {}), storage: { [`ss-arcade-${g}`]: '{"value":7,"label":"7 test"}' } });
      const O = p.locator(".overlay:not([hidden])"); await O.locator(`[data-mode-pick="${mode}"]`).click();
      if (!new RegExp(name, "i").test(await O.locator("[data-record]").innerText())) bad(where, "the record doesn't switch to this mode"); if (/7 test/.test(await O.locator("[data-record]").innerText())) bad(where, "shows the classic best");
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad(where, "the menu is wider than the screen"); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${g}-menu.png` });
      await p.evaluate(() => scrollTo({ top: 900, behavior: "instant" })); await O.locator("[data-primary]").evaluate((b) => b.click()); await p.waitForTimeout(1200); let shot = false;
      const top = await p.evaluate(() => Arcade.current.stage.getBoundingClientRect().top); if (top < 60 || top > 500) bad(where, `the game starts off the screen (its top is at ${Math.round(top)})`);
      const over = () => p.evaluate(() => !Arcade.current.running && Arcade.current.overlayOpen());
      const end = Date.now() + 45000; let t = 0;
      while (!(await over()) && Date.now() < end) {
        // plays with random keys, and runs the game faster than real time
        t += await p.evaluate(([keys, secs]) => { const G = Arcade.current; if (!secs) { G.onKey({ key: keys[Math.floor(Math.random() * keys.length)], preventDefault() {} }); for (let i = 0; i < 60 && G.running; i++) G.update(1 / 120); return 0.5; }
          let n = 0; for (; n < 360 && G.running; n++) { if (n % 40 === 0) { const key = keys[Math.floor(Math.random() * keys.length)]; G.keys.clear(); if (Math.random() < 0.7) G.keys.add(key); G.onKey?.({ key, preventDefault() {} }); setTimeout(() => {}, 0); } G.update(1 / 120); } return n / 120; }, [keys, secs]);
        await p.waitForTimeout(secs ? 130 : 125); if (!shot && t > 4 && SHOTS) { shot = true; await p.screenshot({ path: `${SHOTS}/${g}-play.png` }); }
      }
      await p.waitForTimeout(1100); if (!(await over())) { bad(where, `the run never ends (${Math.round(t)} game seconds)`); await done(); continue; }
      if (secs && t > secs + 5) bad(where, `took ${Math.round(t)} game seconds to end`); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${g}-end.png` });
      if (!(await O.locator(".kicker").innerText()).toLowerCase().includes(name.toLowerCase())) bad(where, "the end card doesn't name the mode");
      const save = await p.evaluate(([g, m]) => [localStorage.getItem(`ss-arcade-${g}`), localStorage.getItem(`ss-arcade-${g}--${m}`)], [g, mode]), score = Number((await O.locator(".big-score").innerText()).replace(/[^\d]/g, ""));
      if (!/7 test/.test(save[0])) bad(where, "changed the classic best"); if (score > 0 && !save[1]) bad(where, "didn't save a best"); await done();
    } }));
  });
  await test("Daily and random puzzle boards", async () => {
    const names = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }, msg = (p) => p.locator("[data-msg]").innerText(), O = (p) => p.locator(".overlay:not([hidden])");
    const day = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const yesterday = { "ss-arcade-daily": JSON.stringify({ gridlock: { last: day(-1), streak: 2, days: 5 }, wireup: { last: day(-3), streak: 4, days: 4 } }), "ss-arcade-settings": '{"difficulty":"superEasy"}' };
    const solve = async (p, where) => { for (let i = 0; i < 40 && !(await O(p).count()); i++) { const m = (await msg(p)).match(/move (up|down|left|right)/); if (m) await p.keyboard.press(names[m[1]]); await p.waitForTimeout(550); } if (!(await O(p).count())) bad(where, "following the guide doesn't solve it"); };
    await Promise.all([async () => {
      const { p, done } = await open("arcade/gridlock.html", "Gridlock daily", { storage: yesterday }); if (!/2-day streak/.test(await O(p).innerText())) bad("Gridlock daily", "the menu doesn't show the streak");
      await O(p).locator("[data-daily]").click(); await p.waitForTimeout(700); const par = await p.locator("[data-hud=par]").innerText(); if (SHOTS) await p.screenshot({ path: `${SHOTS}/gridlock-daily.png` }); await solve(p, "Gridlock daily"); await p.waitForTimeout(400);
      const card = await O(p).innerText(); if (!/Daily streak: 3 days/.test(card)) bad("Gridlock daily", `the streak is wrong: ${card.slice(0, 150)}`); if (!/Perfect/.test(card)) bad("Gridlock daily", "following the guide isn't perfect, so par is wrong");
      await O(p).locator("[data-primary]").click(); await p.waitForTimeout(700); await solve(p, "Gridlock random"); await p.waitForTimeout(300); if (!/1 random board solved/.test(await O(p).innerText())) bad("Gridlock random", "isn't counted"); await done();
      const two = await open("arcade/gridlock.html", "Gridlock daily", { storage: { "ss-arcade-settings": '{"difficulty":"hard"}' } }); await O(two.p).locator("[data-daily]").click(); await two.p.waitForTimeout(400); if ((await two.p.locator("[data-hud=par]").innerText()) !== par) bad("Gridlock daily", "isn't the same board for everyone"); await two.done();
      const x = await open("arcade/gridlock.html", "Gridlock random", { storage: { "ss-arcade-settings": '{"difficulty":"extreme"}' } }), ms = await x.p.evaluate(() => { const t = performance.now(); document.querySelector("[data-random]").click(); return performance.now() - t; }); if (ms > 1500) bad("Gridlock random", `an Extreme board takes ${Math.round(ms)} ms to make`); await x.done();
    }, async () => {
      const boards = []; for (const difficulty of ["superEasy", "extreme"]) {
        const { p, done } = await open("arcade/wireup.html", "Wire Up daily", { storage: { ...yesterday, "ss-arcade-settings": JSON.stringify({ difficulty }) } }); await O(p).locator("[data-daily]").click(); await p.waitForTimeout(300); boards.push(await p.evaluate(() => Arcade.current.board().tiles.join()));
        if (difficulty === "superEasy") { // turn every tile the right way with the mouse
          const spots = await p.evaluate(() => { const b = Arcade.current.board(), r = Arcade.current.stage.getBoundingClientRect(), tile = Math.floor(700 / b.n), off = (760 - tile * b.n) / 2; return b.tiles.map((m, i) => { let k = 0, v = m; while (v !== b.solution[i]) { v = ((v << 1) | (v >> 3)) & 15; k++; } return [r.left + (off + (i % b.n + 0.5) * tile) / 760 * r.width, r.top + (off + (Math.floor(i / b.n) + 0.5) * tile) / 760 * r.height, k]; }); });
          for (const [x, y, k] of spots) for (let j = 0; j < k && !(await p.evaluate(() => Arcade.current.board().done)); j++) await p.mouse.click(x, y);
          await p.waitForTimeout(1200); if (!/Daily streak: 1 day\b/.test(await O(p).innerText().catch(() => ""))) bad("Wire Up daily", "solving it doesn't start a new streak");
        } await done();
      } if (boards[0] !== boards[1]) bad("Wire Up daily", "isn't the same board for everyone");
    }].map((f) => f()));
  });
  await test("Kilovolt's Short Circuit, A to Z, and Pass and Play", async () => {
    await Promise.all([["Kilovolt modes", {}], ["Kilovolt modes (phone)", { width: 375, height: 800 }]].map(async ([where, o]) => {
      const { p, done } = await open("arcade/kilovolt.html", where, o), O = p.locator(".overlay:not([hidden])"), add = async (x) => { await p.locator("#kv-in").fill(x); await p.keyboard.press("Enter"); }, hint = () => p.locator(".kv-hint").innerText();
      const check = async (v) => { await p.waitForTimeout(500); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${o.width ? "phone" : "wide"}-${v.replace(/\W+/g, "-")}.png`, fullPage: true }); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`${where}, ${v}`, x); if (await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }) > 1) bad(`${where}, ${v}`, "scrolls sideways"); };
      await check("menu");
      // Every Short Circuit question, many times over: exactly one of the four must be wrong
      for (const x of await p.evaluate(() => { const out = new Set(), k = window.KilovoltTest, fits = (n, id) => { const r = k.match(n, id); return !!r?.fits && !r.fuzzy; }; for (const id of Object.keys(window.KilovoltOdd)) for (let i = 0; i < 25; i++) { const q = k.modes().question(id, i % 2 ? 1 : 0.25); if (!q) { out.add(`${id} makes no question`); continue; } for (const a of q.options) if (fits(a.name, id) !== !a.odd) out.add(`${id}: ${a.name}`); if (new Set(q.options.map((a) => a.name)).size !== 4) out.add(`${id} repeats an answer`); } return [...out]; })) bad(where, `Short Circuit: ${x}`);
      const odd = (right) => p.evaluate((right) => { const id = window.KilovoltPrompts().length && document.querySelectorAll(".kv-odd b"); const text = `Name ${document.querySelector(".kv-prompt").textContent.replace(/^Which one is not /, "").replace(/\?$/, "")}.`, list = window.KilovoltFacts.find((f) => f.text === text); const i = [...id].findIndex((b) => !!window.KilovoltTest.match(b.textContent, list.id)?.fits !== right); return i + 1; }, right);
      await O.locator("[data-odd]").click(); await check("Short Circuit"); await p.keyboard.press(String(await odd(true))); if (!/^Yes!/.test(await hint())) bad(where, "the right tap isn't accepted"); await check("Short Circuit answer"); await p.locator("[data-next]").click();
      for (let i = 0; i < 3; i++) { await p.locator(`.kv-odd button:nth-child(${await odd(false)})`).click(); if (!/^Not that one/.test(await hint())) bad(where, "a wrong tap isn't explained"); await p.locator("[data-next]").click(); }
      if (!/1 right/.test(await O.innerText())) bad(where, "Short Circuit counts wrong"); await check("Short Circuit result"); await O.getByRole("button", { name: "Menu", exact: true }).click();
      await O.locator("[data-az]").click(); await O.locator('[data-list="w-countries"]').click(); await add("usa"); await add("Uganda"); if (!/already have United States for U/.test(await hint())) bad(where, "a used letter isn't explained"); await add("France"); await add("Qatar"); if ((await p.locator("[data-got]").innerText()) !== "3") bad(where, "A to Z counts wrong"); await check("A to Z");
      await p.locator("[data-stop]").click(); if (!/3 of \d+ letters/.test(await O.innerText())) bad(where, "the A to Z result is wrong"); await check("A to Z result"); await O.locator("[data-lists]").click(); if (!/Best: 3 of/.test(await O.locator('[data-list="w-countries"]').innerText())) bad(where, "the A to Z best isn't saved"); await O.locator("[data-back]").click();
      await O.locator("[data-pass]").click(); await O.locator('[data-name="0"]').fill("<b>Ann</b>"); await O.locator("[data-more]").click(); await check("Pass and Play players"); await O.locator("[data-lists]").click(); await O.locator('[data-list="n-birds"]').click();
      const who = () => p.locator(".kv-turn b").innerText(); if ((await who()) !== "<b>Ann</b>") bad(where, "a player's name isn't shown as typed"); await add("Owl"); if ((await who()) !== "Player 2") bad(where, "the turn doesn't pass"); await add("owls"); if (!/has been said/.test(await hint()) || (await who()) !== "Player 2") bad(where, "a repeat isn't caught"); await add("Crow"); await check("Pass and Play");
      for (let i = 0; i < 5 && (await p.locator("[data-give]").isVisible()); i++) await p.locator("[data-give]").click(); if (!/ wins!/.test(await O.innerText())) bad(where, "nobody wins"); await check("Pass and Play result");
      await O.locator("[data-setup]").click(); await O.locator("[data-back]").click(); await O.locator("[data-stats]").click(); if (!/Answers collected: 3 of/i.test(await O.innerText())) bad(where, "collected answers aren't counted"); await check("stats"); await O.locator("[data-primary]").click();
      await O.locator("[data-settings]").click(); await O.locator('[data-mix="gen"]').click(); await O.locator("[data-primary]").click(); if (!/answers on our list/.test(await p.locator(".kv-sub").innerText())) bad(where, "General knowledge asks about teams"); await done();
    }));
  });
  await test("Every game works with no internet", async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); await p.goto(BASE + "arcade.html"); await p.locator("#arcade-offline.ok").waitFor({ timeout: 60000 });
    if (!/Ready to play offline/.test(await p.locator("#arcade-offline").innerText())) bad("Arcade", "doesn't say it's ready to play offline"); await p.close(); await ctx.setOffline(true);
    const one = async (g) => {
      const q = await ctx.newPage(), missing = []; q.on("requestfailed", (r) => { if (r.url().startsWith(BASE)) missing.push(r.url().slice(BASE.length)); }); q.on("pageerror", (e) => { if (!/network error/i.test(e.message)) bad(`${g} offline`, e.message); });
      try { await q.goto(BASE + g); if (await q.evaluate(() => fetch("https://example.com", { mode: "no-cors" }).then(() => true, () => false))) bad(g, "the test isn't really offline"); await q.locator(".overlay.is-menu [data-primary]").click(); await q.locator(".overlay").waitFor({ state: "hidden" }); if (g.includes("kilovolt")) await q.locator("#kv-in").waitFor(); }
      catch (e) { bad(`${g} offline`, e.message.split("\n")[0]); }
      if (missing.length) bad(`${g} offline`, `not saved: ${[...new Set(missing)].slice(0, 3).join(", ")}`); await q.close();
    };
    for (let i = 0; i < GAMES.length; i += 3) await Promise.all(GAMES.slice(i, i + 3).map(one)); await ctx.close();
  });
  await test("The path planner checks for crashes", async () => {
    const plan = (pts, name) => ({ id: name, y: 2026, name, s: { routes: [{ h: 90, pts }] } });
    for (const [where, o] of [["path planner", {}], ["path planner (light phone)", { theme: "light", width: 375, height: 800 }]]) {
      const { p, done } = await open("calculator.html?season=2026#planner", where, { ...o, storage: { "ss-sheets": JSON.stringify({ year: 2026, plans: [plan([[-40, -62], [-40, -10], [0, -10, "S", 1]], "Crash"), plan([[-50, -62], [-50, 30]], "Clear"), plan([[-50, 10], [-50, 0]], "Friend"), plan([[-50, -62], [-50, 60], [-45, -60]], "Long")] }) } }), H = p.locator("#sheets"), found = H.locator("[data-found]");
      await found.locator("li").first().waitFor(); if (!/Hits the HIVE frame/.test(await found.innerText())) bad(where, `says "${await found.innerText()}"`); await found.locator("[data-showat]").first().click(); if (!/public class Crash extends OpMode/.test(await H.locator("[data-code]").innerText())) bad(where, "no Pedro Pathing code"); await H.locator('[data-lib="rr"]').click(); if (!/actionBuilder/.test(await H.locator("[data-code]").innerText())) bad(where, "no Road Runner code");
      await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("main", { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(where, x); if (await p.evaluate(() => { scrollTo(500, scrollY); const x = scrollX; scrollTo(0, scrollY); return x; }) > 1) bad(where, "scrolls sideways");
      await H.locator('[data-openplan="Clear"]').click(); await found.locator(".ok").waitFor(); await H.locator("[data-partner]").selectOption("Friend"); await found.locator("li").first().waitFor(); if (!/Runs into your partner/.test(await found.innerText())) bad(where, "doesn't see the partner"); await H.locator("[data-partner]").selectOption(""); await found.locator(".ok").waitFor();
      await H.locator('[data-openplan="Long"]').click(); await H.locator('[data-bot="v"]').fill("6"); await found.locator("li").first().waitFor(); if (!/autonomous is 30 s/.test(await found.innerText())) bad(where, "a slow robot isn't called too slow"); await done();
    }
  });
  await test("The match timer plays its recorded voice, and falls back to the device's", async () => {
    for (const [where, broken] of [["recorded voice", false], ["recordings that won't load", true]]) {
      const { p, done } = await open("404.html", "404"); if (broken) await p.route("**/assets/audio/**", (r) => r.fulfill({ status: 200, body: "not sound" }));
      await p.addInitScript(() => { window.__said = []; window.__clips = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__clips.push([performance.now(), this.buffer.duration]); return st.apply(this, a); }; Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => { window.__said.push(u.text); setTimeout(() => u.onstart?.(), 100); }, cancel() {}, resume() {}, getVoices: () => [{ name: "Test", lang: "en-US" }] } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
      await p.goto(`${BASE}calculator.html?season=2026#timer`); await p.locator("[data-go]").click(); await p.locator('.tm-face[data-part="auto"]').waitFor(); await p.waitForTimeout(2200);
      const got = await p.evaluate(() => [window.__clips, window.__said]); await p.locator("[data-go]").click();
      if (broken) { if (got[0].length || !got[1].join("|").startsWith("This match begins in|Three|Two|One|Go!")) bad(where, `the device said "${got[1].join("|")}"`); }
      else { const t = got[0].map((x) => x[0]), gap = t.slice(1).map((x, i) => (x - t[i]) / 1000); if (got[1].length || t.length !== 5 || got[0].some((x) => !(x[1] > 0.2)) || [3, 1, 1, 1].some((w, i) => Math.abs(gap[i] - w) > 0.4)) bad(where, `played ${t.length} clips, ${gap.map((x) => x.toFixed(1)).join(", ")} s apart, and the device said ${got[1].length}`);
        await p.evaluate(() => (window.__clips = [])); await p.locator(".tm-lines summary").click(); await p.locator("[data-hear]").first().click(); await p.waitForTimeout(500); if ((await p.evaluate(() => window.__clips.length)) !== 5) bad(where, "Hear it doesn't play the whole countdown"); }
      await done();
    }
  });
  await test("Friends can play an online match", async () => {
    // Stands in for the public matchmaking service, so the test never depends on it. The players' connection is real.
    const socks = new Map(), meet = (ws) => { const id = new URL(ws.url()).searchParams.get("id"); socks.set(id, ws); ws.onMessage((t) => { const m = JSON.parse(t), to = socks.get(m.dst); if (m.dst) (to || ws).send(JSON.stringify(to ? { ...m, src: id } : { type: "EXPIRE", src: m.dst })); }); ws.onClose(() => socks.delete(id)); ws.send('{"type":"OPEN"}'); };
    for (const g of ["stackup", "kilovolt", "gridlock"]) {
      const A = await open("404.html", "404"), B = await open("404.html", "404", { width: 390, height: 844 }); for (const x of [A, B]) await x.p.routeWebSocket(/peerjs\.com/, meet);
      const a = A.p, b = B.p; await a.goto(`${BASE}arcade/${g}.html`); await a.locator("[data-online]").click(); await a.locator(".on-card [data-primary]").click(); const code = await a.locator(".on-big").innerText();
      await b.goto(`${BASE}arcade/${g}.html?room=${code}`); await b.locator(".on-join button").click(); await a.locator(".on-list li").nth(1).waitFor();
      await a.waitForTimeout(900); await a.evaluate(axeSrc); for (const x of await a.evaluate(async () => (await window.axe.run("#game")).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad("Online room", x);
      if (g === "gridlock") { await a.locator("[data-lv]").selectOption("0"); await a.locator("[data-secs]").selectOption("60"); }
      await a.locator(".on-card [data-primary]").click();
      if (g === "gridlock") { // a puzzle race: same levels for everyone, points for each one solved
        await a.locator(".on-board").waitFor(); await a.waitForTimeout(4600); const lv = (p) => p.locator("[data-hud=level]").first().innerText();
        if ((await lv(a)) !== (await lv(b))) bad("Online Gridlock", "players started on different levels");
        const score = () => a.locator(".on-board .me b").innerText().then((t) => +t.replace(/\D/g, ""));
        for (let i = 0; i < 40 && !(await score()); i++) { const d = /move (up|down|left|right)/.exec(await a.locator("[data-msg]").innerText()); if (d) await a.keyboard.press({ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[d[1]]); await a.waitForTimeout(450); }
        if (!((await score()) > 100)) bad("Online Gridlock", "solving a level didn't score points"); await a.waitForTimeout(1200); if ((await lv(a)) === "1/40") bad("Online Gridlock", "didn't move on to the next level");
        for (const x of [a, b]) await x.getByText("Match over").waitFor({ timeout: 90000 });
      } else if (g === "stackup") for (const x of [a, b]) { await x.locator(".on-board").waitFor(); for (let i = 0; i < 60 && !(await x.locator(".overlay:not([hidden]) .on-list").count()); i++) { await x.keyboard.press("Space"); await x.waitForTimeout(250); } }
      else for (let i = 0; i < 7; i++) {
        await a.locator("#kv-in:visible").waitFor(); await b.locator("#kv-in:visible").waitFor(); if ((await a.locator(".kv-prompt").innerText()) !== (await b.locator(".kv-prompt").innerText())) bad("Online Kilovolt", "players got different prompts");
        for (const x of [a, b]) await x.locator("[data-skip]").click(); await b.getByText("Everyone's answers").waitFor(); await a.locator("[data-go]").click();
      }
      for (const x of [a, b]) await x.getByText("Match over").waitFor();
      await a.locator(".on-card [data-out]").click(); await a.waitForTimeout(800); if (!(await a.locator(".overlay.is-menu").count())) bad("Online", `Leave does not go back to the ${g} menu`);
      await A.done(); await B.done();
    }
  });
  await test("Losing the connection in an online match doesn't lose your game", async () => {
    const socks = new Map(); let down = false; const meet = (ws) => { const id = new URL(ws.url()).searchParams.get("id"); if (down) return ws.close(); socks.set(id, ws); ws.onMessage((t) => { const m = JSON.parse(t), to = socks.get(m.dst); if (m.dst) (to || ws).send(JSON.stringify(to ? { ...m, src: id } : { type: "EXPIRE", src: m.dst })); }); ws.onClose(() => socks.delete(id)); ws.send('{"type":"OPEN"}'); };
    const spy = () => { const R = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); window.__pcs.push(this); } }; };
    const all = []; for (const o of [{}, { width: 390, height: 844 }]) { const x = await open("404.html", "404", o); await x.p.routeWebSocket(/peerjs\.com/, meet); await x.p.addInitScript(spy); all.push(x); }
    const [a, b] = all.map((x) => x.p), score = (p, k) => p.locator(".on-board span").filter({ hasText: k }).locator("b").innerText().then((t) => +t.replace(/\D/g, ""));
    await a.goto(`${BASE}arcade/gridlock.html`); await a.locator("[data-online]").click(); await a.locator(".on-card [data-primary]").click(); const code = await a.locator(".on-big").innerText();
    await b.addInitScript(() => { let n = 0; window.__draws = () => n; new MutationObserver((l) => { for (const m of l) for (const q of m.addedNodes) { const el = q.querySelector?.(".on-nick"); if (el && ++n === 1) { el.focus(); el.value = "Bea"; el.dispatchEvent(new Event("input", { bubbles: true })); } } }).observe(document, { childList: true, subtree: true }); }); // types a name the moment the join screen appears, before the game draws its menu again
    await b.goto(`${BASE}arcade/gridlock.html?room=${code}`); await b.waitForFunction(() => window.__draws() > 1); await b.waitForTimeout(300); if ((await b.inputValue(".on-nick")) !== "Bea") bad("Online names", "a typed name was lost when the join screen was drawn again");
    await b.locator(".on-join button").click(); await b.locator("[data-ready]").click(); await a.getByText("Everyone is ready").waitFor();
    await a.locator("[data-lv]").selectOption("0"); await a.locator("[data-secs]").selectOption("60"); await a.locator(".on-card [data-primary]").click(); await b.locator(".on-board").waitFor(); await b.waitForTimeout(4600);
    const solve = async (min) => { for (let i = 0; i < 40 && (await score(b, "Bea")) <= min; i++) { const d = /move (up|down|left|right)/.exec(await b.locator("[data-msg]").innerText()); if (d) await b.keyboard.press({ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[d[1]]); await b.waitForTimeout(450); } return score(b, "Bea"); };
    const first = await solve(0); if (!first) bad("Online reconnect", "couldn't score before the drop"); await a.waitForTimeout(900);
    down = true; await b.evaluate(() => { window.__pcs.forEach((x) => x.close()); window.__pcs.forEach((x) => x.dispatchEvent(new Event("connectionstatechange"))); });
    await b.getByText("Keep playing!").waitFor(); if (await b.locator(".overlay:not([hidden]) .on-card").count()) bad("Online reconnect", "the game stopped when the connection dropped"); await a.getByText("(reconnecting)").waitFor({ timeout: 20000 });
    down = false; await b.getByText("Keep playing!").waitFor({ state: "detached", timeout: 20000 }); await a.getByText("(reconnecting)").waitFor({ state: "detached" });
    const second = await solve(first); if (second <= first) bad("Online reconnect", "couldn't keep scoring after reconnecting"); await a.waitForTimeout(1200); if ((await score(a, "Bea")) !== (await score(b, "Bea"))) bad("Online reconnect", `the host shows ${await score(a, "Bea")}, not ${await score(b, "Bea")}`);
    await a.getByText("Match over").waitFor({ timeout: 90000 }); await a.getByText("Bea wins!").waitFor(); await b.getByText("You win!").waitFor(); await b.locator("[data-ready]").click(); await a.getByText("Everyone is ready").waitFor();
    await a.locator(".on-card [data-primary]").click(); await b.locator(".on-board:not([hidden])").waitFor(); await b.waitForTimeout(4600); await b.locator(".on-board button").click(); await a.waitForFunction(() => document.querySelectorAll(".on-board .on-pic").length === 1); // leaving on purpose isn't a dropped connection
    for (const x of all) await x.done();
  });
  await test("Online names, pictures, reactions, and reconnecting", async () => {
    const socks = new Map(), meet = (ws) => { const id = new URL(ws.url()).searchParams.get("id"); socks.set(id, ws); ws.onMessage((t) => { const m = JSON.parse(t), to = socks.get(m.dst); if (m.dst) (to || ws).send(JSON.stringify(to ? { ...m, src: id } : { type: "EXPIRE", src: m.dst })); }); ws.onClose(() => socks.delete(id)); ws.send('{"type":"OPEN"}'); };
    const spy = () => { const R = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); window.__pcs.push(this); } }; };
    const all = []; for (const o of [{}, { width: 390, height: 844 }, { width: 375, height: 780, a11y: { text: 2 } }]) { const x = await open("404.html", "404", o); await x.p.routeWebSocket(/peerjs\.com/, meet); await x.p.addInitScript(spy); all.push(x); }
    const [a, b, c] = all.map((x) => x.p), names = (p) => p.locator(".on-list li > span").evaluateAll((l) => l.map((x) => x.firstChild.textContent.trim()).join("|"));
    const fit = async (p, what) => { await p.waitForTimeout(700); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || [...document.querySelectorAll(".on-card, .on-card *")].some((e) => e.getBoundingClientRect().right > innerWidth + 1))) bad("Online", `${what} is wider than the screen`); await p.evaluate(axeSrc); for (const x of await p.evaluate(async () => (await window.axe.run("#game")).violations.map((z) => `${z.help} (${z.id}), e.g. ${z.nodes[0].target.join(" ")}`))) bad(`Online: ${what}`, x); };
    const saw = (p, want) => p.waitForFunction((w) => [...document.querySelectorAll(".on-list li > span")].map((x) => x.firstChild.textContent.trim()).join("|") === w, want).catch(async () => bad("Online names", `expected ${want}, got ${await names(p)}`));
    await a.goto(`${BASE}arcade/stackup.html`); await a.locator("[data-online]").click();
    await a.fill(".on-nick", "5h1t"); await a.locator(".on-card [data-primary]").click(); if (!(await a.locator(".on-err").innerText())) bad("Online names", "a rude name was accepted");
    await a.fill(".on-nick", "Max"); await a.locator(".on-picbtn").click(); const first = await a.locator(".on-edit").innerHTML(); await a.locator('[data-step="3:1"]').click(); await a.locator('[data-set="0:1"]').click(); if ((await a.locator(".on-edit").innerHTML()) === first) bad("Online picture", "didn't change");
    await fit(a, "picture maker"); await a.locator(".on-card [data-primary]").click(); if ((await a.inputValue(".on-nick")) !== "Max") bad("Online names", "name was lost after editing the picture");
    await a.locator(".on-card [data-primary]").click(); const code = await a.locator(".on-big").innerText();
    for (const [p, n] of [[b, "Max"], [c, "Zoë"]]) { await p.goto(`${BASE}arcade/stackup.html?room=${code}`); await fit(p, "join screen"); await p.fill(".on-nick", n); await p.locator(".on-join button").click(); await p.locator(".on-big").waitFor(); }
    for (const p of [a, b, c]) await saw(p, "Max|Max 2|Zoë");
    await fit(c, "lobby"); await c.locator(".on-card [data-edit]").click(); await c.locator(".on-picbtn").click(); await fit(c, "picture maker on a small phone"); await c.locator("[data-rnd]").click(); await c.locator(".on-card [data-primary]").click(); await c.fill(".on-nick", "Kit"); await c.locator(".on-card [data-primary]").click();
    for (const p of [a, b, c]) await saw(p, "Max|Max 2|Kit");
    const pics = await Promise.all([a, b, c].map((p) => p.locator(".on-list .on-pic").evaluateAll((l) => l.map((x) => x.innerHTML).join("|")))); if (new Set(pics).size !== 1) bad("Online picture", "players see different pictures");
    await b.locator('[data-react="1"]').click(); for (const p of [a, c]) await p.waitForFunction(() => document.querySelectorAll("[data-re]")[1]?.textContent === "🎉");
    await b.evaluate(() => { window.__pcs.forEach((x) => x.close()); window.__pcs.forEach((x) => x.dispatchEvent(new Event("connectionstatechange"))); }); await b.getByText("Reconnecting").waitFor(); await b.locator(".on-big").waitFor(); for (const p of [a, b, c]) await saw(p, "Max|Kit|Max 2");
    await a.locator("[data-kick]").first().click(); await c.getByText("You were removed").waitFor(); await saw(b, "Max|Max 2");
    await a.locator(".on-card [data-out]").click(); await b.getByText("The room closed").waitFor();
    await b.reload(); if ((await b.inputValue(".on-nick")) !== "Max") bad("Online names", "name wasn't remembered");
    for (const x of all) await x.done();
  });
  for (const [label, o] of [["", {}], [" on a phone with large text", { width: 375, height: 780, a11y: { text: 2 } }]])
    await test(`Steel AI's tour reaches every stop${label}`, async () => {
      const { p, done } = await open("index.html?tour=site", "Tour", o); let n = 0, total = 99;
      while (n < total) {
        await p.waitForFunction((k) => { const m = document.querySelector(".ai-tour-count")?.textContent.match(/(\d+) of/); return m && +m[1] === k; }, n + 1);
        await p.waitForTimeout(1000); n++;
        const s = await p.evaluate(() => { const r = document.querySelector(".ai-tour-card").getBoundingClientRect(); return { total: +document.querySelector(".ai-tour-count").textContent.match(/of (\d+)/)[1], title: document.querySelector("#ai-tour-title").textContent, lost: document.querySelector(".ai-tour").classList.contains("no-target"), off: r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 }; });
        total = s.total; if (s.lost && n > 1) bad("Tour", `stop ${n} (${s.title}) has nothing to point at`); if (s.off) bad("Tour", `the card for stop ${n} (${s.title}) is off the screen`);
        await p.locator('[data-tour-act="next"]').click();
      }
      await p.waitForFunction(() => !document.querySelector(".ai-tour")); await done();
    });
  await test("Editor changes save and show up on the site", async () => {
    const c = JSON.parse(await readFile(path.join(ROOT, "content/content.json"), "utf8"));
    c.dev = { ...c.dev, passcodeHash: createHash("sha256").update(TEST_PASS).digest("hex") }; contentOverride = c;
    const { p, done } = await open("editor.html", "Editor");
    await p.fill("#pass", "not it"); await p.click(".ed-unlock"); await p.waitForFunction(() => document.querySelector("#lock-err")?.textContent);
    await p.fill("#pass", TEST_PASS); await p.click(".ed-unlock"); await p.locator("#nav").waitFor();
    const secs = await p.locator("#nav [data-sec]").evaluateAll((b) => b.map((x) => x.dataset.sec));
    for (const s of secs) { await p.click(`#nav [data-sec="${s}"]`); if (!(await p.locator("#panel h1").innerText()).trim()) bad("Editor", `${s} is empty`); }
    await p.click('#nav [data-sec="updates"]'); await p.locator(".ed-add").last().click();
    await p.locator('.ed-item.open [data-k="title"] input').last().fill("ROBOTTESTPOST");
    await p.locator(".ed-item.open").last().locator('[data-a="dup"]').click();
    await p.waitForFunction(() => (localStorage.getItem("ss-draft") || "").includes("ROBOTTESTPOST (copy)"));
    await p.goto(BASE + "media.html?preview=1"); await p.getByText("ROBOTTESTPOST", { exact: true }).first().waitFor({ state: "attached" });
    await done(); contentOverride = null;
  });
}

await browser.close(); server?.close();
console.log(problems.length ? `\n${problems.length} problem${problems.length === 1 ? "" : "s"} found.` : `\nEverything works (${passed.length} tests).`);
if (REPORT && problems.length) await writeFile(REPORT, `The automatic browser test found **${problems.length} problem${problems.length === 1 ? "" : "s"}** on ${LIVE || "the site"}.\n\n${problems.slice(0, 60).map((x) => `- ${x.replace(/@/g, "@\u200b")}`).join("\n")}\n`);
process.exit(problems.length ? 1 : 0);
