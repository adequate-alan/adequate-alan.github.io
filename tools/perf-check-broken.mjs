// Shows that perf-check.mjs catches what it is for (Dec 26, 2026). Each case is a temporary copy of the site with one thing
// broken in index.html; the check has to fail there, by name. An unbroken copy has to pass. The site itself is never edited.
//   node tools/perf-check-broken.mjs        Exit code 1 when a break goes unnoticed, or its line is no longer in index.html.
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const tools = dirname(fileURLToPath(import.meta.url)), site = resolve(tools, ".."), html = readFileSync(join(site, "index.html"), "utf8");
// [what is broken, the check to run, text of every line that has to fail, code to find, replacement]
const cases = [
  ["nothing (control)", "early", []], ["nothing (control)", "choice", []], ["nothing (control)", "focus", []], ["nothing (control)", "motion", []], ["nothing (control)", "cache", []],
  ["recordings load with the page", "early", ["390px: opening the page", "1440px: opening the page"], 'preload="none" aria-hidden="true" tabindex="-1" data-src="assets/video/adequate-"', 'preload="auto" src="assets/video/adequate-light.mp4" aria-hidden="true" tabindex="-1" data-src="assets/video/adequate-"'],
  ["a sliver in view starts a recording", "early", ["390px: a card less than 60%", "1440px: a card less than 60%"], ".intersectionRatio >= 0.6", ".intersectionRatio > 0"],
  ["both cards start together", "early", ["390px: a card in view fetches its own", "1440px: a card in view fetches its own"], "function want() { return chosen !== null ? chosen : inView; }", "function want() { return chosen !== null ? chosen : inView || !!document.querySelector(\".vid-on\"); } setInterval(function () { if (want() && v.paused) play(); }, 50);"],
  ["scrolling forgets a pause", "choice", ["paused by hand"], "inView = es[es.length - 1].intersectionRatio >= 0.6;", "chosen = null; inView = es[es.length - 1].intersectionRatio >= 0.6;"],
  ["a theme switch restarts the recording", "choice", ["theme switch while playing"], "v.currentTime = Math.min(r.t, v.duration || r.t);", ""],
  ["a failed recording can't be retried", "choice", ["pressing Play after a failure"], "if (chosen && failed) { failed = false; k = 0; }", ""],
  ["closing the picture drops focus", "focus", ["the Close button, by keyboard", "a click outside the picture"], 'lb.addEventListener("close", function () {', 'lb.addEventListener("close", function () { document.activeElement.blur();'],
  ["the page behind the picture stays reachable", "focus", ["Space enlarges a screenshot"], "lb.showModal();", "lb.show();"],
  ["the phone menu drops focus", "focus", ["phone menu: Escape"], "setMenu(false); menuBtn.focus();", "setMenu(false);"],
  ["the picture zooms under Reduce Motion", "motion", ["Reduce Motion: the enlarged"], "if (calm()) {\n            play(lb", "if (false) {\n            play(lb"],
  ["previews stay still under Reduce Motion", "motion", ["Reduce Motion: a preview in view"], "function want() { return chosen !== null ? chosen : inView; }", "function want() { return chosen !== null ? chosen : inView && !matchMedia(\"(prefers-reduced-motion: reduce)\").matches; }"],
  ["the recording's address changes every visit", "cache", ["a second visit within the cache time"], '"?v=" + v.dataset.version', '"?v=" + performance.timeOrigin'],
];

const root = mkdtempSync(join(tmpdir(), "perf-broken-")); let bad = 0;
async function run([what, check, lines, find, put], n) {
  let page = html;
  if (find) { if (html.split(find).length !== 2) { bad++; return console.log(`FAIL  ${what}: its line is not in index.html exactly once, update this case`); } page = html.replace(find, () => put); }
  const dir = mkdtempSync(join(root, `${n}-`)); writeFileSync(join(dir, "index.html"), page); symlinkSync(join(site, "assets"), join(dir, "assets"));
  const [code, out] = await new Promise((r) => execFile(process.execPath, [join(tools, "perf-check.mjs"), dir, check], (e, stdout, stderr) => r([e ? e.code : 0, stdout + stderr])));
  const failed = out.split("\n").filter((l) => l.startsWith("FAIL")), pass = lines.length ? code === 1 && lines.every((l) => failed.some((f) => f.includes(l))) : code === 0;
  if (!pass) bad++;
  console.log(`${pass ? "pass" : "FAIL"}  ${check}, ${what}: ${lines.length ? `${pass ? "noticed" : "NOT noticed"}${failed.map((f) => `\n        ${f}`).join("")}` : pass ? "passes" : out}`);
}
try { const queue = cases.map((c, n) => [c, n]); await Promise.all([1, 2, 3].map(async () => { for (let q; (q = queue.shift()); ) await run(...q); })); } finally { rmSync(root, { recursive: true, force: true }); }
console.log(`${cases.length - bad} of ${cases.length} as expected`); process.exit(bad ? 1 : 0);
