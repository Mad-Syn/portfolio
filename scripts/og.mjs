// public/og-card.png: the opening scene at 1200 x 630, the picture that links to this site show.   npm run build && npm run og
import { open } from "./browser.mjs";
const { browser, url, done } = await open(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${url}?sky=day&quality=0`);
await page.waitForFunction(() => window.__film?.ready && window.__film.clip === "Type");
await page.addStyleTag({ content: ".bar > div, .skip-film { visibility: hidden; }" });
await page.waitForTimeout(1500);
await page.screenshot({ path: "public/og-card.png" });
await done();
