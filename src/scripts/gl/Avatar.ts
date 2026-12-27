import { type AnimationClip, BufferAttribute, CanvasTexture, Color, DirectionalLight, DoubleSide, Euler, Group, HemisphereLight, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, PointLight, Quaternion, Scene, SkinnedMesh, SRGBColorSpace, type Texture, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { page } from "../ScrollDirector";
import type { Engine } from "../wasm";
import { clamp } from "../util";
import { damp, lerp, smooth } from "./kit";
import { Props } from "./props";
import { lapScreen } from "./screens";

type Lamp = [color: string, power: number, at: [number, number, number]];
interface Look { key: Lamp; rimA: Lamp; rimB: Lamp; hemi: [string, string, number]; env: number; screen: [string, number] }
/** The figure is lit by the sky it sits in, day, sunset or night, then by the matte stone studio, and at last by the two rings in the dark
 *  of the Lab. */
const LOOKS: Look[] = [
  { key: ["#fff7ec", 2.8, [2.6, 3.6, 3.2]], rimA: ["#c4dcf6", 2.4, [-3, 2.4, -2.4]], rimB: ["#ffffff", 1.2, [2.8, 2.2, -2.6]], hemi: ["#d6e7f8", "#b9b2a4", 1.15], env: 0.5, screen: ["#b9e6d6", 0.25] },
  { key: ["#ffc08a", 3.1, [-3.2, 1.7, 2.3]], rimA: ["#ff8b4a", 5.5, [-3, 1.6, -2.2]], rimB: ["#ffc88a", 3.4, [3, 2, -2.6]], hemi: ["#8d6b8c", "#6a4034", 1.0], env: 0.32, screen: ["#ffd9a0", 0.7] },
  { key: ["#b9cfc6", 0.95, [2.2, 3.4, 3]], rimA: ["#35c493", 4.6, [-3, 2.6, -2.2]], rimB: ["#d9b56c", 3.8, [3, 2.2, -2.4]], hemi: ["#2b5548", "#0d1713", 1.25], env: 0.2, screen: ["#d3f0f2", 3.4] },
  { key: ["#fff6ea", 2.7, [2.4, 3.6, 3.4]], rimA: ["#f3efe6", 1.7, [-3, 2.4, -2.4]], rimB: ["#f3dfb4", 1.7, [3, 2, -2.6]], hemi: ["#f1eee6", "#d3cdc0", 1.15], env: 0.58, screen: ["#c4ecee", 0.34] },
  { key: ["#fff0dc", 2.5, [1.6, 2.6, 3.6]], rimA: ["#2fd39c", 4.4, [-3, 2.4, -2.4]], rimB: ["#e6c073", 4.6, [3, 2.2, -2.4]], hemi: ["#5d7a70", "#141d1a", 1.3], env: 0.36, screen: ["#d3f0f2", 0] },
];
/** Each look flattened to 33 numbers, so blending all of them every frame is one loop over a buffer. */
const ROW = 33;
const TABLE = LOOKS.map((l) => {
  const rgb = (hex: string) => new Color(hex).toArray(), lamp = ([hex, power, at]: Lamp) => [...rgb(hex), power, ...at];
  return new Float32Array([...lamp(l.key), ...lamp(l.rimA), ...lamp(l.rimB), ...rgb(l.hemi[0]), ...rgb(l.hemi[1]), l.hemi[2], l.env, ...rgb(l.screen[0]), l.screen[1]]);
});

/** On the plinth, in the studio, adrift before the three large words, and between the rings of the Lab. The model carries them as one-frame
 *  animations of these names. */
const POSES = ["SeatTyping", "StandWave", "ZeroGFloat", "ConductRing"] as const, N = POSES.length;
export const SEAT = 0, STAND = 1, FLOAT = 2, CONDUCT = 3;
/** The plinth at scale 1: down to its last step, out to a corner, across. */
export const PLINTH = { base: 0.862, reach: 0.62, wide: 1.06 };
/** The room a pose takes at scale 1, measured from the seat by the build script. */
export interface Frame { top: number; base: number; left: number; right: number }
/** He turns about the middle of the plinth, not about his spine. */
const PIVOT = -0.17;
/** Where the soles stand, from the seat. */
const GROUND = -0.5603;

/** `float` lets the whole piece hover, `shadow` puts it on the ground, `lean` and `roll` follow the scroll. `studio` takes the light from the
 *  sky to the matte stone and `deep` from there into the Lab, `lit` how much of any light reaches him, `plinth` is how much of the plinth is left, `shards` how many of them are out. */
export interface Pose { x: number; y: number; scale: number; turn: number; pitch: number; lean: number; roll: number; float: number; plinth: number; studio: number; deep: number; lit: number; shadow: number; shards: number }
export const idlePose = (): Pose => ({ x: 0, y: 0, scale: 1, turn: 0, pitch: 0.09, lean: 0, roll: 0, float: 0, plinth: 1, studio: 1, deep: 0, lit: 1, shadow: 1, shards: 1 });

/** What a click does. Three tricks take turns; the fifth click within eight seconds sets off the overdrive. */
export type Trick = "wave" | "coffee" | "spin" | "overdrive";
const CYCLE: Trick[] = ["wave", "coffee", "spin"], LENGTH: Record<Trick, number> = { wave: 1.5, coffee: 1.7, spin: 1.45, overdrive: 3.2 };
/** The rim light that each card in About throws on him: emerald, ember, gold. */
const TINT = ["#3fe0ac", "#ff8a55", "#ffd27a"].map((c) => new Color(c));

/** How far he is into each pose. The scroll sets the goal, the body follows a moment later. */
export class Stance {
  readonly mix = new Float32Array([1, 0, 0, 0]);
  lookX = 0; lookY = 0;
  /** `share` of the way from pose `a` to pose `b`; `at once` when he was out of sight or nothing on the page should move. */
  between(a: number, b: number, share: number, atOnce: boolean) {
    for (let k = 0; k < N; k++) {
      const goal = (k === a ? 1 - share : 0) + (k === b ? share : 0);
      this.mix[k] = atOnce ? goal : damp(this.mix[k], goal, 11, page.dt);
    }
  }
}

/** One bone or prop: its rotation (and position) in every pose, and for the right arm the two ends of its wave. */
interface Joint { node: Object3D; q: Float32Array; p?: Float32Array; reach?: Quaternion[] }
interface Hand { hand: Object3D; curl: Vector3; fingers: Object3D[]; tips: Object3D[]; foot: Object3D; phase: number }
interface Drape { weights: number[]; at: number; pose: number; right: boolean }
/** Something on his face that moves by itself, and where it rests. */
interface Part { node: Object3D; x: number; y: number; q: Quaternion; side: number; reach: number }
interface Rig { joints: Joint[]; head: Object3D; torso: Object3D; shoulders: Object3D[]; hands: Hand[]; shins: Object3D[]; brows: Part[]; pupils: Part[]; whites: Object3D[]; plinth: Object3D[]; laptop: Object3D; inside: Object3D[]; drapes: Drape[]; smile: { weights: number[]; at: number } }

/** Blends the rotations of the poses by weight. They all sit in one hemisphere, so the normalized sum takes the short way. */
function blend(out: Quaternion, q: Float32Array, w: Float32Array) {
  let x = 0, y = 0, z = 0, s = 0;
  for (let k = 0; k < N; k++) { const v = w[k], o = k * 4; if (v < 1e-4) continue; x += q[o] * v; y += q[o + 1] * v; z += q[o + 2] * v; s += q[o + 3] * v; }
  out.set(x, y, z, s).normalize();
}
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), spin = new Quaternion(), aim = new Quaternion(), tilt = new Euler();

