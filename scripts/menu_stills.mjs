// The menu in pictures: for every line the scene it leads to, once as wide as a monitor and once upright, without him; and his way into it, frame by frame.
// The first scene is recorded under each of the three skies. He is directed by hand in the real scenes, so light, shadow and whatever stands in front of him are right. Of every frame only what differs from the empty scene is kept.
//   npm run build && node scripts/menu_stills.mjs      (then build again, so that dist/ has them)
//   node scripts/menu_stills.mjs air               (only him in the air, as the film and Work begin with him)
//   node scripts/menu_stills.mjs lab tall --look DIR   (only that one, only its last frame, as a picture in DIR)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { open } from "./browser.mjs";
import { at } from "../src/scripts/film/pace.ts";

const dir = "public/media/menu", list = "src/data/menu-moves.json", args = process.argv.slice(2), lookAt = args.includes("--look") ? args[args.indexOf("--look") + 1] : null;
const only = args.filter((a) => a !== "--look" && a !== lookAt), SMALL = 0.7;
mkdirSync(dir, { recursive: true });
const { browser, url, done } = await open();

/* ── In the page ── */
/** Shows a part of the full picture (its left and upper edge, and its share of the whole), and keeps the camera where it is now. */
const hold = ([x, y, k]) => {
  const L = (window.__film ?? window.__work).lens, update = Object.getPrototypeOf(L).updateProjectionMatrix, pos = L.position.clone(), turn = L.quaternion.clone();
  L.updateProjectionMatrix = function () { const w = innerWidth, h = innerHeight; this.position.copy(pos); this.quaternion.copy(turn); this.view = { enabled: true, fullWidth: w, fullHeight: h, offsetX: x * w, offsetY: y * h, width: w * k, height: h * k }; update.call(this); };
  L.updateProjectionMatrix(); L.updateMatrixWorld();
};
/** Every scene: `empty` shows it without him, `next(dt)` plays on, and says when he has arrived. */
const direct = async (id) => {
  // One more picture of its own is always on the way. After that the loop stands still.
  const settled = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const fallTo = function* (put, high, seconds) { for (let t = 0; t < seconds; ) { t += yield; put(high * Math.max(0, 1 - (t / seconds) ** 1.6)); } put(0); };
  if (id === "work") {
    const o = window.__work.cast, { him } = o; o.frame = () => {}; await settled(); const y = him.pos.y, k = him.size, put = (v) => { him.pos.y = y + v * k; };
    const draw = () => o.screen.draw(o.scene, o.lens);
    const act = (function* () { him.play("Fall", { fade: 0 }); him.mood.smile = 0.8; yield* fallTo(put, 5.4, 0.5); window.__move.air = false; yield* him.act("Land", { fade: 0.06, until: 0.85, rate: 1.5 }); yield* him.act("SitDown", { fade: 0.16, rate: 1.8 }); him.play("SitIdle", { fade: 0.25 }); him.gaze = 1; him.mood.smile = 1; yield* him.wait(0.35); })();
    act.next(); window.__move = { air: true, empty() { him.group.visible = false; draw(); him.group.visible = true; }, next(dt) { const over = act.next(dt).done; him.look.copy(o.lens.position); him.update(dt); draw(); return over; } }; return;
  }
  const { f, him, twin, fx, scenes, stage, motion } = window.__film.cast, u = f.lattice.u, desk = id === "contact", who = desk ? twin : him, still = performance.now() / 1000; motion.paused = true; await settled();
  const home = who.pos.clone(), yaw = who.yaw, k = who.size, put = (v) => { who.pos.y = home.y + v * k; }, lap = id === "film" ? scenes[0] : null;
  const draw = () => stage.screen.draw(stage.scene, f.cam.lens);
  const act = (function* () {
    who.grounded = false; who.play("Fall", { fade: 0 }); who.mood.smile = 0.8; who.mood.up = 0.6; who.gaze = 0;
    yield* fallTo(put, desk ? 1.5 : id === "lab" ? 9 : 7, desk ? 0.4 : 0.5); who.mood.up = 0; window.__move.air = false;
    if (desk) { who.gaze = 1; who.mood.smile = 1; who.play("DeskType", { fade: 0.22 }); yield* who.wait(0.4); window.__move.sat = true; yield* who.act("DeskWave", { fade: 0.2, rate: 1.7, until: 2.2 }); who.play("DeskType", { fade: 0.25 }); yield* who.wait(0.35); return; }
    yield* who.act("Land", { fade: 0.06, until: lap ? 0.85 : 1.2, rate: 1.5 });
    if (lap) yield* who.act("SitDown", { fade: 0.16, rate: 1.8, cues: [[0.6, () => fx.to("lap", 1, 4.5)], [0.9, () => fx.to("lid", 1, 4.5)]] });
    who.gaze = 1; who.mood.smile = 1; who.play(lap ? "Type" : "Idle", { fade: 0.25 }); yield* who.wait(lap ? 0.5 : 0.35);
  })();
  const props = (dt) => { u.uWave.value = 99; u.uTrail.value = -5; u.uWeight.value = 0; lap?.update(f, dt, still); };
  if (lap) { fx.to("lap", 0, 0); fx.to("lid", 0, 0); } fx.update(0.001); act.next();
  window.__move = {
    air: true, sat: !desk,
    empty() { put(60); who.group.visible = false; props(0); draw(); who.group.visible = true; put(0); },
    next(dt) { const over = act.next(dt).done; who.yaw = who.aim = yaw; who.look.copy(f.cam.lens.position); fx.update(dt); who.update(dt); props(dt); draw(); return over; },
  };
};

