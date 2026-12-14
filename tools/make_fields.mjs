// Draws the top-down field maps the autonomous sketcher uses, from the site's own 3D fields.
//
//   node tools/make_fields.mjs [year ...]      (no years = every season)
//
// Writes assets/img/fields/<year>.webp: 152 × 152 inches (the 144 in. field plus 4 in. of border on
// each side), audience at the bottom. Run it after adding or changing a season in fields3d.js.
// Needs playwright:  npm install --no-save --no-package-lock playwright@1 && npx playwright install chromium
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^([/\\])+/, "");
  try { const body = await readFile(join(ROOT, path)); res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error(e.message));
await page.goto(`${base}ftc.html`); // has the import map for three.js
const all = await page.evaluate(async () => (await import(new URL("assets/js/fields3d.js", location.href).href)).AVAILABLE_SEASONS);
const years = process.argv.slice(2).map(Number).filter((y) => all.includes(y));
await mkdir(join(ROOT, "assets/img/fields"), { recursive: true });
for (const y of years.length ? years : all) {
  const data = await page.evaluate(async (year) => (await import(new URL("assets/js/fields3d.js", location.href).href)).renderMap(year, 900), y);
  const buf = Buffer.from(data.split(",")[1], "base64");
  await writeFile(join(ROOT, `assets/img/fields/${y}.webp`), buf);
  console.log(`${y}.webp  ${Math.round(buf.length / 1024)} KB`);
}
await browser.close();
server.close();
