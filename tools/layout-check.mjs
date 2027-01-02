// Layout and recruiter-path check (Dec 29, 2026; see DESIGN.md, design workflow step 6). Covers what visual-check.mjs and
// perf-check.mjs leave open: eight widths in both themes, cut-off text, where a project's actions sit, card balance, the way
// to the resume and contact, real touch areas, keyboard focus and quick taps on the phone menu. Exit code 1 when something fails.
//   node tools/layout-check.mjs [folder, default .]
// Emulated widths and touch, not real devices.
// Concept 3: the checks written for the flat page run in the List view (all three projects showing), unless DECK=stack.
// The stack itself is covered by motion-check's concept group.
import { resolve, join } from "node:path";
import { readFile } from "node:fs/promises";
import { network, chromium, SITE } from "./perf-serve.mjs";

const dir = resolve(process.argv[2] ?? "."), WIDTHS = [320, 375, 414, 768, 1024, 1280, 1440, 1920], TABS = 10;
let bad = 0, count = 0;
const ok = (pass, what, more = "") => { count++; if (!pass) bad++; console.log(`${pass ? "pass" : "FAIL"}  ${what}${!pass && more !== "" ? ` (${more})` : ""}`); };

const net = await network(dir, {});
const browser = await chromium.launch({ args: net.args, proxy: net.proxy });
async function open(width, theme, motion = "reduce") {
  const touch = width <= 820;
  const ctx = await browser.newContext({ viewport: { width, height: touch ? 844 : 900 }, isMobile: touch, hasTouch: touch, colorScheme: theme, reducedMotion: motion });
  if (process.env.DECK !== "stack") await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("deck")) sessionStorage.setItem("deck", "list"); } catch (e) {} });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${SITE}/`, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready.then(() => 0));
  return { page, errors, close: () => ctx.close() };
}

// Everything measured in the page at one width.
const measure = () => {
  const root = document.documentElement, cw = root.clientWidth, box = (e) => e.getBoundingClientRect(), $ = (s) => document.querySelector(s);
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  // Text past the screen edge or cut by its own box. The SQL excerpt scrolls on purpose; hidden and decorative text is skipped.
  const cut = [...document.querySelectorAll("body *")].filter((e) => {
    if (!own(e) || e.closest("pre, .sr-only, .skip-link, [aria-hidden=true], [hidden], script, style, svg")) return false;
    const r = box(e), s = getComputedStyle(e); if (!r.width || s.visibility === "hidden") return false;
    return r.right > cw + 1 || r.left < -1 || (s.overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1);
  }).map((e) => e.textContent.trim().slice(0, 30));
  const cards = ["adequate", "draft"].map((n) => {
    const c = $(`#case-${n}`), demo = box(c.querySelector(".btn-demo")), h = box(c.querySelector("h3")), last = box(c.querySelector(".p-links").lastElementChild);
    return { n, gap: Math.round(demo.top - h.bottom), before: demo.bottom <= box(c.querySelector(".results")).top, oneRow: Math.abs(last.top + last.height / 2 - demo.top - demo.height / 2) < 12 };
  });
  const a = $("#case-adequate"), pad = parseFloat(getComputedStyle(a).paddingBottom), bottom = box(a).bottom - pad, half = box(a).left + box(a).width / 2;
  const left = Math.max(...[...a.querySelectorAll(".shot, .chart")].filter((e) => box(e).left < half).map((e) => box(e).bottom));
  const led = $(".ledger"), col = led.parentElement, cs = getComputedStyle(col);
  return { over: root.scrollWidth - cw, cut, cards, empty: Math.round((bottom - left) / (bottom - box(a).top) * 100),
    ledger: Math.round(col.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - box(led).width),
    boxed: [...document.querySelectorAll(".results li")].filter((e) => { const s = getComputedStyle(e); return parseFloat(s.borderLeftWidth) && parseFloat(s.borderRightWidth) && parseFloat(s.borderTopWidth); }).length };
};

// Follows a link and waits for the smooth scroll to stop; the section should rest just under the sticky header.
async function landing(page, id, go) {
  await go();
  return page.evaluate(async (id) => {
    let last = -1, still = 0; const t0 = performance.now();
    while (still < 15 && performance.now() - t0 < 6000) { await new Promise((r) => requestAnimationFrame(r)); if (performance.now() - t0 < 300) continue; still = scrollY === last ? still + 1 : 0; last = scrollY; }
    const top = Math.round(document.getElementById(id).getBoundingClientRect().top), end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    return { top, right: Math.abs(top - 80) <= 4 || (end && top > 80) };
  }, id);
}

