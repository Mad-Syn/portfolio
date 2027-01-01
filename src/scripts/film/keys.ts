import { PerspectiveCamera, Vector3 } from "three";
import type { Between, Key, Room } from "./Camera";
import { at, type SceneName } from "./pace";
import { round } from "./scenes/ring";
import type { Plan } from "./world";

type Point = [number, number, number];
/** At his desk: how high the top of his hair is, and how far behind the middle of the desk he sits. */
const HEAD = 1.5, SITS = -0.36;
/** The camera's way through the film: one set for wide screens, one for tall ones. Lenses are in millimetres, as on a full-frame camera. */
export function cameraKeys(p: Plan, desk: { scale: number; origin: Vector3; middle: Vector3 }): Key[] {
  const o = round(p), { gallery, last, campus, wall, thick, start, long, floor, open, levels } = p, back = wall + thick, name = start + long / 2, { middle: m } = desk, podium = levels[3], k = desk.scale / 4210;
  const on = (x: number, y: number, z: number): Point => [desk.origin.x + x * desk.scale, desk.origin.y + y * desk.scale, desk.origin.z + z * desk.scale];
  /** He carries the camera, his face does, or the world. The first two numbers are the scene and the screens into it. */
  const him = (scene: SceneName, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm });
  const face = (scene: SceneName, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm, anchor: "face" });
  const world = (scene: SceneName, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm, anchor: "world" });
  /** Counted from the middle of the podium's upper edge. */
  const stand = (scene: SceneName, q: number, [x, y, z]: Point, [a, b, c]: Point, mm: number) => world(scene, q, [podium.x + podium.w / 2 + x, podium.top + y, z], [podium.x + podium.w / 2 + a, podium.top + b, c], mm);
  /** On a tall screen: what has to be seen, from this to that share of the height, stays clear of the words above and below it. */
  const clear = (key: Key, box: Room["box"], above?: string, below?: string): Key => ({ ...key, room: { box, above, below } });
  /** The desk as a whole, for wide screens: its corners, its feet, his head and the lamp, as this camera sees them. */
  const whole = (scene: SceneName, q: number, from: Point, to: Point, mm: number): Key => {
    const eye = new PerspectiveCamera((2 * Math.atan(12 / mm) * 180) / Math.PI, 1, 0.01, 50), v = new Vector3(), box: Between["box"] = [9, -9, 9, -9]; eye.position.set(...from); eye.lookAt(...to); eye.updateMatrixWorld();
    for (const x of [-0.8, 0.8]) for (const [y, z] of [[0.735, 0.37], [0.735, -0.37], [0, 0.345], [0, -0.345], [HEAD, SITS]] as const) { v.set(y === HEAD ? 0 : x, y, z).project(eye); box[0] = Math.min(box[0], v.x / 2); box[1] = Math.max(box[1], v.x / 2); box[2] = Math.min(box[2], -v.y / 2); box[3] = Math.max(box[3], -v.y / 2); }
    return { ...world(scene, q, on(...from), on(...to), mm), between: { above: "contact-head", below: "contact-ends", box } };
  };
  return p.tall ? [
    clear(him("fall", 0, [0.5, 1.30, 5.5], [0, 1.46, 0], 31), [0.47, 0.89], "title"), clear(him("fall", 0.86, [-0.75, 1.45, 5.2], [0.05, 1.33, 0], 33), [0.47, 0.88], "title"),
    him("name", 0, [-2.6, 2.3, 7.4], [0.9, 1.5, 0], 30), clear(world("name", 0.42, [name, 44, 4.0], [name, 0, -1.2], 24), [0.36, 0.7]), clear(world("name", 1.02, [name, 46, 2.0], [name, 0, -1.2], 24), [0.36, 0.7]),
    clear(world("its", 0.30, [campus - 34, 1.8, 3.4], [campus - 4, 7.4, 0], 27), [0.31, 0.9], "its"), clear(world("its", 1.22, [campus - 31, 1.6, 2.4], [campus - 4, 7.4, 0], 27), [0.31, 0.9], "its"), him("its", 1.62, [-4.2, 1.6, 0.4], [3.0, 1.9, 0], 25),
    clear(him("barrier", 0, [-7.4, 2.6, 3.0], [2.0, 2.6, -0.2], 25), [0.2, 0.95], "wall"), clear(him("barrier", 0.55, [-6.6, 2.3, 3.4], [1.6, 2.55, -0.1], 25), [0.2, 0.95], "wall"), face("barrier", 0.85, [1.55, 0.02, 0.62], [0, 0.10, 0], 46), face("barrier", 1.05, [1.75, 0.04, 0.80], [0, 0.10, 0], 44),
    clear(world("barrier", 1.32, [back + 14.5, 3.2, 2.0], [back + 1.0, 1.7, 0.4], 26), [0.27, 0.68], undefined, "number"), clear(world("barrier", 2.38, [back + 15.5, 3.4, 2.6], [back + 1.0, 1.7, 0.4], 26), [0.27, 0.68], undefined, "number"),
    him("barrier", 2.56, [0.4, 1.6, 11.5], [1.0, 0.8, 0], 26), clear(him("levels", 0, [1.2, 1.9, 13.2], [0.95, 1.95, 0], 26), [0.5, 0.96], "level-1"), clear(him("levels", 0.95, [0.9, 2.0, 13.4], [0.95, 1.95, 0], 26), [0.5, 0.96], "level-1"),
    him("levels", 1.35, [0.9, 0.34, 4.6], [-0.15, 1.95, 0], 24), clear(him("levels", 1.62, [0.7, 2.0, 13.2], [0.95, 1.95, 0], 26), [0.5, 0.96], "level-2"), clear(him("levels", 2.3, [1.0, 2.0, 13.4], [0.95, 1.95, 0], 26), [0.5, 0.96], "level-2"), clear(him("levels", 3.5, [1.5, 2.3, 13.6], [0.95, 1.95, 0], 26), [0.5, 0.96], "level-3"),
    clear(him("levels", 3.82, [0.6, 1.6, 9.0], [0.8, 1.6, 0], 27), [0.46, 0.95], "medal"), clear(stand("medal", 0.05, [0.5, 1.9, 18.4], [0, 2.9, 0], 25), [0.44, 0.84], "medal"),
    clear(stand("medal", 0.72, [0.3, 2.3, 19.6], [0, 2.9, 0], 25), [0.44, 0.84], "medal"), clear(stand("medal", 1.3, [-0.4, 2.5, 20.0], [0, 2.9, 0], 25), [0.44, 0.84], "medal"),
    world("ring", 0.4, o.eye, o.aim, o.mm), world("ring", 3.0, o.eye, o.aim, o.mm),
    clear(him("ring", 3.42, [-0.28, 2.0, 7.23], [-0.56, 2.0, -0.07], 28), [0.4, 0.88], "scope"), clear(him("door", 0.38, [-0.48, 1.9, 6.63], [-0.56, 1.95, -0.07], 28), [0.4, 0.88], "scope"),
    clear(world("door", 0.84, [open + 0.5, floor + 4.4, 12.2], [open - 0.1, floor + 3.0, 1.6], 28), [0.5, 0.78], "reports"), clear(world("door", 1.80, [open - 0.4, floor + 5.0, 12.6], [open - 0.1, floor + 3.0, 1.8], 28), [0.5, 0.78], "reports"),
    him("door", 2.03, [1.6, 2.2, 10.0], [1.2, 1.9, 0], 28), clear(him("class", 0.06, [1.7, 1.9, 9.6], [1.62, 1.7, -0.4], 27), [0.42, 0.74], "hall"), clear(him("class", 0.28, [1.5, 2.0, 9.9], [1.62, 1.7, -0.4], 27), [0.42, 0.74], "hall"), clear(him("class", 0.86, [0.6, 7.6, 20.5], [1.5, 1.9, 3.2], 32), [0.4, 0.62], "hall"), clear(him("class", 1.32, [0.2, 7.9, 21.0], [1.5, 1.9, 3.2], 32), [0.4, 0.62], "hall"),
    him("class", 1.58, [1.0, 3.6, 12.0], [1.0, 1.9, 0], 30),
    clear(world("gallery", 0.32, [gallery + 1.3, floor + 2.5, 14.0], [gallery + 1.1, floor + 2.5, 0], 31), [0.3, 0.9], "people"), clear(him("gallery", 0.9, [0.7, 2.5, 13.4], [0.5, 2.55, 0], 31), [0.16, 0.82], undefined, "photo"), clear(him("gallery", 3.5, [0.1, 2.5, 13.4], [-0.1, 2.55, 0], 31), [0.16, 0.82], undefined, "photo"),
    him("chip", 0, [1.2, 5.6, 13.0], [1.0, 1.5, 0.6], 30), him("chip", 0.3, [0.8, 38, 11.4], [1.2, 0.5, 6.2], 32), clear(world("chip", 0.58, [m.x + 30 * k, floor + 640 * k, m.z + 420 * k], [m.x, floor + 60 * k, m.z], 30), [0.46, 0.7], "chip"), clear(world("chip", 1.34, [m.x - 20 * k, floor + 660 * k, m.z + 520 * k], [m.x, floor + 60 * k, m.z], 30), [0.46, 0.7], "chip"),
    clear(world("chip", 1.62, on(0, 1.95, 3.10), on(0, 1.62, 0), 30), [0.49, 0.84], "contact"), clear(world("chip", 3.2, on(0, 1.80, 3.00), on(0, 1.62, 0), 30), [0.49, 0.84], "contact"),
  ] : [
    him("fall", 0, [2.9, 1.25, 5.3], [1.55, 1.42, 0], 34), him("fall", 0.85, [0.2, 1.32, 5.3], [1.45, 1.38, 0], 36),
    him("fall", 1.03, [-3.2, 2.0, 5.9], [1.9, 1.15, 0], 30), him("name", 0.12, [-4.6, 3.6, 7.6], [3.2, 0.6, 0], 28), world("name", 0.42, [name, 34, 8.6], [name, 0, 2.2], 34), world("name", 1.02, [name, 36, 5.6], [name, 0, 2.2], 34),
    world("its", 0.30, [campus - 33, 1.7, 5.6], [campus - 4, 6.0, -6.4], 30), world("its", 1.22, [campus - 31, 1.5, 4.0], [campus - 4, 6.3, -5.9], 30), him("its", 1.62, [-3.9, 1.5, 0.6], [3.0, 1.75, 0], 27), him("barrier", 0, [-6.4, 1.9, 4.7], [2.2, 2.70, -0.2], 26), him("barrier", 0.55, [-5.6, 1.8, 5.0], [1.7, 2.62, -0.2], 26), face("barrier", 0.85, [1.50, 0.06, 0.66], [0, -0.02, 0.16], 58), face("barrier", 1.05, [1.72, 0.08, 0.86], [0, -0.02, 0.18], 52),
    world("barrier", 1.4, [back + 10.2, 2.4, 4.6], [back + 1.0, 1.35, 2.7], 27), world("barrier", 2.38, [back + 11.0, 2.7, 3.4], [back + 1.0, 1.35, 2.9], 27),
    him("barrier", 2.56, [-0.6, 1.7, 9.2], [2.6, 1.2, 0], 29), him("levels", 0, [3.2, 0.9, 9.6], [-0.9, -0.35, 0], 30), him("levels", 0.95, [2.2, 1.1, 9.8], [-0.9, -0.35, 0], 30),
    him("levels", 1.35, [1.9, 0.26, 2.7], [-0.85, 0.72, 0], 24), him("levels", 1.62, [0.4, 0.9, 9.8], [-0.9, -0.35, 0], 30), him("levels", 2.3, [1.4, 1.2, 9.8], [-0.9, -0.35, 0], 30), him("levels", 3.5, [2.6, 1.6, 10.0], [-0.9, -0.35, 0], 30),
    him("levels", 3.82, [0.8, 1.2, 6.2], [0.2, 1.1, 0], 30), him("medal", 0.05, [1.10, 0.9, 3.4], [-1.12, 1.42, 0], 30), him("medal", 0.38, [0.65, 0.95, 3.6], [-1.18, 1.42, 0], 30),
    stand("medal", 0.72, [-1.4, 1.5, 15.0], [-4.3, 0.85, 0], 30), stand("medal", 1.3, [-2.8, 1.7, 15.4], [-4.3, 0.85, 0], 30),
    world("ring", 0.4, o.eye, o.aim, o.mm), world("ring", 3.0, o.eye, o.aim, o.mm),
    him("ring", 3.42, [1.07, 1.95, 5.83], [0.87, 1.72, -0.07], 32), him("door", 0.38, [0.92, 1.85, 5.33], [0.84, 1.70, -0.07], 32),
    world("door", 0.84, [open + 3.4, floor + 3.3, 7.4], [open + 2.1, floor + 1.35, 0.7], 32), world("door", 1.80, [open + 3.0, floor + 4.1, 8.0], [open + 2.2, floor + 1.25, 0.8], 32),
    him("door", 2.03, [2.2, 2.0, 7.4], [0.2, 2.1, 0], 30), him("class", 0.06, [0.5, 1.75, 6.4], [0.02, 2.14, -0.4], 32), him("class", 0.28, [0.2, 1.9, 6.8], [-0.02, 2.14, -0.4], 32), him("class", 0.86, [-0.6, 6.2, 19.2], [-0.1, 2.35, 3.0], 34), him("class", 1.32, [-1.2, 6.5, 19.6], [-0.1, 2.35, 3.0], 34),
    him("class", 1.58, [1.1, 3.3, 9.0], [1.0, 2.0, 0], 32),
    world("gallery", 0.32, [gallery - 0.9, floor + 2.2, 9.2], [gallery - 1.2, floor + 2.34, 0], 37), him("gallery", 0.95, [1.5, 2.2, 8.8], [1.2, 2.3, 0], 37), him("gallery", 3.5, [-0.9, 2.2, 8.8], [-1.2, 2.3, 0], 37),
    him("chip", 0, [1.1, 5.2, 11.2], [0.6, 1.7, 0.4], 34), him("chip", 0.3, [0.8, 36, 11.4], [1.2, 0.5, 6.2], 32), world("chip", 0.58, [m.x - 20 * k, floor + 250 * k, m.z + 230 * k], [m.x - 22 * k, floor, m.z - 70 * k], 30), world("chip", 1.22, [m.x - 50 * k, floor + 235 * k, m.z + 255 * k], [m.x - 22 * k, floor, m.z - 70 * k], 30),
    whole("chip", 1.62, [0, 1.46, 3.9], [0, 0.8, 0], 40), whole("chip", 3.2, [0, 1.36, 3.8], [0, 0.8, 0], 40),
  ];
}
