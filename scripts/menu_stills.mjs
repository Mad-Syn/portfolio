// The backdrops of the menu: every line stands in front of the scene it leads to, seen from a little to the side, so that the words have the left to themselves.
// One for a whole window and one ("-s") for a line of its own on a phone.
//   npm run build && node scripts/menu_stills.mjs      (then build again, so that dist/ has them; a name draws only that one)
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { open } from "./browser.mjs";
import { at } from "../src/scripts/film/pace.ts";

const dir = "public/media/menu", ONLY = process.argv[2];
mkdirSync(dir, { recursive: true });
const { browser, url, done } = await open();
const keep = async (name, picture) => { const file = `${dir}/${name}.webp`, { size } = await sharp(picture).webp({ quality: 80, smartSubsample: true }).toFile(file); console.log(file, Math.round(size / 1024), "KB"); };
/** Shows a part of the full picture: its left and upper edge, and its share of the whole. */
const look = (page, view) => page.evaluate(([x, y, k]) => {
  const L = (window.__film ?? window.__work).lens, update = Object.getPrototypeOf(L).updateProjectionMatrix;
  L.updateProjectionMatrix = function () { const w = innerWidth, h = innerHeight; this.view = { enabled: true, fullWidth: w, fullHeight: h, offsetX: x * w, offsetY: y * h, width: w * k, height: h * k }; update.call(this); };
  L.updateProjectionMatrix();
}, view);
const WIDE = [2000, 1125], LINE = [1200, 400];
/** Where to stop in the film, how long he needs there, the part for a window and the part for a line. */
const film = (id, S, wait, wide, line) => [[id, WIDE, wide], [`${id}-s`, LINE, line]].map(([name, [width, height], view]) => [id, async () => {
  const page = await browser.newPage({ viewport: { width, height } }); await page.goto(`${url}?sky=day&quality=0`); await page.waitForFunction(() => window.__film?.ready);
  await page.addStyleTag({ content: ".pin, .bar { opacity: 0 !important; } .s8 .reach { display: none; }" }); await page.evaluate(() => dispatchEvent(new Event("resize")));
  await page.evaluate((S) => scrollTo({ top: window.__film.yOf(S), behavior: "instant" }), S); await look(page, view); await page.waitForTimeout(wait); await keep(name, await page.screenshot());
}]);
const ring = (name, [width, height], view, frame = (p) => p) => ["work", async () => {
  const page = await browser.newPage({ viewport: { width, height } }); await page.goto(`${url}work/?quality=0`); await page.addStyleTag({ content: "body * { visibility: hidden; } .work-stage, .work-stage * { visibility: visible; }" });
  await page.waitForFunction(() => window.__work?.here && !window.__work.greeting); await page.evaluate(() => document.getElementById("projects").scrollIntoView({ behavior: "instant" })); await look(page, view); await page.waitForTimeout(3000); await keep(name, await frame(await page.screenshot()));
}];
await Promise.all([
  ...film("film", at(0, 0.07), 4600, [-0.39, -0.06, 0.95], [-0.04, 0.36, 0.54]),
  ...film("lab", at(2, 1.85), 7500, [-0.09, -0.08, 1.06], [0.2, 0.27, 0.5]),
  ...film("contact", at(7, 2.1), 6000, [-0.22, 0.02, 0.95], [0.09, 0.14, 0.56]),
  // In an upright window the ring is round enough to stand beside the words as a whole.
  ring("work", [1200, 1265], [0, 0, 1], (p) => sharp(p).extract({ left: 0, top: 0, width: 1200, height: 1085 }).extend({ left: 800, top: 40, background: "#fff" }).png().toBuffer()),
  ring("work-s", LINE, [0.13, 0.05, 0.5]),
].filter(([id]) => !ONLY || ONLY === id).map(([, draw]) => draw()));
await done();
