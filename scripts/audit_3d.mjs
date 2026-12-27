// Visual and functional audit of the built site. Usage: npm run build && npm run audit
//   node scripts/audit_3d.mjs [--root dist] [--only hero,studio,bench] [--gl vulkan|gl-egl|swiftshader]
// The jobs check looks and behaviour; the frame-time benchmark runs last, three passes, and the median counts.
// Five browsers share the work, so a full run stays near two minutes. CHROMIUM_PATH overrides the browser.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { chromium } from "playwright";
import { bench, table } from "./bench.mjs";
import { serve } from "./serve.mjs";

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? "" : process.argv[i + 1]; };
const only = arg("only").split(",").filter(Boolean), GL = arg("gl") || "vulkan", ROOT = arg("root") || "dist";
const OUT = ".tmp/audit-3d";
const server = await serve(ROOT), URL_ = server.url;
const LOCAL = `${homedir()}/.hermes/tools/chromium-1254/chrome-linux64/chrome`;
const executablePath = process.env.CHROMIUM_PATH || (existsSync(LOCAL) ? LOCAL : undefined);
mkdirSync(OUT, { recursive: true });

const results = [], check = (name, ok, info = "") => { results.push({ name, ok: !!ok, info: String(info) }); if (!ok) console.log(`  FAIL  ${name}  ${info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in the page before any script: counts contexts, records losses, and captures any CSP violation. */
const probe = () => {
  const seen = new Set(); window.__gl = { made: 0, lost: 0 }; window.__csp = [];
  document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective}:${e.blockedURI || e.disposition}`));
  for (const C of [HTMLCanvasElement, typeof OffscreenCanvas === "undefined" ? null : OffscreenCanvas]) {
    if (!C) continue;
    const get = C.prototype.getContext;
    C.prototype.getContext = function (type, ...rest) {
      const ctx = get.call(this, type, ...rest);
      if (ctx && /webgl/.test(type) && !seen.has(ctx)) { seen.add(ctx); window.__gl.made++; this.addEventListener("webglcontextlost", () => window.__gl.lost++); }
      return ctx;
    };
  }
};

/** Keeps the last frame readable, so the 3D layer can be compared with the type behind it pixel by pixel. */
const keepPixels = () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return get.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o); }; };

async function open(browser, { w = 1440, h = 900, path = "", intro = false, touch = false, reduced = false, ready = true, js = true, keep = false, block = "" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: js, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? "reduce" : "no-preference", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage(), log = [];
  page.on("console", (m) => { if (m.type() === "error") log.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400) log.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(probe);
  if (keep) await page.addInitScript(keepPixels);
  if (block) await page.route(block, (r) => r.abort());
  if (!intro) await page.addInitScript(() => { try { sessionStorage.setItem("ryoku3d_intro", "1"); } catch {} });
  await page.goto(URL_ + path, { waitUntil: "load" });
  if (ready) await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 45000 });
  return { page, log, done: async (name) => {
    const { gl, csp } = await page.evaluate(() => ({ gl: window.__gl, csp: window.__csp ?? [] }));
    const bad = block ? log.filter((l) => !l.includes("ERR_FAILED")) : log;
    check(`${name}: console and page errors`, bad.length === 0, bad.slice(0, 4).join(" | "));
    check(`${name}: 0 CSP violations`, csp.length === 0, csp.slice(0, 4).join(" | "));
    check(`${name}: WebGL contexts <= 2`, gl.made <= 2, gl.made);
    check(`${name}: WebGL contexts lost`, gl.lost === 0, gl.lost);
    await ctx.close();
  } };
}
/** Jumps, then lets reveals and springs settle. `at` is a share of the element's scrollable length. */
async function go(page, sel, at = 0, settle = 1500) {
  await page.evaluate(([sel, at]) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(); window.scrollTo({ top: r.top + scrollY - (at ? 0 : parseFloat(getComputedStyle(el).scrollMarginTop) || 0) + Math.max(0, r.height - innerHeight) * at, behavior: "instant" }); }, [sel, at]);
  await sleep(settle);
}
/** The numbers on the three cards in About, as they stand right now. */
const stats = (page) => page.$$eval(".about-stats strong", (l) => l.map((e) => e.textContent.trim()).join(" | "));
const STATS = "12 | 4× | 99 TAs";
/** A link that opens a mail program, and beside it a button that says Copy and copies the same address. */
const mailPair = async (page, where) => {
  const v = await page.evaluate((w) => { const a = document.querySelector(`${w} a`), b = document.querySelector(`${w} [data-copy]`), r = a.getBoundingClientRect(), s = b.getBoundingClientRect(), to = b.dataset.copy; return { real: /^[^@\s]+@[^@\s]+\.\w+$/.test(to), href: a.getAttribute("href") === `mailto:${to}`, text: a.textContent.trim() === to, label: b.textContent.trim(), oneLine: (() => { const tops = new Set(), walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), g = document.createRange(); while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); for (const q of g.getClientRects()) tops.add(Math.round(q.top)); } return tops.size === 1; })(), row: s.top < r.bottom && s.bottom > r.top, inside: s.right <= innerWidth && s.height >= 38 }; }, where);
  await page.evaluate(() => navigator.clipboard.writeText("nothing")); await page.click(`${where} [data-copy]`); await sleep(400);
  Object.assign(v, await page.evaluate(async (w) => { const to = document.querySelector(`${w} [data-copy]`).dataset.copy, t = document.querySelector("[data-toast]"); return { copied: (await navigator.clipboard.readText()) === to, said: t.classList.contains("is-on") && t.textContent.includes(to) }; }, where));
  return { ok: v.label === "Copy" && Object.values(v).every(Boolean), info: JSON.stringify(v) };
};
/** Headline, subtitle and the foot of the hero against the real sky behind them, in all three skies. Ends on the day. */
const skies = async (page, name) => {
  const all = {};
  for (const sky of ["sunset", "night", "day"]) { await page.evaluate((s) => document.querySelector(`[data-sky-set=${s}]`).click(), sky); await sleep(1700); for (const q of [".hero h1 .rise-word", ".hero-sub", ".sky-switch button", ".hero-quick"]) (all[sky] ??= {})[q] = (await textContrast(page, q)).v; }
  check(`${name} hero: contrast >= 4.5:1 in every sky`, Object.values(all).every((t) => Object.values(t).every((x) => x >= 4.5)), JSON.stringify(all));
};
/** Moves there first, like a hand would. */
const press = async (page, sel) => { const r = await page.locator(sel).boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await sleep(120); await page.mouse.down(); await page.mouse.up(); };
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const overflow = async (page, name) => { const v = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); check(`${name}: no horizontal overflow`, v[0] <= v[1], v.join(" / ")); };
/** Share of distinct colours in a canvas, read back in the frame it was drawn. */
const paint = (page, sel) => page.evaluate((sel) => new Promise((res) => requestAnimationFrame(() => setTimeout(async () => {
  const c = document.querySelector(sel), t = document.createElement("canvas"); t.width = 64; t.height = 40;
  const stream = await createImageBitmap(c).catch(() => null); if (!stream) return res(-1);
  const g = t.getContext("2d"); g.drawImage(stream, 0, 0, 64, 40);
  const d = g.getImageData(0, 0, 64, 40).data, set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(`${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3},${d[i + 3] >> 5}`);
  res(set.size);
}, 0))), sel);
/** Visual proof that a region is not blank: distinct colours in a real screenshot, decoded in the page. */
const colours = async (page, clip) => { const b = (await page.screenshot({ clip })).toString("base64"); return page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = 80; c.height = 50; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 80, 50); const d = g.getImageData(0, 0, 80, 50).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add((d[k] >> 1) * 16384 + (d[k + 1] >> 1) * 128 + (d[k + 2] >> 1)); return s.size; }, b); };
/** Opacity of the 3D layer at every page pixel, kept in the page. */
const grabAlpha = (page) => page.evaluate(() => { const c = document.querySelector("[data-foreground] canvas"), t = document.createElement("canvas"); t.width = innerWidth; t.height = innerHeight; const g = t.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, innerWidth, innerHeight); const d = g.getImageData(0, 0, innerWidth, innerHeight).data, a = (window.__alpha = new Uint8Array(innerWidth * innerHeight)); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; });
/** Solid 3D pixels over some text, between the top and bottom of its ink, worst of a few moments: the ring and the head move, so one frame proves little. */
async function covered(page, sels, moments = 2) {
  let worst = { n: 0, at: "" };
  for (let m = 0; m < moments; m++) {
    await sleep(m ? 600 : 60); await grabAlpha(page);
    const v = await page.evaluate((sels) => {
      let top = { n: 0, at: "" }, boxes = 0; const pen = document.createElement("canvas").getContext("2d");
      for (const el of document.querySelectorAll(sels)) for (const b of (() => { // Text nodes only: the masks that words rise out of are larger than the letters in them.
        const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { if (!walk.currentNode.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(walk.currentNode); out.push(...g.getClientRects()); } return out; })()) {
        const c = getComputedStyle(el); pen.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = pen.measureText(el.textContent.trim() || "x"), r = { left: b.left, right: b.right, top: b.top + Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent), bottom: b.bottom - Math.max(0, m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) };
        boxes++; let n = 0;
        for (let y = Math.max(0, r.top | 0); y < Math.min(innerHeight, r.bottom); y++) for (let x = Math.max(0, r.left | 0); x < Math.min(innerWidth, r.right); x++) if (window.__alpha[y * innerWidth + x] > 100) n++;
        if (n > top.n) top = { n, at: el.textContent.trim().slice(0, 32) };
      }
      return { ...top, boxes };
    }, sels);
    if (!v.boxes) return { n: -1, at: `nothing matches ${sels}` };
    if (v.n > worst.n) worst = v;
  }
  return worst;
}
/** First and last row, and column, that the 3D layer paints solidly. The soft ground shadow stays below 200 and does not count. */
const extent = async (page) => { await grabAlpha(page); return page.evaluate(() => { const a = window.__alpha, W = innerWidth, H = innerHeight; let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[y * W + x] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, x1, y0, y1 }; }); };
/** Words a visitor can read in a section without opening anything. */
const words = (page, sel) => page.evaluate((sel) => document.querySelector(sel).innerText.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length, sel);
/** Every word on the page itself: header, chapters and footer, without the closed dialogs, the drawer and anything else that is hidden. */
const allWords = (page) => page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), per = {}; let all = 0; for (let t; (t = w.nextNode()); ) { const e = t.parentElement; if (e.closest("dialog, script, style, noscript, [hidden], .sr-only, [aria-hidden=true]") || !e.checkVisibility({ visibilityProperty: true })) continue; const n = t.data.split(/\s+/).filter((x) => /[\p{L}\d]/u.test(x)).length, k = e.closest("[data-chapter]")?.dataset.chapter ?? "header"; all += n; per[k] = (per[k] ?? 0) + n; } return { all, per }; });
/** 3D pixels inside the bubble, its two drops included. Even a soft edge counts. */
const overBubble = async (page) => { await grabAlpha(page); return page.evaluate(() => { const r = document.querySelector("[data-hero-say]").getBoundingClientRect(); let n = 0; for (let y = r.top | 0; y < r.bottom + 16; y++) for (let x = (r.left | 0) - 12; x < r.right; x++) n += +(window.__alpha[y * innerWidth + x] > 20); return r.width ? n : -1; }); };
/** WCAG contrast of some text against the worst twentieth of the pixels really behind it, the lowest over all matches in view. Translucent
 *  ink is laid over each pixel first. */
