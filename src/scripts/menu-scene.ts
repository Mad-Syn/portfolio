import moves from "../data/menu-moves.json";
import { $, $$, reducedMotion } from "./util";

type Id = keyof typeof moves;
interface Moves { size: number[]; frames: number[][] }
/** He is drawn from sheets of pictures, twenty a second (scripts/menu_stills.mjs). The way in, played backwards and faster, is the way out: he gets up at once, and jumps up and away. */
const FPS = 20, RISE = 4.6, JUMP = 2.4, GROUND = 16;
const upright = matchMedia("(orientation: portrait)");

/** One of the four scenes: a still picture, and a canvas over it on which he comes and goes. */
class Place {
  readonly canvas: HTMLCanvasElement; readonly still: HTMLImageElement; private sheet: ImageBitmap | HTMLImageElement | null = null; private tall: boolean | null = null; private ready: Promise<void> | null = null;
  /** Where he is on his way in, in frames; -1 while he is not there. `by` is how fast that changes. */
  at = -1; by = 0; private drawn = -2; private timer = 0; private W = 0; private H = 0;
  constructor(readonly el: HTMLElement, readonly id: Id) { this.canvas = $<HTMLCanvasElement>("canvas", el)!; this.still = $<HTMLImageElement>("img", el)!; }
  get moves(): Moves { return moves[this.id][upright.matches ? "tall" : "wide"]; }
  get last() { return this.moves.frames.length - 1; }

  /** Fetches the picture and the sheet that fit the window as it stands now. */
  load() {
    if (this.tall === upright.matches && this.ready) return this.ready;
    this.tall = upright.matches; this.still.loading = "eager"; const sheet = new Image(); sheet.src = this.tall ? this.canvas.dataset.tall! : this.canvas.dataset.wide!; this.sheet = null;
    // Unpacked ahead of time, so that his first step costs nothing. Where memory is short for that, the picture itself will do.
    const there = new Promise<void>((yes, no) => { sheet.onload = () => yes(); sheet.onerror = no; });
    return (this.ready = there.then(() => createImageBitmap(sheet)).catch(() => (sheet.naturalWidth ? sheet : Promise.reject(new Error("no sheet")))).then((pictures) => { if (this.tall === (sheet.src === new URL(this.canvas.dataset.tall!, location.href).href)) { this.sheet = pictures; this.drawn = -2; } }, () => { this.ready = null; }));
  }
  /** Falls in from above, after `wait` milliseconds. */
  enter(wait = 0) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.load().then(() => { if (!this.el.classList.contains("is-up")) return; if (reducedMotion()) { this.at = this.last; this.by = 0; } else if (this.by <= 0) { this.at = Math.max(0, this.at); this.by = 1; } run(); }), wait);
  }
  leave() { clearTimeout(this.timer); if (this.at >= 0) { this.by = -1; run(); } }
  clear() { clearTimeout(this.timer); this.at = -1; this.by = 0; this.draw(); }

  /** How the still picture lies in the window: `object-fit: cover`, held at the right, or at the foot on an upright screen. */
  fit() { const [w, h] = this.moves.size, k = Math.max(this.W / w, this.H / h); return { k, x: upright.matches ? (this.W - w * k) / 2 : this.W - w * k, y: upright.matches ? this.H - h * k : (this.H - h * k) / 2 }; }
  measure() { this.W = this.el.offsetWidth; this.H = this.el.offsetHeight; const r = Math.min(devicePixelRatio, 2), w = Math.round(this.W * r), h = Math.round(this.H * r); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.drawn = -2; } }
  paint(g: CanvasRenderingContext2D, ratio: number) {
    const f = this.moves.frames[Math.round(this.at)]; if (this.at < 0 || !this.sheet || !f) return;
    const { k, x, y } = this.fit(); g.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio); g.imageSmoothingQuality = "high"; g.drawImage(this.sheet, f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7]);
  }
  draw() {
    this.measure(); const now = this.at < 0 ? -1 : Math.round(this.at); if (now === this.drawn || !this.W) return; this.drawn = now;
    const g = this.canvas.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.paint(g, this.canvas.width / this.W);
  }
  /** One step of the clock. False once he has arrived or is gone. */
  step(dt: number) {
    if (!this.by) return false; this.at += dt * FPS * (this.by > 0 ? 1 : this.at > GROUND ? -RISE : -JUMP);
    if (this.at >= this.last) { this.at = this.last; this.by = 0; } else if (this.at < 0) { this.at = -1; this.by = 0; }
    this.draw(); return this.by !== 0;
  }
}

const places = $$("[data-place]").map((el) => new Place(el, el.dataset.place as Id)), menu = $("[data-menu]")!;
let up: Place | null = null, order = 0, last = 0, turning = false;
function run() { places.forEach((p) => p.draw()); if (turning) return; turning = true; last = performance.now(); requestAnimationFrame(tick); }
function tick(now: number) { /* The first picture may carry an earlier time than the call for it. */ const dt = Math.min(Math.max(0, now - last) / 1000, 0.05); last = now; turning = places.map((p) => p.step(dt)).some(Boolean) && !menu.hidden; if (turning) requestAnimationFrame(tick); }
const redraw = () => { if (menu.hidden || !up) return; void up.load().then(() => { if (up!.by >= 0 && up!.at >= 0) { up!.at = up!.last; up!.by = 0; } up!.draw(); }); };
addEventListener("resize", redraw);

/** He jumps out of the scene that is up, the new one comes over it, and he falls into that. */
export function show(id: string, come = true) {
  const to = places.find((p) => p.id === id)!; if (to === up) return;
  const from = up, there = !!from && from.at >= 0; up = to; menu.classList.toggle("is-jumping", there); menu.dataset.up = id; from?.leave(); void to.load();
  places.forEach((p) => p.el.classList.toggle("is-up", p === to)); to.el.style.zIndex = String(++order);
  // The scene before lies under the new one until that covers it.
  if (from) { from.el.classList.add("was-up"); setTimeout(() => { if (from !== up) { from.el.classList.remove("was-up"); from.clear(); } }, there ? 860 : 620); }
  to.el.classList.remove("was-up"); if (come) to.enter(there ? 480 : 60);
}
export const isUp = (id: string) => up?.id === id;
/** He jumps out of the scene that is up. Settled when he is gone. */
export const jump = () => new Promise<void>((done) => { up?.leave(); const end = performance.now() + 1300, look = () => (!up || up.at < 0 || performance.now() > end ? done() : void requestAnimationFrame(look)); look(); });
export const rest = () => { places.forEach((p) => { p.clear(); p.el.classList.remove("is-up", "was-up"); }); up = null; order = 0; };
/** The other scenes come after the one that is needed now. */
export const loadRest = () => void up?.load().then(() => places.reduce((p, q) => p.then(() => q.load()), Promise.resolve()));

/** The scene as it stands, as one picture: the next page begins with it. */
export function picture() {
  if (!up || !up.still.naturalWidth) return null;
  const r = Math.min(devicePixelRatio, 1.5), W = menu.clientWidth, H = menu.clientHeight, c = document.createElement("canvas"); c.width = Math.round(W * r); c.height = Math.round(H * r); up.measure();
  const g = c.getContext("2d")!, [w, h] = up.moves.size, { k, x, y } = up.fit(); g.fillStyle = up.id === "lab" ? "#0f0f0f" : "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.setTransform(k * r, 0, 0, k * r, x * r, y * r); g.drawImage(up.still, 0, 0, w, h); up.paint(g, r);
  return c.toDataURL("image/jpeg", 0.86);
}
