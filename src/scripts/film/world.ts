import { CanvasTexture, Color, DoubleSide, FrontSide, type Group, LinearFilter, LinearMipmapLinearFilter, type Material, type Mesh, type MeshStandardMaterial, type Object3D, SRGBColorSpace, Texture, TextureLoader } from "three";
import { asset } from "../../lib/asset";
import type { Actor, Act } from "./Actor";
import type { Camera } from "./Camera";
import type { Lattice } from "./Lattice";
import type { Stage } from "./Stage";

export const CYAN = new Color("#1f9ab8");

/** Where everything stands along the way, in metres. Only the name changes its length: one line on a wide screen, two on a tall one. */
export function plan(tall: boolean) {
  const start = 6.5, long = tall ? 18.4 : 35, /* The rectorate stands across the way, and the wall of his thesis behind it. */ campus = start + long + 31, wall = campus + 17, thick = 2.4;
  const w = 5.2, gap = 3.2, first = wall + thick + 9.4;
  const levels = [0, 1, 2].map((i) => ({ x: first + i * (w + gap), w, h: w * 0.625, top: 1.1 * (i + 1) }));
  // The podium is as wide as the photograph on it: sixteen to nine.
  const last = { x: levels[2].x + w, w: 6.8, h: 6.8 * 0.566, top: levels[2].top + 1.035 };
  const floor = last.top, edge = last.x + last.w;
  return {
    tall, start, long, campus, wall, thick, levels: [...levels, last], floor, edge, /* He sits in the ring of his projects, goes on to the two doors, teaches, and walks along the wall of photographs; at its end the camera rises. */ ring: edge + 9, shut: edge + 21, open: edge + 27.6, hall: edge + 38.2, gallery: edge + 56, last: edge + 56 + 42,
    from: -13,
    name: tall ? [{ text: "MUHA", x: start, z: -6.0, w: long, h: 4.5 }, { text: "MMAD", x: start, z: 1.5, w: long, h: 4.5 }] : [{ text: "MUHAMMAD", x: start, z: -2.35, w: long, h: 4.7 }],
  };
}
export type Plan = ReturnType<typeof plan>;

/** Numbers that the action sets and the world follows: each has a value on screen and a value it is on its way to. */
export class Effects {
  readonly now: Record<string, number> = {};
  private goal: Record<string, number> = {}; private pace: Record<string, number> = {};
  /** `pace` is how much of the way is covered per second; 0 jumps. */
  to(key: string, value: number, pace = 3) { this.goal[key] = value; this.pace[key] = pace; if (this.now[key] === undefined || !pace) this.now[key] = value; }
  get(key: string) { return this.now[key] ?? 0; }
  aim(key: string) { return this.goal[key] ?? 0; }
  update(dt: number) { for (const k in this.goal) { const d = this.goal[k] - this.now[k], s = this.pace[k] * dt; if (d) this.now[k] = Math.abs(d) <= s ? this.goal[k] : this.now[k] + Math.sign(d) * s; } }
}

export interface Film {
  him: Actor; cam: Camera; stage: Stage; lattice: Lattice; fx: Effects; plan: Plan;
  /** The one at the desk. He is there from the start and types; the camera only has to arrive. */
  twin: Actor;
  sound(kind: "land" | "step" | "hit" | "pass" | "hop" | "level" | "door" | "line" | "row" | "wave" | "chip"): void;
  /** True while the reader is still inside the running beat. */
  staying(): boolean;
  /** Gets the graphics card ready for something that came later, a part in every frame. */
  prepare(o: Object3D): void;
  /** Lets the camera go on before the running beat is over. */
  free(): void;
  readonly S: number;
}
/** A moment of the story. It begins when the page reaches `from`; `end` is how the stage looks once it is over. */
export interface Beat {
  name: string; from: number; play(f: Film): Act; end(f: Film): void;
  /** The camera does not go past this place until he is done here, or until he calls `free()`: what he does must be seen, however the page is scrolled. */
  hold?: number;
  /** How much faster he acts when the page is ahead of him, and how many screens it may be ahead before the film cuts. */
  hurry?: number; late?: number;
}
export interface Scene { group?: Object3D; beats: Beat[]; props?(f: Film, props: Group): void; update?(f: Film, dt: number, time: number): void }

export const find = (g: Object3D, name: string) => { const o = g.getObjectByName(name); if (!o) throw new Error(`${name} is missing`); return o; };
export const paint = (o: Object3D, fn: (m: MeshStandardMaterial) => void) => o.traverse((c) => { const m = (c as Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => fn(x as MeshStandardMaterial)); });
export const shadows = (o: Object3D, cast = true, receive = true) => o.traverse((c) => { c.castShadow = cast; c.receiveShadow = receive; });

const shades = new Map<string, Promise<Texture>>();
/** Lays the baked shade of a large thing over its paint (see scripts/build_sets.py). Its coordinates are the model's own, counted from the top. */
export function shade(o: Object3D, path: string) {
  let t = shades.get(path); if (!t) shades.set(path, (t = new TextureLoader().loadAsync(asset(path)).then((x) => { x.flipY = false; x.anisotropy = 8; return x; })));
  // The things of one file share their paints, and each has a shade of its own.
  const own = new Map<Material, MeshStandardMaterial>(); o.traverse((c) => { const m = (c as Mesh).material as MeshStandardMaterial | undefined; if (!m) return; let mine = own.get(m); if (!mine) own.set(m, (mine = m.clone())); (c as Mesh).material = mine; });
  void t.then((map) => { for (const m of own.values()) { m.map = map; m.needsUpdate = true; } });
}

/** Whether a thing throws a shadow at the moment. Where nobody could see it, the shadow map is spared the work. */
const casting = new WeakMap<Object3D, { on: boolean; all: Object3D[] }>();
export function casts(o: Object3D, on: boolean) {
  let c = casting.get(o);
  if (!c) { const all: Object3D[] = []; o.traverse((x) => { if (x.castShadow) all.push(x); }); casting.set(o, (c = { on: true, all })); }
  if (c.on !== on) { c.on = on; for (const x of c.all) x.castShadow = on; }
}
const outsides = new WeakMap<Material, Material>();
/** For things that are closed all round: their inside is never seen, so it is not drawn. */
export const closed = <T extends Object3D>(o: T) => { o.traverse((c) => { const m = (c as Mesh).material as Material | undefined; if (!m) return; let out = outsides.get(m); if (!out) { out = m.clone(); out.side = FrontSide; out.shadowSide = DoubleSide; outsides.set(m, out); } (c as Mesh).material = out; }); return o; };

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8;
  return t;
}
export const picture = (path: string): Promise<Texture> => new TextureLoader().loadAsync(asset(path)).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; });
export const map = (v: number, a: number, b: number, c: number, d: number) => c + (d - c) * Math.min(1, Math.max(0, (v - a) / (b - a)));
