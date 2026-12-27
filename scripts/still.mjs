// The eight scenes and the things of the Work page as pictures, for visitors without JavaScript, without WebGL, or with reduced motion; and the icons drawn from favicon.svg.
//   npm run build && npm run still      (then build again, so that dist/ has them)
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { open } from "./browser.mjs";
import { at } from "../src/scripts/film/pace.ts";

/** Where to stop in each scene, and how long he needs to finish what he does there. */
const SCENES = [[at(0, 0.07), 4600], [at(1, 1.1), 5200], [at(2, 1.85), 7500], [at(3, 0.6), 6500], [at(4, 1.05), 7000], [at(5, 1.1), 7000], [at(6, 0.6), 7000], [at(7, 2.1), 6000]];
mkdirSync("public/media/film", { recursive: true });
const { browser, url, done } = await open();
if (process.argv[2] !== "things") await Promise.all([["", 1440, 900, 1], ["-tall", 520, 613, 1.5]].flatMap(([name, width, height, deviceScaleFactor]) => [SCENES.slice(0, 4), SCENES.slice(4)].map(async (list, half) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(`${url}?sky=day`);
  await page.waitForFunction(() => window.__film?.ready);
  await page.addStyleTag({ content: ".pin, .bar { opacity: 0 !important; }" });
  for (const [i, [S, wait]] of list.entries()) {
    await page.evaluate((S) => scrollTo({ top: window.__film.yOf(S), behavior: "instant" }), S);
    await page.waitForTimeout(wait);
    const file = `public/media/film/${i + 1 + half * 4}${name}.webp`, { size } = await sharp(await page.screenshot()).webp({ quality: 78 }).toFile(file);
    console.log(file, Math.round(size / 1024), "KB");
  }
})));
mkdirSync("public/media/things", { recursive: true });
await Promise.all([["about", "cvd", "mos2-thesis", "urbanpulse", "wayland-desktop"], ["brin-andreev", "thm-lab", "pemfc", "weak-lensing", "biosensor"]].map(async (ids) => {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
  for (const id of ids) {
    await page.goto(`${url}work/${id === "about" ? "" : `${id}/`}`);
    await page.addStyleTag({ content: `body * { visibility: hidden; } .shelf-stage, .shelf-stage * { visibility: visible; } ${id === "about" ? ".hello" : ".case-top"} .spot { position: fixed !important; inset: 0; width: 100vw !important; height: 100vh !important; } .case { animation: none; }` });
    await page.evaluate(() => dispatchEvent(new Event("resize"))); await page.waitForTimeout(id === "about" ? 5600 : 3400);
    const file = `public/media/things/${id}.webp`, { size } = await sharp(await page.screenshot()).webp({ quality: 82 }).toFile(file); console.log(file, Math.round(size / 1024), "KB");
  }
}));
await sharp(Buffer.from(readFileSync("public/favicon.svg")), { density: 300 }).resize(180, 180).png().toFile("public/apple-touch-icon.png");
await done();
