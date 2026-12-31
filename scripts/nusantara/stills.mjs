// What people see who get no film: one picture of every scene, as it stands, wide and tall. And the picture that is sent along with a link to the page.
// Run: npm run build, then: node scripts/nusantara/stills.mjs
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { open } from "../browser.mjs";
const OUT = "public/media/nusantara/film/", AT = { awal: 0.2, sandi: 1.3, kota: 2.6, rak: 3.5, mos2: 4.5, brin: 5.5, pimnas: 6.45, rektorat: 7.45, temu: 10.6 }; mkdirSync(OUT, { recursive: true });
const { browser, url, done } = await open(), hide = ".pin, .bar, .way, .riwayat { opacity: 0 !important; }";
const shoot = async (look, names) => {
  const tall = look === "-tall", page = await browser.newPage({ viewport: tall ? { width: 390, height: 780 } : { width: 1440, height: 900 }, deviceScaleFactor: tall ? 2 : 1 }); await page.goto(`${url}?open`); await page.waitForFunction(() => window.__film?.ready, null, { timeout: 60000 }); await page.addStyleTag({ content: hide });
  for (const n of names) { await page.evaluate((s) => scrollTo(0, window.__film.yOf(s)), AT[n]); await page.waitForTimeout(2600); await sharp(await page.screenshot()).webp({ quality: 80 }).toFile(`${OUT}still-${n}${look}.webp`); console.log(n + look); } await page.close();
};
const names = Object.keys(AT), half = Math.ceil(names.length / 2);
await Promise.all([shoot("", names.slice(0, half)), shoot("", names.slice(half)), shoot("-tall", names)]);
const card = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await card.goto(`${url}?open`); await card.waitForFunction(() => window.__film?.ready, null, { timeout: 60000 }); await card.addStyleTag({ content: ".bar, .way, .s-awal .told { visibility: hidden !important; } :root { --strip: 0px !important; }" }); await card.waitForTimeout(3500); await card.screenshot({ path: "public/og-card.png" }); console.log("og-card.png"); await done();