// The area that really answers a touch, found by hit testing outward from the middle of the control.
const reach = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetWidth).map((e) => {
  e.scrollIntoView({ block: "center", behavior: "instant" });
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const go = (dx, dy) => { let n = 0; while (n < 60 && e.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n++; return n; };
  return { name: e.getAttribute("aria-label") || e.textContent.trim(), w: go(-1, 0) + go(1, 0) + 1, h: go(0, -1) + go(0, 1) + 1 };
}).filter((t) => t.w < 43.5 || t.h < 43.5).map((t) => `${t.name} ${t.w}x${t.h}`);

async function view(width, theme) {
  const { page, errors, close } = await open(width, theme), at = `${width}px ${theme}`;
  const m = await page.evaluate(measure);
  ok(m.over <= 0, `${at}: no sideways scroll`, `${m.over}px`);
  ok(!m.cut.length, `${at}: no cut-off text`, m.cut.join(" | "));
  ok(!errors.length, `${at}: no script errors`, errors.join("; "));
  if (theme === "dark") {
    ok(m.cards.every((c) => c.before && c.gap < 160), `${at}: Live demo follows the project's intro`, m.cards.map((c) => `${c.n} ${c.gap}px below its title`).join(", "));
    if (width >= 375) ok(m.cards.every((c) => c.oneRow), `${at}: project links share one row`);
    if (width > 960) ok(m.empty <= 30, `${at}: Adequate's preview column is filled`, `${m.empty}% empty`);
    if (width > 520) ok(m.ledger <= 12, `${at}: Core capabilities fills its column`, `${m.ledger}px short`);
    ok(!m.boxed, `${at}: key figures aren't boxed one by one`, m.boxed);
  }
  if (width <= 414 && theme === "dark") {
    const small = await page.evaluate(reach, ".header-actions .btn, .header-actions .icon-btn, .hero-actions a, .p-links a, .work-guide a, .dock a, .block, .key");
    ok(!small.length, `${at}: links and buttons on the recruiter path answer over 44px`, small.join(", "));
  }
  await close();
}

async function path() {
  const { page, close } = await open(1440, "dark");
  const pdf = await readFile(join(dir, "resume/Alan_Muniz_Resume.pdf"));
  const links = await page.evaluate(() => ({ resume: [...document.querySelectorAll('a[href*="Resume"]')].map((a) => a.href), mail: document.querySelectorAll('#contact a[href^="mailto:"]').length,
    broken: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((h) => !document.getElementById(h.slice(1))) }));
  ok(links.resume.length >= 3 && new Set(links.resume).size === 1, "header, hero and contact link the same resume", links.resume.join(", "));
  const got = await page.evaluate((u) => fetch(u).then(async (r) => [r.status, (await r.arrayBuffer()).byteLength]), links.resume[0]);
  ok(got[0] === 200 && got[1] === pdf.length, "the resume link opens the PDF in the repository", got.join(" "));
  ok(links.mail > 0 && !links.broken.length, "Contact has the email and every on-page link has a target", links.broken.join(", "));
  // Keyboard: the header is reached in order, each stop shows an outline, and Enter on Contact goes there.
  const stops = [];
  for (let i = 0; i < TABS; i++) { await page.keyboard.press("Tab"); stops.push(await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return [e.getAttribute("aria-label") || e.textContent.trim(), s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2]; })); }
  ok(stops.some((s) => s[0] === "Contact") && stops.some((s) => s[0] === "LinkedIn"), "Tab walks through the header", stops.map((s) => s[0]).join(", "));
  ok(stops.every((s) => s[1]), "every stop shows a focus outline", stops.filter((s) => !s[1]).map((s) => s[0]).join(", "));
  await page.locator('.site-nav a[href="#contact"]').focus();
  const at = await landing(page, "contact", () => page.keyboard.press("Enter")); ok(at.right, "Enter on Contact lands under the header", at.top);
  await close();
}

async function menu() {
  const { page, close } = await open(390, "dark", "no-preference");
  const state = () => page.evaluate(() => [!document.getElementById("mobile-nav").hidden, document.getElementById("menu-toggle").getAttribute("aria-expanded"), document.getElementById("menu-toggle").getAttribute("aria-label")].join(" "));
  const taps = (n, gap) => page.evaluate(async ([n, gap]) => { const b = document.getElementById("menu-toggle"); for (let i = 0; i < n; i++) { b.click(); await new Promise((r) => setTimeout(r, gap)); } await new Promise((r) => setTimeout(r, 400)); }, [n, gap]);
  const OPEN = "true true Close menu", SHUT = "false false Open menu";
  await taps(3, 30); ok(await state() === OPEN, "menu: open, close, open in quick taps ends open", await state());
  await taps(5, 25); ok(await state() === SHUT, "menu: five more quick taps end closed", await state());
  await taps(1, 0); await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  ok(await state() === SHUT && await page.evaluate(() => document.activeElement.id) === "menu-toggle", "menu: Escape closes it and focus returns to the button", await state());
  for (const id of ["contact", "work"]) {
    await taps(1, 0); const at = await landing(page, id, () => page.locator(`#mobile-nav a[href="#${id}"]`).tap());
    ok(await state() === SHUT && at.right, `menu: a link to #${id} closes the menu and lands under the header`, `${await state()}, ${at.top}`);
  }
  await close();
}

try {
  // Four pages at a time: quick, without starving the timed menu taps, which run alone afterwards.
  const jobs = WIDTHS.flatMap((w) => ["dark", "light"].map((t) => () => view(w, t)));
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
  await path(); await menu();
} finally { await browser.close(); net.close(); }
console.log(`${count - bad} of ${count} passed`);
process.exit(bad ? 1 : 0);
