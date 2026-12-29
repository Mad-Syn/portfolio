import { DataTexture, Group, type Mesh as M, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Texture, Vector3, type WebGLRenderer } from "three";
import { clamp } from "../util";
import { Wheel } from "./Wheel";

export interface Photo { src: string; w: number; h: number }
interface Print { mesh: M<PlaneGeometry, MeshBasicMaterial>; w: number; h: number; on: number; hover: number; ready: boolean; box: [number, number, number, number] }
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, c = new Vector3();
/** Radius of the circle, how far its middle lies in front of the page, and how high a photograph is before it is enlarged in front. */
const R = 10.5, MID = 4.5, HIGH = 3.45;
/** The angle between two neighbours. It does not depend on how many there are: those that do not fit round the visitor wait out of sight. */
const APART = 0.571;

/** Stands in until a photograph has arrived, so that the shader for photographs is ready long before. */
const blank = new DataTexture(new Uint8Array(4), 1, 1); blank.colorSpace = SRGBColorSpace; blank.needsUpdate = true;

/** The photographs stand on the inside of a circle, so the visitor is in the middle of it. Each is bent along that circle like a print. */
export class Wall {
  readonly group = new Group(); readonly wheel: Wheel; over = -1; private prints: Print[]; private asked = false;
  constructor(private readonly photos: Photo[]) {
    this.wheel = new Wheel(photos.length);
    this.prints = photos.map((p) => {
      const h = HIGH * Math.sqrt(4 / 3 / (p.w / p.h)), w = (h * p.w) / p.h, g = new PlaneGeometry(w, h, 24, 1), at = g.attributes.position;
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
  /** The size at which a photograph in the usual 4:3, enlarged in front, is `high` metres high. */
  static sizeFor(high: number) { const full = HIGH * 1.92, away = 18.66; return (high * away) / Math.max(0.1, full * away - (R - MID) * high); }
  /** `there` is how far the wall has come (0 to 1), `size` how large it is, `y` the height of its middle on the screen, `high` the most a photograph may cover, and `deep` the height of the canvas. */
  update(dt: number, there: number, size: number, y: number, high: number, lens: PerspectiveCamera, w: number, h: number, deep: number) {
    this.group.visible = there > 0.002; if (!this.group.visible) return;
    this.prints.forEach((p, i) => {
      const off = this.wheel.angle(i) / this.wheel.step, a = off * APART, came = ease((there - 0.28 - 0.05 * Math.min(3, Math.abs(off))) / 0.57), side = a < 0 ? -1 : 1, b = a + side * (1 - came) * 0.9, close = Math.cos(clamp(off, -1, 1) * Math.PI * 0.5) ** 3, far = Math.abs(b) > 1.35;
      p.on += (+p.ready - p.on) * (1 - Math.exp(-dt * 6)); p.hover += (+(this.over === i) - p.hover) * (1 - Math.exp(-dt * 8));
      p.mesh.visible = p.ready && !far && came > 0.002; if (!p.mesh.visible) { p.box = [0, 0, 0, 0]; return; }
      const s = Math.min(size * (1 + 0.92 * close), (high * (1 + ((R - MID) * size) / lens.position.z)) / p.h) * (1 + 0.02 * p.hover), z = (MID - R * Math.cos(b)) * size, away = lens.position.z;
      p.mesh.position.set(R * Math.sin(b) * size, (y * (away - (MID - R) * size)) / away - (1 - came) * 1.5, z); p.mesh.rotation.y = -b; p.mesh.scale.setScalar(s);
      p.mesh.material.opacity = came * p.on * (0.42 + 0.58 * Math.max(close, p.hover * 0.7));
      // Where it is on the screen, for the hand.
      c.copy(p.mesh.position).project(lens); const k = (away / (away - z)) * (h / 10) * s * 0.5; p.box = [((c.x + 1) / 2) * w, ((1 - c.y) / 2) * deep, p.w * k * Math.cos(b), p.h * k];
    });
  }
  under(x: number, y: number) { return this.prints.findIndex((p) => Math.abs(x - p.box[0]) < p.box[2] && Math.abs(y - p.box[1]) < p.box[3]); }
  press(x: number, y: number) { const i = this.under(x, y); if (i >= 0) this.prints[i].hover = -2; }
  /** The hand moves the wall by this many pixels. */
  angle(px: number, size: number, h: number) { return ((px / (R * size * 0.76 * (h / 10))) * this.wheel.step) / APART; }
  get front() { return this.prints[Math.max(0, this.wheel.front)].mesh.position; }
}
