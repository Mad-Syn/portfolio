// Nine scenes and the things of the Work page as pictures, for visitors without JavaScript, without WebGL, or with reduced motion; and the icons drawn from favicon.svg.
//   npm run build && npm run still      (then build again, so that dist/ has them; `npm run still 8` draws only that scene)
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { open } from "./browser.mjs";
import { at } from "../src/scripts/film/pace.ts";

/** Where to stop in each scene, and how long he needs to finish what he does there. */
const SCENES = [[at("fall", 0.07), 4600], [at("name", 0.97), 5200], [at("barrier", 1.85), 7500], [at("levels", 0.6), 6500], [at("medal", 1.05), 7000], [at("door", 1.5), 8000], [at("class", 0.62), 7500], [at("chip", 2.1), 6000], /* The ninth file is the scene between the second and the third. */ [at("its", 1.0), 5200]];
const ONLY = Number(process.argv[2]) || 0;
mkdirSync("public/media/film", { recursive: true });
const { browser, url, done } = await open();
if (process.argv[2] !== "things") await Promise.all([["", 1440, 900, 1], ["-tall", 520, 613, 1.5]].flatMap(([name, width, height, deviceScaleFactor]) => [SCENES.slice(0, 4), SCENES.slice(4)].map(async (list, half) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(`${url}?sky=day&quality=0`);
  await page.waitForFunction(() => window.__film?.ready);
  await page.addStyleTag({ content: ".pin, .bar { opacity: 0 !important; }" });
  // The desk stands beside or below the last words. In its picture there are none, so it takes the middle.
  await page.addStyleTag({ content: ".s8 .reach { display: none; }" }); await page.evaluate(() => dispatchEvent(new Event("resize")));
  for (const [i, [S, wait]] of list.entries()) {
    if (ONLY && ONLY !== i + 1 + half * 4) continue;
    await page.evaluate((S) => scrollTo({ top: window.__film.yOf(S), behavior: "instant" }), S);
    await page.waitForTimeout(wait);
    const file = `public/media/film/${i + 1 + half * 4}${name}.webp`, { size } = await sharp(await page.screenshot()).webp({ quality: 78 }).toFile(file);
    console.log(file, Math.round(size / 1024), "KB");
  }
})));
if (ONLY) { await done(); process.exit(0); }
mkdirSync("public/media/things", { recursive: true });
const keep = async (id, picture) => { const file = `public/media/things/${id}.webp`, { size } = await sharp(picture).resize(960, 576).webp({ quality: 82 }).toFile(file); console.log(file, Math.round(size / 1024), "KB"); }, only = "body * { visibility: hidden; } .work-stage, .work-stage * { visibility: visible; } .work-stage::before { display: none; }";
await Promise.all([
  // He sits at the right of the first screen.
  (async () => { const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); await page.goto(`${url}work/?quality=0`); await page.addStyleTag({ content: only }); await page.waitForFunction(() => window.__work?.here && !window.__work.greeting); await page.waitForTimeout(800); await keep("about", await page.screenshot({ clip: { x: 870, y: 235, width: 1050, height: 630 } })); })(),
  ...[["cvd", "mos2-thesis", "urbanpulse"], ["wayland-desktop", "brin-andreev", "thm-lab"], ["pemfc", "weak-lensing", "biosensor"]].map(async (ids) => { const page = await browser.newPage({ viewport: { width: 960, height: 576 } }); for (const id of ids) { await page.goto(`${url}work/${id}/?quality=0`); await page.addStyleTag({ content: only }); await page.waitForFunction(() => window.__work?.hold); await page.evaluate(() => window.__work.hold({ x: 0, y: 0, zoom: 1.56, yaw: 0, pitch: 0.2, on: 1 })); await page.waitForTimeout(5200); await keep(id, await page.screenshot()); } }),
]);
await sharp(Buffer.from(readFileSync("public/favicon.svg")), { density: 300 }).resize(180, 180).png().toFile("public/apple-touch-icon.png");
await done();
