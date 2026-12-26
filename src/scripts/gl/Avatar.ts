import { type AnimationClip, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, Group, HemisphereLight, LineBasicMaterial, LineSegments, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, PointLight, Quaternion, Scene, SkinnedMesh, SRGBColorSpace, type Texture, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { page } from "../ScrollDirector";
import type { Engine } from "../wasm";
import { clamp } from "../util";
import { damp, lerp, smooth } from "./kit";
import { lapScreen } from "./screens";

type Lamp = [color: string, power: number, at: [number, number, number]];
interface Look { key: Lamp; rimA: Lamp; rimB: Lamp; hemi: [string, string, number]; env: number; screen: [string, number] }
/** The figure is lit by the sky it sits in: day, sunset or night, then by the matte stone studio, and last by the dark one, where emerald
 *  and antique gold draw his outline out of the obsidian. */
const LOOKS: Look[] = [
  { key: ["#fff7ec", 2.8, [2.6, 3.6, 3.2]], rimA: ["#c4dcf6", 2.4, [-3, 2.4, -2.4]], rimB: ["#ffffff", 1.2, [2.8, 2.2, -2.6]], hemi: ["#d6e7f8", "#b9b2a4", 1.15], env: 0.5, screen: ["#b9e6d6", 0.25] },
  { key: ["#ffc08a", 3.1, [-3.2, 1.7, 2.3]], rimA: ["#ff8b4a", 5.5, [-3, 1.6, -2.2]], rimB: ["#ffc88a", 3.4, [3, 2, -2.6]], hemi: ["#8d6b8c", "#6a4034", 1.0], env: 0.32, screen: ["#ffd9a0", 0.7] },
  { key: ["#b9cfc6", 0.95, [2.2, 3.4, 3]], rimA: ["#35c493", 4.6, [-3, 2.6, -2.2]], rimB: ["#d9b56c", 3.8, [3, 2.2, -2.4]], hemi: ["#2b5548", "#0d1713", 1.25], env: 0.2, screen: ["#cfeade", 1.9] },
  { key: ["#fff6ea", 2.7, [2.4, 3.6, 3.4]], rimA: ["#f3efe6", 1.7, [-3, 2.4, -2.4]], rimB: ["#f3dfb4", 1.7, [3, 2, -2.6]], hemi: ["#f1eee6", "#d3cdc0", 1.15], env: 0.58, screen: ["#b9e6d6", 0.25] },
  { key: ["#f3ead8", 1.55, [2.2, 3.4, 3.4]], rimA: ["#35c493", 7.2, [-3, 2.4, -2.0]], rimB: ["#d9b56c", 7.6, [3, 2.4, -2.2]], hemi: ["#3b5a4e", "#141c18", 1.35], env: 0.34, screen: ["#cfeade", 1.2] },
];
/** Each look flattened to 33 numbers, so blending all of them every frame is one loop over a buffer. */
const ROW = 33;
const TABLE = LOOKS.map((l) => {
  const rgb = (hex: string) => new Color(hex).toArray(), lamp = ([hex, power, at]: Lamp) => [...rgb(hex), power, ...at];
  return new Float32Array([...lamp(l.key), ...lamp(l.rimA), ...lamp(l.rimB), ...rgb(l.hemi[0]), ...rgb(l.hemi[1]), l.hemi[2], l.env, ...rgb(l.screen[0]), l.screen[1]]);
});

/** The four poses, in the order of the chapters. The model carries them as one-frame animations of these names. */
const POSES = ["SeatTyping", "StandWave", "ZeroGFloat", "ConductRing"] as const;
export const SEAT = 0, STAND = 1, FLOAT = 2, CONDUCT = 3;
/** The plinth at scale 1: down to its last step, out to a corner, across. */
export const PLINTH = { base: 0.862, reach: 0.62, wide: 1.06 };
/** The room a pose takes at scale 1, measured from the seat by the build script. */
export interface Frame { top: number; base: number; left: number; right: number }
/** He turns about the middle of the plinth, not about his spine. */
const PIVOT = -0.17;
/** Where the soles stand, from the seat. */
const GROUND = -0.5603;

/** `float` lets the whole piece hover, `shadow` puts it on the ground, `lean` follows the scroll, `roll` banks him into a glide. `studio`
 *  takes the light from the sky to the matte stone, `noir` from there to the dark studio, `plinth` is how much of the plinth is left. */
export interface Pose { x: number; y: number; scale: number; turn: number; pitch: number; lean: number; roll: number; float: number; plinth: number; halo: number; haloX: number; studio: number; noir: number; shadow: number }
export const idlePose = (): Pose => ({ x: 0, y: 0, scale: 1, turn: 0, pitch: 0.09, lean: 0, roll: 0, float: 0, plinth: 1, halo: 0, haloX: 0, studio: 1, noir: 0, shadow: 1 });

/** How far he is into each pose. The scroll sets the goal, the body follows a moment later. */
export class Stance {
  readonly mix = new Float32Array([1, 0, 0, 0]);
  lookX = 0; lookY = 0;
  /** `share` of the way from pose `a` to pose `b`; `at once` when he was out of sight or nothing on the page should move. */
  between(a: number, b: number, share: number, atOnce: boolean) {
    for (let k = 0; k < 4; k++) {
      const goal = (k === a ? 1 - share : 0) + (k === b ? share : 0);
      this.mix[k] = atOnce ? goal : damp(this.mix[k], goal, 11, page.dt);
    }
  }
}

/** One bone or prop: its rotation (and position) in all four poses, and for the right arm the ends of its gestures. */
interface Joint { node: Object3D; q: Float32Array; p?: Float32Array; reach?: Quaternion[] }
interface Hand { hand: Object3D; curl: Vector3; fingers: Object3D[]; tips: Object3D[]; foot: Object3D; phase: number }
interface Drape { weights: number[]; at: number; pose: number; right: boolean }
interface Rig { joints: Joint[]; head: Object3D; torso: Object3D; shoulders: Object3D[]; hands: Hand[]; shins: Object3D[]; eyes: Object3D[]; glints: Object3D[]; plinth: Object3D[]; laptop: Object3D; inside: Object3D[]; drapes: Drape[]; smile: { weights: number[]; at: number } }

/** Blends four rotations by weight. They all sit in one hemisphere, so the normalized sum takes the short way. */
function blend(out: Quaternion, q: Float32Array, w: Float32Array) {
  let x = 0, y = 0, z = 0, s = 0;
  for (let k = 0; k < 4; k++) { const v = w[k], o = k * 4; if (v < 1e-4) continue; x += q[o] * v; y += q[o + 1] * v; z += q[o + 2] * v; s += q[o + 3] * v; }
  out.set(x, y, z, s).normalize();
}
/** The lattice stands behind his shoulders like a crown: how high its middle is above the seat, how far back, its scale, how far it leans
 * back from upright, and its roll. `reach` is its outer radius as it is drawn. */
export const HALO = { y: 1.30, z: -0.90, scale: 0.60, back: -0.50, roll: -0.20, reach: 0.80 };
const X = new Vector3(1, 0, 0), spin = new Quaternion(), aim = new Quaternion(), tilt = new Euler();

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
  private readonly mixed = new Float32Array(ROW);
  private readonly halo = lattice();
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
  private greetedAt = -99; private greetFor = 1.4; private noddedAt = -99;
  private beat = 0;
  private ring = 0; private ringX = 0; private ringZ = 0;

  constructor(url: string, engine: Engine, grain: Texture) {
    this.root.add(this.figure, this.halo.group);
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
      if (o instanceof SkinnedMesh && !o.morphTargetInfluences) body.push(o);
      if (!(o instanceof Mesh)) return;
      o.frustumCulled = false;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as MeshStandardMaterial[]) {
        dressStone(m, grain);
        if (m.name.startsWith("Plinth")) dissolve(m, this.fade);
        if (m.name === "Hoodie" || m.name === "Trousers") m.envMapIntensity = 0.8;
      }
      // Cloth is fitted per pose and per side, so the right sleeve can follow a wave while the left one keeps typing.
      for (const [name, at] of Object.entries(o.morphTargetDictionary ?? {})) {
        const [pose, side] = name.split(".");
        if (side) drapes.push({ weights: o.morphTargetInfluences!, at, pose: POSES.indexOf(pose as (typeof POSES)[number]), right: side === "R" });
      }
    });
    onePiece(body);
    this.screenMap = lapScreen(engine);
    // Keys and screen. With the lid shut nobody sees them, and they are six draw calls.
    const inside: Object3D[] = [];
    n.HeroLaptop.traverse((o) => { if (o instanceof Mesh && /^Key|LaptopKey|Bezel|Screen/.test((o.material as Material).name)) inside.push(o); });
    (n.ScreenMesh as Mesh).material = new MeshBasicMaterial({ map: this.screenMap, toneMapped: false });

    // The poses: one key per track, read once into flat tables.
    const clip = (name: string) => gltf.animations.find((c: AnimationClip) => c.name === name)!, joints = new Map<string, Joint>();
    POSES.forEach((name, k) => {
      const c = clip(name);
      this.frames[k] = c.userData as unknown as Frame;
      for (const t of c.tracks) {
        const [node, what] = t.name.split("."), j = joints.get(node) ?? { node: n[node], q: new Float32Array(16) };
        joints.set(node, j);
        if (what === "position") (j.p ??= new Float32Array(12)).set(t.values, k * 3);
        else { const v = t.values, flip = v[0] * j.q[0] + v[1] * j.q[1] + v[2] * j.q[2] + v[3] * j.q[3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) j.q[k * 4 + i] = v[i] * flip; }
      }
    });
    ["WaveIn", "WaveOut", "ConductLift"].forEach((name, k) => { for (const t of clip(name).tracks) ((joints.get(t.name.split(".")[0])!.reach ??= [])[k] = new Quaternion().fromArray(t.values)); });

    const hand = (s: "L" | "R", phase: number): Hand => ({ phase, hand: n[`Hand${s}`], curl: new Vector3().fromArray(n[`Index${s}`].userData.curl as number[]), fingers: ["Index", "Middle", "Ring"].map((f) => n[f + s]), tips: ["Index", "Middle", "Ring"].map((f) => n[`${f}Tip${s}`]), foot: n[`Foot${s}`] });
    const face = n.FaceDetails as Mesh;
    this.rig = {
      joints: [...joints.values()], head: n.Head, torso: n.Torso, shoulders: [n.ShoulderL, n.ShoulderR], hands: [hand("L", 0), hand("R", 1.7)], shins: [n.ShinL, n.ShinR],
      eyes: [n.EyeL, n.EyeR], glints: [n.GlintL, n.GlintR, n.GlintLowL, n.GlintLowR], plinth: [n.Plinth, n.PlinthFoot], laptop: n.HeroLaptop, inside,
      drapes, smile: { weights: face.morphTargetInfluences!, at: face.morphTargetDictionary!.Glad },
    };
    // Beside the laptop and not inside it: hiding a light changes the number of lights, and three would compile every shader again.
    gltf.scene.add(this.screen);
    gltf.scene.position.z = PIVOT;
    this.figure.add(gltf.scene);
  }

  /** A friendly wave with a nod and a small hop, over whatever he is doing. */
  greet(seconds = 1.4) { this.greets++; this.greetFor = seconds; this.greetedAt = page.time; }
  /** Noticing the pointer: one short nod. */
  notice() { if (page.time - this.noddedAt > 2.5) this.noddedAt = page.time; }
  /** 0..1 while he waves. */
  get greeting() { const u = page.time - this.greetedAt; return u > this.greetFor ? 0 : smooth(0, 0.22, u) * (1 - smooth(this.greetFor - 0.45, this.greetFor, u)); }

  private light(studio: number, noir: number) {
    const m = this.mixed, sky = page.sky, dark = studio * noir, stone = studio - dark, k = 1 - studio;
    for (let i = 0; i < ROW; i++) m[i] = TABLE[0][i] * sky.day * k + TABLE[1][i] * sky.sunset * k + TABLE[2][i] * sky.night * k + TABLE[3][i] * stone + TABLE[4][i] * dark;
    for (let i = 0; i < 3; i++) { const l = this.lamps[i], o = i * 7; l.color.setRGB(m[o], m[o + 1], m[o + 2]); l.intensity = m[o + 3]; l.position.set(m[o + 4], m[o + 5], m[o + 6]); }
    this.hemi.color.setRGB(m[21], m[22], m[23]); this.hemi.groundColor.setRGB(m[24], m[25], m[26]); this.hemi.intensity = m[27];
    this.scene.environmentIntensity = m[28];
    this.screen.color.setRGB(m[29], m[30], m[31]); this.screen.intensity = m[32] * (1 + 0.06 * Math.sin(page.time * 3.1));
  }

  update(pose: Pose, stance: Stance, still: boolean) {
    const t = page.time, { dt } = page, rig = this.rig, m = stance.mix, seat = m[SEAT], stand = m[STAND], float = m[FLOAT], conduct = m[CONDUCT];
    const wave = this.greeting, since = t - this.greetedAt;
    if (!still) { this.beat += dt * lerp(2.1, 9.6, wave); this.ring += dt * (0.10 + 0.05 * Math.sin(this.ring * 6)); }
    this.light(pose.studio, pose.noir);
    // Two slow waves that never line up, so the hovering does not read as a loop.
    const buoy = pose.float * (0.022 * Math.sin(t * 0.9) + 0.012 * Math.cos(t * 1.45)), hop = wave * 0.045 * Math.abs(Math.sin(since * 6.4)) * (1 - seat * 0.7);
    this.root.position.set(pose.x, pose.y + buoy, 0);
    this.root.scale.setScalar(pose.scale);
    this.figure.rotation.set(pose.pitch + pose.lean, pose.turn + pose.float * 0.02 * Math.sin(t * 0.55), pose.roll + pose.float * (0.012 * Math.sin(t * 0.7 + 1) + float * 0.022 * Math.cos(t * 0.47)));
    if (!rig) return;

    for (const j of rig.joints) {
      const { node, p, reach } = j;
      blend(node.quaternion, j.q, m);
      if (p) node.position.set(p[0] * seat + p[3] * stand + p[6] * float + p[9] * conduct, p[1] * seat + p[4] * stand + p[7] * float + p[10] * conduct, p[2] * seat + p[5] * stand + p[8] * float + p[11] * conduct);
      if (!reach) continue;
      // The right arm: the conductor's stroke keeps time with the ring's six-fold turn, a wave goes over everything.
      if (conduct > 0.01) node.quaternion.slerp(reach[2], conduct * (0.5 + 0.5 * Math.sin(this.ring * 6)));
      const up = Math.max(stand, wave);
      if (up > 0.01) node.quaternion.slerp(aim.slerpQuaternions(reach[0], reach[1], 0.5 + 0.5 * Math.sin(this.beat) * lerp(0.2, 1, wave)), up);
    }
    for (const d of rig.drapes) d.weights[d.at] = d.right ? m[d.pose] * (1 - wave) + (d.pose === STAND ? wave : 0) : m[d.pose];
    rig.smile.weights[rig.smile.at] = Math.max(stand * 0.75, wave, conduct * 0.35, float * 0.2);

    // Look at the pointer, relative to where the head is on screen; the shoulders follow a little.
    const active = !still && page.pointer.px >= 0, high = this.frames.length ? lerp(0.9, 1.35, 1 - seat) : 0.9;
    stance.lookX = damp(stance.lookX, active ? page.pointer.x - pose.x / (2 * (page.w / page.h)) : 0, 4, dt);
    stance.lookY = damp(stance.lookY, active ? page.pointer.y + (pose.y + pose.scale * high) / 2 : 0, 4, dt);
    const turn = clamp(stance.lookX * 0.56 - pose.turn * 0.35, -0.56, 0.56), bow = clamp(stance.lookY * 0.26, -0.26, 0.26);
    const hey = t - this.noddedAt, nod = wave * 0.13 * Math.sin(since * 9.5) + (hey < 0.7 ? 0.10 * Math.sin((hey / 0.7) * Math.PI) ** 2 : 0);
    const breath = Math.sin(t * 1.3);
    rig.head.quaternion.multiply(spin.setFromEuler(tilt.set(0.08 * seat + bow + nod + 0.012 * Math.sin(t * 1.3 + 0.6), turn, 0.03 - turn * 0.12 - wave * 0.07)));
    rig.torso.quaternion.multiply(spin.setFromEuler(tilt.set(0.014 * breath, turn * 0.14, 0.008 * Math.sin(t * 0.65))));
    for (let k = 0; k < 2; k++) {
      const h = rig.hands[k], ph = h.phase;
      rig.shoulders[k].quaternion.multiply(spin.setFromAxisAngle(X, 0.016 * Math.sin(t * 1.3 + 0.3) + float * 0.05 * Math.sin(t * 0.8 + ph)));
      // Weightless legs drift, one behind the other.
      if (float > 0.01) rig.shins[k].quaternion.multiply(spin.setFromAxisAngle(X, float * 0.07 * Math.sin(t * 0.73 + ph)));
      // Typing, on the plinth and in the air: short bursts with pauses, each finger on its own beat. The right hand stops while it waves.
      const busy = (seat + float * 0.85) * (k ? 1 - wave : 1), burst = busy < 0.01 ? 0 : smooth(-0.35, 0.25, Math.sin(t * 0.8 + ph * 0.6) + 0.35 * Math.sin(t * 2.3 + ph)) * busy;
      h.hand.quaternion.multiply(spin.setFromAxisAngle(h.curl, 0.035 * Math.sin(t * 5.1 + ph) * burst));
      for (let i = 0; i < 3; i++) {
        const press = 0.30 * burst * Math.max(0, Math.sin(t * (8.3 + i * 1.7) + ph + i * 2.1)) ** 2 + conduct * 0.05 * Math.sin(t * 1.1 + i * 0.7 + ph);
        h.fingers[i].quaternion.premultiply(spin.setFromAxisAngle(h.curl, press));
        h.tips[i].quaternion.premultiply(spin.setFromAxisAngle(h.curl, press * 0.5));
      }
      // One sneaker keeps time now and then: the toes lift, the heel stays on the stone. In the air both feet drift.
      const tap = k ? -0.17 * smooth(0.1, 0.7, Math.sin(t * 0.43)) * Math.max(0, Math.sin(t * 6.2)) ** 2 * seat : 0;
      h.foot.quaternion.multiply(spin.setFromAxisAngle(X, tap + float * 0.09 * Math.sin(t * 0.9 + ph * 1.3)));
    }

    if (t > this.blinkAt + 0.17) this.blinkAt = t + 2.2 + Math.random() * 3.4;
    const blink = (this.eyes = still ? 1 : 1 - 0.93 * Math.sin(Math.PI * clamp((t - this.blinkAt) / 0.17, 0, 1)));
    for (let i = 0; i < 2; i++) rig.eyes[i].scale.y = blink * (1 - wave * 0.16);
    for (let i = 0; i < 4; i++) rig.glints[i].visible = blink > 0.6;

    // In the air the laptop hovers a little out of step with him, but never so far that his fingers leave the keys or sink into them.
    // While he conducts it is out of the way.
    const lap = rig.laptop, size = 1 - smooth(0.05, 0.7, conduct);
    lap.visible = size > 0.02;
    for (const o of rig.inside) o.visible = seat + float > 0.004;
    lap.scale.setScalar(Math.max(size, 0.001));
    if (float > 0.01) {
      lap.position.x += float * 0.005 * Math.cos(t * 0.62); lap.position.y += float * 0.004 * Math.sin(t * 0.85 + 0.8);
      lap.quaternion.multiply(spin.setFromEuler(tilt.set(float * 0.010 * Math.sin(t * 0.71), float * 0.014 * Math.sin(t * 0.53), 0)));
    }
    // The glow hangs over the keyboard and travels with it.
    this.screen.position.set(0, 0.23, 0.22).applyQuaternion(lap.quaternion).add(lap.position);
    this.screen.intensity *= (seat + float * 4.5) * size;
    this.figure.position.y = hop;

    // The plinth sinks a quarter of a unit and dissolves as he gets up.
    this.fade.value = pose.plinth;
    for (const p of rig.plinth) { p.visible = pose.plinth > 0.004; p.position.y = (pose.plinth - 1) * 0.25; }
    this.ground.visible = pose.shadow > 0.01;
    this.ground.material.opacity = pose.shadow * (seat + (stand + conduct) * 0.9);
    this.ground.scale.setScalar(seat + (1 - seat) * 0.44);
    this.ground.position.set(0, seat * (0.002 - PLINTH.base) + (1 - seat) * (GROUND + 0.004) - hop, 0.08 * seat + (1 - seat) * 0.03);

    const halo = this.halo;
    halo.group.visible = pose.halo > 0.01;
    if (halo.group.visible) {
      // The pointer tips the ring a little, and each stroke of his hand sends a tremor through it.
      this.ringX = damp(this.ringX, active ? page.pointer.y * 0.055 : 0, 3.5, dt); this.ringZ = damp(this.ringZ, active ? -page.pointer.x * 0.07 : 0, 3.5, dt);
      const stroke = 0.012 * Math.sin(this.ring * 6);
      halo.group.rotation.set(HALO.back + this.ringX + 0.010 * Math.sin(t * 0.5), this.ringZ, HALO.roll + stroke, "ZXY");
      halo.wheel.rotation.z = this.ring;
      halo.group.scale.setScalar(lerp(0.82, 1, pose.halo) * HALO.scale);
      halo.group.position.set(pose.haloX, HALO.y + 0.012 * Math.sin(t * 0.7), HALO.z);
      for (let i = 0; i < halo.parts.length; i++) { const p = halo.parts[i]; p.opacity = pose.halo * (p.userData.full as number); }
    }
  }
  /** The first frames after he appears always show him awake. */
  wake() { this.blinkAt = page.time + 3.6; }
  dispose() { this.screenMap?.dispose(); this.scene.traverse((o) => { if (o instanceof Mesh || o instanceof LineSegments) { o.geometry.dispose(); for (const m of [o.material].flat() as Material[]) m.dispose(); } }); }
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

