import moves from "../data/menu-moves.json";
import { asset } from "../lib/asset";
import type { Carried } from "./arrive";
import { $, $$, clamp, reducedMotion } from "./util";

/** `air` frames in the air, sixty a second; the others thirty a second. From frame `sat` on he sits at the desk; `view` is the part of the film's picture that is shown there. */
interface Moves { size: number[]; air: number; frames: number[][]; sat?: number; view?: number[] }
type Key = Exclude<keyof typeof moves, `air-${string}`>;
type Id = "film" | "work" | "lab" | "contact";
const FAST = 60, SLOW = 30;
/** Seconds in which a scene gives way to the plain ground, and comes up from it. */
const OUT = 0.24, IN = 0.36;
const upright = matchMedia("(orientation: portrait)"), sky = document.documentElement.dataset.sky ?? "day", ease = (t: number) => t * t * (3 - 2 * t);
const menu = $("[data-menu]")!;

/** One of the four scenes: a still picture, and a canvas over it on which he comes and goes. The first one stands under the sky of the hour, as the film does. */
class Place {
  readonly canvas: HTMLCanvasElement; readonly still: HTMLImageElement; readonly dark: boolean;
  private sheet: ImageBitmap | HTMLImageElement | null = null; private tall: boolean | null = null; private ready: Promise<void> | null = null; private key: Key;
  /** Seconds into his way in; -1 while he is not there. `by` says whether he comes or goes, `rate` how fast. */
  at = -1; by = 0; private rate = 0; private hold = 0; private drawn = -2; private W = 0; private H = 0;
  /** How much of the scene is there, from 0 to 1. He himself is always whole. */
  seen = 0;
  constructor(readonly el: HTMLElement, readonly id: Id) {
    this.canvas = $<HTMLCanvasElement>("canvas", el)!; this.still = $<HTMLImageElement>("img", el)!; this.key = id === "film" && sky !== "day" ? `film-${sky}` as Key : id; this.dark = id === "lab" || this.key === "film-night";
    if (this.key === id) return; const other = (s: string) => s.replace("/film", `/${this.key}`), source = $<HTMLSourceElement>("source", el)!;
    source.srcset = other(source.srcset); this.still.src = other(this.still.src); for (const form of ["wide", "tall"]) this.canvas.dataset[form] = other(this.canvas.dataset[form]!);
  }
  get moves() { return moves[this.key][upright.matches ? "tall" : "wide"] as Moves; }
  /** The moment he touches the ground, the one he sits, and the last one. */
  get ground() { return this.moves.air / FAST; }
  get sat() { const { sat } = this.moves; return sat ? this.ground + (sat - this.moves.air) / SLOW : this.last; }
  get last() { return this.ground + (this.moves.frames.length - 1 - this.moves.air) / SLOW; }
  private get frame() { const { air, frames } = this.moves; return this.at < 0 ? -1 : Math.min(frames.length - 1, this.at < this.ground ? Math.floor(this.at * FAST) : air + Math.floor((this.at - this.ground) * SLOW + 0.001)); }

  /** Fetches the picture and the sheet that fit the window as it stands now. */
  load() {
    if (this.tall === upright.matches && this.ready) return this.ready;
    this.tall = upright.matches; this.still.loading = "eager"; const sheet = new Image(), from = this.tall ? this.canvas.dataset.tall! : this.canvas.dataset.wide!; sheet.src = from; this.sheet = null;
    // Unpacked ahead of time, so that his first step costs nothing. Where memory is short for that, the picture itself will do.
    const there = Promise.all([new Promise<void>((yes, no) => { sheet.onload = () => yes(); sheet.onerror = no; }), this.still.decode().catch(() => {})]);
    return (this.ready = there.then(() => createImageBitmap(sheet)).catch(() => (sheet.naturalWidth ? sheet : Promise.reject(new Error("no sheet")))).then((pictures) => { if (from === (this.tall ? this.canvas.dataset.tall : this.canvas.dataset.wide)) { this.sheet = pictures; this.drawn = -2; } }, () => { this.ready = null; }));
  }
  get loaded() { return !!this.sheet; }
  /** Falls in from above. */
  enter() { if (this.by > 0 || this.at >= this.last) return; if (reducedMotion()) { this.at = this.last; this.by = 0; return; } this.at = Math.max(0, this.at); this.by = 1; this.hold = 0; }
  /** Gets up, slowly at first, and jumps up and away. */
  leave() { if (this.by < 0 || this.at < 0) return; this.by = -1; this.rate = 1.5; if (this.at >= this.last) this.at = this.sat; if (reducedMotion()) this.at = -1; }
  clear() { this.at = -1; this.by = 0; this.see(0); this.draw(); }
  see(v: number) { this.seen = v; const e = ease(v); this.el.style.setProperty("--seen", e.toFixed(3)); this.el.style.transform = v < 1 ? `scale(${(1.05 - 0.05 * e).toFixed(4)})` : ""; this.el.classList.toggle("is-there", v > 0 || this.at >= 0); }

