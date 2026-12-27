import { PerspectiveCamera, Vector3 } from "three";
import { clamp } from "../util";

/** A position of the camera at one point of the story. `from` and `at` are metres, counted from `anchor`: where he stands, his face, or the world. */
export interface Key { S: number; from: [number, number, number]; at: [number, number, number]; mm: number; anchor?: "him" | "face" | "world"; roll?: number }
interface Shot { at: Vector3; dir: Vector3; far: number; mm: number; roll: number }
const shot = (): Shot => ({ at: new Vector3(), dir: new Vector3(0, 0, 1), far: 5, mm: 35, roll: 0 });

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
  }

  /** `him` is followed with a short lag, so the camera has weight. */
  update(S: number, him: Vector3, face: Vector3, dt: number, time: number, aspect: number, cut = false) {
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
    cam.aspect = aspect;
    cam.near = Math.max(0.06, now.far * 0.03); cam.far = Math.max(260, now.far * 14);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
