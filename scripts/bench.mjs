// Frame-time benchmark: scrolls the built site from Hero to the Lab and times every animation frame.
//   node scripts/bench.mjs [--root dist] [--gl vulkan|gl-egl] [--size 1440x900] [--dpr 1] [--headed]
// --css adds a rule before measuring, to find out what a frame is spent on: --css '#lab{display:none}'
// --headed opens a real window with the display's own refresh rate, to see what a visitor gets on this screen.
// The frame-rate cap is off and every frame waits for the GPU (one pixel is read back from each canvas), so an interval
// is the full CPU + GPU cost of a frame. Without the wait, frames only queue up and the numbers look better than they are.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";

const LOCAL = `${homedir()}/.hermes/tools/chromium-1254/chrome-linux64/chrome`;
const CHAPTERS = [["hero", "#top"], ["about", "#about"], ["depth", ".depth"], ["work", "#work"], ["portal", ".portal"], ["honors", "#honors"], ["services", "#services"], ["prelude", ".prelude"], ["lab", "#lab"]];

/** Runs before the page: marks animation frames and counts layout reads and hit tests made inside them. */
const spy = () => {
  const s = (window.__spy = { on: false, inFrame: 0, rects: 0, points: 0, from: {} });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => raf((t) => { s.inFrame++; try { fn(t); } finally { s.inFrame--; } });
  const note = (key) => { if (!s.on || !s.inFrame || s.own) return; s[key]++; const at = (new Error().stack ?? "").split("\n")[3]?.trim() ?? "?"; s.from[at] = (s.from[at] ?? 0) + 1; };
  const rect = Element.prototype.getBoundingClientRect, point = Document.prototype.elementFromPoint;
  Element.prototype.getBoundingClientRect = function () { note("rects"); return rect.call(this); };
  Document.prototype.elementFromPoint = function (x, y) { note("points"); return point.call(this, x, y); };
};

const pick = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
const stats = (ms) => { const s = [...ms].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / (s.length || 1); return { frames: s.length, p50: +pick(s, 0.5).toFixed(2), p95: +pick(s, 0.95).toFixed(2), p99: +pick(s, 0.99).toFixed(2), max: +(s.at(-1) ?? 0).toFixed(1), fps: Math.round(1000 / mean), over: s.filter((v) => v > 1000 / 60 + 1).length }; };

export async function bench({ root = "dist", gl = "vulkan", w = 1440, h = 900, dpr = 1, speed = 1500, pointer = true, headed = false, css = "" } = {}) {
  const server = await serve(root);
  const browser = await chromium.launch({ headless: !headed, executablePath: process.env.CHROMIUM_PATH || (existsSync(LOCAL) ? LOCAL : undefined), args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", `--use-angle=${gl}`, ...(headed ? [] : ["--disable-gpu-vsync", "--disable-frame-rate-limit"])] });
  try {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage();
    await page.addInitScript(spy);
    await page.addInitScript(() => sessionStorage.setItem("ryoku3d_intro", "1"));
    await page.goto(server.url, { waitUntil: "load" });
    if (css) await page.addStyleTag({ content: css });
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 });
    // A pointer resting on the page is the normal case, and the expensive one for hit tests.
    if (pointer) await page.mouse.move(w * 0.5, h * 0.36);
    await page.waitForTimeout(3000);
    const raw = await page.evaluate(({ chapters, speed }) => new Promise((done) => {
      const own = (fn) => { __spy.own = true; try { return fn(); } finally { __spy.own = false; } };
      const marks = own(() => chapters.map(([name, sel]) => [name, document.querySelector(sel).getBoundingClientRect().top + scrollY]));
      const end = marks.at(-1)[1], out = {}; const slow = []; let y = 0, last = 0;
      const gls = [...document.querySelectorAll("[data-backdrop] canvas, [data-foreground] canvas")].map((c) => c.getContext("webgl2")), px = new Uint8Array(4);
      // Uncapped frames pile up on the GPU while nobody waits for them: drain that queue before the clock starts.
      let warm = 40;
      const step = (t) => {
        if (warm > 0) { warm--; for (const g of gls) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (!warm) __spy.on = true; return void requestAnimationFrame(step); }
        if (last) { const dt = t - last; let at = marks[0][0]; for (const [n, top] of marks) if (y >= top - innerHeight * 0.5) at = n; (out[at] ??= []).push(dt); if (dt > 18) slow.push([Math.round(dt * 10) / 10, at, Math.round(y)]); y += (speed * Math.min(dt, 50)) / 1000; }
        last = t;
        for (const g of gls) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
        scrollTo({ top: y, behavior: "instant" });
        if (y < end) requestAnimationFrame(step); else { __spy.on = false; done({ out, slow, spy: { rects: __spy.rects, points: __spy.points, from: Object.entries(__spy.from).sort((a, b) => b[1] - a[1]).slice(0, 5) }, renderer: (() => { const g = document.querySelector("[data-backdrop] canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); })(), ratio: window.__studio.ratio }); }
      };
      requestAnimationFrame(step);
    }), { chapters: CHAPTERS, speed });
    const all = Object.values(raw.out).flat();
    return { gl, size: `${w}x${h}@${dpr}`, renderer: raw.renderer, ratio: raw.ratio, total: stats(all), slow: raw.slow, chapters: Object.fromEntries(Object.entries(raw.out).map(([k, v]) => [k, stats(v)])), spy: { ...raw.spy, perFrame: +(raw.spy.rects / all.length).toFixed(2) } };
  } finally { await browser.close(); server.close(); }
}

export const table = (r) => [`${r.renderer.replace(/ANGLE \(|\)$/g, "").slice(0, 70)} · ${r.size} · canvas ratio ${r.ratio}`,
  ...[["ALL", r.total], ...Object.entries(r.chapters)].map(([k, s]) => `  ${k.padEnd(9)} p50 ${String(s.p50).padStart(6)}  p95 ${String(s.p95).padStart(6)}  p99 ${String(s.p99).padStart(6)}  max ${String(s.max).padStart(6)}  ${String(s.fps).padStart(4)} fps`),
  ...(r.slow.length ? [`  frames over 18 ms: ${r.slow.map(([ms, at, y]) => `${ms} at ${at} y ${y}`).join(", ")}`] : []),
  `  in-frame layout reads ${r.spy.rects} (${r.spy.perFrame} per frame), hit tests ${r.spy.points}`].join("\n");

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const [w, h] = arg("size", "1440x900").split("x").map(Number);
  const r = await bench({ root: arg("root", "dist"), gl: arg("gl", "vulkan"), w, h, dpr: +arg("dpr", 1), css: arg("css", ""), headed: process.argv.includes("--headed") });
  console.log(table(r)); if (process.argv.includes("--from")) console.log(r.spy.from);
}
