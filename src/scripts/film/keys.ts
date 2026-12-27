import type { Vector3 } from "three";
import type { Key } from "./Camera";
import { at } from "./pace";
import type { Plan } from "./world";

type Point = [number, number, number];
/** The camera's way through the film: one set for wide screens, one for tall ones. Lenses are in millimetres, as on a full-frame camera. */
export function cameraKeys(p: Plan, desk: { scale: number; origin: Vector3; middle: Vector3 }): Key[] {
  const { wall, thick, start, long, floor, open, levels } = p, back = wall + thick, name = start + long / 2, { middle: m } = desk, podium = levels[3], k = desk.scale / 4210;
  const on = (x: number, y: number, z: number): Point => [desk.origin.x + x * desk.scale, desk.origin.y + y * desk.scale, desk.origin.z + z * desk.scale];
  /** He carries the camera, his face does, or the world. The first two numbers are the scene and the screens into it. */
  const him = (scene: number, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm });
  const face = (scene: number, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm, anchor: "face" });
  const world = (scene: number, q: number, from: Point, to: Point, mm: number): Key => ({ S: at(scene, q), from, at: to, mm, anchor: "world" });
  /** Counted from the middle of the podium's upper edge. */
  const stand = (scene: number, q: number, [x, y, z]: Point, [a, b, c]: Point, mm: number) => world(scene, q, [podium.x + podium.w / 2 + x, podium.top + y, z], [podium.x + podium.w / 2 + a, podium.top + b, c], mm);
  return p.tall ? [
    him(0, 0, [0.6, 1.5, 6.9], [0, 1.72, 0], 31), him(0, 0.86, [-0.9, 1.7, 6.2], [0.1, 1.55, 0], 33),
    him(1, 0, [-2.6, 2.3, 7.4], [0.9, 1.5, 0], 30), world(1, 0.42, [name, 44, 4.0], [name, 0, -1.2], 24), world(1, 1.3, [name, 46, 2.0], [name, 0, -1.2], 24), him(1, 1.6, [-6.6, 2.7, 1.9], [2.4, 1.8, -0.2], 26),
    him(2, 0, [-7.4, 2.6, 3.0], [2.0, 2.6, -0.2], 25), him(2, 0.55, [-6.6, 2.3, 3.4], [1.6, 2.55, -0.1], 25), face(2, 0.85, [1.55, 0.02, 0.62], [0, 0.10, 0], 46), face(2, 1.05, [1.75, 0.04, 0.80], [0, 0.10, 0], 44),
    world(2, 1.4, [back + 14.5, 3.2, 2.0], [back + 1.0, 1.7, 0.4], 26), world(2, 2.38, [back + 15.5, 3.4, 2.6], [back + 1.0, 1.7, 0.4], 26),
    him(2, 2.56, [0.4, 1.6, 11.5], [1.0, 0.8, 0], 26), him(3, 0, [1.2, 1.9, 13.2], [0.95, 1.95, 0], 26), him(3, 0.95, [0.9, 2.0, 13.4], [0.95, 1.95, 0], 26),
    him(3, 1.35, [0.9, 0.34, 4.6], [-0.15, 1.95, 0], 24), him(3, 1.62, [0.7, 2.0, 13.2], [0.95, 1.95, 0], 26), him(3, 2.3, [1.0, 2.0, 13.4], [0.95, 1.95, 0], 26), him(3, 3.5, [1.5, 2.3, 13.6], [0.95, 1.95, 0], 26),
    him(3, 3.82, [0.6, 1.6, 9.0], [0.8, 1.6, 0], 27), him(4, 0.05, [0.75, 1.0, 4.9], [-0.05, 2.15, 0], 27), him(4, 0.38, [0.55, 1.1, 5.2], [-0.05, 2.15, 0], 27),
    stand(4, 0.72, [0.3, 2.3, 16.8], [0, 2.45, 0], 25), stand(4, 1.35, [-0.4, 2.5, 17.2], [0, 2.45, 0], 25),
    him(4, 1.62, [-0.6, 1.9, 9.4], [0.2, 1.75, 0], 28), him(5, 0.22, [-0.4, 1.8, 8.0], [0, 1.95, 0], 28),
    world(5, 0.55, [open + 0.5, floor + 4.4, 12.2], [open - 0.1, floor + 3.0, 1.6], 28), world(5, 1.65, [open - 0.4, floor + 5.0, 12.6], [open - 0.1, floor + 3.0, 1.8], 28),
    him(5, 1.88, [1.4, 2.6, 11.5], [0.3, 2.3, -3], 28), him(6, 0, [0.9, 2.9, 12.0], [0.2, 2.4, -3], 28), him(6, 1.05, [-1.4, 3.4, 12.6], [0, 2.5, -3], 28), him(6, 1.36, [0.3, 1.65, 5.8], [0, 1.6, 0], 32),
    him(7, 0, [0.3, 1.8, 6.4], [0, 1.6, -0.3], 32), him(7, 0.3, [0.8, 38, -1.0], [0, 0.5, -6.6], 32), world(7, 0.58, [m.x + 30 * k, floor + 640 * k, m.z + 420 * k], [m.x, floor + 60 * k, m.z], 30), world(7, 1.22, [m.x - 20 * k, floor + 660 * k, m.z + 520 * k], [m.x, floor + 60 * k, m.z], 30),
    world(7, 1.62, on(0.55, 1.95, 3.10), on(0.04, 1.62, 0), 30), world(7, 3.2, on(0.20, 1.80, 3.00), on(0.04, 1.62, 0), 30),
  ] : [
    him(0, 0, [2.9, 1.25, 5.3], [1.55, 1.42, 0], 34), him(0, 0.85, [0.2, 1.7, 5.2], [1.45, 1.30, 0], 36),
    him(0, 1.03, [-3.2, 2.0, 5.9], [1.9, 1.15, 0], 30), him(1, 0.12, [-4.6, 3.6, 7.6], [3.2, 0.6, 0], 28), world(1, 0.42, [name, 34, 8.6], [name, 0, 2.2], 34), world(1, 1.3, [name, 36, 5.6], [name, 0, 2.2], 34),
    him(1, 1.6, [-5.6, 2.1, 3.0], [3.0, 2.35, -0.1], 26), him(2, 0, [-6.4, 1.9, 4.7], [2.2, 2.70, -0.2], 26), him(2, 0.55, [-5.6, 1.8, 5.0], [1.7, 2.62, -0.2], 26), face(2, 0.85, [1.50, 0.06, 0.66], [0, -0.02, 0.16], 58), face(2, 1.05, [1.72, 0.08, 0.86], [0, -0.02, 0.18], 52),
    world(2, 1.4, [back + 10.2, 2.4, 4.6], [back + 1.0, 1.35, 2.7], 27), world(2, 2.38, [back + 11.0, 2.7, 3.4], [back + 1.0, 1.35, 2.9], 27),
    him(2, 2.56, [-0.6, 1.7, 9.2], [2.6, 1.2, 0], 29), him(3, 0, [3.2, 0.9, 9.6], [-0.9, -0.35, 0], 30), him(3, 0.95, [2.2, 1.1, 9.8], [-0.9, -0.35, 0], 30),
    him(3, 1.35, [1.9, 0.26, 2.7], [-0.85, 0.72, 0], 24), him(3, 1.62, [0.4, 0.9, 9.8], [-0.9, -0.35, 0], 30), him(3, 2.3, [1.4, 1.2, 9.8], [-0.9, -0.35, 0], 30), him(3, 3.5, [2.6, 1.6, 10.0], [-0.9, -0.35, 0], 30),
    him(3, 3.82, [0.8, 1.2, 6.2], [0.2, 1.1, 0], 30), him(4, 0.05, [1.10, 0.9, 3.4], [-1.12, 1.42, 0], 30), him(4, 0.38, [0.65, 0.95, 3.6], [-1.18, 1.42, 0], 30),
    stand(4, 0.72, [-1.0, 0.9, 13.0], [-4.1, -0.72, 0], 30), stand(4, 1.35, [-2.6, 1.1, 13.4], [-4.1, -0.72, 0], 30),
    him(4, 1.62, [2.5, 2.3, 8.0], [2.5, 2.5, -0.6], 32), him(5, 0.22, [2.7, 2.1, 7.6], [2.6, 2.45, -0.6], 32),
    world(5, 0.55, [open + 3.4, floor + 3.3, 7.4], [open + 2.1, floor + 1.35, 0.7], 32), world(5, 1.65, [open + 3.0, floor + 4.1, 8.0], [open + 2.2, floor + 1.25, 0.8], 32),
    him(5, 1.88, [3.6, 2.2, 8.6], [2.2, 2.75, -2], 30), him(6, 0, [2.6, 2.5, 9.0], [2.0, 2.85, -2], 30), him(6, 1.05, [-1.2, 3.0, 9.6], [1.5, 2.95, -2], 30), him(6, 1.36, [0.7, 1.6, 4.8], [0.9, 1.35, 0], 36),
    him(7, 0, [0.7, 1.9, 5.4], [0.9, 1.35, -0.4], 36), him(7, 0.3, [0.8, 36, -1.2], [0, 0.5, -6.6], 32), world(7, 0.58, [m.x - 20 * k, floor + 250 * k, m.z + 230 * k], [m.x - 14 * k, floor, m.z - 34 * k], 30), world(7, 1.22, [m.x - 50 * k, floor + 235 * k, m.z + 255 * k], [m.x - 14 * k, floor, m.z - 34 * k], 30),
    world(7, 1.62, on(-0.05, 1.52, 1.95), on(-0.44, 1.00, 0), 36), world(7, 3.2, on(-0.30, 1.40, 1.90), on(-0.44, 1.00, 0), 36),
  ];
}
