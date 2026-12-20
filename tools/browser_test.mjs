// Opens the site in a real browser and uses it the way a visitor would.
//
//   node tools/browser_test.mjs                 full test of this folder (starts its own small server)
//   node tools/browser_test.mjs --live URL      quick health check of a published site; changes nothing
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
async function serve() {
  const srv = http.createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname), file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(ROOT)) { r.writeHead(403).end(); return; }
    try {
      let body = p === "/content/content.json" && contentOverride ? JSON.stringify(contentOverride) : await readFile(file);
      r.writeHead(200, { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-store" }).end(body);
    } catch { r.writeHead(404).end("Not found"); }
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  return { base: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
}

/* ---------- Browser helpers ---------- */
const server = LIVE ? null : await serve();
const BASE = LIVE ? LIVE.replace(/\/?$/, "/") : server.base, origin = new URL(BASE).origin;
const browser = await chromium.launch();
const axeSrc = LIVE ? "" : await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

async function open(page, where, { theme = "dark", a11y = null, width = 1280, height = 850, storage = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", reducedMotion: "no-preference" });
  await ctx.addInitScript(([t, a, st]) => {
    try { if (!localStorage.getItem("ss-theme")) localStorage.setItem("ss-theme", JSON.stringify(t)); if (a) localStorage.setItem("ss-a11y", JSON.stringify(a)); for (const k in st) if (!localStorage.getItem(k)) localStorage.setItem(k, st[k]); } catch {}
    window.print = () => {}; window.open = () => null;
  }, [theme, a11y, storage]);
  // Nothing is ever sent anywhere (contact form, etc.). Reading FTCScout's public stats is fine on the live check.
  await ctx.route("**/*", (route) => {
    const q = route.request(), u = new URL(q.url());
    if (u.origin === origin) return q.method() === "GET" || q.method() === "HEAD" ? route.continue() : route.abort();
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
async function test(name, fn) { const n = problems.length; try { await fn(); } catch (e) { bad(name, e.message.split("\n")[0]); } if (problems.length === n) good(name); }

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
