/**
 * The whole site, opened the way people open it: six screen sizes, a mouse, a
 * finger and a keyboard. Run it with `node test/pages.mjs`.
 *
 * It checks the things that actually break: something sticking off the side,
 * a link covered by a heading, a touch target too small for a thumb, a picture
 * that never loads, the bottom-left corner that belongs to the signature, and
 * whether the moving pages hold their frame rate.
 */
import pw from "/opt/node22/lib/node_modules/playwright/index.js";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = pw;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");
const PAGES = ["index.html", "product.html", "about.html", "made.html", "play.html"];
const SIZES = [
  { name: "laptop 1440x900", width: 1440, height: 900, touch: false },
  { name: "short laptop 1280x680", width: 1280, height: 680, touch: false },
  { name: "tablet 820x1180", width: 820, height: 1180, touch: true },
  { name: "phone 390x844", width: 390, height: 844, touch: true },
  { name: "phone 360x640", width: 360, height: 640, touch: true },
  { name: "small phone 320x568", width: 320, height: 568, touch: true },
];

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp" };
const fails = [];
const notes = [];
function bad(where, what) { fails.push(`${where}: ${what}`); }

function serve() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch { res.writeHead(404).end("no"); }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

for (const size of SIZES) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
    isMobile: size.touch,
    hasTouch: size.touch,
  });
  for (const file of PAGES) {
    const where = `${file} @ ${size.name}`;
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${base}/${file}`, { waitUntil: "load" });
    await page.waitForTimeout(900);

    // Walk the whole page so lazy pictures load and sticky things settle.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight * 0.8) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 160));
    });

    const report = await page.evaluate((screenW) => {
      const out = { over: [], small: [], covered: [], broken: [], corner: [] };
      if (document.documentElement.scrollWidth > screenW + 1) {
        out.over.push(`page is ${document.documentElement.scrollWidth} wide on a ${screenW} screen`);
      }
      const scroller = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if (o === "auto" || o === "scroll") return true;
        }
        return false;
      };
      for (const el of document.querySelectorAll("main *, nav *, now-you-know *")) {
        const r = el.getBoundingClientRect();
        if (r.width && r.right > screenW + 1 && !scroller(el)) {
          out.over.push(`${el.tagName.toLowerCase()}.${el.className || "?"} reaches ${Math.round(r.right)}`);
        }
      }
      for (const img of document.images) {
        if (!img.complete || img.naturalWidth === 0) out.broken.push(img.getAttribute("src"));
      }
      // Our own links and buttons: reachable, and big enough for a thumb.
      const mine = [...document.querySelectorAll("main a, main button, nav a, .rail-go")];
      for (const el of mine) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (cy < 0 || cy > window.innerHeight) continue;
        const hit = document.elementFromPoint(cx, cy);
        if (hit && !el.contains(hit) && !hit.contains(el)) {
          out.covered.push(`${el.textContent.trim().slice(0, 28)} covered by ${hit.tagName.toLowerCase()}.${hit.className || "?"}`);
        }
        if (matchMedia("(pointer: coarse)").matches && r.height < 44) {
          out.small.push(`${el.textContent.trim().slice(0, 28)} is ${Math.round(r.height)}px tall`);
        }
      }
      // The bottom-left 230x60 belongs to the signature alone.
      for (let x = 10; x <= 220; x += 70) {
        for (let y = window.innerHeight - 50; y < window.innerHeight; y += 25) {
          const el = document.elementFromPoint(x, y);
          if (!el) continue;
          if (el.closest("#amogh-signature, .amogh-signature, [id^='amogh']")) continue;
          if (el === document.body || el === document.documentElement || el.tagName === "MAIN") continue;
          // Page content scrolls under the signature; only things pinned there matter.
          let pinned = false;
          for (let p = el; p; p = p.parentElement) {
            const pos = getComputedStyle(p).position;
            if (pos === "fixed" || pos === "sticky") { pinned = true; break; }
          }
          if (!pinned) continue;
          out.corner.push(`${el.tagName.toLowerCase()}.${el.className || "?"} at ${x},${y}`);
        }
      }
      return out;
    }, size.width);

    for (const k of ["over", "small", "covered", "broken", "corner"]) {
      for (const m of new Set(report[k])) bad(where, `${k}: ${m}`);
    }
    for (const e of errors) {
      if (/amogh-code\.github\.io|signature\.js|ERR_TUNNEL/.test(e)) continue;
      bad(where, `console: ${e.slice(0, 140)}`);
    }
    await page.close();
  }
  await ctx.close();
}

// --- frame rate, on the pages that move ------------------------------------
for (const [file, action] of [["index.html", "guess"], ["product.html", "deal"], ["play.html", "hero"]]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/${file}`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  if (action === "guess") await page.click("#guess-go");
  if (action === "deal") await page.click("#compare-deal");
  let dragging = null;
  if (action === "hero") {
    // Wait until the night has finished computing in the background, then
    // measure what a real drag feels like.
    await page.waitForSelector('#hero-canvas[data-night="ready"]', { timeout: 20000 });
    const box = await page.locator("#hero-canvas").boundingBox();
    await page.mouse.move(box.x + 26, box.y + box.height - 24);
    await page.mouse.down();
    dragging = (async () => {
      for (let i = 1; i <= 26; i++) {
        await page.mouse.move(box.x + 26 + ((box.width - 60) * i) / 26, box.y + box.height - 24);
        await page.waitForTimeout(90);
      }
      await page.mouse.up();
    })();
  }
  const measure = page.evaluate(async () => {
    let n = 0; let worst = 0; let last = performance.now();
    const t0 = last;
    await new Promise((done) => {
      const tick = () => {
        const now = performance.now();
        worst = Math.max(worst, now - last);
        last = now; n++;
        if (now - t0 < 2500) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    return { fps: Math.round((n / (last - t0)) * 1000), worst: Math.round(worst) };
  });
  const fps = await measure;
  await dragging;
  notes.push(`${file} while ${action}: ${fps.fps} fps, worst frame ${fps.worst} ms`);
  if (fps.fps < 50) bad(file, `only ${fps.fps} fps while ${action}`);
  await ctx.close();
}

// --- keyboard only ----------------------------------------------------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/index.html`, { waitUntil: "load" });
  await page.waitForTimeout(900);
  let landed = null;
  for (let i = 0; i < 12 && !landed; i++) {
    await page.keyboard.press("Tab");
    const href = await page.evaluate(() => document.activeElement?.getAttribute?.("href") ?? null);
    if (href === "play.html") landed = href;
  }
  if (!landed) bad("index.html", "could not reach the Start link with the keyboard");
  else {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(700);
    if (!page.url().endsWith("play.html")) bad("index.html", "Enter on Start did not open the laboratory");
  }
  await ctx.close();
}

// --- the live pieces really produce a number --------------------------------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/made.html`, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  const ms = await page.textContent("#bench-ms");
  const score = await page.textContent("#bench-score");
  if (!/^[\d,]+$/.test(ms.trim())) bad("made.html", `the live night never reported a time (${ms})`);
  if (!/^\d+$/.test(score.trim())) bad("made.html", `the live night never reported a score (${score})`);
  else notes.push(`made.html: one night took ${ms} ms here and brought back ${score}%`);

  await page.goto(`${base}/index.html`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.click("#guess-go");
  await page.waitForTimeout(6000);
  const answer = await page.textContent("#guess-answer");
  if (!/\d+% came back/.test(answer)) bad("index.html", `the guess never answered (${answer.slice(0, 60)})`);
  else notes.push(`index.html guess: ${answer.slice(0, 48)}…`);
  await ctx.close();
}

// --- a finger, on a phone ---------------------------------------------------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${base}/play.html`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.locator("#room-night").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const before = await page.textContent("#night-readout");
  const box = await page.locator("#night-canvas").boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.08, box.y + box.height * 0.6);
  await page.waitForTimeout(700);
  const after = await page.textContent("#night-readout");
  if (before === after) bad("play.html @ phone", "tapping the evening changed nothing");
  // And a tap after lights out must say why it did nothing, not sit there mute.
  const quiet = await page.textContent("#night-readout");
  await page.touchscreen.tap(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await page.waitForTimeout(500);
  if ((await page.textContent("#night-readout")) !== quiet) bad("play.html @ phone", "a coffee after lights out changed the numbers");
  await ctx.close();
}

await browser.close();
server.close();

for (const n of notes) console.log("·", n);
if (fails.length === 0) {
  console.log(`\nAll clear: ${PAGES.length} pages × ${SIZES.length} sizes, plus frames, keyboard and touch.`);
} else {
  console.log(`\n${fails.length} problems:`);
  for (const f of fails) console.log("  ✗", f);
  process.exitCode = 1;
}
