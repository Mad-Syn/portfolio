import { BufferAttribute, type Bone, type BufferGeometry, Color, Group, type IUniform, type Mesh, MeshStandardMaterial, Quaternion, ShaderMaterial, SkinnedMesh, Vector2, Vector3 } from "three";
import { type Clip, type ClipName, Pose } from "./clips";
import { clamp } from "../util";
import { shadowOf } from "./fuse";

/** A piece of acting. It runs a frame at a time, `yield` hands back the seconds that have passed. */
export type Act = Generator<void, void, number>;
interface PlayOptions { fade?: number; at?: number; rate?: number }
interface Foot { thigh: Bone; calf: Bone; foot: Bone; ball: Bone; down: boolean; lock: Vector3; shift: Vector3; low: number }

const UP = new Vector3(0, 1, 0);
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), v5 = new Vector3(), a1 = new Vector3(), a2 = new Vector3();
const q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), q4 = new Quaternion();
const ease = (t: number) => t * t * (3 - 2 * t);
const turnBy = (from: number, to: number) => ((to - from + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
export const RIGHT = Math.PI / 2;
/** A bowed head hides its own face, and seen from a little above it looks flat. In these clips he keeps it up, no lower than this, and only his eyes go down to the keys. */
const UPRIGHT = new Set<ClipName>(["Type", "TypeFast", "DeskType", "DeskWave", "TurnLaptop", "SitIdle", "Idle", "Talk", "Wave", "Cheer"]), BOW = 0.03;

/** What the shaders on his body share. Between the two `slab` planes he is a wave of points, outside he is solid. */
export const bodyUniforms = { uTime: { value: 0 }, uSlab: { value: new Vector2(1e6, 1e6) }, uOver: { value: 0 }, uPixel: { value: 1 }, uCyan: { value: new Color("#1f9ab8") }, uDark: { value: 0 } } satisfies Record<string, IUniform>;

/**
 * Muhammad on stage. Clips run in real time and hand over in short fades, always starting from the pose that is on screen: whatever
 * interrupts whatever, no frame shows a rest pose or a jump.
 */
export class Actor {
  readonly group = new Group();
  /** Where he stands, in metres of the world, and which way he looks: 0 is towards the camera, RIGHT is the way of the story. */
  readonly pos = new Vector3();
  yaw = 0; aim = 0; speed = 0; size = 1;
  clip: Clip; at = 0; rate = 1;
  /** The point he looks at, and how much of his attention it has. */
  readonly look = new Vector3(0, 1.6, 10); gaze = 0;
  /** Something in the world that holds his eyes instead of the visitor. */
  watch: Vector3 | null = null;
  /** 1 while he nods. */
  nod = 0;
  readonly mood = { smile: 0.25, up: 0, down: 0 };
  /** The feet may be held to the ground. Off while he flies, sits or lies. */
  grounded = false;
  onStep: (() => void) | null = null;
  /** For the audit: how far a planted foot has slid at most, in metres. */
  slide = 0;
  readonly bones: Record<string, Bone> = {};
  private order: Bone[] = [];
  private pose: Pose; private from: Pose; private fade = 0; private fading = 0;
  private feet: Foot[] = [];
  private masks: { mesh: SkinnedMesh; index: Record<string, number> }[] = [];
  private held = { smile: 0.25, up: 0, down: 0, gx: 0, gy: 0, gaze: 0, chin: 0 };
  /** Takes the turn of the head at rest away, so that what is left is where he faces. */
  private readonly rest = new Quaternion();
  private blink = 0; private nextBlink = 1.4; private clock = 0;
  readonly points: SkinnedMesh[] = [];

  constructor(readonly model: Group, readonly clips: Record<ClipName, Clip>, names: string[], points = true) {
    this.group.add(model);
    const body: SkinnedMesh[] = [];
    model.traverse((o) => {
      if ((o as Bone).isBone) this.bones[o.name] = o as Bone;
      const m = o as SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.frustumCulled = false; m.castShadow = true; m.receiveShadow = m.name !== "Eyes";
      dress(m.material as MeshStandardMaterial, m); body.push(m);
      if (m.morphTargetDictionary) this.masks.push({ mesh: m, index: m.morphTargetDictionary });
    });
    this.order = names.map((n) => this.bones[n]);
    const missing = names.filter((n) => !this.bones[n]);
    if (missing.length) throw new Error(`Bones missing: ${missing.join(", ")}`);
    for (const s of ["l", "r"]) this.feet.push({ thigh: this.bones[`thigh_${s}`], calf: this.bones[`calf_${s}`], foot: this.bones[`foot_${s}`], ball: this.bones[`ball_${s}`], down: false, lock: new Vector3(), shift: new Vector3(), low: 0 });
    this.pose = new Pose(names.length); this.from = new Pose(names.length);
    this.rest.copy(this.wayTo(this.bones.Head)).invert();
    this.clip = clips.Fall;
    this.pose.sample(this.clip, 0);
    // A copy of him comes with a skeleton for every mesh. They all are the same one, and it only has to be worked out once.
    for (const m of body) if (m.skeleton !== body[0].skeleton && m.skeleton.bones.every((b, i) => b === body[0].skeleton.bones[i])) { m.skeleton.dispose(); m.bind(body[0].skeleton, m.bindMatrix); }
    const shadow = shadowOf(body); if (shadow) model.add(shadow);
    if (points) this.scatter();
  }

  /** The same body again as points, one per corner of its mesh. */
  private scatter() {
    const material = new ShaderMaterial({ uniforms: bodyUniforms, vertexShader: POINTS_V, fragmentShader: POINTS_F, transparent: true, depthWrite: false });
    this.model.traverse((o) => {
      const m = o as SkinnedMesh;
      if (!m.isSkinnedMesh || m.name === "Trims" || m.name === "Patches" || m.customDepthMaterial) return;
      const g = (m.geometry as BufferGeometry).clone();
      g.setIndex(null); g.morphAttributes = {};
      const seed = new Float32Array(g.attributes.position.count);
      for (let i = 0; i < seed.length; i++) seed[i] = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      g.setAttribute("aSeed", new BufferAttribute(seed, 1));
      const tint = (m.material as MeshStandardMaterial).color.clone(), own = material.clone();
      own.uniforms = { ...bodyUniforms, uTint: { value: tint } };
      const p = new SkinnedMesh(g, own);
      // A skinned mesh that the renderer draws as points: the skinning stays, the triangles go.
      Object.defineProperties(p, { isMesh: { value: false }, isPoints: { value: true } });
      p.bind(m.skeleton, m.bindMatrix);
      p.frustumCulled = false; p.visible = false; p.renderOrder = 5;
      this.points.push(p);
    });
    this.points.forEach((p) => this.model.add(p));
  }

  play(name: ClipName, { fade = 0.22, at = 0, rate = 1 }: PlayOptions = {}) {
    if (this.clip.name === name && this.clip.loop && this.fading >= this.fade) { this.rate = rate; return; }
    this.from.copy(this.pose);
    this.fade = fade; this.fading = 0;
    this.clip = this.clips[name]; this.at = at; this.rate = rate;
  }

  /** Puts him somewhere at once, in the middle of a loop. Only for jumps of the page. */
  place(x: number, y: number, z: number, yaw: number, clip: ClipName, fade = 0.25) {
    this.pos.set(x, y, z); this.yaw = this.aim = yaw; this.speed = 0; this.size = 1; this.watch = null; this.nod = 0;
    for (const f of this.feet) { f.down = false; f.shift.set(0, 0, 0); }
    this.play(clip, { fade });
  }

  /* ── Pieces of acting ── */
  *wait(s: number): Act { for (let t = 0; t < s; ) t += yield; }

  /** Plays a clip to its end, or to `until`, and calls each cue on time. */
  /** `during` ends it early: some acting is only worth it while somebody is watching. */
  *act(name: ClipName, { fade = 0.2, at = 0, rate = 1, until = Infinity, cues = [] as [number, () => void][], during = (): boolean => true } = {}): Act {
    this.play(name, { fade, at, rate });
    const clip = this.clip, end = Math.min(until, clip.seconds);
    let t = at, next = 0;
    while (t < end && during()) {
      t += (yield) * rate;
      while (next < cues.length && t >= cues[next][0]) cues[next++][1]();
    }
    while (next < cues.length) cues[next++][1]();
  }

  /** Turns on the spot. */
  *face(yaw: number, seconds = 0.35): Act { this.aim = yaw; yield* this.wait(seconds); }

  /** One frame of walking or running towards a point. Returns the distance that is left. */
  step(dt: number, x: number, z: number, top: number) {
    const dx = x - this.pos.x, dz = z - this.pos.z, left = Math.hypot(dx, dz);
    if (left < 0.02) { this.speed = 0; this.gait(); return 0; }
    // Speeds up like a person, and brakes early enough to stop where he means to.
    const want = Math.min(top, Math.sqrt(2 * 15 * left) + 0.05);
    this.speed += clamp(want - this.speed, -30 * dt, 17 * dt);
    const by = Math.min(this.speed * dt, left);
    this.pos.x += (dx / left) * by; this.pos.z += (dz / left) * by;
    if (left > 0.12) this.aim = Math.atan2(dx, dz);
    this.gait();
    return left - by;
  }

  /** The clip that fits the speed, at the pace that keeps the feet from sliding. */
  gait() {
    const v = this.speed, now = this.clip.name;
    const next: ClipName = v < 0.12 ? "Idle" : v < (now === "Jog" ? 2.0 : 2.6) ? "Walk" : v < (now === "Sprint" ? 6.4 : 7.2) ? "Jog" : "Sprint";
    if (next !== now) {
      const legs = (n: ClipName) => n === "Walk" || n === "Jog" || n === "Sprint";
      // Both gaits start on the same foot, so the new one takes over at the same point of the stride.
      const at = legs(next) && legs(now) ? (this.at / this.clip.seconds) * this.clips[next].seconds : 0;
      this.play(next, { fade: next === "Idle" ? 0.28 : 0.2, at });
    }
    this.rate = next === "Idle" ? 1 : clamp(v / this.clips[next].speed, 0.35, 2.2);
  }

  *go(x: number, z: number, top = 6): Act {
    this.grounded = true;
    while (this.step(yield, x, z, top) > 0.02);
    this.speed = 0; this.gait();
  }

  /** Crouch, flight along an arc, landing. `cue` rings at touchdown. */
  *hop(x: number, y: number, z: number, cue: () => void, high = 0.7): Act {
    this.grounded = false;
    this.aim = Math.atan2(x - this.pos.x, z - this.pos.z);
    // The clip of the jump lifts the pelvis itself, so it is left as soon as the feet leave the ground.
    yield* this.act("Hop", { fade: 0.12, at: 0.05, until: 0.30, rate: 1.25 });
    const from = v5.copy(this.pos).clone(), far = Math.hypot(x - from.x, z - from.z), rise = Math.max(0, y - from.y) + high;
    const up = Math.sqrt(2 * 15 * rise), time = up / 15 + Math.sqrt((2 * (rise + from.y - y)) / 15);
    this.play("Air", { fade: 0.2 });
    for (let t = 0; t < time; ) {
      t = Math.min(time, t + (yield));
      const w = t / time;
      this.pos.set(from.x + (x - from.x) * w, from.y + up * t - 7.5 * t * t, from.z + (z - from.z) * w);
    }
    this.pos.set(x, y, z);
    this.speed = Math.min(far / time, 3);
    cue();
    yield* this.act("HopLand", { fade: 0.08, at: 0.34, until: 0.95 });
    this.speed = 0;
  }

  /** Pulls himself up a ledge a metre high. The clip carries the body; his own place catches up at the end. */
  *climb(cue: () => void): Act {
    this.grounded = false;
    const from = this.pos.clone(), c = this.clips.Climb, end = c.frames - 1;
    this.play("Climb", { fade: 0.12, rate: 0.72 });
    for (let t = 0; t < c.seconds; ) {
      t = Math.min(c.seconds, t + (yield) * 0.72);
      const f = Math.min(t * c.fps, end - 0.001), i = Math.floor(f), w = f - i, get = (k: number) => c.travel![i * 3 + k] * (1 - w) + c.travel![i * 3 + 3 + k] * w;
      this.pos.set(from.x + Math.sin(this.yaw) * get(2), from.y + get(1), from.z + Math.cos(this.yaw) * get(2));
    }
    cue();
    this.play("Idle", { fade: 0.3 });
    yield* this.wait(0.3);
  }

  /* ── The frame ── */
  update(dt: number) {
    this.clock += dt;
    this.at += dt * this.rate;
    const c = this.clip;
    if (c.loop) this.at %= c.seconds; else this.at = Math.min(this.at, c.seconds);
    this.pose.sample(c, this.at);
    if (this.fading < this.fade) { this.fading += dt; this.pose.blend(this.from, ease(Math.min(1, this.fading / this.fade))); }
    const { q, hip } = this.pose;
    this.order.forEach((b, i) => b.quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]));
    const root = this.order[0];
    this.bones.pelvis.position.set(hip[0], hip[1], hip[2]).applyQuaternion(q1.copy(root.quaternion).invert());

    this.yaw += turnBy(this.yaw, this.aim) * (1 - Math.exp(-dt * 11));
    this.group.position.copy(this.pos); this.group.rotation.y = this.yaw; this.group.scale.setScalar(this.size);

    // Breath, on top of everything.
    const breath = Math.sin(this.clock * 1.7) * 0.012;
    this.turnBone(this.bones.spine_03, q1.setFromAxisAngle(v1.set(1, 0, 0), -breath));
    this.glance(dt);
    this.expression(dt);
    this.group.updateMatrixWorld(true);
    this.plant(dt);
  }

  /** The turn of a bone, counted from the skeleton. */
  private wayTo(b: Bone) { q2.copy(b.quaternion); for (let p = b.parent as Bone; p?.isBone; p = p.parent as Bone) q2.premultiply(p.quaternion); return q2; }

  /** Turns a bone in the axes of his body, not its own. */
  private turnBone(b: Bone, by: Quaternion) {
    q2.identity();
    for (let p = b.parent as Bone; p?.isBone; p = p.parent as Bone) q2.premultiply(p.quaternion);
    b.quaternion.premultiply(q2).premultiply(by).premultiply(q2.invert());
  }

  /** Neck, head and pupils share the way to whatever has his attention. */
  private glance(dt: number) {
    const h = this.held, near = 1 - Math.exp(-dt * 6);
    v1.copy(this.watch ?? this.look).sub(this.pos).divideScalar(this.size);
    v1.y -= 1.62;
    v1.applyAxisAngle(UP, -this.yaw);
    const ahead = v1.z > -0.35 * Math.hypot(v1.x, v1.z) ? 1 : 0;
    const gx = clamp(Math.atan2(v1.x, Math.max(v1.z, 0.05)), -1.25, 1.25), gy = clamp(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -0.6, 0.6);
    h.gaze += (this.gaze * ahead - h.gaze) * near;
    h.gx += (gx - h.gx) * near; h.gy += (gy - h.gy) * near;
    for (const [b, k] of [[this.bones.neck_01, 0.32], [this.bones.Head, 0.42]] as const) {
      const nod = this.nod * Math.max(0, Math.sin(this.clock * 9)) * 0.30;
      q3.setFromAxisAngle(UP, h.gx * k * h.gaze).multiply(q4.setFromAxisAngle(v2.set(1, 0, 0), -h.gy * k * h.gaze + nod * k));
      this.turnBone(b, q3.clone());
    }
    v1.set(0, 0, 1).applyQuaternion(q3.copy(this.wayTo(this.bones.Head)).multiply(this.rest));
    const bowed = UPRIGHT.has(this.clip.name) ? Math.max(0, -Math.asin(clamp(v1.y, -1, 1)) - BOW) : 0;
    h.chin += (bowed - h.chin) * near;
    if (h.chin < 1e-3) return;
    v2.set(v1.z, 0, -v1.x).normalize();
    this.turnBone(this.bones.neck_01, q3.setFromAxisAngle(v2, -h.chin * 0.45).clone()); this.turnBone(this.bones.Head, q3.setFromAxisAngle(v2, -h.chin * 0.55).clone());
  }

  private expression(dt: number) {
    const h = this.held, m = this.mood, near = 1 - Math.exp(-dt * 9);
    h.smile += (m.smile - h.smile) * near; h.up += (m.up - h.up) * near; h.down += (m.down - h.down) * near;
    if ((this.nextBlink -= dt) < 0) { this.blink = 0.17; this.nextBlink = 1.6 + ((this.clock * 7.31) % 1) * 3.2; }
    this.blink = Math.max(0, this.blink - dt);
    const shut = Math.sin((Math.min(this.blink, 0.17) / 0.17) * Math.PI);
    // The eyes lead, the head follows.
    const x = clamp(h.gx * 0.55 * h.gaze + Math.sin(this.clock * 0.37) * 0.12, -1, 1), y = clamp(h.gy * 0.7 * h.gaze - h.chin * 1.5, -1, 1);
    for (const { mesh, index } of this.masks) {
      const w = mesh.morphTargetInfluences!, set = (k: string, v: number) => { if (index[k] !== undefined) w[index[k]] = v; };
      set("Blink", shut); set("Smile", h.smile); set("BrowUp", h.up); set("BrowDown", h.down); set("LookX", x); set("LookY", y);
    }
  }

  /** A foot that is down stays where it came down, until the clip lifts it. */
  private plant(dt: number) {
    if (this.size !== 1) return;
    const walking = this.speed > 0.2;
    for (const f of this.feet) {
      f.ball.getWorldPosition(v1);
      const h = v1.y - this.pos.y, down = this.grounded && this.fading >= this.fade * 0.5 && h < (f.down ? 0.085 : 0.066);
      if (down && !f.down) { f.lock.copy(v1).add(f.shift); if (walking) this.onStep?.(); }
      f.down = down;
      if (down) {
        v2.set(f.lock.x - v1.x, 0, f.lock.z - v1.z);
        // The leg has a limit: past it the foot gives way in one go rather than dragging.
        if (v2.length() > 0.24) { f.lock.copy(v1); v2.set(0, 0, 0); }
        f.shift.copy(v2);
      } else f.shift.multiplyScalar(Math.exp(-dt * 14));
      if (f.shift.lengthSq() > 1e-6) this.leg(f, f.shift);
      if (!down) continue;
      // A leg at full stretch cannot hold on: the foot lets go and finds a new place instead of dragging along.
      const off = v3.copy(f.lock).sub(f.ball.getWorldPosition(v4)).setY(0).length();
      if (off > 0.022) { f.down = false; f.shift.multiplyScalar(0.9); } else this.slide = Math.max(this.slide, off);
    }
  }

  /** Two-bone IK: moves the ankle by `shift` and keeps the sole's angle. */
  private leg(f: Foot, shift: Vector3) {
    const a = f.thigh.getWorldPosition(a1), b = f.calf.getWorldPosition(a2), c = f.foot.getWorldPosition(v1), t = v2.copy(c).add(shift);
    const ab = v3.copy(b).sub(a), ac = v4.copy(c).sub(a), cb = v5.copy(b).sub(c), l1 = ab.length(), l2 = cb.length(), was = ac.length(), will = clamp(t.distanceTo(a), 0.1, (l1 + l2) * 0.999);
    const angle = (x: number) => Math.acos(clamp(x, -1, 1)), corner = (n: number) => angle((l1 * l1 + l2 * l2 - n * n) / (2 * l1 * l2)), hip = (n: number) => angle((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n));
    const axis = ac.clone().cross(ab);
    if (axis.lengthSq() < 1e-8) return;
    axis.normalize();
    const bend = new Quaternion().setFromAxisAngle(axis, hip(will) - hip(was)), swing = new Quaternion().setFromUnitVectors(ac.clone().normalize(), t.clone().sub(a).normalize());
    const knee = new Quaternion().setFromAxisAngle(axis, corner(will) - corner(was)), sole = f.foot.getWorldQuaternion(new Quaternion());
    const thighW = f.thigh.getWorldQuaternion(new Quaternion()), calfW = f.calf.getWorldQuaternion(new Quaternion()), parent = f.thigh.parent!.getWorldQuaternion(new Quaternion());
    const upper = swing.multiply(bend), thighN = upper.clone().multiply(thighW), calfN = upper.clone().multiply(knee).multiply(calfW);
    f.thigh.quaternion.copy(parent.invert().multiply(thighN));
    f.calf.quaternion.copy(thighN.clone().invert().multiply(calfN));
    f.foot.quaternion.copy(calfN.invert().multiply(sole));
    f.thigh.updateMatrixWorld(true);
  }

  /** Solid outside the slab, points inside it; the points are drawn only while he is near it or in overdrive. */
  refresh(near: boolean) { const on = near || bodyUniforms.uOver.value > 0.01; for (const p of this.points) p.visible = on; }
  headAt(out: Vector3) { return this.bones.Head.getWorldPosition(out).add(v1.set(0, 0.13 * this.size, 0)); }
  hipsAt(out: Vector3) { return this.bones.pelvis.getWorldPosition(out); }
  dispose() { this.model.traverse((o) => (o as Mesh).geometry?.dispose()); }
}

