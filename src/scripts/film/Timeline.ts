import Lenis from "lenis";
import { $, $$, clamp, motion } from "../util";
import { LIMIT, nth, REEL, WORDS } from "./pace";

/**
 * The page as one number: S. Its whole part is the scene that crosses the top of the window, the rest is how far into it the reader is.
 * The document is measured when its layout changes and never while it scrolls.
 */
export const page = {
  /** The height is the one that is always visible: a phone's address bar comes and goes over the page and must not move anything in it. */
  w: innerWidth, h: innerHeight, y: 0, S: 0,
  /** Height of the canvas, which also reaches under that bar. */
  deep: innerHeight,
  /** Follows S softly; the camera travels on this one. */
  soft: 0,
  dt: 0.016, time: 0,
  /** Taller than wide: the film uses its second set of camera keys. */
  tall: innerHeight > innerWidth * 1.05,
  pointer: { x: 0, y: 0, px: -1, py: -1, moved: -1e9 },
};
interface Part { el: HTMLElement; top: number; height: number }
interface Line { el: HTMLElement; scene: number; from: number; to: number; on: boolean }
const lines: Line[] = [];
const parts: Part[] = [], frames: (() => void)[] = [], resized: (() => void)[] = [];
let lenis: Lenis | null = null;
/** How much of the way that is left the soft scroll covers per second; with it a distance ahead becomes a speed. */
const EASE = 7.6;

export const onFrame = (fn: () => void) => void frames.push(fn);
export const onResize = (fn: () => void) => void resized.push(fn);

/** Upper and lower edge of the words of each cue in the window, in pixels, and the lower edge of the menu bar. On a tall screen the picture keeps to what they leave free. */
export const words: Record<string, [top: number, bottom: number]> = {};
export let bar = 0;
/** The same for parts of a cue that carry a name (`data-room`), with their left and right edge. On a wide screen the last picture stands between two of them. */
export const rooms: Record<string, { top: number; bottom: number; left: number; right: number }> = {};

function measure() {
  page.w = innerWidth; page.h = $(".pin")?.offsetHeight || innerHeight; page.deep = $("[data-stage]")?.offsetHeight || innerHeight; page.tall = page.h > page.w * 1.05;
  bar = $("[data-bar]")?.offsetHeight ?? 0;
  for (const cue in words) delete words[cue];
  for (const el of $$("[data-room]")) { const box = el.offsetParent as HTMLElement | null; if (!box) { delete rooms[el.dataset.room!]; continue; } const top = box.offsetTop + el.offsetTop, left = box.offsetLeft + el.offsetLeft; rooms[el.dataset.room!] = { top, bottom: top + el.offsetHeight, left, right: left + el.offsetWidth }; }
  for (const { el } of lines) { const cue = el.dataset.cue!, top = el.offsetTop, bottom = top + el.offsetHeight, w = words[cue]; words[cue] = w ? [Math.min(w[0], top), Math.max(w[1], bottom)] : [top, bottom]; }
  const y = scrollY;
  for (const p of parts) { const r = p.el.getBoundingClientRect(); p.top = r.top + y; p.height = r.height; }
  // A scene lasts until the next one begins, although the two overlap on the page.
  const record = $("[data-record]"), ends = record ? record.getBoundingClientRect().top + y : Infinity;
  parts.forEach((p, i) => { p.height = parts[i + 1] ? parts[i + 1].top - p.top : Math.min(p.height, ends - p.top); });
}
/** On a tall screen the words stand above him, so they may not come up from below across his face: they appear when they have all but arrived. */
const EARLY = -0.08;
/** True while there is something to read. */
export let reading = false;
/** Every line is shown for as long as its stretch of the page lasts, whatever he is doing at the time. */
function speak() {
  reading = false;
  for (const l of lines) {
    const q = (page.y - parts[l.scene].top) / page.h, on = q >= (page.tall ? Math.max(l.from, EARLY) : l.from) && q < l.to;
    if (on) reading = true;
    if (on !== l.on) l.el.classList.toggle("is-on", (l.on = on));
  }
}
/** Set by the film: he is still busy with an earlier moment. */
export const stageIs = { behind: false };
/** Where the page has to scroll for a given S. */
export function yOf(S: number) { const p = parts[clamp(Math.floor(S), 0, parts.length - 1)]; return p.top + (S - parts.indexOf(p)) * p.height; }
function locate() {
  page.y = scrollY;
  let i = 0;
  while (i < parts.length - 1 && parts[i + 1].top <= page.y + 1) i++;
  page.S = i + clamp((page.y - parts[i].top) / Math.max(1, parts[i].height), 0, 1);
}

