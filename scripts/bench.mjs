// Frame-time benchmark: scrolls the film from its first frame to its last and times every animation frame.
//   node scripts/bench.mjs [--size 1440x900] [--dpr 1] [--speed 1500] [--from]
// The frame-rate cap is off and every frame waits for the GPU (one pixel is read back), so an interval is the full CPU and GPU cost of a
// frame. Without the wait, frames only queue up and the numbers look better than they are. Run it with nothing else working the machine.
import { pathToFileURL } from "node:url";
import { GPU, open } from "./browser.mjs";

export { SCENES } from "../src/scripts/film/pace.ts";
import { SCENES } from "../src/scripts/film/pace.ts";
/** Runs before the page: marks animation frames and counts layout reads and hit tests made inside them. */
const spy = () => {
  const s = (window.__spy = { on: false, inFrame: 0, own: false, rects: 0, points: 0, from: {} });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => raf((t) => { s.inFrame++; try { fn(t); } finally { s.inFrame--; } });
  const note = (key) => { if (!s.on || !s.inFrame || s.own) return; s[key]++; const at = (new Error().stack ?? "").split("\n")[3]?.trim() ?? "?"; s.from[at] = (s.from[at] ?? 0) + 1; };
  const rect = Element.prototype.getBoundingClientRect, point = Document.prototype.elementFromPoint;
  Element.prototype.getBoundingClientRect = function () { note("rects"); return rect.call(this); };
  Document.prototype.elementFromPoint = function (x, y) { note("points"); return point.call(this, x, y); };
};
const pick = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
const stats = (ms) => { const s = [...ms].sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / (s.length || 1); return { frames: s.length, p50: +pick(s, 0.5).toFixed(2), p95: +pick(s, 0.95).toFixed(2), p99: +pick(s, 0.99).toFixed(2), max: +(s.at(-1) ?? 0).toFixed(1), fps: Math.round(1000 / mean) }; };

export async function bench({ w = 1440, h = 900, dpr = 1, speed = 1500 } = {}) {
  const { browser, url, done } = await open({ args: [...GPU, "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
  try {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage();
    await page.addInitScript(spy);
    await page.goto(`${url}?sky=day`, { waitUntil: "load" });
    await page.waitForFunction(() => window.__film?.ready, null, { timeout: 30000 });
    // A pointer resting on the page is the normal case, and the expensive one for hit tests.
    await page.mouse.move(w * 0.5, h * 0.36);
    await page.waitForTimeout(3500);
    const raw = await page.evaluate(({ speed }) => new Promise((ok) => {
      const g = document.querySelector("[data-stage] canvas").getContext("webgl2"), px = new Uint8Array(4), end = document.querySelector("[data-record]").offsetTop - innerHeight, out = [], slow = [];
      let y = 0, last = 0, warm = 40;
      const step = (t) => {
        g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
        // Uncapped frames pile up on the GPU while nobody waits for them: drain that queue before the clock starts.
        if (warm > 0) { if (!--warm) __spy.on = true; return void requestAnimationFrame(step); }
        if (last) { const dt = t - last, at = Math.floor(__film.S); (out[at] ??= []).push(dt); if (dt > 18) slow.push([Math.round(dt * 10) / 10, +__film.S.toFixed(2)]); y += (speed * Math.min(dt, 50)) / 1000; }
        last = t;
        scrollTo({ top: y, behavior: "instant" });
        if (y < end) return void requestAnimationFrame(step);
        __spy.on = false;
        const e = g.getExtension("WEBGL_debug_renderer_info");
        ok({ out, slow, rects: __spy.rects, points: __spy.points, from: Object.entries(__spy.from).sort((a, b) => b[1] - a[1]).slice(0, 5), renderer: g.getParameter(e.UNMASKED_RENDERER_WEBGL), step: __film.step, canvas: `${g.canvas.width}x${g.canvas.height}` });
      };
      requestAnimationFrame(step);
    }), { speed });
    const all = raw.out.flat();
    return { ...raw, size: `${w}x${h}@${dpr}`, total: stats(all), scenes: Object.fromEntries(raw.out.map((v, i) => [SCENES[i], stats(v ?? [])])) };
  } finally { await done(); }
}
export const table = (r) => [`${r.renderer.replace(/ANGLE \(|\)$/g, "").slice(0, 70)} · ${r.size} · canvas ${r.canvas} · quality step ${r.step}`,
  ...[["ALL", r.total], ...Object.entries(r.scenes)].map(([k, s]) => `  ${k.padEnd(9)} p50 ${String(s.p50).padStart(6)}  p95 ${String(s.p95).padStart(6)}  p99 ${String(s.p99).padStart(6)}  max ${String(s.max).padStart(6)}  ${String(s.fps).padStart(4)} fps`),
  ...(r.slow.length ? [`  frames over 18 ms: ${r.slow.map(([ms, S]) => `${ms} at S ${S}`).join(", ")}`] : []), `  in-frame layout reads ${r.rects}, hit tests ${r.points}`].join("\n");

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const [w, h] = arg("size", "1440x900").split("x").map(Number), r = await bench({ w, h, dpr: +arg("dpr", 1), speed: +arg("speed", 1500) });
  console.log(table(r)); if (process.argv.includes("--from")) console.log(r.from);
}
