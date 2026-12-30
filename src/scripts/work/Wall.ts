import { DataTexture, Group, type Mesh as M, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Texture, Vector3, type WebGLRenderer } from "three";
import { clamp } from "../util";
import { Wheel } from "./Wheel";

export interface Photo { src: string; w: number; h: number }
interface Print { mesh: M<PlaneGeometry, MeshBasicMaterial>; w: number; h: number; on: number; hover: number; ready: boolean; box: [number, number, number, number] }
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, c = new Vector3();
/** Grows from 0 to 1, and grow(t) + grow(1 - t) is always 1. */
const grow = (t: number) => t * t * (3 - 2 * t);
/** Everything is counted in widths of the photograph in front: the radius of the circle, how far its middle lies in front of the page, and how far its bent edges come forward. */
const R = 1.19, MID = 0.51, BEND = R * 1.25 - Math.sqrt((R * 1.25) ** 2 - 0.25);
/** How the wall hangs, in metres: the height of its middle on the screen, the width in front, the width of all others, the air between two, and the way from the front to the next place. */
interface Hang { y: number; front: number; side: number; gap: number; apart: number }
/** Half of the window's width and the margin of the page, the free band between the words (its middle and height), how far down he may sit above the Back button and beside it, and where that button ends, all in metres; and whether there is room for one photograph only. */
export interface Space { half: number; edge: number; mid: number; high: number; low: number; lower: number; back: number; one: boolean }

/** Stands in until a photograph has arrived, so that the shader for photographs is ready long before. */
const blank = new DataTexture(new Uint8Array(4), 1, 1); blank.colorSpace = SRGBColorSpace; blank.needsUpdate = true;

