// Before/after performance benchmark (Dec 25, 2026). Replays a recruiter's visit against two copies of the site under the
// same emulated phone or desktop, network, cache and content, alternating the order each round, and prints the median
// (min to max) of every measure. No dependencies beyond the Playwright already installed.
//
//   git worktree add /tmp/before origin/main
//   node tools/perf-bench.mjs --before /tmp/before --after . --profile mobile --runs 5 [--theme dark] [--json out.json]
//
//   node tools/perf-bench.mjs --cold-warm [--after .] [--profile desktop] [--runs 5]
// compares a first visit with a second one from the browser cache, on one copy of the site: load, then the first preview.
//
// Phone: 390x844 at 3x, 4x CPU slowdown, 150 ms round trip, 1.6 Mbps. Desktop: 1440x900, 40 ms, 10 Mbps. Interaction times
// are lab timings from this machine, not real visitors' INP. Run nothing else at the same time.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { network, chromium, SITE, PROFILES } from "./perf-serve.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const profile = arg("profile", "mobile"), runs = +arg("runs", 5), theme = arg("theme", "dark");
const { rtt, kbps, cpu, ...device } = PROFILES[profile];
const coldWarm = process.argv.includes("--cold-warm");
if (!coldWarm && !arg("before")) { console.error("Give --before <folder>, or --cold-warm to compare first and second visits."); process.exit(2); }
const sides = coldWarm ? { site: resolve(arg("after", ".")) } : { before: resolve(arg("before")), after: resolve(arg("after", ".")) };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function watch() {
  const p = (window.__perf = { lcp: null, cls: 0, tasks: [], events: [] });
  const on = (type, fn, more) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...more }); } catch {} };
  on("largest-contentful-paint", (e) => { p.lcp = { t: e.startTime, what: e.url ? e.url.split("/").pop() : `${e.element?.tagName} "${(e.element?.textContent ?? "").trim().slice(0, 30)}"` }; });
  on("layout-shift", (e) => { if (!e.hadRecentInput) p.cls += e.value; });
  on("longtask", (e) => p.tasks.push([e.startTime, e.duration]));
  document.fonts?.addEventListener("loadingdone", () => { p.fonts = performance.now(); });
  on("event", (e) => { if (e.interactionId) p.events.push([e.name, e.duration]); }, { durationThreshold: 16 });
}
const kind = (u) => (/video/.test(u) ? "video" : /\.webp/.test(u) ? "image" : /fonts\.g/.test(u) ? "font" : /\.pdf/.test(u) ? "resume" : "page");

