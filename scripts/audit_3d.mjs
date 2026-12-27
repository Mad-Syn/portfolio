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

async function open(browser, { w = 1440, h = 900, path = "", intro = false, touch = false, reduced = false, ready = true, js = true, keep = false, block = "", sky = "day", init = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: js, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? "reduce" : "no-preference", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage(), log = [];
  page.on("console", (m) => { if (m.type() === "error") log.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400) log.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(probe);
  if (keep) await page.addInitScript(keepPixels);
  if (block) await page.route(block, (r) => r.abort());
  if (init) await page.addInitScript(init.fn, init.arg);
  if (!intro) await page.addInitScript(() => { try { sessionStorage.setItem("portfolio3d_intro", "1"); } catch {} });
  // The sky follows the clock of whoever looks, so every picture here names the one it wants. `sky: ""` leaves it to the clock.
  const to = new URL(path, URL_); if (sky) to.searchParams.set("sky", sky);
  await page.goto(to.href, { waitUntil: "load" });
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
/** A link that opens a mail program, and beside it a button that copies the same address, ticks itself off and lets a few sparks fly. */
const mailPair = async (page, where) => {
  const v = await page.evaluate((w) => { const a = document.querySelector(`${w} a`), b = document.querySelector(`${w} [data-copy]`), r = a.getBoundingClientRect(), s = b.getBoundingClientRect(), to = b.dataset.copy; return { real: /^[^@\s]+@[^@\s]+\.\w+$/.test(to), href: a.getAttribute("href") === `mailto:${to}`, text: a.textContent.trim() === to, label: b.querySelector(".copy-ask").textContent.trim(), oneLine: (() => { const tops = new Set(), walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), g = document.createRange(); while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); for (const q of g.getClientRects()) tops.add(Math.round(q.top)); } return tops.size === 1; })(), row: s.top < r.bottom && s.bottom > r.top, inside: s.right <= innerWidth && s.height >= 38 }; }, where);
  await page.evaluate((w) => { navigator.clipboard.writeText("nothing"); const b = document.querySelector(`${w} [data-copy]`); window.__sparks = { most: 0, bad: 0 }; new MutationObserver(() => { const l = [...b.querySelectorAll(".spark")]; window.__sparks.most = Math.max(window.__sparks.most, l.length); }).observe(b, { childList: true }); }, where);
  await page.click(`${where} [data-copy]`); await sleep(520);
  Object.assign(v, await page.evaluate(async (w) => { const b = document.querySelector(`${w} [data-copy]`), to = b.dataset.copy, t = document.querySelector("[data-toast]"), o = (q) => +getComputedStyle(b.querySelector(q)).opacity; return { copied: (await navigator.clipboard.readText()) === to, said: t.classList.contains("is-on") && t.textContent.includes(to), ticked: o(".copy-done") > 0.95 && o(".copy-ask") < 0.05 && b.querySelector(".copy-done").textContent.trim() === "Copied" }; }, where));
  await sleep(700); Object.assign(v, await page.evaluate((w) => ({ sparks: window.__sparks.most >= 10 && window.__sparks.most <= 14, gone: document.querySelectorAll(`${w} .spark`).length === 0 }), where)); await sleep(1100);
  v.back = await page.evaluate((w) => +getComputedStyle(document.querySelector(`${w} .copy-ask`)).opacity > 0.95, where);
  return { ok: v.label === "Copy" && Object.values(v).every(Boolean), info: JSON.stringify(v) };
};
/** Everything written on the hero against the real sky behind it, in all three skies. Ends on the day. */
const skies = async (page, name, phone = false) => {
  const all = {};
  for (const sky of ["sunset", "night", "day"]) { await page.evaluate((s) => document.querySelector(`[data-sky-set=${s}]`).click(), sky); await sleep(1700); for (const q of [".hero h1 .rise-word", ".sky-switch button span", ...(phone ? [] : [".hero-scroll", "[data-hero-line]"])]) (all[sky] ??= {})[q] = (await textContrast(page, q)).v; all[sky].header = Math.min(await barContrast(page, ".bar-end"), await barContrast(page, ".brand")); }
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
/** 3D pixels inside the note beside him, its arrow included. Even a soft edge counts. */
const overNote = async (page) => { await grabAlpha(page); return page.evaluate(() => { let n = 0, seen = 0; for (const q of ["[data-hero-line]", ".hero-note svg"]) { const r = document.querySelector(q).getBoundingClientRect(); seen += r.width; for (let y = r.top | 0; y < r.bottom; y++) for (let x = r.left | 0; x < r.right; x++) n += +(window.__alpha[y * innerWidth + x] > 20); } return seen ? n : -1; }); };
/** Every spelling of the desktop's old name, outside the addresses of files. */
const oldName = (t) => (t.replace(/media\/ryoku\/|ryoku_engine\.wasm/g, "").match(/ryoku/gi) ?? []).length;
/** WCAG contrast of some text against the worst twentieth of the pixels really behind it, the lowest over all matches in view. Translucent
 *  ink is laid over each pixel first. */
async function textContrast(page, sel) {
  const list = await page.evaluate((sel) => { const out = [], seen = new Set(), pen = document.createElement("canvas").getContext("2d"); for (const root of document.querySelectorAll(sel)) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode()); ) { const e = t.parentElement; if (!t.data.trim() || seen.has(t) || e.closest(".sr-only, [aria-hidden=true]") || !e.checkVisibility({ visibilityProperty: true })) continue; seen.add(t); const g = document.createRange(), ink = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); g.selectNodeContents(t); const c = getComputedStyle(e); pen.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; const m = pen.measureText(t.data.trim()); /* The ink and not the line box: a large heading's box reaches into whatever comes next. */ for (const r of g.getClientRects()) { const x = Math.max(0, r.left), y = Math.max(0, r.top + Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) - 2); out.push({ x, y, width: Math.min(innerWidth, r.right) - x, height: Math.min(innerHeight, r.bottom - Math.max(0, m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) + 2) - y, ink, at: t.data.trim().slice(0, 28) }); } } } return out.filter((r) => r.width > 2 && r.height > 2); }, sel);
  // Two rules, taken off one after the other. The styles are worked out in between, by force and not by waiting: on a busy machine both
  // removals can fall into one frame, and then the ink would fade in and the next reading would catch it halfway.
  const still = await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important }" }), clear = await page.addStyleTag({ content: "* { color: transparent !important; text-shadow: none !important }" }); await sleep(60);
  const b = (await page.screenshot()).toString("base64"); await clear.evaluate((e) => { e.remove(); for (const x of document.querySelectorAll("*")) void getComputedStyle(x).color; }); await still.evaluate((e) => e.remove());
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
  { const c = await covered(page, ".hero h1 .rise-word, .hero-foot button span, .hero-scroll, [data-hero-line]", 3); check(`${at} hero: figure, mug and shards cover no text`, c.n === 0, `${c.n} px of ${c.at}`); }
  { const v = await page.evaluate(() => { const h1 = document.querySelector(".hero h1"); return { lines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), old: document.querySelectorAll(".hero-sub, .hero-quick, .hero-copy p").length, right: document.querySelector(".hero-foot").lastElementChild.textContent.trim(), foot: document.querySelector(".hero-foot").children.length }; }); check(`${at} hero: a headline of two lines, no subtitle, no CV pill, and only Scroll at the lower right`, v.lines === 2 && v.old === 0 && v.right === "Scroll" && v.foot === 2, JSON.stringify(v)); }
  // Open sky between the headline and his hair, and the arrow ends close to his shoulder. He breathes, so the tightest of three moments counts.
  { let gap = 1e9, near = [1e9, 0]; for (let i = 0; i < 3; i++) { await sleep(i ? 500 : 0); const e = await extent(page), v = await page.evaluate(() => { const s = document.querySelector(".hero-note svg").getBoundingClientRect(); let right = 0; for (let y = s.top | 0; y < s.bottom; y++) for (let x = Math.ceil(s.left); x > right; x--) if (window.__alpha[y * innerWidth + x] > 200) { right = x; break; } const g = document.createRange(); g.selectNodeContents(document.querySelector(".hero h1 em")); return { sub: document.querySelector(".hero h1").getBoundingClientRect().bottom, near: s.left - right }; }); gap = Math.min(gap, Math.round(e.y0 - v.sub)); near = [Math.min(near[0], Math.round(v.near)), Math.max(near[1], Math.round(v.near))]; }
    check(`${at} hero: at least 18 px of open sky between the headline and his hair`, gap >= 18, `${gap} px`); check(`${at} hero: the arrow ends 8 to 150 px beside him`, near[0] >= 8 && near[1] <= 150, `${near.join(" to ")} px`); }
  { const n = [await overNote(page)]; await sleep(700); n.push(await overNote(page)); check(`${at} hero: 0 px of him, the mug or the shards on the note and its arrow`, n.every((v) => v === 0), `${n.join(", ")} px`); }
  if (extra) await skies(page, at);
  await go(page, "#about", 0, 1500); if (extra) await shot(page, `13-${w}-about`);
  { const c = await covered(page, ".about-right :is(p, h2, strong, b, .muted, a)", 3), r = await page.evaluate(() => Math.round(document.querySelector(".about-act").getBoundingClientRect().bottom)); check(`${at} about: figure covers no text, everything fits one window`, c.n === 0 && r <= h, `${c.n} px of ${c.at}, ends at ${r} / ${h}`); }
  { const v = await page.evaluate(() => { const l = [...document.querySelectorAll(".about-stats .card")], tops = (q) => l.map((e) => Math.round(e.querySelector(q).getBoundingClientRect().top)); return { h: l.map((e) => Math.round(e.getBoundingClientRect().height)), lines: l.map((e) => Math.round(e.querySelector(":scope > span").getBoundingClientRect().height / parseFloat(getComputedStyle(e.querySelector(":scope > span")).lineHeight))), b: tops("b"), s: tops(":scope > span") }; }); check(`${at} about: three cards of one height, with one line each on one baseline`, Math.max(...v.h) - Math.min(...v.h) <= 2 && v.lines.every((n) => n === 1) && new Set(v.b).size === 1 && new Set(v.s).size === 1, JSON.stringify(v)); }
  // On his way from About to the three words he may cross those words, and nothing else. The same holds for the headline that follows them.
  let hit = { n: 0, at: "" };
  for (const k of [0.98, 0.85, 0.72, 0.6, 0.48, 0.3]) { await meet(page, "#depth", k, 450); const c = await covered(page, ".about-right :is(p, h2, strong, b, .muted, a)", 1); if (c.n > hit.n || c.n < 0) hit = { ...c, k }; }
  check(`${at} glide: he passes in front of no word of About`, hit.n === 0, JSON.stringify(hit));
  await go(page, "#depth", 0.4, 1500); await shot(page, extra ? `13-${w}-depth` : "05-depth-stage");
  { const e = await extent(page), v = await page.evaluate(() => { const r = [...document.querySelectorAll("[data-depth-word]")].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return { top: Math.round(r[0].top), bottom: Math.round(r[2].bottom), out: Math.round(Math.max(...r.map((q) => Math.max(-q.left, q.right - innerWidth)))) }; }); check(`${at} depth: words and figure fill the window and stay inside it`, v.out <= 0 && v.top >= 40 && v.bottom <= h + 40 && e.y0 >= 60 && e.y1 <= h && e.y1 - e.y0 > h * 0.6, JSON.stringify({ ...v, ...e })); }
  hit = { n: 0, at: "" };
  for (const k of [1.12, 1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.5]) { await meet(page, "#work", k, 450); const c = await covered(page, ".work-head h2, .work-head button", 1); if (c.n > hit.n || c.n < 0) hit = { ...c, k }; }
  check(`${at} exit: he is gone before he could cover the next headline or its filters`, hit.n === 0, JSON.stringify(hit));
  let head = 1e9, foot = 1e9, tris = 0;
  for (const p of [0.02, 0.5, 0.98]) {
    await go(page, "#work", p, 1200); const e = await extent(page), hud = await box(page, "[data-hud]"), bar = await box(page, ".work-head");
    head = Math.min(head, Math.round(e.y0 - bar.bottom)); foot = Math.min(foot, Math.round(hud.top - e.y1)); tris = Math.max(tris, await page.evaluate(() => window.__studio.triangles));
    if (extra && p === 0.02) await shot(page, `13-${w}-work`);
  }
  check(`${at} work: exhibits clear the heading and the label row`, head >= 8 && foot >= 8, `${head} px above, ${foot} px below`);
  check(`${at} work: only exhibits on the rail, no figure`, tris > 0 && tris < 4000, `${tris} triangles`);
  // The line under the rail adds to the poster instead of repeating it. A screen reader still hears the title.
  { const v = await page.evaluate(() => { const h = document.querySelector("[data-hud]"), t = h.querySelector("[data-hud-title]"); return { read: t.textContent, hidden: !!t.closest(".sr-only"), seen: h.querySelector(".hud-kind").innerText.replace(/\s+/g, " ").trim() }; }); check(`${at} work: the line below the rail does not repeat the poster`, v.hidden && v.read.length > 8 && v.seen.length > 8 && !v.seen.includes(v.read), JSON.stringify(v)); }
  for (const s of ["#work", ".portal", "#honors", "#lab", "#contact"]) { await go(page, s, 0.2, 350); await overflow(page, `${at} ${s}`); if (extra && s === "#contact") { await go(page, s, 1, 900); await shot(page, `13-${w}-footer`); } }
  // One margin for the whole page, and one size for every chapter heading.
  { const v = await page.evaluate(() => { const at = (q) => { const e = document.querySelector(q), s = getComputedStyle(e), r = e.getBoundingClientRect(); return [Math.round(r.left + parseFloat(s.paddingLeft)), Math.round(innerWidth - r.right + parseFloat(s.paddingRight))]; }; return Object.fromEntries(["[data-bar]", ".work-head", ".index", ".moment", ".honors-foot", ".colophon-in"].map((q) => [q, at(q)])); }), all = Object.values(v).flat(); check(`${at} page: header, chapters and footer share one margin of 3 % or more`, Math.max(...all) - Math.min(...all) <= 1 && Math.min(...all) >= w * 0.03, JSON.stringify(v)); }
  { const v = await page.evaluate(() => { const px = (q) => parseFloat(getComputedStyle(document.querySelector(q)).fontSize); return [px(".work-head h2"), px(".lab-copy h2")]; }); check(`${at} page: chapter headings have one size`, v[0] === v[1], v.join(" / ")); }
  // The Lab: his place on the right, the words on the left, and the console below as wide as both.
  await go(page, "#lab", 0, 2200); if (extra) await shot(page, `13-${w}-lab`);
  { const t = await box(page, ".lab-top"), c = await box(page, ".lab-console"), off = [Math.abs(t.left - c.left), Math.abs(t.right - c.right)], k = await covered(page, ".lab-copy :is(h2 .rise-word, p, a), .lab-tabs button span", 3), e = await extent(page), slot = await box(page, "[data-slot=lab]");
    check(`${at} lab: the intro and the console share both edges, the intro clear of the header`, off.every((v) => v <= 2) && t.top >= 72, `${off.join(" / ")}, starts at ${Math.round(t.top)}`);
    check(`${at} lab: he stands beside the words on the console's edge and covers none of them`, k.n === 0 && e.x0 >= slot.left && e.x1 <= slot.right && e.y0 >= 60 && Math.abs(e.y1 - c.top) <= 14, `${k.n} px of ${k.at}, ${JSON.stringify(e)}, console at ${Math.round(c.top)}`);
    check(`${at} lab: the whole console fits one screen below the header`, c.bottom - c.top <= h - 78, `${Math.round(c.bottom - c.top)} / ${h - 72}`); }
  for (const tab of ["genie", "quantum"]) { await page.click(`[data-lab-tab=${tab}]`); await sleep(700); const v = await page.evaluate((tab) => { const s = document.querySelector(`#lab-${tab} .lab-side`).getBoundingClientRect(), stage = document.querySelector(".lab-stage").getBoundingClientRect(), k = [...document.querySelectorAll(`#lab-${tab} .lab-side > *`)].map((e) => e.getBoundingClientRect()); return { above: Math.round(k[0].top - s.top), below: Math.round(s.bottom - k.at(-1).bottom), pane: Math.round(stage.bottom - s.bottom), wide: k.every((r) => r.left >= s.left && r.right <= s.right + 1) }; }, tab); check(`${at} lab: every control of ${tab} stays inside its pane`, v.above >= 6 && v.below >= 6 && v.pane >= -1 && v.wide, JSON.stringify(v)); }
  // Honors is one picture and one screen: heading, photo, all four tabs, story, certificate and the line for everything else.
  await go(page, "#honors", 0, 1500); if (extra) await shot(page, `13-${w}-honors`);
  { const v = await page.evaluate(() => Object.fromEntries(["#honors", ".honors-title", ".moment figure", ".moment-tabs", ".moment-panel.is-on h3", ".moment-panel.is-on .cta", ".honors-bar"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, [Math.round(r.top), Math.round(r.bottom)]]; }))), { "#honors": all, ...parts } = v; check(`${at} honors: one screen, with everything in it`, all[1] - all[0] <= h + 2 && Object.values(parts).every(([a, b]) => a >= 72 && b <= h), JSON.stringify(v)); }
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(1500);
  { const v = await page.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), h2 = document.querySelector(".mono-top h2"), c = r(".colophon-in"); return { gap: Math.round(r(".mono-mid nav").top - r(".mono-top").bottom), tall: Math.round(c.height), inset: [c.left, innerWidth - c.right, innerHeight - c.bottom].map(Math.round), on: document.querySelector(".bar-links [aria-current]")?.dataset.menuLink, lines: Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight)) }; }); check(`${at} footer: a card set in by 12 to 28 px on three sides, a headline of two lines, Contact marked`, v.gap >= 20 && v.tall <= h && v.inset.every((x) => x >= 12 && x <= 29) && Math.max(...v.inset) - Math.min(...v.inset) <= 1 && v.on === "contact" && v.lines === 2, JSON.stringify(v)); }
  await done(at);
};

