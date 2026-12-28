import { asset } from "../../lib/asset";

export type ClipName = "Fall" | "Land" | "SitDown" | "StandUp" | "Walk" | "Jog" | "Sprint" | "Idle" | "Talk" | "Interact" | "SitIdle" | "Knock" | "GetUp" | "No" | "Hop" | "Air" | "HopLand" | "Climb" | "Yes" | "Type" | "TypeFast" | "DeskType" | "Look" | "Wave" | "Cheer" | "DeskWave" | "Write" | "Show" | "TurnLaptop";

/** A move, unpacked: one turn per bone and frame, the pelvis, and for a few clips the way the whole body travels. */
export interface Clip { name: ClipName; frames: number; fps: number; loop: boolean; seconds: number; speed: number; turns: Float32Array[]; hip: Float32Array; travel: Float32Array | null }
interface Entry { frames: number; fps: number; loop: number; at: number; still: number[]; speed?: number; root?: boolean }

const PART = 1 / (32764 * Math.SQRT2), METRE = 1 / 8191;

/** Three parts of each turn are stored, the largest is what is left of one; the two low bits say which it was. */
function unpack(src: Int16Array, at: number, out: Float32Array, to: number) {
  const big = src[at] & 3, a = (src[at] & ~3) * PART, b = src[at + 1] * PART, c = src[at + 2] * PART;
  const d = Math.sqrt(Math.max(0, 1 - a * a - b * b - c * c)), rest = [a, b, c];
  for (let i = 0, k = 0; i < 4; i++) out[to + i] = i === big ? d : rest[k++];
}

export async function loadClips() {
  const [head, body] = await Promise.all([fetch(asset("models/clips.json")).then((r) => r.json() as Promise<{ bones: string[]; clips: Record<ClipName, Entry> }>), fetch(asset("models/clips.bin")).then((r) => r.arrayBuffer())]);
  const src = new Int16Array(body), n = head.bones.length, clips = {} as Record<ClipName, Clip>;
  for (const [name, e] of Object.entries(head.clips) as [ClipName, Entry][]) {
    const turns: Float32Array[] = new Array(n), still = new Set(e.still);
    let at = e.at / 2;
    for (const b of e.still) { unpack(src, at, (turns[b] = new Float32Array(4)), 0); at += 3; }
    for (let b = 0; b < n; b++) {
      if (still.has(b)) continue;
      const t = (turns[b] = new Float32Array(e.frames * 4));
      for (let f = 0; f < e.frames; f++, at += 3) unpack(src, at, t, f * 4);
    }
    const metres = () => { const v = new Float32Array(e.frames * 3); for (let i = 0; i < v.length; i++) v[i] = src[at++] * METRE; return v; };
    clips[name] = { name, frames: e.frames, fps: e.fps, loop: !!e.loop, seconds: (e.frames - 1) / e.fps, speed: e.speed ?? 0, turns, hip: metres(), travel: e.root ? metres() : null };
  }
  return { bones: head.bones, clips };
}

/** One frame of the body: four numbers per bone, then the pelvis. */
export class Pose {
  readonly q: Float32Array;
  readonly hip = new Float32Array(3);
  constructor(bones: number) { this.q = new Float32Array(bones * 4); }
  copy(p: Pose) { this.q.set(p.q); this.hip.set(p.hip); }

  sample(c: Clip, seconds: number) {
    const f = Math.min(Math.max(seconds * c.fps, 0), c.frames - 1), i = Math.min(Math.floor(f), c.frames - 2), w = f - i, { q } = this;
    for (let b = 0; b < c.turns.length; b++) {
      const t = c.turns[b], o = b * 4;
      if (t.length === 4) { q[o] = t[0]; q[o + 1] = t[1]; q[o + 2] = t[2]; q[o + 3] = t[3]; }
      else mix(t, i * 4, t, i * 4 + 4, w, q, o);
    }
    for (let k = 0; k < 3; k++) this.hip[k] = c.hip[i * 3 + k] * (1 - w) + c.hip[i * 3 + 3 + k] * w;
  }

  /** From `from` to this pose; `w` is the share of this one. */
  blend(from: Pose, w: number) {
    for (let o = 0; o < this.q.length; o += 4) mix(from.q, o, this.q, o, w, this.q, o);
    for (let k = 0; k < 3; k++) this.hip[k] = from.hip[k] * (1 - w) + this.hip[k] * w;
  }
}

function mix(a: Float32Array, i: number, b: Float32Array, j: number, w: number, out: Float32Array, o: number) {
  const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -w : w, v = 1 - w;
  const x = a[i] * v + b[j] * s, y = a[i + 1] * v + b[j + 1] * s, z = a[i + 2] * v + b[j + 2] * s, q = a[i + 3] * v + b[j + 3] * s, k = 1 / Math.hypot(x, y, z, q);
  out[o] = x * k; out[o + 1] = y * k; out[o + 2] = z * k; out[o + 3] = q * k;
}
