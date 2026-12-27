// Draws the social card, public/og-card.png (1200 x 630): the site's own day sky, the figure from hero-still.webp, and the name.
// Then the home-screen icon, public/apple-touch-icon.png (180 x 180), from favicon.svg. Both also go into dist/, so the build stays current.
//   npm run build && npm run still && npm run og
import { copyFileSync, readFileSync } from "node:fs"; import { homedir } from "node:os"; import { chromium } from "playwright"; import { serve } from "./serve.mjs";
const data = (f, t) => `data:${t};base64,${readFileSync(f).toString("base64")}`, font = (f) => data(`node_modules/${f}`, "font/woff2");
const srv = await serve(), b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || `${homedir()}/.hermes/tools/chromium-1254/chrome-linux64/chrome`, args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=vulkan"] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.addInitScript(() => sessionStorage.setItem("portfolio3d_intro", "1"));
await p.goto(`${srv.url}?sky=day`); await p.waitForFunction(() => window.__studio?.ready); await p.addStyleTag({ content: "body > :not([data-backdrop]) { visibility: hidden !important }" }); await p.waitForTimeout(900);
const sky = `data:image/png;base64,${(await p.screenshot()).toString("base64")}`; srv.close();
const mark = '<svg width="58" height="58" viewBox="0 0 34 34"><rect width="34" height="34" rx="9" fill="#dc4431"/><path d="M8 26V9.500h4.100L17 18.300l4.900-8.800H26V26h-3.900V15.800L17 24.600l-5.100-8.800V26z" fill="#fbf7ee"/></svg>';
await p.setContent(`<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(${font("@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2")});font-weight:200 800}
@font-face{font-family:P;src:url(${font("@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-extra-wght-normal.woff2")});font-weight:200 800;unicode-range:U+2080-209F}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;position:relative;overflow:hidden;background:url(${sky}) 50% 50%/cover;color:#161614;font-family:P}
.t{position:absolute;left:64px;top:56px;bottom:52px;width:690px;display:flex;flex-direction:column}
h1{font-weight:600;font-size:116px;line-height:1;letter-spacing:-.055em;margin:62px 0 22px -6px}
h2{font-weight:600;font-size:43px;line-height:1.16;letter-spacing:-.034em;color:#3a3d3b}
.f{margin-top:auto;font-weight:500;font-size:21px;line-height:1.5}
img{position:absolute;right:52px;bottom:14px;height:600px}
</style><div class="t">${mark}<h1>Muhammad</h1><h2>Computational physics,<br>cybersecurity, AI engineering.</h2><p class="f">ITS Surabaya · MoS₂ HPC · 144 Hz systems<br>PIMNAS silver · Available 2027</p></div><img src="${data("public/media/hero-still.webp", "image/webp")}">`);
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
await p.screenshot({ path: "public/og-card.png" });
// Red to the very edge: iOS cuts the round corners itself and would show black where the favicon's own corners are clear.
await p.setViewportSize({ width: 180, height: 180 });
await p.setContent(`<style>*{margin:0}body{background:#dc4431}svg{display:block;width:180px;height:180px}</style>${readFileSync("public/favicon.svg", "utf8")}`);
await p.screenshot({ path: "public/apple-touch-icon.png" }); await b.close();
for (const f of ["og-card.png", "apple-touch-icon.png"]) copyFileSync(`public/${f}`, `dist/${f}`);