/* ── The pictures ── */
const same = (p) => p;
/** Where to stop, how long to wait there, and the window and the part of it that is seen. The ring is drawn upright, where it is round enough to stand beside the words as a whole. */
const SCENES = {
  film: { S: at("fall", 0.07), wait: 4600, wide: [[2000, 1125], [-0.39, -0.06, 0.95]], tall: [[900, 1500], [0, 0, 1]] },
  work: { page: "work", wait: 3000, wide: [[1200, 1265], [0, 0, 1], (p) => p.extract({ left: 0, top: 0, width: 1200, height: 1085 }).extend({ left: 800, top: 40, background: "#fff" })], tall: [[900, 1500], [-0.05, -0.24, 1.1]] },
  lab: { S: at("barrier", 1.85), wait: 7500, wide: [[2000, 1125], [-0.09, -0.08, 1.06]], tall: [[900, 1500], [0.03, -0.17, 0.96]] },
  contact: { S: at("chip", 2.1), wait: 6000, wide: [[2000, 1125], [-0.22, 0.02, 0.95]], tall: [[900, 1500], [-0.075, -0.01, 1.15]] },
};
for (const sky of ["night", "sunset"]) SCENES[`film-${sky}`] = { ...SCENES.film, page: "film", sky };
const moves = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};

/** What of a frame is not in the empty scene: a picture with soft edges, and where it belongs. */
async function cut(frame, empty, W, H) {
  const rgba = Buffer.alloc(W * H * 4); let l = W, r = -1, t = H, b = -1;
  for (let i = 0, p = 0; i < W * H; i++, p += 3) {
    const d = Math.max(Math.abs(frame[p] - empty[p]), Math.abs(frame[p + 1] - empty[p + 1]), Math.abs(frame[p + 2] - empty[p + 2])), a = d < 3 ? 0 : Math.min(255, (d - 2) * 32), q = i * 4;
    rgba[q] = frame[p]; rgba[q + 1] = frame[p + 1]; rgba[q + 2] = frame[p + 2]; rgba[q + 3] = a;
    if (a > 60) { const x = i % W, y = (i / W) | 0; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  }
  if (r < 0) return null;
  l = Math.max(0, l - 3); t = Math.max(0, t - 3); const w = Math.min(W, r + 4) - l, h = Math.min(H, b + 4) - t;
  return { x: l, y: t, w, h, picture: await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: l, top: t, width: w, height: h }).png().toBuffer() };
}

