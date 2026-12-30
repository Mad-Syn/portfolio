// The four pictures of the menu, taken from the pages they lead to.
//   npm run build && node scripts/menu_stills.mjs      (then build again, so that dist/ has them)
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { open } from "./browser.mjs";
import { at } from "../src/scripts/film/pace.ts";

const W = 1200, H = 1000, dir = "public/media/menu";
mkdirSync(dir, { recursive: true });
const { browser, url, done } = await open();
const visit = async (path, width = W, height = H) => { const page = await browser.newPage({ viewport: { width, height } }); await page.goto(url + path); return page; };
const keep = async (id, picture) => { for (const [name, w, quality] of [["", W, 80], ["-s", 320, 82]]) { const file = `${dir}/${id}${name}.webp`, { size } = await sharp(picture).resize(w, Math.round((w * H) / W)).webp({ quality }).toFile(file); console.log(file, Math.round(size / 1024), "KB"); } };
const only = "body * { visibility: hidden; } .work-stage, .work-stage * { visibility: visible; }";
const film = async (id, S, wait, [width, height, clip]) => {
  const page = await visit("?sky=day&quality=0", width, height); await page.waitForFunction(() => window.__film?.ready);
  await page.addStyleTag({ content: ".pin, .bar { opacity: 0 !important; } .s8 .reach { display: none; }" }); await page.evaluate(() => dispatchEvent(new Event("resize")));
  await page.evaluate((S) => scrollTo({ top: window.__film.yOf(S), behavior: "instant" }), S); await page.waitForTimeout(wait); await keep(id, await page.screenshot({ clip }));
};
await Promise.all([
  // An upright window puts him in the middle of the first scene.
  film("film", at(0, 0.07), 4600, [W, 1415, { x: 0, y: 415, width: W, height: H }]),
  film("contact", at(7, 2.1), 6000, [W, H, { x: 0, y: 0, width: W, height: H }]),
  (async () => { const page = await visit("work/?quality=0", 1000, 1150); await page.addStyleTag({ content: only }); await page.waitForFunction(() => window.__work?.here && !window.__work.greeting); await page.evaluate(() => document.getElementById("projects").scrollIntoView({ behavior: "instant" })); await page.waitForTimeout(3000); await keep("work", await page.screenshot({ clip: { x: 0, y: 60, width: 1000, height: 833 } })); })(),
  (async () => { const page = await visit("work/mos2-thesis/?quality=0"); await page.addStyleTag({ content: only }); await page.waitForFunction(() => window.__work?.hold); await page.evaluate(() => window.__work.hold({ x: 0, y: 0, zoom: 1.72, yaw: 0, pitch: 0.5, on: 1 })); await page.waitForTimeout(5200); await keep("lab", await page.screenshot()); })(),
]);
await done();
