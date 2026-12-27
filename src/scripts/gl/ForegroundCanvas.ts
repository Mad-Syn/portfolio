import { type Camera, NeutralToneMapping, type Object3D, PerspectiveCamera, PMREMGenerator, type Scene, type Texture, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { asset } from "../../lib/asset";
import { type Box, inView, page } from "../ScrollDirector";
import { play } from "../SoundEngine";
import { $$, clamp, motion, reducedMotion } from "../util";
import { type Engine, SKY_SIZE } from "../wasm";
import { Avatar, CONDUCT, FLOAT, idlePose, PLINTH, type Pose, SEAT, STAND, Stance } from "./Avatar";
import { type GenieFrame, GeniePass } from "./GeniePass";
import { compile, grainTexture, lerp, pause, smooth } from "./kit";
import { PortalRig, THROUGH } from "./PortalRig";
import { WorkRail } from "./WorkRail";

const FOV = 26, VIEW = 4, EYE = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);

/** The places the layout keeps for him, and his pose in each. */
const PLACES = ["hero", "about", "depth", "lab"] as const;
type Place = (typeof PLACES)[number];
type Whereabouts = Place | "journey" | "";
const POSE: Record<Place, number> = { hero: SEAT, about: STAND, depth: FLOAT, lab: CONDUCT };
/** The plinth is seen from a little above. */
const TILT = 0.09;
/** A place in the window: world units, and his size there. */
interface Spot { x: number; y: number; k: number }
const nowhere = (): Spot => ({ x: 0, y: 0, k: 1 });

/** Layer 2: the figure, the exhibition rail and the laptop portal, all in one transparent canvas above the type. */
export class ForegroundCanvas {
  readonly renderer: WebGLRenderer;
  readonly avatar: Avatar;
  readonly rail: WorkRail;
  readonly portal: PortalRig;
  /** World units: the plane z = 0 shows exactly VIEW units over the canvas height. */
  private readonly camera = new PerspectiveCamera(FOV, 1.6, 1, 30);
  private readonly grain: Texture;
  private genie?: GeniePass;
  private w = 1; private h = 1;
  private stale = true;
  private dirty = true;
  private readonly pose: Pose = idlePose();
  private readonly stance = new Stance();
  private readonly spots: Record<Place, Spot> = { hero: nowhere(), about: nowhere(), depth: nowhere(), lab: nowhere() };
  /** How far the scroll has blown him over: a loose spring, so he swings back upright when the page stops. */
  private sway = 0; private swing = 0;
  /** His way to About in the frame before, to notice the moment he lands. */
  private stride = 0;
  /** What the audit reads: where he is, how often he was drawn in this frame and at most in any frame, and how far along his way. */
  readonly companion = { place: "" as Whereabouts, draws: 0, most: 0, toAbout: 0, toDepth: 0, toWork: 0, sway: 0, mix: this.stance.mix, pose: this.pose };
  /** He was out of the picture a frame ago. */
  private woke = true;
  private welcomed = false;
  private readonly titles = [...document.querySelectorAll<HTMLElement>("[data-portal-title]")];
  private readonly paper = document.querySelector<HTMLElement>("[data-portal-paper]")!;
  private readonly dom = { titles: -1, paper: -1 };