async function shoot(id, form) {
  const { S, wait, page: at = id, sky = "day", [form]: [[width, height], view, frame = same] } = SCENES[id], page = await browser.newPage({ viewport: { width, height } });
  if (at === "work") {
    await page.goto(`${url}work/?quality=0`); await page.addStyleTag({ content: "body * { visibility: hidden; } .work-stage, .work-stage * { visibility: visible; } .work-stage::before { display: none; }" }); await page.waitForFunction(() => window.__work?.here && !window.__work.greeting, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById("projects").scrollIntoView({ behavior: "instant" }));
  } else {
    await page.goto(`${url}?sky=${sky}&quality=0`); await page.waitForFunction(() => window.__film?.ready, null, { timeout: 60000 }); await page.addStyleTag({ content: ".pin, .bar { opacity: 0 !important; } .s8 .reach { display: none; }" });
    // The film's camera sways a little, as if somebody held it. For these pictures it stands still.
    await page.evaluate((S) => { const { cam } = window.__film.cast.f; Object.defineProperty(cam, "still", { get: () => true, set() {} }); dispatchEvent(new Event("resize")); scrollTo({ top: window.__film.yOf(S), behavior: "instant" }); }, S);
  }
  await page.waitForTimeout(wait); await page.evaluate(hold, view); await page.evaluate(direct, at);
  let W, H; const snap = async () => { const { data, info } = await frame(sharp(await page.screenshot())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); W = info.width; H = info.height; return data; };
  await page.evaluate(() => window.__move.empty()); const empty = await snap(), cuts = []; let last;
  // In the air he is seen sixty times a second, on the ground thirty times. `sat`: from this frame on he sits at the desk.
  let air = 0, sat = 0;
  for (let over = false; !over; ) {
    const now = await page.evaluate(() => { const m = window.__move, air = m.air; let over = false; for (let i = air ? 1 : 2; i && !over; i--) over = m.next(1 / 60); return { over, air, sat: m.sat ?? true }; });
    over = now.over; if (lookAt && !over) continue; last = await snap(); const c = await cut(last, empty, W, H); if (!c) continue;
    if (now.air) air++; if (now.sat && !sat) sat = cuts.length; cuts.push(c);
  }
  await page.close(); const name = form === "tall" ? `${id}-tall` : id, raw = { raw: { width: W, height: H, channels: 3 } };
  if (lookAt) { await sharp(last, raw).png().toFile(`${lookAt}/${name}.png`); return; }
  // All frames on one sheet, in rows. While he moves less is enough; the last one stays, and is as sharp as the scene.
  const WIDTH = 1600; let x = 0, y = 0, row = 0; const put = [], frames = [];
  for (const [i, c] of cuts.entries()) { const k = i === cuts.length - 1 || (at === "contact" && i === sat) ? 1 : (i < air ? 0.8 : 1) * ({ contact: 0.5, film: 0.6 }[at] ?? SMALL), w = Math.max(1, Math.round(c.w * k)), h = Math.max(1, Math.round(c.h * k)); if (x + w > WIDTH) { x = 0; y += row + 2; row = 0; } put.push({ input: await sharp(c.picture).resize(w, h).png().toBuffer(), left: x, top: y }); frames.push([x, y, w, h, c.x, c.y, c.w, c.h]); x += w + 2; row = Math.max(row, h); }
  const sheet = await sharp({ create: { width: WIDTH, height: y + row, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } } }).composite(put).png().toBuffer();
  const a = await sharp(empty, raw).webp({ quality: 80, smartSubsample: true }).toFile(`${dir}/${name}.webp`), b = await sharp(sheet).webp({ quality: 62, alphaQuality: 70, smartSubsample: true, effort: 6 }).toFile(`${dir}/${name}-him.webp`);
  (moves[id] ??= {})[form] = { size: [W, H], air, frames, ...(at === "contact" && { sat, view }) }; console.log(name, `${Math.round(a.size / 1024)} KB, he ${Math.round(b.size / 1024)} KB in ${frames.length} frames, sheet ${WIDTH}×${y + row}`);
}

