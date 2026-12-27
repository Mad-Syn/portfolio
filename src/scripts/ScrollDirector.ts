import gsap from "gsap";
import Lenis from "lenis";
import { $, $$, clamp, motion, reducedMotion } from "./util";

export { gsap };

export type Sky = "day" | "sunset" | "night";
type StageId = "depth" | "work" | "portal";
/** Where a chapter is on screen right now. Same objects all session, new numbers every frame. */
export interface Box { top: number; bottom: number; height: number }
/** Room the layout keeps free for something in 3D: pixels from the left of the window and from the top of its own stage. */
export interface Slot { x: number; y: number; w: number; h: number }

/** Everything the two canvases need to know about the page, refreshed once per frame. */
export const page = {
  w: innerWidth,
  h: innerHeight,
  /** Scroll position, read once at the start of the frame. */
  y: 0,
  /** Scroll speed, smoothed: pixels per sixtieth of a second, positive on the way down. */
  velocity: 0,
  /** Scene clock. It stands still for reduced motion and while motion is paused. */
  time: 40,
  /** Seconds since the last frame, capped so a stall never turns into a jump. */
  dt: 0.016,
  flat: true,
  chapter: "hero",
  sky: { day: 1, sunset: 0, night: 0 } as Record<Sky, number>,
  pointer: { x: 0, y: 0, px: -1, py: -1 },
  /** Progress through the sticky stages, 0..1, straight from the scroll position. */
  p: { depth: 0, work: 0, portal: 0 } as Record<StageId, number>,
  rects: {} as Record<string, Box>,
  slots: {} as Record<string, Slot>,
  /** 0..1 while he is in overdrive: the sky's own lights answer it. */
  overdrive: 0,
  /** The laptop's frame has reached the header's corner: from here the header sits on glass, not on paper. */
  behindGlass: false,
};

/* ── Layout cache: the DOM is measured when the layout changes, never while it scrolls ── */
interface Section { id: string; el: HTMLElement; box: Box; top: number; height: number; stage: StageId | null }
const sections: Section[] = [];
const measured: (() => void)[] = [];
/** Runs `fn` now and after every change of layout: the one place where kinetic effects may read the DOM. */
export const onMeasure = (fn: () => void) => { measured.push(fn); fn(); };
function measure() {
  page.w = innerWidth; page.h = innerHeight;
  const y = scrollY;
  for (const s of sections) { const r = s.el.getBoundingClientRect(); s.top = r.top + y; s.height = r.height; }
  for (const el of $$("[data-slot]")) {
    const r = el.getBoundingClientRect(), host = el.closest(".sticky-stage, [data-chapter]")!.getBoundingClientRect(), slot = (page.slots[el.dataset.slot!] ??= { x: 0, y: 0, w: 0, h: 0 });
    slot.x = r.left; slot.y = r.top - host.top; slot.w = r.width; slot.h = r.height;
  }
  for (const fn of measured) fn();
}
/** Pure arithmetic from the cache and one scroll position. */
function place() {
  const y = (page.y = scrollY);
  for (const s of sections) {
    const b = s.box;
    b.top = s.top - y; b.height = s.height; b.bottom = b.top + s.height;
    if (s.stage) page.p[s.stage] = page.flat ? 0.5 : clamp(-b.top / Math.max(1, s.height - page.h), 0, 1);
  }
}

/* ── Shield: at reading speed the page reacts to the pointer. When it races past a resting one, nothing under it should start a
   hover effect that is gone before anyone sees it: each one repaints a large part of the page. A move of the mouse lifts it. ── */
const RACING = 900, CALM = 350, GRACE = 250;
const shield = $("[data-shield]");
let shut = false, before = -1, awake = 0;
function guard(now: number) {
  const moved = before < 0 ? 0 : (page.y - before) / Math.max(page.dt, 0.004), speed = Math.abs(moved);
  before = page.y;
  // A jump to an anchor is not a gust of wind, hence the cap.
  const goal = reducedMotion() || motion.paused ? 0 : clamp(moved / 60, -90, 90);
  page.velocity += (goal - page.velocity) * (1 - Math.exp(-9 * page.dt));
  if (Math.abs(page.velocity) < 0.01) page.velocity = 0;
  const next = now > awake && speed > (shut ? CALM : RACING);
  if (next !== shut && shield) shield.style.pointerEvents = (shut = next) ? "auto" : "none";
}