async function textContrast(page, sel) {
  const list = await page.evaluate((sel) => { const out = [], seen = new Set(); for (const root of document.querySelectorAll(sel)) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode()); ) { const e = t.parentElement; if (!t.data.trim() || seen.has(t) || e.closest(".sr-only, [aria-hidden=true]") || !e.checkVisibility({ visibilityProperty: true })) continue; seen.add(t); const g = document.createRange(), ink = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); g.selectNodeContents(t); for (const r of g.getClientRects()) { const x = Math.max(0, r.left), y = Math.max(0, r.top); out.push({ x, y, width: Math.min(innerWidth, r.right) - x, height: Math.min(innerHeight, r.bottom) - y, ink, at: t.data.trim().slice(0, 28) }); } } } return out.filter((r) => r.width > 2 && r.height > 2); }, sel);
  // Two rules, taken off one after the other: with the transitions back too early, the ink would fade in and the next reading would catch it halfway.
  const still = await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important }" }), clear = await page.addStyleTag({ content: "* { color: transparent !important; text-shadow: none !important }" }); await sleep(60);
  const b = (await page.screenshot()).toString("base64"); await clear.evaluate((e) => e.remove()); await sleep(60); await still.evaluate((e) => e.remove());
  const out = await page.evaluate(async ([b, list]) => {
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), L = (p) => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
    const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d", { willReadFrequently: true }), k = i.width / innerWidth; g.drawImage(i, 0, 0);
    return list.map((r) => { const d = g.getImageData(r.x * k, r.y * k, r.width * k, r.height * k).data, a = r.ink[3] ?? 1, all = []; for (let n = 0; n < d.length; n += 16) { const back = [d[n], d[n + 1], d[n + 2]], p = L(back), q = L(back.map((v, j) => r.ink[j] * a + v * (1 - a))); all.push((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05)); } all.sort((x, y) => x - y); return { at: r.at, v: +all[(all.length * 0.05) | 0].toFixed(1) }; });
  }, [b, list]);
  return out.sort((a, b) => a.v - b.v)[0] ?? { at: `nothing matches ${sel}`, v: 0 };
}
/** Share of a screenshot that is as good as pure white. */
const glare = async (page) => { const b = (await page.screenshot()).toString("base64"); return page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) n += +(d[k] > 249 && d[k + 1] > 249 && d[k + 2] > 249); return +((n * 400) / d.length).toFixed(2); }, b); };
const box = (page, sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }, sel);
/** WCAG contrast of the header's ink against the worst twentieth of the pixels behind one of its groups. */
async function barContrast(page, sel = ".bar-end") {
  const r = await box(page, sel), clip = { x: r.left, y: r.top + 4, width: r.right - r.left, height: r.bottom - r.top - 8 };
  const hide = (v) => page.evaluate((v) => document.querySelectorAll(".bar-end > *, .bar-links > *, .brand > *").forEach((e) => { e.style.transition = "none"; e.style.opacity = v; }), v);
  await hide("0"); await sleep(60);
  const b = (await page.screenshot({ clip })).toString("base64"); await hide("");
  return page.evaluate(async (b) => {
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    const ink = L(...getComputedStyle(document.querySelector("[data-bar]")).color.match(/[\d.]+/g).map(Number)), all = []; for (let k = 0; k < d.length; k += 4) { const p = L(d[k], d[k + 1], d[k + 2]); all.push((Math.max(p, ink) + 0.05) / (Math.min(p, ink) + 0.05)); }
    all.sort((a, b) => a - b); return +all[(all.length * 0.05) | 0].toFixed(1);
  }, b);
}
/** One pixel column of a real screenshot, top to bottom, averaged over `wide` pixels: [r, g, b] per row. */
async function column(page, x, wide = 4) {
  const h = page.viewportSize().height, b = (await page.screenshot({ clip: { x, y: 0, width: wide, height: h } })).toString("base64");
  return page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width / devicePixelRatio; c.height = i.height / devicePixelRatio; const g = c.getContext("2d"); g.drawImage(i, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, out = []; for (let y = 0; y < c.height; y++) { const s = [0, 0, 0]; for (let x = 0; x < c.width; x++) for (let k = 0; k < 3; k++) s[k] += d[(y * c.width + x) * 4 + k] / c.width; out.push(s); } return out; }, b);
}
/** The hardest edge in that column between two rows: the largest step of any channel from one row to the next. */
const edge = (col, from, to) => { let worst = 0, at = 0; for (let y = Math.max(1, from | 0); y < Math.min(col.length, to | 0); y++) for (let k = 0; k < 3; k++) { const d = Math.abs(col[y][k] - col[y - 1][k]); if (d > worst) { worst = d; at = y; } } return { step: +worst.toFixed(1), at }; };
/** Scrolls so that the top of a section stands at a share of the window's height. */
const meet = async (page, sel, share, settle = 900) => { await page.evaluate(([sel, share]) => scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY - innerHeight * share, behavior: "instant" }), [sel, share]); await sleep(settle); };
const hint = (page) => page.evaluate(() => { const c = document.querySelector("[data-hint-chip]"); return c.classList.contains("is-on") ? c.textContent : ""; });
const lum = (rgb) => { const [r, g, b] = rgb.match(/[\d.]+/g).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
/** Collisions between the 3D layer and the page at one window size, measured on real pixels. */
const fit = (w, h) => async (b) => {
  const { page, done } = await open(b, { w, h, keep: true }), at = `${w}`, extra = w !== 1440;
  await sleep(700); await overflow(page, `${at} hero`); if (extra) await shot(page, `13-${w}-hero`);
  { const c = await covered(page, ".hero h1 > *, .hero-sub, .hero-foot button, .hero-actions a", 3); check(`${at} hero: figure covers no text`, c.n === 0, `${c.n} px of ${c.at}`); }
  { const v = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector(".hero-sub")); const a = document.querySelector(".hero-quick").getBoundingClientRect(); return { lines: g.getClientRects().length, cv: Math.round(a.height), inside: a.bottom <= innerHeight }; }); check(`${at} hero: the subtitle is one line, the CV pill 44 px and in the window`, v.lines === 1 && v.cv >= 44 && v.inside, JSON.stringify(v)); }
  // Open sky between the subtitle and his hair, and what he says stays close to his shoulder. He breathes, so the tightest of three moments counts.
  { let gap = 1e9, near = 1e9; for (let i = 0; i < 3; i++) { await sleep(i ? 500 : 0); const e = await extent(page), v = await page.evaluate(() => { const s = document.querySelector("[data-hero-say]").getBoundingClientRect(); let right = 0; for (let y = s.top | 0; y < s.bottom + 16; y++) for (let x = innerWidth - 1; x > right; x--) if (window.__alpha[y * innerWidth + x] > 200) { right = x; break; } return { sub: document.querySelector(".hero-sub").getBoundingClientRect().bottom, near: s.left - right }; }); gap = Math.min(gap, Math.round(e.y0 - v.sub)); near = Math.min(near, Math.round(v.near)); }
    check(`${at} hero: at least 26 px of open sky between the subtitle and his hair`, gap >= 26, `${gap} px`); check(`${at} hero: the bubble stays 16 to 190 px beside him`, near >= 16 && near <= 190, `${near} px`); }
  { const n = [await overBubble(page)]; await sleep(700); n.push(await overBubble(page)); check(`${at} hero: the bubble and its tail keep off the figure`, n.every((v) => v === 0), `${n.join(", ")} px`); }
  if (extra) await skies(page, at);
  await go(page, "#about", 0, 1500); if (extra) await shot(page, `13-${w}-about`);
  { const c = await covered(page, ".about-right :is(p, h2, strong, b, .muted, a)", 3), r = await page.evaluate(() => Math.round(document.querySelector(".about-act").getBoundingClientRect().bottom)); check(`${at} about: figure covers no text, everything fits one window`, c.n === 0 && r <= h, `${c.n} px of ${c.at}, ends at ${r} / ${h}`); }
  { const v = await page.evaluate(() => { const l = [...document.querySelectorAll(".about-stats li")], tops = (q) => l.map((e) => Math.round(e.querySelector(q).getBoundingClientRect().top)); return { h: l.map((e) => Math.round(e.getBoundingClientRect().height)), lines: l.map((e) => Math.round(e.querySelector(":scope > span").getBoundingClientRect().height / parseFloat(getComputedStyle(e.querySelector(":scope > span")).lineHeight))), b: tops("b"), s: tops(":scope > span") }; }); check(`${at} about: three cards of one height, with one line each on one baseline`, Math.max(...v.h) - Math.min(...v.h) <= 2 && v.lines.every((n) => n === 1) && new Set(v.b).size === 1 && new Set(v.s).size === 1, JSON.stringify(v)); }
  // On his way out he crosses the stone below About. Neither the words he leaves nor the headline that comes up may pass behind him.
  let hit = { n: 0, at: "" };
  for (const k of [1.15, 1, 0.9, 0.8, 0.7, 0.55]) { await meet(page, "#work", k, 500); const c = await covered(page, ".work-head h2, .work-head button, .about-right :is(p, h2, strong, b, .muted, a)", 1); if (c.n > hit.n || c.n < 0) hit = { ...c, k }; }
  check(`${at} exit: he passes in front of no word on his way out`, hit.n === 0, JSON.stringify(hit));
  let head = 1e9, foot = 1e9, tris = 0;
  for (const p of [0.02, 0.5, 0.98]) {
    await go(page, "#work", p, 1200); const e = await extent(page), hud = await box(page, "[data-hud]"), bar = await box(page, ".work-head");
    head = Math.min(head, Math.round(e.y0 - bar.bottom)); foot = Math.min(foot, Math.round(hud.top - e.y1)); tris = Math.max(tris, await page.evaluate(() => window.__studio.triangles));
    if (extra && p === 0.02) await shot(page, `13-${w}-work`);
  }
  { const v = await page.evaluate(() => { const h = document.querySelector(".hud-hint"), r = h.getBoundingClientRect(), t = document.querySelector(".hud-metric").getBoundingClientRect(); return { on: h.checkVisibility(), text: h.textContent, gap: Math.round((h.checkVisibility() ? r.left : document.querySelector(".hud-ctl").getBoundingClientRect().left) - t.right), tall: Math.round(r.height), snap: getComputedStyle(document.querySelector(".snap-hint")).display }; }); check(`${at} work: ${w < 1344 ? "no hint where the row is short, and air around the figure" : "one small line says that the cards can be dragged or clicked"}`, v.on === w >= 1344 && v.text === "Drag or click card" && v.gap >= 28 && v.tall < 32 && v.snap === "none", JSON.stringify(v)); }
  check(`${at} work: exhibits clear the heading and the label row`, head >= 8 && foot >= 8, `${head} px above, ${foot} px below`);
  check(`${at} work: only exhibits on the rail, no figure`, tris > 0 && tris < 4000, `${tris} triangles`);
  // The line under the rail adds to the poster instead of repeating it. A screen reader still hears the title.
  { const v = await page.evaluate(() => { const h = document.querySelector("[data-hud]"), t = h.querySelector("[data-hud-title]"); return { read: t.textContent, hidden: !!t.closest(".sr-only"), seen: h.querySelector(".hud-kind").innerText.replace(/\s+/g, " ").trim() }; }); check(`${at} work: the line below the rail does not repeat the poster`, v.hidden && v.read.length > 8 && v.seen.length > 8 && !v.seen.includes(v.read), JSON.stringify(v)); }
  for (const s of ["#work", ".portal", "#honors", "#services", "#lab", "#contact"]) { await go(page, s, 0.2, 350); await overflow(page, `${at} ${s}`); if (extra && s === "#contact") { await go(page, s, 1, 700); await shot(page, `13-${w}-footer`); } }
  await go(page, "#lab", 0, 900); if (extra) await shot(page, `13-${w}-lab`);
  // One margin for the whole page, and one size for every chapter heading.
  { const v = await page.evaluate(() => { const at = (q) => { const e = document.querySelector(q), s = getComputedStyle(e), r = e.getBoundingClientRect(); return [Math.round(r.left + parseFloat(s.paddingLeft)), Math.round(innerWidth - r.right + parseFloat(s.paddingRight))]; }; return Object.fromEntries(["[data-bar]", ".work-head", ".index-card", ".moment", ".flagship", ".services-grid", ".colophon-in"].map((q) => [q, at(q)])); }), all = Object.values(v).flat(); check(`${at} page: header, chapters and footer share one margin of 3 % or more`, Math.max(...all) - Math.min(...all) <= 1 && Math.min(...all) >= w * 0.03, JSON.stringify(v)); }
  { const v = await page.evaluate(() => { const px = (q) => parseFloat(getComputedStyle(document.querySelector(q)).fontSize); return [px(".work-head h2"), px(".services-head h2")]; }); check(`${at} page: chapter headings have one size`, v[0] === v[1], v.join(" / ")); }
  { const v = await page.evaluate(() => [...document.querySelectorAll(".services-grid a")].map((a) => { const r = (q) => a.querySelector(q).getBoundingClientRect(), t = a.querySelector("strong"), p = r(".services-end b"), g = r(".services-go"); return { lines: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight)), gap: Math.round(g.left - p.right), off: Math.round(Math.abs((p.top + p.bottom - g.top - g.bottom) / 2)) }; })); check(`${at} services: titles take one line, price and button share one`, v.every((c) => c.lines === 1 && c.gap >= 12 && c.off <= 2), JSON.stringify(v)); }
  { const t = await box(page, ".lab-top"), c = await box(page, ".lab-console"), off = [Math.abs(t.left - c.left), Math.abs(t.right - c.right)]; check(`${at} lab: the title row and the console share both edges`, off.every((v) => v <= 2), off.join(" / ")); check(`${at} lab: the whole console fits one screen, the title clear of the header`, c.bottom <= h && t.top >= 80, `${Math.round(t.top)} to ${Math.round(c.bottom)} / ${h}`); }
  for (const tab of ["genie", "quantum"]) { await page.click(`[data-lab-tab=${tab}]`); await sleep(700); const v = await page.evaluate((tab) => { const s = document.querySelector(`#lab-${tab} .lab-side`).getBoundingClientRect(), stage = document.querySelector(".lab-stage").getBoundingClientRect(), k = [...document.querySelectorAll(`#lab-${tab} .lab-side > *`)].map((e) => e.getBoundingClientRect()); return { above: Math.round(k[0].top - s.top), below: Math.round(s.bottom - k.at(-1).bottom), pane: Math.round(stage.bottom - s.bottom), wide: k.every((r) => r.left >= s.left && r.right <= s.right + 1) }; }, tab); check(`${at} lab: every control of ${tab} stays inside its pane`, v.above >= 6 && v.below >= 6 && v.pane >= -1 && v.wide, JSON.stringify(v)); }
  // The award stage is one picture: heading, photo, all four tabs, story and the way to the certificate, in one window.
  await go(page, "#honors", 0, 1500); if (extra) await shot(page, `13-${w}-honors`);
  { const v = await page.evaluate(() => Object.fromEntries([".honors-title", ".moment figure", ".moment-tabs", ".moment-panel.is-on h3", ".moment-panel.is-on .cta"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, [Math.round(r.top), Math.round(r.bottom)]]; }))); check(`${at} honors: heading, photo, tabs, story and certificate stand in the first window`, Object.values(v).every(([a, b]) => a >= 72 && b <= h), JSON.stringify(v)); }
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(700); { const v = await page.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return { gap: Math.round(r(".mono-mid nav").top - r(".mono-top").bottom), tall: Math.round(r(".colophon-in").height), on: document.querySelector(".bar-links [aria-current]")?.dataset.menuLink }; }); check(`${at} footer: no empty band in the middle, and Contact is marked`, v.gap >= 24 && v.gap <= 130 && v.tall <= h && v.on === "contact", JSON.stringify(v)); const lines = await page.evaluate(() => { const h2 = document.querySelector(".mono-top h2"); return Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight)); }); check(`${at} footer: the headline takes two lines`, lines === 2, lines); }
  await done(at);
};

