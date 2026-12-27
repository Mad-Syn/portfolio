// Captures the hero figure from the live canvas into public/media/hero-still.webp, the no-WebGL fallback.
// The crop follows the pixels the figure really covers, so it survives a change of layout.
import { writeFileSync } from "node:fs"; import { homedir } from "node:os"; import { chromium } from "playwright"; import { serve } from "./serve.mjs";
const srv = await serve(), b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || `${homedir()}/.hermes/tools/chromium-1254/chrome-linux64/chrome`, args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=vulkan"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.75 });
await p.addInitScript(() => { sessionStorage.setItem("portfolio3d_intro", "1"); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o); }; });
await p.goto(`${srv.url}?sky=day`); await p.waitForFunction(() => window.__studio?.ready); await p.waitForTimeout(1800);
const url = await p.evaluate(() => {
  const c = document.querySelector("[data-foreground] canvas"), s = document.createElement("canvas"); s.width = 720; s.height = 450;
  const g = s.getContext("2d"); g.drawImage(c, 0, 0, 720, 450); const d = g.getImageData(0, 0, 720, 450).data;
  let x0 = 720, x1 = 0, y0 = 450, y1 = 0; for (let y = 0; y < 450; y++) for (let x = 0; x < 720; x++) if (d[(y * 720 + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = c.width / 720, W = 760, H = 1000, pad = 1.03, h = Math.max((y1 - y0) * pad, ((x1 - x0) * pad * H) / W), w = (h * W) / H, o = document.createElement("canvas"); o.width = W; o.height = H;
  o.getContext("2d").drawImage(c, ((x0 + x1) / 2 - w / 2) * k, (y1 + (y1 - y0) * 0.015 - h) * k, w * k, h * k, 0, 0, W, H); return o.toDataURL("image/webp", 0.86);
});
writeFileSync("public/media/hero-still.webp", Buffer.from(url.split(",")[1], "base64"));
await b.close(); srv.close();