export class Avatar {
  readonly scene = new Scene();
  readonly root = new Group();
  readonly ready: Promise<void>;
  /** One per pose, filled in when the model arrives. */
  readonly frames: Frame[] = [];
  private readonly figure = new Group();
  private readonly lamps = [new DirectionalLight(), new DirectionalLight(), new DirectionalLight()];
  private readonly hemi = new HemisphereLight();
  private readonly screen = new PointLight("#fff", 0, 2.2, 1.6);
  /** The same light once more, thrown back from his shirt: it opens up the chest and the collar from below. */
  private readonly fill = new PointLight("#fff", 0, 1.8, 1.8);
  private readonly props = new Props();
  private readonly mixed = new Float32Array(ROW);
  private readonly ground = softDisc(2.5, 2.7, 0.62);
  private rig?: Rig;
  /** Both eyes stay open for the first seconds after he appears. */
  private blinkAt = page.time + 3.6;
  /** 1 = open. */
  eyes = 1;
  /** Shared by the plinth's stone and its gold: 1 whole, 0 gone. */
  private readonly fade = { value: 1 };
  private screenMap: Texture | null = null;
  greets = 0;
  /** Half the window in his own units, from the canvas. */
  room = 2;
  /** How many tricks he has done, and the one he is at. */
  tricks = 0; trick: Trick | "" = "";
  /** 0..1: the overdrive, and how busy the Lab's controls are. */
  overdrive = 0; conduct = 0;
  /** The card in About under the pointer, or -1, and how far he has turned to it. */
  react = -1; attention = 0;
  /** How high his brows stand right now, for the audit. */
  brow = 0;
  private readonly clicks: number[] = [];
  private step = 0;
  private trickAt = -99; private greetedAt = -99; private greetFor = 1.4; private noddedAt = -99;
  private beat = 0; private ringSpin = 0; private wide = 0; private excited = 0; private tint = 0;
  /** Squash and stretch after a landing: a spring that is kicked once. */
  private squash = 0; private bounce = 0;