const jobs = {
  async hero(b) {
    const { page, done } = await open(b);
    check("hero: switcher offers day, sunset, night, each with a 16 px icon", (await page.$$eval("[data-sky-set]", (l) => l.map((e) => `${e.dataset.skySet}:${e.textContent.trim()}:${e.querySelector("svg").getAttribute("width")}`).join())) === "day:Day:16,sunset:Sunset:16,night:Night:16");
    check("hero: his eyes are wide open on arrival", (await page.evaluate(() => window.__studio.eyes)) === 1, await page.evaluate(() => window.__studio.eyes));
    { const g = await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => getComputedStyle(e).backdropFilter !== "none" && e.checkVisibility()).map((e) => e.className)); check("glass: over the hero nothing visible is blurred but the chapters that wait there", g.length <= 1 && g.every((c) => /bar-links/.test(c)), g.join(" | ")); }
    { const v = await page.evaluate(() => ({ cages: document.querySelectorAll(".col-lines, .grid-pin, .rule, .rail-tick").length, boxy: [...new Set([...document.querySelectorAll(".card, .cta, .chip, .btn-line, .icon-btn, .lab-console, .lab-pane, .moment-tabs button, .moment figure, .cert-card, .archive-photos button, .sky-switch, .bar-links, .bar-end, .colophon-in, dialog:not(#lightbox), [data-menu]")].filter((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius) < 12).map((e) => e.className || e.id))] })); check("bento: no cage lines, every card, pill and dialog is round (12 px or more)", v.cages === 0 && v.boxy.length === 0, JSON.stringify(v)); }
    check("hero: no eyebrow, no margin note, no status line, no subtitle, no CV pill", (await page.$$(".hero-eyebrow, .hero-status, .hero .seal, .hero-sub, .hero-quick")).length === 0);
    check("hero: the headline says it in two tones", (await page.evaluate(() => document.querySelector(".hero h1").textContent.replace(/\s+/g, " ").trim())) === "From atoms to code. Engineered to last.");
    const pill = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector(".bar-links")), e = getComputedStyle(document.querySelector(".bar-end")); return { o: +c.opacity, hit: c.pointerEvents, n: [...document.querySelectorAll(".bar-links a")].map((a) => a.dataset.menuLink).join(), bare: /rgba\(0, 0, 0, 0\)|transparent/.test(e.backgroundColor) && e.boxShadow === "none" && e.backdropFilter === "none" }; });
    await sleep(1100); { const v = await pill(); check("header: the chapters stay away over the hero, and Sound and Menu float without a pill", v.o === 0 && v.hit === "none" && v.bare, JSON.stringify(v)); }
    const said = { day: "That’s me, on my second coffee.", sunset: "That’s me, one last build before dusk.", night: "That’s me, still shipping at 144 Hz." };
    const note = () => page.evaluate(() => { const b = document.querySelector("[data-hero-note]"), s = document.querySelector("[data-hero-say]"), c = getComputedStyle(s), l = getComputedStyle(b.querySelector(".note-line")); return { text: s.textContent.trim(), o: +getComputedStyle(b).opacity * +c.opacity, drawn: parseFloat(l.strokeDashoffset) < 0.01, box: c.backgroundColor === "rgba(0, 0, 0, 0)" && c.boxShadow === "none", wide: b.querySelector("svg").getBoundingClientRect().width }; });
    await sleep(900);
    for (const [i, sky] of ["day", "sunset", "night"].entries()) {
      if (i) { await page.click(`[data-sky-set=${sky}]`); await page.mouse.move(700, 100); await sleep(1700); }
      await shot(page, `0${i + 1}-hero-${sky}`);
      const v = await page.evaluate(() => ({ sky: document.documentElement.dataset.sky, nav: getComputedStyle(document.querySelector("[data-bar]")).color, h1: getComputedStyle(document.querySelector(".hero h1")).color, on: document.querySelector("[data-sky-set][aria-pressed=true]").dataset.skySet, theme: document.querySelector("meta[name=theme-color]").content }));
      check(`hero ${sky}: switcher, ink`, v.sky === sky && v.on === sky && v.theme === { day: "#8fb6dd", sunset: "#5e3a48", night: "#07100d" }[sky] && (sky === "day" ? lum(v.nav) < 0.2 && lum(v.h1) < 0.2 : lum(v.nav) > 0.8 && lum(v.h1) > 0.8), JSON.stringify(v));
      check(`hero ${sky}: figure is painted`, (await colours(page, { x: 560, y: 340, width: 340, height: 540 })) > 250);
      { const a = page.evaluate(() => window.__studio.wasm); check(`hero ${sky}: engine runs on Rust/WASM`, (await a) === true); }
      const c = {}; for (const s of [".brand", ".bar-end"]) c[s] = await barContrast(page, s);
      check(`hero ${sky}: header contrast >= 4.5:1 on the bare sky`, Object.values(c).every((x) => x >= 4.5), JSON.stringify(c));
      const t = {}; for (const q of [".hero h1 .rise-word", ".hero h1 em .rise-word", "[data-hero-line]", ".sky-switch button span", ".hero-scroll"]) t[q] = (await textContrast(page, q)).v; console.log(`  hero ${sky} contrast: ${JSON.stringify(t)}`); check(`hero ${sky}: headline, note and footer contrast >= 4.5:1`, Object.values(t).every((x) => x >= 4.5), JSON.stringify(t));
      { const w = await note(); check(`hero ${sky}: the note says "${said[sky]}", with a drawn arrow and no box`, w.text === said[sky] && w.o > 0.98 && w.drawn && w.box && w.wide >= 120, JSON.stringify(w)); }
    }
    // Somebody who tabs through the header finds the chapters even here.
    await page.focus(".brand"); await page.keyboard.press("Tab"); await sleep(700); { const v = await pill(), c = await barContrast(page, ".bar-links"); await shot(page, "03c-hero-focus"); check("header: the keyboard brings the chapters back over the hero", v.o === 1 && c >= 4.5, JSON.stringify([v, c])); } await page.evaluate(() => document.activeElement.blur());
    await meet(page, "#about", 0.5, 1200); { const w = await note(); check("hero: the note is gone halfway to About", w.o === 0, w.o); }
    await go(page, "#about", 0, 900); { const v = await pill(); check("header: five chapters glide in with About, and both pills get their glass", v.o === 1 && v.hit !== "none" && v.n === "about,work,honors,lab,contact" && !v.bare, JSON.stringify(v)); }
    { const bar = () => page.evaluate(() => { const e = document.querySelector("[data-progress]"), r = e.getBoundingClientRect(); return { k: +new DOMMatrix(getComputedStyle(e).transform).a.toFixed(3), y: scrollY / (document.documentElement.scrollHeight - innerHeight), top: r.top, h: r.height }; }); const a = await bar(); await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(700); const z = await bar(); check("header: a 2 px hairline at the very top shows how far down the page this is", a.top === 0 && a.h === 2 && Math.abs(a.k - a.y) < 0.01 && z.k > 0.995, JSON.stringify([a, z])); }
    await go(page, "#top", 0, 900); { const v = await pill(), w = await note(); check("header and note: back at the top everything is as it was", v.o === 0 && w.o > 0.98, JSON.stringify([v.o, w.o])); }
    check("both canvases have pixels", (await paint(page, "[data-backdrop] canvas")) !== 0 && (await paint(page, "[data-foreground] canvas")) !== 0);
    // The heavy photos below the fold are decoded while the visitor still reads the hero.
    await page.waitForFunction(() => [...document.querySelectorAll("[data-predecode]")].every((i) => i.complete && i.naturalWidth), null, { timeout: 6000 }).then(() => check("pre-decode: the four award photos are ready on the hero", true), () => check("pre-decode: the four award photos are ready on the hero", false));
    const s = await page.evaluate(() => window.__studio); console.log(`  hero: ${s.fps} fps, ratio ${s.ratio}, ${s.triangles} triangles, ${s.calls} calls`);
    await done("hero");
  },
  /** The first sky comes from the visitor's own clock, before anything is painted. The address can overrule it, and a click overrules both. */
  async sky(b) {
    // `Date` is moved before the page's own script runs. The class that intro.js sets marks the moment it is done.
    const clock = (hour) => ({ fn: (hour) => { Date.prototype.getHours = () => hour; }, arg: hour }), first = {};
    for (const [hour, want] of [[5, "night"], [6, "day"], [12, "day"], [16, "day"], [17, "sunset"], [18, "sunset"], [19, "night"], [23, "night"], [0, "night"]]) {
      const ctx = await b.newContext(), p = await ctx.newPage(); await p.addInitScript(clock(hour).fn, hour); await p.addInitScript(() => sessionStorage.setItem("portfolio3d_intro", "1"));
      await p.route("**/_astro/*.js", (r) => r.abort()); await p.goto(URL_, { waitUntil: "commit" }); await p.waitForFunction(() => document.documentElement.classList.contains("js")); first[hour] = [await p.evaluate(() => document.documentElement.dataset.sky), want]; await ctx.close();
    }
    check("sky: 6 to 16 h day, 17 to 18 h sunset, 19 to 5 h night, chosen before the main bundle runs", Object.values(first).every(([a, z]) => a === z), JSON.stringify(first));
    const state = (page) => page.evaluate(() => ({ root: document.documentElement.dataset.sky, on: document.querySelector("[data-sky-set][aria-pressed=true]").dataset.skySet, n: document.querySelectorAll("[data-sky-set][aria-pressed=true]").length, theme: document.querySelector("meta[name=theme-color]").content, say: document.querySelector("[data-hero-line]").textContent }));
    { const { page, done } = await open(b, { sky: "", init: clock(21) }); const v = await state(page); check("sky: at nine in the evening the page opens at night, switch, theme colour and note included", v.root === "night" && v.on === "night" && v.n === 1 && v.theme === "#07100d" && /144 Hz/.test(v.say), JSON.stringify(v)); await page.click("[data-sky-set=day]"); await sleep(900); const z = await state(page); check("sky: a click switches it at any time", z.root === "day" && z.on === "day" && z.theme === "#8fb6dd", JSON.stringify(z)); await done("sky by clock"); }
    for (const q of ["day", "sunset", "night"]) { const { page, done } = await open(b, { sky: q, init: clock(q === "night" ? 12 : 23), ready: false }); await page.waitForFunction(() => window.__engine); const v = await state(page); check(`sky: ?sky=${q} beats the clock`, v.root === q && v.on === q, JSON.stringify(v)); await done(`sky ${q}`); }
    { const { page, done } = await open(b, { sky: "", path: "?sky=%3Cimg%20src=x%3E", init: clock(12), ready: false }); await page.waitForFunction(() => window.__engine); const v = await state(page); check("sky: anything else in the address is ignored", v.root === "day" && v.on === "day", JSON.stringify(v)); await done("sky nonsense"); }
  },
  /** What a click on him does, one trick after the other, and what five quick ones set off. */
  async tricks(b) {
    const { page, done } = await open(b, { keep: true, sky: "night" }), him = '[data-slot="hero"]';
    const now = () => page.evaluate(() => { const s = window.__studio, c = s.companion; return { trick: s.trick, n: s.tricks, greets: s.greets, over: +s.overdrive.toFixed(2), brow: +s.brow.toFixed(4), draws: c.draws, most: c.most, say: document.querySelector("[data-hero-line]").textContent, calls: s.calls }; });
    await sleep(900); const calm = await now(), r = await box(page, him), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; await page.mouse.move(x, y, { steps: 3 }); await sleep(900);
    await grabAlpha(page); await page.evaluate(() => (window.__was = window.__alpha));
    const moved = async () => { await grabAlpha(page); return page.evaluate(() => { let n = 0; for (let i = 0; i < window.__alpha.length; i++) n += +((window.__alpha[i] > 128) !== (window.__was[i] > 128)); return n; }); };
    const want = [["wave", "Hey! Thanks for stopping by.", "18a-trick-wave", 620], ["coffee", "Fueling the next deploy.", "18b-trick-coffee", 850], ["spin", "144 Hz, zero dropped frames.", "18c-trick-spin", 640]], seen = [];
    for (const [name, say, file, at] of want) { await page.mouse.down(); await page.mouse.up(); await sleep(at); const v = await now(), n = await moved(); await shot(page, file); seen.push([v.trick === name && v.say === say && n > 900 && v.draws === 1, name, v, n]); await sleep(2700); }
    for (const [ok, name, v, n] of seen) check(`tricks: click ${want.findIndex((w) => w[0] === name) + 1} is ${name}, seen and said`, ok, `${JSON.stringify(v)}, ${n} px of the outline changed`);
    check("tricks: the wave lifts his brows, typing draws them together", seen[0][2].brow > 0.006 && calm.brow < 0, `${calm.brow} -> ${seen[0][2].brow}`);
    { const v = await now(); check("tricks: afterwards the note is back at the sky, and he at his keyboard", v.trick === "" && v.say === "That’s me, still shipping at 144 Hz.", JSON.stringify(v)); }
    // Eight seconds have to pass before a new run of five counts from one.
    await sleep(4500); for (let i = 0; i < 5; i++) { await page.mouse.down(); await page.mouse.up(); await sleep(170); } await sleep(1100); const top = await now(); await shot(page, "18d-quantum-overdrive");
    check("overdrive: the fifth quick click sets it off", top.trick === "overdrive" && top.over > 0.9 && top.say === "Quantum overdrive unlocked!" && top.draws === 1 && top.brow > 0.006, JSON.stringify(top));
    { const c = await textContrast(page, "[data-hero-line]"); check("overdrive: its line reads at 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    await sleep(3400); const after = await now(); check("overdrive: it settles by itself, and nothing was ever drawn twice", after.over < 0.02 && after.trick === "" && after.most === 1 && after.say === "That’s me, still shipping at 144 Hz.", JSON.stringify(after));
    // About: whatever card the pointer reads, he turns to it, and his rim light takes its colour.
    await page.mouse.move(1100, 180); await go(page, "#about", 0, 2600); const look = () => page.evaluate(() => ({ react: window.__studio.react, turned: +window.__studio.attention.toFixed(2), brow: +window.__studio.brow.toFixed(4) })), rest = await look(), cards = [];
    for (const k of [0, 1, 2]) { await page.hover(`[data-card-react="${k}"]`); await sleep(900); cards.push(await look()); if (!k) await shot(page, "18e-card-react"); }
    await page.mouse.move(1100, 180); await sleep(1300); const gone = await look(); check("about: he turns to each card under the pointer, brow raised, and back", rest.react === -1 && cards.every((v, k) => v.react === k && v.turned > 0.9 && v.brow > rest.brow + 0.003) && gone.react === -1 && gone.turned < 0.1, JSON.stringify([rest, ...cards, gone]));
    // The Lab: the sliders and he are one piece.
    await go(page, "#lab", 0, 2200); const lab = () => page.evaluate(() => ({ conduct: +window.__studio.conduct.toFixed(2), place: window.__studio.companion.place, pose: +window.__studio.companion.mix[3].toFixed(2) })), idle = await lab(); await shot(page, "09a-lab-idle");
    for (let i = 0; i < 12; i++) { await page.evaluate((i) => { const r = document.querySelector("[data-q-energy]"); r.value = String(-0.4 + i * 0.06); r.dispatchEvent(new Event("input", { bubbles: true })); }, i); await sleep(70); } const busy = await lab(); await shot(page, "09b-lab-conduct"); await sleep(4200); const quiet = await lab();
    check("lab: moving a slider makes him conduct, and he calms down again", idle.place === "lab" && idle.pose > 0.97 && idle.conduct === 0 && busy.conduct > 0.6 && quiet.conduct < 0.05, JSON.stringify([idle, busy, quiet]));
    await done("tricks");
  },
  async studio(b) {
    const { page, done } = await open(b);
    await go(page, "#about", 0, 1900); await shot(page, "04-about-studio");
    check("studio: --bg-studio is #eae8e2 and nothing glares", (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg-studio").trim())) === "#eae8e2" && (await glare(page)) < 1, `${await glare(page)} % white`);
    { const n = await words(page, "#about"); check("about: at most 60 words", n > 20 && n <= 60, `${n} words`); }
    { const v = await page.evaluate(() => ({ gone: document.querySelectorAll(".prelude, .about-bio, .services, #lab-security, #lab-systems").length, cards: [...document.querySelectorAll(".about-stats .card")].map((c) => [...c.children].filter((e) => e.tagName !== "I").map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(" | ")), chapters: [...document.querySelectorAll("[data-chapter]:not(.index)")].map((e) => e.dataset.chapter).join() })); check("page: eight chapters in their order, three cards in About", v.gone === 0 && v.cards.length === 3 && /^12 \| Quantum & HPC/.test(v.cards[0]) && v.cards[1] === "4× | Cybersecurity | Gov CSIRT · TryHackMe Top 15%" && v.cards[2] === "99 TAs | Teaching & Lead | 158 classes · ~450+ students" && v.chapters === "hero,about,depth,work,portal,honors,lab,contact", JSON.stringify(v)); }
    { const c = await textContrast(page, ".about-right :is(p, .scrub-word, strong, b, .muted, a)"); check("about: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    { const v = await page.evaluate(() => [...document.querySelectorAll("#about .about-statement em")].map((e) => e.textContent.trim())); check("about: gold for the three fields and nothing else", v.join(" / ") === "quantum devices, / real-world vulnerabilities, / Linux & AI systems.", v.join(" / ")); }
    check("about: matte stone studio, dark ink", (await column(page, 1434)).slice(120).every((p) => [234, 232, 226].every((v, k) => Math.abs(p[k] - v) < 12)) && lum(await page.evaluate(() => getComputedStyle(document.querySelector("[data-bar]")).color)) < 0.2);
    await go(page, "#about", 1, 1700); await shot(page, "04b-about-end");
    await go(page, "#work", 0.5, 1700); await shot(page, "06-work-orbit");
    await go(page, "#work", 0.02, 1700); await shot(page, "06a-work-start");
    check("work: four short filters and not a word of instructions", (await page.$$eval("[data-lens]", (l) => l.map((e) => e.textContent.trim()).join())) === "All (9),Physics,Security,Systems" && (await page.$$("[data-lens-note], .hud-hint, .snap-hint, .work p.muted")).length === 0 && !/drag|swipe|click|tap/i.test(await page.evaluate(() => document.querySelector("#work").innerText)));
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
    await page.click('[data-lens="security"]'); await sleep(1200); await page.click("[data-rail-prev]"); await sleep(300); await page.click("[data-rail-next]"); await page.click("[data-rail-next]"); await page.click("[data-rail-next]"); await sleep(1800); await shot(page, "06b-urbanpulse-poster"); await page.click('[data-lens="all"]'); await sleep(600);
    await page.evaluate(() => (location.hash = "#case-urbanpulse")); await sleep(1300); await shot(page, "06c-urbanpulse-case");
    { const f = await page.evaluate(async () => { const l = [...document.querySelectorAll("#case-urbanpulse [data-zoom]")]; await Promise.all(l.map((b) => { const i = b.querySelector("img"); if (i) i.loading = "eager"; return i?.decode(); })); return l.map((b) => [b.dataset.src?.split("/").pop(), b.querySelector("img")?.naturalWidth ?? 0, /Demo data|team/.test(b.dataset.caption)]); }); check("UrbanPulse: three app screens and the team photo, screens marked as demo data", f.map((x) => x[0]).join() === "overview.webp,ops.webp,cctv.webp,gemastik-18.webp" && f.every((x) => x[1] >= 800 && x[2]), JSON.stringify(f)); }
    await page.evaluate(() => document.querySelector("#case-urbanpulse .sheet-figs").scrollIntoView({ block: "start" })); await sleep(500); await shot(page, "06d-urbanpulse-figures"); await page.click("#case-urbanpulse .sheet-figs [data-zoom]"); await sleep(700);
    check("UrbanPulse: its figures open in the lightbox", (await page.textContent("[data-lb-count]")) === "2 / 4"); await page.keyboard.press("Escape"); await sleep(250); await page.keyboard.press("Escape"); await sleep(300);
    for (const [id, n, first] of [["physics", 5, "01"], ["systems", 3, "02"], ["security", 3, "04"]]) { await page.click(`[data-lens="${id}"]`); await sleep(1500); const fit = await page.$$eval('[data-row][data-fit="yes"]', (l) => l.length), cv = await page.evaluate(() => document.querySelector("#cv-modal input:checked").value); check(`lens ${id}: address, order, ${n} projects and the CV that goes with them`, page.url().includes(`lens=${id}`) && (await hud()).startsWith(first) && fit === n && cv === (id === "security" ? "security" : "data"), `${page.url()} ${await hud()} ${fit} ${cv}`); if (id === "security") await shot(page, "06c-work-lens"); }
    await page.click('[data-lens="all"]');
    await go(page, "[data-index-toggle]", 0, 300); await page.evaluate(() => scrollBy({ top: -110, behavior: "instant" })); await sleep(400); await page.click("[data-index-toggle]"); await sleep(1100);
    { const r = await box(page, "[data-index-toggle]"); check("index: one centred pill right below the stage", Math.abs((r.left + r.right) / 2 - 720) < 8 && r.right - r.left < 320, JSON.stringify(r)); }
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
    check("portal: two words, one line, nothing else", await page.evaluate(() => { const t = document.querySelector(".portal"); return t.querySelector("h2").textContent.trim() === "Step inside" && t.querySelector(".portal-hint").textContent.replace(/\s+/g, " ").trim() === "My daily 144 Hz Linux workspace" && t.querySelector("figcaption").textContent.replace(/\s+/g, " ").trim() === "Hyprland · GLSL · 144 Hz"; }));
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
    { const v = await page.evaluate(() => ({ badges: [...document.querySelectorAll(".cert-badge")].map((e) => e.textContent.trim()).filter((t) => /HKI/.test(t)), scope: [...document.querySelectorAll(".moment-panel dl > div:first-child dd")].map((e) => e.textContent) })); check("honors: HKI is named as IP on both certificates", v.badges.length === 2 && v.badges.every((t) => t === "IP · HKI"), v.badges.join(", ")); check("honors: PIMNAS and GEMASTIK say that they are national", v.scope[0] === "National · 525+ teams, 118 universities" && v.scope[2] === "National Smart City · Top 20 of 210 teams", v.scope.join(" / ")); }
    { const n = await words(page, "#honors"); check("honors: at most 90 words", n > 30 && n <= 90, `${n} words`); }
    check("honors: heading, one stage and one line, no wall of certificates or photos", await page.evaluate(() => { const h = document.querySelector("#honors"); return h.querySelectorAll(".cert-card, [data-proof], .flagship").length === 0 && h.querySelector(".honors-bar p").textContent.replace(/\s+/g, " ").trim() === "13 verified certificates · 2× IP copyright · 99 TAs led across 158 classes" && /^Explore full archive & photos/.test(h.querySelector(".honors-bar a").textContent.trim()); }));
    { const c = await textContrast(page, "#honors :is(h2 .rise-word, h3, dt, dd, .moment-date, .moment-story, .moment-tabs strong, .cta span:first-child, .honors-bar p, .honors-bar b, .honors-bar a)"); check("honors: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    await page.click(".moment-panel.is-on .cta"); await sleep(900); await shot(page, "08f-lightbox"); check("lightbox opens on the certificate", !!(await page.$("#lightbox[open]"))); await page.keyboard.press("Escape"); await sleep(300);
    check("CSIRT stays unlinked", await page.evaluate(() => !document.body.innerHTML.includes("PLACEHOLDER") && ![...document.querySelectorAll("#archive a, #honors a, #about a")].some((a) => /CSIRT/.test(a.textContent))));
    await done("honors");
  },
  async lab(b) {
    const { page, done } = await open(b);
    await meet(page, "#lab", 0.5, 1500); await shot(page, "09-honors-to-lab");
    await go(page, "#lab", 0, 1500); await shot(page, "09c-lab-quantum"); check("lab: nothing glares", (await glare(page)) < 1, `${await glare(page)} % white`);
    check("lab: exactly two exhibits", (await page.$$eval("[data-lab-tab]", (l) => l.map((e) => e.dataset.labTab).join())) === "quantum,genie" && (await page.$$("#lab [data-lab-panel]")).length === 2 && !(await page.$("#lab :is([data-proc-tab], .flow)")));
    { const c = await textContrast(page, "#lab :is(h2 .rise-word, h3, p, dt, dd, button, .lab-label, label > span)"); check("lab: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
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
    { const v = await page.evaluate(() => { const e = document.querySelector(".colophon-in"), c = getComputedStyle(e); return { bg: c.backgroundColor, line: c.borderTopWidth, r: c.borderTopLeftRadius, below: getComputedStyle(document.querySelector(".colophon")).backgroundColor }; }); check("footer: a round obsidian card with a hairline, and the aurora free to show around it", v.bg === "rgb(6, 9, 8)" && v.line === "1px" && v.r === "32px" && v.below === "rgba(0, 0, 0, 0)", JSON.stringify(v)); }
    { const c = await column(page, 4, 8), e = await column(page, 1424, 8), glow = [...c, ...e].filter((p) => p[1] > 34 && p[1] > p[2]).length, blue = Math.max(...[...c, ...e].map((p) => p[2] - Math.max(p[0], p[1]))); check("footer: emerald light on both sides of it, and no other sky", glow > 60 && blue < 10, `${glow} rows glow, blue ${blue.toFixed(1)}`); }
    { const v = await page.evaluate(() => { const t = (q) => document.querySelector(q).textContent.replace(/\s+/g, " ").trim(); return { kicker: t(".mono-top .label"), h2: t(".mono-top h2"), scope: t(".mono-scope"), word: document.querySelector(".mono-mark").dataset.word, seal: !!document.querySelector(".colophon .seal"), services: t(".mono-services"), pages: [...document.querySelectorAll('.colophon nav[aria-label="Pages"] a')].map((a) => a.querySelector(".sr-only").textContent).join(), social: document.querySelectorAll('.colophon nav[aria-label="Social"] a').length, on: document.querySelector(".bar-links [aria-current]")?.dataset.menuLink, at: getComputedStyle(document.querySelector(".bar-links")).getPropertyValue("--at").trim() }; });
      check("footer: kicker, headline, scope, Hello. and the seal", v.kicker === "Still scrolling? Good sign." && v.h2 === "Got a role or project in mind?" && v.scope === "Open to 2027 roles (Japan / Remote) & freelance builds." && v.word === "Hello." && v.seal, JSON.stringify(v));
      check("footer: five pages, four profiles, the services link, and Contact marked in the header", v.pages === "Home,About,Work,Honors,Lab" && v.social === 4 && v.services === "Freelance services" && v.on === "contact" && v.at === "4", JSON.stringify(v)); }
    { const c = await textContrast(page, ".colophon :is(.label, h2 .rise-word, .mono-scope, .mono-email a, .copy-ask, .mono-services, h3, li a, p, time)"); check("footer: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    { const m = await mailPair(page, ".mono-email"); check("footer: a real mail link, and a Copy button beside it that copies", m.ok, m.info); }
    await done("lab");
  },
  /** Everything the page itself leaves out has to be here: the story, all thirteen certificates, the record, every role with its photos, the three packages, both processes. */
  async archive(b) {
    const { page, done } = await open(b), shown = () => page.$$eval("#archive [data-cert]:not([hidden])", (e) => e.filter((x) => x.getBoundingClientRect().height > 40).length), isOpen = () => page.evaluate(() => document.querySelector("#archive").open);
    const near = async (sel) => { await go(page, sel, 0, 100); await page.evaluate(() => scrollBy({ top: -500, behavior: "instant" })); await sleep(1200); }, part = () => page.evaluate(() => { const top = document.querySelector("[data-archive-scroll]").getBoundingClientRect().top; return [...document.querySelectorAll("[data-archive-part]")].filter((p) => p.getBoundingClientRect().top - top < 160).at(-1)?.dataset.archivePart; });
    await near("#about [data-archive-open=story]"); const y0 = await page.evaluate(() => scrollY); await press(page, "#about [data-archive-open=story]"); await sleep(900); await shot(page, "20a-archive-story");
    check("archive: About opens it at bio and education", (await isOpen()) && (await part()) === "story", await part());
    { const t = await page.evaluate(() => document.querySelector("#archive").textContent); const miss = ["Institut Teknologi Sepuluh Nopember", "3.48 / 4.00", "126", "Key coursework", "PIMNAS", "ISoPA", "CSIRT", "99 TAs", "158 classes", "~450+"].filter((w) => !t.includes(w)); check("archive: education, awards and leadership figures are all there", miss.length === 0, miss.join(", ")); }
    check("archive: five leadership roles", (await page.$$("#archive [data-roles] li")).length === 5);
    await page.mouse.move(720, 500); await page.mouse.wheel(0, 500); await sleep(500); check("archive: the wheel scrolls it and not the page behind", (await page.evaluate(() => document.querySelector("[data-archive-scroll]").scrollTop)) > 200 && (await page.evaluate(() => scrollY)) === y0);
    for (const p of ["record", "roles", "services", "vault"]) { await page.click(`[data-archive-go=${p}]`); await sleep(1100); await shot(page, `20-archive-${p}`); }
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
    await page.click("[data-menu-toggle]"); await sleep(600); await page.click("[data-menu] [data-archive-open=story]"); await sleep(700); check("archive: the menu opens it and steps aside", (await isOpen()) && (await page.evaluate(() => document.querySelector("[data-menu]").hidden)));
    await page.keyboard.press("Control+k"); await sleep(500); check("archive: the palette replaces it", !(await isOpen()) && !!(await page.$("#palette[open]"))); await page.keyboard.type("certificates"); await sleep(250); await page.keyboard.press("Enter"); await sleep(900);
    check("archive: and the palette opens it at the certificates", (await isOpen()) && (await part()) === "vault", await part()); await page.keyboard.press("Escape"); await sleep(300);
    // The four photographs of his teaching, and the freelance packages, live here as well.
    await page.click("[data-menu-toggle]"); await sleep(600); await page.click("[data-menu] [data-archive-open=services]"); await sleep(1000); await shot(page, "20g-archive-services");
    { const v = await page.evaluate(() => { const s = document.querySelector("[data-archive-part=services]"); return { text: s.textContent, cards: s.querySelectorAll(".services-grid a").length, pictures: s.querySelectorAll("img, video").length, links: [...new Set([...document.querySelectorAll('a[href*="contra.com"]')].map((a) => a.href))].length, git: !!document.querySelector('a[href="https://github.com/Mad-Syn"]'), safe: [...s.querySelectorAll("a")].every((a) => a.target === "_blank" && /noopener/.test(a.rel)), row: [...s.querySelectorAll(".services-grid a")].every((a) => { const p = a.querySelector("b").getBoundingClientRect(), g = a.querySelector(".services-go").getBoundingClientRect(); return g.left - p.right >= 8 && Math.abs(p.top + p.bottom - g.top - g.bottom) <= 6; }) }; });
      check("services: the menu opens them in the archive", (await isOpen()) && (await part()) === "services", await part());
      check("services: three packages with price and days, price and button on one line", v.cards === 3 && v.pictures === 0 && v.safe && v.row && ["$150", "$250", "$300", "3 days", "4 days", "5 days"].every((t) => v.text.includes(t)), JSON.stringify({ ...v, text: "" })); check("links: four Contra addresses and the GitHub profile", v.links === 4 && v.git, JSON.stringify([v.links, v.git]));
      const c = await textContrast(page, "[data-archive-part=services] :is(h3, .services-tag, .muted, strong, b, .btn-line)"); check("services: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    await page.click("[data-archive-go=roles]"); await sleep(1100); { await page.evaluate(() => Promise.all([...document.querySelectorAll("[data-proof] img")].map((i) => { i.loading = "eager"; return i.decode(); }))); const p = await page.$$eval("[data-proof] li img", (l) => l.map((i) => [i.naturalWidth, Math.round((i.clientWidth / i.clientHeight) * 100) / 100, i.alt.length > 20])); check("leadership: four 4:3 photos with descriptions", p.length === 4 && p.every(([w, r, a]) => w >= 640 && Math.abs(r - 1.33) < 0.02 && a), JSON.stringify(p)); }
    await page.click("[data-proof] li:nth-child(3) button"); await sleep(700); { const z = await page.evaluate(() => ({ n: document.querySelector("[data-lb-count]").textContent, wide: document.querySelector("[data-lb-view] img")?.naturalWidth ?? 0 })); await page.keyboard.press("Escape"); await sleep(300); check("leadership: photos open in the lightbox", z.n === "3 / 4" && z.wide >= 900 && (await isOpen()), JSON.stringify(z)); } await page.keyboard.press("Escape"); await sleep(400);
    await page.keyboard.press("Control+k"); await sleep(400); await page.keyboard.type("freelance"); await sleep(250); await page.keyboard.press("Enter"); await sleep(900); check("services: the palette finds them", (await isOpen()) && (await part()) === "services", await part()); await page.keyboard.press("Escape"); await sleep(300);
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
    { const r = await box(page, "[data-menu]"), v = await page.evaluate(() => { const c = getComputedStyle(document.querySelector("[data-menu]")), l = [...document.querySelectorAll("[data-menu] [data-menu-link]")]; return { glass: c.backdropFilter, round: c.borderTopLeftRadius, bg: c.backgroundColor, links: l.map((a) => a.textContent.trim()).join(), big: parseFloat(getComputedStyle(l[0]).fontSize), struck: l.map((a) => { const s = getComputedStyle(a.querySelector("span"), "::after"); return [a.hasAttribute("aria-current"), +new DOMMatrix(s.transform).a.toFixed(2)]; }), acts: [...document.querySelectorAll(".drawer-actions > *")].map((e) => e.textContent.replace(/\s+/g, " ").trim()).join(" | "), clock: document.querySelector("[data-menu] [data-clock=wib]").textContent }; });
      check("drawer: a floating pane of glass at the right with 14 px of air", Math.round(r.top) === 14 && Math.round(r.bottom) === 886 && Math.round(r.right) === (await page.evaluate(() => document.documentElement.clientWidth)) - 14 && Math.round(r.right - r.left) <= 444 && v.glass === "blur(22px)" && v.round === "30px" && v.bg === "rgba(10, 16, 14, 0.88)", JSON.stringify([r, v.glass, v.round, v.bg]));
      check("drawer: large links, a line through the current chapter and through no other", v.links === "About,Work,Honors,Lab,Contact" && v.big >= 40 && v.struck.filter(([on]) => on).length === 1 && v.struck.every(([on, k]) => (on ? k === 1 : k === 0)), JSON.stringify(v.struck));
      check("drawer: CV, archive, services, palette, and the time in Surabaya", v.acts === "Download CV (3 Tracks) | Full archive & credentials | Freelance services | Command palette Ctrl+K" && /^\d\d:\d\d:\d\d$/.test(v.clock), `${v.acts} ${v.clock}`); await page.addStyleTag({ content: ".drawer-links span::after { visibility: hidden }" }); const c = await textContrast(page, "[data-menu] :is(a > span, .drawer-actions > *, .drawer-email a, .copy-ask, .drawer-top p, li a)"); check("drawer: contrast >= 4.5:1", c.v >= 4.5, JSON.stringify(c)); }
    { const m = await mailPair(page, ".drawer-email"); check("drawer: a real mail link, and a Copy button beside it that copies", m.ok, m.info); }
    await page.evaluate(() => (location.hash = "#case-wayland-desktop")); await sleep(1100); const s1 = await state(); await shot(page, "11b-case");
    { const r = await box(page, "#case-wayland-desktop"); check("case: in the middle of the window", Math.abs(r.left - (1440 - r.right)) <= 4 && Math.abs(r.top - (900 - r.bottom)) <= 4 && r.right - r.left >= 1000, JSON.stringify(r)); }
    check("overlays: opening a case closes the drawer", s0.menu && !s0.sheet && !s1.menu && s1.sheet === "case-wayland-desktop", JSON.stringify([s0, s1]));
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
    const ratios = {}, shown = []; for (const [s, p] of [["#about", 0], ["#about", 1], ["#depth", 0.3], ["#work", 0.02], ["#honors", 0], [".moment", 0.3], ["#lab", 0], [".lab-console", 0], ["#contact", 1]]) { await go(page, s, p, 600); ratios[`${s} ${p}`] = Math.min(await barContrast(page, ".bar-end"), await barContrast(page, ".bar-links")); shown.push(await page.evaluate(() => +getComputedStyle(document.querySelector(".bar-links")).opacity)); }
    check("header: the five chapters are there from About to the footer", shown.every((v) => v === 1), shown.join());
    check("header: contrast >= 7:1 in every chapter", Object.values(ratios).every((v) => v >= 7), JSON.stringify(ratios));
    // The thesis leads to its own simulation. The other tab is open before, so arriving at the right one proves something.
    for (const [id, tab, other] of [["mos2-thesis", "quantum", "genie"], ["wayland-desktop", "genie", "quantum"]]) {
      await go(page, "#lab", 0, 500); await page.click(`[data-lab-tab=${other}]`); await go(page, "#work", 0.02, 700); await page.evaluate((id) => (location.hash = `#case-${id}`), id); await sleep(900);
      const link = page.locator(`#case-${id} [data-lab-open=${tab}]`); await link.scrollIntoViewIfNeeded(); await sleep(300); if (tab === "quantum") await shot(page, "11f-case-to-lab");
      const text = (await link.innerText()).replace(/\s+/g, " "); await link.click(); await page.waitForFunction(() => Math.abs(document.querySelector("#lab").getBoundingClientRect().top) < 4, null, { timeout: 6000 }).catch(() => {}); await sleep(500);
      const v = await page.evaluate(() => ({ sheet: !!document.querySelector("[data-sheet][open]"), top: Math.round(document.querySelector("#lab").getBoundingClientRect().top), tab: document.querySelector("[data-lab-tab][aria-selected=true]").dataset.labTab, panel: document.querySelector("[data-lab-panel][data-on]").dataset.labPanel, inert: document.querySelector("main").inert })); if (tab === "quantum") await shot(page, "11g-lab-from-case");
      check(`bridge: the case ${id} closes and leads to the ${tab} tab of the lab`, !v.sheet && Math.abs(v.top) < 4 && v.tab === tab && v.panel === tab && !v.inert && /Runs live on this page/.test(text), JSON.stringify({ ...v, text }));
    }
    // No hidden shortcuts: a letter, a digit or the space bar on the page starts nothing.
    { await go(page, "#top", 0, 700); const before = await page.evaluate(() => [window.__studio.tricks, document.documentElement.dataset.sky, document.querySelectorAll("dialog[open]").length]); await page.evaluate(() => document.activeElement?.blur()); for (const k of ["1", "2", "3", "w", "s", "m"]) { await page.keyboard.press(k); await sleep(60); } await sleep(300); const now = await page.evaluate(() => [window.__studio.tricks, document.documentElement.dataset.sky, document.querySelectorAll("dialog[open]").length]); check("keys: no single-key shortcut anywhere", JSON.stringify(before) === JSON.stringify(now), `${before} -> ${now}`); }
    await done("chrome");
  },
  /** The words are his own and few, the type is the brief's two families, the cursor is the system's. */
  async identity(b) {
    const { page, done } = await open(b); await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager"))); await sleep(1500);
    const bad = await page.evaluate(() => [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.src)); check("images: all decoded", bad.length === 0, bad.slice(0, 3).join(" "));
    const v = await page.evaluate(() => {
      const all = [...document.querySelectorAll("*")], css = all.map((e) => [e, getComputedStyle(e)]), name = (l) => [...new Set(l.map(([e]) => `${e.tagName}.${e.className?.baseVal ?? e.className}`))].slice(0, 5).join(" ");
      return { text: document.documentElement.innerHTML, none: name(css.filter(([, s]) => s.cursor === "none")), fonts: [...new Set(css.map(([, s]) => s.fontFamily.split(",")[0].replace(/"/g, "")))], loaded: [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")))], italic: name(css.filter(([e, s]) => s.fontStyle !== "normal" && e.textContent.trim())), caps: name(css.filter(([, s]) => s.textTransform === "uppercase")), ids: ["top", "about", "depth", "work", "honors", "lab", "contact"].filter((i) => !document.getElementById(i)) };
    });
    const files = (d, only) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`, only) : only.test(e.name) ? [`${d}/${e.name}`] : []));
    const words = ["third coffee", "Where Physics Meets Code", "Got A Project", "Sagar", "stone hands"], hit = words.filter((w) => v.text.toLowerCase().includes(w.toLowerCase()));
    check("anti-clone: none of the borrowed copy in the DOM", hit.length === 0, hit.join(", "));
    check("cursor: the system cursor is never hidden", v.none === "", v.none);
    const two = ["Plus Jakarta Sans Variable", "JetBrains Mono Variable"];
    check("type: Plus Jakarta Sans and JetBrains Mono only", v.fonts.every((f) => two.includes(f)) && v.loaded.length === 2 && v.loaded.every((f) => two.includes(f)), `${v.fonts.join(", ")}; loaded ${v.loaded.join(", ")}`);
    check("type: no italics and no text forced into capitals", v.italic === "" && v.caps === "", `${v.italic} / ${v.caps}`);
    { const n = await allWords(page); console.log(`  words on the page: ${JSON.stringify(n)}`); const { header, contact, ...rest } = n.per, copy = Object.values(rest).reduce((a, b) => a + b, 0); check("words: at most 450 on the whole page, dialogs left out, about 420 or fewer of them editorial", n.all > 150 && n.all <= 450 && copy <= 420, JSON.stringify({ ...n, copy })); }
    // His face is the figure's. No portrait photo, on the page or among the files.
    { const all = files(ROOT, /./), v = await page.evaluate(() => ({ about: document.querySelectorAll("#about img").length, src: [...document.querySelectorAll("img, source, [data-src]")].map((e) => `${e.src ?? ""}${e.srcset ?? ""}${e.dataset.src ?? ""}`).filter((t) => /portrait|avatar-badge|muhammad\.webp/.test(t)).length })); check("identity: no solo portrait anywhere, not even as a file", v.about === 0 && v.src === 0 && !/avatar-badge|muhammad\.webp/.test(v.text ?? "") && !all.some((f) => /portrait|avatar-badge|muhammad\.webp/.test(f)), JSON.stringify(v)); }
    { const t = await page.evaluate(() => { const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT), out = []; for (let n; (n = w.nextNode()); ) out.push(n.data); for (const e of document.querySelectorAll("*")) for (const a of e.attributes) if (!/^(src|srcset|href|data-src|style)$/.test(a.name)) out.push(a.value); return out.join("\n"); }), old = files(ROOT, /\.(html|js|css|json|txt|svg)$/).map((f) => [f, oldName(readFileSync(f, "utf8"))]).filter(([, n]) => n); check("identity: the desktop's old name is nowhere, in no text, no attribute and no built file", oldName(t) === 0 && old.length === 0, JSON.stringify(old)); }
    { const v = await page.evaluate(() => { const s = document.querySelector("#case-wayland-desktop"); return { h: s.querySelector("h3").textContent.replace(/\s+/g, " ").trim(), map: s.querySelector(".viz").textContent.replace(/\s+/g, " "), genie: document.querySelector("[data-genie-ms][aria-pressed=true]").textContent }; }); check("identity: project 02, its module map and the Genie preset carry their plain names", v.h === "144 Hz GPU Wayland Desktop" && /window-genie/.test(v.map) && /status-panels/.test(v.map) && /^Default/.test(v.genie), JSON.stringify(v)); }
    check("anchors: all seven exist", v.ids.length === 0, v.ids.join());
    const units = await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; for (let t; (t = w.nextNode()); ) if (/\u00b5S|\u03bcS|MoS|\d[ \u00a0](Hz|KB|eV|nm)\b/.test(t.data) && getComputedStyle(t.parentElement).textTransform === "uppercase") out.push(t.data.trim().slice(0, 40)); return out; });
    check("type: formulas and units keep their case", units.length === 0, units.slice(0, 6).join(" | "));
    const built = files(ROOT, /\.(html|css|js)$/).map((f) => [f, readFileSync(f, "utf8")]), left = built.flatMap(([f, t]) => [...words, "cursor:none", "cursor: none", "Space Grotesk", "Space Mono", "Cormorant"].filter((w) => t.includes(w)).map((w) => `${w} in ${f}`));
    check("anti-clone: none of it in the built files either, nor the three old typefaces", built.length > 3 && left.length === 0, left.slice(0, 4).join(", "));
    const html = await page.content();
    check("privacy: no phone number in the HTML", !/(\+62|(?<![\d.])08)\d[\d\s-]{7,}/.test(html)); check("seo: og:image", /og-card\.png/.test(html));
    { const alt = await page.evaluate(() => ["og:image:alt", "twitter:image:alt"].map((k) => document.querySelector(`meta[property="${k}"], meta[name="${k}"]`).content)); check("seo: the card's description names what is on it", alt[0] === alt[1] && /3D figure of Muhammad in his HIMASIKA ITS jacket/.test(alt[0]) && /clouds/.test(alt[0]) && /laptop/.test(alt[0]) && !/portrait/i.test(alt[0]), alt[0]); }
    await done("identity");
    const lens = await open(b, { path: "?lens=security#work" }); await sleep(1200);
    check("lens: ?lens=security deep link", (await lens.page.textContent("[data-hud-index]")).startsWith("04") && (await lens.page.getAttribute("[data-lens=security]", "aria-pressed")) === "true"); await lens.done("lens link");
  },
  /** The living figure: his four poses where they belong, and what he does when somebody says hi. */
  async figure(b) {
    const { page, done } = await open(b, { keep: true });
    const mix = () => page.evaluate(() => { const s = window.__studio.companion; return { live: s.draws === 1 && s.most === 1, place: s.place, mix: [...s.mix].map((v) => +v.toFixed(2)) }; }), greets = () => page.evaluate(() => window.__studio.greets), tricks = () => page.evaluate(() => window.__studio.tricks);
    /** Solid 3D pixels inside a slot, as a share of it. */
    const inked = async (sel) => { await grabAlpha(page); return page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); let n = 0, all = 0; for (let y = Math.max(0, r.top | 0); y < Math.min(innerHeight, r.bottom); y += 2) for (let x = Math.max(0, r.left | 0); x < Math.min(innerWidth, r.right); x += 2) { all++; if (window.__alpha[y * innerWidth + x] > 200) n++; } return +(n / Math.max(1, all)).toFixed(3); }, sel); };
    const names = ["SeatTyping", "StandWave", "ZeroGFloat", "ConductRing"], places = [["hero", "#top", 0, "journey"], ["about", "#about", 0, "journey"], ["depth", "#depth", 0.3, "journey"], ["lab", "#lab", 0, "lab"]];
    check("about: he has not greeted anybody yet", (await greets()) === 0);
    for (const [k, [place, sel, share, where]] of places.entries()) {
      const seen = await greets();
      await go(page, sel, share, 60);
      if (place === "about") { await sleep(1200); const n = await greets(); await go(page, "#top", 0, 500); await go(page, sel, 0, 2600); const m = await greets(); check("about: waves hello by himself on arrival, and only the first time", n === seen + 1 && m === n, `${seen} before, ${n} on arrival, ${m} after coming back`); } else await sleep(2200);
      const v = await mix(), full = await inked(`[data-slot=${place}]`);
      check(`figure: ${names[k]} in ${place}, drawn once`, v.live && v.place === where && v.mix[k] > 0.97 && full > 0.05, `${JSON.stringify(v)}, covers ${full}`); await shot(page, `18-pose-${place}`);
      // Every place he stands in answers a click, and he moves while he does.
      const r = await box(page, `[data-slot=${place}]`), x = (r.left + r.right) / 2, y = (Math.max(80, r.top) + Math.min(880, r.bottom)) / 2, before = await tricks();
      await page.mouse.move(x, y, { steps: 3 }); await sleep(700); await grabAlpha(page); await page.evaluate(() => (window.__was = window.__alpha));
      await page.mouse.down(); await page.mouse.up(); await sleep(650); await grabAlpha(page);
      const moved = await page.evaluate(() => { let n = 0; for (let i = 0; i < window.__alpha.length; i++) n += +((window.__alpha[i] > 128) !== (window.__was[i] > 128)); return n; });
      check(`figure: a click in ${place} gets an answer`, (await tricks()) === before + 1 && moved > 500, `${moved} px of his outline changed`); await sleep(1700);
    }
    await go(page, "#about", 0, 700);
    { const v = await page.evaluate(() => { const e = document.querySelector("[data-about-badge]"); return { text: e.textContent.replace(/\s+/g, " ").trim(), seal: !!e.querySelector(".seal"), img: document.querySelectorAll("#about img").length }; }); check("about: a status line with a live dot, and no photo of a face", v.text === "ITS Surabaya · Open to 2027 roles" && v.seal && v.img === 0, JSON.stringify(v)); }
    const stage = await box(page, ".about-stage"), story = await box(page, ".about-right"); check("about: the stage has the left side to itself", stage.right <= story.left + 1 && stage.right - stage.left > 480, `${Math.round(stage.right - stage.left)} px wide`);
    await page.focus('[data-slot="about"]'); const n = await tricks(); await page.keyboard.press("Enter"); await sleep(150); check("about: Enter on the stage says hi as well", (await tricks()) === n + 1);
    await done("figure");
  },
  /** One companion walks from the hero to About, drifts in front of the three words and leaves before the exhibits. He is drawn at most once a frame, no border cuts him and nothing jumps. */
  async companion(b) {
    const { page, done } = await open(b, { keep: true }), at = () => page.evaluate(() => { const c = window.__studio.companion; return { place: c.place, draws: c.draws, most: c.most, x: c.pose.x, y: c.pose.y, k: c.pose.scale, a: c.toAbout, d: c.toDepth, w: c.toWork, mix: [...c.mix].map((v) => +v.toFixed(2)) }; });
    /** Rows he fills, and how much of him lies on the two rows either side of a chapter's border. */
    const outline = async (sel) => { await grabAlpha(page); return page.evaluate((sel) => { const a = window.__alpha, W = innerWidth, H = innerHeight, row = (y) => { let n = 0; for (let x = 0; x < W; x++) n += +(a[y * W + x] > 200); return n; }; const line = Math.round(document.querySelector(sel).getBoundingClientRect().top); let y0 = H, y1 = -1; for (let y = 0; y < H; y++) if (row(y)) { if (y < y0) y0 = y; y1 = y; } return { line, above: row(Math.max(0, line - 5)), below: row(Math.min(H - 1, line + 5)), y0, y1 }; }, sel); };
    await sleep(900);
    await meet(page, "#about", 0.5, 1600); await shot(page, "01b-hero-to-about");
    { const s = await at(), o = await outline("#about"); check("companion: halfway from the hero to About he is one figure, drawn once", s.place === "journey" && s.draws === 1 && s.most === 1 && s.a > 0.2 && s.a < 0.95, JSON.stringify(s)); check("companion: the border of the hero does not cut him", o.above > 60 && o.below > 60 && o.y1 - o.y0 > 480, JSON.stringify(o)); }
    await go(page, "#about", 0, 1600); { const s = await at(); check("companion: in About he is one figure, drawn once, and stands", s.place === "journey" && s.draws === 1 && s.most === 1 && s.a === 1 && s.d === 0 && s.mix[1] > 0.97, JSON.stringify(s)); }
    await meet(page, "#depth", 0.55, 1600); await shot(page, "04c-about-to-depth");
    { const s = await at(), o = await outline("#depth"); check("companion: halfway to the three words he is one figure, drawn once, off the floor", s.place === "journey" && s.draws === 1 && s.most === 1 && s.d > 0.2 && s.d < 0.95 && s.mix[2] > 0.2, JSON.stringify(s)); check("companion: the border of About does not cut him", o.above > 60 && o.below > 60 && o.y1 - o.y0 > 480, JSON.stringify(o)); }
    await go(page, "#depth", 0.3, 1600); { const s = await at(), v = await page.evaluate(() => ({ words: document.querySelector("#depth").innerText.trim().split(/\s+/).join(" "), p: document.querySelectorAll("#depth :is(p, .card, a, button, img, li)").length, over: +getComputedStyle(document.querySelector("[data-foreground]")).zIndex > +getComputedStyle(document.querySelector("main")).zIndex })); check("companion: he hangs weightless in front of three words, and there is nothing else", s.d === 1 && s.mix[2] > 0.97 && s.draws === 1 && v.words === "Quantum. Security. Systems." && v.p === 0 && v.over, JSON.stringify([s, v])); }
    await meet(page, "#work", 0.96, 1400); await shot(page, "05b-depth-exit"); { const s = await at(); check("companion: he banks away before the exhibits", s.w > 0.2 && s.draws <= 1 && s.most === 1, JSON.stringify(s)); }
    await meet(page, "#work", 0.55, 1200); await grabAlpha(page); { const n = await page.evaluate(() => { let n = 0; const end = Math.round(document.querySelector("#work").getBoundingClientRect().top) * innerWidth; for (let i = 0; i < end; i++) n += +(window.__alpha[i] > 20); return n; }); check("companion: gone over the right edge before the exhibits arrive", n === 0, `${n} px of him left`); }
    // The whole way in steps of 14 px, both ways, once every frame: how often he is drawn, the largest step he takes, and how far the scroll blows him over.
    const way = await page.evaluate(async () => { const out_ = document.querySelector("#work").getBoundingClientRect().top + scrollY - innerHeight * 1.02, c = window.__studio.companion, out = { frames: 0, once: 0, step: 0, grow: 0, sway: 0, jerk: 0 }; let was = null, stride = null; const run = async (from, to) => { for (let y = from; to > from ? y <= to : y >= to; y += to > from ? 14 : -14) { scrollTo({ top: y, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = { x: c.pose.x, y: c.pose.y, k: c.pose.scale }; out.frames++; out.once += +(c.draws === 1); out.sway = Math.max(out.sway, Math.abs(c.sway)); if (was) { const go = [now.x - was.x, now.y - was.y]; if (stride) { const k = Math.hypot(go[0] - stride[0], go[1] - stride[1]); if (k > out.jerk) { out.jerk = k; out.where = [y, ...stride, ...go].map((v) => +v.toFixed(3)).join(" "); } } stride = go; out.step = Math.max(out.step, Math.hypot(...go)); out.grow = Math.max(out.grow, Math.abs(now.k - was.k)); } was = now; } was = stride = null; for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); }; scrollTo({ top: 0, behavior: "instant" }); await new Promise((r) => setTimeout(r, 300)); await run(0, out_); await run(out_, 0); await new Promise((r) => setTimeout(r, 1500)); return { ...out, most: c.most, rest: c.sway }; });
    check("companion: exactly one draw in every frame from the hero through the three words and back", way.frames > 300 && way.once === way.frames && way.most === 1, JSON.stringify(way));
    // World units: the window is about 6 wide and 4 high. A step of 14 px must stay a step.
    check("companion: no jump anywhere on his way", way.step < 0.17 && way.jerk < 0.05 && way.grow < 0.05, `largest step ${way.step.toFixed(3)}, from one step to the next at most ${way.jerk.toFixed(3)} more (${way.where}), largest change of size ${way.grow.toFixed(3)}`);
    check("companion: he leans into a fast scroll and stands upright once it stops", way.sway > 0.02 && way.sway < 0.4 && way.rest === 0, `${way.sway.toFixed(3)}, then ${way.rest}`);
    await go(page, "#work", 0.3, 700); check("companion: he has left the stage to the rail", (await at()).draws === 0); await go(page, "#honors", 0, 700); check("companion: nor is he drawn over the honors", (await at()).draws === 0);
    await go(page, "#lab", 0, 1800); { const s = await at(); check("companion: in the Lab he is back, one figure, drawn once", s.place === "lab" && s.draws === 1 && s.most === 1 && s.mix[3] > 0.97, JSON.stringify(s)); }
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
    await page.addStyleTag({ content: ".depth-words { visibility: hidden }" }); const stone = []; for (const s of ["#depth", "#work", ".portal"]) for (const k of [0.75, 0.4]) { await meet(page, s, k, 700); const c = await column(page, left); stone.push({ s, k, ...edge(c, 110, H), off: Math.round(Math.max(...c.slice(110).flatMap((p) => [234, 232, 226].map((v, i) => Math.abs(p[i] - v))))) }); }
    check("melt: one stone from About to the portal, no edge and no other colour", stone.every((v) => v.step <= 3 && v.off <= 12), JSON.stringify(stone));
    // From the glass of the laptop on it is one night. The aurora sinks into plain obsidian in the Lab and comes back round the last card.
    const dark = [], blue = []; for (const [s, k] of [["#lab", 0.75], ["#lab", 0.4], ["#lab", 0.05], ["#contact", 0.8]]) { await meet(page, s, k, 900); if (k === 0.4 || k === 0.8) await shot(page, `09m-into-${s.replace(/\W/g, "")}`); const c = [await column(page, left), await column(page, right)]; dark.push({ s, k, step: Math.max(...c.map((x) => edge(x, 110, H).step)), top: Math.round(Math.max(...c.flatMap((x) => x.slice(4).flat()))) }); blue.push(Math.max(...c.flatMap((x) => x.map((p) => p[2] - Math.max(p[0], p[1]))))); }
    check("melt: no edge anywhere on the way from the honors to the last card", dark.every((v) => v.step <= 26) && dark[2].top < 64, JSON.stringify(dark));
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await sleep(1200); for (const x of [left, 700, right]) blue.push(Math.max(...(await column(page, x)).map((p) => p[2] - Math.max(p[0], p[1]))));
    check("melt: no blue sky anywhere below the laptop", blue.every((v) => v < 10), blue.map((v) => v.toFixed(1)).join(" "));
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
    for (const [name, sel, lead] of [["the PIMNAS photo", ".moment figure", -160], ["a card in About", "[data-card-react=\"1\"]", -420]]) {
      await go(page, sel, 0, 200); await page.evaluate((y) => scrollBy({ top: y, behavior: "instant" }), lead); await sleep(1300);
      const r = await box(page, sel); await page.mouse.move(r.left + 30, r.top + 30, { steps: 4 }); await page.mouse.move(r.left + 24, r.top + 24, { steps: 2 }); await sleep(700);
      const v = await page.evaluate((s) => ({ m: new DOMMatrix(getComputedStyle(document.querySelector(s)).transform), sheen: +getComputedStyle(document.querySelector(`${s} > .sheen`)).opacity }), sel); await shot(page, `19-tilt-${sel.replace(/\W+/g, "")}`);
      // At a round corner the card tips away from the pointer. It has to stay tipped and not flutter.
      const low = await page.evaluate((s) => new Promise((ok) => { const g = document.querySelector(`${s} > .sheen`); let n = 0, min = 1; const f = () => { min = Math.min(min, +g.style.opacity); ++n < 60 ? requestAnimationFrame(f) : ok(min); }; f(); }), sel);
      await page.mouse.move(4, 500); await sleep(1000); const rest = await css(sel, "transform");
      check(`tilt: ${name} tips towards the pointer and comes back`, v.m.is2D === false && v.sheen > 0.9 && low > 0.9 && rest === "none", `sheen ${v.sheen}, never below ${low}, then ${rest}`);
    }
    await go(page, ".mono-act", 0, 900); { const sel = ".mono-act .cta", r = await box(page, sel); await page.mouse.move(r.right - 6, (r.top + r.bottom) / 2 + 4, { steps: 4 }); await sleep(600); const v = (await css(sel, "translate")).match(/-?[\d.]+/g)?.map(Number) ?? [0]; await page.mouse.move(4, 400); await sleep(900); const rest = await css(sel, "translate");
      check("magnet: the button leans at most 9 px and snaps back", v[0] > 5 && v.every((x) => Math.abs(x) <= 9) && rest === "none", `${v.join(" ")}, then ${rest}`); }
    await go(page, "#lab", 0, 600); const under = () => page.evaluate(() => { const l = document.querySelector("[data-lab-tabs] > i").getBoundingClientRect(), t = document.querySelector("[data-lab-tab][aria-selected=true]").getBoundingClientRect(); return Math.abs(l.left - t.left) < 2 && Math.abs(l.width - t.width) < 2 && Math.abs(l.top - t.top) < 5; }), u0 = await under(); await page.click("[data-lab-tab=genie]"); await sleep(900);
    check("lab: one pill slides under the chosen tab", u0 && (await under()));
    // Three words that pass each other: the outer two one way, the middle one the other way.
    { const x = () => page.evaluate(() => [...document.querySelectorAll("[data-depth-word]")].map((e) => new DOMMatrix(getComputedStyle(e).transform).e)); await meet(page, "#depth", 0.6, 600); const a = await x(); await go(page, "#depth", 1, 600); const z = await x(), d = a.map((v, i) => z[i] - v); check("depth: the three words slide past each other", d[0] > 40 && d[1] < -40 && d[2] > 40, d.map(Math.round).join(" / ")); }
    // Headings rise out of a mask, everything else comes up from 22 px below and 96 % of its size.
    { const v = await page.evaluate(() => { const css = [...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.cssText).join("\n"); return { rise: [...document.querySelectorAll("[data-rise]")].map((h) => [h.textContent.trim().slice(0, 14), h.classList.contains("is-split"), h.querySelectorAll(".rise-word > span").length > 0]), reveal: /\[data-reveal\][^{]*\{[^}]*(translateY\(22px\)|translate3d\(0(px)?, 22px, 0(px)?\)) ?scale\(0?\.96\)/.test(css), spring: getComputedStyle(document.documentElement).getPropertyValue("--spring").replace(/\s+/g, "") }; }); check("motion: every chapter heading rises from a mask, reveals start 22 px low at 96 %, gliders overshoot", v.rise.length === 5 && v.rise.every(([, a, b]) => a && b) && v.reveal && /cubic-bezier\(0?\.32,1\.32,0?\.42,1\)/.test(v.spring), JSON.stringify(v)); }
    // The pill at the pointer trails behind it and catches up; the system's own cursor is never touched.
    { await go(page, "#about", 0, 900); await page.mouse.move(200, 400); await page.mouse.move(210, 400); await sleep(80); const pos = () => page.evaluate(() => { const c = document.querySelector("[data-hint-chip]"); return { on: c.classList.contains("is-on"), x: new DOMMatrix(getComputedStyle(c).transform).e }; }), a = await pos(); await page.mouse.move(430, 420); const soon = await pos(); await sleep(420); const late = await pos(); check("cursor: a spring-damped pill follows the pointer", a.on && soon.x < 440 && Math.abs(late.x - 450) < 1.5, JSON.stringify([a, soon, late])); }
    await done("kinetic");
  },
  fit1440: fit(1440, 900), fit1280: fit(1280, 720), fit1920: fit(1920, 1080),
  async intro(b) {
    // The Rust file is blocked: the TypeScript engine takes over and nothing else changes.
    const ts = await open(b, { block: "**/*.wasm" }); await go(ts.page, "#work", 0.02, 1300); await shot(ts.page, "17-no-wasm-work"); await go(ts.page, "#lab", 0, 1300);
    const v = await ts.page.evaluate(() => ({ wasm: window.__studio.wasm, g: document.querySelector("[data-q-g]").textContent, chip: document.querySelector("[data-q-solver]").textContent }));
    check("wasm blocked: TypeScript engine gives the same benchmark", v.wasm === false && v.g.includes("68.057") && /typescript/i.test(v.chip), JSON.stringify(v)); await ts.done("wasm blocked");
    // One word in a mist of the sky's own colour. Timed in the page itself, from the class that shows it to the event that lifts it.
    const watch = { fn: () => { const t = (window.__t = {}); new MutationObserver(() => { if (!t.on && document.documentElement.classList.contains("intro")) t.on = performance.now(); }).observe(document, { subtree: true, attributes: true, childList: true }); addEventListener("intro:lift", () => { t.off = performance.now(); }); } }, tone = {};
    for (const sky of ["day", "sunset", "night"]) {
      const { page, done } = await open(b, { intro: true, ready: false, sky, init: watch });
      const v = await page.evaluate(() => { const e = document.querySelector(".veil"), c = getComputedStyle(e); return { on: document.documentElement.classList.contains("intro"), text: e.innerText.replace(/\s+/g, " ").trim(), blur: c.backdropFilter, bg: c.backgroundColor, bar: getComputedStyle(e.querySelector("[data-intro-bar]")).height, alpha: +(c.backgroundColor.match(/[\d.]+/g)[3] ?? 1) }; }); await shot(page, `00-preloader-${sky}`);
      await page.waitForFunction(() => window.__t.off, null, { timeout: 4000 }).catch(() => {}); const t = await page.evaluate(() => Math.round(window.__t.off - window.__t.on)); await sleep(1100);
      tone[sky] = { ...v, t, gone: await page.evaluate(() => !document.documentElement.classList.contains("intro") && getComputedStyle(document.querySelector(".veil")).display === "none") };
      if (sky === "day") { await page.reload(); await sleep(250); check("preloader: once per session", await page.evaluate(() => !document.documentElement.classList.contains("intro") && sessionStorage.getItem("portfolio3d_intro") === "1")); }
      await done(`preloader ${sky}`);
    }
    check("preloader: Hello. and a count, in a thin blurred mist with a 2 px bar", Object.values(tone).every((v) => v.on && /^Hello\. \d{2,3}$/.test(v.text) && v.blur === "blur(18px)" && v.alpha < 0.75 && v.bar === "2px"), JSON.stringify(tone));
    check("preloader: it takes its tone from the sky, dark at night", new Set(Object.values(tone).map((v) => v.bg)).size === 3 && lum(tone.night.bg) < 0.1 && lum(tone.day.bg) > 0.85, Object.values(tone).map((v) => v.bg).join(" "));
    check("preloader: lifts and leaves nothing behind", Object.values(tone).every((v) => v.t > 0 && v.gone), Object.values(tone).map((v) => v.t).join(" / "));
    { const { page, done } = await open(b, { intro: true, ready: false, path: "#honors" }); check("preloader: a link into the page skips it", await page.evaluate(() => !document.documentElement.classList.contains("intro"))); await done("preloader deep link"); }
    { const { page, done } = await open(b, { intro: true, ready: false, reduced: true }); check("preloader: so does reduced motion", await page.evaluate(() => !document.documentElement.classList.contains("intro"))); await done("preloader reduced"); }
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
      const xv = await xss.page.evaluate(() => ({ all: document.querySelector('[data-lens="all"]').getAttribute("aria-pressed"), openDialogs: document.querySelectorAll("dialog[open]").length, sky: document.documentElement.dataset.sky, src: document.querySelectorAll('img[src="x"]').length }));
      check("security: malicious ?lens & #case hash ignored cleanly", xv.all === "true" && xv.openDialogs === 0 && xv.sky === "day" && xv.src === 0, JSON.stringify(xv));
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
    await p.goto(`${URL_}?sky=day`, { waitUntil: "commit" }); await p.waitForFunction(() => window.__t?.off, null, { timeout: 9000 }).catch(() => {}); await sleep(1100); const early = await p.evaluate(() => ({ ...window.__t, h1: document.querySelector(".hero").classList.contains("is-lit"), intro: document.documentElement.classList.contains("intro") })); await shot(p, "00b-slow-line");
    await p.waitForFunction(() => window.__studio?.companion.draws === 1, null, { timeout: 15000 }).catch(() => {}); const fades = await p.evaluate(() => document.querySelector("[data-foreground] canvas").getAnimations().length); await sleep(900); await shot(p, "00c-slow-line-later");
    check("preloader: does not wait for a figure that is three seconds late", early.off - early.on < 1700 && !early.drawn && early.h1 && !early.intro, JSON.stringify(early)); check("preloader: a figure that comes late fades in", fades === 1, fades); await ctx.close();
  },
  async mobile(b) {
    const { page, done } = await open(b, { w: 390, h: 844, touch: true, keep: true });
    await sleep(700); await shot(page, "12-mobile-390"); await overflow(page, "390 top");
    { const c = await covered(page, ".hero h1 .rise-word, .hero-foot button span"); check("mobile hero: figure covers no text", c.n === 0, `${c.n} px of ${c.at}`); }
    { const r = await box(page, ".sky-switch"), v = await page.evaluate(() => { const s = document.querySelector(".sky-switch").getBoundingClientRect(), h = document.querySelector(".hero h1"); return { away: [".hero-scroll", ".bar-links", ".hero-note svg"].filter((q) => document.querySelector(q).checkVisibility()), left: Math.round(s.left), right: Math.round(innerWidth - s.right), lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)), quiet: +getComputedStyle(document.querySelector("[data-hero-say]")).opacity }; }); check("mobile hero: one screen, two lines, the sky switch centred, nothing beside it", r.bottom <= 844 && v.away.length === 0 && v.lines === 2 && Math.abs(v.left - v.right) <= 1 && v.left >= 12 && v.quiet === 0, JSON.stringify([Math.round(r.bottom), v])); }
    { const e = await extent(page); check("mobile hero: he, his laptop and the whole mug are inside the window", e.x0 >= 1 && e.x1 <= 388 && e.y1 - e.y0 > 380, JSON.stringify(e)); }
    await skies(page, "mobile", true);
    // A tap is a click: tricks in turn, five quick taps for the overdrive, and the answer in a line of its own.
    { const r = await box(page, '[data-slot="hero"]'), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, tap = () => page.touchscreen.tap(x, y), v = () => page.evaluate(() => ({ trick: window.__studio.trick, over: +window.__studio.overdrive.toFixed(2), say: document.querySelector("[data-hero-line]").textContent, o: +getComputedStyle(document.querySelector("[data-hero-say]")).opacity })); await tap(); await sleep(900); const a = await v(), c = await covered(page, "[data-hero-line]"); await shot(page, "12-m00-tap"); await sleep(9000); for (let i = 0; i < 5; i++) { await tap(); await sleep(150); } await sleep(1200); const z = await v(); await shot(page, "12-m00-overdrive"); await sleep(2600);
      check("mobile hero: a tap makes him wave and say so", a.trick === "wave" && a.say === "Hey! Thanks for stopping by." && a.o > 0.95 && c.n === 0, JSON.stringify([a, c])); check("mobile hero: five taps set off the overdrive", z.trick === "overdrive" && z.over > 0.9 && z.say === "Quantum overdrive unlocked!", JSON.stringify(z)); }
    // The three numbers count up once, quickly, and stop at the truth. Watched in every frame from the jump on.
    { const v = await page.evaluate(() => new Promise((ok) => { const l = [...document.querySelectorAll(".about-stats strong")], real = l.map((e) => e.textContent), t0 = performance.now(); let first = 0, last = 0; document.querySelector("#about").scrollIntoView({ behavior: "instant" }); const f = () => { const now = performance.now() - t0; if (l.some((e, i) => e.textContent !== real[i])) { first ||= now; last = now; } now < 2000 ? requestAnimationFrame(f) : ok({ real, end: l.map((e) => e.textContent), ms: Math.round(last - first), ran: first > 0 }); }; f(); }));
      check("about: the numbers count up in about half a second and end exactly", v.ran && v.ms < 900 && v.end.join(" | ") === STATS && v.real.join(" | ") === STATS, JSON.stringify(v)); }
    let i = 0;
    for (const s of ["#about", ".about-stats", "#depth", "#work", "[data-index-toggle]", ".portal", "#honors", ".moment", ".honors-bar", "#lab", "#contact"]) { if (!(await page.$(s))) { check(`mobile: ${s} exists`, false); continue; } await go(page, s, 0, 650); await shot(page, `12-m${String(++i).padStart(2, "0")}`); await overflow(page, `390 ${s}`); if (i < 3) check(`mobile: ${s} shows the true numbers`, (await stats(page)) === STATS, await stats(page)); }
    { await go(page, "#work", 0, 400); const v = await page.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(); return { gap: Math.round(box(".work-head h2").top - box(".depth-words").bottom), clear: Math.round(box(".work-head h2").bottom - box("[data-bar]").bottom), help: document.querySelectorAll(".snap-hint, .hud-hint").length }; }); check("mobile: Work follows the three words closely, and a jump leaves its heading readable", v.gap > 30 && v.gap < 130 && v.clear >= 20 && v.help === 0, JSON.stringify(v)); }
    await meet(page, "#honors", 0.6, 900); await shot(page, "12-m13-portal-to-honors"); { const c = await column(page, 0, 12), e = edge(c, 110, 844); check("mobile: the stone melts into the night, no edge", c[120][0] > 200 && c[800][0] < 90 && e.step <= 9, JSON.stringify(e)); }
    check("mobile: the 3D stage in About is gone and leaves no gap", await page.evaluate(() => { const top = (s) => document.querySelector(s).getBoundingClientRect(); return top(".about-stage").height === 0 && top(".about-id").top - top("#about").top < 160 && top(".depth-slot").height === 0 && top(".lab-slot").height === 0; }));
    check("mobile: skips the laptop model", await page.evaluate(() => !performance.getEntriesByType("resource").some((e) => e.name.includes("laptop-portal"))));
    check("mobile: snap carousel replaces the rail", await page.evaluate(() => getComputedStyle(document.querySelector("[data-snap]")).display === "flex"));
    const small = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility === "visible" && r.height < 24; }).map((e) => (e.textContent || e.ariaLabel).trim().slice(0, 30)));
    check("mobile: tap targets are at least 24 px", small.length === 0, small.slice(0, 6).join(", "));
    await page.click("[data-menu-toggle]"); await sleep(700); await shot(page, "12-m14-drawer"); await overflow(page, "390 drawer"); { const m = await mailPair(page, ".drawer-email"); check("mobile drawer: mail link and Copy share one line", m.ok, m.info); } await page.keyboard.press("Escape"); await sleep(400);
    await page.evaluate(() => (location.hash = "#case-mos2-thesis")); await sleep(1100); await shot(page, "12-m30-case"); { const r = await box(page, "#case-mos2-thesis"); check("mobile case: a sheet from the lower edge, as wide as the screen", r.left === 0 && r.right === 390 && Math.abs(r.bottom - 844) <= 1 && r.top >= 20, JSON.stringify(r)); await overflow(page, "390 case"); } await page.click("#case-mos2-thesis [data-close]"); await sleep(400);
    { const n = await page.evaluate(() => { const s = document.querySelector(".about-statement"); return Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)); }); check("mobile about: four full lines, no word left over", n === 4, n); }
    { await go(page, "#honors", 0, 700); const t = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector(".honors-title")); const r = g.getBoundingClientRect(); return [r.left, innerWidth - r.right].map(Math.round); }); check("mobile honors: the heading keeps a margin on both sides", t.every((v) => v >= 10), t.join(" / ")); }
    for (const [k, part] of ["story", "vault", "record", "roles", "services", "process"].entries()) {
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
    await go(calm.page, "#about", 0, 700); await shot(calm.page, "14-reduced-about"); check("reduced motion: he stands in About, drawn once", (await calm.page.evaluate(() => { const c = window.__studio.companion; return c.place === "about" && c.draws === 1; }))); await go(calm.page, "#depth", 0, 700); await shot(calm.page, "14-reduced-depth"); check("reduced motion: and hangs before the three words, drawn once", (await calm.page.evaluate(() => { const c = window.__studio.companion; return c.place === "depth" && c.draws === 1 && c.sway === 0; }))); await go(calm.page, "#lab", 0, 700); await shot(calm.page, "14-reduced-lab"); await calm.done("reduced");
    const none = await b.newContext({ viewport: { width: 1440, height: 900 } }), q = await none.newPage(), errs = [];
    q.on("pageerror", (e) => errs.push(e.message));
    await q.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : g.call(this, t, ...r); }; sessionStorage.setItem("portfolio3d_intro", "1"); });
    await q.goto(`${URL_}?sky=sunset`); await sleep(1500); await shot(q, "15-no-webgl");
    check("no WebGL: page still works", errs.length === 0 && (await q.evaluate(() => document.documentElement.classList.contains("no-webgl") && document.documentElement.classList.contains("is-flat"))), errs.join(" "));
    await q.evaluate(() => document.querySelector("#honors").scrollIntoView({ behavior: "instant" })); await sleep(700); await shot(q, "15b-no-webgl-honors"); await none.close();
    const plain = await open(b, { js: false, ready: false }).catch((e) => { check("no JavaScript: page opens", false, e.message); });
    if (plain) { await shot(plain.page, "16-no-js"); const hidden = await plain.page.locator(".js, .intro").count(); check("no JavaScript: nothing stays hidden", hidden === 0 && await plain.page.locator(".about-statement").isVisible() && await plain.page.locator("[data-snap]").isVisible() && await plain.page.locator(".depth-words").isVisible() && (await plain.page.locator("#archive .services-grid a").count()) === 3 && await plain.page.locator("#archive .services-grid").isVisible()); await plain.page.context().close(); }
  },
};

const started = Date.now();
for (const [f, max] of [["public/wasm/ryoku_engine.wasm", 80 * 1024], ["public/models/muhammad-avatar.glb", 2.5 * 1024 * 1024], ["public/models/laptop-portal.glb", 400 * 1024]]) { const n = existsSync(f) ? statSync(f).size : 0; check(`budget: ${f}`, n > 0 && n <= max, n); }
for (const f of ["pose-hero-seat", "pose-about-wave", "pose-depth-float", "pose-prelude-conduct", "laptop-open"].map((n) => `scripts/.tmp/${n}.png`)) check(`preview: ${f}`, existsSync(f));
{ // What the two models have to carry, read from the files themselves.
  const glb = (f) => { const raw = readFileSync(f); return JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString("utf8")); }, him = glb("public/models/muhammad-avatar.glb"), lap = glb("public/models/laptop-portal.glb"), has = (d, l) => l.filter((n) => !d.nodes.some((x) => x.name === n)), mats = (d) => d.materials.map((m) => m.name), head = him.nodes.find((n) => n.name === "Head"), kids = head.children.map((i) => him.nodes[i].name);
  check("model: jacket, teal facing, shirt, cuffs, patches, headphones, hair and shoes", has(him, ["Jacket", "Facing", "Shirt", "Cuffs", "Patches", "Trims", "Headphones", "GoldTrim", "Hair", "Trousers", "Sneakers", "Plinth", "HeroLaptop"]).length === 0 && him.images?.length === 1 && !mats(him).includes("Hoodie"), has(him, ["Jacket", "Facing", "Shirt", "Cuffs", "Patches", "Headphones"]).join());
  check("model: brows and eyes are pieces of their own on his head", ["BrowL", "BrowR", "EyeL", "EyeR", "EyeWhiteL", "EyeWhiteR", "GlintL", "GlintR"].every((n) => kids.includes(n)), kids.join());
  check("model: four poses and their gestures", ["SeatTyping", "StandWave", "ZeroGFloat", "ConductRing", "WaveIn", "WaveOut", "ConductLift"].every((n) => him.animations.some((a) => a.name === n)));
  for (const [n, d] of [["his laptop", him], ["the portal", lap]]) check(`model: ${n} is a Victus, with a chrome mark, exhaust and white-lit keys`, ["LaptopBody", "LaptopMark", "LaptopVent", "KeyGlow", "LaptopTrim"].every((m) => mats(d).includes(m)) && !["KeyGold", "KeyEmerald"].some((m) => mats(d).includes(m)), mats(d).filter((m) => /Laptop|Key/.test(m)).join());
}
try {
  const queue = Object.keys(jobs).filter((j) => !only.length || only.includes(j)), queue0 = [...queue];
  // Five at a time: enough to finish in about a minute without starving the GPU.
  await Promise.all(Array.from({ length: Math.min(5, queue.length) }, async () => {
    const browser = await chromium.launch({ executablePath, headless: true, args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", `--use-angle=${GL}`, ...(GL === "swiftshader" ? ["--enable-unsafe-swiftshader"] : [])] });
    for (let name; (name = queue.shift()); ) { const t = Date.now(); try { await jobs[name](browser); } catch (e) { check(`${name}: finished`, false, `${e.message.split("\n").slice(0, 3).join(" ")} ${/audit_3d.mjs:\d+/.exec(e.stack.split("\n").find((l) => /at .*audit_3d/.test(l) && !/evaluate/.test(l)) ?? "")?.[0] ?? ""}`); } console.log(`  ${name} done in ${((Date.now() - t) / 1000).toFixed(1)} s`); }
    await browser.close();
  }));
  // Timed once the five browsers are gone: with all of them loading at once a timer says more about the machine than about the page.
  if (queue0.includes("intro")) {
    const browser = await chromium.launch({ executablePath, headless: true, args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", `--use-angle=${GL}`] }), took = [];
    for (const sky of ["day", "sunset", "night"]) { const c = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(); await p.addInitScript(() => { const t = (window.__t = {}); new MutationObserver(() => { if (!t.on && document.documentElement.classList.contains("intro")) t.on = performance.now(); }).observe(document, { subtree: true, attributes: true, childList: true }); addEventListener("intro:lift", () => { t.off = performance.now(); }); }); await p.goto(`${URL_}?sky=${sky}`); await p.waitForFunction(() => window.__t.off, null, { timeout: 6000 }).catch(() => {}); took.push(await p.evaluate(() => Math.round(window.__t.off - window.__t.on))); await c.close(); }
    await browser.close(); check("preloader: lifts within 1.2 s", took.every((t) => t > 0 && t <= 1200), `${took.join(" / ")} ms`);
  }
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
