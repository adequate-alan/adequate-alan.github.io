// Motion regression check (Jan 2, 2027; DESIGN.md "Motion experiment"). What the other checks leave open: the section title
// reveals, the depth plate behind the screenshots, chart switches, the enlarged-screenshot viewer and its interruption, and
// that the approved interactions around them (badge, previews, contact board, theme, keyboard paths, utility pages) still
// answer. Nothing passes or fails on elapsed time. Exit code 1 when something fails.
//   node tools/motion-check.mjs [folder, default .] [group names, default all]
// Emulated widths, touch and Reduce Motion in Chromium, not real devices.
import { resolve } from "node:path";
import { network, chromium, SITE } from "./perf-serve.mjs";

const dir = resolve(process.argv[2] && !/^[a-z]+$/.test(process.argv[2]) ? process.argv[2] : ".");
const only = process.argv.slice(2).filter((a) => /^[a-z]+$/.test(a));
const WIDTHS = [320, 390, 430, 768, 1440, 1920], wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, count = 0;
// Concept 3: groups written for the flat page run in the List view; these run on the stack as a visitor first sees it.
const STACK = ["noscript", "first", "concept", "reveal", "pages", "keys"]; let deckList = false;
const ok = (pass, what, more = "") => { count++; if (!pass) bad++; console.log(`${pass ? "pass" : "FAIL"}  ${what}${!pass && more !== "" ? ` (${more})` : ""}`); };

