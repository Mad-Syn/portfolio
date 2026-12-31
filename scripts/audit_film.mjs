// Checks the one-page film in a real browser: npm run build, then npm run audit [group ...]. Groups: words pages hands reel flat sound
import { open } from "./browser.mjs";
const results = [], check = (name, ok, more = "") => { results.push(ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${more ? `  ${String(more).slice(0, 420)}` : ""}`); }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { browser, url, done } = await open();
const visit = async ([w, h, phone], { path = "?open", ctx = {}, wait = true, init } = {}) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: !!phone, hasTouch: !!phone, ...ctx }), page = await c.newPage(), bad = []; if (init) await page.addInitScript(init);
  page.on("pageerror", (e) => bad.push(e.message)); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); }); page.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(url + path, { waitUntil: "load" }); if (wait) await page.waitForFunction(() => window.__film?.ready, null, { timeout: 45000 }); return { page, bad, close: () => c.close() };
};
const few = async (n, jobs) => { const left = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { while (left.length) await left.shift()(); })); };
const go = (page, S) => page.evaluate((s) => scrollTo({ top: window.__film.yOf(s), behavior: "instant" }), S);
/** Where every scene has its words, and he is on. */
const STOPS = { awal: 0.25, sandi: 1.38, kota: 2.6, rak: 3.5, mos2: 4.5, brin: 5.5, pimnas: 6.5, rektorat: 7.5, dinding: 8.4, temu: 10.6 };
const SIZES = [[1440, 900], [1920, 1080], [1366, 768], [1280, 640], [1024, 768], [2560, 1080], [820, 1180, 1], [390, 844, 1], [360, 640, 1], [412, 915, 1], [844, 390, 1]];

const G = {
  /** On every window: all words of a scene are inside it, none lies on another or under the strip, and he is in the picture. */
  words: () => few(3, SIZES.map((size) => async () => {
    const { page, bad, close } = await visit(size), wrong = [];
    for (const [name, S] of Object.entries(STOPS)) {
      await go(page, S); await page.waitForFunction(() => window.__film.here, null, { timeout: 20000 }).catch(() => wrong.push(`${name}: no set`)); await sleep(1900);
      wrong.push(...await page.evaluate((n) => {
        const out = [], strip = document.querySelector(".way").getBoundingClientRect().top, bar = document.querySelector(".bar > a").getBoundingClientRect().bottom - 12, box = [];
        for (const cue of document.querySelectorAll("[data-cue].is-on")) for (const el of cue.matches(".huge") ? [cue] : cue.children) { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); if (!b.width) continue; box.push([el.textContent.trim().slice(0, 24), b]); if (b.left < 0 || b.right > innerWidth + 1) out.push(`${n}: "${el.textContent.trim().slice(0, 24)}" leaves the side`); if (b.bottom > strip + 2) out.push(`${n}: "${el.textContent.trim().slice(0, 24)}" under the strip by ${Math.round(b.bottom - strip)}`); if (b.top < bar - 4) out.push(`${n}: "${el.textContent.trim().slice(0, 24)}" under the head`); }
        for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const [a, p] = box[i], [c, q] = box[j], x = Math.min(p.right, q.right) - Math.max(p.left, q.left), y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (x > 4 && y > 9) out.push(`${n}: "${a}" on "${c}" by ${Math.round(y)}`); }
        if (n !== "dinding" && !box.length) out.push(`${n}: no words`);
        const { cast: { him, lens } } = window.__film, v = him.pos.clone(); v.y += 1.0; v.project(lens); if (Math.abs(v.x) > 0.98 || v.y < -1 || v.y > 1) out.push(`${n}: he is not in the picture (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
        return out;
      }, name));
    }
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) wrong.push("the page is wider than the window");
    check(`words ${size[0]}x${size[1]}`, !wrong.length && !bad.length, [...wrong, ...bad].join(" | ")); await close();
  })),
  /** Every address answers, the old ones too. */
  pages: async () => {
    const ids = ["mos2-thesis", "brin-andreev", "urbanpulse", "pemfc", "cvd", "weak-lensing", "thm-lab", "wayland-desktop", "biosensor"], jobs = ["work/", "lab/", "film/", ...ids.map((i) => `work/${i}/`)].map((p) => async () => { const { page, bad, close } = await visit([1366, 768], { path: p, wait: false }); await sleep(1500); check(`page /${p}`, (await page.title()).length > 5 && !bad.length, bad.join(" | ")); await close(); });
    for (const [from, to] of [["#case-cvd", "work/cvd/"], ["#honors", "work/"], ["#archive", "work/"], ["#lab", "lab/"]]) jobs.push(async () => { const { page, close } = await visit([1366, 768], { path: from, wait: false }); await sleep(900); check(`old address /${from}`, page.url().includes(to), page.url()); await close(); });
    for (const [id, name] of [["riset", "mos2"], ["guyub", "rektorat"], ["temu", "temu"], ["contact", "temu"], ["awards", "riwayat"]]) jobs.push(async () => { const { page, close } = await visit([1366, 768], { path: `#${id}` }); await sleep(1500); const at = await page.evaluate(() => window.__film.scene); check(`address /#${id}`, at === name, at); await close(); });
    await few(3, jobs);
  },
  /** What a hand and a keyboard can do. */
  hands: () => few(3, [
    async () => {
      const { page, bad, close } = await visit([1440, 900]); await go(page, 3.5); await sleep(3200); const got = [];
      for (const [x, y] of await page.evaluate(() => { const { lens, him } = window.__film.cast, W = 7.55, p = (i, j) => { const v = him.pos.clone(); v.set(-W / 2 + 0.06 + ((i + 0.5) * (W - 0.12)) / 3 + 1.6, 0.46 + j * 2.4 + 1, 0.5).project(lens); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }; return [p(0, 1), p(1, 1), p(2, 1), p(0, 0), p(1, 0)]; })) { await page.mouse.click(x, y); await sleep(350); got.push(await page.evaluate(() => document.querySelector("[data-case]:not([hidden])")?.dataset.case)); await page.keyboard.press("Escape"); await sleep(250); }
      check("shelf: a click on each thing opens its project", got.join() === "cvd,weak-lensing,thm-lab,wayland-desktop,biosensor", got.join());
      await go(page, 5.5); await sleep(2600); const string = await page.evaluate(() => { const f = window.__film; let hit = 0; for (let y = 200; y < 700; y += 12) for (let x = 200; x < 1200; x += 40) if (f.under(x, y)) hit++; return hit; }); check("string: it can be touched", string > 8, string);
      await go(page, 8.3); await sleep(3000); const spot = await page.evaluate(() => { const f = window.__film; for (let y = 150; y < 560; y += 25) for (let x = 200; x < 1200; x += 50) if (f.under(x, y)) return [x, y]; return null; }); if (spot) await page.mouse.click(...spot); await sleep(700); check("wall: a click on a photograph enlarges it", await page.evaluate(() => !!document.querySelector("#lightbox[open]"))); await page.keyboard.press("Escape"); await sleep(300);
      check("hands: no errors", !bad.length, bad.join(" | ")); await close();
    },
    async () => {
      const { page, close } = await visit([1440, 900]); const seen = []; for (let i = 0; i < 9; i++) { await page.keyboard.press("Tab"); seen.push(await page.evaluate(() => document.activeElement?.textContent.trim().slice(0, 14))); } check("keyboard: skip link, head, chapters and Play are reached first", seen[0].startsWith("Skip") && seen.includes("Sandi Security"), seen.join(" / "));
      await page.evaluate(() => document.querySelector('[data-photo="kkn-tematik"]').focus()); await page.keyboard.press("Shift+Tab"); await sleep(3500); const f = await page.evaluate(() => [window.__film.scene, document.activeElement?.dataset.photo]); await page.keyboard.press("Enter"); await sleep(500); check("keyboard: the page goes to the photograph, and Enter enlarges it", f[0] === "dinding" && !!f[1] && await page.evaluate(() => !!document.querySelector("#lightbox[open]")), f.join()); await page.keyboard.press("Escape"); await close();
    },
    async () => {
      const { page, close } = await visit([390, 844, 1]); await go(page, 6.5); await sleep(2500); await page.tap(".s-pimnas [data-open-case]"); await sleep(700); const y = await page.evaluate(() => scrollY); check("phone: a project opens over the film", await page.evaluate(() => document.querySelector("#case").open && !document.querySelector('[data-case="pemfc"]').hidden)); await page.tap("[data-case-close]"); await sleep(400); check("phone: closing it leaves the page where it was", Math.abs(await page.evaluate(() => scrollY) - y) < 3 && !(await page.evaluate(() => document.querySelector("#case").open)));
      const small = await page.evaluate(() => [...document.querySelectorAll(".bar a, .bar button, .way a")].filter((e) => e.offsetParent !== null || e.getClientRects().length).filter((e) => { const b = e.getBoundingClientRect(); return b.height < 40; }).map((e) => e.textContent.trim())); check("phone: head and chapters are tall enough for a thumb", !small.length, small.join()); await close();
    },
    async () => {
      const { page, close } = await visit([1440, 900]); const out = []; for (const [name, scene] of [["Karya", "kota"], ["Guyub", "rektorat"], ["Temu", "temu"], ["Sandi", "sandi"]]) { await page.click(`.way a:has-text("${name}")`); await sleep(3600); out.push([scene, await page.evaluate(() => [window.__film.scene, document.querySelectorAll("[data-cue].is-on").length > 0].join())]); } check("chapters: each point leads to its scene, with its words", out.every(([a, b]) => b === `${a},true`), JSON.stringify(out)); await close();
    },
  ]),
  /** The opening and the film by itself. In two halves at once. */
  reel: () => few(3, [
    async () => { const { page, bad, close } = await visit([1440, 900], { path: "", wait: false }), t = Date.now(); await page.waitForFunction(() => window.__film?.opened, null, { timeout: 20000 }); const took = (Date.now() - t) / 1000; await page.waitForFunction(() => document.documentElement.dataset.landed, null, { timeout: 4000 }); check("opening: the cloth is gone and he has landed", took < 9, `${took.toFixed(1)} s`); await page.reload(); const again = Date.now(); await page.waitForFunction(() => window.__film?.opened, null, { timeout: 20000 }); check("opening: shorter the second time", (Date.now() - again) / 1000 < took + 0.3, `${((Date.now() - again) / 1000).toFixed(1)} s`); check("opening: no errors", !bad.length, bad.join(" | ")); await close(); },
    ...[[0, 5.3], [5.1, 10.9]].map(([from, to]) => async () => {
      const { page, bad, close } = await visit([1366, 768]); await go(page, from); await sleep(1500); await page.waitForFunction(() => window.__film.here, null, { timeout: 15000 });
      await page.evaluate(() => { const L = (window.__log = []); let last = performance.now(); const f = (n) => { const F = window.__film; L.push([n, n - last, F.S, F.him.slide, F.here]); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); document.querySelector(".play").click(); });
      await page.waitForFunction((s) => window.__film.S >= s, to - 0.25, { timeout: 75000 }).catch(() => {});
      const r = await page.evaluate(() => { const L = window.__log, slow = L.filter((l) => l[1] > 50); return { S: L.at(-1)[2], secs: (L.at(-1)[0] - L[0][0]) / 1000, slow: slow.length, worst: Math.max(...L.slice(3).map((l) => l[1])), missing: L.filter((l) => !l[4]).length, at: [...new Set(L.filter((l) => !l[4]).map((l) => l[2].toFixed(2)))].slice(0, 4).join(), slide: Math.max(...L.map((l) => l[3])) }; });
      check(`film by itself, scenes ${from} to ${to}`, r.S >= to - 0.3 && r.missing === 0 && !bad.length, JSON.stringify(r) + bad.join(" | ")); check(`  his feet do not slide`, r.slide < 0.02, r.slide.toFixed(4)); await close();
    }),
  ]),
  /** Whoever gets no film gets everything else. */
  flat: () => few(3, [
    ["without WebGL", { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; } }], ["with less motion", { ctx: { reducedMotion: "reduce" } }], ["without scripts", { ctx: { javaScriptEnabled: false } }],
  ].flatMap(([name, o]) => [[1366, 768], [390, 844, 1]].map((size) => async () => {
    const { page, bad, close } = await visit(size, { ...o, path: "", wait: false }); await sleep(name === "without WebGL" ? 3500 : 1200); const ok = await page.locator("h1").isVisible() && await page.locator("#t-pimnas").isVisible() && await page.locator("#certificates img").first().isVisible();
    let more = ""; if (name !== "without scripts") more = await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await new Promise((r) => setTimeout(r, 1800)); const wide = document.documentElement.scrollWidth - innerWidth, dark = [...document.querySelectorAll(".scene .huge, .scene .copy")].filter((e) => getComputedStyle(e).color === "rgb(251, 243, 226)").length, broken = [...document.querySelectorAll(".still img, .photos img")].filter((i) => !i.naturalWidth).length; return wide > 1 || broken || dark ? `wider by ${wide}, broken pictures ${broken}, pale words ${dark}` : ""; });
    check(`${name}, ${size[0]}`, ok && !more && !bad.filter((b) => !/WebGL|webgl/.test(b)).length, more + bad.join(" | ")); await close();
  }))),
  sound: async () => {
    const { page, bad, close } = await visit([1366, 768]); const state = () => page.evaluate(() => { const b = document.querySelector("[data-sound-toggle]"); return `${b.getAttribute("aria-pressed")},${b.dataset.state}`; }); await page.mouse.click(700, 200); await sleep(300); const a = await state(); await page.click("[data-sound-toggle]"); await sleep(900); const b = await state(); await page.click("[data-sound-toggle]"); await sleep(300); const c = await state(); check("sound: silent until it is switched on, and off again", a === "false,off" && b === "true,on" && c === "false,off", [a, b, c].join(" ")); check("sound: no errors", !bad.length, bad.join(" | ")); await close();
  },
};
const asked = process.argv.slice(2).filter((a) => G[a]), t = Date.now(); for (const g of asked.length ? asked : Object.keys(G)) { console.log(g); await G[g]().catch((e) => check(`${g} ran to its end`, false, e.message)); }
console.log(`${results.filter(Boolean).length} of ${results.length} passed in ${Math.round((Date.now() - t) / 1000)} s`); await done(); process.exit(results.every(Boolean) ? 0 : 1);