  constructor(url: string, engine: Engine, grain: Texture) {
    this.root.add(this.figure, this.props.group);
    this.figure.add(this.ground);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.renderOrder = -1;
    for (const l of this.lamps) this.root.add(l, l.target);
    this.scene.add(this.root, this.hemi);
    this.ready = this.load(url, engine, grain);
  }

  private async load(url: string, engine: Engine, grain: Texture) {
    const gltf = await new GLTFLoader().loadAsync(url), n: Record<string, Object3D> = {}, drapes: Drape[] = [], body: SkinnedMesh[] = [];
    gltf.scene.traverse((o) => {
      n[o.name] = o;
      if (o instanceof SkinnedMesh && !o.morphTargetInfluences && !(o.material as MeshStandardMaterial).map) body.push(o);
      if (!(o instanceof Mesh)) return;
      o.frustumCulled = false;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as MeshStandardMaterial[]) {
        dressStone(m, grain);
        if (m.name.startsWith("Plinth")) dissolve(m, this.fade);
        if (/^(Jacket|Facing|Shirt|Trousers)$/.test(m.name)) m.envMapIntensity = 0.8;
        if (m.map) m.map.anisotropy = 8;
      }
      // Cloth is fitted per pose and per side, so the right sleeve can follow a wave while the left one keeps typing.
      for (const [name, at] of Object.entries(o.morphTargetDictionary ?? {})) {
        const [of, side] = name.split("."), pose = POSES.indexOf(of as (typeof POSES)[number]);
        if (side && pose >= 0) drapes.push({ weights: o.morphTargetInfluences!, at, pose, right: side === "R" });
      }
    });
    onePiece(body);
    this.screenMap = lapScreen(engine);
    // Keys and screen. With the lid shut nobody sees them, and each is a draw call.
    const inside: Object3D[] = [];
    n.HeroLaptop.traverse((o) => { if (o instanceof Mesh && /^Key|LaptopKey|Bezel|Screen/.test((o.material as Material).name)) inside.push(o); });
    (n.ScreenMesh as Mesh).material = new MeshBasicMaterial({ map: this.screenMap, toneMapped: false });

    // The poses: one key per track, read once into flat tables.
    const clip = (name: string) => gltf.animations.find((c: AnimationClip) => c.name === name)!, joints = new Map<string, Joint>();
    POSES.forEach((name, k) => {
      const c = clip(name);
      this.frames[k] = c.userData as unknown as Frame;
      for (const t of c.tracks) {
        const [node, what] = t.name.split("."), j = joints.get(node) ?? { node: n[node], q: new Float32Array(N * 4) };
        joints.set(node, j);
        if (what === "position") (j.p ??= new Float32Array(N * 3)).set(t.values, k * 3);
        else { const v = t.values, flip = v[0] * j.q[0] + v[1] * j.q[1] + v[2] * j.q[2] + v[3] * j.q[3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) j.q[k * 4 + i] = v[i] * flip; }
      }
    });
    ["WaveIn", "WaveOut", "ConductLift"].forEach((name, k) => { for (const t of clip(name).tracks) ((joints.get(t.name.split(".")[0])!.reach ??= [])[k] = new Quaternion().fromArray(t.values)); });