  constructor(private readonly host: HTMLElement, engine: Engine, noise: Uint8Array) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, stencil: false, powerPreference: "high-performance" });
    const r = this.renderer;
    r.setClearColor(0, 0);
    r.autoClear = false;
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.debug.checkShaderErrors = import.meta.env.DEV;
    host.append(r.domElement);
    this.camera.position.z = EYE;
    this.grain = grainTexture(noise, SKY_SIZE);
    this.avatar = new Avatar(asset("models/muhammad-avatar.glb"), engine, this.grain);
    this.rail = new WorkRail(engine.orbit);
    this.portal = new PortalRig(engine, this.grain);
    this.resize();
    new ResizeObserver(() => (this.stale = true)).observe(host);
    // The slots under him take the pointer, so nothing has to ask what lies under it.
    for (const el of $$("[data-slot]")) {
      if (!(PLACES as readonly string[]).includes(el.dataset.slot!)) continue;
      el.addEventListener("click", () => { const trick = this.avatar.poke(); play(trick); dispatchEvent(new CustomEvent("trick", { detail: trick })); });
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.avatar.notice(); });
    }
    // He looks at whichever card in About is being read, and conducts while the Lab's controls move.
    for (const el of $$("[data-card-react]")) {
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.avatar.react = Number(el.dataset.cardReact); });
      el.addEventListener("pointerleave", () => { this.avatar.react = -1; });
    }
    addEventListener("quantum:activity", (e) => this.avatar.excite((e as CustomEvent<number>).detail));
  }

  private resize() {
    this.stale = false;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.w = this.host.clientWidth; this.h = this.host.clientHeight;
    this.renderer.setSize(this.w, this.h);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  /** Compiles a scene and draws it once into a single pixel: programs, buffers and textures reach the GPU before it scrolls in. */
  async prime(scene: Scene, camera: Camera) {
    await compile(this.renderer, scene, camera);
    const culled: Object3D[] = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    this.renderer.setScissor(0, 0, 1, 1);
    this.renderer.setScissorTest(true);
    this.renderer.render(scene, camera);
    this.renderer.setScissorTest(false);
    for (const o of culled) o.frustumCulled = true;
    this.dirty = true;
  }

  /** Runs before the preloader lifts, so the first scroll does not hitch. */
  async warm() {
    const pmrem = new PMREMGenerator(this.renderer);
    this.avatar.scene.environment = this.portal.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    await this.avatar.ready;
    await pause();
    this.avatar.update(this.pose, this.stance, true);
    await this.prime(this.avatar.scene, this.camera);
    // Counted by the scene itself, so it holds for every way of drawing him.
    this.avatar.scene.onBeforeRender = () => { this.companion.draws++; };
  }

  /** The parts below the fold, one small step at a time. */
  async loadRest(each: () => void) {
    await Promise.all([
      this.portal.load().then(() => this.prime(this.portal.scene, this.portal.camera)),
      this.rail.load((map) => { this.renderer.initTexture(map); each(); }).then(() => this.prime(this.rail.scene, this.rail.camera)),
    ]);
  }

  private clip(top: number, bottom: number) {
    const a = Math.max(0, top), b = Math.min(this.h, bottom);
    this.renderer.setScissor(0, this.h - b, this.w, Math.max(0, b - a));
    this.renderer.setScissorTest(true);
  }
  /** Page pixels to world units on z = 0. */
  private wx(px: number) { return ((px - this.w / 2) / this.h) * VIEW; }
  private wy(py: number) { return -((py - this.h / 2) / this.h) * VIEW; }
  /** Top edge of a sticky stage, so what stands in it is glued to the page and not to the window. */
  private top(r: Box) { return r.top > 0 ? r.top : Math.min(0, r.bottom - page.h); }

  frame() {
    const r = this.renderer, still = reducedMotion() || motion.paused, c = this.companion;
    if (this.stale) this.resize();
    this.blow(still);
    const work = inView("work") && !page.flat, portal = inView("portal") && !page.flat && this.portal.loaded && page.p.portal < 0.96, here = this.whereabouts();
    this.syncDom();
    c.draws = 0;
    if (here !== c.place) { c.place = here; this.woke = true; }
    if (!here && !work && !portal) { if (this.dirty) { r.setScissorTest(false); r.clear(); this.dirty = false; } return; }
    this.dirty = true;
    r.setScissorTest(false);
    r.clear();
    if (work) this.drawRail();
    if (here) this.drawCompanion(here, still);
    if (portal) this.drawPortal();
    r.setScissorTest(false);
    c.most = Math.max(c.most, c.draws);
  }

  /* ── The companion: one figure, drawn once per frame. He gets up from the plinth in the hero, glides to the left of About and waves,
     drifts to the middle in front of the three large words, and banks away to the right before the exhibits arrive. In the Lab he comes
     out of the dark once more. He is at home in the window and not in a section, so no border ever cuts him. ── */

  /** Which part of his way he is on, or nothing while he is out of the picture. The flat layout has no way to walk: there he simply
   *  stands in the place that shows the most of itself. */
  private whereabouts(): Whereabouts {
    const { rects, flat, h } = page;
    if (!flat) {
      if (rects.work.top > h * 0.5) return "journey";
      const s = page.slots.lab, top = rects.lab.top + (s?.y ?? 0);
      return s && s.h > 40 && top < h && top + s.h > 0 ? "lab" : "";
    }
    let best: Whereabouts = "", most = 0;
    for (const id of PLACES) {
      const s = page.slots[id];
      if (!s || s.h < 40 || !inView(id)) continue;
      const y = this.floor(id) + s.y, seen = Math.min(h, y + s.h) - Math.max(0, y);
      if (seen > most) { most = seen; best = id; }
    }
    return best;
  }
  /** Where a place begins in the window right now, for the layouts in which he is part of the page. */
  private floor(id: Place) { const b = page.rects[id]; return id === "lab" || (page.flat && id !== "about") ? b.top : this.top(b); }

  /** The spot in a slot the layout has reserved: soles or the last step on its lower edge, hair at the upper one. */
  private settle(id: Place, top: number): Spot {
    const out = this.spots[id], s = page.slots[id], k = POSE[id], f = this.avatar.frames[k], seat = +(k === SEAT), reach = PLINTH.reach * seat;
    if (!s) return out;
    const up = seat ? 1.26 : f.top + (id === "lab" ? 0.06 : 0), left = seat ? PLINTH.wide / 2 : f.left, right = seat ? PLINTH.wide / 2 : f.right;
    const h = (s.h / this.h) * VIEW, w = (s.w / this.h) * VIEW, low = seat ? PLINTH.base + reach * Math.sin(TILT) : f.base + 0.03, across = (left + right) * 1.03;
    let size = h / 2.1, base = low;
    // The front corner of the plinth is nearer than the rest and tips towards the camera, so it reaches lower. Three rounds settle it.
    for (let i = 0; i < 3; i++) { base = (low * EYE) / (EYE - reach * size); size = Math.min((h * (0.965 + 0.035 * seat)) / (up + base), w / across); }
    out.k = size;
    out.x = this.wx(s.x + s.w / 2) + ((left - right) / 2) * size;
    // Standing, his soles are a little in front of the plane the page is measured on. Without this they would slide over the floor.
    out.y = this.wy(top + s.y + s.h) * (1 - (id === "depth" ? 0 : 0.24 * size * (1 - seat)) / EYE) + base * size;
    return out;
  }
  /** The scroll is a wind: it tips him over a little, and he swings back upright as it dies down. */
  private blow(still: boolean) {
    const goal = still ? 0 : clamp(page.velocity * 0.0046, -0.21, 0.21), dt = page.dt / 2;
    for (let i = 0; i < 2; i++) { this.swing += ((goal - this.sway) * 95 - this.swing * 11.5) * dt; this.sway += this.swing * dt; }
    if (Math.abs(goal) + Math.abs(this.sway) + Math.abs(this.swing) < 0.0006) this.sway = this.swing = 0;
    this.companion.sway = this.sway;
  }

  private drawCompanion(here: Exclude<Whereabouts, "">, still: boolean) {
    const o = this.pose, atOnce = still || this.woke;
    if (this.woke) { this.woke = false; this.avatar.wake(); }
    o.roll = o.deep = 0; o.lit = 1;
    if (here === "journey") this.journey(atOnce, still); else this.stay(here, atOnce);
    o.lean = this.sway * 0.62; o.roll += this.sway * 0.34 * (o.turn >= 0 ? 1 : -1);
    // Behind an edge of the window, on his way in or out: nothing to draw.
    const half = ((this.w / this.h) * VIEW) / 2, k = o.scale;
    if (o.x - k > half || o.x + k < -half || o.y + 2.2 * k < -VIEW / 2 || o.y - 1.1 * k > VIEW / 2) return;
    this.avatar.room = half / k;
    this.avatar.update(o, this.stance, still);
    this.renderer.setScissorTest(false);
    this.renderer.render(this.avatar.scene, this.camera);
    this.renderer.clearDepth();
  }

  /** The hero, About and the three large words are three waypoints in the window, and the way out begins at the last. The scroll moves him
   *  along; every number is a blend of two neighbours, so there is no frame in which anything about him jumps. */
  private journey(atOnce: boolean, still: boolean) {
    const o = this.pose, c = this.companion, { rects, h, p } = page, from = this.settle("hero", 0), to = this.settle("about", 0), drift = this.settle("depth", 0);
    const t = (c.toAbout = smooth(0.06, 0.88, clamp(-rects.hero.top / rects.hero.height, 0, 1))), swell = Math.sin(Math.PI * t);
    const d = (c.toDepth = smooth(0.08, 0.96, clamp((h - rects.depth.top) / h, 0, 1))), away = (c.toWork = clamp((h * 1.30 - rects.work.top) / (h * 0.66), 0, 1));
    // Down into the studio: sideways first, then down, like someone stepping off a ledge.
    o.scale = lerp(from.k, to.k, t);
    o.x = lerp(from.x, to.x, lerp(t, Math.sin((t * Math.PI) / 2), 0.55));
    o.y = lerp(from.y, to.y, t) - 0.10 * swell;
    o.turn = lerp(0.42, 0.08, t) - 0.34 * swell; o.pitch = lerp(TILT, 0.05, t); o.roll = 0.06 * swell;
    o.float = lerp(0.8, 0, t) + 0.4 * swell; o.plinth = 1 - smooth(0, 0.42, t);
    o.studio = smooth(0.12, 0.72, t); o.shadow = smooth(0.74, 1, t); o.shards = 1 - smooth(0.05, 0.5, t);
    if (t > 0.955 && this.stride <= 0.955 && !still && !d) this.avatar.land();
    this.stride = t;
    if (t > 0.78 && !this.welcomed && !still) { this.welcomed = true; this.avatar.greet(1.6); }
    if (!d) return this.stance.between(SEAT, STAND, smooth(0.04, 0.60, t), atOnce);
    // Off the floor and to the middle, where he hangs before the words and turns slowly round himself while they pass behind him.
    const rise = Math.sin(Math.PI * d);
    o.x = lerp(o.x, drift.x, d); o.y = lerp(o.y, drift.y, d) + 0.10 * rise; o.scale = lerp(o.scale, drift.k, d);
    o.turn = lerp(o.turn, lerp(-0.62, 0.10, p.depth), d); o.pitch = lerp(o.pitch, 0.02, d); o.roll = -0.12 * rise;
    o.float = Math.max(o.float, d); o.shadow *= 1 - smooth(0, 0.22, d); o.shards = Math.max(o.shards, smooth(0.35, 0.95, d));
    if (!away) return this.stance.between(STAND, FLOAT, smooth(0.04, 0.72, d), atOnce);
    // The rail gets the stage to itself: he banks into a curve and is gone over the right edge before the next headline comes up.
    const half = ((this.w / this.h) * VIEW) / 2, gone = away ** 1.7;
    o.x += gone * (half - drift.x + 1.35 * o.scale); o.y += 0.62 * smooth(0, 1, away); o.turn += 0.85 * smooth(0, 1, away); o.roll -= 0.42 * Math.sin((Math.PI * away) / 2) * (1 - 0.4 * away); o.scale *= 1 - 0.14 * away;
    o.shards *= 1 - smooth(0.05, 0.55, away);
    this.stance.between(FLOAT, FLOAT, 1, atOnce);
  }

  /** The Lab, and every place in the flat layout: he keeps to one spot and moves with the page. */
  private stay(id: Place, atOnce: boolean) {
    const o = this.pose, floor = this.floor(id), at = this.settle(id, floor), k = POSE[id], seat = +(id === "hero"), lab = +(id === "lab"), depth = +(id === "depth");
    o.x = at.x; o.y = at.y; o.scale = at.k;
    o.turn = seat ? 0.42 : lab ? -0.20 : depth ? -0.42 : 0.08; o.pitch = seat ? TILT : 0.05; o.float = Math.max(0.8 * seat, depth); o.plinth = seat;
    o.studio = o.shadow = 1 - seat; o.shadow -= depth; o.deep = lab; o.shards = Math.max(seat, depth);
    if (lab) {
      // Out of the dark: first the rings, then the light on him.
      const s = page.slots.lab, e = page.flat ? 1 : smooth(0.05, 1, clamp((page.h - floor - s.y) / (s.h * 1.25), 0, 1));
      o.lit = 0.06 + 0.94 * e; o.y -= (1 - e) * 0.16; o.scale *= 0.94 + 0.06 * e; o.shadow = 0.55 * e;
    }
    this.stance.between(k, k, 1, atOnce);
  }

  private drawRail() {
    const w = page.rects.work, s = page.slots.rail;
    if (!s) return;
    const top = this.top(w);
    this.rail.update(top + s.y + s.h / 2, s.h, this.w, this.h, EYE);
    this.clip(Math.max(top, w.top), w.bottom);
    this.renderer.render(this.rail.scene, this.rail.camera);
    this.renderer.clearDepth();
  }

  private drawPortal() {
    const s = page.rects.portal, top = this.top(s);
    this.portal.update(page.p.portal, smooth(1, 0, s.top / page.h));
    this.renderer.clearDepth();
    this.clip(Math.max(top, s.top), s.bottom);
    // The camera frames the window; while the stage is still sliding in, its picture slides with it.
    this.renderer.setViewport(0, -top, this.w, this.h);
    this.renderer.render(this.portal.scene, this.portal.camera);
    this.renderer.setViewport(0, 0, this.w, this.h);
  }

  /** The few DOM fades that belong to the 3D stages. Written only when a value really changes. */
  private syncDom() {
    const p = page.p.portal, lost = page.flat || !this.portal.loaded, { dom } = this;
    const titles = lost ? 1 : 1 - smooth(0.40, 0.52, p), paper = lost || p < THROUGH ? 1 : 0;
    if (titles !== dom.titles) { dom.titles = titles; for (let i = 0; i < this.titles.length; i++) this.titles[i].style.opacity = String(titles); }
    if (paper !== dom.paper) this.paper.style.opacity = String((dom.paper = paper));
  }

  /** Called by the Genie lab. The first call builds the pass. */
  drawGenie(ctx: CanvasRenderingContext2D, f: GenieFrame) { (this.genie ??= new GeniePass(this.renderer)).draw(ctx, f); this.dirty = true; }

  dispose() { this.avatar.dispose(); this.rail.dispose(); this.portal.dispose(); this.genie?.dispose(); this.grain.dispose(); this.avatar.scene.environment?.dispose(); this.renderer.dispose(); }
}
