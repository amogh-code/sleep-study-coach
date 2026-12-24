/**
 * The screenshots on the product pages are not mock-ups: this script opens the
 * real site, plays each room the way a visitor would, and saves what it sees.
 *
 *   node tools/pictures.mjs            # uses a local server on docs/
 *   node tools/pictures.mjs --base https://amogh-code.github.io/sleep-study-coach
 */
import pw from "/opt/node22/lib/node_modules/playwright/index.js";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = pw;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs");
const out = path.join(root, "shots");

const TYPES = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml",
};

function serve() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith("/")) file = path.join(file, "index.html");
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end("no");
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

const LAPTOP = { width: 1280, height: 820, deviceScaleFactor: 2 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const HIDE = "#amogh-signature,.amogh-signature,[id^='amogh-sig']{display:none!important}";

async function shot(page, name, box) {
  await page.addStyleTag({ content: HIDE }).catch(() => {});
  await fs.mkdir(out, { recursive: true });
  const target = box ? await page.locator(box).first() : page;
  await target.screenshot({ path: path.join(out, `${name}.webp`), quality: 82, scale: "css" });
  process.stdout.write(`  ${name}.webp\n`);
}

/** Play the three rooms and photograph each one mid-use. */
async function rooms(browser, base, size, tag) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: size.deviceScaleFactor, isMobile: size.isMobile, hasTouch: size.hasTouch, reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto(`${base}/play.html`, { waitUntil: "load" });
  await page.waitForSelector("#hero-canvas");
  await page.waitForTimeout(1400);

  // Room one: drag the night about two thirds of the way across.
  const hero = await page.locator("#hero-canvas").boundingBox();
  await page.mouse.move(hero.x + 26, hero.y + hero.height - 24);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) {
    await page.mouse.move(hero.x + 26 + ((hero.width - 60) * 0.66 * i) / 14, hero.y + hero.height - 24);
    await page.waitForTimeout(24);
  }
  await page.mouse.up();
  await page.waitForTimeout(900);
  await shot(page, `room-brain-${tag}`, "#hero-stage");

  // Room two: wreck the night, then photograph the broken hypnogram.
  await page.locator("#room-night").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const wreck = page.locator("#night-wreck");
  if (await wreck.count()) await wreck.click();
  await page.waitForTimeout(1100);
  await shot(page, `room-night-${tag}`, "#room-night");

  // Room three: put a few hours down, then let the coach answer.
  await page.locator("#room-exam").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const board = await page.locator("#exam-canvas").boundingBox();
  const spots = [[0.18, 0.3], [0.2, 0.52], [0.52, 0.34], [0.55, 0.62], [0.85, 0.3], [0.86, 0.66]];
  for (const [fx, fy] of spots) {
    await page.mouse.click(board.x + board.width * fx, board.y + board.height * fy);
    await page.waitForTimeout(140);
  }
  const coach = page.locator("#exam-coach");
  if (await coach.count()) await coach.click();
  await page.waitForTimeout(1200);
  await shot(page, `room-exam-${tag}`, "#room-exam");

  await ctx.close();
}

/** Photograph the pages themselves, for the three doors on the front page. */
async function doors(browser, base, size, tag) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: size.deviceScaleFactor, isMobile: size.isMobile, hasTouch: size.hasTouch });
  const page = await ctx.newPage();
  const jobs = [
    ["door-product", "product.html", "#compare-canvas", 2200],
    ["door-about", "about.html", ".diptych", 600],
    ["door-made", "made.html", ".chart", 900],
  ];
  for (const [name, file, sel, wait] of jobs) {
    await page.goto(`${base}/${file}`, { waitUntil: "load" });
    await page.locator(sel).first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(wait);
    await shot(page, `${name}-${tag}`, sel);
  }
  await ctx.close();
}

const arg = process.argv.indexOf("--base");
const server = arg === -1 ? await serve() : null;
const base = arg === -1 ? `http://127.0.0.1:${server.address().port}` : process.argv[arg + 1];
const browser = await chromium.launch();
console.log(`shooting from ${base}`);
await rooms(browser, base, LAPTOP, "laptop");
await rooms(browser, base, PHONE, "phone");
await doors(browser, base, LAPTOP, "laptop");
await doors(browser, base, PHONE, "phone");
await browser.close();
server?.close();
console.log("done");