const jobs = {
  async hero(b) {
    const { page, done } = await open(b);
    check("hero: DAY is the default sky", (await page.evaluate(() => document.documentElement.dataset.sky)) === "day");
    check("hero: switcher offers day, sunset, night", (await page.$$eval("[data-sky-set]", (l) => l.map((e) => e.dataset.skySet).join())) === "day,sunset,night");
    check("hero: his eyes are wide open on arrival", (await page.evaluate(() => window.__studio.eyes)) === 1, await page.evaluate(() => window.__studio.eyes));
    { const g = await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => getComputedStyle(e).backdropFilter !== "none").map((e) => e.className)); check("glass: blur on the two header pills and nowhere else on the page", g.length === 2 && g.every((c) => /bar-(links|end)/.test(c)), g.join(" | ")); }
    { const v = await page.evaluate(() => ({ cages: document.querySelectorAll(".col-lines, .grid-pin, .rule, .rail-tick").length, boxy: [...new Set([...document.querySelectorAll(".card, .cta, .chip, .btn-line, .icon-btn, .index-card, .lab-console, .lab-pane, .moment-tabs button, .moment figure, .cert-card, .proof button, .sky-switch, .bar-links, .bar-end, dialog:not(#lightbox), [data-menu]")].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) < 12).map((e) => e.className || e.id))] })); check("bento: no cage lines, every card, pill and dialog is round (12 px or more)", v.cages === 0 && v.boxy.length === 0, JSON.stringify(v)); }
    check("hero: no eyebrow, no margin note, no status line", (await page.$$(".hero-eyebrow, .hero-note, .hero-status, .hero .seal")).length === 0);
    check("hero: five words and a sign, in two tones", (await page.evaluate(() => document.querySelector(".hero h1").textContent.replace(/\s+/g, " ").trim())) === "Physics & code, built to ship.");
    const pill = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector(".bar-links")); return { o: +c.opacity, hit: c.pointerEvents, n: [...document.querySelectorAll(".bar-links a")].map((a) => a.dataset.menuLink).join() }; });
    await sleep(1100); { const v = await pill(); check("header: the chapters stay away over the hero", v.o === 0 && v.hit === "none", JSON.stringify(v)); }
    const said = { day: "It’s my second coffee.", sunset: "One last build before dusk.", night: "Late night, 144 Hz, still shipping." };
    const bubble = () => page.evaluate(() => { const b = document.querySelector("[data-hero-bubble]"), s = document.querySelector("[data-hero-say]"); return { text: s.textContent.trim(), o: +getComputedStyle(b).opacity * +getComputedStyle(s).opacity, icon: s.querySelector("svg")?.getBoundingClientRect().width, blur: getComputedStyle(s).backdropFilter }; });
    for (const [i, sky] of ["day", "sunset", "night"].entries()) {
      if (i) { await page.click(`[data-sky-set=${sky}]`); await page.mouse.move(700, 100); await sleep(1700); }
      await shot(page, `0${i + 1}-hero-${sky}`);
      const v = await page.evaluate(() => ({ sky: document.documentElement.dataset.sky, nav: getComputedStyle(document.querySelector("[data-bar]")).color, h1: getComputedStyle(document.querySelector(".hero h1")).color, on: document.querySelector("[data-sky-set][aria-pressed=true]").dataset.skySet }));
      check(`hero ${sky}: switcher, ink`, v.sky === sky && v.on === sky && (sky === "day" ? lum(v.nav) < 0.2 && lum(v.h1) < 0.2 : lum(v.nav) > 0.8 && lum(v.h1) > 0.8), JSON.stringify(v));
      check(`hero ${sky}: figure is painted`, (await colours(page, { x: 560, y: 340, width: 340, height: 540 })) > 250);
      { const a = page.evaluate(() => window.__studio.wasm); check(`hero ${sky}: engine runs on Rust/WASM`, (await a) === true); }
      const c = {}; for (const s of [".brand", ".bar-end"]) c[s] = await barContrast(page, s);
      check(`hero ${sky}: header contrast >= 4.5:1`, Object.values(c).every((x) => x >= 4.5), JSON.stringify(c));
      const t = {}; for (const q of [".hero h1 .rise-word", ".hero h1 em .rise-word", ".hero-sub", "[data-hero-line]", ".sky-switch button", ".hero-quick", ".hero-scroll"]) t[q] = (await textContrast(page, q)).v; console.log(`  hero ${sky} contrast: ${JSON.stringify(t)}`); check(`hero ${sky}: headline, subtitle, bubble and footer contrast >= 4.5:1`, Object.values(t).every((x) => x >= 4.5), JSON.stringify(t));
      { const w = await bubble(); check(`hero ${sky}: he says "${said[sky]}"`, w.text === said[sky] && w.o > 0.98 && w.icon === 16 && w.blur === "none", JSON.stringify(w)); }
    }
    check("hero: one quiet line says what he does and where", await page.evaluate(() => { const e = document.querySelector(".hero-sub"), c = getComputedStyle(e); return e.textContent.trim() === "Computational physics, cybersecurity & AI systems · Surabaya, Indonesia" && document.querySelectorAll(".hero-copy p").length === 1 && c.opacity === "1" && parseFloat(c.fontSize) < 20; }));
    // Somebody in a hurry: the three CVs are one click away on the first screen, and closing them leads back to it.
    await press(page, ".hero-quick"); await sleep(700); { const v = await page.evaluate(() => ({ open: document.querySelector("#cv-modal").open, tracks: document.querySelectorAll("#cv-modal input[type=radio]").length, y: scrollY, href: document.querySelector(".hero-quick").getAttribute("href") })); await shot(page, "03d-hero-cv"); await page.keyboard.press("Escape"); await sleep(300); check("hero: CV opens the three tracks from the first screen", v.open && v.tracks === 3 && v.y === 0 && /cv\/.+\.pdf$/.test(v.href) && !(await page.$("#cv-modal[open]")), JSON.stringify(v)); }
    // A click on him: a word of thanks, then back to what he was saying.
    await press(page, '[data-slot="hero"]'); await sleep(900); { const w = await bubble(); await shot(page, "03b-hero-hey"); await sleep(2600); const after = await bubble(); check("hero: a click makes him say thanks for a moment", w.text === "Hey! Thanks for dropping by." && w.o > 0.9 && after.text === said.night && after.o > 0.9, `${w.text} / ${after.text}`); }
    // Somebody who tabs through the header finds the chapters even here.
    await page.focus(".brand"); await page.keyboard.press("Tab"); await sleep(700); { const v = await pill(), c = await barContrast(page, ".bar-links"); await shot(page, "03c-hero-focus"); check("header: the keyboard brings the chapters back over the hero", v.o === 1 && c >= 4.5, JSON.stringify([v, c])); } await page.evaluate(() => document.activeElement.blur());
    await meet(page, "#about", 0.5, 1200); { const w = await bubble(); check("hero: the bubble is gone halfway to About", w.o === 0, w.o); }
    await go(page, "#about", 0, 900); { const v = await pill(); check("header: five chapters glide in with About", v.o === 1 && v.hit !== "none" && v.n === "about,work,honors,lab,contact", JSON.stringify(v)); }
    await go(page, "#top", 0, 900); { const v = await pill(), w = await bubble(); check("header and bubble: back at the top everything is as it was", v.o === 0 && w.o > 0.98, JSON.stringify([v.o, w.o])); }
    check("both canvases have pixels", (await paint(page, "[data-backdrop] canvas")) !== 0 && (await paint(page, "[data-foreground] canvas")) !== 0);
    // The heavy photos below the fold are decoded while the visitor still reads the hero.
    await page.waitForFunction(() => document.querySelector("[data-predecode]").complete && [...document.querySelectorAll("#honors .cert-card img")].filter((i) => i.complete && i.naturalWidth).length === 4, null, { timeout: 6000 }).then(() => check("pre-decode: PIMNAS photo and four certificates are ready on the hero", true), () => check("pre-decode: PIMNAS photo and four certificates are ready on the hero", false));
    const s = await page.evaluate(() => window.__studio); console.log(`  hero: ${s.fps} fps, ratio ${s.ratio}, ${s.triangles} triangles`);
    await done("hero");
  },
  async studio(b) {
    const { page, done } = await open(b);
    await go(page, "#about", 0, 1900); await shot(page, "04-about-studio");
    check("studio: --bg-studio is #eae8e2 and nothing glares", (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg-studio").trim())) === "#eae8e2" && (await glare(page)) < 1, `${await glare(page)} % white`);
    { const n = await words(page, "#about"); check("about: at most 60 words", n > 20 && n <= 60, `${n} words`); }
    { const v = await page.evaluate(() => ({ gone: document.querySelectorAll(".depth, .prelude, .about-bio, #lab-security, #lab-systems").length, cards: [...document.querySelectorAll(".about-stats .card")].map((c) => [...c.children].map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(" | ")), chapters: [...document.querySelectorAll("[data-chapter]:not(.index)")].map((e) => e.dataset.chapter).join() })); check("page: eight chapters, nothing left of the two that went, three cards in About", v.gone === 0 && v.cards.length === 3 && /^12 \| Quantum & HPC/.test(v.cards[0]) && v.cards[1] === "4× | Cybersecurity | Gov CSIRT · TryHackMe Top 15%" && v.cards[2] === "99 TAs | Teaching & Lead | 158 classes · ~450+ students" && v.chapters.split(",").length === 8, JSON.stringify(v)); }
    { const c = await textContrast(page, ".about-right :is(p span, .scrub-word, strong, b, .muted, a)"); check("about: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    { const v = await page.evaluate(() => [...document.querySelectorAll("#about .about-statement em")].map((e) => e.textContent.trim())); check("about: gold for the three fields and nothing else", v.join(" / ") === "quantum devices, / real-world vulnerabilities, / Linux & AI systems.", v.join(" / ")); }
    check("about: matte stone studio, dark ink", (await column(page, 1434)).slice(120).every((p) => [234, 232, 226].every((v, k) => Math.abs(p[k] - v) < 12)) && lum(await page.evaluate(() => getComputedStyle(document.querySelector("[data-bar]")).color)) < 0.2);
    await go(page, "#about", 1, 1700); await shot(page, "04b-about-end");
    await go(page, "#work", 0.5, 1700); await shot(page, "06-work-orbit");
    await go(page, "#work", 0.02, 1700); await shot(page, "06a-work-start"); check("work: with no lens chosen there is nothing to explain", (await page.textContent("[data-lens-note]")).trim() === "");
    // Drag slides the rail, arrows step it, a click on the front plate opens its case.
    const hud = () => page.textContent("[data-hud-index]"), a = await hud();
    await page.mouse.move(900, 460); await sleep(120); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(900 - i * 32, 460); await sleep(16); }
    await page.mouse.up(); await sleep(2200);
    const c = await hud(); check("rail: drag slides it", a !== c, `${a} -> ${c}`);
    await press(page, "[data-rail-next]"); await sleep(900);
    const d = await hud(); check("rail: arrow button steps", c !== d, `${c} -> ${d}`);
    await page.focus("[data-rail]"); await page.keyboard.press("ArrowLeft"); await sleep(900);
    { const e = await hud(); check("rail: arrow key steps back", e === c, `${d} -> ${e}, expected ${c}`); }
    await page.mouse.move(720, 460); await page.mouse.move(724, 464, { steps: 3 }); await sleep(250); const chip = await hint(page); await shot(page, "06b-work-hover"); await sleep(1300);
    check("hint: names the plate, gone after a second", /drag.*click/i.test(chip) && (await hint(page)) === "", chip);
    check("rail: canvas never takes the pointer", await page.evaluate(() => getComputedStyle(document.querySelector("[data-foreground] canvas")).pointerEvents === "none" || getComputedStyle(document.querySelector("[data-foreground]")).pointerEvents === "none"));
    await page.mouse.click(720, 460); await sleep(900);
    const id = await page.evaluate(() => document.querySelector("[data-sheet][open]")?.id ?? "none");
    check("rail: click opens the case", id.startsWith("case-"), id);
    await page.keyboard.press("Escape"); await sleep(300); check("case: Escape closes it", !(await page.$("[data-sheet][open]")));
    // UrbanPulse shows its real screens: on the poster, in the case and in the lightbox.
    await page.click('[data-lens="freelance"]'); await sleep(2200); await shot(page, "06b-urbanpulse-poster"); await page.click('[data-lens="all"]'); await sleep(600);
    await page.evaluate(() => (location.hash = "#case-urbanpulse")); await sleep(1300); await shot(page, "06c-urbanpulse-case");
    { const f = await page.evaluate(async () => { const l = [...document.querySelectorAll("#case-urbanpulse [data-zoom]")]; await Promise.all(l.map((b) => { const i = b.querySelector("img"); if (i) i.loading = "eager"; return i?.decode(); })); return l.map((b) => [b.dataset.src?.split("/").pop(), b.querySelector("img")?.naturalWidth ?? 0, /Demo data|team/.test(b.dataset.caption)]); }); check("UrbanPulse: three app screens and the team photo, screens marked as demo data", f.map((x) => x[0]).join() === "overview.webp,ops.webp,cctv.webp,gemastik-18.webp" && f.every((x) => x[1] >= 800 && x[2]), JSON.stringify(f)); }
    await page.evaluate(() => document.querySelector("#case-urbanpulse .sheet-figs").scrollIntoView({ block: "start" })); await sleep(500); await shot(page, "06d-urbanpulse-figures"); await page.click("#case-urbanpulse .sheet-figs [data-zoom]"); await sleep(700);
    check("UrbanPulse: its figures open in the lightbox", (await page.textContent("[data-lb-count]")) === "2 / 4"); await page.keyboard.press("Escape"); await sleep(250); await page.keyboard.press("Escape"); await sleep(300);
    await page.click('[data-lens="security"]'); await sleep(1500);
    check("lens: URL follows, rail reorders", page.url().includes("lens=security") && (await hud()).startsWith("04"), `${page.url()} ${await hud()}`); await shot(page, "06c-work-lens");
    { const n = await page.evaluate(() => { const e = document.querySelector("[data-lens-note]"), r = e.getBoundingClientRect(); return { text: e.textContent, lines: Math.round(r.height / parseFloat(getComputedStyle(e).lineHeight)) }; }); check("lens: one short line says what it does", n.text.length > 10 && n.lines === 1, JSON.stringify(n)); }
    await page.click('[data-lens="all"]');
    await go(page, "[data-index-toggle]", 0, 300); await page.evaluate(() => scrollBy({ top: -110, behavior: "instant" })); await sleep(400); await page.click("[data-index-toggle]"); await sleep(1100);
    check("index: nine rows", (await page.$$eval("[data-row]", (r) => r.filter((x) => x.getBoundingClientRect().height > 20).length)) === 9); await shot(page, "06d-work-index");
    await done("studio");
  },
  async portal(b) {
    const { page, done } = await open(b);
    for (const [at, n] of [[0.04, "07a-portal-closed"], [0.42, "07-laptop-portal"], [0.72, "07b-portal-dive"], [0.84, "07c-portal-through"]]) { await go(page, ".portal", at, 1500); await shot(page, n); }
    // Header ink against what is really behind it, all the way through the dive.
    const ink = {}; for (const at of [0.05, 0.6, 0.64, 0.68, 0.72, 0.74, 0.76, 0.79, 0.84, 0.92]) { await go(page, ".portal", at, 600); ink[at] = Math.min(await barContrast(page, ".brand"), await barContrast(page, ".bar-links"), await barContrast(page, ".bar-end")); }
    check("header: contrast >= 7:1 through the dive", Object.values(ink).every((v) => v >= 7), JSON.stringify(ink));
    await go(page, ".portal", 0.99, 1500); await shot(page, "07d-portal-out");
    await done("portal");
  },
  async honors(b) {
    const { page, done } = await open(b);
    await go(page, "#honors", 0, 1700); await shot(page, "08-aurora-honors");
    await go(page, ".moment", 0, 200); await page.evaluate(() => scrollBy({ top: -110, behavior: "instant" })); await sleep(1300); await shot(page, "08b-pimnas");
    // The award stage: a tab changes photo, story and certificate together, and exactly one of each is on.
    const stage = () => page.evaluate(() => { const on = (q) => [...document.querySelectorAll(q)].filter((e) => { const c = getComputedStyle(e); return c.visibility === "visible" && +c.opacity > 0.98 && !e.inert; }), [shot, ...more] = on("[data-moment-shot]"), [panel, ...rest] = on("[data-moment-panel]"), img = shot?.querySelector("img");
      return { one: !!shot && !!panel && !more.length && !rest.length, photo: shot?.dataset.src.split("/").pop(), wide: img?.naturalWidth ?? 0, at: img && getComputedStyle(img).objectPosition, title: panel?.querySelector("h3").textContent, cert: panel?.querySelector("[data-zoom]").dataset.src.split("/").pop(), h: document.querySelector(".moment").offsetHeight }; });
    const seen = [await stage()]; for (const [k, n] of [[2, "08b2-gyiif-2026"], [3, "08b3-gemastik-18"], [4, "08b4-gyiif-2023"]]) { await page.click(`[data-moment-tab]:nth-child(${k})`); await sleep(1000); seen.push(await stage()); await shot(page, n); }
    check("moments: four awards, each with its own photo, story, focus and certificate", seen.length === 4 && seen.every((s) => s.one && s.wide >= 1280 && s.cert) && ["photo", "title", "cert", "at"].every((k) => new Set(seen.map((s) => s[k])).size === 4), JSON.stringify(seen));
    check("moments: changing the award never moves the page", new Set(seen.map((s) => s.h)).size === 1, seen.map((s) => s.h).join(" "));
    await page.focus("[data-moment-tab]:nth-child(4)"); await page.keyboard.press("ArrowRight"); await sleep(900); check("moments: arrow keys wrap round to PIMNAS", (await stage()).photo === "pimnas-37.webp" && (await page.evaluate(() => document.activeElement.matches("[data-moment-tab]:first-child"))));
    const zoomed = async (sel) => { await page.click(sel); await sleep(700); const r = await page.evaluate(() => ({ n: document.querySelector("[data-lb-count]").textContent, wide: document.querySelector("[data-lb-view] img")?.naturalWidth ?? 0 })); await page.keyboard.press("Escape"); await sleep(300); return r; };
    { const z = await zoomed("[data-moment-shot].is-on"); check("moments: the photo opens in the lightbox with the other three", z.n === "1 / 4" && z.wide >= 1280, JSON.stringify(z)); }
    check("honors: no skill strip, timeline or ledger left on the page", await page.evaluate(() => !document.querySelector(".tools, .tools-row, .timeline, .ledger, #vault")));
    { const v = await page.evaluate(() => ({ badges: [...document.querySelectorAll(".cert-badge")].map((e) => e.textContent.trim()).filter((t) => /HKI/.test(t)), scope: [...document.querySelectorAll(".moment-panel dl > div:first-child dd")].map((e) => e.textContent) })); check("honors: HKI is named as IP, on the page and in the archive", v.badges.length === 4 && v.badges.every((t) => t === "IP · HKI"), v.badges.join(", ")); check("honors: PIMNAS and GEMASTIK say that they are national", v.scope[0] === "National · 525+ teams, 118 universities" && v.scope[2] === "National Smart City · Top 20 of 210 teams", v.scope.join(" / ")); }
    { const n = await words(page, "#honors"); check("honors: at most 180 words", n > 40 && n <= 180, `${n} words`); }
    await go(page, ".flagship", 0, 200); await page.evaluate(() => scrollBy({ top: -110, behavior: "instant" })); await sleep(1500); await shot(page, "08c-vault");
    // Dark velvet under the aurora, warm board in the archive: read from the pixels between the fillet and the paper.
    const board = async (sel) => { const r = await box(page, sel), b = (await page.screenshot({ clip: { x: r.left + 13, y: r.bottom - 24, width: 24, height: 9 } })).toString("base64"); return page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; return +(s / (d.length / 4) / 255).toFixed(3); }, b); };
    { const l = []; for (const i of [1, 2, 3, 4]) l.push(await board(`.flagship li:nth-child(${i}) .mat`)); check("flagship: dark mats under the aurora", l.every((v) => v < 0.12), l.join(" ")); const c = await textContrast(page, ".flagship :is(.cert-row span, .cert-title, .btn-line)"); check("flagship: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    await page.click("#honors [data-archive-open=vault]"); await sleep(1300); { const v = await board("#archive [data-cert] .mat"); check("archive: the same mats stay light on stone", v > 0.7, v); } await page.keyboard.press("Escape"); await sleep(500);
    check("flagship: the four strongest certificates", (await page.$$eval("#honors .cert-card", (l) => l.map((e) => e.dataset.src))).length === 4);
    await page.click("#honors .cert-card"); await sleep(900); await shot(page, "08f-lightbox");
    check("lightbox opens", await page.$("#lightbox[open]")); await page.keyboard.press("Escape"); await sleep(300);
    await go(page, ".proof", 0, 200); await page.evaluate(() => scrollBy({ top: -80, behavior: "instant" })); await sleep(1500); await shot(page, "08d-ledger");
    { const p = await page.$$eval("[data-proof] li img", (l) => l.map((i) => [i.naturalWidth, Math.round((i.clientWidth / i.clientHeight) * 100) / 100, i.alt.length > 20])); check("leadership: four 4:3 photos with descriptions", p.length === 4 && p.every(([w, r, a]) => w >= 640 && Math.abs(r - 1.33) < 0.02 && a), JSON.stringify(p));
      const z = await zoomed("[data-proof] li:nth-child(3) button"); check("leadership: photos open in the lightbox", z.n === "3 / 4" && z.wide >= 900, JSON.stringify(z)); }
    check("CSIRT stays unlinked", await page.evaluate(() => !document.body.innerHTML.includes("PLACEHOLDER") && ![...document.querySelectorAll("#archive a, #honors a, #about a")].some((a) => /CSIRT/.test(a.textContent))));
    await go(page, "#services", 0, 1500); await shot(page, "08e-services");
    const s = await page.evaluate(() => ({ text: document.querySelector("#services").textContent, links: [...new Set([...document.querySelectorAll('a[href*="contra.com"]')].map((a) => a.href))].length, git: !!document.querySelector('a[href="https://github.com/Mad-Syn"]') }));
    check("services: three typographic cards, no pictures", await page.evaluate(() => document.querySelectorAll(".services-grid a").length === 3 && !document.querySelector("#services img, #services video")));
    { const c = await textContrast(page, "#services :is(h2, .services-tag, .muted, strong, h3, a > p)"); check("services: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    check("services: prices and days", ["$150", "$250", "$300", "3 days", "4 days", "5 days"].every((t) => s.text.toLowerCase().includes(t)));
    check("links: four Contra addresses and the GitHub profile", s.links === 4 && s.git, JSON.stringify([s.links, s.git]));
    await done("honors");
  },
  async lab(b) {
    const { page, done } = await open(b);
    await meet(page, "#lab", 0.5, 1500); await shot(page, "09-services-to-lab");
    await go(page, "#lab", 0, 1500); await shot(page, "09c-lab-quantum"); check("lab: nothing glares", (await glare(page)) < 1, `${await glare(page)} % white`);
    check("lab: exactly two exhibits", (await page.$$eval("[data-lab-tab]", (l) => l.map((e) => e.dataset.labTab).join())) === "quantum,genie" && (await page.$$("#lab [data-lab-panel]")).length === 2 && !(await page.$("#lab :is([data-proc-tab], .flow)")));
    { const c = await textContrast(page, "#lab :is(h2, h3, p, dt, dd, button, .lab-label, label > span)"); check("lab: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    const g = () => page.textContent("[data-q-g]"), start = await g(), energy = (v) => page.evaluate((v) => { const r = document.querySelector("[data-q-energy]"); r.value = v; r.dispatchEvent(new Event("input", { bubbles: true })); }, v);
    check("quantum: benchmark is 68.057", start.includes("68.057"), start);
    await energy("0.4"); check("quantum: slider changes G", (await g()) !== start, await g());
    const wasm = await page.evaluate(() => ({ on: window.__studio.wasm, bytes: window.__studio.wasmBytes, chip: document.querySelector("[data-q-solver]").textContent, ms: document.querySelector("[data-q-ms]").textContent }));
    check("wasm: Rust engine is live and named in the lab", wasm.on === true && wasm.bytes > 0 && /rust\s*\/\s*wasm/i.test(wasm.chip) && /\d/.test(wasm.ms), JSON.stringify(wasm));
    await energy("0"); check("quantum: back at zero energy, back at 68.057", (await g()).includes("68.057"), await g());
    for (const t of ["genie", "quantum"]) {
      await page.click(`[data-lab-tab=${t}]`); await sleep(650);
      check(`lab: ${t} panel shows`, await page.evaluate((t) => { const p = document.querySelector(`[data-lab-panel=${t}]`); return getComputedStyle(p).visibility === "visible" && [...document.querySelectorAll("[data-lab-panel][data-on]")].length === 1; }, t));
      if (t === "genie") {
        await page.evaluate(() => { const r = document.querySelector("[data-genie-range]"); r.value = "300"; r.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(150);
        check("genie: window is drawn", await page.evaluate(() => { const c = document.querySelector("[data-genie-canvas]"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n / (d.length / 4) > 0.05; }));
        await shot(page, "09d-lab-genie"); await page.click("[data-genie-toggle]"); await sleep(1200);
        check("genie: docks", (await page.getAttribute("[data-genie]", "data-genie-state")) === "docked");
      }
    }
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(1600); await shot(page, "10-footer-monolith");
    const read = () => page.evaluate(() => ["wib", "jst"].map((z) => document.querySelector(`.colophon [data-clock=${z}]`).textContent)), t0 = await read(); await sleep(1300); const t1 = await read();
    const now = (tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format();
    check("footer: Surabaya and Tokyo clocks tick live", t0[0] !== t1[0] && t0[1] !== t1[1] && t1[0].startsWith(now("Asia/Jakarta")) && t1[1].startsWith(now("Asia/Tokyo")), `${t0} -> ${t1}`);
    { const r = await page.evaluate(() => { const e = document.querySelector(".colophon-in"), r = e.getBoundingClientRect(), W = document.documentElement.clientWidth; return { left: r.left, right: W - r.right, bottom: innerHeight - r.bottom, bg: getComputedStyle(e).backgroundColor, line: getComputedStyle(e).borderTopWidth }; }); check("footer: obsidian from edge to edge, one hairline on top", [r.left, r.right, r.bottom].every((v) => Math.abs(v) < 1) && r.bg === "rgb(6, 9, 8)" && r.line === "1px", JSON.stringify(r)); }
    check("footer: headline, seal and RYOKU mark", await page.evaluate(() => /Let.s build something rigorous\./.test(document.querySelector(".colophon h2").textContent.replace(/\s+/g, " ")) && !!document.querySelector(".colophon .seal") && document.querySelector(".mono-mark").dataset.word === "RYOKU"));
    { const v = await page.evaluate(() => ({ eyebrow: document.querySelector(".mono-top .label").textContent, scope: document.querySelector(".mono-scope").textContent.replace(/\s+/g, " "), old: document.documentElement.innerHTML.includes("Colophon"), on: document.querySelector(".bar-links [aria-current]")?.dataset.menuLink, at: getComputedStyle(document.querySelector(".bar-links")).getPropertyValue("--at") })); check("footer: it is called Contact and says what he is open to", v.eyebrow === "Contact · Available 2027" && v.scope === "Open to 2027 full-time roles (Japan / Remote) and freelance builds." && !v.old, JSON.stringify(v)); check("header: Contact is marked in the footer", v.on === "contact" && v.at.trim() === "4", JSON.stringify(v)); }
    { const c = await textContrast(page, ".colophon :is(.label, h2, .mono-scope, .mono-email a, .mono-email button, h3, li a, p, time)"); check("footer: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    { const m = await mailPair(page, ".mono-email"); check("footer: a real mail link, and a Copy button beside it that copies", m.ok, m.info); }
    await done("lab");
  },
  /** Everything the page itself leaves out has to be here: the story, all thirteen certificates, the record, every role, both processes. */
  async archive(b) {
    const { page, done } = await open(b), shown = () => page.$$eval("#archive [data-cert]:not([hidden])", (e) => e.filter((x) => x.getBoundingClientRect().height > 40).length), isOpen = () => page.evaluate(() => document.querySelector("#archive").open);
    const near = async (sel) => { await go(page, sel, 0, 100); await page.evaluate(() => scrollBy({ top: -500, behavior: "instant" })); await sleep(1200); }, part = () => page.evaluate(() => { const top = document.querySelector("[data-archive-scroll]").getBoundingClientRect().top; return [...document.querySelectorAll("[data-archive-part]")].filter((p) => p.getBoundingClientRect().top - top < 160).at(-1)?.dataset.archivePart; });
    await near("#about [data-archive-open=story]"); const y0 = await page.evaluate(() => scrollY); await press(page, "#about [data-archive-open=story]"); await sleep(900); await shot(page, "20a-archive-story");
    check("archive: About opens it at bio and education", (await isOpen()) && (await part()) === "story", await part());
    { const t = await page.evaluate(() => document.querySelector("#archive").textContent); const miss = ["Institut Teknologi Sepuluh Nopember", "3.48 / 4.00", "126", "Key coursework", "PIMNAS", "ISoPA", "CSIRT", "99 TAs", "158 classes", "~450+"].filter((w) => !t.includes(w)); check("archive: education, awards and leadership figures are all there", miss.length === 0, miss.join(", ")); }
    check("archive: five leadership roles", (await page.$$("#archive [data-roles] li")).length === 5);
    await page.mouse.move(720, 500); await page.mouse.wheel(0, 500); await sleep(500); check("archive: the wheel scrolls it and not the page behind", (await page.evaluate(() => document.querySelector("[data-archive-scroll]").scrollTop)) > 200 && (await page.evaluate(() => scrollY)) === y0);
    for (const p of ["record", "roles", "vault"]) { await page.click(`[data-archive-go=${p}]`); await sleep(1100); await shot(page, `20-archive-${p}`); }
    await page.keyboard.press("Escape"); await sleep(400); check("archive: Escape closes it and hands the focus back", !(await isOpen()) && (await page.evaluate(() => document.activeElement?.dataset.archiveOpen)) === "story", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60)));
    // From here on by keyboard only.
    await near("#honors [data-archive-open=vault]"); await page.focus("#honors [data-archive-open=vault]"); await page.keyboard.press("Enter"); await sleep(1200); await shot(page, "20b-archive-vault");
    check("archive: Honors opens it at the certificates, all 13", (await isOpen()) && (await part()) === "vault" && (await shown()) === 13, `${await part()}, ${await shown()}`);
    check("archive: filters name their counts", (await page.$$eval("[data-vault-filter]", (l) => l.map((e) => e.textContent.replace(/\D+/g, "")).join())) === "13,2,8,3", await page.$$eval("[data-vault-filter]", (l) => l.map((e) => e.textContent).join()));
    for (const [k, n] of [[2, 2], [3, 8], [4, 3], [1, 13]]) { await page.focus(`[data-vault-filter]:nth-child(${k})`); await page.keyboard.press("Space"); await sleep(900); check(`archive: filter ${k} shows ${n}`, (await shown()) === n && (await page.getAttribute(`[data-vault-filter]:nth-child(${k})`, "aria-pressed")) === "true", await shown()); if (k === 4) await shot(page, "20c-archive-academic"); }
    // Forty stops forwards and backwards: focus may visit the browser itself (body), never the page behind. A link back there refuses focus outright.
    const stops = new Set(); for (let i = 0; i < 40; i++) { await page.keyboard.press(i < 30 ? "Tab" : "Shift+Tab"); stops.add(await page.evaluate(() => { const e = document.activeElement; return e === document.body ? "body" : document.querySelector("#archive").contains(e) ? "archive" : `outside: ${e.outerHTML.slice(0, 50)}`; })); }
    const refused = await page.evaluate(() => { const at = document.activeElement, link = document.querySelector("#about a"); link.focus(); const ok = document.activeElement !== link; at.focus?.(); return ok; });
    check("archive: Tab never leaves it and the page behind takes no focus", stops.has("archive") && [...stops].every((s) => s === "archive" || s === "body") && refused, [...stops].join(" | "));
    await page.focus("#archive [data-cert] button"); await page.keyboard.press("Enter"); await sleep(900); await shot(page, "20d-archive-lightbox");
    { const z = await page.evaluate(() => ({ both: document.querySelector("#archive").open && document.querySelector("#lightbox").open, n: document.querySelector("[data-lb-count]").textContent })); await page.keyboard.press("Escape"); await sleep(400); const after = [await isOpen(), !!(await page.$("#lightbox[open]"))]; check("archive: a certificate opens on top, Escape peels one layer", z.both && z.n === "1 / 13" && after[0] && !after[1], JSON.stringify([z, after])); }
    await page.click("[data-archive-close]"); await sleep(400); check("archive: the button closes it", !(await isOpen()));
    await page.click("[data-menu-toggle]"); await sleep(600); await page.click("[data-menu] [data-archive-open]"); await sleep(700); check("archive: the menu opens it and steps aside", (await isOpen()) && (await page.evaluate(() => document.querySelector("[data-menu]").hidden)));
    await page.keyboard.press("Control+k"); await sleep(500); check("archive: the palette replaces it", !(await isOpen()) && !!(await page.$("#palette[open]"))); await page.keyboard.type("certificates"); await sleep(250); await page.keyboard.press("Enter"); await sleep(900);
    check("archive: and the palette opens it at the certificates", (await isOpen()) && (await part()) === "vault", await part()); await page.keyboard.press("Escape"); await sleep(300);
    // Both processes moved here from the lab, from dark glass onto stone.
    await near("#lab [data-archive-open=process]"); await press(page, "#lab [data-archive-open=process]"); await sleep(1100); await shot(page, "20e-archive-process");
    check("archive: the lab opens it at the two processes", (await isOpen()) && (await part()) === "process" && (await page.$$("#archive .flow li")).length === 4, await part());
    // The two steps cross-fade for 0.4 s, and five browsers at once stretch that: wait for the end of it, not for a fixed time.
    { const c = [], on = []; for (const i of [0, 1, 2, 3, 4]) { await page.click(`[data-proc-tab="${i}"]`); on.push(await page.waitForFunction((i) => { const l = [...document.querySelectorAll("[data-proc-panel]")].filter((p) => getComputedStyle(p).visibility === "visible"); return l.length === 1 && l[0].dataset.procPanel === String(i) && document.querySelector(`[data-proc-tab="${i}"]`).getAttribute("aria-selected") === "true" && +getComputedStyle(l[0]).opacity > 0.99; }, i, { timeout: 3000 }).then(() => true, () => false)); c.push(await textContrast(page, ".archive-process :is(h3, h4, .proc button, .proc-text, .proc pre span, .proc-note)")); }
      check("archive: the five steps of a report open one after the other", on.every(Boolean), on.join()); check("archive: process contrast >= 4.5:1 on every step", c.every((x) => x.v >= 4.5), JSON.stringify(c)); }
    await page.evaluate(() => document.querySelector("#archive .flow").scrollIntoView({ block: "center" })); await sleep(500); await shot(page, "20f-archive-systems"); { const c = await textContrast(page, "#archive .flow :is(.flow-n, strong, p)"); check("archive: systems workflow contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    await page.keyboard.press("Escape"); await sleep(400); await page.keyboard.press("Control+k"); await sleep(400); await page.keyboard.type("walk the"); await sleep(250); await page.keyboard.press("Enter"); await sleep(1000); check("archive: the palette walks to the process as well", (await isOpen()) && (await part()) === "process", await part()); await page.keyboard.press("Escape"); await sleep(300);
    await done("archive");
    const deep = await open(b, { path: "#archive" }); await sleep(900); check("archive: #archive in the address opens it", !!(await deep.page.$("#archive[open]"))); await deep.done("archive link");
  },
  async chrome(b) {
    const { page, done } = await open(b, { path: "#work" }); await sleep(1500);
    check("deep link lands on #work", await page.evaluate(() => Math.abs(document.querySelector("#work").getBoundingClientRect().top) < 4), await page.evaluate(() => document.querySelector("#work").getBoundingClientRect().top));
    const state = () => page.evaluate(() => ({ menu: !document.querySelector("[data-menu]").hidden, sheet: document.querySelector("[data-sheet][open]")?.id ?? "" }));
    await page.click("[data-menu-toggle]"); await sleep(700); const s0 = await state(); await shot(page, "11a-drawer");
    { const r = await box(page, "[data-menu]"); check("drawer: a round card at the right edge with 10 px of air, up to 440 px", Math.round(r.top) === 10 && Math.round(r.bottom) === 890 && Math.round(r.right) === (await page.evaluate(() => document.documentElement.clientWidth)) - 10 && Math.round(r.right - r.left) <= 440, JSON.stringify(r)); }
    { const m = await mailPair(page, ".drawer-email"); check("drawer: a real mail link, and a Copy button beside it that copies", m.ok, m.info); }
    await page.evaluate(() => (location.hash = "#case-ryoku-noir")); await sleep(1100); const s1 = await state(); await shot(page, "11b-case");
    { const r = await box(page, "#case-ryoku-noir"); check("case: in the middle of the window", Math.abs(r.left - (1440 - r.right)) <= 4 && Math.abs(r.top - (900 - r.bottom)) <= 4 && r.right - r.left >= 1000, JSON.stringify(r)); }
    check("overlays: opening a case closes the drawer", s0.menu && !s0.sheet && !s1.menu && s1.sheet === "case-ryoku-noir", JSON.stringify([s0, s1]));
    check("overlays: the page and header behind a case are inert", await page.evaluate(() => ["main", "[data-bar]"].every((q) => document.querySelector(q).inert)));
    await page.keyboard.press("Control+k"); await sleep(500); const s2 = await state();
    check("overlays: opening the palette closes the case", !s2.sheet && !!(await page.$("#palette[open]")), JSON.stringify(s2)); await page.keyboard.press("Escape"); await sleep(300);
    await page.click("[data-menu-toggle]"); await sleep(500);
    await page.keyboard.press("Control+k"); await sleep(400); const s3 = await state();
    check("overlays: opening the palette closes the drawer", !s3.menu && !!(await page.$("dialog[open]")), JSON.stringify(s3));
    await page.keyboard.type("mos"); await sleep(250); await shot(page, "11c-palette"); check("palette: search finds MoS2", (await page.$$eval("#palette-list li:not([hidden])", (l) => l.length)) > 0); await page.keyboard.press("Escape"); await sleep(250);
    await go(page, "#work", 0.02, 900); await page.click("[data-menu-toggle]"); await sleep(500);
    check("drawer: marks the current chapter", (await page.evaluate(() => document.querySelector("[data-menu] [data-menu-link][aria-current]")?.dataset.menuLink)) === "work");
    await page.keyboard.press("Escape"); await sleep(500);
    await page.click("[data-rail-open]"); await sleep(1000); await page.evaluate(() => document.querySelector("[data-sheet][open] .sheet-scroll").scrollTo(0, 900)); await sleep(700); await shot(page, "11e-case-body"); await page.keyboard.press("Escape"); await sleep(300);
    await page.click("[data-menu-toggle]"); await sleep(500); await page.click("[data-menu] [data-cv-open]"); await sleep(900); await shot(page, "11d-cv");
    check("cv: three tracks", (await page.$$("#cv-modal input[type=radio]")).length === 3); await page.keyboard.press("Escape"); await sleep(200);
    await page.click("[data-sound-toggle]"); await sleep(300); check("audio: turns on", (await page.getAttribute("[data-sound-toggle]", "aria-pressed")) === "true"); await page.click("[data-sound-toggle]");
    await page.click('.bar-links [data-menu-link="honors"]'); await sleep(3000);
    check("header: jump lands on #honors", await page.evaluate(() => Math.abs(document.querySelector("#honors").getBoundingClientRect().top) < 4));
    const barTop = () => page.evaluate(() => Math.round(document.querySelector("[data-bar]").getBoundingClientRect().bottom));
    await page.mouse.move(700, 500); const rest = await barTop(); await page.mouse.wheel(0, 260); await sleep(1200); const down = await barTop();
    check("header: 72 px, stays in place while scrolling", rest === 72 && down === rest, `${rest} ${down}`);
    // The shield keeps a racing page from hovering what slides under the pointer. It must be gone the moment someone aims.
    const guard = () => page.evaluate(() => document.elementFromPoint(700, 500).hasAttribute("data-shield"));
    await page.mouse.move(700, 500); await sleep(400); const racing = await page.evaluate(() => new Promise((ok) => { let n = 0, up = 0; const f = () => { scrollBy({ top: 40, behavior: "instant" }); up += +(document.querySelector("[data-shield]").style.pointerEvents === "auto"); ++n < 30 ? requestAnimationFrame(f) : ok(up); }; requestAnimationFrame(f); }));
    await sleep(120); check("shield: up while the page races, down at rest", racing > 10 && !(await guard()), `${racing} of 30 frames`);
    const ratios = {}, shown = []; for (const [s, p] of [["#about", 0], ["#about", 1], ["#work", 0.02], ["#honors", 0], [".moment", 0.3], [".flagship", 0], ["#services", 0], ["#lab", 0], ["#contact", 1]]) { await go(page, s, p, 600); ratios[`${s} ${p}`] = Math.min(await barContrast(page, ".bar-end"), await barContrast(page, ".bar-links")); shown.push(await page.evaluate(() => +getComputedStyle(document.querySelector(".bar-links")).opacity)); }
    check("header: the five chapters are there from About to the footer", shown.every((v) => v === 1), shown.join());
    check("header: contrast >= 7:1 in every chapter", Object.values(ratios).every((v) => v >= 7), JSON.stringify(ratios));
    // The thesis leads to its own simulation. The other tab is open before, so arriving at the right one proves something.
    for (const [id, tab, other] of [["mos2-thesis", "quantum", "genie"], ["ryoku-noir", "genie", "quantum"]]) {
      await go(page, "#lab", 0, 500); await page.click(`[data-lab-tab=${other}]`); await go(page, "#work", 0.02, 700); await page.evaluate((id) => (location.hash = `#case-${id}`), id); await sleep(900);
      const link = page.locator(`#case-${id} [data-lab-open=${tab}]`); await link.scrollIntoViewIfNeeded(); await sleep(300); if (tab === "quantum") await shot(page, "11f-case-to-lab");
      const text = (await link.innerText()).replace(/\s+/g, " "); await link.click(); await page.waitForFunction(() => Math.abs(document.querySelector("#lab").getBoundingClientRect().top) < 4, null, { timeout: 6000 }).catch(() => {}); await sleep(500);
      const v = await page.evaluate(() => ({ sheet: !!document.querySelector("[data-sheet][open]"), top: Math.round(document.querySelector("#lab").getBoundingClientRect().top), tab: document.querySelector("[data-lab-tab][aria-selected=true]").dataset.labTab, panel: document.querySelector("[data-lab-panel][data-on]").dataset.labPanel, inert: document.querySelector("main").inert })); if (tab === "quantum") await shot(page, "11g-lab-from-case");
      check(`bridge: the case ${id} closes and leads to the ${tab} tab of the lab`, !v.sheet && Math.abs(v.top) < 4 && v.tab === tab && v.panel === tab && !v.inert && /Runs live on this page/.test(text), JSON.stringify({ ...v, text }));
    }
    await done("chrome");
  },
  /** The words are his own and few, the type is the brief's two families, the cursor is the system's. */
  async identity(b) {
    const { page, done } = await open(b); await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager"))); await sleep(1500);
    const bad = await page.evaluate(() => [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.src)); check("images: all decoded", bad.length === 0, bad.slice(0, 3).join(" "));
    const v = await page.evaluate(() => {
      const all = [...document.querySelectorAll("*")], css = all.map((e) => [e, getComputedStyle(e)]), name = (l) => [...new Set(l.map(([e]) => `${e.tagName}.${e.className?.baseVal ?? e.className}`))].slice(0, 5).join(" ");
      return { text: document.documentElement.innerHTML, none: name(css.filter(([, s]) => s.cursor === "none")), fonts: [...new Set(css.map(([, s]) => s.fontFamily.split(",")[0].replace(/"/g, "")))], loaded: [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")))], italic: name(css.filter(([e, s]) => s.fontStyle !== "normal" && e.textContent.trim())), caps: name(css.filter(([, s]) => s.textTransform === "uppercase")), ids: ["top", "about", "work", "honors", "services", "lab", "contact"].filter((i) => !document.getElementById(i)) };
    });
    const words = ["Still scrolling", "third coffee", "Where Physics Meets Code", "Good sign", "Got A Project", "Sagar", "stone hands"], hit = words.filter((w) => v.text.toLowerCase().includes(w.toLowerCase()));
    check("anti-clone: none of the borrowed copy in the DOM", hit.length === 0 && !/\bhello\b/i.test(await page.evaluate(() => document.body.innerText)), hit.join(", "));
    check("cursor: the system cursor is never hidden", v.none === "", v.none);
    const two = ["Plus Jakarta Sans Variable", "JetBrains Mono Variable"];
    check("type: Plus Jakarta Sans and JetBrains Mono only", v.fonts.every((f) => two.includes(f)) && v.loaded.length === 2 && v.loaded.every((f) => two.includes(f)), `${v.fonts.join(", ")}; loaded ${v.loaded.join(", ")}`);
    check("type: no italics and no text forced into capitals", v.italic === "" && v.caps === "", `${v.italic} / ${v.caps}`);
    { const n = await allWords(page); console.log(`  words on the page: ${JSON.stringify(n)}`); check("words: at most 850 on the whole page, dialogs left out", n.all > 200 && n.all <= 850, JSON.stringify(n)); }
    check("anchors: all seven exist", v.ids.length === 0, v.ids.join());
    const units = await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; for (let t; (t = w.nextNode()); ) if (/\u00b5S|\u03bcS|MoS|\d[ \u00a0](Hz|KB|eV|nm)\b/.test(t.data) && getComputedStyle(t.parentElement).textTransform === "uppercase") out.push(t.data.trim().slice(0, 40)); return out; });
    check("type: formulas and units keep their case", units.length === 0, units.slice(0, 6).join(" | "));
    const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(html|css|js)$/.test(e.name) ? [`${d}/${e.name}`] : []));
    const built = files(ROOT).map((f) => [f, readFileSync(f, "utf8")]), left = built.flatMap(([f, t]) => [...words, "cursor:none", "cursor: none", "Space Grotesk", "Space Mono", "Cormorant"].filter((w) => t.includes(w)).map((w) => `${w} in ${f}`));
    check("anti-clone: none of it in the built files either, nor the three old typefaces", built.length > 3 && left.length === 0, left.slice(0, 4).join(", "));
    const html = await page.content();
    check("privacy: no phone number in the HTML", !/(\+62|(?<![\d.])08)\d[\d\s-]{7,}/.test(html)); check("seo: og:image", /og-card\.png/.test(html));
    { const alt = await page.evaluate(() => ["og:image:alt", "twitter:image:alt"].map((k) => document.querySelector(`meta[property="${k}"], meta[name="${k}"]`).content)); check("seo: the card's description names what is on it", alt[0] === alt[1] && /3D figure of Muhammad with a laptop/.test(alt[0]) && /clouds/.test(alt[0]) && !/portrait/i.test(alt[0]), alt[0]); }
    await done("identity");
    const lens = await open(b, { path: "?lens=security#work" }); await sleep(1200);
    check("lens: ?lens=security deep link", (await lens.page.textContent("[data-hud-index]")).startsWith("04") && (await lens.page.getAttribute("[data-lens=security]", "aria-pressed")) === "true"); await lens.done("lens link");
  },
  /** The living figure: his pose in the hero and in About, and what he does when somebody says hi. */
  async figure(b) {
    const { page, done } = await open(b, { keep: true });
    const mix = () => page.evaluate(() => { const s = window.__studio.companion; return { live: s.draws === 1 && s.most === 1 && s.place === "journey", mix: [...s.mix].map((v) => +v.toFixed(2)) }; }), greets = () => page.evaluate(() => window.__studio.greets);
    /** Solid 3D pixels inside a slot, as a share of it. */
    const inked = async (sel) => { await grabAlpha(page); return page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); let n = 0, all = 0; for (let y = Math.max(0, r.top | 0); y < Math.min(innerHeight, r.bottom); y += 2) for (let x = Math.max(0, r.left | 0); x < Math.min(innerWidth, r.right); x += 2) { all++; if (window.__alpha[y * innerWidth + x] > 200) n++; } return +(n / Math.max(1, all)).toFixed(3); }, sel); };
    const names = ["SeatTyping", "StandWave"], places = [["hero", "#top"], ["about", "#about"]];
    check("about: he has not greeted anybody yet", (await greets()) === 0);
    for (const [k, [place, sel]] of places.entries()) {
      const seen = await greets();
      await go(page, sel, 0, 60);
      if (place === "about") { await sleep(1200); const n = await greets(); await go(page, "#top", 0, 500); await go(page, sel, 0, 2600); const m = await greets(); check("about: waves hello by himself on arrival, and only the first time", n === seen + 1 && m === n, `${seen} before, ${n} on arrival, ${m} after coming back`); } else await sleep(2000);
      const v = await mix(), full = await inked(`[data-slot=${place}]`);
      check(`figure: ${names[k]} in ${place}`, v.live && v.mix[k] > 0.97 && full > 0.08, `${JSON.stringify(v)}, covers ${full}`);
      // A click has to be seen, not only counted: compare the figure's outline just before and in the middle of the wave.
      const r = await box(page, `[data-slot=${place}]`), x = (r.left + r.right) / 2, y = (Math.max(80, r.top) + Math.min(880, r.bottom)) / 2, before = await greets();
      await page.mouse.move(x, y, { steps: 3 }); await sleep(900); await grabAlpha(page); await page.evaluate(() => (window.__was = window.__alpha));
      await page.mouse.down(); await page.mouse.up(); await sleep(620); await grabAlpha(page);
      const moved = await page.evaluate(() => { let n = 0; for (let i = 0; i < window.__alpha.length; i++) n += +((window.__alpha[i] > 128) !== (window.__was[i] > 128)); return n; });
      check(`figure: a click in ${place} makes him wave`, (await greets()) === before + 1 && moved > 700, `${moved} px of his outline changed`);
      await shot(page, `18-${place}-wave`); await sleep(1300);
    }
    await go(page, "#about", 0, 200);
    const badge = await page.evaluate(() => { const i = document.querySelector("[data-about-badge] img"), r = i.getBoundingClientRect(); return { src: i.src.split("/").pop(), wide: i.naturalWidth, w: r.width, h: r.height, round: getComputedStyle(i).borderRadius, big: [...document.querySelectorAll("#about img")].filter((e) => e.getBoundingClientRect().width > 80).length, text: document.querySelector("[data-about-badge] p").textContent }; });
    check("about: round portrait badge, 80 px at most, and no large photo", badge.src === "avatar-badge.webp" && badge.wide === 512 && badge.w === badge.h && badge.w <= 80 && badge.round === "50%" && badge.big === 0 && badge.text.replace(/\s+/g, " ").trim() === "Muhammad · ITS Surabaya (Physics) · Open to 2027 roles", JSON.stringify(badge));
    const stage = await box(page, ".about-stage"), story = await box(page, ".about-right"); check("about: the stage has the left side to itself", stage.right <= story.left + 1 && stage.right - stage.left > 480, `${Math.round(stage.right - stage.left)} px wide`);
    await page.focus('[data-slot="about"]'); const n = await greets(); await page.keyboard.press("Enter"); await sleep(150); check("about: Enter on the stage says hi as well", (await greets()) === n + 1);
    await done("figure");
  },
  /** One companion walks from the hero to About and leaves before the exhibits. He is drawn at most once a frame, no border cuts him and nothing jumps. */
  async companion(b) {
    const { page, done } = await open(b, { keep: true }), at = () => page.evaluate(() => { const c = window.__studio.companion; return { place: c.place, draws: c.draws, most: c.most, x: c.pose.x, y: c.pose.y, k: c.pose.scale, a: c.toAbout, w: c.toWork, mix: [...c.mix].map((v) => +v.toFixed(2)) }; });
    /** Rows and columns he fills, and how much of him lies on the two rows either side of a chapter's border. */
    const outline = async (sel) => { await grabAlpha(page); return page.evaluate((sel) => { const a = window.__alpha, W = innerWidth, H = innerHeight, row = (y) => { let n = 0; for (let x = 0; x < W; x++) n += +(a[y * W + x] > 200); return n; }; const line = Math.round(document.querySelector(sel).getBoundingClientRect().top); let y0 = H, y1 = -1; for (let y = 0; y < H; y++) if (row(y)) { if (y < y0) y0 = y; y1 = y; } return { line, above: row(Math.max(0, line - 5)), below: row(Math.min(H - 1, line + 5)), y0, y1 }; }, sel); };
    await sleep(900);
    await meet(page, "#about", 0.5, 1600); await shot(page, "01b-hero-to-about");
    { const s = await at(), o = await outline("#about"); check("companion: halfway from the hero to About he is one figure, drawn once", s.place === "journey" && s.draws === 1 && s.most === 1 && s.a > 0.2 && s.a < 0.95, JSON.stringify(s)); check("companion: the border of the hero does not cut him", o.above > 60 && o.below > 60 && o.y1 - o.y0 > 480, JSON.stringify(o)); }
    await go(page, "#about", 0, 1600); { const s = await at(); check("companion: in About he is one figure, drawn once, and stands", s.place === "journey" && s.draws === 1 && s.most === 1 && s.a === 1 && s.w === 0 && s.mix[1] > 0.97, JSON.stringify(s)); }
    await meet(page, "#work", 0.93, 1600); await shot(page, "04c-about-exit");
    { const s = await at(); check("companion: on his way out he is one figure, drawn once, off the floor", s.place === "journey" && s.draws === 1 && s.most === 1 && s.w > 0.2 && s.w < 0.95 && s.mix[2] > 0.2, JSON.stringify(s)); }
    await meet(page, "#work", 0.5, 1200); await grabAlpha(page); { const n = await page.evaluate(() => { let n = 0; const end = Math.round(document.querySelector("#work").getBoundingClientRect().top) * innerWidth; for (let i = 0; i < end; i++) n += +(window.__alpha[i] > 20); return n; }); check("companion: gone over the left edge before the exhibits arrive", n === 0, `${n} px of him left`); }
    // The whole way in steps of 12 px, both ways, once every frame: how often he is drawn, and the largest step he takes.
    const way = await page.evaluate(async () => { const end = document.querySelector("#work").getBoundingClientRect().top + scrollY - innerHeight * 0.62, c = window.__studio.companion, out = { frames: 0, once: 0, step: 0, grow: 0 }; let was = null; const run = async (from, to) => { for (let y = from; to > from ? y <= to : y >= to; y += to > from ? 12 : -12) { scrollTo({ top: y, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = { x: c.pose.x, y: c.pose.y, k: c.pose.scale }; out.frames++; out.once += +(c.draws === 1); if (was) { out.step = Math.max(out.step, Math.hypot(now.x - was.x, now.y - was.y)); out.grow = Math.max(out.grow, Math.abs(now.k - was.k)); } was = now; } }; scrollTo({ top: 0, behavior: "instant" }); await new Promise((r) => setTimeout(r, 300)); await run(0, end); await run(end, 0); return { ...out, most: c.most }; });
    check("companion: exactly one draw in every frame from the hero to the rail and back", way.frames > 240 && way.once === way.frames && way.most === 1, JSON.stringify(way));
    // World units: the window is about 5 high. A step of 12 px must stay a step.
    check("companion: no jump anywhere on his way", way.step < 0.12 && way.grow < 0.04, `largest step ${way.step.toFixed(3)}, largest change of size ${way.grow.toFixed(3)}`);
    await go(page, "#work", 0.3, 700); check("companion: he has left the stage to the rail", (await at()).draws === 0); await go(page, "#honors", 0, 700); check("companion: nor is he drawn over the honors", (await at()).draws === 0);
    await go(page, "#lab", 0, 700); check("companion: nor in the lab", (await at()).draws === 0);
    await done("companion");
  },
  /** The page has two grounds, one stone and one night, and nobody can see where a chapter ends. Measured in the empty margins of real screenshots. */
  async melt(b) {
    const { page, done } = await open(b), H = 900, left = 0, right = 1436;
    for (const sky of ["day", "sunset", "night"]) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(300); await page.click(`[data-sky-set=${sky}]`); await sleep(1500); await meet(page, "#about", 0.5, 700); if (sky !== "day") await shot(page, `01b-hero-to-about-${sky}`);
      // From the hero's lower edge on there is only mist and stone.
      const e = [edge(await column(page, left), H * 0.5, H), edge(await column(page, right), H * 0.5, H)]; check(`melt: ${sky} sky turns into stone without an edge`, e.every((v) => v.step <= 4), JSON.stringify(e));
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(300); await page.click("[data-sky-set=day]"); await sleep(900);
    const stone = []; for (const s of ["#work", ".portal"]) for (const k of [0.75, 0.4]) { await meet(page, s, k, 700); const c = await column(page, left); stone.push({ s, k, ...edge(c, 110, H), off: Math.round(Math.max(...c.slice(110).flatMap((p) => [234, 232, 226].map((v, i) => Math.abs(p[i] - v))))) }); }
    check("melt: one stone from About to the portal, no edge and no other colour", stone.every((v) => v.step <= 3 && v.off <= 12), JSON.stringify(stone));
    const dark = [], blue = []; for (const s of ["#services", "#lab", "#contact"]) for (const k of [0.75, 0.4]) { await meet(page, s, k, 900); if (s !== "#services" && k === 0.4) await shot(page, `09m-into-${s.replace(/\W/g, "")}`); const c = [await column(page, left), await column(page, right)]; dark.push({ s, k, step: Math.max(...c.map((x) => edge(x, 110, H).step)), top: Math.round(Math.max(...c.flatMap((x) => x.flat()))) }); blue.push(Math.max(...c.flatMap((x) => x.map((p) => p[2] - Math.max(p[0], p[1]))))); }
    // The aurora and its stars still shine at the Services and while the lab begins. From then on the ground is night, and the footer's hairline is the only line.
    const night = dark.slice(3); check("melt: one night from the lab to the footer, no edge but one hairline", night.length === 3 && night.every((v) => v.step <= (v.s === "#contact" ? 20 : 4) && v.top < 64), JSON.stringify(dark));
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(900); for (const x of [left, 700, right]) blue.push(Math.max(...(await column(page, x)).map((p) => p[2] - Math.max(p[0], p[1]))));
    check("melt: no blue sky anywhere below the archive", blue.every((v) => v < 10), blue.map((v) => v.toFixed(1)).join(" "));
    await done("melt");
  },
  /** Everything that moves with the page or the pointer. */
  async kinetic(b) {
    const { page, done } = await open(b), css = (sel, prop) => page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s))[p], [sel, prop]);
    check("hero: every word has risen", await page.evaluate(() => document.querySelector(".hero").classList.contains("is-lit") && document.querySelectorAll(".hero h1 .rise-word").length >= 5));
    const ink = () => page.evaluate(() => [...document.querySelectorAll(".scrub-word")].map((w) => +getComputedStyle(w).opacity));
    await page.evaluate(() => scrollTo({ top: document.querySelector(".about-statement").getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: "instant" })); await sleep(300); const half = await ink();
    await go(page, "#about", 0, 400); const full = await ink();
    check("about: the statement inks in word by word", half.length === 15 && half[0] > 0.9 && half.at(-1) < 0.5 && full.every((v) => v === 1), `${half.map((v) => v.toFixed(1)).join(" ")}`);
    await go(page, "#work", 0.02, 1500); const line = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("[data-rail-progress]")).transform).a), first = await line();
    await page.click("[data-rail-prev]"); await sleep(1400); const last = await line(); check("work: the progress line runs from 1/9 to 9/9", Math.abs(first - 1 / 9) < 0.03 && last > 0.97, `${first.toFixed(3)}, ${last.toFixed(3)}`);
    for (const [name, sel, lead] of [["the PIMNAS photo", ".moment figure", -160], ["a certificate", ".cert-card", -200], ["a service card", ".services-grid a", -160]]) {
      await go(page, sel, 0, 200); await page.evaluate((y) => scrollBy({ top: y, behavior: "instant" }), lead); await sleep(1300);
      const r = await box(page, sel); await page.mouse.move(r.left + 30, r.top + 30, { steps: 4 }); await page.mouse.move(r.left + 24, r.top + 24, { steps: 2 }); await sleep(700);
      const v = await page.evaluate((s) => ({ m: new DOMMatrix(getComputedStyle(document.querySelector(s)).transform), sheen: +getComputedStyle(document.querySelector(`${s} > .sheen`)).opacity }), sel); await shot(page, `19-tilt-${sel.replace(/\W+/g, "")}`);
      // At a round corner the card tips away from the pointer. It has to stay tipped and not flutter.
      const low = await page.evaluate((s) => new Promise((ok) => { const g = document.querySelector(`${s} > .sheen`); let n = 0, min = 1; const f = () => { min = Math.min(min, +g.style.opacity); ++n < 60 ? requestAnimationFrame(f) : ok(min); }; f(); }), sel);
      await page.mouse.move(4, 500); await sleep(1000); const rest = await css(sel, "transform");
      check(`tilt: ${name} tips towards the pointer and comes back`, v.m.is2D === false && v.sheen > 0.9 && low > 0.9 && rest === "none", `sheen ${v.sheen}, never below ${low}, then ${rest}`);
    }
    await go(page, ".mono-act", 0, 900); { const sel = ".mono-act .cta", r = await box(page, sel); await page.mouse.move(r.right - 6, (r.top + r.bottom) / 2 + 4, { steps: 4 }); await sleep(600); const v = (await css(sel, "translate")).match(/-?[\d.]+/g)?.map(Number) ?? [0]; await page.mouse.move(4, 400); await sleep(900); const rest = await css(sel, "translate");
      check("magnet: the button leans at most 6 px and snaps back", v[0] > 3 && v.every((x) => Math.abs(x) <= 6) && rest === "none", `${v.join(" ")}, then ${rest}`); }
    await go(page, "#lab", 0, 600); const under = () => page.evaluate(() => { const l = document.querySelector("[data-lab-tabs] > i").getBoundingClientRect(), t = document.querySelector("[data-lab-tab][aria-selected=true]").getBoundingClientRect(); return Math.abs(l.left - t.left) < 2 && Math.abs(l.width - t.width) < 2 && Math.abs(l.top - t.top) < 5; }), u0 = await under(); await page.click("[data-lab-tab=genie]"); await sleep(900);
    check("lab: one pill slides under the chosen tab", u0 && (await under()));
    await done("kinetic");
  },
  fit1440: fit(1440, 900), fit1280: fit(1280, 720), fit1920: fit(1920, 1080),
  async intro(b) {
    // The Rust file is blocked: the TypeScript engine takes over and nothing else changes.
    const ts = await open(b, { block: "**/*.wasm" }); await go(ts.page, "#work", 0.02, 1300); await shot(ts.page, "17-no-wasm-work"); await go(ts.page, "#lab", 0, 1300);
    const v = await ts.page.evaluate(() => ({ wasm: window.__studio.wasm, g: document.querySelector("[data-q-g]").textContent, chip: document.querySelector("[data-q-solver]").textContent }));
    check("wasm blocked: TypeScript engine gives the same benchmark", v.wasm === false && v.g.includes("68.057") && /typescript/i.test(v.chip), JSON.stringify(v)); await ts.done("wasm blocked");
    const { page, done } = await open(b, { intro: true, ready: false });
    await sleep(350); await shot(page, "00-preloader");
    check("preloader: shows once", await page.evaluate(() => document.documentElement.classList.contains("intro")));
    await sleep(3400); check("preloader: lifts", await page.evaluate(() => !document.documentElement.classList.contains("intro")));
    await done("preloader");
  },
  /** What a search engine, a phone's home screen and a wrong address get, and what a slow line does to the preloader. */
  async launch(b) {
    for (const f of ["robots.txt", "apple-touch-icon.png", "og-card.png", "404.html", "_headers", "js/intro.js", ".well-known/security.txt"]) check(`launch: ${f} is in the build`, existsSync(`${ROOT}/${f}`) && statSync(`${ROOT}/${f}`).size > 20);
    check("launch: robots.txt lets everybody in", /^User-agent: \*\nAllow: \/\n$/.test(readFileSync(`${ROOT}/robots.txt`, "utf8")));
    { // Security hardening: headers parity, zero source maps, zero inline scripts, zero leaks across every built text/JS/CSS file.
      const hdr = readFileSync(`${ROOT}/_headers`, "utf8"), vcl = JSON.parse(readFileSync("vercel.json", "utf8")), sec = readFileSync(`${ROOT}/.well-known/security.txt`, "utf8");
      const csp = hdr.match(/Content-Security-Policy:\s*([^\n]+)/)?.[1]?.trim() ?? "";
      const vcsp = vcl.headers?.find((r) => r.source === "/(.*)")?.headers?.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
      check("security: _headers and vercel.json enforce identical strict CSP without unsafe-inline scripts", !!csp && csp === vcsp && csp.includes("script-src 'self' 'wasm-unsafe-eval'") && !/script-src[^;]*unsafe-inline/.test(csp) && csp.includes("frame-ancestors 'none'"), csp);
      check("security: RFC 9116 security.txt has valid Contact and Expires", /^Contact: mailto:[^@\s]+@[^@\s]+\.\w+/m.test(sec) && /^Expires: \d{4}-\d{2}-\d{2}T/m.test(sec));
      const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
      const files = walk(ROOT), maps = files.filter((f) => f.endsWith(".map"));
      const leaks = [];
      for (const f of files) {
        if (!/\.(html|js|css|json|txt|svg)$/.test(f)) continue;
        const s = readFileSync(f, "utf8");
        if (/PLACEHOLDER:|\/home\/[a-z0-9_-]+|\+62[\s-]?\d{2,4}[\s-]?\d{3,4}|(?<![0-9a-zA-Z])08[1-9]\d[\s-]?\d{3,4}[\s-]?\d{3,5}(?!\d)/i.test(s)) leaks.push(f);
      }
      check("security: 0 source maps and 0 PLACEHOLDER/path/phone leaks across all dist files", maps.length === 0 && leaks.length === 0, JSON.stringify({ maps, leaks }));
      const inlineJs = ["index.html", "404.html"].flatMap((f) => {
        const s = readFileSync(`${ROOT}/${f}`, "utf8");
        const scripts = [...s.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/(?:ld\+)?json)[^>]*>/gi)];
        const handlers = [...s.matchAll(/\bon[a-z]+\s*=/gi)];
        return scripts.length || handlers.length ? [`${f}:scripts=${scripts.length},handlers=${handlers.length}`] : [];
      });
      check("security: 0 executable inline scripts and 0 inline on*= handlers", inlineJs.length === 0, inlineJs.join(" "));
      // Adversarial query/hash input: must not execute, open a sheet, or corrupt lens state.
      const xss = await open(b, { path: "?lens=%3Cimg%20src=x%20onerror=alert(1)%3E#case-__proto__", ready: true });
      const xv = await xss.page.evaluate(() => ({ all: document.querySelector('[data-lens="all"]').getAttribute("aria-pressed"), openDialogs: document.querySelectorAll("dialog[open]").length, note: document.querySelector("[data-lens-note]").textContent }));
      check("security: malicious ?lens & #case hash ignored cleanly", xv.all === "true" && xv.openDialogs === 0 && xv.note === "", JSON.stringify(xv));
      await xss.done("xss-payload");
      // PDF preview route keeps nosniff + DENY framing + object-src 'self' so native PDF viewer works.
      const pdfRes = await fetch(`${URL_}cv/Muhammad_CV_Data_AI_Research.pdf`);
      check("security: /cv/*.pdf serves with application/pdf, nosniff, and PDF-safe CSP", pdfRes.status === 200 && pdfRes.headers.get("content-type") === "application/pdf" && pdfRes.headers.get("x-content-type-options") === "nosniff" && (pdfRes.headers.get("content-security-policy") ?? "").includes("object-src 'self'"), pdfRes.headers.get("content-security-policy") ?? "");
    }
    const html = readFileSync(`${ROOT}/index.html`, "utf8"), mailto = `mailto:${html.match(/data-copy="([^"]+)"/)[1]}`;
    { const i = readFileSync(`${ROOT}/apple-touch-icon.png`); check("launch: the home-screen icon is 180 x 180 and linked", i.readUInt32BE(16) === 180 && i.readUInt32BE(20) === 180 && /<link rel="apple-touch-icon" sizes="180x180" href="[^"]*apple-touch-icon\.png"/.test(html));
      const raw = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1] ?? "{}", p = JSON.parse(raw);
      check("launch: schema.org Person with his own facts and four profiles", p["@type"] === "Person" && p["@context"] === "https://schema.org" && p.name === "Muhammad" && p.email === mailto && p.affiliation.name.includes("Sepuluh Nopember") && p.address.addressLocality === "Surabaya" && p.knowsAbout.length === 7 && ["github.com/Mad-Syn", "linkedin.com/in/", "tryhackme.com/p/", "contra.com/"].every((s, i) => p.sameAs[i].includes(s)), Object.keys(p).join());
      check("launch: no phone number and no placeholder in it", !/PLACEHOLDER|telephone|\+62/.test(raw) && !html.includes("PLACEHOLDER")); }
    for (const [w, h, touch, name] of [[1440, 900, false, "404"], [390, 844, true, "404-mobile"]]) {
      const { page, done } = await open(b, { w, h, touch, path: "404.html", ready: false }); await page.evaluate(() => document.fonts.ready); await sleep(400); await shot(page, name); await overflow(page, name);
      const v = await page.evaluate((mailto) => ({ text: document.body.innerText.replace(/\s+/g, " "), live: document.querySelectorAll("canvas, script").length, fonts: [...new Set([...document.querySelectorAll("body, body *")].map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/"/g, "")))].sort().join(), mail: !!document.querySelector(`a[href="${mailto}"]`), robots: document.querySelector("meta[name=robots]").content, tall: document.documentElement.scrollHeight - innerHeight }), mailto);
      check(`${name}: says what happened, in the two typefaces, with no canvas and no script`, /404 · Page not found/.test(v.text) && v.live === 0 && v.fonts === "JetBrains Mono Variable,Plus Jakarta Sans Variable" && v.mail && v.robots === "noindex" && v.tall <= 0, JSON.stringify(v));
      { const c = await textContrast(page, "body :is(a, p, h1)"); check(`${name}: contrast >= 4.5:1`, c.v >= 4.5, JSON.stringify(c)); }
      if (!touch) { await page.click(".cta"); await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 45000 }); check("404: the button leads back to the portfolio", new URL(page.url()).pathname === "/" && !!(await page.$(".hero h1"))); }
      await done(name);
    }
    { const p = await b.newPage(), bad = []; p.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("/not/here")) bad.push(r.url()); }); await p.goto(`${URL_}not/here`); check("404: it looks the same from an address deep down", bad.length === 0 && (await p.evaluate(() => getComputedStyle(document.querySelector(".cta")).backgroundColor)) === "rgb(212, 180, 117)", bad.join(" ")); await p.close(); }
    // The figure takes three seconds to arrive. The page does not wait for him: the count runs out, and he fades in once he is there.
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(); await p.route("**/muhammad-avatar.glb", async (r) => { await sleep(3000); await r.continue(); });
    await p.addInitScript(() => { const t = (window.__t = {}); new MutationObserver(() => { if (!t.on && document.documentElement.classList.contains("intro")) t.on = performance.now(); }).observe(document, { subtree: true, attributes: true, childList: true }); addEventListener("intro:lift", () => { t.off = performance.now(); t.drawn = !!window.__studio?.companion.draws; }); });
    await p.goto(URL_, { waitUntil: "commit" }); await p.waitForFunction(() => window.__t?.off, null, { timeout: 9000 }).catch(() => {}); await sleep(1100); const early = await p.evaluate(() => ({ ...window.__t, h1: document.querySelector(".hero").classList.contains("is-lit"), intro: document.documentElement.classList.contains("intro") })); await shot(p, "00b-slow-line");
    await p.waitForFunction(() => window.__studio?.companion.draws === 1, null, { timeout: 15000 }).catch(() => {}); const fades = await p.evaluate(() => document.querySelector("[data-foreground] canvas").getAnimations().length); await sleep(900); await shot(p, "00c-slow-line-later");
    check("preloader: never holds the page longer than 1.45 s, even if the figure is late", early.off - early.on < 1900 && !early.drawn && early.h1 && !early.intro, JSON.stringify(early)); check("preloader: a figure that comes late fades in", fades === 1, fades); await ctx.close();
  },
  async mobile(b) {
    const { page, done } = await open(b, { w: 390, h: 844, touch: true, keep: true });
    await sleep(700); await shot(page, "12-mobile-390"); await overflow(page, "390 top");
    { const c = await covered(page, ".hero h1 > *, .hero-copy p, .hero-foot button, .hero-quick"); check("mobile hero: figure covers no text", c.n === 0, `${c.n} px of ${c.at}`); }
    { const r = await box(page, ".sky-switch"), away = await page.evaluate(() => [".hero-bubble", ".hero-scroll", ".bar-links"].filter((q) => document.querySelector(q).checkVisibility())); check("mobile hero: fits one screen, no bubble and no chapter pill", r.bottom <= 844 && away.length === 0, `${Math.round(r.bottom)} ${away.join()}`); }
    { const v = await page.evaluate(() => { const s = document.querySelector(".sky-switch").getBoundingClientRect(), c = document.querySelector(".hero-quick").getBoundingClientRect(); return { left: Math.round(s.left), right: Math.round(innerWidth - c.right), row: Math.abs((s.top + s.bottom) / 2 - (c.top + c.bottom) / 2) < 1, gap: Math.round(c.left - s.right) }; }); check("mobile hero: the sky switch and CV share one row, centred", v.row && v.gap >= 8 && v.left >= 12 && Math.abs(v.left - v.right) <= 1, JSON.stringify(v)); }
    await skies(page, "mobile");
    // The three numbers count up once, quickly, and stop at the truth. Watched in every frame from the jump on.
    { const v = await page.evaluate(() => new Promise((ok) => { const l = [...document.querySelectorAll(".about-stats strong")], real = l.map((e) => e.textContent), t0 = performance.now(); let first = 0, last = 0; document.querySelector("#about").scrollIntoView({ behavior: "instant" }); const f = () => { const now = performance.now() - t0; if (l.some((e, i) => e.textContent !== real[i])) { first ||= now; last = now; } now < 2000 ? requestAnimationFrame(f) : ok({ real, end: l.map((e) => e.textContent), ms: Math.round(last - first), ran: first > 0 }); }; f(); }));
      check("about: the numbers count up in about half a second and end exactly", v.ran && v.ms < 900 && v.end.join(" | ") === STATS && v.real.join(" | ") === STATS, JSON.stringify(v)); }
    let i = 0;
    for (const s of ["#about", ".about-stats", "#work", "[data-index-toggle]", ".portal", "#honors", ".moment", ".flagship", "#services", "#lab", "#contact"]) { if (!(await page.$(s))) { check(`mobile: ${s} exists`, false); continue; } await go(page, s, 0, 650); await shot(page, `12-m${String(++i).padStart(2, "0")}`); await overflow(page, `390 ${s}`); if (i < 3) check(`mobile: ${s} shows the true numbers`, (await stats(page)) === STATS, await stats(page)); }
    { await go(page, "#work", 0, 400); const v = await page.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(), h = document.querySelector(".snap-hint"); return { gap: Math.round(box(".work-head h2").top - box(".about-act").bottom), clear: Math.round(box(".work-head h2").top - box("[data-bar]").bottom), hint: h.checkVisibility() && h.textContent, hud: document.querySelector(".hud-hint").checkVisibility() }; }); check("mobile: Work follows About closely, and a jump stops clear of the header", v.gap > 60 && v.gap < 110 && v.clear >= 8, JSON.stringify(v)); check("mobile: one line says swipe and tap", v.hint === "Swipe cards · tap to inspect" && !v.hud, JSON.stringify(v)); }
    await meet(page, "#honors", 0.6, 900); await shot(page, "12-m13-portal-to-honors"); { const c = await column(page, 0, 12), e = edge(c, 110, 844); check("mobile: the stone melts into the night, no edge", c[120][0] > 200 && c[800][0] < 90 && e.step <= 9, JSON.stringify(e)); }
    check("mobile: the 3D stage in About is gone and leaves no gap", await page.evaluate(() => { const top = (s) => document.querySelector(s).getBoundingClientRect(); return top(".about-stage").height === 0 && top(".about-id").top - top("#about").top < 160; }));
    check("mobile: skips the laptop model", await page.evaluate(() => !performance.getEntriesByType("resource").some((e) => e.name.includes("laptop-portal"))));
    check("mobile: snap carousel replaces the rail", await page.evaluate(() => getComputedStyle(document.querySelector("[data-snap]")).display === "flex"));
    const small = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility === "visible" && r.height < 24; }).map((e) => (e.textContent || e.ariaLabel).trim().slice(0, 30)));
    check("mobile: tap targets are at least 24 px", small.length === 0, small.slice(0, 6).join(", "));
    await page.click("[data-menu-toggle]"); await sleep(700); await shot(page, "12-m14-drawer"); await overflow(page, "390 drawer"); { const m = await mailPair(page, ".drawer-email"); check("mobile drawer: mail link and Copy share one line", m.ok, m.info); } await page.keyboard.press("Escape"); await sleep(400);
    await page.evaluate(() => (location.hash = "#case-mos2-thesis")); await sleep(1100); await shot(page, "12-m20-case"); { const r = await box(page, "#case-mos2-thesis"); check("mobile case: a sheet from the lower edge, as wide as the screen", r.left === 0 && r.right === 390 && Math.abs(r.bottom - 844) <= 1 && r.top >= 20, JSON.stringify(r)); await overflow(page, "390 case"); } await page.click("#case-mos2-thesis [data-close]"); await sleep(400);
    { const n = await page.evaluate(() => { const s = document.querySelector(".about-statement"); return Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)); }); check("mobile about: four full lines, no word left over", n === 4, n); }
    { await go(page, "#honors", 0, 700); const t = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector(".honors-title")); const r = g.getBoundingClientRect(); return [r.left, innerWidth - r.right].map(Math.round); }); check("mobile honors: the heading keeps a margin on both sides", t.every((v) => v >= 10), t.join(" / ")); }
    for (const [k, part] of ["story", "vault", "record", "roles", "process"].entries()) {
      if (!k) { await go(page, ".about-act", 0, 100); await page.evaluate(() => scrollBy({ top: -300, behavior: "instant" })); await sleep(500); await page.tap("#about [data-archive-open=story]"); } else await page.tap(`[data-archive-go=${part}]`);
      await sleep(1100); await shot(page, `12-m${15 + k}-archive-${part}`);
      const v = await page.evaluate((part) => { const s = document.querySelector("[data-archive-scroll]"), p = document.querySelector(`[data-archive-part=${part}]`).getBoundingClientRect(), b = document.querySelector(`[data-archive-go=${part}]`).getBoundingClientRect(); return { open: document.querySelector("#archive").open, wide: s.scrollWidth - s.clientWidth, at: Math.round(p.top - s.getBoundingClientRect().top), seen: b.left >= 0 && b.right <= innerWidth }; }, part);
      check(`mobile archive: ${part} is in view, fits the width, its entry too`, v.open && v.wide <= 0 && v.at < 300 && v.seen, JSON.stringify(v));
    }
    await page.tap("[data-archive-close]"); await sleep(300); check("mobile archive: the button closes it", !(await page.$("#archive[open]")));
    await done("mobile");
  },
  async calm(b) {
    const calm = await open(b, { reduced: true });
    await go(calm.page, "#work", 0, 500); await shot(calm.page, "14-reduced-work");
    check("reduced motion: flat layout", await calm.page.evaluate(() => document.documentElement.classList.contains("is-flat")));
    const frozen = await calm.page.evaluate(async () => { const c = () => new Promise((r) => requestAnimationFrame(() => { const t = document.createElement("canvas"); t.width = 48; t.height = 30; const g = t.getContext("2d"); g.drawImage(document.querySelector("[data-backdrop] canvas"), 0, 0, 48, 30); r(g.getImageData(0, 0, 48, 30).data.join()); })); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400)); const a = await c(); await new Promise((r) => setTimeout(r, 500)); return a === await c(); });
    check("reduced motion: backdrop stands still", frozen);
    check("reduced motion: the statement is fully inked", await calm.page.evaluate(() => [...document.querySelectorAll(".scrub-word")].every((w) => getComputedStyle(w).opacity === "1")));
    await go(calm.page, "#about", 0, 700); await shot(calm.page, "14-reduced-about"); check("reduced motion: he stands in About, drawn once", (await calm.page.evaluate(() => { const c = window.__studio.companion; return c.place === "about" && c.draws === 1; }))); await go(calm.page, "#lab", 0, 700); await shot(calm.page, "14-reduced-lab"); await calm.done("reduced");
    const none = await b.newContext({ viewport: { width: 1440, height: 900 } }), q = await none.newPage(), errs = [];
    q.on("pageerror", (e) => errs.push(e.message));
    await q.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; sessionStorage.setItem("ryoku3d_intro", "1"); });
    await q.goto(URL_); await sleep(1500); await shot(q, "15-no-webgl");
    check("no WebGL: page still works", errs.length === 0 && (await q.evaluate(() => document.documentElement.classList.contains("no-webgl") && document.documentElement.classList.contains("is-flat"))), errs.join(" "));
    await q.evaluate(() => document.querySelector("#honors").scrollIntoView({ behavior: "instant" })); await sleep(700); await shot(q, "15b-no-webgl-honors"); await none.close();
    const plain = await open(b, { js: false, ready: false }).catch((e) => { check("no JavaScript: page opens", false, e.message); });
    if (plain) { await shot(plain.page, "16-no-js"); const hidden = await plain.page.locator(".js, .intro").count(); check("no JavaScript: nothing stays hidden", hidden === 0 && await plain.page.locator(".about-statement").isVisible() && await plain.page.locator("[data-snap]").isVisible()); await plain.page.context().close(); }
  },
};

