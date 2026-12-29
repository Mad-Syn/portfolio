import { PerspectiveCamera, Vector3 } from "three";
import { clamp } from "../util";
import { bar, page, sides, words } from "./Timeline";

/** A position of the camera at one point of the story. `from` and `at` are metres, counted from `anchor`: where he stands, his face, or the world. */
export interface Key { S: number; from: [number, number, number]; at: [number, number, number]; mm: number; anchor?: "him" | "face" | "world"; roll?: number; room?: Room; beside?: Beside }
/** What has to be seen at this point, as a share of the height of the picture, and the cues whose words stand above and below it. */
export interface Room { box: [top: number, bottom: number]; above?: string; below?: string }
/** On a wide screen: the picture stands as a whole beside the words of this cue. `box` is what it covers, counted from its middle in heights of the picture, to the right and down. */
export interface Beside { cue: string; box: [left: number, right: number, top: number, bottom: number] }
interface Shot { at: Vector3; dir: Vector3; far: number; mm: number; roll: number; size: number; drop: number; slide: number }
const shot = (): Shot => ({ at: new Vector3(), dir: new Vector3(0, 0, 1), far: 5, mm: 35, roll: 0, size: 1, drop: 0, slide: 0 });
/** Air between the words and the picture, in pixels. */
const AIR = 14;

const eye = new Vector3();
/** Between two keys the camera orbits and zooms: direction, distance and target move separately, distance by ratio, so that a pull-back
 *  from a metre to a kilometre keeps the same pace all the way. */
export class Camera {
  readonly lens = new PerspectiveCamera(38, 1, 0.05, 500);
  readonly him = new Vector3();
  readonly face = new Vector3();
  /** 1 while he lies on the ground: then a close-up steps back. */
  private down = 0;
  private a = shot(); private b = shot(); readonly now = shot();
  private him0 = new Vector3(); private fresh = true;
  /** A knock on the camera, fading out. */
  shake = 0;
  /** How tightly it follows him: loose on the ground, tight while he falls. */
  grip = 6.5;
  constructor(public keys: Key[]) {}

  private read(k: Key, out: Shot) {
    out.at.set(...k.at); eye.set(...k.from);
    if (k.anchor !== "world") { const a = k.anchor === "face" ? this.face : this.him; out.at.add(a); eye.add(a); }
    out.dir.copy(eye).sub(out.at); out.far = out.dir.length() * (k.anchor === "face" ? 1 + 2.4 * this.down : 1); out.dir.divideScalar(out.far); out.mm = k.mm; out.roll = k.roll ?? 0;
    this.fit(k.room, out); if (k.beside && !page.tall) this.stand(k.beside, out);
  }
  /** As large as the room to the right of the words allows, in the middle of it, with the margin of the page on every side. */
  private stand({ cue, box: [l, r, t, b] }: Beside, out: Shot) {
    const { w, h } = page, [edge, end] = sides[cue] ?? [0, w * 0.4], from = end + Math.max(edge, w * 0.035), to = w - edge, top = bar, low = h - Math.min(edge, h * 0.05);
    out.size = Math.min((to - from) / ((r - l) * h), (low - top) / ((b - t) * h));
    out.slide = (from + to) / 2 - w / 2 - ((l + r) / 2) * h * out.size; out.drop = (top + low) / 2 - (0.5 + (t + b) / 2) * h * out.size;
  }
  /**
   * Words keep their size on every phone, so on a short one they take a larger share of the window. The picture then moves into the room they leave,
   * and becomes smaller only if that room is too low. A point at height p of the picture lands on the screen at p * size + drop.
   */
  private fit(room: Room | undefined, out: Shot) {
    out.size = 1; out.drop = out.slide = 0; if (!room || !page.tall) return;
    const { h } = page, top = room.box[0] * h, high = (room.box[1] - room.box[0]) * h, from = room.above ? (words[room.above]?.[1] ?? 0) + AIR : bar, to = room.below ? (words[room.below]?.[0] ?? h) - AIR : h - AIR;
    // On a very slim screen the width runs out first.
    out.size = clamp(Math.min((to - from) / high, page.w / h / 0.5), 0.3, 1);
    out.drop = clamp(top + (high * (1 - out.size)) / 2, from, Math.max(from, to - high * out.size)) - top * out.size;
  }