    const hand = (s: "L" | "R", phase: number): Hand => ({ phase, hand: n[`Hand${s}`], curl: new Vector3().fromArray(n[`Index${s}`].userData.curl as number[]), fingers: ["Index", "Middle", "Ring"].map((f) => n[f + s]), tips: ["Index", "Middle", "Ring"].map((f) => n[`${f}Tip${s}`]), foot: n[`Foot${s}`] });
    const face = n.FaceDetails as Mesh, part = (node: Object3D, side: number, reach = 1): Part => ({ node, x: node.position.x, y: node.position.y, q: node.quaternion.clone(), side, reach });
    this.rig = {
      joints: [...joints.values()], head: n.Head, torso: n.Torso, shoulders: [n.ShoulderL, n.ShoulderR], hands: [hand("L", 0), hand("R", 1.7)], shins: [n.ShinL, n.ShinR],
      brows: [part(n.BrowL, 1), part(n.BrowR, -1)], whites: [n.EyeWhiteL, n.EyeWhiteR],
      // The reflections stay a little behind: they belong to the room and not to the eye.
      pupils: [part(n.EyeL, 1), part(n.EyeR, -1), part(n.GlintL, 1, 0.7), part(n.GlintR, -1, 0.7), part(n.GlintLowL, 1, 0.7), part(n.GlintLowR, -1, 0.7)], plinth: [n.Plinth, n.PlinthFoot], laptop: n.HeroLaptop, inside,
      drapes, smile: { weights: face.morphTargetInfluences!, at: face.morphTargetDictionary!.Glad },
    };
    // Beside the laptop and not inside it: hiding a light changes the number of lights, and three would compile every shader again.
    gltf.scene.add(this.screen, this.fill);
    gltf.scene.position.z = PIVOT;
    this.figure.add(gltf.scene);
  }

  /** A friendly wave with a nod and a small hop, over whatever he is doing. */
  greet(seconds = 1.4) { this.greets++; this.greetFor = seconds; this.greetedAt = page.time; }
  /** A click on him: the next trick, or the overdrive after five quick ones. Real time counts, so it also works while motion is paused. */
  poke(): Trick {
    const now = performance.now() / 1000, { clicks } = this;
    while (clicks.length && now - clicks[0] > 8) clicks.shift();
    clicks.push(now);
    let next = CYCLE[this.step++ % 3];
    if (clicks.length >= 5) { next = "overdrive"; clicks.length = this.step = 0; }
    this.tricks++; this.trick = next; this.trickAt = page.time;
    if (next === "wave") this.greet(LENGTH.wave); else this.greetedAt = -99;
    return next;
  }
  /** The Lab's controls are being moved: he conducts, the rings turn faster and glow. */
  excite(by = 1) { this.excited = Math.min(1, this.excited + by); }
  /** He has just come down on his feet. */
  land() { this.bounce = -1.5; }
  /** Noticing the pointer: one short nod. */
  notice() { if (page.time - this.noddedAt > 2.5) this.noddedAt = page.time; }
  /** 0..1 while he waves. */
  get greeting() { const u = page.time - this.greetedAt; return u > this.greetFor ? 0 : smooth(0, 0.22, u) * (1 - smooth(this.greetFor - 0.45, this.greetFor, u)); }

  private light(studio: number, deep: number, lit: number) {
    const m = this.mixed, sky = page.sky, k = (1 - studio) * (1 - deep), stone = studio * (1 - deep);
    for (let i = 0; i < ROW; i++) m[i] = TABLE[0][i] * sky.day * k + TABLE[1][i] * sky.sunset * k + TABLE[2][i] * sky.night * k + TABLE[3][i] * stone + TABLE[4][i] * deep;
    for (let i = 0; i < 3; i++) { const l = this.lamps[i], o = i * 7; l.color.setRGB(m[o], m[o + 1], m[o + 2]); l.intensity = m[o + 3] * lit; l.position.set(m[o + 4], m[o + 5], m[o + 6]); }
    // Whatever card he looks at colours the light behind him.
    if (this.tint > 0.004) { const c = TINT[Math.max(0, this.react)] ?? TINT[0]; for (const l of [this.lamps[1], this.lamps[2]]) { l.color.lerp(c, this.tint * 0.85); l.intensity += this.tint * 4.2; } }
    this.hemi.color.setRGB(m[21], m[22], m[23]); this.hemi.groundColor.setRGB(m[24], m[25], m[26]); this.hemi.intensity = m[27] * lit;
    this.scene.environmentIntensity = m[28] * lit;
    this.screen.color.setRGB(m[29], m[30], m[31]); this.screen.intensity = m[32] * (1 + 0.06 * Math.sin(page.time * 3.1));
  }

  update(pose: Pose, stance: Stance, still: boolean) {
    const t = page.time, { dt } = page, rig = this.rig, m = stance.mix, seat = m[SEAT], stand = m[STAND], float = m[FLOAT], conduct = m[CONDUCT];
    // Where each trick is: `u` runs 0..1, `on` swells and dies away with it.
    const since0 = t - this.trickAt, long = this.trick ? LENGTH[this.trick] : 1, u = clamp(since0 / long, 0, 1), on = this.trick && u < 1 ? smooth(0, 0.14, u) * (1 - smooth(0.78, 1, u)) : 0;
    if (u >= 1) this.trick = "";
    const cheer = this.trick === "coffee" ? u : 0, toast = this.trick === "coffee" ? on : 0, whirl = this.trick === "spin" ? on : 0;
    this.overdrive = page.overdrive = this.trick === "overdrive" ? on : 0;
    const over = this.overdrive, wave = Math.max(this.greeting, over), since = t - Math.max(this.greetedAt, over ? this.trickAt : -99);
    if (!still) {
      this.beat += dt * lerp(2.1, 9.6, wave);
      this.excited = Math.max(0, this.excited - dt * 0.75);
      this.ringSpin += dt * (0.22 + 2.6 * this.conduct + 5.5 * over);
      // The landing: one kick, then a spring that settles within half a second.
      for (let i = 0; i < 2; i++) { this.bounce += (-this.squash * 260 - this.bounce * 15) * dt * 0.5; this.squash += this.bounce * dt * 0.5; }
      if (Math.abs(this.squash) + Math.abs(this.bounce) < 0.0008) this.squash = this.bounce = 0;
    }
    this.conduct = damp(this.conduct, this.excited > 0.02 ? Math.min(1, 0.35 + this.excited) : 0, this.excited > 0.02 ? 7 : 2.4, dt);
    this.attention = damp(this.attention, this.react >= 0 ? 1 : 0, 6, dt); this.tint = damp(this.tint, this.react >= 0 ? stand : 0, 6, dt);
    this.light(pose.studio, pose.deep, pose.lit);
    // Two slow waves that never line up, so the hovering does not read as a loop. On the plinth a trick stays under the headline.
    const free = 1 - seat * 0.82, buoy = pose.float * (0.022 * Math.sin(t * 0.9) + 0.012 * Math.cos(t * 1.45)), hop = this.greeting * 0.055 * Math.abs(Math.sin(since * 6.4)) * (1 - seat * 0.7) + (0.15 * whirl + 0.24 * over) * free;
    // Once round, or twice in overdrive, and always back to where he started.
    const ease = u * u * u * (u * (u * 6 - 15) + 10), round = this.trick === "spin" ? ease * Math.PI * 2 : this.trick === "overdrive" ? ease * Math.PI * 4 : 0, bank = (whirl * 0.20 + over * 0.07) * Math.sin(u * Math.PI * 2) * (0.35 + 0.65 * free);
    this.root.position.set(pose.x, pose.y + buoy, 0);
    this.root.scale.setScalar(pose.scale);
    this.figure.rotation.set(pose.pitch + pose.lean, pose.turn + round + pose.float * 0.02 * Math.sin(t * 0.55), pose.roll + bank + pose.float * (0.012 * Math.sin(t * 0.7 + 1) + float * 0.022 * Math.cos(t * 0.47)));
    this.wide = damp(this.wide, over, 5, dt);
    this.props.update({
      time: t, mug: pose.plinth * (1 - pose.deep), cheer, shards: Math.max(pose.shards, over), flare: Math.max(whirl, over), night: page.sky.night, spin: this.ringSpin, room: this.room,
      rings: Math.max(conduct * pose.deep, this.wide), hub: lerp(0.46, 1.0, conduct), open: Math.min(1 + 0.10 * this.conduct * conduct + 0.22 * this.wide, (this.room - 0.03) / 0.70), hot: Math.max(this.conduct * conduct, this.wide),
    });
    if (!rig) return;

    for (const j of rig.joints) {
      const { node, p, reach } = j;
      blend(node.quaternion, j.q, m);
      if (p) { let x = 0, y = 0, z = 0; for (let k = 0; k < N; k++) { x += p[k * 3] * m[k]; y += p[k * 3 + 1] * m[k]; z += p[k * 3 + 2] * m[k]; } node.position.set(x, y, z); }
      if (!reach) continue;
      // The right arm. In the Lab it beats time, slowly on its own and with full strokes while somebody plays. A wave goes over everything.
      if (conduct > 0.01) node.quaternion.slerp(reach[2], conduct * (0.5 + 0.5 * Math.sin(t * lerp(1.5, 6.4, this.conduct))) * lerp(0.35, 1, this.conduct));
      const up = Math.max(stand, wave);
      if (up > 0.01) node.quaternion.slerp(aim.slerpQuaternions(reach[0], reach[1], 0.5 + 0.5 * Math.sin(this.beat) * lerp(0.2, 1, wave)), up);
    }
    for (const d of rig.drapes) d.weights[d.at] = d.right ? m[d.pose] * (1 - wave) + (d.pose === STAND ? wave : 0) : m[d.pose];
    rig.smile.weights[rig.smile.at] = clamp(Math.max(stand * 0.75, wave, toast, whirl * 0.8, float * 0.2, conduct * (0.4 + 0.6 * this.conduct), this.attention * stand), 0, 1);

    // Look at the pointer, relative to where the head is on screen; the shoulders follow a little.
    const active = !still && page.pointer.px >= 0, high = this.frames.length ? lerp(0.9, 1.35, 1 - seat) : 0.9, look = this.attention * stand;
    stance.lookX = damp(stance.lookX, active ? page.pointer.x - pose.x / (2 * (page.w / page.h)) : 0, 4, dt);
    stance.lookY = damp(stance.lookY, active ? page.pointer.y + (pose.y + pose.scale * high) / 2 : 0, 4, dt);
    const turn = clamp(stance.lookX * 0.56 - pose.turn * 0.35 + look * 0.16, -0.62, 0.62), bow = clamp(stance.lookY * 0.26, -0.26, 0.26);
    const hey = t - this.noddedAt, nod = this.greeting * 0.13 * Math.sin(since * 9.5) + toast * 0.17 * Math.sin(u * Math.PI * 4) + (hey < 0.7 ? 0.10 * Math.sin((hey / 0.7) * Math.PI) ** 2 : 0);
    const breath = Math.sin(t * 1.3);
    rig.head.quaternion.multiply(spin.setFromEuler(tilt.set(0.08 * seat + bow + nod + 0.012 * Math.sin(t * 1.3 + 0.6), turn, 0.03 - turn * 0.12 - wave * 0.07 - look * 0.06)));
    rig.torso.quaternion.multiply(spin.setFromEuler(tilt.set(0.014 * breath + toast * 0.10, turn * 0.14, 0.008 * Math.sin(t * 0.65) + 0.05 * conduct * this.conduct * Math.sin(t * 3.2))));
    for (let k = 0; k < 2; k++) {
      const h = rig.hands[k], ph = h.phase;
      rig.shoulders[k].quaternion.multiply(spin.setFromAxisAngle(X, 0.016 * Math.sin(t * 1.3 + 0.3) + float * 0.05 * Math.sin(t * 0.8 + ph)));
      // Weightless legs drift, one behind the other.
      if (float > 0.01) rig.shins[k].quaternion.multiply(spin.setFromAxisAngle(X, float * 0.07 * Math.sin(t * 0.73 + ph)));
      // Typing, on the plinth and in the air: short bursts with pauses, each finger on its own beat. The right hand stops while it waves.
      const busy = (seat + float * 0.85) * (k ? 1 - wave : 1), burst = busy < 0.01 ? 0 : smooth(-0.35, 0.25, Math.sin(t * 0.8 + ph * 0.6) + 0.35 * Math.sin(t * 2.3 + ph)) * busy;
      h.hand.quaternion.multiply(spin.setFromAxisAngle(h.curl, 0.035 * Math.sin(t * 5.1 + ph) * burst));
      for (let i = 0; i < 3; i++) {
        const press = 0.30 * burst * Math.max(0, Math.sin(t * (8.3 + i * 1.7) + ph + i * 2.1)) ** 2;
        h.fingers[i].quaternion.premultiply(spin.setFromAxisAngle(h.curl, press));
        h.tips[i].quaternion.premultiply(spin.setFromAxisAngle(h.curl, press * 0.5));
      }
      // One sneaker keeps time now and then: the toes lift, the heel stays on the stone. In the air both feet drift.
      const tap = k ? -0.17 * smooth(0.1, 0.7, Math.sin(t * 0.43)) * Math.max(0, Math.sin(t * 6.2)) ** 2 * seat : 0;
      h.foot.quaternion.multiply(spin.setFromAxisAngle(X, tap + float * 0.09 * Math.sin(t * 0.9 + ph * 1.3)));
    }

    if (t > this.blinkAt + 0.17) this.blinkAt = t + 2.2 + Math.random() * 3.4;
    const blink = (this.eyes = still ? 1 : 1 - 0.93 * Math.sin(Math.PI * clamp((t - this.blinkAt) / 0.17, 0, 1)));
    const squint = blink * (1 - 0.16 * Math.max(wave, toast));
    for (const w of rig.whites) w.scale.y = squint;
    // The pupils lead and the head follows: they go to the pointer first, and never past the white of the eye.
    const gazeX = clamp(stance.lookX * 0.9 + look * 0.5, -1, 1) * 0.0066, gazeY = clamp(-stance.lookY * 0.9, -1, 1) * 0.0048 - seat * 0.0016 * (active ? 0 : 1);
    rig.pupils.forEach((p, i) => { p.node.position.x = p.x + gazeX * p.reach; p.node.position.y = p.y + gazeY * p.reach; if (i < 2) p.node.scale.y = squint; else p.node.visible = blink > 0.6; });
    // Brows: drawn together over the keyboard, up for a hello, and one of them higher than the other for whatever catches his interest.
    const glad = Math.max(wave, toast * 0.9, whirl * 0.6), focus = (seat + float) * (1 - glad) * (0.7 + 0.3 * Math.sin(t * 0.8)), arch = Math.max(look, over * (0.5 + 0.5 * Math.sin(t * 7)), conduct * this.conduct * 0.6);
    this.brow = 0.0115 * glad - 0.0024 * focus + 0.0085 * arch;
    for (const b of rig.brows) {
      b.node.position.y = b.y + 0.0115 * glad - 0.0024 * focus + arch * (b.side > 0 ? 0.0115 : 0.0035);
      b.node.quaternion.copy(b.q).premultiply(spin.setFromAxisAngle(Z, b.side * (0.045 * focus - 0.07 * glad - (b.side > 0 ? 0.10 : 0.02) * arch)));
    }

    // In the air the laptop hovers a little out of step with him, but never so far that his fingers leave the keys or sink into them.
    const lap = rig.laptop;
    // The conductor has both hands free.
    lap.visible = conduct < 0.5;
    for (const o of rig.inside) o.visible = seat + float > 0.004;
    if (float > 0.01) {
      lap.position.x += float * 0.005 * Math.cos(t * 0.62); lap.position.y += float * 0.004 * Math.sin(t * 0.85 + 0.8);
      lap.quaternion.multiply(spin.setFromEuler(tilt.set(float * 0.010 * Math.sin(t * 0.71), float * 0.014 * Math.sin(t * 0.53), 0)));
    }
    // The glow hangs over the keyboard and travels with it.
    this.screen.position.set(0, 0.23, 0.22).applyQuaternion(lap.quaternion).add(lap.position);
    this.screen.intensity *= seat + float * 6.5;
    this.fill.position.set(0, 0.17, -0.02).applyQuaternion(lap.quaternion).add(lap.position); this.fill.color.copy(this.screen.color); this.fill.intensity = this.screen.intensity * 0.42;
    // Squash and stretch keeps his soles where they are.
    this.figure.scale.set(1 - this.squash * 0.5, 1 + this.squash, 1 - this.squash * 0.5);
    this.figure.position.y = hop - GROUND * this.squash;

    // The plinth sinks a quarter of a unit and dissolves as he gets up.
    this.fade.value = pose.plinth;
    for (const p of rig.plinth) { p.visible = pose.plinth > 0.004; p.position.y = (pose.plinth - 1) * 0.25; }
    this.ground.visible = pose.shadow > 0.01;
    this.ground.material.opacity = pose.shadow * (seat + (stand + conduct) * 0.9);
    this.ground.scale.setScalar(seat + (1 - seat) * 0.44);
    this.ground.position.set(0, seat * (0.002 - PLINTH.base) + (1 - seat) * (GROUND + 0.004) - hop, 0.08 * seat + (1 - seat) * 0.03);
  }
  /** The first frames after he appears always show him awake. */
  wake() { this.blinkAt = page.time + 3.6; }
  dispose() { this.screenMap?.dispose();  this.scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as Material[]) m.dispose(); } }); }
}