/** A ring cut from a MoS₂ honeycomb, drawn as bonds and atoms. `wheel` turns inside `group`, which holds the tilt. */
function lattice() {
  const group = new Group(), wheel = new Group(), a = 0.088, bonds: number[] = [], mo: number[] = [], s: number[] = [];
  const r0 = 1.0, r1 = 1.34, inside = (x: number, y: number) => { const r = Math.hypot(x, y); return r > r0 && r < r1; };
  for (let i = -18; i <= 18; i++) for (let j = -12; j <= 12; j++) {
    const x = a * Math.sqrt(3) * (i + j / 2), y = a * 1.5 * j;
    if (inside(x, y)) mo.push(x, y, 0);
    if (inside(x, y + a)) s.push(x, y + a, 0);
    for (const [dx, dy] of [[0, a], [a * Math.sqrt(3) / 2, -a / 2], [-a * Math.sqrt(3) / 2, -a / 2]]) if (inside(x, y) && inside(x + dx, y + dy)) bonds.push(x, y, 0, x + dx, y + dy, 0);
  }
  const lines = new LineSegments(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(bonds, 3)), new LineBasicMaterial({ color: "#1e7a5c", transparent: true }));
  lines.material.userData.full = 0.8;
  const parts: Material[] = [lines.material];
  group.add(wheel);
  wheel.add(lines);
  for (const [pts, color, size] of [[mo, "#b8934f", 0.027], [s, "#1f8a68", 0.016]] as const) {
    // Atoms as tiny hexagonal plates: they stay crisp at any size and cost one draw call.
    const pos: number[] = [];
    for (let i = 0; i < pts.length; i += 3) for (let k = 0; k < 6; k++) { const p = (Math.PI / 3) * k, q = (Math.PI / 3) * (k + 1); pos.push(pts[i], pts[i + 1], 0, pts[i] + size * Math.cos(p), pts[i + 1] + size * Math.sin(p), 0, pts[i] + size * Math.cos(q), pts[i + 1] + size * Math.sin(q), 0); }
    const m = new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pos, 3)), new MeshBasicMaterial({ color, transparent: true, side: DoubleSide, toneMapped: false }));
    m.material.userData.full = 0.95;
    parts.push(m.material);
    wheel.add(m);
  }
  group.visible = false;
  return { group, wheel, parts };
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
