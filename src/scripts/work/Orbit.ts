import { ACESFilmicToneMapping, Box3, DirectionalLight, Euler, Fog, Group, HemisphereLight, type InstancedMesh, Mesh, MeshDepthMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, type ShaderMaterial, type ShadowMaterial, Vector3, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Pose } from "../../data/show";
import { asset } from "../../lib/asset";
import { type Act, Actor } from "../film/Actor";
import { loadClips } from "../film/clips";
import { rehearse } from "../film/rehearse";
import { Screen } from "../film/Screen";
import { coming, fromMenu } from "../arrive";
import { clamp, covered } from "../util";
import { Loose, underneath } from "./Floor";
import { ground, MAKERS } from "./things";
import type { Thing } from "./things/kit";
import { type Photo, Wall } from "./Wall";
import { Wheel } from "./Wheel";

/** At the middle of the ring the window is ten metres high. */
const VIEW = 10, FOV = 30, FAR = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const a = new Vector3(), b = new Vector3(), q = new Quaternion(), still = new Quaternion(), turned = new Euler();
/** What the words leave free, in pixels from the upper edge. */
export type Band = [top: number, bottom: number];
/** The free bands of the three screens. In the second one only the lower edge counts: things stand on it. */
export interface Bands { hello: Band; ring: Band; wall: Band; /** For him on the last screen: how far down he may sit above the Back button and beside it, and where that button ends. */ seat: [above: number, beside: number, end: number] }
interface Item { id: string; deep: number; thing: Thing; group: Group; shade: ShadowMaterial; on: number; split: number; hover: number; /** Where the pointer lies on it, followed softly. */ lx: number; ly: number; x: number; y: number; r: number; z: number }

/** Three screens in one room. He says hello; then everything he made stands around him, and one thing can be taken out and held up close; then he turns round, and photographs stand around the visitor. */
export class Orbit {
  private readonly scene = new Scene(); private readonly lens = new PerspectiveCamera(FOV, 1, 0.5, 120); private readonly items: Item[]; private readonly seat: Thing; private readonly seatGroup = new Group();
  private him: Actor | null = null; private act: Act | null = null; private lift = 0; private w = 1; private h = 1; private time = 0; private last = performance.now(); private readonly small = Math.min(screen.width, screen.height) < 700;
  private readonly pointer = { x: 0, y: 0, sx: 0, sy: 0, at: -1e9 };
  /** How far the ring has closed around him (0 to 1), how far the photographs have come after it, and how far one thing has been taken out. */
  /** Height of the canvas. On a phone it also reaches under the address bar, which comes and goes; `h` is what is always visible. */
  private deep = 1; private band: Bands | null = null; private room: Band | null = null; private high = 1.55; private tight = 1;
  private around = 0; private hall = 0; private out = 0; private taken = -1; private pose: Required<Pose> | null = null; private aim: Pose | null = null;
  readonly ring: Wheel; readonly wall: Wall; private page = 1; over = -1;
  private readonly loose: Loose; private readonly under_ = underneath(); private readonly stool = underneath();
  /** How far the hand has turned the thing that is held up close. It swings back by itself. */
  private spin = 0; private spun = false;

  static async mount(host: HTMLElement, ids: string[], photos: Photo[]) {
    const canvas = document.createElement("canvas"), context = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance" });
    if (!context) throw new Error("WebGL 2 is missing");
    await document.fonts.ready;
    return new Orbit(host, new WebGLRenderer({ canvas, context, alpha: true, antialias: false }), ids, photos);
  }