/** Everything that only follows the bones (skin, hair, shoes, trims) becomes one mesh and one draw call. Colour and finish move from the materials into the vertices. */
function onePiece(meshes: SkinnedMesh[]) {
  const parts = meshes.map(({ geometry: g, material }) => {
    const { color, roughness, metalness } = material as MeshStandardMaterial, n = g.attributes.position.count, coat = new Uint16Array(n * 4), metal = new Uint8Array(n).fill(Math.round(metalness * 255));
    const c = [color.r, color.g, color.b, roughness].map((v) => Math.round(v * 65535));
    for (let i = 0; i < n; i++) coat.set(c, i * 4);
    return g.setAttribute("coat", new BufferAttribute(coat, 4, true)).setAttribute("metal", new BufferAttribute(metal, 1, true));
  });
  const skin = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }), [first] = meshes;
  skin.name = "Body";
  skin.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 coat; attribute float metal; varying vec4 vCoat; varying float vMetal;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCoat = coat; vMetal = metal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vCoat; varying float vMetal;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vCoat.rgb;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vCoat.a;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMetal;");
  };
  const all = new SkinnedMesh(mergeGeometries(parts), skin);
  all.frustumCulled = false;
  first.parent!.add(all);
  all.bind(first.skeleton, first.bindMatrix);
  for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); (m.material as Material).dispose(); }
}

/** Basalt gets its grain from the engine's noise, the inlay a breath of its own light. Both plinths go through here. */
export function dressStone(m: MeshStandardMaterial, grain: Texture) {
  if (m.name === "PlinthBasalt") { m.bumpMap = grain; m.bumpScale = 0.32; m.envMapIntensity = 1.15; }
  if (m.name === "PlinthGold") { m.emissive = new Color("#d4b475"); m.emissiveIntensity = 0.10; }
}

/** Lets a material fade out by one shared uniform, so nothing is compiled again when it starts to go. */
function dissolve(m: MeshStandardMaterial, fade: { value: number }) {
  m.transparent = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uPlinthFade = fade;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPlinthFade;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= uPlinthFade;");
  };
}

/** A baked shadow: one radial gradient on a plane, in place of a shadow map. */
export function softDisc(w: number, h: number, core: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  // Close to a Gaussian, so the edge never shows.
  for (let i = 0; i <= 10; i++) { const d = i / 10; r.addColorStop(d, `rgba(20,20,17,${(core * Math.exp(-d * d * 4.2) * (1 - d * d)).toFixed(3)})`); }
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.visible = false;
  return m;
}