async function visit(dir) {
  const net = await network(dir, { rtt, kbps }), m = {};
  const browser = await chromium.launch({ args: net.args, proxy: net.proxy });
  try {
    const ctx = await browser.newContext({ ...device, colorScheme: theme }); await ctx.addInitScript(watch);
    let page, seen;
    const open = async (url) => {
      page = await ctx.newPage(); seen = new Map(); const mine = seen, cdp = await ctx.newCDPSession(page); await cdp.send("Network.enable");
      if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
      cdp.on("Network.requestWillBeSent", (e) => { if (/^https/.test(e.request.url)) mine.set(e.requestId, { url: e.request.url, bytes: 0 }); });
      cdp.on("Network.requestServedFromCache", (e) => mine.delete(e.requestId));
      cdp.on("Network.dataReceived", (e) => { const r = mine.get(e.requestId); if (r) r.bytes += e.encodedDataLength; });
      await page.goto(url, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready.then(() => 0)); await wait(1200);
    };
    const kb = (k) => [...seen.values()].filter((r) => !k || kind(r.url) === k).reduce((a, r) => a + r.bytes, 0) / 1024;
    const load = (tag) => page.evaluate(() => {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
      return { fcp, lcp: __perf.lcp.t, what: __perf.lcp.what, cls: __perf.cls, tbt: __perf.tasks.reduce((a, [, d]) => a + Math.max(0, d - 50), 0), fonts: __perf.fonts };
    }).then((r) => { m[`${tag} FCP ms`] = r.fcp; m[`${tag} LCP ms`] = r.lcp; m[`${tag} fonts ready ms`] = r.fonts; m[`${tag} CLS`] = r.cls; m[`${tag} blocking ms`] = r.tbt; m[`${tag} LCP element`] = r.what;
      m[`${tag} KB`] = kb(); m[`${tag} image KB`] = kb("image"); m[`${tag} requests`] = seen.size; });
    const go = (sel) => page.evaluate((s) => { const e = document.querySelector(s); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 120, behavior: "instant" }); }, sel);
    const until = async (fn, a, ms = 15000) => { const r = await page.waitForFunction(fn, a, { timeout: ms, polling: "raf" }).catch(() => null); return r ? +(await r.jsonValue()) : NaN; };

    // The first card comes into view; how long until its preview plays.
    const firstPreview = async () => {
      await page.evaluate(() => { window.__t = {}; const v = document.querySelector("#case-adequate .shot-vid");
        v.parentNode.parentNode.parentNode.scrollIntoView({ block: "center", behavior: "instant" }); __t.seen = performance.now(); v.addEventListener("playing", () => { __t.play ??= performance.now() - __t.seen; }); });
      return until(() => window.__t.play);
    };

    if (coldWarm) {
      for (const tag of ["cold", "warm"]) {
        await open(`${SITE}/`); await load(tag); m[`${tag} preview starts ms`] = await firstPreview();
        // Let the recording finish, so the second visit has all of it.
        await until(() => { const v = document.querySelector("#case-adequate .shot-vid"); return v.buffered.length && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.1 && 1; }); await wait(500);
        m[`${tag} preview KB`] = kb("video"); await page.close();
      }
      return m;
    }

    // 1. Home, cold and then warm.
    await open(`${SITE}/`); await load("cold");
    await page.close(); await open(`${SITE}/`); await load("warm");

    // 2. The Work link, then the first card's preview starts.
    const videos = () => [...seen.values()].filter((r) => kind(r.url) === "video").reduce((a, r) => a + r.bytes, 0) / 1024;
    m["preview starts ms"] = await firstPreview();
    // 3. Scroll it away and return: it resumes from where it was.
    await wait(300); await go("#experience"); await wait(500);
    await page.evaluate(() => { const v = document.querySelector("#case-adequate .shot-vid"); __t.back = 0; v.addEventListener("playing", () => { __t.back ||= performance.now() - __t.seen; });
      v.parentNode.parentNode.parentNode.scrollIntoView({ block: "center", behavior: "instant" }); __t.seen = performance.now(); });
    m["preview resumes ms"] = await until(() => window.__t.back);

    // 4. Pause it, then enlarge the screenshot, twice, and close it with Escape.
    await page.evaluate(() => { document.querySelectorAll(".vid-toggle").forEach((b) => { if (b.getAttribute("aria-pressed") === "true") b.click(); }); }); await wait(300);
    const before = kb();
    for (const n of ["first", "second"]) {
      await page.evaluate(() => { __t.open = 0; const lb = document.getElementById("lightbox"), s = document.querySelector("#case-adequate .shot"), t0 = performance.now();
        new MutationObserver((_, o) => { if (lb.open) { __t.open = performance.now() - t0; o.disconnect(); } }).observe(lb, { attributes: true }); s.click(); });
      m[`${n} enlarge opens ms`] = await until(() => window.__t.open);
      if (n === "first") { await page.evaluate(() => { __t.at = performance.now(); }); await until(() => document.getElementById("lightbox-img").naturalWidth >= 1920 && 1); m["first enlarge full sharpness ms"] = m["first enlarge opens ms"] + await page.evaluate(() => performance.now() - __t.at); }
      await wait(400); await page.keyboard.press("Escape"); await wait(350);
    }
    m["enlarge KB"] = kb() - before;

    // 5. Theme switch with the card on screen: how long until the new theme's screenshot is up.
    await page.evaluate(() => { __t.theme = 0; const t0 = performance.now(), dark = document.documentElement.dataset.theme === "dark", box = document.querySelector("#case-adequate .shot-img"), img = box.querySelector(dark ? ".img-light" : ".img-dark");
      document.getElementById("theme-toggle").click();
      (function look() { const c = getComputedStyle(img); if (img.naturalWidth && c.display !== "none" && c.opacity === "1" && !box.classList.contains("shot-hold")) __t.theme = performance.now() - t0; else requestAnimationFrame(look); })(); });
    m["theme switch screenshot ms"] = await until(() => window.__t.theme); await wait(400);

    // 6. Chart chips with real input, then the worst interaction of the visit so far.
    for (const s of ["pos", "season", "all"]) { await page.locator(`[data-split=${s}]`)[device.hasTouch ? "tap" : "click"](); await wait(350); }
    m["worst tap or click ms"] = await page.evaluate(() => Math.max(0, ...__perf.events.map((e) => e[1])));
    m["visit KB"] = kb();
    // 7. The résumé link leads to the PDF.
    const pdf = page.context().waitForEvent("request", { predicate: (r) => /\.pdf/.test(r.url()), timeout: 5000 }).then(() => 1, () => 0);
    await page.evaluate(() => document.querySelector(".hero-actions .btn-primary").click()); m["resume requested"] = await pdf; await page.close();

    // 8. A menu jump past both project cards, from the top of the page.
    await open(`${SITE}/`); const start = videos();
    await page.locator(device.isMobile ? '.dock a[href="#about"]' : '.site-nav a[href="#about"]').click(); await wait(profile === "mobile" ? 4000 : 2500);
    m["menu jump video KB"] = videos() - start; await page.close();
    await ctx.close();

    // 9. A cold visit straight to #work.
    const direct = await browser.newContext({ ...device, colorScheme: theme }); await direct.addInitScript(watch);
    page = await direct.newPage(); const cdp = await direct.newCDPSession(page); if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await page.goto(`${SITE}/#work`, { waitUntil: "load" });
    m["#work first screenshot ms"] = await until((t) => { const i = document.querySelector(`#case-adequate .img-${t}`); return i.complete && i.naturalWidth && performance.getEntriesByName(i.currentSrc)[0]?.responseEnd; }, theme);
    m["#work LCP ms"] = await page.evaluate(() => new Promise((r) => setTimeout(() => r(__perf.lcp?.t ?? NaN), 500))); m["#work CLS"] = await page.evaluate(() => __perf.cls);
  } finally { await browser.close(); net.close(); }
  return m;
}

