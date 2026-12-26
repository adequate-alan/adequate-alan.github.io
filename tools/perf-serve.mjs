// Local stand-in for the live site's network, used by perf-bench.mjs and perf-check.mjs (Dec 25, 2026).
// Serves a folder as https://adequate-alan.github.io over HTTP/2 with GitHub Pages' gzip and 10-minute cache headers, and
// replays Google Fonts from a saved copy, both behind one shaped link: a round trip for each TCP handshake, half a round
// trip per direction for every chunk, and one shared downlink. Chrome is pointed here with host-resolver rules, so the
// page's real URLs, connection setup and cache rules are exercised. No dependencies beyond Playwright, Node and openssl.
import { createSecureServer } from "node:http2";
import { createServer, connect } from "node:net";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createHash, X509Certificate } from "node:crypto";
import { execFileSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";

export const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? "playwright");
export const SITE = "https://adequate-alan.github.io";
export const PROFILES = {
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, rtt: 150, kbps: 1638, cpu: 4 },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, rtt: 40, kbps: 10240, cpu: 1 },
};
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".pdf": "application/pdf", ".mp4": "video/mp4", ".webm": "video/webm" };
const FONT_CSS = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

// Google Fonts is saved once per machine; curl is used because it follows the machine's own proxy settings.
async function savedFonts() {
  const dir = join(tmpdir(), "portfolio-perf-fonts"); await mkdir(dir, { recursive: true });
  const cssFile = join(dir, "fonts.css");
  if (!existsSync(cssFile)) await writeFile(cssFile, execFileSync("curl", ["-sSf", "-A", UA, FONT_CSS]));
  const css = readFileSync(cssFile), files = new Map();
  for (const url of new Set(css.toString().match(/https:[^)]+\.woff2/g))) {
    const f = join(dir, createHash("sha1").update(url).digest("hex") + ".woff2");
    if (!existsSync(f)) await writeFile(f, execFileSync("curl", ["-sSf", url], { maxBuffer: 1e8 }));
    files.set(new URL(url).pathname, readFileSync(f));
  }
  return { css, files };
}