  /** How the still picture lies in the window: `object-fit: cover`, held at the right, or at the foot on an upright screen. */
  fit() { const [w, h] = this.moves.size, k = Math.max(this.W / w, this.H / h); return { k, x: upright.matches ? (this.W - w * k) / 2 : this.W - w * k, y: upright.matches ? this.H - h * k : (this.H - h * k) / 2 }; }
  measure() { this.W = this.el.offsetWidth; this.H = this.el.offsetHeight; const r = Math.min(devicePixelRatio, 2), w = Math.round(this.W * r), h = Math.round(this.H * r); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.drawn = -2; } }
  paint(g: CanvasRenderingContext2D) { const f = this.moves.frames[this.frame]; if (this.sheet && f) g.drawImage(this.sheet, f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7]); }
  draw() {
    this.measure(); const now = this.frame; if (now === this.drawn || !this.W) return; this.drawn = now;
    const g = this.canvas.getContext("2d")!, r = this.canvas.width / this.W, { k, x, y } = this.fit(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k * r, 0, 0, k * r, x * r, y * r); g.imageSmoothingQuality = "high"; this.paint(g);
  }
  /** One step of the clock. */
  step(dt: number, until: number) {
    if (this.by > 0) { this.at += dt; if (this.at >= Math.min(until, this.last)) { this.at = Math.min(until, this.last); this.by = 0; } }
    else if (this.by < 0) { this.rate = this.at > this.ground ? this.rate + dt * 24 : 1.9; this.at -= dt * this.rate; if (this.at < 0) { this.at = -1; this.by = 0; } }
    this.draw();
  }
}

const places = $$("[data-place]").map((el) => new Place(el, el.dataset.place as Id));
/** The scene that is up, and the one that is asked for: `null` is the plain ground. `until` is where he stops on his way in. */
let up: Place | null = null, want: Place | null = null, until = Infinity, last = 0, turning = false, told: (() => void)[] = [];
const run = () => { if (turning) return; turning = true; last = performance.now(); requestAnimationFrame(tick); };
/**
 * One world at a time. He gets up and jumps; when his feet have left the ground the scene gives way to the plain ground, and out of that comes the next one, into which he falls.
 * Whatever the hand does in between, the way goes on from where it stands.
 */
function tick(now: number) {
  // The first picture may carry an earlier time than the call for it.
  const dt = clamp((now - last) / 1000, 0, 0.034), still = reducedMotion(); last = now; if (menu.hidden && !menu.classList.contains("is-shutting")) { turning = false; return; }
  if (up !== want) {
    if (up) { up.leave(); if (up.at < up.ground * 0.62) { turn?.(); up.see(still ? 0 : Math.max(0, up.seen - dt / OUT)); } }
    if (!up || up.seen <= 0) { up = want; }
  } else if (up?.loaded) { if (up.seen < 1) up.see(still ? 1 : Math.min(1, up.seen + dt / IN)); if (up.seen > 0.3) up.enter(); }
  // Whoever is still on his way out passes in front of the scene that comes.
  for (const p of places) { p.step(dt, p === up ? until : Infinity); if (p !== up) p.see(p.seen); p.el.style.zIndex = p === up ? "0" : "1"; }
  const calm = up === want && (!up || (up.seen >= 1 && !up.by && up.at >= 0)) && places.every((p) => p === up || p.at < 0);
  if (calm) { turning = false; for (const f of told.splice(0)) f(); } else requestAnimationFrame(tick);
}
/** Settled once everything has come to rest. */
const calm = () => new Promise<void>((done) => { told.push(done); run(); });
addEventListener("resize", () => { if (menu.hidden || !up) return; void up.load().then(() => { up!.draw(); run(); }); });

/** The ground and the words change colour together, at the moment the scene over them begins to go. */
let turn: (() => void) | null = null;
const ground = (id: string, dark: boolean, bare = false) => { menu.dataset.up = id; turn = () => { turn = null; menu.classList.toggle("is-dark", dark); menu.classList.toggle("is-sky", bare); }; if (!up || up.id === id) turn(); };
export function show(id: string, short = false) {
  const to = places.find((p) => p.id === id)!; until = short ? to.sat : Infinity; ground(id, to.dark); want = to; void to.load().then(run); return calm();
}
/** He jumps out of the scene that is up, and only the ground is left on which the page that comes begins. */
export function away(id: string) { ground(id, id === "film" && sky === "night", id === "film"); want = null; return calm(); }
/** True when he sits, stands or waves in this scene already. */
export const isIn = (id: string) => up === want && up?.id === id && up.seen >= 1 && up.at >= up.sat;
export const rest = () => { up = want = turn = null; until = Infinity; menu.classList.remove("is-sky"); places.forEach((p) => p.clear()); for (const f of told.splice(0)) f(); };
/** The other scenes come after the one that is needed now. */
export const loadRest = () => void want?.load().then(() => places.reduce((p, q) => p.then(() => q.load()), Promise.resolve()));

/** The desk as it stands, as one picture, where it lies in the window, and which part of the film's picture it is: the film takes over from it. */
export function desk(): Carried | null {
  if (!up?.still.naturalWidth) return null;
  const { size: [w, h], view } = up.moves, c = document.createElement("canvas"); c.width = w; c.height = h; up.measure();
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(up.still, 0, 0, w, h); up.paint(g); const { k, x, y } = up.fit();
  return { picture: c.toDataURL("image/jpeg", 0.9), size: [w, h], at: [x, y, k], view: view! };
}
/** Him in the air, about where the page that comes shows him first. */
export async function floating(id: string): Promise<Carried | null> {
  if (id !== "film" && id !== "work") return null;
  const key = id === "film" && sky === "night" ? "air-film-night" : `air-${id}` as const, tall = innerHeight > innerWidth * 1.05, { size, ref, from: [low, high] } = moves[key][tall ? "tall" : "wide"], H = innerHeight;
  try {
    const blob = await (await fetch(asset(`media/menu/${key}${tall ? "-tall" : ""}.webp`))).blob(), picture = await new Promise<string>((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result)); r.onerror = no; r.readAsDataURL(blob); });
    const k = ((low[1] - high[1]) * H) / (ref[0][1] - ref[1][1]), x = id === "work" ? low[0] * innerWidth : innerWidth / 2 + low[0] * H; return { picture, size, ref, at: [x - ref[0][0] * k, low[1] * H - ref[0][1] * k, k] };
  } catch { return null; }
}