const started = Date.now();
for (const [f, max] of [["public/wasm/ryoku_engine.wasm", 80 * 1024], ["public/models/muhammad-avatar.glb", 1.5 * 1024 * 1024], ["public/models/laptop-portal.glb", 450 * 1024]]) { const n = existsSync(f) ? statSync(f).size : 0; check(`budget: ${f}`, n > 0 && n <= max, n); }
for (const f of ["pose-hero-seat", "pose-about-wave", "pose-depth-float", "laptop-open"].map((n) => `scripts/.tmp/${n}.png`)) check(`preview: ${f}`, existsSync(f));
try {
  const queue = Object.keys(jobs).filter((j) => !only.length || only.includes(j));
  // Five at a time: enough to finish in about a minute without starving the GPU.
  await Promise.all(Array.from({ length: Math.min(5, queue.length) }, async () => {
    const browser = await chromium.launch({ executablePath, headless: true, args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", `--use-angle=${GL}`, ...(GL === "swiftshader" ? ["--enable-unsafe-swiftshader"] : [])] });
    for (let name; (name = queue.shift()); ) { const t = Date.now(); try { await jobs[name](browser); } catch (e) { check(`${name}: finished`, false, `${e.message.split("\n").slice(0, 3).join(" ")} ${/audit_3d.mjs:\d+/.exec(e.stack.split("\n").find((l) => /at .*audit_3d/.test(l) && !/evaluate/.test(l)) ?? "")?.[0] ?? ""}`); } console.log(`  ${name} done in ${((Date.now() - t) / 1000).toFixed(1)} s`); }
    await browser.close();
  }));
} finally { server.close(); }
let frames;
if (!only.length || only.includes("bench")) {
  // Other programs share the GPU, so one pass proves little either way. Three passes, and the median counts, not the best.
  // The load is printed next to the result: on a busy or hot machine a miss says little about the site.
  const cpu = () => { try { const v = readFileSync("/proc/stat", "utf8").split("\n")[0].trim().split(/\s+/).slice(1).map(Number); return [v[3] + v[4], v.reduce((a, b) => a + b, 0)]; } catch { return [0, 0]; } };
  // Five browsers have just heated the machine up, and a hot laptop clocks down. Let it breathe first.
  await sleep(12000); const c0 = cpu(); await sleep(1500); const c1 = cpu(), busy = c1[1] > c0[1] ? Math.round(100 * (1 - (c1[0] - c0[0]) / (c1[1] - c0[1]))) : -1;
  console.log(`  other programs keep the CPU ${busy < 0 ? "?" : busy} % busy before the benchmark`);
  const runs = []; for (let i = 0; i < 3; i++) { await sleep(1500); runs.push(await bench({ root: ROOT, gl: GL })); }
  console.log(`  passes: ${runs.map((r) => `${r.total.fps} fps (p50 ${r.total.p50} ms, max ${r.total.max} ms)`).join(", ")}`);
  frames = { ...[...runs].sort((a, b) => a.total.fps - b.total.fps)[1], passes: runs.map((r) => ({ ...r.total, chapters: Object.fromEntries(Object.entries(r.chapters).map(([k, c]) => [k, c.fps])) })), cpuBusyBefore: busy };
  const middle = (k) => runs.map((r) => r.chapters[k]?.fps ?? 0).sort((a, b) => a - b)[1], each = Object.fromEntries(Object.keys(frames.chapters).map((k) => [k, middle(k)]));
  console.log(`  chapters, median of the passes: ${JSON.stringify(each)}`);
  console.log(table(frames));
  check("frames: 0 layout reads and 0 hit tests inside the loop", runs.every((r) => r.spy.rects === 0 && r.spy.points === 0), JSON.stringify(runs.map((r) => r.spy)));
  if (GL === "vulkan") check("frames: 144 fps or better from Hero to the Lab, p95 at most 11 ms", frames.total.fps >= 144 && frames.total.p95 <= 11, `p50 ${frames.total.p50} ms, p95 ${frames.total.p95} ms, ${frames.total.fps} fps`);
  if (GL === "vulkan") check("frames: no slow chapter, 120 fps or better in every one", Object.values(each).every((v) => v >= 120), JSON.stringify(each));
}
const failed = results.filter((r) => !r.ok);
writeFileSync(`${OUT}/report.json`, JSON.stringify({ at: new Date().toISOString(), gl: GL, seconds: (Date.now() - started) / 1000, passed: results.length - failed.length, failed, frames, results }, null, 2));
console.log(`\n${results.length - failed.length} / ${results.length} checks passed in ${((Date.now() - started) / 1000).toFixed(0)} s (${GL})`);
process.exit(failed.length ? 1 : 0);
