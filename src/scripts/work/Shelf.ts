import { ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { asset } from "../../lib/asset";
import { type Act, Actor } from "../film/Actor";
import { loadClips } from "../film/clips";
import { $$, clamp } from "../util";
import { cell } from "./things/cell";
import { city } from "./things/city";
import { device } from "./things/device";
import { electrode } from "./things/electrode";
import { flake } from "./things/flake";
import type { Thing } from "./things/kit";
import { lens } from "./things/lens";
import { reports } from "./things/reports";
import { rooms } from "./things/rooms";
import { windows } from "./things/windows";
import { wire } from "./things/wire";

const MAKERS: Record<string, () => Thing> = { about: flake, cvd: reports, "mos2-thesis": device, urbanpulse: city, "wayland-desktop": windows, "brin-andreev": wire, "thm-lab": rooms, pemfc: cell, "weak-lensing": lens, biosensor: electrode };
/** The window is ten metres high, seen through a long lens, so nothing leans at the edges. */
const VIEW = 10, FOV = 15, FAR = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);
/** Shadow on nothing: it fades towards the edge, so a thing never throws one on its neighbour's place. */
function ground() {
  const m = new ShadowMaterial({ opacity: 0.2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0;"); s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vAt; void main() {").replace("opacity * (", "opacity * (1.0 - smoothstep(0.55, 1.0, length(vAt))) * (");
  };
  return m;
}
interface Item { id: string; thing: Thing; group: Group; spot: HTMLElement | null; box: { x: number; y: number; w: number; h: number }; from: { x: number; y: number; k: number }; at: { x: number; y: number; k: number }; on: number; seen: number; hover: number; over: boolean; big: number }

/** Every project as a still thing that lies exactly where the page keeps a place for it (`data-thing`), on the shelf or at the head of its case. */
export class Shelf {
  private readonly scene = new Scene(); private readonly lens = new PerspectiveCamera(FOV, 1, 1, 90); private readonly items = new Map<string, Item>();
  private readonly ground = ground(); private him: Actor | null = null; private act: Act | null = null; private lift = 0;
  private w = 1; private h = 1; private time = 0; private last = performance.now(); private pointer = { x: 0, y: 0, sx: 0, sy: 0, at: -1e9 }; private readonly small = Math.min(screen.width, screen.height) < 700;

  static async mount(host: HTMLElement) {
    const canvas = document.createElement("canvas"), context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" });
    if (!context) throw new Error("WebGL 2 is missing");
    await document.fonts.ready;
    return new Shelf(host, new WebGLRenderer({ canvas, context, alpha: true, antialias: true }));
  }