const tasks: (() => void)[] = [];
let lenis: Lenis | null = null;

/** Runs `fn` on every frame of the one shared loop, in the order of registration. */
export const onFrame = (fn: () => void) => void tasks.push(fn);
export const isFlat = () => document.documentElement.classList.contains("is-flat");
export const inView = (id: string, margin = 0) => { const r = page.rects[id]; return !!r && r.bottom > -margin && r.top < page.h + margin && r.height > 0; };

export function scrollToId(id: string, instant = false) {
  const el = id === "top" ? document.body : document.getElementById(id);
  if (!el) return;
  const y = id === "top" ? 0 : el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  if (lenis && !instant) lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / 5200, 0.9, 2), easing: (t) => 1 - (1 - t) ** 4, force: true });
  else { lenis?.scrollTo(y, { immediate: true, force: true }); scrollTo({ top: y, behavior: "instant" }); }
}
/** Dialogs hold the page still. */
export const holdScroll = (on: boolean) => { if (on) lenis?.stop(); else lenis?.start(); };
export const refreshScroll = () => { lenis?.resize(); measure(); };

/** What intro.js has chosen before the first paint: the address, or else the visitor's own clock. */
export const currentSky = (): Sky => { const s = document.documentElement.dataset.sky; return s === "sunset" || s === "night" ? s : "day"; };
export function setSky(next: Sky, instant = false) {
  const root = document.documentElement;
  root.dataset.sky = next;
  $$("[data-sky-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.skySet === next)));
  gsap.to(page.sky, { day: +(next === "day"), sunset: +(next === "sunset"), night: +(next === "night"), duration: instant || reducedMotion() ? 0 : 0.9, ease: "power2.inOut", overwrite: true });
  $('meta[name="theme-color"]')?.setAttribute("content", { day: "#8fb6dd", sunset: "#5e3a48", night: "#07100d" }[next]);
  dispatchEvent(new CustomEvent("sky", { detail: next }));
}

/** Header ink, the fade behind it and the marked entry follow whichever chapter sits under the header and across the upper third. */
let ink = "", current = "", bare: boolean | null = null, opening: boolean | null = null;
const bar = $("[data-bar]"), hairline = CSS.supports("animation-timeline: scroll()") ? null : $("[data-progress]"), root = document.documentElement, track = $("[data-bar-links]"), entries = track ? $$("[data-menu-link]", track).map((a) => a.dataset.menuLink) : [];
const at = (y: number) => { for (const s of sections) if (s.box.top <= y && s.box.bottom > y) return s; };
function probe() {
  const under = at(36), kind = under?.el.dataset.ink ?? "dark", dive = kind === "portal" && !page.flat;
  // Light ink from the laptop's screen to the end of the page, and over the two darker skies.
  const light = kind === "light" || (kind === "sky" && root.dataset.sky !== "day") || (dive && (page.p.portal > 0.8 || page.behindGlass));
  const next = light ? "light" : "dark";
  // Set on the bar, not on the root: a root variable would restyle the whole document mid-scroll.
  if (next !== ink) { bar?.style.setProperty("--nav-ink", `var(--ink-${(ink = next)})`); bar?.classList.toggle("is-light", light); }
  // Over the hero, around the laptop and behind its glass nothing passes under the header, so it stands free. The fade comes back while
  // the laptop's lid goes by, stone first and obsidian once the glass is there.
  const lid = page.p.portal > 0.62 && page.p.portal < 0.77;
  const open = kind === "sky" || (dive && page.p.portal > 0.02 && !lid);
  if (open !== bare) bar?.classList.toggle("is-bare", (bare = open));
  // Over the hero the header is only his name and two buttons. The chapters glide in as the first one arrives.
  const first = under ? under.id === "hero" : page.y < page.h * 0.45;
  if (first !== opening) bar?.classList.toggle("is-hero", (opening = first));

  // A chapter is current once it has crossed the upper third, not while the one before still fills the window.
  const mid = at(page.h * 0.38);
  if (!mid) return;
  page.chapter = mid.id;
  const entry = mid.el.dataset.menuAs ?? (mid.id === "hero" ? "top" : mid.id);
  if (entry === current) return;
  current = entry;
  $$("[data-menu-link]").forEach((a) => (a.dataset.menuLink === entry ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  // The highlight in the header slides to the entry, and leaves in the chapters that have none there.
  const i = entries.indexOf(entry);
  if (i >= 0) track?.style.setProperty("--at", String(i));
  track?.toggleAttribute("data-on", i >= 0);
}

/** The gold line along the top edge, for browsers without scroll-driven animations. The length of the page comes from the cache. */
let long = 1, drawn = -1;
function progress() {
  const p = clamp(page.y / long, 0, 1);
  if (!hairline || Math.abs(p - drawn) < 0.0004) return;
  hairline.style.transform = `scaleX(${(drawn = p).toFixed(4)})`;
}

export function startDirector() {
  page.flat = isFlat();
  setSky(currentSky(), true);
  onMeasure(() => { long = Math.max(1, document.documentElement.scrollHeight - innerHeight); });
  for (const el of $$("[data-chapter]")) {
    const id = el.dataset.chapter!, box = { top: 0, bottom: 0, height: 0 };
    sections.push({ id, el, box, top: 0, height: 0, stage: el.hasAttribute("data-stage") ? (id as StageId) : null });
    page.rects[id] = box;
  }
  if (!reducedMotion()) lenis = new Lenis({ lerp: 0.165, wheelMultiplier: 1.05, touchMultiplier: 1.4, anchors: false });

  gsap.ticker.lagSmoothing(0);
  let last = performance.now();
  gsap.ticker.add(() => {
    if (document.hidden) return;
    const now = performance.now();
    page.dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!motion.paused && !reducedMotion()) page.time += page.dt;
    lenis?.raf(now);
    place();
    guard(now);
    probe();
    progress();
    for (const fn of tasks) fn();
  });
  document.addEventListener("visibilitychange", () => { last = performance.now(); if (document.hidden) gsap.ticker.sleep(); else gsap.ticker.wake(); });

  const wide = matchMedia("(min-width: 48rem)");
  const relayout = () => {
    const flat = reducedMotion() || !wide.matches || root.classList.contains("no-webgl");
    if (flat !== page.flat) {
      page.flat = flat;
      root.classList.toggle("is-flat", flat);
      if (!flat) dispatchEvent(new Event("staged"));
    }
    refreshScroll();
  };
  addEventListener("resize", relayout);
  wide.addEventListener("change", relayout);
  // Fires after layout and before paint, so these reads never force an extra one.
  const watch = new ResizeObserver(measure);
  watch.observe(document.body);
  for (const s of sections) watch.observe(s.el);
  void document.fonts.ready.then(refreshScroll);
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const p = page.pointer;
    // Browsers also send a move when only the page moved: those carry no distance.
    if (e.movementX || e.movementY) { awake = performance.now() + GRACE; if (shut && shield) { shut = false; shield.style.pointerEvents = "none"; } }
    p.px = e.clientX; p.py = e.clientY;
    p.x = (e.clientX / page.w) * 2 - 1; p.y = (e.clientY / page.h) * 2 - 1;
  }, { passive: true });

  // In-page links: smooth, and the address keeps the section.
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || a.classList.contains("skip") || e.ctrlKey || e.metaKey) return;
    const id = a.getAttribute("href")!.slice(1);
    if (id !== "top" && !document.getElementById(id)) return;
    e.preventDefault();
    history.replaceState(null, "", id === "top" ? location.pathname + location.search : `#${id}`);
    // Let the drawer or sheet that held the link close first.
    setTimeout(() => scrollToId(id), 30);
  });
  measure();
  place();
  probe();
}