const dressed = new WeakSet<MeshStandardMaterial>();
/** What reaches down over his hips. */
const HEMS = new Set(["Jacket", "Facing", "Shirt", "Trims"]);
/** Cuts the body where the slab begins and ends, and lights the cut. When he sits, the hem of what he wears above rides up his lap, as cloth does: left where it was it came out again between his legs. */
function dress(m: MeshStandardMaterial, mesh: SkinnedMesh) {
  if (dressed.has(m)) return;
  dressed.add(m);
  m.envMapIntensity = m.name === "Skin" ? 0.75 : 1;
  const hem = { value: +HEMS.has(m.name) }, bone = (n: string) => mesh.skeleton.bones.findIndex((b) => b.name === n), [hip, left, right] = ["pelvis", "thigh_l", "thigh_r"].map((n) => `${bone(n)}.0`);
  m.onBeforeCompile = (s) => {
    s.uniforms.uHem = hem;
    s.uniforms.uSlab = bodyUniforms.uSlab; s.uniforms.uCyan = bodyUniforms.uCyan; s.uniforms.uOver = bodyUniforms.uOver; s.uniforms.uTime = bodyUniforms.uTime;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vStage; uniform float uHem;").replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_SKINNING
      if (uHem > 0.5 && position.y < HEM_TOP) {
        vec3 trunk = normalize(mat3(getBoneMatrix(${hip})) * vec3(0.0, -1.0, 0.0)), l = normalize(mat3(getBoneMatrix(${left})) * vec3(0.0, -1.0, 0.0)), r = normalize(mat3(getBoneMatrix(${right})) * vec3(0.0, -1.0, 0.0));
        float sits = smoothstep(0.62, 0.22, max(dot(trunk, l), dot(trunk, r)));
        transformed.y = mix(position.y, HEM_TOP - (HEM_TOP - position.y) * 0.18, sits);
      }
      #endif`.replaceAll("HEM_TOP", "0.468")).replace("#include <project_vertex>", "#include <project_vertex>\nvStage = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vStage; uniform vec2 uSlab; uniform vec3 uCyan; uniform float uOver, uTime;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vStage.x > uSlab.x && vStage.x < uSlab.y) discard;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float cut = min(abs(vStage.x - uSlab.x), abs(vStage.x - uSlab.y));
        totalEmissiveRadiance += uCyan * 3.0 * exp(-cut * 26.0);
        totalEmissiveRadiance += uCyan * uOver * (0.25 + 1.4 * pow(0.5 + 0.5 * sin(vStage.y * 9.0 - uTime * 11.0), 8.0));`);
  };
}

const POINTS_V = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute float aSeed;
uniform float uTime, uOver, uPixel; uniform vec2 uSlab;
varying float vShow, vGlow;
void main() {
  vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  float into = smoothstep(uSlab.x - 0.10, uSlab.x + 0.22, w.x), out_ = 1.0 - smoothstep(uSlab.y - 0.22, uSlab.y + 0.45, w.x), inside = into * out_;
  float phase = 4.2 * (w.x - uSlab.x) - uTime * 8.0, loose = inside * (0.35 + 0.65 * aSeed);
  w.y += sin(phase) * 0.17 * loose; w.z += cos(phase * 0.8 + w.y * 3.0) * 0.20 * loose; w.x += (aSeed - 0.35) * 0.55 * loose;
  float halo = uOver * step(aSeed, 0.4);
  w.xyz += halo * vec3(sin(aSeed * 91.0 + uTime * 2.0), 0.35 + fract(aSeed * 17.0 + uTime * 0.7), cos(aSeed * 57.0 + uTime * 1.7)) * 0.16;
  vShow = max(inside, halo * 0.8); vGlow = 0.45 + 0.55 * sin(phase + aSeed * 2.0);
  vec4 mv = viewMatrix * w;
  gl_Position = vShow < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  gl_PointSize = clamp(uPixel * (0.010 + 0.012 * aSeed) / -mv.z, 1.5, 14.0);
}`;
const POINTS_F = /* glsl */ `
uniform vec3 uCyan, uTint; uniform float uDark; varying float vShow, vGlow;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  vec3 c = mix(mix(uCyan, uTint, 0.35), mix(uCyan * 1.25, vec3(1.0), 0.75 * vGlow), uDark);
  gl_FragColor = vec4(c, vShow * smoothstep(0.5, 0.36, r));
  #include <colorspace_fragment>
}`;