/** The photographs stand on the inside of a circle, so the visitor is in the middle of it. Each is bent along that circle like a print. */
export class Wall {
  private place: Hang = { y: 0.4, front: 8, side: 4, gap: 0.6, apart: 6.6 };
  readonly group = new Group(); readonly wheel: Wheel; over = -1; private prints: Print[]; private asked = false;
  constructor(private readonly photos: Photo[]) {
    this.wheel = new Wheel(photos.length);
    this.prints = photos.map((p) => {
      // All are equally wide, so the distances between them are the same whatever stands next to each other.
      const w = 1, h = p.h / p.w, g = new PlaneGeometry(w, h, 24, 1), at = g.attributes.position;
      for (let i = 0; i < at.count; i++) at.setZ(i, R * 1.25 - Math.sqrt((R * 1.25) ** 2 - at.getX(i) ** 2));
      const mesh = new Mesh(g, new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, fog: false, map: blank })); mesh.visible = false; this.group.add(mesh);
      return { mesh, w, h, on: 0, hover: 0, ready: false, box: [0, 0, 0, 0] };
    });
  }
  /** Fetches the pictures, the front one first, and hands them to the graphics card one by one. */
  async hang(gl: WebGLRenderer) {
    if (this.asked) return; this.asked = true;
    const n = this.photos.length, order = this.photos.map((_, i) => i).sort((a, b) => Math.min(a, n - a) - Math.min(b, n - b));
    for (const i of order) try {
      const img = new Image(); img.src = this.photos[i].src; await img.decode();
      const map = new Texture(img); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; gl.initTexture(map);
      const it = this.prints[i]; it.mesh.material.map = map; it.mesh.material.needsUpdate = true; it.ready = true; await new Promise(requestAnimationFrame);
    } catch { /* The caption still says what it shows. */ }
  }
  get hung() { return this.prints.filter((p) => p.ready).length; }
  /**
   * The photograph in front takes what the words leave free. Its two neighbours reach exactly to the margins of the page, where the name and the menu begin,
   * and it makes room for them if it has to. On a tall screen it is as wide as the words, and they wait outside.
   */
  fit({ half, edge, mid, high, low, lower, back, one }: Space, away: number) {
    const gap = one ? 0.16 : 0.075, seen = Math.max(0.5, Math.min(high * (4 / 3), (half - edge) * 2)); let front = (seen * away) / (away - seen * (R - MID - BEND));
    /** Where an edge of a neighbour of this width lands on the screen, the outer one or (-1) the inner one, and how large a metre is there. */
    const rim = (side: number, s = 1) => { const b = (0.5 + gap + side / 2) / R, z = MID - R * Math.cos(b) + ((s * side) / 2) * Math.sin(b), m = (front * away) / (away - z * front); return { x: (R * Math.sin(b) + ((s * side) / 2) * Math.cos(b)) * m, m }; }, outer = (side: number) => rim(side).x;
    let lo = 0.36, hi = 0.56; if (!one) for (let i = 0; i < 40 && outer(lo) > half - edge; i++) front *= 0.98;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (outer(m) < half - edge) lo = m; else hi = m; }
    const side = lo * front; this.place = { y: mid, front, side, gap: gap * front, apart: (front + side) / 2 + gap * front };
    // He sits below the left neighbour, in line with it, and looks at the photographs. In a low window there is more room beside it, at the margin.
    const o = rim(lo), i = rim(lo, -1), air = 0.3, x = (o.x + i.x) / 2, room = mid - 0.375 * lo * o.m - air, size = (s: { w: number; h: number }) => Math.min(s.w / 2.83, s.h / 2.25, 1.05);
    const at = [{ x, low, w: o.x - i.x, h: room - low }, { x, low: lower, w: Math.min(o.x - i.x, 2 * (back - air / 2 - x)), h: room - lower }, { x: (half - edge + o.x) / 2, low, w: half - edge - o.x - air, h: mid + high / 2 - low }].reduce((a, b) => (size(b) > size(a) ? b : a));
    this.seat = { x: -at.x, low: at.low, size: Math.max(0.001, size(at)) };
  }
  /** Where he sits on this screen, and how large he is, seen at the middle of the ring. */
  seat = { x: -6, low: -4, size: 0.9 };
  /** Way along the circle to a photograph `off` places from the front. In every moment of a turn there is the same air between two of them, because what one loses in width the next one gains. */
  private way(off: number) {
    const { front, side, gap, apart } = this.place, n = Math.abs(off), v = n - 1;
    return Math.sign(off) * (n <= 1 ? n * apart : n <= 2 ? v * apart + (side + (front - side) * grow(1 - v)) / 2 + gap + side / 2 : apart + v * (side + gap));
  }
  /** `there` is how far the wall has come (0 to 1), and `deep` the height of the canvas. */
  update(dt: number, there: number, lens: PerspectiveCamera, w: number, h: number, deep: number) {
    this.group.visible = there > 0.002; if (!this.group.visible) return;
    const { y, front, side: small } = this.place, radius = R * front, middle = MID * front, away = lens.position.z;
    this.prints.forEach((p, i) => {
      const off = this.wheel.angle(i) / this.wheel.step, a = this.way(off) / radius, came = ease((there - 0.28 - 0.05 * Math.min(3, Math.abs(off))) / 0.57), side = a < 0 ? -1 : 1, b = a + side * (1 - came) * 0.9, close = grow(1 - Math.min(1, Math.abs(off))), far = Math.abs(b) > 1.35;
      p.on += (+p.ready - p.on) * (1 - Math.exp(-dt * 6)); p.hover += (+(this.over === i) - p.hover) * (1 - Math.exp(-dt * 8));
      p.mesh.visible = p.ready && !far && came > 0.002; if (!p.mesh.visible) { p.box = [0, 0, 0, 0]; return; }
      const s = (small + (front - small) * close) * (1 + 0.02 * p.hover), z = middle - radius * Math.cos(b);
      // All hang at one height on the screen, however far away they are.
      p.mesh.position.set(radius * Math.sin(b), (y * (away - z)) / away - (1 - came) * 1.5, z); p.mesh.rotation.y = -b; p.mesh.scale.setScalar(s);
      // Three are up at a time. The next one comes in while the wall turns, so no half photograph stands at the edge of the window.
      p.mesh.material.opacity = came * p.on * (0.78 + 0.22 * Math.max(close, p.hover)) * grow(clamp((1.75 - Math.abs(off)) / 0.7, 0, 1)); if (p.mesh.material.opacity < 0.01) { p.mesh.visible = false; p.box = [0, 0, 0, 0]; return; }
      // Where it is on the screen, for the hand.
      c.copy(p.mesh.position).project(lens); const k = (away / (away - z)) * (h / 10) * s * 0.5; p.box = [((c.x + 1) / 2) * w, ((1 - c.y) / 2) * deep, p.w * k * Math.cos(b), p.h * k];
    });
  }
  under(x: number, y: number) { return this.prints.findIndex((p) => Math.abs(x - p.box[0]) < p.box[2] && Math.abs(y - p.box[1]) < p.box[3]); }
  press(x: number, y: number) { const i = this.under(x, y); if (i >= 0) this.prints[i].hover = -2; }
  /** The hand moves the wall by this many pixels. */
  angle(px: number, h: number) { return (px / (h / 10) / (this.place.apart * 0.76)) * this.wheel.step; }
  get front() { return this.prints[Math.max(0, this.wheel.front)].mesh.position; }
}
