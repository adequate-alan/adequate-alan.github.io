// Regression check for the Dec 25, 2026 performance work: what is downloaded, the theme switch, the enlarged screenshot and
// the preview recordings. Exit code 1 when something fails.   node tools/perf-check.mjs [folder, default .]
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
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${SITE}/${path}`, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready.then(() => 0));
    await run({ page, files: (re) => [...new Set(net.log.map((r) => r.url.split("/").pop()))].filter((f) => re.test(f)), errors,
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
};
const only = process.argv.slice(3); for (const name of only.length ? only : Object.keys(checks)) await checks[name]();
console.log(`${count - bad} of ${count} passed`); process.exit(bad ? 1 : 0);
