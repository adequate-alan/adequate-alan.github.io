// Regression check for the Dec 25, 2026 performance work: what is downloaded, the theme switch, the enlarged screenshot and
// the preview recordings. Exit code 1 when something fails.   node tools/perf-check.mjs [folder, default .] [check names, default all]
// Dec 26: early media loads, a visitor's own pause, focus return, reduced motion and the cached second visit. None of these passes
// or fails on elapsed time. tools/perf-check-broken.mjs proves they catch what they are for.
// Concept 3: the checks written for the flat page run in the List view (all three projects showing), unless DECK=stack.
// The stack itself is covered by motion-check's concept group.
import { resolve } from "node:path";
import { network, chromium, SITE, PROFILES } from "./perf-serve.mjs";

const dir = resolve(process.argv[2] ?? "."), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, count = 0;
const ok = (pass, what, more = "") => { count++; if (!pass) bad++; console.log(`${pass ? "pass" : "FAIL"}  ${what}${more !== "" ? ` (${more})` : ""}`); };

async function session({ width = 390, theme = "dark", link = {}, fail = [], init, motion = "no-preference", path = "" }, run) {
  const phone = width < 700, { rtt, kbps, cpu, ...device } = PROFILES[phone ? "mobile" : "desktop"];
  const net = await network(dir, link); net.fail.push(...fail);
  const browser = await chromium.launch({ args: net.args, proxy: net.proxy });
  try {
    const ctx = await browser.newContext({ ...device, viewport: { ...device.viewport, width }, colorScheme: theme, reducedMotion: motion });
    if (init) await ctx.addInitScript(init);
    if (process.env.DECK !== "stack") await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("deck")) sessionStorage.setItem("deck", "list"); } catch (e) {} });
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${SITE}/${path}`, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready.then(() => 0));
    await run({ page, ctx, net, files: (re) => [...new Set(net.log.map((r) => r.url.split("/").pop()))].filter((f) => re.test(f)), errors,
      show: (sel) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), sel),
      toggle: () => page.evaluate(() => document.getElementById("theme-toggle").click()),
      until: (fn, a, ms = 6000) => page.waitForFunction(fn, a, { timeout: ms, polling: "raf" }).then(() => true, () => false) });
    ok(!errors.length, `  no errors at ${width}px, ${theme}`, errors.join("; "));
  } finally { await browser.close(); net.close(); }
}
const playing = (sel) => document.querySelector(sel).classList.contains("vid-on") && !document.querySelector(`${sel} video`).paused;
const CARD = "#case-adequate .shot-wrap", DRAFT = "#case-draft .shot-wrap";

const checks = {
  async downloads() {
    // Phones on a slow link: a wrong-theme picture used to start loading before the theme was set.
    for (const [width, theme] of [[320, "dark"], [390, "light"], [430, "dark"], [1440, "light"], [1440, "dark"]]) await session({ width, theme, link: width < 700 ? { rtt: 150, kbps: 1600 } : {} }, async ({ page, files, show, until }) => {
      for (const s of [CARD, DRAFT]) { await show(s); await until((a) => [...document.querySelectorAll(`${a} img`)].some((i) => i.complete && i.naturalWidth), s); }
      await wait(300); const got = files(/\.webp/).filter((f) => !/badge/.test(f));
      ok(got.length === 2 && got.every((f) => f.includes(`-${theme}-1200.`)), `${width}px ${theme}: one theme's screenshots, at 1200px`, got.map((f) => f.split("?")[0]).join(", "));
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(over <= 0, `${width}px ${theme}: no sideways scroll`, over);
    });
  },
  async shift() {
    await session({ width: 1440, theme: "light", link: { rtt: 40, kbps: 10000 }, path: "#work", init: () => { window.cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { cls += e.value; })).observe({ type: "layout-shift", buffered: true }); } }, async ({ page }) => {
      await wait(1200); const v = await page.evaluate(() => cls); ok(v < 0.05, "opening #work directly on desktop doesn't shift when the fonts arrive", v.toFixed(3));
    });
  },
  async theme() {
    await session({ link: { rtt: 100, kbps: 1600 }, init: () => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("", "NotAllowedError")); } }, async ({ page, show, toggle, until }) => {
      await show(CARD); await until((s) => document.querySelector(`${s} .img-dark`).naturalWidth, CARD); await wait(300);
      ok(await page.evaluate((s) => document.querySelector(`${s} .vid-toggle .vid-label`).offsetWidth > 0, CARD), "autoplay refused: the labelled Play preview button shows");
      await page.evaluate((s) => { window.blank = 0; window.frames_ = 0; const imgs = [...document.querySelectorAll(`${s} img`)];
        (function f() { frames_++; if (!imgs.some((i) => { const c = getComputedStyle(i); return c.display !== "none" && c.opacity === "1" && i.naturalWidth; })) blank++; requestAnimationFrame(f); })(); }, CARD);
      await toggle(); const done = await until((s) => document.querySelector(`${s} .img-light`).naturalWidth && !document.querySelector(`${s} .shot-hold`), CARD); await wait(200);
      const r = await page.evaluate(() => [blank, frames_]); ok(done && r[0] === 0 && r[1] > 5, "theme switch on a slow link: a screenshot is up in every frame", `${r[0]} blank of ${r[1]}`);
      for (let i = 0; i < 5; i++) { await toggle(); await wait(60); } await wait(900);
      const end = await page.evaluate((s) => [document.documentElement.dataset.theme, getComputedStyle(document.querySelector(`${s} .img-dark`)).display, getComputedStyle(document.querySelector(`${s} .img-light`)).display].join(" "), CARD);
      ok(end === "dark block none", "six quick switches end on the right theme's screenshot", end);
    });
    await session({ fail: [/adequate-light/] }, async ({ page, show, toggle, until }) => {
      await show(CARD); await until((s) => document.querySelector(`${s} .img-dark`).naturalWidth, CARD); await toggle(); await wait(700);
      ok(await page.evaluate((s) => { const i = document.querySelector(`${s} .img-dark`); return getComputedStyle(i).display === "block" && i.naturalWidth > 0; }, CARD), "the new theme's screenshot fails: the old one stays");
    });
  },
  async enlarge() {
    for (const [width, motion] of [[390, "no-preference"], [1440, "no-preference"], [1440, "reduce"]]) await session({ width, motion, link: { rtt: 150, kbps: 1600 } }, async ({ page, show, until }) => {
      await show(CARD); await until((s) => document.querySelector(`${s} .img-dark`).naturalWidth, CARD); await wait(200);
      await page.focus(`${CARD} .shot`); const t = Date.now(); await page.keyboard.press("Enter"); await until(() => document.getElementById("lightbox").open); const opened = Date.now() - t;
      const at = () => page.evaluate(() => { const i = document.getElementById("lightbox-img"), r = i.getBoundingClientRect(); return { n: i.naturalWidth, box: [r.width, r.height].map(Math.round).join("x") }; });
      const a = await (await wait(350), at()); await until(() => document.getElementById("lightbox-img").naturalWidth === 1920); const b = await at();
      ok(a.n >= 1200 && b.n === 1920 && a.box === b.box, `${width}px ${motion}: opens at once, sharpens to 1920px in the same frame`, `${opened} ms, ${a.n} then ${b.n}, ${a.box} then ${b.box}`);
      await page.keyboard.press("Escape"); const shut = await until(() => !document.getElementById("lightbox").open);
      ok(shut && await page.evaluate((s) => document.activeElement === document.querySelector(`${s} .shot`), CARD), `${width}px ${motion}: Escape closes it and focus returns to the card`);
    });
    await session({ fail: [/adequate-dark\.webp/] }, async ({ page, show, until }) => {
      await show(CARD); await until((s) => document.querySelector(`${s} .img-dark`).naturalWidth, CARD); await page.evaluate((s) => document.querySelector(`${s} .shot`).click(), CARD); await wait(700);
      ok(await page.evaluate(() => document.getElementById("lightbox").open && document.getElementById("lightbox-img").naturalWidth === 1200 && document.getElementById("lb-msg").hidden), "the full-size file fails: the card's picture stays open");
    });
    await session({ fail: [/adequate-dark.*webp/] }, async ({ page, show, until }) => {
      await show(CARD); await wait(300); await page.evaluate((s) => document.querySelector(`${s} .shot`).click(), CARD); await wait(500);
      ok(await page.evaluate(() => document.getElementById("lightbox").open && !document.getElementById("lb-msg").hidden), "both files fail: the message shows");
    });
  },
  async previews() {
    await session({ link: { rtt: 100, kbps: 1600 } }, async ({ page, show, until }) => {
      await wait(1500); await page.locator('.dock a[href="#about"]').tap(); await wait(2500);
      ok(await page.evaluate(() => [...document.querySelectorAll(".shot-vid")].every((v) => v.paused && !v.getAttribute("src"))), "a menu jump past both cards leaves no recording downloading or playing");
      await show(CARD); ok(await until(playing, CARD, 10000), "returning to a card that was jumped past plays it");
      await wait(600); const t = await page.evaluate((s) => { document.getElementById("about").scrollIntoView({ behavior: "instant" }); return document.querySelector(`${s} video`).currentTime; }, CARD); await wait(500);
      const kept = await page.evaluate((s) => { const v = document.querySelector(`${s} video`); return v.paused && v.currentTime; }, CARD); await show(CARD); await until(playing, CARD);
      ok(kept >= t && t > 0, "one that has played pauses out of view and keeps its place", `${t.toFixed(1)} s`);
      for (let i = 0; i < 3; i++) { await page.focus(`${CARD} .vid-toggle`); await page.keyboard.press("Enter"); await wait(80); } await wait(200);
      ok(await page.evaluate((s) => document.querySelector(`${s} video`).paused && document.querySelector(`${s} .vid-toggle`).getAttribute("aria-pressed") === "false", CARD), "three quick key presses end paused, and the button says so");
      await page.keyboard.press("Enter"); ok(await until(playing, CARD), "a fourth plays it again");
    });
    await session({ fail: [/\.mp4/], motion: "reduce" }, async ({ page, show, until }) => {
      await show(CARD); const on = await until(playing, CARD); ok(on && await page.evaluate((s) => /webm/.test(document.querySelector(`${s} video`).src), CARD), "MP4 fails: the WebM plays, under Reduce Motion too");
    });
    // The observer reports "in view" and "gone" in one batch when the page is busy during a fast scroll.
    await session({ init: () => { const IO = IntersectionObserver; window.seen = []; window.IntersectionObserver = class extends IO { constructor(f, o) { super(o?.threshold?.length === 3 ? () => {} : f, o); if (o?.threshold?.length === 3) seen.push(f); } }; } }, async ({ page }) => {
      await page.evaluate(() => seen[0]([{ intersectionRatio: 1, isIntersecting: true }, { intersectionRatio: 0, isIntersecting: false }])); await wait(300);
      ok(await page.evaluate((s) => document.querySelector(`${s} video`).paused, CARD), "entering and leaving reported together: the preview stays stopped");
    });
  },
  async early() {
    for (const [width, theme] of [[390, "light"], [1440, "dark"]]) await session({ width, theme }, async ({ page, files, show, until }) => {
      const media = () => files(/\.(mp4|webm|pdf)|(adequate|draft)-(dark|light)\.webp/).map((f) => f.split("?")[0]);
      await wait(1200); ok(!media().length, `${width}px: opening the page fetches no recording, full-size screenshot or resume`, media().join(", "));
      await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: r.top + scrollY - innerHeight + r.height * 0.4, behavior: "instant" }); }, CARD); await wait(600);
      ok(!media().length && await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top < innerHeight, CARD), `${width}px: a card less than 60% in view fetches no recording`, media().join(", "));
      await show(CARD); const on = await until(playing, CARD); await wait(300);
      ok(on && media().length === 1 && new RegExp(`^adequate-${theme}\\.(mp4|webm)$`).test(media()[0]), `${width}px: a card in view fetches its own recording only, in one theme and one format`, media().join(", "));
    });
  },
  async choice() {
    const state = (page) => page.evaluate((s) => { const v = document.querySelector(`${s} video`); return { paused: v.paused, t: v.currentTime, pressed: document.querySelector(`${s} .vid-toggle`).getAttribute("aria-pressed") }; }, CARD);
    await session({ theme: "dark" }, async ({ page, show, toggle, until }) => {
      await show(CARD); await until(playing, CARD); await wait(500);
      const { t } = await state(page); await toggle();
      const swapped = await until((s) => { const v = document.querySelector(`${s} video`); return /-light\./.test(v.currentSrc) && !v.paused && document.querySelector(s).classList.contains("vid-on"); }, CARD), after = await state(page);
      ok(swapped && t > 0 && after.t >= t, "theme switch while playing: the other theme's recording goes on from the same place", `${t.toFixed(1)} s, then ${after.t.toFixed(1)} s`);
      await page.focus(`${CARD} .vid-toggle`); await page.keyboard.press("Space"); await until((s) => document.querySelector(`${s} video`).paused, CARD);
      await page.evaluate(() => document.getElementById("about").scrollIntoView({ behavior: "instant" })); await wait(400); await show(CARD); await wait(600);
      const back = await state(page); ok(back.paused && back.pressed === "false", "paused by hand: it stays paused after scrolling away and back");
    });
    await session({ fail: [/\.(mp4|webm)/] }, async ({ page, net, show, until }) => {
      await show(CARD); await until((s) => !document.querySelector(`${s} video`).getAttribute("src") && document.querySelector(`${s} .vid-toggle`).getAttribute("aria-pressed") === "false", CARD); await wait(400);
      ok(net.log.some((r) => /\.webm/.test(r.url)) && await page.evaluate((s) => !document.querySelector(s).classList.contains("vid-on") && document.querySelector(`${s} .img-dark`).naturalWidth > 0, CARD) && (await state(page)).pressed === "false", "both recordings fail: the screenshot stays and the button offers Play");
      net.fail.length = 0; await page.focus(`${CARD} .vid-toggle`); await page.keyboard.press("Enter"); ok(await until(playing, CARD), "pressing Play after a failure tries again and plays");
    });
  },
  async focus() {
    await session({ width: 1440 }, async ({ page, show, until }) => {
      await show(DRAFT); await until((s) => document.querySelector(`${s} .img-dark`).naturalWidth, DRAFT);
      const open = async () => { await page.focus(`${DRAFT} .shot`); await page.keyboard.press("Space"); return until(() => document.getElementById("lightbox").open); };
      const returned = async () => await until(() => !document.getElementById("lightbox").open) && page.evaluate((s) => document.activeElement === document.querySelector(`${s} .shot`), DRAFT);
      const inside = () => page.evaluate(() => { const a = document.activeElement; return a === document.body || document.getElementById("lightbox").contains(a); });
      const opened = await open(), first = await page.evaluate(() => document.activeElement.classList.contains("lb-close")), kept = [];
      for (let i = 0; i < 9; i++) { await page.keyboard.press("Tab"); kept.push(await inside()); } // nine: past every control of the viewer bar (Jan 2, 2027)
      ok(opened && first && kept.every(Boolean), "Space enlarges a screenshot: focus goes to Close and Tab never reaches the page behind");
      await wait(350); await page.focus(".lb-close"); await page.keyboard.press("Enter"); ok(await returned(), "the Close button, by keyboard: focus returns to the card that opened it");
      const again = await open(); await wait(350); await page.mouse.click(4, 450); ok(again && await returned(), "a click outside the picture closes it: focus returns to the card");
    });
    await session({}, async ({ page, until }) => {
      await page.focus("#menu-toggle"); await page.keyboard.press("Enter"); const open = await until(() => !document.getElementById("mobile-nav").hidden); await page.keyboard.press("Tab");
      const inMenu = await page.evaluate(() => document.getElementById("mobile-nav").contains(document.activeElement)); await page.keyboard.press("Escape");
      ok(open && inMenu && await until(() => document.getElementById("mobile-nav").hidden) && await page.evaluate(() => document.activeElement.id === "menu-toggle"), "phone menu: Escape closes it from a link inside and focus returns to the menu button");
    });
  },
  async motion() {
    // Records everything that starts to move. The run without Reduce Motion shows that the recorder sees each one.
    const init = () => {
      window.moves = new Set(); window.fades = 0; const animate = Element.prototype.animate, start = document.startViewTransition;
      const name = (e) => e.id || e.classList[0] || e.tagName.toLowerCase();
      Element.prototype.animate = function (frames, o) { if (JSON.stringify(frames).match(/transform|clipPath|width|height/)) moves.add(name(this)); else fades++; return animate.call(this, frames, o); };
      if (start) document.startViewTransition = function (f) { moves.add("theme"); return start.call(document, f); };
      addEventListener("transitionrun", (e) => { if (/transform|translate|scale|rotate|width|height/.test(e.propertyName)) moves.add(name(e.target)); }, true);
      addEventListener("animationstart", (e) => moves.add(e.animationName), true);
    };
    for (const motion of ["no-preference", "reduce"]) await session({ motion, init }, async ({ page, show, toggle, until }) => {
      await show(CARD); const plays = await until(playing, CARD);
      await page.focus(`${CARD} .shot`); await page.keyboard.press("Enter"); await until(() => document.getElementById("lightbox").open); await wait(350); await page.keyboard.press("Escape"); const shut = await until(() => !document.getElementById("lightbox").open);
      const faded = await page.evaluate(() => fades); // the backdrop and, under Reduce Motion, the picture
      for (const hidden of [false, true]) { await page.focus("#menu-toggle"); await page.keyboard.press("Enter"); await until((h) => document.getElementById("mobile-nav").hidden === h, hidden); }
      await show("#bt"); await page.locator("[data-split=pos]").tap(); await wait(300); await toggle(); await wait(400);
      const moved = (await page.evaluate(() => [...moves])).sort(), all = ["bt-pill", "lightbox", "mobile-nav", "theme"];
      if (motion === "reduce") {
        ok(shut && faded > 0 && !moved.length, "Reduce Motion: the enlarged screenshot only fades; menu, chart and theme switch without moving", moved.join(", "));
        ok(plays, "Reduce Motion: a preview in view still plays, as decided on Dec 7");
      } else ok(all.every((m) => moved.includes(m)), "without Reduce Motion the same steps do move, so the check can see them", moved.join(", "));
    });
  },
  async cache() {
    await session({ link: { rtt: 100, kbps: 1600 } }, async ({ page, ctx, net }) => {
      const visit = async (p) => {
        const from = net.log.length; if (p !== page) { await p.goto(`${SITE}/`, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready.then(() => 0)); }
        await p.evaluate((s) => { window.seen = performance.now(); document.querySelector(`${s} video`).addEventListener("playing", () => { window.began ??= performance.now() - seen; }); document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }); }, CARD);
        const plays = await p.waitForFunction(playing, CARD, { timeout: 15000 }).then(() => true, () => false);
        // The whole recording has to arrive, or the next visit rightly asks for the rest.
        await p.waitForFunction((s) => { const v = document.querySelector(`${s} video`); return v.buffered.length && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.1; }, CARD, { timeout: 15000 }).catch(() => {}); await wait(500);
        const [paint, preview] = await p.evaluate(() => [performance.getEntriesByName("first-contentful-paint")[0]?.startTime, window.began].map(Math.round));
        return { plays, paint, preview, asked: net.log.slice(p === page ? 0 : from).map((r) => r.url.split("/").pop().split("?")[0] || "page") };
      };
      const cold = await visit(page); await page.close(); const warm = await visit(await ctx.newPage());
      ok(cold.plays && cold.asked.some((f) => /adequate-dark\.(mp4|webm)/.test(f)) && warm.plays && !warm.asked.length, "a second visit within the cache time plays the preview without asking the server for anything", `${cold.asked.length} requests, then ${warm.asked.length}${warm.asked.length ? `: ${warm.asked.join(", ")}` : ""}`);
      console.log(`note  one sample, never pass or fail: first paint ${cold.paint} ms cold, ${warm.paint} ms warm; preview ${cold.preview} ms cold, ${warm.preview} ms warm. For medians: perf-bench.mjs --cold-warm`);
    });
  },
};
const only = process.argv.slice(3); const unknown = only.filter((n) => !checks[n]);
if (unknown.length) { console.error(`No check named ${unknown.join(", ")}. Checks: ${Object.keys(checks).join(", ")}`); process.exit(2); }
for (const name of only.length ? only : Object.keys(checks)) await checks[name]();
console.log(`${count - bad} of ${count} passed`); process.exit(bad ? 1 : 0);
