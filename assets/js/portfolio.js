/* ==========================================================================
   Steel Surge — Engineering portfolio check (Match tools page, "Portfolio" tab)
   Reads a portfolio PDF in the browser (nothing is uploaded), checks it against the
   manual's format rules (A201) and each award's criteria (section 6.3), and looks for
   evidence of what judges look for. It finds gaps; it can't judge quality.
   PDF text extraction: pdf.js, loaded from cdnjs only when a file is chosen. Text inside
   pictures (optional): Tesseract, loaded from jsDelivr only when that option is used.
   ========================================================================== */
(() => {
  "use strict";
  const host = document.getElementById("portfolio");
  if (!host) return;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
  const OPTS_KEY = "ss-portfolio";
  const opts = (() => { try { return { limit: 15, team: "", ocr: false, ...JSON.parse(localStorage.getItem(OPTS_KEY)) }; } catch { return { limit: 15, team: "", ocr: false }; } })();
  const saveOpts = () => { try { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); } catch {} };

  const { AREAS, SEASON, scoreArea, words, judgedPages, formatChecks, checkAwards, vagueClaims, priorities } = window.PortfolioRules; // portfolio-rules.js
  let ourTeam = "", roster = []; // our own students' full names (already on the Team page), so we can warn if they're in the PDF

  /* ---------------- UI ---------------- */
  host.innerHTML = `
    <div class="pf-card pf-intro">
      <div class="pf-intro-text">
        <span class="eyebrow">Engineering portfolio check</span>
        <h2>Is your portfolio ready for judging?</h2>
        <p class="muted">Drop in your portfolio as a PDF. It's read <b>on this device only</b> and never uploaded. You'll get a short list of what to fix first, a check of the official ${SEASON.label} rules and every award's criteria, and questions to practice.</p>
        <button type="button" class="btn sm ghost" data-sample>See a sample report</button>
      </div>
      <label class="pf-drop" data-drop>
        <input type="file" accept="application/pdf,.pdf" data-file class="sr-only">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6M9 15l3-3 3 3"/></svg>
        <b>Choose a PDF</b><span>or drop it here</span>
      </label>
      <div class="pf-opts">
        <label class="field"><span>Team number</span><input class="input" data-team inputmode="numeric" maxlength="6" placeholder="27254" value="${esc(opts.team)}"></label>
        <label class="field"><span>Content pages</span><input class="input" data-limit type="number" min="1" max="60" value="${esc(opts.limit)}"></label>
        <p class="fine">For ${SEASON.label}, the limit is ${SEASON.contentPages} content pages plus a cover. Using Google Docs, Word, or Canva? Download it as a PDF first.</p>
        <label class="pf-ocr-opt"><input type="checkbox" data-ocr${opts.ocr ? " checked" : ""}><span><b>Also read text inside pictures</b><small>Slower (a few seconds per page). The first time, it downloads a 7 MB text reader. Everything still stays on this device.</small></span></label>
      </div>
    </div>
    <div data-out></div>`;
  window.SS?.loadContent?.().then((c) => { if (!opts.team && c?.team?.number) { $("[data-team]", host).value = c.team.number; } ourTeam = String(c?.team?.number || ""); roster = (c?.members || []).map((m) => m.name).filter((n) => /\S \S{2,}/.test(n || "")); }).catch(() => {});
  $("[data-team]", host).addEventListener("input", (e) => { opts.team = e.target.value.replace(/\D/g, ""); saveOpts(); });
  $("[data-limit]", host).addEventListener("input", (e) => { opts.limit = Math.max(1, Number(e.target.value) || 15); saveOpts(); if (last) render(last, false); });
  $("[data-ocr]", host).addEventListener("change", (e) => { opts.ocr = e.target.checked; saveOpts(); });
  const drop = $("[data-drop]", host), file = $("[data-file]", host);
  file.addEventListener("change", () => { const f = file.files[0]; if (f) analyze(f); file.value = ""; }); // cleared, so choosing the same file again after an edit still works
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  // A PDF dropped anywhere on this tool counts. Without this, the browser would leave the page to open it.
  host.addEventListener("dragover", (e) => e.preventDefault());
  host.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) analyze(f); });

  /* ---------------- Reading the PDF ---------------- */
  let pdfjsP = null, last = null, runId = 0;
  const loadScript = (src) => new Promise((ok, fail) => { const s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous"; s.onload = ok; s.onerror = fail; setTimeout(fail, 45000); document.head.append(s); }); // a hanging connection counts as a failed one
  const loadPdfjs = () => (pdfjsP ||= loadScript(PDFJS + "pdf.min.js").then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js"; return window.pdfjsLib; })
    .catch(() => { pdfjsP = null; throw new Error("Couldn't load the PDF reader. Check your connection and try again."); }));
  async function analyze(f) {
    const out = $("[data-out]", host), id = ++runId;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { out.innerHTML = `<div class="pf-card pf-err" role="alert">That's not a PDF. Export your portfolio as a PDF and try again.</div>`; return; }
    if (f.size > 60 * 1024 * 1024) { out.innerHTML = `<div class="pf-card pf-err" role="alert">That file is over 60 MB. Try a compressed copy (most PDF tools have a "reduce size" option).</div>`; return; }
    out.innerHTML = `<div class="pf-card pf-loading" role="status"><span class="sc-spin"></span> Reading ${esc(f.name)}…</div>`;
    try {
      const lib = await loadPdfjs();
      const doc = await lib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise;
      const pages = [], sizes = [], fonts = [], links = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i), tc = await page.getTextContent(), vp = page.getViewport({ scale: 1 });
        sizes.push({ w: vp.width, h: vp.height });
        const f = { small: 0, total: 0 };
        for (const it of tc.items) { const n = (it.str || "").replace(/\s/g, "").length, pt = Math.hypot(it.transform[2], it.transform[3]); if (!n || !pt) continue; f.total += n; if (pt < SEASON.minPt - 0.3) f.small += n; }
        fonts.push(f);
        links.push((await page.getAnnotations().catch(() => [])).filter((a) => a.subtype === "Link" && a.url).length);
        pages.push(tc.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join("").replace(/[ \t]+/g, " ").trim());
      }
      if (id !== runId) return doc.destroy(); // another file was chosen meanwhile
      last?.doc?.destroy?.();
      last = { name: f.name, bytes: f.size, pages, sizes, fonts, links, ocr: pages.map(() => ""), ocrDone: false, doc, saved: false };
      if (opts.ocr) await readPictures(last, id); else render(last);
    } catch (e) { if (id === runId) out.innerHTML = `<div class="pf-card pf-err" role="alert">${esc(e.name === "PasswordException" ? "That PDF is locked with a password. Export a copy without one and try again." : e.name === "InvalidPDFException" ? "That file is damaged or isn't really a PDF. Export it again and try once more." : e.message || "Couldn't read that PDF.")}</div>`; }
  }

  /* ---------------- Text inside pictures (Tesseract, loaded only when asked) ----------------
     Each page is drawn to a canvas and read. Only lines that aren't already in the page's
     real text are kept, so normal text isn't counted twice. */
  const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/";
  let tessP = null;
  const loadTess = () => (tessP ||= loadScript(TESS + "tesseract.min.js").then(() => window.Tesseract).catch(() => { tessP = null; throw new Error("Couldn't load the picture reader. Check your connection and try again."); }));
  const wordSet = (t) => new Set((t.toLowerCase().match(/[a-z0-9][a-z0-9'’-]{2,}/g) || []));
  function newLines(ocrText, pageText) {
    const known = wordSet(pageText), keep = [];
    for (const line of ocrText.split("\n")) {
      const w = line.toLowerCase().match(/[a-z0-9][a-z0-9'’-]{2,}/g) || [];
      if (w.length < 2) continue;
      const letters = (line.match(/[A-Za-z]/g) || []).length;
      if (letters / Math.max(1, line.replace(/\s/g, "").length) < 0.6) continue; // mostly symbols: probably a misread drawing
      if (w.filter((x) => known.has(x)).length / w.length < 0.5) keep.push(line.trim());
    }
    return keep.join("\n");
  }
  async function readPictures(data, id = runId) {
    const out = $("[data-out]", host);
    let cancelled = false, worker = null, skip; const skipped = new Promise((ok) => { skip = ok; }); // Skip works while something is still loading, too
    const status = (html) => { if (id === runId) out.innerHTML = `<div class="pf-card pf-loading pf-ocr-prog">${html}<button type="button" class="btn sm ghost" data-skip>Skip</button></div>`; out.querySelector("[data-skip]")?.addEventListener("click", () => { cancelled = true; skip(null); }); };
    try {
      status(`<span class="sc-spin"></span> Getting the picture reader ready (first time only, about 7 MB)…`);
      const T = await Promise.race([loadTess(), skipped]), making = T?.createWorker("eng", 1, { workerPath: TESS + "worker.min.js", corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1", langPath: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int" });
      worker = making ? await Promise.race([making, skipped]) : null; if (making && !worker) making.then((w) => w.terminate()).catch(() => {});
      const n = data.doc.numPages, t0 = performance.now();
      for (let i = 1; i <= n && !cancelled && id === runId; i++) {
        const left = i > 1 ? Math.round(((performance.now() - t0) / (i - 1)) * (n - i + 1) / 1000) : null;
        status(`<span class="sc-spin"></span><span>Reading pictures: page ${i} of ${n}${left ? ` · about ${left}s left` : ""}</span><span class="pf-prog"><i style="width:${Math.round(((i - 1) / n) * 100)}%"></i></span>`);
        const page = await data.doc.getPage(i), vp0 = page.getViewport({ scale: 1 }), scale = Math.min(2.2, 1800 / vp0.width), vp = page.getViewport({ scale });
        const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
        const read = await Promise.race([worker.recognize(cv), skipped]); if (!read) break; const r = read.data;
        data.ocr[i - 1] = newLines(r.text || "", data.pages[i - 1]);
        cv.width = cv.height = 0;
      }
      data.ocrDone = !cancelled;
    } catch (e) { data.ocrError = e.message; }
    finally { try { await worker?.terminate(); } catch {} }
    if (id === runId) render(data);
  }

  /* ---------------- History (this device only) ---------------- */
  const HIST_KEY = "ss-portfolio-history";
  const history = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY)) || []; } catch { return []; } };
  const saveHistory = (h) => { try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(-30))); } catch {} };
  const shortDay = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  /* A made-up portfolio, so visitors can see what a report looks like */
  const SAMPLE = [
    "Team 12345 · The Sample Bots\nEngineering Portfolio 2026–27\nTable of contents",
    "About our team\nWe are nine students in three subteams: mechanical, software, and outreach. Our captain runs a weekly meeting where we track our goals. Our season timeline lists every milestone. New members shadow a lead for a month.",
    "Intake design process\nRequirements: pick up a ball in under 1 second. We brainstormed four ideas and compared them in a decision matrix. Our first prototype was cardboard and it jammed. We learned that the rollers were too far apart. Version 2 picked up 18 of 20 balls in testing. The final intake is really reliable and much faster.",
    "Launcher\nOur launcher is a unique custom flywheel. We calculated the gear ratio from the wheel speed we needed. The adjustable hood lets us score from anywhere. We redesigned it three times because the first version was too heavy.",
    "Software and control\nOdometry tracks where the robot is, which solves the problem of drifting when wheels slip. A camera detects AprilTags. Our lift uses a PID controller. Our autonomous worked in 8 out of 10 practice runs.",
    "Outreach\nWe ran robot demos at the library and reached 150 students over 40 outreach hours. We met many people at the science fair. We visited a local company and talked with two engineers about our design.",
  ];
  $("[data-sample]", host).addEventListener("click", () => { runId++; last = { name: "Sample portfolio (made up)", sample: true, team: "12345", pages: SAMPLE, ocr: SAMPLE.map(() => ""), sizes: SAMPLE.map(() => ({ w: 612, h: 792 })), fonts: SAMPLE.map((t, i) => ({ small: i === 3 ? 90 : 0, total: t.length })), links: [], bytes: 3.2e6, ocrDone: false }; render(last); });

  function render(data, jump = true) {
    const { name, pages, ocr } = data;
    const out = $("[data-out]", host), team = (data.team || opts.team || $("[data-team]", host).value || "").trim(), limit = opts.limit;
    const all = pages.map((t, i) => (ocr[i] ? `${t}\n${ocr[i]}` : t)); // real text + text read from pictures
    const wc = pages.map(words), ocrWc = ocr.map(words), totalWords = wc.reduce((a, b) => a + b, 0), picWords = ocrWc.reduce((a, b) => a + b, 0);
    if (totalWords + picWords < 40) {
      out.innerHTML = `<div class="pf-card pf-err"><b>We couldn't find any text in this PDF.</b> It may be scanned pages or images of text. ${data.ocrDone ? "Even reading the pictures found almost nothing. Try exporting" : "Read the text inside its pictures instead, or export"} it again from Google Docs, Word, or Canva as a PDF with real text (not "flattened" or "print as image").
        ${!data.ocrDone && data.doc ? `<div class="pf-sum-actions"><button type="button" class="btn sm primary" data-readpics>Read text in pictures</button></div>` : ""}</div>`;
      $("[data-readpics]", out)?.addEventListener("click", () => readPictures(data));
      return;
    }
    // Format checks
    const checks = [];
    checks.push(...formatChecks({ pages: all, sizes: data.sizes, fonts: data.fonts, links: data.links, bytes: data.bytes, team, limit, roster: team === ourTeam ? roster : [] }));
    const dense = wc.map((n, i) => (n + ocrWc[i] > 650 ? i + 1 : 0)).filter(Boolean), empty = wc.map((n, i) => (i && n + ocrWc[i] < 15 ? i + 1 : 0)).filter(Boolean);
    if (dense.length) checks.push(["warn", `Page${dense.length === 1 ? "" : "s"} ${dense.join(", ")} ${dense.length === 1 ? "is" : "are"} very text-heavy (over 650 words). Judges skim: trade some text for a labeled picture or a table.`]);
    const picPages = ocrWc.map((n, i) => (n >= 8 ? i + 1 : 0)).filter(Boolean);
    if (data.ocrDone || picWords) checks.push(["info", picPages.length ? `Read about ${picWords.toLocaleString()} words from pictures on page${picPages.length === 1 ? "" : "s"} ${picPages.join(", ")}. Quotes from pictures are marked; check them, since picture reading can misread words.` : "Read the pictures on every page: no extra text found in them."]);
    else if (empty.length) checks.push(["info", `Page${empty.length === 1 ? "" : "s"} ${empty.join(", ")} ${empty.length === 1 ? "has" : "have"} almost no readable text. That's fine for full-page pictures, but if they contain text, use "Read text in pictures" above.`]);
    if (data.ocrError) checks.push(["warn", `Pictures couldn't be read: ${data.ocrError}`]);
    checks.push(["info", `About ${totalWords.toLocaleString()} words of text, averaging ${Math.round(totalWords / pages.length)} per page.`]);
    // Areas
    // The cover and pages past the limit aren't judged, so only "Clarity and story" may use the cover
    const judged = judgedPages(all, limit), areas = AREAS.map((a) => scoreArea(a, a.id === "story" ? all.map((t, i) => judged[i] || (i ? "" : t)) : judged, pages));
    const { awards, control, inspire } = checkAwards(judged), vague = vagueClaims(judged), todo = priorities(checks, awards, areas, vague);
    const overall = Math.max(0, Math.round(areas.reduce((s, a) => s + a.score * (a.id === "story" ? 0.5 : 1), 0) / (areas.length - 0.5)));
    const mood = overall >= 80 ? "Plenty of evidence" : overall >= 60 ? "A solid start" : overall >= 40 ? "Some big gaps" : "Early draft";
    const icon = { ok: "✓", warn: "!", bad: "✕", info: "i" };
    const weakest = [...areas].filter((a) => a.id !== "story").sort((a, b) => a.score - b.score)[0];
    // Progress since the last check on this device (saved once per check, not when the page limit changes)
    // Only checks made with the current rules are comparable (v: 2 = award criteria, cover not counted)
    let hist = history().filter((h) => h.v === 2); const prev = hist[hist.length - 1];
    const entry = { v: 2, at: Date.now(), name, overall, pages: pages.length, pics: !!data.ocrDone, areas: Object.fromEntries(areas.map((a) => [a.id, a.score])) };
    if (!data.saved && !data.sample) { hist.push(entry); saveHistory(hist); data.saved = true; data.prev = prev || null; }
    hist = history().filter((h) => h.v === 2);
    const before = data.prev, delta = before ? overall - before.overall : 0;
    const moves = before ? areas.map((a) => [a, a.score - (before.areas?.[a.id] ?? a.score)]).filter(([, d]) => d).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3) : [];
    const spark = (() => { const pts = hist.slice(-10).map((h) => h.overall); if (pts.length < 2) return ""; const W = 140, H = 34; return `<svg class="pf-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evidence score over your last ${pts.length} checks: ${pts.join(", ")}"><polyline points="${pts.map((v, i) => `${(i * (W - 6)) / (pts.length - 1) + 3},${H - 3 - (v / 100) * (H - 6)}`).join(" ")}"/></svg>`; })();
    // Page map: which award areas each page gives evidence for
    const map = pages.map((_, i) => areas.filter((a) => a.id !== "story").map((a) => a.perPage[i].length));
    const idle = map.map((r, i) => (judged[i] && r.every((x) => !x) ? i + 1 : 0)).filter(Boolean);
    const thin = areas.filter((a) => a.id !== "story").map((a) => [a, a.perPage.filter((x) => x.length).length]).filter(([, n]) => n === 1);
    out.innerHTML = `
      <div class="pf-card pf-summary">
        <div class="pf-ring" role="img" aria-label="Evidence score ${overall} out of 100"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="50"/><circle class="val" cx="60" cy="60" r="50" pathLength="100" style="stroke-dasharray:${overall} 100"/></svg><div><b>${overall}</b><span>Evidence</span></div></div>
        <div class="pf-sum-text"><span class="eyebrow">${esc(name)}${data.ocrDone ? " · pictures read" : ""}</span><h3>${mood}</h3>
          <p class="muted">This score counts how much evidence we found, not how good it is. Your thinnest area is <b>${esc(weakest.name)}</b>.</p>
          <div class="pf-sum-actions"><button type="button" class="btn sm" data-copy>Copy report</button><button type="button" class="btn sm ghost" data-print>Print</button>${!data.ocrDone && data.doc ? `<button type="button" class="btn sm ghost" data-readpics>Read text in pictures</button>` : ""}<label class="btn sm ghost">Check another PDF<input type="file" accept="application/pdf,.pdf" data-file2 class="sr-only"></label></div></div>
        <ul class="pf-bars">${areas.map((a) => `<li><a href="#pf-${a.id}"><span>${esc(a.name)}</span><i style="--v:${a.score}%"></i><b>${a.score}</b></a></li>`).join("")}</ul>
      </div>
      ${todo.length ? `<div class="pf-card"><h3 class="pf-h">Fix these first</h3><ol class="pf-todo">${todo.map((x) => `<li><span class="pf-tag ${x.level === "Must fix" ? "must" : x.level === "Big win" ? "win" : ""}">${x.level}</span><span>${esc(x.text)}</span></li>`).join("")}</ol></div>` : ""}
      <div class="pf-card"><h3 class="pf-h">${SEASON.label} rule check</h3><p class="muted pf-sub">From rule A201 in the Competition Manual.</p><ul class="pf-checks">${checks.map(([k, t]) => `<li class="${k}"><i aria-hidden="true">${icon[k]}</i><span>${esc(t)}</span></li>`).join("")}</ul></div>
      <div class="pf-card" id="pf-awards"><h3 class="pf-h">Award by award</h3>
        <p class="muted pf-sub">The manual's own criteria for each judged award, and where we found something about each one. A check mark means the topic is there, not that you'd win. Only Think, Control, and Inspire require a portfolio. For the others, your interview and robot count too.</p>
        <div class="pf-awards">${awards.map((a) => `<details class="pf-award"><summary><b>${a.name}</b><span class="pf-tag ${a.met === a.required ? "win" : ""}">${a.met}/${a.required} required</span>${a.portfolio ? `<small>Portfolio required</small>` : ""}</summary>
          <p class="muted">${esc(a.about)} <small>(Section ${a.sec})</small></p>
          <ul class="pf-crit">${a.criteria.map((c) => `<li class="${c.status}"><i aria-hidden="true">${{ met: "✓", part: "~", none: "✕", ask: "?" }[c.status]}</i><div><b>${esc(c.text)}</b> <small>${c.req ? "Required" : "Encouraged"} · ${{ met: "found", part: "partly found", none: "not found", ask: "check this yourself" }[c.status]}</small>
            ${c.found.length ? `<span>${c.found.map((f) => `${esc(f.label)} (p. ${f.pages.slice(0, 5).join(", ")}${f.pages.length > 5 ? "…" : ""})`).join(" · ")}</span>` : ""}
            ${c.status === "ask" ? `<span>${esc(c.ask)}</span>` : c.status !== "met" ? `<span class="pf-fix">${c.gaps.length && c.status === "part" ? `Missing: ${esc(c.gaps.join(", "))}. ` : ""}${esc(c.fix)}</span>` : ""}</div></li>`).join("")}</ul></details>`).join("")}
          <div class="pf-award pf-inspire"><b>Inspire</b> <small>Portfolio required</small><p class="muted">The top award needs you to be a strong contender in all three groups:</p><ul class="pf-crit">${inspire.map((g) => `<li class="${g.got.length ? "met" : "none"}"><i aria-hidden="true">${g.got.length ? "✓" : "✕"}</i><div><b>${g.name}</b><span>${g.got.length ? `Required topics found for ${g.got.join(", ")}` : `Cover every required topic for ${g.from}`}</span></div></li>`).join("")}</ul></div></div>
      </div>
      ${control.length ? `<div class="pf-card"><h3 class="pf-h">Control parts table</h3><p class="muted pf-sub">The Control Award needs all three for <b>every</b> sensor and control method. Numbers are pages. A dash means we couldn't find it near where you mention the part.</p>
        <div class="pf-map-wrap"><table class="pf-control"><thead><tr><th scope="col">Part</th><th scope="col">Named</th><th scope="col">Challenge it solves</th><th scope="col">What it does</th></tr></thead><tbody>${control.map((c) => `<tr><th scope="row">${esc(c.name)}</th>${[c.named, c.challenge, c.does].map((p) => `<td class="${p.length ? "" : "gap"}">${p.length ? `p. ${p.slice(0, 5).join(", ")}${p.length > 5 ? "…" : ""}` : "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>` : ""}
      ${vague.length ? `<div class="pf-card"><h3 class="pf-h">Claims that need a number</h3><p class="muted pf-sub">Judges believe data. Back these up with a count, time, or percentage.</p><ul class="pf-found">${vague.map((v) => `<li><q>${esc(v.text)}</q><small>page ${v.page}</small></li>`).join("")}</ul></div>` : ""}
      ${data.sample ? "" : `<div class="pf-card pf-progress">
        <div><h3 class="pf-h">Your progress</h3>
          ${before ? `<p><b class="pf-delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}">${delta > 0 ? "+" : ""}${delta}</b> since your last check on ${shortDay(before.at)} (${esc(before.name)}): ${before.overall} → ${overall}.</p>
            ${moves.length ? `<ul class="pf-moves">${moves.map(([a, d]) => `<li class="${d > 0 ? "up" : "down"}">${esc(a.name)} <b>${d > 0 ? "+" : ""}${d}</b></li>`).join("")}</ul>` : `<p class="muted">No change in any area.</p>`}`
          : `<p class="muted">This is your first check on this device. Check again after you revise and you'll see what improved.</p>`}
        </div>
        <div class="pf-hist">${spark}${hist.length > 1 ? `<small>${hist.length} checks saved on this device</small><button type="button" class="pf-link" data-clearhist>Clear history</button>` : ""}</div>
      </div>`}
      <div class="pf-card pf-mapcard">
        <h3 class="pf-h">Page map</h3>
        <p class="muted">Which award areas each page gives evidence for. Darker means more.</p>
        <div class="pf-map-wrap"><table class="pf-map"><thead><tr><th scope="col">Page</th>${areas.filter((a) => a.id !== "story").map((a) => `<th scope="col" title="${esc(a.name)}">${esc({ eng: "Engineering", design: "Design", control: "Control", outreach: "Outreach", team: "Team & plan" }[a.id] || a.name)}</th>`).join("")}</tr></thead>
          <tbody>${map.map((r, i) => `<tr><th scope="row">${i + 1}</th>${r.map((n, k) => { const a = areas.filter((x) => x.id !== "story")[k]; return `<td style="--a:${Math.min(1, n / 3)}" title="Page ${i + 1} · ${esc(a.name)}: ${n ? esc(a.perPage[i].join(", ")) : "nothing"}">${n ? `<span>${n}</span>` : ""}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>
        ${idle.length || thin.length ? `<ul class="pf-map-notes">${idle.length ? `<li>Page${idle.length === 1 ? "" : "s"} ${idle.join(", ")} ${idle.length === 1 ? "doesn't" : "don't"} show evidence for any award area. If ${idle.length === 1 ? "it's" : "they're"} mostly pictures, add captions that explain them.</li>` : ""}${thin.map(([a]) => `<li><b>${esc(a.name)}</b> appears on only one page. Judges notice depth: connect it to other sections.</li>`).join("")}</ul>` : ""}
      </div>
      ${areas.map((a) => `
      <section class="pf-card pf-area" id="pf-${a.id}">
        <header><div><h3 class="pf-h">${esc(a.name)}</h3><small>${esc(a.award)}</small></div><b class="pf-score ${a.score >= 70 ? "ok" : a.score >= 45 ? "mid" : "low"}">${a.score}</b></header>
        <p class="muted">${esc(a.blurb)}</p>
        <div class="pf-cols">
          <div><h4>What we found</h4>${a.found.length ? `<ul class="pf-found">${a.found.map((x) => `<li><b>${esc(x.label)}</b> <small>p. ${x.pages.slice(0, 6).join(", ")}${x.pages.length > 6 ? "…" : ""}</small>${x.quote ? `<q>${esc(x.quote)}</q>${x.fromPic || x.pages.length > 1 ? `<small class="pf-qp">${x.fromPic ? "read from a picture, " : ""}${x.pages.length > 1 || x.fromPic ? `page ${x.qp}` : ""}</small>` : ""}` : ""}</li>`).join("")}</ul>` : `<p class="muted">Nothing yet. This is the biggest gap.</p>`}</div>
          <div><h4>To strengthen</h4>${a.missing.length ? `<ul class="pf-missing">${a.missing.map((x) => `<li><b>${esc(x.label)}</b><span>${esc(x.tip)}</span></li>`).join("")}</ul>` : `<p class="muted">Every signal we look for is here. Make sure it's backed by pictures and numbers.</p>`}
            <h4>Judges may ask</h4><ul class="pf-ask">${a.ask.map((q) => `<li>${esc(q)}</li>`).join("")}</ul></div>
        </div>
      </section>`).join("")}
      <p class="fine">This check looks for evidence in your portfolio's text${data.ocrDone ? " and the text in its pictures" : ""}. It can't judge quality or replace real feedback. Have a mentor or another team read it too. The rules here are from the ${SEASON.label} Competition Manual. Team Updates can change them, so check the latest version.</p>`;
    $("[data-file2]", out).addEventListener("change", (e) => e.target.files[0] && analyze(e.target.files[0]));
    $("[data-print]", out).addEventListener("click", () => { $$(".pf-award", out).forEach((d) => { if (d.tagName === "DETAILS") d.open = true; }); print(); });
    $("[data-readpics]", out)?.addEventListener("click", () => { data.saved = false; readPictures(data); });
    $("[data-clearhist]", out)?.addEventListener("click", () => { if (!confirm("Clear the saved check history on this device?")) return; saveHistory([]); data.prev = null; render(data); });
    $("[data-copy]", out).addEventListener("click", async (e) => {
      const txt = [`Portfolio check: ${name}`, `Evidence score ${overall}/100 (${mood})${before ? ` · ${delta >= 0 ? "+" : ""}${delta} since ${shortDay(before.at)}` : ""}`, "", "FIX THESE FIRST", ...todo.map((x, i) => `${i + 1}. [${x.level}] ${x.text}`), "", "RULE CHECK", ...checks.map(([k, t]) => `[${k}] ${t}`), "", "AWARDS", ...awards.flatMap((a) => [`${a.name}: ${a.met}/${a.required} required topics found`, ...a.criteria.filter((c) => c.fix && c.status !== "met").map((c) => `  - ${c.text}: ${c.fix}`)]), "", "EVIDENCE", "", ...areas.flatMap((a) => [`${a.name}: ${a.score}/100`, ...a.found.map((x) => `  + ${x.label} (p. ${x.pages.join(", ")})`), ...a.missing.map((x) => `  - ${x.label}: ${x.tip}`), ""])].join("\n");
      try { await navigator.clipboard.writeText(txt); e.target.textContent = "Copied!"; } catch { e.target.textContent = "Couldn't copy"; }
    });
    if (jump) out.querySelector(".pf-summary").scrollIntoView({ behavior: document.documentElement.classList.contains("no-motion") ? "auto" : "smooth", block: "start" });
  }
})();