export async function network(dir, { rtt = 0, kbps = 0 } = {}) {
  const tls = mkdtempSync(join(tmpdir(), "perf-tls-")), key = join(tls, "k.pem"), crt = join(tls, "c.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-keyout", key, "-out", crt, "-subj", "/CN=perf",
    "-addext", "subjectAltName=DNS:adequate-alan.github.io,DNS:fonts.googleapis.com,DNS:fonts.gstatic.com"], { stdio: "ignore" });
  const cert = readFileSync(crt);
  const spki = createHash("sha256").update(new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" })).digest("base64");
  const fonts = await savedFonts(), zipped = new Map(), log = [], fail = [];
  // One shared downlink. Bodies leave in 4 KB pieces, hosts taking turns and each host sending its most urgent response
  // first (the request's own `priority` header). A response the browser cancels stops at once instead of draining.
  const jobs = [], bytesPerMs = kbps ? kbps / 8 : Infinity; let free = 0, pump = 0, lastHost = "";
  const run = () => {
    pump = 0;
    for (;;) {
      for (let i = jobs.length; i--;) if (jobs[i].res.destroyed || jobs[i].res.stream?.destroyed) jobs.splice(i, 1);
      if (!jobs.length) return;
      const now = performance.now(); if (free > now + 1) { pump = setTimeout(run, free - now); return; }
      const next = jobs.find((j) => j.host !== lastHost) ?? jobs[0];
      const job = jobs.filter((j) => j.host === next.host).reduce((a, b) => (b.urgency < a.urgency ? b : a));
      const part = job.body.subarray(job.at, job.at + 4096); job.at += part.length; lastHost = job.host;
      free = Math.max(free, now - 5) + part.length / bytesPerMs;
      jobs.splice(jobs.indexOf(job), 1);
      if (job.at < job.body.length) { job.res.write(part); jobs.push(job); } else job.res.end(part);
    }
  };
  const reply = (req, res, body) => {
    if (!kbps || !body.length) return res.end(body);
    jobs.push({ res, body, at: 0, host: req.headers[":authority"] ?? "", urgency: +(/u=(\d)/.exec(req.headers.priority ?? "")?.[1] ?? 3) });
    if (!pump) run();
  };
  const send = (req, res, body, headers) => {
    if (/text|svg/.test(headers["content-type"]) && /gzip/.test(req.headers["accept-encoding"] ?? "")) {
      const id = createHash("sha1").update(body).digest("hex");
      if (!zipped.has(id)) zipped.set(id, gzipSync(body));
      body = zipped.get(id); headers = { ...headers, "content-encoding": "gzip", vary: "Accept-Encoding" };
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
    if (range) {
      const a = +range[1], b = range[2] ? Math.min(+range[2], body.length - 1) : body.length - 1;
      if (a >= body.length) { res.writeHead(416); return res.end(); }
      res.writeHead(206, { ...headers, "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${body.length}`, "content-length": b - a + 1 });
      return reply(req, res, body.subarray(a, b + 1));
    }
    res.writeHead(200, { ...headers, "accept-ranges": "bytes", "content-length": body.length }); reply(req, res, body);
  };
  const origin = createSecureServer({ key: readFileSync(key), cert, allowHTTP1: true }, async (req, res) => {
    const host = (req.headers[":authority"] ?? req.headers.host ?? "").split(":")[0], url = new URL(req.url, `https://${host}`);
    log.push({ url: url.href, range: req.headers.range, t: performance.now() });
    res.on("error", () => {});
    try {
      if (fail.some((r) => r.test(url.href))) { res.writeHead(503); return res.end(); }
      const font = { "access-control-allow-origin": "*", "timing-allow-origin": "*" };
      if (host === "fonts.googleapis.com") return send(req, res, fonts.css, { ...font, "content-type": "text/css; charset=utf-8", "cache-control": "private, max-age=86400" });
      if (host === "fonts.gstatic.com") return send(req, res, fonts.files.get(url.pathname), { ...font, "content-type": "font/woff2", "cache-control": "public, max-age=31536000" });
      let f = join(dir, normalize(decodeURIComponent(url.pathname)));
      if ((await stat(f)).isDirectory()) f = join(f, "index.html");
      const body = await readFile(f), etag = `"${createHash("sha1").update(body).digest("hex").slice(0, 16)}"`;
      const headers = { "content-type": TYPES[extname(f)] ?? "application/octet-stream", "cache-control": "max-age=600", etag, "access-control-allow-origin": "*" };
      if (req.headers["if-none-match"] === etag) { res.writeHead(304, headers); return res.end(); }
      send(req, res, body, headers);
    } catch { try { res.writeHead(404); res.end("not found"); } catch {} }
  });
  origin.on("sessionError", () => {}); origin.on("tlsClientError", () => {});
  await new Promise((r) => origin.listen(0, "127.0.0.1", r));

  // The link adds the round trips.
  const sockets = new Set();
  const link = createServer((a) => {
    const b = connect(origin.address().port, "127.0.0.1"), opened = performance.now() + rtt; // the TCP handshake
    a.setNoDelay(true); b.setNoDelay(true);
    for (const s of [a, b]) { sockets.add(s); s.on("error", () => {}); s.on("close", () => { sockets.delete(s); a.destroy(); b.destroy(); }); }
    // Each direction is a queue, so chunks keep their order whatever the timers do.
    const pipe = (to) => { const q = []; let timer = 0;
      const drain = () => { timer = 0; while (q.length && q[0].at <= performance.now() + 0.5) { const { d } = q.shift(); if (to.writable) to.write(d); } if (q.length) timer = setTimeout(drain, Math.max(1, q[0].at - performance.now())); };
      return (d, at) => { q.push({ d, at }); if (!timer) timer = setTimeout(drain, Math.max(0, at - performance.now())); }; };
    const up = pipe(b), down = pipe(a);
    a.on("data", (d) => up(d, Math.max(performance.now(), opened) + rtt / 2));
    b.on("data", (d) => down(d, performance.now() + rtt / 2));
  });
  await new Promise((r) => link.listen(0, "127.0.0.1", r));
  const port = link.address().port;
  return {
    log, fail,
    // Only the three replayed hosts connect, all to this machine; every other host goes to a closed port and fails.
    proxy: { server: "http://127.0.0.1:9", bypass: "adequate-alan.github.io,fonts.googleapis.com,fonts.gstatic.com" },
    args: [`--ignore-certificate-errors-spki-list=${spki}`, "--disable-quic",
      `--host-resolver-rules=MAP adequate-alan.github.io 127.0.0.1:${port},MAP fonts.googleapis.com 127.0.0.1:${port},MAP fonts.gstatic.com 127.0.0.1:${port},MAP * ~NOTFOUND`],
    close() { for (const s of sockets) s.destroy(); link.close(); origin.close(); },
  };
}