  /** `him` is followed with a short lag, so the camera has weight. */
  update(S: number, him: Vector3, face: Vector3, dt: number, time: number, cut = false) {
    if (cut || this.fresh || this.him0.distanceTo(him) > 30) this.him0.copy(him);
    else this.him0.lerp(him, 1 - Math.exp(-dt * this.grip));
    if (this.fresh || this.face.distanceTo(face) > 6) this.face.copy(face); else this.face.lerp(face, 1 - Math.exp(-dt * 5));
    this.down += (clamp(1.3 - (face.y - him.y) / 1.2, 0, 1) - this.down) * (1 - Math.exp(-dt * 4));
    this.fresh = false;
    this.him.copy(this.him0);
    const keys = this.keys;
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1].S <= S) i++;
    this.read(keys[i], this.a); this.read(keys[i + 1], this.b);
    const { a, b, now } = this, raw = clamp((S - keys[i].S) / (keys[i + 1].S - keys[i].S), 0, 1), t = raw * raw * (3 - 2 * raw);
    now.far = a.far * Math.pow(b.far / a.far, t);
    // On a long pull-back the target moves with the distance, not with the clock: otherwise it would leave the picture at once.
    const ratio = b.far / a.far, w = ratio > 3 || ratio < 1 / 3 ? (now.far - a.far) / (b.far - a.far) : t;
    now.at.lerpVectors(a.at, b.at, w);
    now.dir.lerpVectors(a.dir, b.dir, t).normalize();
    now.mm = a.mm + (b.mm - a.mm) * t; now.roll = a.roll + (b.roll - a.roll) * t;
    now.size = a.size + (b.size - a.size) * t; now.drop = a.drop + (b.drop - a.drop) * t; now.slide = a.slide + (b.slide - a.slide) * t;
    // It is held by somebody: a slow drift that never stops.
    const drift = 0.016;
    now.dir.x += Math.sin(time * 0.43) * drift * 1.6; now.dir.y += Math.sin(time * 0.31 + 1.3) * drift; now.dir.normalize();
    this.shake *= Math.exp(-dt * 7);
    const cam = this.lens;
    cam.position.copy(now.at).addScaledVector(now.dir, now.far);
    if (this.shake > 0.002) { cam.position.x += Math.sin(time * 71) * this.shake * 0.10; cam.position.y += Math.sin(time * 93) * this.shake * 0.12; }
    cam.up.set(0, 1, 0);
    // From straight above there is no "up": the way of the story takes its place.
    if (Math.abs(now.dir.y) > 0.9) cam.up.set(0, 1 - (Math.abs(now.dir.y) - 0.9) * 10, -(Math.abs(now.dir.y) - 0.9) * 10).normalize();
    cam.lookAt(now.at);
    if (now.roll) cam.rotateZ(now.roll);
    cam.fov = (2 * Math.atan(12 / now.mm) * 180) / Math.PI;
    cam.aspect = page.w / page.h;
    // The canvas shows a window onto the picture: moved, wider, and longer by what lies under a phone's address bar.
    const { size, drop, slide } = now;
    if (size !== 1 || drop || slide || page.deep !== page.h) cam.setViewOffset(page.w, page.h, (page.w - page.w / size) / 2 - slide / size, -drop / size, page.w / size, page.deep / size); else if (cam.view?.enabled) cam.clearViewOffset();
    cam.near = Math.max(0.06, now.far * 0.03); cam.far = Math.max(260, now.far * 14);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