/* ── The film plays by itself: the page travels at the pace at which its lines can be read, until somebody takes over ── */
export const reel = { playing: false };
/** How far the page goes is asked once, when it starts, and not in every frame. */
let spot = 0, speed = 0, limit = 0, awake: { release(): Promise<void> } | null = null;
/** How fast the words that are up may go by, in screens per second: their stretch of the page, divided by the time it takes to read them. */
const calm: { scene: number; from: number; to: number; most: number }[] = [];
function count() {
  calm.length = 0;
  for (const cue of new Set(lines.map((l) => l.el.dataset.cue!))) {
    const mine = lines.filter((l) => l.el.dataset.cue === cue), { scene, to } = mine[0], from = page.tall ? Math.max(mine[0].from, EARLY) : mine[0].from, /* Where many lines share one place, `data-words` says how many of them somebody reads in passing. */ n = mine.reduce((sum, l) => sum + (l.el.dataset.words !== undefined ? Number(l.el.dataset.words) : l.el.textContent!.match(/[^\s]+/g)?.length ?? 0), 0);
    // Whoever presses Play has read the first screen, and the last one stays.
    if (cue !== "title" && to < 90) calm.push({ scene, from, to, most: (to - from) / (REEL.look + REEL.word * n) });
  }
}
function roll(dt: number) {
  // On a slow connection he is still on his way.
  if (!window.__film?.ready) return;
  let most = REEL.open;
  for (const c of calm) { const q = (page.y - parts[c.scene].top) / page.h; if (q >= c.from && q < c.to) most = Math.min(most, c.most); }
  // He is still busy: the page waits for him rather than hurrying him.
  if (stageIs.behind) most *= 0.4;
  speed += (most - speed) * (1 - Math.exp(-dt * 3)); spot += speed * page.h * dt;
  lenis!.scrollTo(Math.min(spot, limit), { immediate: true, force: true });
  if (spot >= limit) playFilm(false);
}
/** The film ends at his desk; what is written below it is for reading. */
const theEnd = () => { const r = $("[data-record]"); return r ? r.getBoundingClientRect().top + scrollY - page.h : document.documentElement.scrollHeight - innerHeight; };
export function playFilm(on: boolean) {
  if (on === reel.playing || !lenis) return;
  reel.playing = on; spot = scrollY; speed = 0; if (on) { count(); limit = theEnd(); }
  // A phone would dim its screen, because nobody touches it.
  if (on) void (navigator as { wakeLock?: { request(type: "screen"): Promise<typeof awake> } }).wakeLock?.request("screen").then((lock) => { if (reel.playing) awake = lock; else void lock?.release(); }).catch(() => {}); else { void awake?.release().catch(() => {}); awake = null; }
  dispatchEvent(new CustomEvent("reel", { detail: on }));
}

export const holdScroll = (on: boolean) => { if (on) { playFilm(false); lenis?.stop(); } else lenis?.start(); };
export function scrollToY(y: number, instant = false) {
  if (lenis && !instant) lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / 4200, 0.8, 2.4), easing: (t) => 1 - (1 - t) ** 4, force: true });
  else { lenis?.scrollTo(y, { immediate: true, force: true }); scrollTo({ top: y, behavior: "instant" }); }
}

export function startTimeline() {
  for (const el of $$("section[data-scene]")) parts.push({ el, top: 0, height: 0 });
  for (const el of $$<HTMLElement>("[data-cue]")) { const w = WORDS[el.dataset.cue!]; if (!w) throw new Error(`No time for "${el.dataset.cue}"`); lines.push({ el, scene: nth(w[0]), from: w[1], to: w[2], on: false }); }
  lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, touchMultiplier: 1.3, anchors: false, virtualScroll: (e) => {
    // The page never stops for anybody. It only declines to run ahead: a hard flick over a line of text travels as far as an eye can follow.
    const most = (stageIs.behind && reading ? LIMIT.behind : reading ? LIMIT.words : LIMIT.open) / EASE, ahead = lenis!.targetScroll - lenis!.animatedScroll;
    e.deltaY = clamp(e.deltaY, Math.min(0, -most - ahead), Math.max(0, most - ahead));
    return true;
  } });
  measure(); locate(); speak(); page.soft = page.S;

  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    page.dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (reel.playing) roll(page.dt);
    lenis!.raf(now);
    if (document.hidden) return;
    locate(); speak();
    if (!motion.paused) page.time += page.dt;
    // Under the picture of the desk nobody sees the way there.
    if (document.documentElement.dataset.viaOver !== undefined) page.soft = page.S;
    page.soft += (page.S - page.soft) * (1 - Math.exp(-page.dt * 7));
    for (const fn of frames) fn();
  };
  requestAnimationFrame(loop);

  const relayout = () => { measure(); lenis!.resize(); if (reel.playing) { count(); limit = theEnd(); } for (const fn of resized) fn(); };
  addEventListener("resize", relayout);
  new ResizeObserver(relayout).observe(document.body);
  void document.fonts.ready.then(relayout);
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const p = page.pointer;
    p.px = e.clientX; p.py = e.clientY; p.x = (e.clientX / page.w) * 2 - 1; p.y = 1 - (e.clientY / page.deep) * 2; p.moved = performance.now();
  }, { passive: true });
  document.addEventListener("click", (e) => {
    // Every link that leads to a place on this page, also when it is written as a full address, as in the menu.
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a || a.origin !== location.origin || a.pathname !== location.pathname || (a.search && a.search !== location.search)) return;
    const id = a.hash.slice(1) || "top";
    if (a.classList.contains("skip") || e.ctrlKey || e.metaKey) return;
    const el = id === "top" ? document.body : document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    history.replaceState(null, "", id === "top" ? location.pathname + location.search : `#${id}`);
    setTimeout(() => scrollToY(id === "top" ? 0 : el.getBoundingClientRect().top + scrollY + Number(el.dataset.enter ?? 0) * page.h, !!document.documentElement.dataset.via), 30);
  });
}