  private constructor(private readonly host: HTMLElement, private readonly gl: WebGLRenderer) {
    gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.setClearColor(0, 0);
    const pm = new PMREMGenerator(gl); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.42; pm.dispose();
    const key = new DirectionalLight("#ffffff", 2.7), rim = new DirectionalLight("#cdeef6", 1.0); key.position.set(2.4, 10, 8.5); rim.position.set(-6, 5, -7);
    key.castShadow = true; key.shadow.mapSize.setScalar(this.small ? 1536 : 2560); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -11, right: 11, top: 7.5, bottom: -7.5, near: 2, far: 34 });
    this.scene.add(key, rim, new HemisphereLight("#ffffff", "#aab4b8", 0.45)); this.lens.position.z = FAR; this.lens.lookAt(0, 0, 0);
    gl.domElement.setAttribute("aria-hidden", "true"); host.append(gl.domElement);
    addEventListener("resize", () => this.measure()); new ResizeObserver(() => this.measure()).observe(document.body);
    addEventListener("pointermove", (e) => Object.assign(this.pointer, { x: (e.clientX / this.w) * 2 - 1, y: 1 - (e.clientY / this.h) * 2, at: performance.now() }), { passive: true });
    this.gather();
    requestAnimationFrame(this.frame);
  }

  /** Reads which places the page offers now. A thing that keeps its name but gets another place travels there. */
  gather() {
    const spots = $$("[data-thing]").filter((e) => e.checkVisibility()), wanted = new Set(spots.map((e) => e.dataset.thing!));
    for (const it of this.items.values()) if (!wanted.has(it.id)) it.spot = null;
    for (const spot of spots) {
      const id = spot.dataset.thing!; let it = this.items.get(id);
      if (!it) {
        const thing = MAKERS[id](), group = new Group(), floor = new Mesh(new PlaneGeometry(6.4, 4.2), this.ground); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.6; floor.receiveShadow = true; floor.renderOrder = -1;
        group.add(thing.group, floor); this.scene.add(group);
        it = { id, thing, group, spot, box: { x: 0, y: 0, w: 1, h: 1 }, from: { x: 0, y: 0, k: 0 }, at: { x: 0, y: 0, k: 0 }, on: 0, seen: 0, hover: 0, over: false, big: 0 }; this.items.set(id, it);
        if (id === "about") void this.welcome();
      } else if (it.spot !== spot && it.seen > 0.01) { it.big = 1; it.from = { ...it.at }; } else it.seen = 0;
      it.spot = spot;
      const door = spot.closest<HTMLElement>("a") ?? spot; door.onpointerenter = () => (it!.over = true); door.onpointerleave = () => (it!.over = false); door.onfocus = () => (it!.over = true); door.onblur = () => (it!.over = false); it.over = false;
    }
    this.measure();
  }
  private measure() {
    this.w = innerWidth; this.h = innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, this.small ? 1.5 : 1.75)); this.gl.setSize(this.w, this.h, false); this.lens.aspect = this.w / this.h; this.lens.updateProjectionMatrix();
    for (const it of this.items.values()) if (it.spot) { const r = it.spot.getBoundingClientRect(); it.box = { x: r.left + r.width / 2, y: r.top + scrollY + r.height / 2, w: r.width, h: r.height }; }
  }

  private async welcome() {
    const [body, moves] = await Promise.all([new GLTFLoader().loadAsync(asset(this.small ? "models/actor-lite.glb" : "models/actor.glb")), loadClips()]), him = (this.him = new Actor(body.scene, moves.clips, moves.bones, false));
    this.scene.add(him.group); this.act = this.greet(him); this.act.next();
  }
  /** The only time he is on this page: he drops in, sits down and says hello. */
  private *greet(him: Actor): Act {
    him.place(0, 0, 0, 0.12, "Fall", 0); him.mood.smile = 0.8; this.lift = 5;
    for (let v = 3; this.lift > 0; ) { const dt: number = yield; v += 22 * dt; this.lift = Math.max(0, this.lift - v * dt); }
    yield* him.act("Land", { fade: 0.06, until: 0.8 }); yield* him.act("SitDown", { fade: 0.2, rate: 1.1 }); him.play("SitIdle", { fade: 0.3 }); him.gaze = 1; him.mood.smile = 1;
    yield* him.wait(0.3); yield* him.act("DeskWave", { fade: 0.3 }); him.play("SitIdle", { fade: 0.35 });
  }

  private readonly frame = (t: number) => {
    requestAnimationFrame(this.frame);
    const dt = Math.min((t - this.last) / 1000, 0.05); this.last = t; if (document.hidden) return; this.time += dt;
    const { pointer: p, w, h } = this, m = VIEW / h, y0 = scrollY; p.sx += (p.x - p.sx) * (1 - Math.exp(-dt * 5)); p.sy += (p.y - p.sy) * (1 - Math.exp(-dt * 5));
    let any = false;
    for (const it of this.items.values()) {
      const { box: b, thing: g } = it, x = (b.x - w / 2) * m, y = -(b.y - y0 - h / 2) * m, k = Math.min((b.w * 0.88 * m) / g.wide, (b.h * 0.86 * m) / 2.75), near = !!it.spot && Math.abs(b.y - y0 - h / 2) < h / 2 + b.h * 0.75;
      it.seen = clamp(it.seen + (it.spot ? dt / 0.35 : -dt / 0.22), 0, 1); it.big = Math.max(0, it.big - dt / 0.75); it.hover += (+it.over - it.hover) * (1 - Math.exp(-dt * 7));
      const go = it.big ** 3, s = it.spot ? 1 : it.seen; it.at = it.spot ? { x: x + (it.from.x - x) * go, y: y + (it.from.y - y) * go, k: k + (it.from.k - k) * go } : it.at;
      it.group.visible = near || it.big > 0 || (!it.spot && it.seen > 0); if (!it.group.visible) { if (it.spot) it.on = 0; continue; } any = true;
      it.on = Math.min(1, it.on + dt / 2.2);
      const scale = it.at.k * s * (1 + 0.06 * it.hover), tilt = it.id === "about" ? 0.05 : 0.20;
      it.group.scale.setScalar(Math.max(0.0001, scale)); it.group.rotation.set(tilt - p.sy * 0.05, p.sx * 0.10 + it.hover * 0.22, 0); it.group.position.set(it.at.x, it.at.y - g.middle * scale, 0); g.update(this.time, it.on);
    }
    const seat = this.items.get("about"), { him } = this;
    if (him && seat) { him.group.visible = seat.group.visible && !!seat.spot; if (him.group.visible) { const k = seat.group.scale.x; him.size = k; him.pos.set(seat.group.position.x + 0.02 * k, seat.group.position.y + this.lift * k, 0.34 * k); if (this.act?.next(dt).done) this.act = null; him.look.set(t - p.at < 3500 ? p.x * VIEW * this.lens.aspect * 0.5 : 0, t - p.at < 3500 ? p.y * VIEW * 0.5 : 1, FAR * 0.6); him.update(dt); } }
    if (any || !this.empty) { this.gl.render(this.scene, this.lens); this.empty = !any; }
    if (!this.live) { this.live = true; this.host.classList.add("is-live"); document.documentElement.classList.add("has-shelf"); }
    Object.assign(this.stats, { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, seen: [...this.items.values()].filter((i) => i.group.visible).map((i) => i.id), here: !!him, greeting: !!this.act, moving: [...this.items.values()].some((i) => i.big > 0) });
  };
  private empty = false; private live = false;
  readonly stats: Record<string, unknown> = (window.__work = {});
}