const all = coldWarm ? { site: [] } : { before: [], after: [] };
for (let i = 0; i < runs; i++) for (const side of coldWarm ? ["site"] : i % 2 ? ["after", "before"] : ["before", "after"]) { all[side].push(await visit(sides[side])); process.stderr.write(`${side} ${i + 1}/${runs}\n`); }
if (arg("json")) await writeFile(arg("json"), JSON.stringify({ profile, theme, runs, all }, null, 1));
const stat = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return { mid: s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, lo: s[0], hi: s.at(-1) }; };
const show = (v, k) => (/CLS/.test(k) ? v.toFixed(3) : Math.round(v).toString());
const range = (s, k) => `${show(s.mid, k)} (${show(s.lo, k)} to ${show(s.hi, k)})`;
if (coldWarm) {
  console.log(`${profile}, ${theme} theme, ${runs} runs: median (min to max)\n\n| Measure | First visit | Second visit, cached |\n|---|---|---|`);
  // "requests" is left out: Chrome also announces the ones it answers from its own cache. The KB rows show what was downloaded.
  for (const k of Object.keys(all.site[0]).filter((k) => /^cold (?!requests)/.test(k) && typeof all.site[0][k] === "number").map((k) => k.slice(5)))
    console.log(`| ${k} | ${["cold", "warm"].map((tag) => range(stat(all.site.map((r) => r[`${tag} ${k}`])), k)).join(" | ")} |`);
  process.exit(0);
}
console.log(`${profile}, ${theme} theme, ${runs} runs a side: median (min to max)\n\n| Measure | Before | After | Change |\n|---|---|---|---|`);
for (const k of Object.keys(all.before[0])) {
  if (typeof all.before[0][k] === "string") { console.log(`| ${k} | ${[...new Set(all.before.map((r) => r[k]))].join(" / ")} | ${[...new Set(all.after.map((r) => r[k]))].join(" / ")} | |`); continue; }
  const b = stat(all.before.map((r) => r[k])), a = stat(all.after.map((r) => r[k])), d = a.mid - b.mid;
  const overlap = a.lo <= b.hi && b.lo <= a.hi; // ranges that overlap are not a reliable difference
  console.log(`| ${k} | ${range(b, k)} | ${range(a, k)} | ${show(d, k)}${b.mid ? ` (${((d / b.mid) * 100).toFixed(0)}%)` : ""}${overlap && Math.abs(d) > 1e-9 ? ", ranges overlap" : ""} |`);
}