const net = await network(dir, {});
const browser = await chromium.launch({ args: net.args, proxy: net.proxy });
async function open({ width = 1440, theme = "dark", motion = "no-preference", js = true, path = "", init, touch = width <= 820, height = touch ? 844 : 900 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, colorScheme: theme, reducedMotion: motion, javaScriptEnabled: js });
  if (init) await ctx.addInitScript(init);
  if (deckList && js) await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("deck")) sessionStorage.setItem("deck", "list"); } catch (e) {} });
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${SITE}/${path}`, { waitUntil: "load" });
  if (js) { await page.evaluate(() => document.fonts.ready.then(() => 0)); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); }
  const until = (fn, a, ms = 6000) => page.waitForFunction(fn, a, { timeout: ms, polling: "raf" }).then(() => true, () => false);
  const show = (sel, block = "center") => page.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b, behavior: "instant" }), [sel, block]);
  return { page, ctx, errors, until, show, close: () => ctx.close() };
}
const TITLES = ".work-head > div:not(.deck-view), .section-label, #contact-h";
// Titles that are covered or mid-reveal right now, and those among them that are on screen.
const covered = () => [...document.querySelectorAll(".mo-wait, .mo-in")].map((e) => ({ id: (e.closest("section") || e).id, on: e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0, cls: e.className }));
// Everything that starts to move, as perf-check's recorder does, plus CSS animations by name.
const recorder = () => {
  window.moves = []; const animate = Element.prototype.animate, name = (e) => e.id || e.classList[0] || e.tagName.toLowerCase();
  Element.prototype.animate = function (frames, o) { moves.push(name(this) + (JSON.stringify(frames).match(/transform|clipPath/) ? ":move" : ":fade")); return animate.call(this, frames, o); };
  addEventListener("animationstart", (e) => moves.push("css:" + e.animationName), true);
};

const groups = {
  // Without scripts the page is complete: nothing is covered, the charts show their figures, the viewer's bar stays away.
  async noscript() {
    const { page, close } = await open({ js: false });
    const r = await page.evaluate((T) => ({
      covered: document.querySelectorAll(".mo-wait, .mo-in").length,
      slabs: [...document.querySelectorAll("h2")].filter((h) => getComputedStyle(h, "::after").content !== "none" && getComputedStyle(h, "::after").position === "absolute").length,
      titles: [...document.querySelectorAll(T)].length,
      chart: document.getElementById("bt-rows").textContent.replace(/\s+/g, " ").trim(),
      bridge: !document.querySelector(".fa-bridge").hidden && document.getElementById("fa-chart-t").textContent,
      bar: document.getElementById("lb-bar").hidden, links: [...document.querySelectorAll('a[href="resume/Alan_Muniz_Resume.pdf?v=20261226"]')].length,
      wide: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }), TITLES);
    ok(r.covered === 0 && r.slabs === 0 && r.titles === 6, "no scripts: all six section titles show, none covered", JSON.stringify(r));
    ok(/Season average\s*3\.92/.test(r.chart) && /Adequate\s*3\.23/.test(r.chart) && /minus \$459K/.test(r.bridge), "no scripts: both charts show their figures", r.chart);
    ok(r.bar && r.links === 3 && !r.wide, "no scripts: the viewer bar stays hidden, resume links work, no sideways scroll");
    const wb = await page.evaluate(() => ({
      view: document.getElementById("deck-view").getClientRects().length,
      cards: [...document.querySelectorAll("#cases .project")].filter((c) => c.getClientRects().length).map((c) => c.id).join(" "),
      roles: document.querySelectorAll('.work-guide [role], #cases [role="tabpanel"]').length,
      links: [...document.querySelectorAll(".work-guide a")].map((a) => a.getAttribute("href")).join(" "),
      stack: document.querySelectorAll(".is-stack, .is-tabs, .is-off").length,
    }));
    ok(wb.view === 0 && wb.roles === 0 && wb.stack === 0, "no scripts: the Stack / List switch does not show and nothing is a tab (no control that does nothing)", JSON.stringify(wb));
    ok(wb.cards === "case-adequate case-draft case-fa" && wb.links === "#case-adequate #case-draft #case-fa", "no scripts: all three projects show in order as a flat list, and the shortcuts are plain links to them", JSON.stringify(wb));
    await close();
  },

  // First screen (Alan, Jan 2, 2027): on phones and tablets the whole headline and the qualification paragraph show
  // before any scrolling, clear of the bottom dock, with the header Resume button and one Financial Analytics shortcut.
  async first() {
    for (const [width, height] of [[320, 568], [390, 844], [430, 932], [768, 1024]]) for (const theme of ["dark", "light"]) {
      const { page, close } = await open({ width, height, theme, touch: true });
      const r = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(), seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
        const dock = document.querySelector(".dock"), floor = dock && seen(dock) ? box(dock).top : innerHeight;
        const h1 = box(document.getElementById("hero-h")), intro = document.querySelector(".hero .intro"), ib = box(intro);
        const resume = [...document.querySelectorAll('.site-header a[href^="resume/"]')].filter(seen).map(box)[0];
        const fa = [...document.querySelectorAll('.hero a[href="#case-fa"]')].filter(seen);
        const badge = document.querySelector("#lanyard .badge");
        return { floor: Math.round(floor), h1: [Math.round(h1.top), Math.round(h1.bottom)], intro: [Math.round(ib.top), Math.round(ib.bottom)],
          text: /UCF finance graduate/.test(intro.textContent) && /computer science/.test(intro.textContent) && /three years/.test(intro.textContent),
          resume: !!resume && resume.top >= 0 && resume.bottom <= innerHeight && resume.height >= 30, fa: fa.length, faTop: fa[0] ? Math.round(box(fa[0]).top) : -1, faH: fa[0] ? Math.round(box(fa[0]).height) : 0,
          badge: badge ? Math.round(box(badge).width) : 0, badgeTop: badge ? Math.round(box(badge).top) : -1, h1Clip: document.getElementById("hero-h").scrollWidth > document.getElementById("hero-h").clientWidth + 1,
          wide: document.documentElement.scrollWidth > document.documentElement.clientWidth };
      });
      ok(r.h1[0] >= 0 && r.h1[1] <= r.floor && !r.h1Clip && r.text && r.intro[0] > 0 && r.intro[1] <= r.floor,
        `${width}x${height} ${theme}: the whole headline and qualification paragraph show on the first screen, above the dock`, JSON.stringify(r));
      ok(r.resume && r.fa === 1 && r.faH >= 44 && !r.wide && r.badge > 0 && r.badge <= 232,
        `${width}x${height} ${theme}: header Resume shows, one Financial Analytics shortcut, compact badge, no sideways scroll`, JSON.stringify(r));
      await close();
    }
    const { page, close } = await open({ width: 1440 });
    const d = await page.evaluate(() => ({ fa: [...document.querySelectorAll('.hero a[href="#case-fa"]')].filter((e) => e.getClientRects().length).length, rail: getComputedStyle(document.getElementById("lanyard"), "::before").content }));
    ok(d.fa === 1 && d.rail === "none", "1440: one Financial Analytics shortcut and no badge rail (desktop keeps its layout)", JSON.stringify(d));
    await close();
  },

  // Concept 3, the workbench: the project stack, its tabs, the flat list, and links into a project behind the front one.
  async concept() {
    for (const width of [1440, 390]) {
      const s = await open({ width, init: recorder }), page = s.page;
      const state = () => page.evaluate(() => ({
        shown: [...document.querySelectorAll("#cases .project")].filter((c) => c.getClientRects().length).map((c) => c.id).join(" "),
        sel: [...document.querySelectorAll(".work-guide a")].map((a) => a.getAttribute("aria-selected")).join(" "),
        tabstops: [...document.querySelectorAll(".work-guide a")].filter((a) => a.tabIndex === 0).length,
        roles: [document.querySelector(".work-guide").getAttribute("role"), document.querySelector("#case-draft").getAttribute("role")].join(" "),
        pressed: [...document.querySelectorAll("#deck-view button")].map((b) => b.getAttribute("aria-pressed")).join(" "),
        focus: document.activeElement.getAttribute("href") || document.activeElement.id || document.activeElement.tagName,
        order: [...document.querySelectorAll("#cases .project")].map((c) => c.id).join(" "),
        wide: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }));
      let r = await state();
      ok(r.shown === "case-adequate" && r.sel === "true false false" && r.tabstops === 1 && r.roles === "tablist tabpanel" && r.pressed === "true false" && r.order === "case-adequate case-draft case-fa" && !r.wide,
        `${width}: the stack opens on Adequate, tabs in the permanent order (Adequate, Draft Assistant, Financial Analytics)`, JSON.stringify(r));
      await s.show(".work-guide"); await page.evaluate(() => { window.moves.length = 0; });
      await page.focus('.work-guide a[href="#case-adequate"]'); await page.keyboard.press("ArrowRight");
      r = await state(); const keyMoves = await page.evaluate(() => moves.filter((m) => /^case-|project/.test(m)).join(","));
      ok(r.shown === "case-draft" && r.sel === "false true false" && r.focus === "#case-draft" && keyMoves === "", `${width}: Arrow Right opens Draft Assistant, focus follows, and a key press moves nothing`, JSON.stringify(r) + keyMoves);
      await page.keyboard.press("End"); r = await state();
      ok(r.shown === "case-fa" && r.focus === "#case-fa", `${width}: End opens Financial Analytics`, JSON.stringify(r));
      await page.keyboard.press("Home");
      if (width > 820) await page.click('.work-guide a[href="#case-draft"]'); else await page.tap('.work-guide a[href="#case-draft"]');
      r = await state();
      ok(r.shown === "case-draft" && !(await page.evaluate(() => location.hash)), `${width}: a press on a tab opens its project without jumping the page`, JSON.stringify(r));
      // A link elsewhere to a project behind the front one opens it first.
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.evaluate(() => document.querySelector('.hero a[href="#case-fa"]').click());
      await s.until(() => { const b = document.getElementById("case-fa").getBoundingClientRect(); return b.height > 0 && b.top < innerHeight && b.bottom > 0; }, null, 4000);
      r = await state(); const land = await page.evaluate(() => { const b = document.getElementById("case-fa").getBoundingClientRect(); return b.height > 0 && b.top < innerHeight && b.bottom > 0; });
      ok(r.shown === "case-fa" && land, `${width}: the hero's Financial Analytics shortcut opens that file and lands on it`, JSON.stringify(r));
      // The flat list.
      await s.show("#deck-view"); await page.click('#deck-view [data-deck="list"]'); r = await state();
      ok(r.shown === "case-adequate case-draft case-fa" && r.roles === " " && r.pressed === "false true" && r.sel === "  " && !r.wide, `${width}: List shows all three projects in order and the shortcuts are plain links again`, JSON.stringify(r));
      await page.reload({ waitUntil: "load" }); r = await state();
      ok(r.pressed === "false true" && r.shown === "case-adequate case-draft case-fa", `${width}: the List choice is kept for the visit`, JSON.stringify(r));
      await page.click('#deck-view [data-deck="stack"]'); r = await state();
      ok(r.shown === "case-fa" && r.pressed === "true false" && s.errors.length === 0, `${width}: Stack comes back on the project in the address, no script errors`, JSON.stringify(r) + s.errors.join(";"));
      await s.close();
    }
    // The chart inside a project that was behind still answers once it is brought forward.
    const s = await open({ width: 1440 }), page = s.page;
    await page.focus('.work-guide a[href="#case-adequate"]'); await page.keyboard.press("End");
    await s.show(".fa-chips"); await page.click('.fa-chips [data-view="lines"]');
    const fa = await page.evaluate(() => ({ pressed: document.querySelector('.fa-chips [data-view="lines"]').getAttribute("aria-pressed"), pill: document.querySelector(".fa-chips .bt-pill") ? document.querySelector(".fa-chips .bt-pill").getBoundingClientRect().width : -1 }));
    ok(fa.pressed === "true" && fa.pill !== 0, "1440: Financial Analytics' chart switch works after its file is brought forward", JSON.stringify(fa));
    // Reduce Motion and the badge: no hover tilt, drag still works (checked in kept).
    await s.close();
    const q = await open({ width: 1440, motion: "reduce", init: recorder });
    await q.show(".work-guide"); await q.page.evaluate(() => { window.moves.length = 0; }); await q.page.click('.work-guide a[href="#case-draft"]');
    const qm = await q.page.evaluate(() => ({ moves: moves.filter((m) => /^case-|project/.test(m)).join(","), shown: [...document.querySelectorAll("#cases .project")].filter((c) => c.getClientRects().length).map((c) => c.id).join(" ") }));
    ok(qm.shown === "case-draft" && qm.moves === "", "Reduce Motion: a tab press switches the project with no movement", JSON.stringify(qm));
    await q.close();
  },

  // Section titles: covered only while below the screen, revealed once, never on touch or under Reduce Motion.
  async reveal() {
    let s = await open({ init: recorder });
    const first = await s.page.evaluate(covered);
    ok(first.length > 0 && first.every((c) => !c.on && /mo-wait/.test(c.cls)), "desktop: titles below the screen wait, none in view is covered", JSON.stringify(first));
    const seen = [];
    for (const id of await s.page.evaluate(() => [...document.querySelectorAll("main > section")].slice(1).map((x) => x.id))) {
      await s.show(`#${id} h2`);
      const ran = await s.until((i) => { const e = document.querySelector(`#${i} .mo-in, #${i}.mo-in, #${i} h2.mo-in`); return !!e; }, id, 1500);
      const done = await s.until((i) => !document.querySelector(`#${i} .mo-wait, #${i} .mo-in`), id, 2000);
      seen.push(`${id}:${ran && done}`);
    }
    ok(seen.every((x) => /true$/.test(x)), "desktop: each of the six titles reveals once when scrolled to, then is left bare", seen.join(" "));
    const names = await s.page.evaluate(() => moves.filter((m) => /^css:mo-/.test(m)));
    ok(names.filter((n) => n === "css:mo-slab").length === 6 && names.filter((n) => n === "css:mo-rise").length === 1, "desktop: six slabs and one number ran, nothing else of this kind", names.join(","));
    await s.page.evaluate(() => { moves.length = 0; scrollTo({ top: 0, behavior: "instant" }); }); await wait(200);
    await s.show("#work h2"); await s.show("#contact h2"); await wait(500);
    ok(await s.page.evaluate(() => !moves.some((m) => /^css:mo-(slab|rise)/.test(m))), "desktop: scrolling back over the page replays nothing");
    const vis = await s.page.evaluate(() => [...document.querySelectorAll("h2")].every((h) => getComputedStyle(h).clipPath === "none" && getComputedStyle(h).opacity === "1"));
    ok(vis && !s.errors.length, "desktop: afterwards every title is unclipped and opaque, no errors", s.errors.join("; "));
    await s.close();

    // A narrow window with a mouse: waiting and mid-reveal slabs never widen the page.
    s = await open({ width: 700, touch: false });
    const wide = await s.page.evaluate(async () => { const o = () => document.documentElement.scrollWidth - document.documentElement.clientWidth, seen = [o()];
      for (const id of ["work", "experience", "contact"]) { document.querySelector(`#${id} h2`).scrollIntoView({ block: "center", behavior: "instant" }); for (let i = 0; i < 12; i++) { await new Promise((r) => requestAnimationFrame(r)); seen.push(o()); } }
      return { max: Math.max(...seen), waited: seen.length }; });
    ok(wide.max <= 0, "700px with a mouse: no sideways scroll while titles wait or reveal", JSON.stringify(wide));
    await s.close();

    s = await open({ path: "#work" }); await wait(700);
    const atWork = await s.page.evaluate(covered);
    ok(!atWork.some((c) => c.id === "work") && atWork.every((c) => !c.on), "opened at #work: Selected Work is never covered", JSON.stringify(atWork));
    await s.page.evaluate(() => scrollTo({ top: document.getElementById("education").offsetTop, behavior: "instant" })); await wait(800);
    await s.page.reload({ waitUntil: "load" }); await wait(900);
    const back = await s.page.evaluate(() => ({ y: scrollY, c: [...document.querySelectorAll(".mo-wait, .mo-in")].map((e) => (e.closest("section") || e).id + ":" + (e.getBoundingClientRect().top < innerHeight)) }));
    ok(back.y > 500 && back.c.every((x) => /false$/.test(x)), "reload with a saved scroll position: nothing in view is covered or replayed", JSON.stringify(back));
    await s.close();

    for (const [label, o] of [["Reduce Motion", { motion: "reduce" }], ["touch, 390px", { width: 390 }], ["touch, 768px", { width: 768 }]]) {
      s = await open({ ...o, init: recorder });
      for (const id of ["work", "about", "contact"]) { await s.show(`#${id} h2`); await wait(250); }
      const r = await s.page.evaluate(() => ({ n: document.querySelectorAll(".mo-wait, .mo-in").length, m: moves.filter((m) => /^css:mo-/.test(m)), plate: getComputedStyle(document.querySelector(".shot-wrap"), "::before").content }));
      ok(r.n === 0 && !r.m.length && r.plate === "none", `${label}: no title reveal and no depth plate`, JSON.stringify(r));
      await s.close();
    }
  },

  // Depth plate: same box as the frame's old shadow, 8px at rest in the middle, only it moves, 6px end to end.
  async plate() {
    const s = await open({});
    const supported = await s.page.evaluate(() => CSS.supports("animation-timeline: view()"));
    if (!supported) { ok(true, "depth plate: this browser has no scroll timelines, so the frame keeps its plain shadow (not tested further)"); await s.close(); return; }
    const read = (sel) => s.page.evaluate((q) => {
      const w = document.querySelector(q), shot = w.querySelector(".shot"), img = w.querySelector(".shot-img"), cs = getComputedStyle(w, "::before"), m = new DOMMatrix(cs.transform), b = w.getBoundingClientRect(), a = shot.getBoundingClientRect(), i = img.getBoundingClientRect();
      return { x: +m.e.toFixed(2), y: +m.f.toFixed(2), same: Math.abs(parseFloat(cs.width) - a.width) < 0.6 && Math.abs(parseFloat(cs.height) - a.height) < 0.6, shadow: getComputedStyle(shot).boxShadow, bg: cs.backgroundColor,
        shot: [a.left - b.left, a.top - b.top].map((n) => +n.toFixed(1)).join(), img: [i.left - b.left, i.top - b.top].map((n) => +n.toFixed(1)).join(), top: Math.round(b.top) };
    }, sel);
    for (const sel of ["#case-adequate .shot-wrap", "#case-draft .shot-wrap"]) {
      const at = async (frac) => { await s.page.evaluate(([q, f]) => { const w = document.querySelector(q), r = w.getBoundingClientRect(); scrollBy({ top: r.top - (innerHeight - f * (innerHeight + r.height)), behavior: "instant" }); }, [sel, frac]); await wait(120); return read(sel); };
      const lo = await at(0.02), mid = await at(0.5), hi = await at(0.98);
      ok(lo.same && lo.shadow === "none" && lo.x >= 5 && hi.x <= 11 && hi.x - lo.x > 4 && hi.x - lo.x <= 6.01 && Math.abs(mid.x - 8) < 0.6 && lo.x === lo.y && hi.x === hi.y,
        `${sel.split(" ")[0]}: the plate matches the frame, rests at 8px mid-screen and drifts at most 6px`, JSON.stringify({ lo: lo.x, mid: mid.x, hi: hi.x, same: lo.same, shadow: lo.shadow }));
      ok(lo.shot === hi.shot && lo.img === hi.img && lo.shot === "0,0", `${sel.split(" ")[0]}: the picture and its button do not move with it`, `${lo.shot} ${hi.shot} ${lo.img} ${hi.img}`);
    }
    const hover = await s.page.evaluate(() => { const l = []; addEventListener("scroll", () => 0); return getComputedStyle(document.querySelector("#case-adequate .shot-wrap"), "::before").willChange; });
    ok(hover === "auto", "depth plate: no permanent will-change", hover);
    await s.close();
  },

  // Charts: the state, every figure and every label are there in the same task as the press; quick presses end on the last.
  async charts() {
    for (const width of [1440, 390]) {
      const s = await open({ width, init: recorder });
      await s.show("#bt");
      const press = (split) => s.page.evaluate((k) => {
        const b = document.querySelector(`[data-split=${k}]`); b.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        return { pressed: [...document.querySelectorAll("#bt .bt-chips button")].map((x) => x.getAttribute("aria-pressed")).join(), labels: [...document.querySelectorAll("#bt-rows .bt-g")].map((g) => g.getAttribute("aria-label")),
          text: document.getElementById("bt-rows").textContent.replace(/\s+/g, " "), live: document.getElementById("bt-rows").getAttribute("aria-live"), note: document.querySelector("#bt .chart-note").textContent };
      }, split);
      const pos = await press("pos");
      ok(pos.pressed === "false,true,false" && pos.labels.length === 4 && pos.labels[0] === "QB: Adequate 3.61 vs season average 4.30, 16% lower" && pos.labels[3] === "TE: Adequate 3.12 vs season average 4.04, 23% lower" && /3\.37 vs 3\.89/.test(pos.text) && /3\.00 vs 3\.74/.test(pos.text),
        `${width}px backtest, By position: state, four rows, figures and labels are set at once`, JSON.stringify(pos.labels));
      const sea = await press("season");
      ok(sea.pressed === "false,false,true" && sea.labels.join("|") === "2023: Adequate 3.30 vs season average 3.80, 13% lower|2026: Adequate 3.16 vs season average 4.05, 22% lower" && sea.live === "polite" && /2,107 forecasts/.test(sea.note), `${width}px backtest, By season: figures, live region and note unchanged`, sea.labels.join("|"));
      const last = await s.page.evaluate(async () => { for (const k of ["all", "pos", "season", "all", "pos"]) { document.querySelector(`[data-split=${k}]`).click(); await new Promise((r) => setTimeout(r, 30)); } await new Promise((r) => setTimeout(r, 500));
        return { n: document.querySelectorAll("#bt-rows .bt-g").length, on: document.querySelector('#bt [aria-pressed="true"]').dataset.split, running: document.getElementById("bt-rows").getAnimations({ subtree: true }).length, w: [...document.querySelectorAll("#bt-rows .bar i")].map((i) => i.style.width).join() }; });
      ok(last.n === 4 && last.on === "pos" && last.running === 0 && last.w === "97.7%,82%,88.5%,76.6%,84.9%,68.1%,91.9%,71%", `${width}px backtest: five quick presses end on the last one, at rest, bars at their values`, JSON.stringify(last));

      await s.show(".fa-visual");
      const fa = (view) => s.page.evaluate((k) => { document.querySelector(`.fa-chips [data-view=${k}]`).click(); const f = document.querySelector(".fa-visual");
        return { pressed: [...f.querySelectorAll(".fa-chips button")].map((x) => x.getAttribute("aria-pressed")).join(), lines: !f.querySelector(".fa-lines").hidden, bridge: !f.querySelector(".fa-bridge").hidden,
          rows: [...f.querySelectorAll(".fa-row")].map((r) => r.getAttribute("aria-label")).length, text: f.querySelector(".fa-lines").textContent.replace(/\s+/g, " "),
          svg: [...f.querySelectorAll(".fa-bridge svg")].map((v) => v.textContent.replace(/\s+/g, " ").trim()).join(" / "), rects: [...f.querySelectorAll(".fa-wide rect")].map((r) => r.getAttribute("x") + ":" + r.getAttribute("width")).join() }; }, view);
      const byLine = await fa("lines");
      ok(byLine.pressed === "false,true" && byLine.lines && !byLine.bridge && byLine.rows === 3 && /−\$180K · \+\$4K/.test(byLine.text) && /−\$182K/.test(byLine.text) && /Budget \$16\.11M → actual \$15\.65M/.test(byLine.text), `${width}px variance, By product: state and all three lines' figures at once`, byLine.text.slice(0, 120));
      const total = await fa("total");
      ok(total.pressed === "true,false" && total.bridge && !total.lines && /Volume −\$481K/.test(total.svg) && /Rate \+\$23K/.test(total.svg) && /Total −\$459K/.test(total.svg) && / 0 \//.test(total.svg + " /") && total.rects === "113.5:346.5,113.5:16.3,129.8:330.2",
        `${width}px variance, Total: axis, labels, figures and bar geometry unchanged`, total.svg + " " + total.rects);
      const quick = await s.page.evaluate(async () => { for (const k of ["lines", "total", "lines", "total", "lines"]) { document.querySelector(`.fa-chips [data-view=${k}]`).click(); await new Promise((r) => setTimeout(r, 30)); } await new Promise((r) => setTimeout(r, 500));
        const f = document.querySelector(".fa-visual"); return { lines: !f.querySelector(".fa-lines").hidden, bridge: !f.querySelector(".fa-bridge").hidden, running: f.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && !/bt-pill/.test(a.effect.target.className)).length }; });
      ok(quick.lines && !quick.bridge && quick.running === 0, `${width}px variance: five quick presses end on By product, at rest`, JSON.stringify(quick));
      ok(!s.errors.length, `${width}px charts: no errors`, s.errors.join("; "));
      await s.close();
    }
    // Keyboard: the chips are reached by Tab and switched by Enter and Space, and a key press adds no new motion.
    const s = await open({ init: recorder });
    await s.page.focus('[data-split="all"]'); await s.page.keyboard.press("Tab"); await s.page.evaluate(() => { moves.length = 0; }); await s.page.keyboard.press("Enter"); await wait(60);
    const k1 = await s.page.evaluate(() => ({ on: document.querySelector('#bt [aria-pressed="true"]').dataset.split, focus: document.activeElement.dataset.split, rise: moves.filter((m) => /^bt-g/.test(m)).length, ring: getComputedStyle(document.activeElement).outlineStyle }));
    await s.page.keyboard.press("Tab"); await s.page.keyboard.press("Space"); await wait(60);
    const k2 = await s.page.evaluate(() => document.querySelector('#bt [aria-pressed="true"]').dataset.split);
    ok(k1.on === "pos" && k1.focus === "pos" && k1.ring !== "none" && k2 === "season", "keyboard: Tab, Enter and Space switch the backtest split, focus stays visible on the chip", JSON.stringify(k1) + k2);
    ok(k1.rise === 0, "keyboard: a key press does not add the new row motion", String(k1.rise));
    await s.close();
    const r = await open({ motion: "reduce", init: recorder });
    await r.show("#bt"); await r.page.evaluate(() => { moves.length = 0; document.querySelector("[data-split=pos]").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 })); document.querySelector(".fa-chips [data-view=lines]").click(); document.querySelector(".fa-chips [data-view=total]").click(); }); await wait(200);
    const rm = await r.page.evaluate(() => moves.join());
    ok(rm === "", "Reduce Motion: chart switches move nothing", rm);
    await r.close();
  },

  // The enlarged screenshot as a viewer: caption, step, recording, interruption, focus.
  async viewer() {
    for (const width of [1440, 390]) {
      const s = await open({ width, init: recorder }), A = "#case-adequate .shot", D = "#case-draft .shot";
      await s.show(A); await s.until((q) => document.querySelector(q + " .img-dark").naturalWidth, A);
      await s.page.locator(A).click(); await s.until(() => document.getElementById("lightbox").open); await wait(400);
      const info = () => s.page.evaluate(() => { const g = (i) => document.getElementById(i), v = g("lb-vid"), bar = g("lb-bar").getBoundingClientRect(), lb = g("lightbox").getBoundingClientRect();
        return { name: g("lb-name").textContent, tag: g("lb-tag").textContent, demo: g("lb-demo").href, count: g("lb-count").textContent, img: g("lightbox-img").src.split("/").pop().split("?")[0], alt: g("lightbox-img").alt.slice(0, 28),
          bar: !g("lb-bar").hidden && bar.width > 0 && bar.left >= lb.left - 1 && bar.right <= Math.min(innerWidth, lb.right) + 1 && bar.bottom <= innerHeight + 1, vid: !v.hidden, src: (v.getAttribute("src") || "").split("?")[0], controls: v.controls, muted: v.muted, paused: v.paused,
          modes: [...document.querySelectorAll("#lb-modes button")].map((b) => b.getAttribute("aria-pressed")).join(), small: [...document.querySelectorAll("#lb-bar button, #lb-bar a, .lb-close")].map((b) => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, "::after"), x = a.content !== "none" && a.position === "absolute" ? -2 * parseFloat(a.top) : 0; return Math.round(Math.min(r.width + x, r.height + x)); }).join() }; });
      const a = await info();
      ok(a.name === "Adequate" && a.tag === "Valuation, forecasting and market analysis" && a.demo === "https://adequate-alan.github.io/adequate/" && a.count === "1 / 2" && a.bar && !a.vid && a.modes === "true,false",
        `${width}px viewer: opens on the screenshot with the card's own name, tagline and demo link, bar in view`, JSON.stringify(a));
      ok(await s.until(() => document.getElementById("lightbox-img").naturalWidth === 1920), `${width}px viewer: the full-size file still arrives on demand`);
      await s.page.locator("#lb-next").click(); await s.until(() => document.getElementById("lb-name").textContent === "Draft Assistant"); await wait(250);
      const d = await info();
      ok(d.name === "Draft Assistant" && /^draft-dark/.test(d.img) && d.count === "2 / 2" && d.demo === "https://adequate-alan.github.io/lol-drafting/" && /^Draft Assistant draft room/.test(d.alt), `${width}px viewer: Next shows Draft Assistant with its own picture, text and link`, JSON.stringify(d));
      await s.page.keyboard.press("ArrowLeft"); await s.until(() => document.getElementById("lb-name").textContent === "Adequate");
      const slides = await s.page.evaluate(() => moves.filter((m) => /^lb-stage/.test(m)).length);
      ok((await info()).count === "1 / 2" && slides === 1, `${width}px viewer: the left arrow key steps back; only the pointer press slid the picture`, String(slides));
      await s.page.locator('#lb-modes [data-mode="vid"]').click(); await s.until(() => !document.getElementById("lb-vid").hidden, null, 8000);
      const v = await info(); const playing = await s.until(() => { const x = document.getElementById("lb-vid"); return !x.paused && x.currentTime > 0; }, null, 8000);
      ok(v.vid && /^assets\/video\/adequate-dark\.(mp4|webm)$/.test(v.src) && v.controls && v.muted && v.modes === "false,true" && v.bar, `${width}px viewer: Recording shows this project's clip, muted, with the browser's controls`, JSON.stringify(v));
      ok(playing, `${width}px viewer: the recording plays`);
      await s.page.evaluate(() => document.getElementById("lb-vid").pause()); await wait(300);
      ok(await s.page.evaluate(() => document.getElementById("lb-vid").paused), `${width}px viewer: the visitor's pause holds`);
      await s.page.locator('#lb-modes [data-mode="shot"]').click(); await wait(100);
      const b = await info();
      ok(!b.vid && b.paused && b.modes === "true,false", `${width}px viewer: Screenshot puts the still back and stops the clip`, JSON.stringify(b));
      if (width < 700) ok(b.small.split(",").every((n) => +n >= 44 || +n === 0), "390px viewer: every control is at least 44px to touch", b.small);
      await s.page.locator('#lb-modes [data-mode="vid"]').click(); await s.page.keyboard.press("Escape");
      const shut = await s.until(() => !document.getElementById("lightbox").open);
      const after = await s.page.evaluate((q) => ({ focus: document.activeElement === document.querySelector(q), src: document.getElementById("lb-vid").getAttribute("src"), fit: document.getElementById("lightbox").classList.contains("lb-fit") }), A);
      ok(shut && after.focus && !after.src && !after.fit, `${width}px viewer: Escape closes it, unloads the clip and returns focus to the card that opened it`, JSON.stringify(after));

      // Interruption: closed part-way through opening, it never grows on the way back.
      const trace = await s.page.evaluate(async (q) => {
        const lb = document.getElementById("lightbox"), area = () => { const r = lb.getBoundingClientRect(); return lb.open ? Math.round(r.width * r.height) : 0; }, seen = [];
        document.querySelector(q).click(); const t0 = performance.now();
        while (!lb.open && performance.now() - t0 < 3000) await new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
        const atClose = area(), full = Math.round(lb.offsetWidth * lb.offsetHeight);
        lb.dispatchEvent(new Event("cancel", { cancelable: true }));
        while (lb.open && performance.now() - t0 < 4000) { seen.push(area()); await new Promise((r) => requestAnimationFrame(r)); }
        return { atClose, full, max: Math.max(...seen, 0), open: lb.open, focus: document.activeElement === document.querySelector(q) };
      }, A);
      ok(!trace.open && trace.focus && trace.atClose < trace.full * 0.98 && trace.max <= trace.atClose * 1.02, `${width}px viewer: closed mid-open, it turns round from where it is (never jumps to full size), focus returns`, JSON.stringify(trace));
      const rapid = await s.page.evaluate(async (q) => { const lb = document.getElementById("lightbox"), c = document.querySelector(q);
        for (let i = 0; i < 5; i++) { c.click(); await new Promise((r) => setTimeout(r, 70)); lb.dispatchEvent(new Event("cancel", { cancelable: true })); await new Promise((r) => setTimeout(r, 40)); }
        await new Promise((r) => setTimeout(r, 600)); return { open: lb.open, anims: lb.getAnimations().length, focus: document.activeElement === c }; }, D);
      ok(!rapid.open && rapid.anims === 0, `${width}px viewer: five quick open and close presses end closed and at rest`, JSON.stringify(rapid));
      ok(!s.errors.length, `${width}px viewer: no errors`, s.errors.join("; "));
      await s.close();
    }
    // Faults (Jan 2, 2027, from Dot's review): a failing encoding, both failing, and a step or a close while one loads.
    const state = (page) => page.evaluate(() => { const g = (i) => document.getElementById(i), v = g("lb-vid"), i = g("lightbox-img").getBoundingClientRect();
      return { name: g("lb-name").textContent, vid: !v.hidden, src: (v.getAttribute("src") || "").split("?")[0], err: v.error ? v.error.code : 0, modes: [...document.querySelectorAll("#lb-modes button")].map((b) => b.getAttribute("aria-pressed")).join(),
        status: g("lb-status").hidden ? "" : g("lb-status").textContent, role: g("lb-status").getAttribute("role"), img: i.width > 100 && i.height > 60 && !g("lightbox-img").hidden, bar: !g("lb-bar").hidden, fit: g("lightbox").classList.contains("lb-fit") }; });
    const faulty = async (fail, run) => { net.fail.push(...fail); const s = await open({});
      try { await s.show("#case-adequate .shot"); await s.until(() => document.querySelector("#case-adequate .img-dark").naturalWidth); await s.page.locator("#case-adequate .shot").click(); await s.until(() => document.getElementById("lightbox").open); await wait(350); await run(s); ok(!s.errors.length, "  no script errors in that run", s.errors.join("; ")); }
      finally { net.fail.length = 0; await s.close(); } };
    await faulty([/video\/.*\.mp4/], async (s) => {
      await s.page.locator('#lb-modes [data-mode="vid"]').click(); const early = await state(s.page);
      const plays = await s.until(() => { const v = document.getElementById("lb-vid"); return !v.hidden && !v.paused && v.currentTime > 0; }, null, 9000), a = await state(s.page);
      ok(early.img && !early.vid && early.status === "Loading the recording\u2026" && early.role === "status", "MP4 fails: the screenshot stays up with a loading status while the recording is fetched", JSON.stringify(early));
      ok(plays && a.src === "assets/video/adequate-dark.webm" && a.err === 0 && a.modes === "false,true" && a.status === "" && a.bar, "MP4 fails: the viewer falls back to WebM and plays it, as the card does", JSON.stringify(a));
    });
    await faulty([/video\/.*\.(mp4|webm)/], async (s) => {
      await s.page.locator('#lb-modes [data-mode="vid"]').click();
      const back = await s.until(() => !document.getElementById("lb-status").hidden && /didn/.test(document.getElementById("lb-status").textContent), null, 9000), a = await state(s.page);
      ok(back && !a.vid && a.img && a.modes === "true,false" && a.src === "" && !a.fit && a.bar && a.name === "Adequate" && a.status === "The recording didn\u2019t load. Choose Recording to try again.", "both encodings fail: Screenshot is selected again over the still picture, caption and steps stay, and the status says so", JSON.stringify(a));
      net.fail.length = 0; await s.page.locator('#lb-modes [data-mode="vid"]').click();
      const again = await s.until(() => { const v = document.getElementById("lb-vid"); return !v.hidden && !v.paused && v.currentTime > 0; }, null, 9000);
      ok(again && (await state(s.page)).status === "", "both encodings fail: choosing Recording again retries, and plays once the files are back");
      await s.page.locator("#lb-next").click(); await s.until(() => document.getElementById("lb-name").textContent === "Draft Assistant"); const n = await state(s.page);
      ok(!n.vid && n.src === "" && n.modes === "true,false" && n.status === "", "a step while a recording shows: the other project opens on its screenshot", JSON.stringify(n));
    });
    // A recording that is still loading when the visitor steps on or closes never lands on the wrong project.
    const slow = await open({ init: () => { const play = HTMLMediaElement.prototype.play; window.held = []; HTMLMediaElement.prototype.play = function () { if (this.id !== "lb-vid") return play.call(this); const me = this; return new Promise((res, rej) => held.push(() => play.call(me).then(res, rej))); }; } });
    await slow.show("#case-adequate .shot"); await slow.until(() => document.querySelector("#case-adequate .img-dark").naturalWidth); await slow.page.locator("#case-adequate .shot").click(); await slow.until(() => document.getElementById("lightbox").open); await wait(350);
    await slow.page.locator('#lb-modes [data-mode="vid"]').click(); await slow.page.locator("#lb-next").click(); await slow.until(() => document.getElementById("lb-name").textContent === "Draft Assistant");
    await slow.page.evaluate(() => held.splice(0).forEach((f) => f())); await wait(1500); const st = await state(slow.page);
    ok(st.name === "Draft Assistant" && !st.vid && st.src === "" && st.modes === "true,false" && st.status === "", "step while a recording loads: the late recording never shows over the other project", JSON.stringify(st));
    await slow.page.locator('#lb-modes [data-mode="vid"]').click(); await slow.page.keyboard.press("Escape"); await slow.until(() => !document.getElementById("lightbox").open);
    await slow.page.evaluate(() => held.splice(0).forEach((f) => f())); await wait(1200);
    const cl = await slow.page.evaluate(() => { const v = document.getElementById("lb-vid"); return { open: document.getElementById("lightbox").open, src: v.getAttribute("src"), paused: v.paused, hidden: v.hidden }; });
    ok(!cl.open && !cl.src && cl.hidden && !slow.errors.length, "close while a recording loads: the late start finds no recording loaded and nothing shown", JSON.stringify(cl) + slow.errors.join(";"));
    await slow.close();

    const r = await open({ motion: "reduce", init: recorder });
    await r.show("#case-adequate .shot"); await r.page.locator("#case-adequate .shot").click(); await r.until(() => document.getElementById("lightbox").open); await wait(300);
    await r.page.evaluate(() => { moves.length = 0; }); await r.page.locator("#lb-next").click(); await wait(300); await r.page.locator('#lb-modes [data-mode="vid"]').click(); await wait(200);
    const m = await r.page.evaluate(() => ({ m: moves.filter((x) => /:move|^css:/.test(x)).join(), name: document.getElementById("lb-name").textContent, pill: getComputedStyle(document.querySelector("#lb-modes .bt-pill")).transitionDuration }));
    ok(m.m === "" && m.name === "Draft Assistant" && m.pill === "0s", "Reduce Motion: stepping and switching in the viewer move nothing", JSON.stringify(m));
    await r.close();
  },

  // Approved interactions next to the new work still answer.
  async kept() {
    for (const motion of ["no-preference", "reduce"]) {
      const s = await open({ motion }), tag = motion === "reduce" ? "Reduce Motion" : "default";
      // Badge: a tap flips it, a drag swings it (both are the visitor's own action, so both run under Reduce Motion).
      const badge = s.page.locator("#badge"), box = await badge.boundingBox();
      await badge.click(); await wait(700);
      const flipped = await s.page.evaluate(() => ({ p: document.getElementById("badge").getAttribute("aria-pressed"), t: document.querySelector(".badge-card").style.transform }));
      await s.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await s.page.mouse.down(); await s.page.mouse.move(box.x + box.width / 2 + 140, box.y + box.height / 2 + 60, { steps: 8 }); await wait(80);
      const dragged = await s.page.evaluate(() => ({ live: document.getElementById("lanyard").classList.contains("live"), x: new DOMMatrix(getComputedStyle(document.getElementById("badge")).transform).e }));
      await s.page.mouse.up();
      await s.page.focus("#badge"); await s.page.keyboard.press("Enter"); await wait(100);
      const keyed = await s.page.evaluate(() => document.getElementById("badge").getAttribute("aria-pressed"));
      ok(flipped.p === "true" && /rotateY\(-?1[0-9]{2}/.test(flipped.t) && dragged.live && dragged.x > 40 && keyed === "false", `${tag}: the badge flips on a click and on Enter, and follows a drag`, JSON.stringify({ flipped, dragged, keyed }));
      // Typewriter: under Reduce Motion the headline is whole and still, with no pause button and no caret.
      if (motion === "reduce") {
        const seen = await s.page.evaluate(async () => { const t = document.getElementById("tw"), b = document.getElementById("tw-toggle"), words = new Set(), h = document.getElementById("hero-h");
          for (let i = 0; i < 60; i++) { words.add(t.textContent); await new Promise((r) => setTimeout(r, 100)); }
          return { words: [...words].join("|"), typing: t.classList.contains("typing"), caret: getComputedStyle(t, "::after").content, btn: b.hidden, text: h.innerText.replace(/\s+/g, " ").trim(), label: h.getAttribute("aria-label"), min: t.style.minWidth }; });
        ok(seen.words === "decisions." && !seen.typing && (seen.caret === "none" || seen.caret === "normal") && seen.btn && /^FINANCE MEETS TECHNOLOGY\. DATA MEETS DECISIONS\.$/i.test(seen.text) && seen.label === "Finance meets technology. Data meets decisions.",
          "Reduce Motion: for six seconds the headline stays whole, with no typing, caret or pause button", JSON.stringify(seen));
      }
      const tw = motion === "reduce" ? null : await s.page.evaluate(async () => { const b = document.getElementById("tw-toggle"), t = document.getElementById("tw"), w0 = t.getBoundingClientRect().width; b.click(); const a = t.textContent; await new Promise((r) => setTimeout(r, 2600));
        return { hidden: b.hidden, pressed: b.getAttribute("aria-pressed"), label: b.getAttribute("aria-label"), held: a === t.textContent && /^(decisions|forecasts|budgets|insights)\.$/.test(a), w: Math.abs(t.getBoundingClientRect().width - w0) < 0.5, min: t.style.minWidth }; });
      if (tw) ok(!tw.hidden && tw.pressed === "true" && tw.label === "Play headline animation" && tw.held && tw.w && /em$/.test(tw.min), `${tag}: the headline pause holds a whole word at a reserved width`, JSON.stringify(tw));
      // Preview recording: plays in view, the visitor's pause survives a scroll away and back.
      await s.show("#case-adequate .shot-wrap"); const plays = await s.until(() => { const v = document.querySelector("#case-adequate .shot-vid"); return !v.paused && v.currentTime > 0; }, null, 9000);
      await s.page.locator("#case-adequate .vid-toggle").click(); await s.show("#contact"); await wait(300); await s.show("#case-adequate .shot-wrap"); await wait(600);
      const pv = await s.page.evaluate(() => { const v = document.querySelector("#case-adequate .shot-vid"), b = document.querySelector("#case-adequate .vid-toggle"); return { paused: v.paused, pressed: b.getAttribute("aria-pressed"), label: b.getAttribute("aria-label"), other: document.querySelector("#case-draft .shot-vid").getAttribute("src") }; });
      ok(plays && pv.paused && pv.pressed === "false" && pv.label === "Play a short preview of Adequate", `${tag}: the preview plays in view and a manual pause is kept after scrolling away and back`, JSON.stringify(pv));
      // Contact board: pause key, channel keys, fader, skin.
      await s.show("#board");
      const bd = await s.page.evaluate(async () => { const g = (i) => document.getElementById(i), p = g("scr-pause"), scr = document.querySelector(".board-screen"); p.click(); const st = [p.getAttribute("aria-pressed"), p.getAttribute("aria-label")].join();
        document.querySelector('.board [data-ch="2"]').click(); await new Promise((r) => setTimeout(r, 900)); const loc = g("scr-big").textContent + "|" + g("board-fader").value;
        const f = g("board-fader"); f.value = "3"; f.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 900)); const mono = g("scr-big").textContent + "|" + scr.classList.contains("scr-mono");
        const skin = scr.getAttribute("data-skin"); g("scr-main").click(); await new Promise((r) => setTimeout(r, 2600));
        return { st, loc, mono, skin: skin + ">" + scr.getAttribute("data-skin"), still: g("scr-big").textContent, mail: document.querySelector('.board a.block[href^="mailto:"]').getAttribute("href"), cv: document.querySelector('.board a.block[href^="resume/"]').getAttribute("href") }; });
      ok(bd.st === "true,Play the screen" && bd.loc === "Orlando, FL|2" && bd.mono === "AM|true" && bd.skin === "0>1" && bd.still === "AM" && bd.mail === "mailto:alanmuniz11k@gmail.com" && bd.cv === "resume/Alan_Muniz_Resume.pdf?v=20261226",
        `${tag}: contact board pause, location key, fader and screen colour answer; paused, it stays put; Email and Resume links unchanged`, JSON.stringify(bd));
      ok(!s.errors.length, `${tag}: no errors`, s.errors.join("; "));
      await s.close();
    }
    // Typewriter, live setting change: caught mid-word it settles at once and stays; switched back it types again.
    {
      const s = await open({});
      const cycles = await s.until(() => { const t = document.getElementById("tw").textContent; return t.length > 0 && !["decisions.", "forecasts.", "budgets.", "insights."].includes(t); }, null, 9000);
      const w0 = await s.page.evaluate(() => document.getElementById("tw").getBoundingClientRect().width);
      await s.page.emulateMedia({ reducedMotion: "reduce" });
      const now = await s.page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); const t = document.getElementById("tw"), b = document.getElementById("tw-toggle"), seen = new Set([t.textContent]);
        for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 100)); seen.add(t.textContent); }
        return { seen: [...seen].join("|"), typing: t.classList.contains("typing"), btn: b.hidden, w: t.getBoundingClientRect().width }; });
      ok(cycles && now.seen === "decisions." && !now.typing && now.btn && Math.abs(now.w - w0) < 0.5, "Reduce Motion switched on mid-word: the full headline is back at once and nothing types for the next four seconds; its width holds", JSON.stringify(now));
      await s.page.emulateMedia({ reducedMotion: "no-preference" });
      const again = await s.until(() => document.getElementById("tw").textContent !== "decisions.", null, 6000);
      const ui = await s.page.evaluate(() => ({ btn: document.getElementById("tw-toggle").hidden, typing: document.getElementById("tw").classList.contains("typing") }));
      ok(again && !ui.btn && ui.typing, "Reduce Motion switched off again: typing resumes and the pause button is back (so the check can see the motion it forbids)", JSON.stringify(ui));
      await s.page.locator("#tw-toggle").click(); await s.page.emulateMedia({ reducedMotion: "reduce" }); await wait(200); await s.page.emulateMedia({ reducedMotion: "no-preference" }); await wait(3200);
      const held = await s.page.evaluate(() => ({ t: document.getElementById("tw").textContent, p: document.getElementById("tw-toggle").getAttribute("aria-pressed"), typing: document.getElementById("tw").classList.contains("typing") }));
      ok(/^(decisions|forecasts|budgets|insights)\.$/.test(held.t) && held.p === "true" && !held.typing && !s.errors.length, "a visitor's own pause survives the setting going on and off", JSON.stringify(held));
      await s.close();
    }
    // Theme: the choice is saved, survives a reload and carries to the privacy page; the label follows.
    const s = await open({ theme: "dark" });
    await s.page.locator("#theme-toggle").click(); await wait(400);
    const t1 = await s.page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("theme"), document.getElementById("theme-toggle").getAttribute("aria-label")].join());
    await s.page.reload({ waitUntil: "load" }); const t2 = await s.page.evaluate(() => document.documentElement.dataset.theme);
    await s.page.goto(`${SITE}/privacy.html`); const t3 = await s.page.evaluate(() => document.documentElement.dataset.theme);
    ok(t1 === "light,light,Switch to dark mode" && t2 === "light" && t3 === "light", "theme: the switch is saved, survives a reload and carries to the privacy page", [t1, t2, t3].join(" | "));
    await s.close();
  },

  // Keyboard and history: the tab order at the top, nav links, the address hash and Back and Forward.
  async keys() {
    const s = await open({});
    const order = [];
    for (let i = 0; i < 12; i++) { await s.page.keyboard.press("Tab"); order.push(await s.page.evaluate(() => { const a = document.activeElement; return (a.id || a.getAttribute("aria-label") || a.textContent.trim()).slice(0, 18) + (getComputedStyle(a).outlineStyle !== "none" || getComputedStyle(a).boxShadow !== "none" ? "" : "!"); })); }
    const want = ["Skip to content", "Alan Muniz", "Work", "Experience", "Skills", "Education", "About", "Contact", "LinkedIn", "theme-toggle", "Resume", "tw-toggle"];
    ok(order.join() === want.join(), "keyboard: the tab order through the header is unchanged and every stop shows focus", order.join());
    const land = async (act) => { await act(); await s.page.waitForFunction(() => new Promise((r) => { let y = scrollY, n = 0; const t = () => { n = scrollY === y ? n + 1 : 0; y = scrollY; n > 8 ? r(true) : requestAnimationFrame(t); }; t(); })); return s.page.evaluate(() => ({ hash: location.hash, y: Math.round(scrollY) })); };
    await s.page.locator('.site-nav a[href="#about"]').focus(); const a = await land(() => s.page.keyboard.press("Enter"));
    const top = await s.page.evaluate(() => Math.round(document.getElementById("about").getBoundingClientRect().top));
    await s.page.locator('.site-nav a[href="#work"]').focus(); const w = await land(() => s.page.keyboard.press("Enter"));
    const b = await land(() => s.page.goBack()), f = await land(() => s.page.goForward());
    ok(a.hash === "#about" && top >= 0 && top <= 120 && w.hash === "#work" && b.hash === "#about" && Math.abs(b.y - a.y) < 4 && f.hash === "#work" && Math.abs(f.y - w.y) < 4, "keyboard and history: nav links set the hash and land under the header; Back and Forward return to the same places", JSON.stringify({ a, top, w, b, f }));
    const cur = await s.page.evaluate(() => [...document.querySelectorAll('.site-nav a[aria-current="true"]')].map((x) => x.textContent).join());
    ok(cur === "Work" && !s.errors.length, "the nav marks the section in view", cur);
    await s.close();
  },

  // Utility pages stay static: no animation of any kind, and Home goes home. Plus sideways scroll and unexpected shifts.
  async pages() {
    for (const path of ["privacy.html", "404.html"]) {
      const s = await open({ path, init: recorder });
      await s.page.mouse.wheel(0, 400); await wait(300);
      const r = await s.page.evaluate(() => ({ moves: moves.join(), anims: document.getAnimations().length, covered: document.querySelectorAll(".mo-wait, .mo-in").length, vt: [...document.styleSheets].some((sh) => { try { return [...sh.cssRules].some((x) => /@view-transition/.test(x.cssText)); } catch { return false; } }) }));
      ok(r.moves === "" && r.anims === 0 && r.covered === 0 && !r.vt, `${path}: nothing animates and no page transition is declared`, JSON.stringify(r));
      const home = s.page.locator(path === "404.html" ? "main a.btn" : "header a.btn"); await home.focus(); await s.page.keyboard.press("Enter"); await s.page.waitForURL(`${SITE}/`);
      ok(await s.page.evaluate(() => !!document.getElementById("hero-h")), `${path}: Home returns to the home page by keyboard`);
      if (path === "privacy.html") { await s.page.goBack(); ok(/privacy\.html$/.test(s.page.url()), "privacy.html: Back returns to it from the home page"); }
      await s.close();
    }
    const jobs = WIDTHS.flatMap((w) => ["dark", "light"].map((t) => async () => {
      const bits = [];
      for (const path of ["", "privacy.html", "404.html"]) {
        const s = await open({ width: w, theme: t, path, init: () => { window.cls = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) cls += e.value; })).observe({ type: "layout-shift", buffered: true }); } catch {} } });
        const h = await s.page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < h; y += 500) { await s.page.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y); await wait(70); }
        await wait(300);
        const r = await s.page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cls: +cls.toFixed(4), covered: document.querySelectorAll(".mo-wait, .mo-in").length }));
        bits.push(`${path || "home"} over ${r.over} cls ${r.cls}${r.covered ? " covered " + r.covered : ""}${s.errors.length ? " errors" : ""}`);
        await s.close();
      }
      ok(bits.every((b) => / over 0 cls 0(\.00\d+)? ?$/.test(b) || / over 0 cls 0$/.test(b)), `${w}px ${t}: no sideways scroll and no layout shift while scrolling home, privacy and 404`, bits.join("; "));
      console.log(`      ${w}px ${t}: ${bits.join("; ")}`);
    }));
    await Promise.all(Array.from({ length: 3 }, async () => { while (jobs.length) await jobs.shift()(); }));
  },
};

try {
  for (const [name, run] of Object.entries(groups)) if (!only.length || only.includes(name)) { console.log(`-- ${name}`); deckList = !STACK.includes(name) && process.env.DECK !== "stack"; await run(); }
} finally { await browser.close(); net.close(); }
console.log(`${count - bad} of ${count} passed`);
process.exit(bad ? 1 : 0);