  private constructor(private readonly host: HTMLElement, private readonly gl: WebGLRenderer, private readonly ids: string[], photos: Photo[]) {
    gl.debug.checkShaderErrors = import.meta.env.DEV; this.screen = new Screen(gl, this.small); gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setClearColor(0, 0);
    const pm = new PMREMGenerator(gl); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.42; pm.dispose();
    // What is far away fades into the white of the page.
    this.scene.fog = new Fog("#ffffff", FAR + 0.5, FAR + 21);
    const key = new DirectionalLight("#ffffff", 2.7), rim = new DirectionalLight("#cdeef6", 1.0); key.position.set(2.4, 10, 8.5); rim.position.set(-6, 5, -7);
    key.castShadow = true; const fine = !this.small && this.screen.step === 0; key.shadow.mapSize.setScalar(fine ? 2560 : 1536); key.shadow.radius = fine || this.small ? 6 : 3.6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 34 });
    this.scene.add(key, rim, new HemisphereLight("#ffffff", "#aab4b8", 0.45));
    this.items = ids.map((id) => { const thing = MAKERS[id](), group = new Group(), shade = ground(), floor = new Mesh(new PlaneGeometry(6.4, 4.2), shade); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.6; floor.receiveShadow = true; floor.renderOrder = -1; const box = new Box3().setFromObject(thing.group); group.add(thing.group, floor); this.scene.add(group); return { id, deep: box.max.z - box.min.z, thing, group, shade, on: 1, split: 0, hover: 0, lx: 0, ly: 0, x: 0, y: 0, r: 0, z: 0 }; });
    this.ring = new Wheel(ids.length); this.wall = new Wall(photos); this.scene.add(this.wall.group); this.seat = MAKERS.about(); this.seatGroup.add(this.seat.group); this.scene.add(this.seatGroup);
    this.loose = new Loose(this.small); this.seatGroup.add(this.loose.mesh); this.scene.add(this.under_, this.stool);
    // three.js has one material for all shadows and prepares it again whenever the next thing is of another kind. Each kind gets its own.
    const depth = [new MeshDepthMaterial(), new MeshDepthMaterial()]; this.scene.traverse((o) => { const m = o as InstancedMesh; if (m.isInstancedMesh && m.castShadow) m.customDepthMaterial = depth[+!!m.instanceColor]; });
    gl.domElement.setAttribute("aria-hidden", "true"); host.append(gl.domElement);
    const size = () => { this.w = innerWidth; this.page = this.h = document.querySelector<HTMLElement>("[data-ring]")?.offsetHeight || innerHeight; this.deep = host.offsetHeight || this.h; this.screen.resize(this.w, this.deep); this.lens.aspect = this.w / this.h; if (this.deep !== this.h) this.lens.setViewOffset(this.w, this.h, 0, 0, this.w, this.deep); else { this.lens.clearViewOffset(); this.lens.updateProjectionMatrix(); } };
    addEventListener("resize", size); size();
    addEventListener("pointermove", (e) => Object.assign(this.pointer, { x: (e.clientX / this.w) * 2 - 1, y: 1 - (e.clientY / this.deep) * 2, at: performance.now() }), { passive: true });
    void this.welcome(); requestAnimationFrame(this.frame);
  }

  /** Taller than wide, as in work.css: words below or above, never beside. Then everything keeps to the bands the words leave. */
  get tall() { return this.h > this.w * 1.05; }
  /** A phone on its side: laid out like a wide window, but so low that everything has to be a little smaller. */
  get low() { return !this.tall && this.h < 432; }
  /** `edge` is the margin of the page. */
  keep(bands: Bands, edge: number) { this.band = bands; const m = VIEW / this.h; this.wall.fit({ ...this.metres(bands.wall), half: (this.w * m) / 2, edge: edge * m, low: (0.5 - bands.seat[0] / this.h) * VIEW, lower: (0.5 - bands.seat[1] / this.h) * VIEW, back: (this.w / 2 - bands.seat[2]) * m, one: this.tall }, FAR); }
  /** Middle and height of a band in metres at the middle of the ring. */
  private metres([top, bottom]: Band) { return { mid: (0.5 - (top + bottom) / 2 / this.h) * VIEW, high: (Math.max(0, bottom - top) / this.h) * VIEW }; }
  /** The hand moves the ring or the wall by this many pixels, and lets go of it. */
  private angle(px: number, wall: boolean) { return wall ? this.wall.angle(px, this.h) : px / (this.radius() * (this.h / VIEW)) / 1.1; }
  drag(px: number, wall: boolean) { (wall ? this.wall.wheel : this.ring).drag(this.angle(px, wall)); }
  rest(pxPerMs: number, wall: boolean) { (wall ? this.wall.wheel : this.ring).rest(this.angle(pxPerMs * 1000, wall)); }
  /** Shows a project that was asked for by its address: no way there, it is simply open. */
  start(i: number, pose: Pose, room?: Band) { this.around = 1; this.take(i, pose, room); this.out = 1; this.pose!.on = 0; this.ring.turn = i * this.ring.step; }
  take(i: number, pose: Pose, room?: Band) { this.taken = i; this.hold(pose, room); if (room) { const m = this.metres(room); this.high = m.mid; this.tight = m.high; } const it = this.items[i]; this.pose = { ...pose, at: pose.at ?? [0, 0], split: 0, low: 0, on: it.on }; this.ring.to(i); }
  hold(pose: Pose, room?: Band) { this.aim = pose; this.room = room ?? null; }
  back() { this.aim = null; this.spun = false; }
  /** The hand turns the thing that is held by this many pixels; without a number it lets go. */
  twist(px?: number) { this.spun = px !== undefined; if (px !== undefined) this.spin = clamp(this.spin + px * 0.0075, -2.6, 2.6); }
  /** The thing under a point of the screen, the nearest first. */
  under(x: number, y: number) { let best = -1; this.items.forEach((it, i) => { if (it.group.visible && Math.hypot(x - it.x, (y - it.y) * 1.25) < it.r && (best < 0 || it.z > this.items[best].z)) best = i; }); return best; }

  /** A thing or a photograph gives way under the finger too, and comes back by itself. */
  press(x: number, y: number, wall: boolean) { if (wall) this.wall.press(x, y); else { const i = this.under(x, y); if (i >= 0) this.items[i].hover = -1.5; } }

  /** How high a thing of this size stands on the screen when it is held like this. */
  private reach(it: Item, W: number, H: number, o: Required<Pose>) { const p = Math.abs(Math.sin(o.pitch)), y = Math.abs(Math.sin(o.yaw)); return Math.cos(o.pitch) * (H + Math.abs(o.at[1])) + p * (y * (W + Math.abs(o.at[0])) + Math.cos(o.yaw) * it.deep); }
  private radius() { return clamp((this.w / this.h) * (VIEW / 2) * 0.725, 2.0, 6.9); }
  private async welcome() {
    const [body, moves] = await Promise.all([new GLTFLoader().loadAsync(asset(this.small ? "models/actor-lite.glb" : "models/actor.glb")), loadClips()]), him = (this.him = new Actor(body.scene, moves.clips, moves.bones, false));
    this.scene.add(him.group); this.act = this.greet(him); this.act.next(); this.first = rehearse(this.screen, this.scene, this.lens);
  }
  /** How high he floats when he comes from the menu, in his own metres. */
  get hover() { return this.tall ? 0.12 : 0.62; }
  private *greet(him: Actor): Act {
    him.place(0, 0, 0, 0.12, "Fall", 0); him.mood.smile = 0.8; this.lift = 5;
    // From the menu he is in the air already, not far above the atoms.
    const here = coming(); if (here) { this.lift = this.hover; him.gaze = 0; yield* fromMenu(him, this.lens); }
    for (let v = here ? 0 : 3; this.lift > 0; ) { const dt: number = yield; v += 22 * dt; this.lift = Math.max(0, this.lift - v * dt); }
    yield* him.act("Land", { fade: 0.06, until: 0.8 }); yield* him.act("SitDown", { fade: 0.2, rate: 1.1 }); him.play("SitIdle", { fade: 0.3 }); him.gaze = 1; him.mood.smile = 1;
    yield* him.wait(0.3); yield* him.act("DeskWave", { fade: 0.3 }); him.play("SitIdle", { fade: 0.35 });
  }

  private readonly frame = (t: number) => {
    requestAnimationFrame(this.frame);
    const dt = Math.min((t - this.last) / 1000, 0.05); this.last = t; if (document.hidden || covered.on) return; this.time += dt;
    const { pointer: p, w, h } = this, wide = w / h, half = (wide * VIEW) / 2, soft = (r: number) => 1 - Math.exp(-dt * r), { tall, low: short } = this, bands = tall || short ? this.band : null;
    p.sx += (p.x - p.sx) * soft(5); p.sy += (p.y - p.sy) * soft(5);
    if (this.out < 1) { this.around += (clamp(scrollY / this.page, 0, 1) - this.around) * soft(9); this.hall += (clamp(scrollY / this.page - 1, 0, 1) - this.hall) * soft(6); if (this.around > 0.6 && this.him) void this.wall.hang(this.gl); }
    this.ring.update(soft(5.5)); this.wall.wheel.update(soft(5.5));
    this.out = clamp(this.out + (this.aim ? dt / 0.95 : -dt / 0.85), 0, 1); if (!this.aim && this.out === 0) { this.taken = -1; this.pose = null; }
    const e = ease(this.out), k0 = ease(this.around), k1 = ease(this.hall), R = this.radius(), size = Math.min(1, R / 5.3), deep = clamp(R, 3.4, 5.6), high = tall ? 0.68 : 0.44, away = e * 46;
    // The floor lies so that the nearest thing always stands just above its name.
    const low = this.band ? this.metres(this.band.ring) : null, base = low ? low.mid - low.high / 2 + (tall ? 0.2 : 0.42) + (tall ? 0.22 * Math.max(0, low.high - 4.3) : 0) : -2.55, floor = ((base * (FAR - deep * Math.cos(high))) / FAR + deep * Math.sin(high)) / Math.cos(high), el = mix(mix(mix(0.06, high, k0), 0, k1), 0, e); this.lens.position.set(p.sx * 0.35 * k0 * (1 - e), Math.sin(el) * FAR - p.sy * 0.12 * k0, Math.cos(el) * FAR); this.lens.lookAt(0, 0, 0);

    if (!this.spun) this.spin *= 1 - soft(1.7); if (!this.pose) { this.under_.visible = false; this.spin = 0; }
    this.items.forEach((it, i) => {
      const { thing: g, group } = it, [l, r, lo, hi] = g.frame, mine = i === this.taken, enter = ease((this.around - 0.18 - (i % 3) * 0.05) / 0.62), leave = ease((this.hall - (i % 3) * 0.04) / 0.55), came = enter * (1 - leave), place = this.ring.angle(i), angle = place + (tall ? 0.2 : 0.12) * Math.sin(place) + (1 - enter) * 1.5 - leave * 1.5, W = r - l, H = hi - lo;
      it.hover += (+(this.over === i && !this.aim) - it.hover) * soft(8);
      // Its place in the ring. The two beside the front one keep a little more distance, and nothing covers anything else, whichever thing is in front.
      const close = clamp((Math.cos(angle) - 0.70) / 0.30, 0, 1), s = Math.min((tall ? 1.72 : 1.85) / W, Math.sqrt(3.1 / (W * H))) * mix(0.54, 1, clamp((size - 0.38) / 0.62, 0, 1)) * came * (1 + 0.08 * it.hover + (tall ? 0.70 : 0.50) * ease(close)), far = R * (1 + (1 - came) * 1.3), bob = 0.05 * Math.sin(this.time * 0.9 + i * 1.7);
      a.set(Math.sin(angle) * far - ((l + r) / 2) * s, floor - lo * s + bob, Math.cos(angle) * deep * (far / R)); let scale = s; const lean = Math.max(0, it.hover), hx = clamp(((p.x + 1) / 2 * w - it.x) / Math.max(1, it.r), -1, 1), hy = clamp(((1 - p.y) / 2 * this.deep - it.y) / Math.max(1, it.r), -1, 1); it.lx += (hx * lean - it.lx) * soft(9); it.ly += (hy * lean - it.ly) * soft(9); a.y += 0.10 * lean;
      still.setFromEuler(turned.set(it.ly * 0.30, -Math.sin(angle) * 0.35 + it.hover * 0.10 + it.lx * 0.55, 0)); if (!mine) a.z -= away;
      let on = 1, split = 0, shade = 0.2 * came;
      if (mine && this.pose) {
        // Held up close: its own size, side and shape for every step.
        const o = this.pose, n = this.aim ?? o, f = soft(this.out < 1 ? 30 : 3.6); for (const key of ["x", "y", "zoom", "yaw", "pitch", "on"] as const) o[key] += (n[key] - o[key]) * (key === "on" ? soft(1.6) : f);
        const at = n.at ?? [0, 0]; o.at[0] += (at[0] - o.at[0]) * f; o.at[1] += (at[1] - o.at[1]) * f; o.split += ((n.split ?? 0) - o.split) * soft(3); o.low += ((n.low ?? 0) - o.low) * f;
        const room = tall && this.room ? this.metres(this.room) : null; if (room) { this.high += (room.mid - this.high) * f; this.tight += ((room.high < 0.95 ? 0 : room.high) - this.tight) * f; }
        const big = tall ? Math.min((half * 1.75 * (1 + (o.zoom - 1) * 0.6)) / W, Math.max(0.001, (this.tight * 0.88) / this.reach(it, W, H, o))) : Math.min((half * 0.98) / W, (VIEW * 0.49) / H) * o.zoom * (short ? (o.low > 1.2 ? 0.001 : 0.8) : 1), near = turned.set(o.pitch - p.sy * 0.10, o.yaw + p.sx * 0.24 + this.spin + 0.03 * Math.sin(this.time * 0.5), 0);
        q.setFromEuler(near); b.set((l + r) / 2 + o.at[0], (lo + hi) / 2 + o.at[1], 0).multiplyScalar(big).applyQuaternion(q); b.set(tall ? -b.x : o.x * half - b.x, (tall ? this.high : o.y * VIEW * 0.5 + (short ? 0.4 : 0)) - b.y, -b.z);
        // Opened from the profile, over the first or the last screen, it has no place in the ring and no size there: then it grows out of the distance.
        const from = Math.max(s, big * 0.03); a.lerp(b, e); scale = from * (big / from) ** e; still.slerp(q, e); on = mix(1, o.on, e); split = o.split * e; shade *= 1 - e;
        // What it throws on the ground below it. On a tall screen the words are there, and so are the ways at the lower edge.
        const mid = (tall ? this.high : o.y * VIEW * 0.5 + (short ? 0.4 : 0)), tallness = this.reach(it, W, H, o) * big; this.under_.visible = !tall && e > 0.5 && o.zoom > 0.5; (this.under_.material as ShaderMaterial).uniforms.uShow.value = 0.17 * ease((e - 0.5) * 2) * ease((mid - tallness * 0.5 + 3.62) / 0.6);
        this.under_.position.set(o.x * half, mid - tallness * 0.5 - 0.42, -2.2); this.under_.scale.set(W * big * 0.92, 0.62, 1);
      }
      it.on = on; it.split = split; it.shade.opacity = shade; group.visible = (came > 0.004 || (mine && e > 0)) && (mine || e < 0.97); if (!group.visible) return;
      group.position.copy(a); group.scale.setScalar(Math.max(0.0001, scale)); group.quaternion.copy(still); g.update(this.time, on, split);
      // Where it is on the screen, for the hand.
      a.set(group.position.x + ((l + r) / 2) * scale, group.position.y + ((lo + hi) / 2) * scale, group.position.z); it.z = a.z; const d = FAR / (FAR - a.z); a.project(this.lens); it.x = ((a.x + 1) / 2) * w; it.y = ((1 - a.y) / 2) * this.deep; it.r = Math.max(W, H) * 0.46 * scale * d * (h / VIEW);
    });

    // Then the photographs: the visitor stands in the middle of them.
    this.wall.update(dt, this.hall * (1 - e), this.lens, w, h, this.deep);

    // He starts beside his own words, slides to the middle of the ring, and at the end turns round to look at the photographs too. On a tall screen they have it to themselves: he would be as small as a stamp there.
    const { seat } = this.wall, NEAR = (FAR - 2) / FAR, [l, r, lo, hi] = this.seat.frame, hello = bands ? this.metres(bands.hello) : { mid: 2.35, high: 3 }, alone = Math.min((tall ? half * 2.5 : half * 0.80) / (r - l), (tall ? hello.high : VIEW * 0.56) / (hi - lo)), k = mix(mix(alone, mix(0.86, 1.52, clamp((size - 0.38) / 0.62, 0, 1)), k0), tall ? 0.8 : seat.size * NEAR, k1);
    const sx = mix(mix(tall ? 0 : half * 0.47, 0, k0), tall ? half * -0.5 : seat.x * NEAR, k1), sy = mix(mix(tall ? hello.mid : -0.1, tall ? base + 3.1 : Math.min(1.75, base + 3.75), k0), tall ? -8.5 : (seat.low + ((hi - lo) / 2) * seat.size) * NEAR, k1) - ((lo + hi) / 2) * k, sz = 2 * k1 - away, back = k1 * (Math.PI - 0.62);
    this.seatGroup.visible = e < 0.97 && !(tall && this.hall > 0.985); this.seatGroup.position.set(sx, sy, sz); this.seatGroup.scale.setScalar(k); this.seatGroup.rotation.y = back; this.seat.update(this.time, Math.min(1, this.time / 1.6));
    { const m = this.stool, show = k0 * (1 - k1) * Math.max(0, 1 - e * 1.6); m.visible = show > 0.01; (m.material as ShaderMaterial).uniforms.uShow.value = 0.20 * show; m.position.set(sx, sy + lo * k - 0.10, sz - 1.2); m.scale.set((r - l) * k * 1.45, 0.95 * k, 1); } this.loose.update(this.time, ease((this.time - 0.5) / 1.8) * (1 - ease(this.around * 1.5)) * (1 - e), t - p.at < 6000 ? (p.sx * half - sx) / k : -99, (p.sy * VIEW * 0.5 - sy) / k, soft(4));
    const { him } = this;
    if (him) {
      him.group.visible = this.seatGroup.visible;
      if (him.group.visible) {
        if (this.act?.next(dt).done) this.act = null;
        him.size = k; him.yaw = him.aim = 0.12 + back; him.pos.set(sx + (0.02 * Math.cos(back) + 0.34 * Math.sin(back)) * k, sy + this.lift * k, sz + (0.34 * Math.cos(back) - 0.02 * Math.sin(back)) * k);
        const busy = t - p.at < 3500; a.copy(this.lens.position).multiplyScalar(0.6); if (busy) { a.x += p.x * half * 0.8; a.y += p.y * VIEW * 0.32; }
        // On the last screen his eyes belong to the photograph in front.
        him.look.copy(a).lerp(this.wall.front, k1); him.update(dt);
      }
    }
    if (this.first?.(dt)) this.first = null;
    this.screen.draw(this.scene, this.lens); if (!this.first && this.time > 3) this.screen.watch(dt);
    if (!this.live) { this.live = true; this.host.classList.add("is-live"); document.documentElement.classList.add("has-shelf"); }
    Object.assign(this.stats, { calls: this.screen.calls, triangles: this.screen.triangles, step: this.screen.step, front: this.ids[this.ring.front], photo: this.wall.wheel.front, hung: this.wall.hung, around: +this.around.toFixed(2), hall: +this.hall.toFixed(2), out: +this.out.toFixed(2), held: this.taken < 0 ? 0 : Math.round(this.items[this.taken].r), here: !!him, greeting: !!this.act });
  };
  private live = false; private readonly screen: Screen; private first: ((dt: number) => boolean) | null = null;
  /** `hold` lets scripts/still.mjs pose a thing for its picture, and with `cast` scripts/menu_stills.mjs holds the ring and directs him by hand. */
  readonly stats: Record<string, unknown> = (window.__work = Object.defineProperties({ hold: (pose: Pose) => this.hold(pose) }, { lens: { value: this.lens }, cast: { value: this } }));
}