/* ── Him in the air: the page that comes begins with this picture, until its own first frame can take over (arrive.ts) ── */
const AIR = { "air-film": { page: "film" }, "air-film-night": { page: "film", sky: "night" }, "air-work": { page: "work" } };
async function float(id, form) {
  const { page: at, sky = "day" } = AIR[id], [width, height] = form === "tall" ? [750, 1374] : [1800, 1125], page = await browser.newPage({ viewport: { width, height } });
  await page.goto(at === "work" ? `${url}work/?quality=0` : `${url}?sky=${sky}&quality=0`); await page.addStyleTag({ content: ".bar, .pin, .room, .foot { opacity: 0 !important; }" });
  await page.waitForFunction((w) => (w ? window.__work?.here && !window.__work.greeting : window.__film?.ready && window.__film.settled), at === "work", { timeout: 60000 }); await page.waitForTimeout(600);
  const [ref, from] = await page.evaluate(async (work) => {
    const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); let him, lens, draw, up = 0;
    if (work) { const o = window.__work.cast; ({ him, lens } = o); o.frame = () => {}; await wait(); o.seatGroup.visible = false; him.play("Fall", { fade: 0 }); up = o.hover * him.size; draw = () => o.screen.draw(o.scene, lens); }
    else { const c = window.__film.cast, { f } = c; ({ him } = c); c.motion.paused = true; await wait(); lens = f.cam.lens; him.place(0, 12, 0, 0, "Fall", 0); him.grounded = false; him.mood.up = 1; f.cam.update(0, him.pos, him.pos.clone().setY(13.5), 0, 0, true); f.lattice.mesh.visible = false; for (const s of c.scenes) if (s.group) s.group.visible = false; draw = () => c.stage.screen.draw(c.stage.scene, lens); }
    him.gaze = 0; him.mood.smile = 0.8; him.look.copy(lens.position); for (let i = 0; i < 40; i++) { him.at = 0; him.rate = 0; him.update(1 / 60); }
    window.__float = (on) => { him.group.visible = on; draw(); };
    // Work shows him so high that his hair touches the edge of the window. Here he is taken lower, where he is whole.
    return [0, up].map((up) => [0, 1.6].map((y) => { const p = him.pos.clone(); p.y += y * him.size + up; p.project(lens); return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]; }));
  }, at === "work");
  let W, H; const snap = async (on) => { await page.evaluate((on) => window.__float(on), on); const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); W = info.width; H = info.height; return data; };
  const empty = await snap(false), c = await cut(await snap(true), empty, W, H), name = form === "tall" ? `${id}-tall` : id; await page.close();
  const a = await sharp(c.picture).webp({ quality: 84, alphaQuality: 90, smartSubsample: true }).toFile(`${dir}/${name}.webp`); console.log(name, `${Math.round(a.size / 1024)} KB, ${c.w}×${c.h}`);
  // `ref`: where the ground under him and a point 1.6 m above it lie, in the picture. `from`: the same in the window, in heights of it, across from its middle.
  (moves[id] ??= {})[form] = { size: [c.w, c.h], ref: ref.map(([x, y]) => [x - c.x, y - c.y].map((v) => +v.toFixed(1))), from: from.map(([x, y]) => [at === "work" ? x / W : (x - W / 2) / H, y / H].map((v) => +v.toFixed(4))) };
}
const jobs = Object.keys(SCENES).flatMap((id) => ["wide", "tall"].map((form) => [id, form])).filter(([id, form]) => !only.length || (only.includes(id) || !only.some((o) => o in SCENES || o === "air")) && (only.includes(form) || !only.some((o) => o === "wide" || o === "tall")));
if (!lookAt && (!only.length || only.includes("air"))) jobs.push(...Object.keys(AIR).flatMap((id) => ["wide", "tall"].map((form) => [id, form])));
let next = 0; await Promise.all([1, 2, 3].map(async () => { while (next < jobs.length) { const job = jobs[next++]; await (job[0] in AIR ? float : shoot)(...job); }; }));
if (!lookAt) writeFileSync(list, `${JSON.stringify(moves)}\n`);
await done();
