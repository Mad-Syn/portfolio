import { type Camera, NeutralToneMapping, type Object3D, PerspectiveCamera, PMREMGenerator, type Scene, type Texture, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { asset } from "../../lib/links";
import { type Box, inView, page } from "../ScrollDirector";
import { chime } from "../SoundEngine";
import { $$, clamp, motion, reducedMotion } from "../util";
import { type Engine, SKY_SIZE } from "../wasm";
import { Avatar, CONDUCT, FLOAT, type Frame, HALO, idlePose, PLINTH, type Pose, SEAT, STAND, Stance } from "./Avatar";
import { type GenieFrame, GeniePass } from "./GeniePass";
import { compile, grainTexture, lerp, pause, smooth } from "./kit";
import { PortalRig, THROUGH } from "./PortalRig";
import { WorkRail } from "./WorkRail";

const FOV = 26, VIEW = 4, EYE = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);

/** The build script measures each pose from the front. These two are turned on the page: the laptop reaches out to one side, and the
 *  halo is wider and higher than he is. */
const TURNED: Record<number, Partial<Frame>> = { [FLOAT]: { left: 0.68, right: 0.56 }, [CONDUCT]: { top: HALO.y + HALO.reach * 0.88, left: HALO.reach, right: HALO.reach } };
/** The places the layout keeps for him, and his pose in each. */
const PLACES = ["hero", "about", "depth", "prelude"] as const;
type Place = (typeof PLACES)[number];
type Whereabouts = Place | "journey" | "";
const POSE: Record<Place, number> = { hero: SEAT, about: STAND, depth: FLOAT, prelude: CONDUCT };
/** The plinth is seen from a little above. */
const TILT = 0.09;
/** He starts to rise when the Prelude fills this share of the window. */
const RISE = 0.36;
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
  private readonly spots: Record<Place, Spot> = { hero: nowhere(), about: nowhere(), depth: nowhere(), prelude: nowhere() };
  /** What the audit reads: where he is, how often he was drawn in this frame and at most in any frame, and how far along his way. */
  readonly companion = { place: "" as Whereabouts, draws: 0, most: 0, toAbout: 0, toDepth: 0, toWork: 0, mix: this.stance.mix, pose: this.pose };
  /** He was out of the picture a frame ago. */
  private woke = true;
  private welcomed = false;
  private readonly titles = [...document.querySelectorAll<HTMLElement>("[data-portal-title]")];
  private readonly words = document.querySelector<HTMLElement>("[data-prelude-words]")!;
  private readonly paper = document.querySelector<HTMLElement>("[data-portal-paper]")!;
  private readonly dom = { titles: -1, words: -1, paper: -1 };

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
      el.addEventListener("click", () => { this.avatar.greet(); chime(); });
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.avatar.notice(); });
    }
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
    this.avatar.update(Object.assign(this.pose, { halo: 1 }), this.stance, true);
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

  /* ── The companion: one figure, drawn once per frame. He walks the page with the visitor, from the plinth in the hero to the left of
     About, up into the air beside the headline in Depth and out to the right. He is at home in the window and not in a section, so no
     border ever cuts him. After the archive he rises again in the Prelude. ── */

  /** Which part of his way he is on, or nothing while he is out of the picture. The flat layout has no way to walk: there he simply
   *  stands in the place that shows the most of itself. */
  private whereabouts(): Whereabouts {
    const { rects, flat, h } = page;
    if (!flat) {
      if (rects.work.top > h * 0.32) return "journey";
      return inView("prelude") && rects.prelude.top < h * (1 - RISE) ? "prelude" : "";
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
  private floor(id: Place) { const b = page.rects[id]; return page.flat && id !== "about" ? b.top : this.top(b); }

  /** The spot in a slot the layout has reserved: soles or the last step on its lower edge, hair or fingertips at the upper one. */
  private settle(id: Place, top: number): Spot {
    const out = this.spots[id], s = page.slots[id], k = POSE[id], f = this.avatar.frames[k], turned = TURNED[k], seat = +(k === SEAT), reach = PLINTH.reach * seat;
    if (!s) return out;
    const up = seat ? 1.26 : (turned?.top ?? f.top), left = seat ? PLINTH.wide / 2 : (turned?.left ?? f.left), right = seat ? PLINTH.wide / 2 : (turned?.right ?? f.right);
    const h = (s.h / this.h) * VIEW, w = (s.w / this.h) * VIEW, low = seat ? PLINTH.base + reach * Math.sin(TILT) : f.base + 0.03, across = (left + right) * 1.03;
    let size = h / 2.1, base = low;
    // The front corner of the plinth is nearer than the rest and tips towards the camera, so it reaches lower. Three rounds settle it.
    for (let i = 0; i < 3; i++) { base = (low * EYE) / (EYE - reach * size); size = Math.min((h * (0.965 + 0.035 * seat)) / (up + base), w / across); }
    out.k = size;
    out.x = this.wx(s.x + s.w / 2) + ((left - right) / 2) * size;
    // Standing, his soles are a little in front of the plane the page is measured on. Without this they would slide over the floor.
    out.y = this.wy(top + s.y + s.h) * (1 - (0.24 * size * (1 - seat)) / EYE) + base * size;
    return out;
  }
  /** He leans into the scroll. */
  private get lean() { return clamp(page.velocity * 0.004, -0.18, 0.18); }

  private drawCompanion(here: Exclude<Whereabouts, "">, still: boolean) {
    const o = this.pose, atOnce = still || this.woke;
    if (this.woke) { this.woke = false; this.avatar.wake(); }
    o.roll = o.halo = o.noir = 0;
    if (here === "journey") this.journey(atOnce, still);
    else if (here === "prelude") this.prelude(atOnce);
    else this.stay(here, atOnce);
    // Behind an edge of the window, on his way in or out: nothing to draw.
    const half = ((this.w / this.h) * VIEW) / 2, k = o.scale;
    if (o.x - k > half || o.x + k < -half || o.y + 2.2 * k < -VIEW / 2 || o.y - 1.1 * k > VIEW / 2) return;
    this.avatar.update(o, this.stance, still);
    this.renderer.setScissorTest(false);
    this.renderer.render(this.avatar.scene, this.camera);
    this.renderer.clearDepth();
  }

  /** Hero, About and Depth are three waypoints in the window. The scroll moves him along the line between them; every number is a blend
   *  of two neighbours, so there is no frame in which anything about him jumps. */
  private journey(atOnce: boolean, still: boolean) {
    const o = this.pose, c = this.companion, { rects, h } = page;
    const down = (c.toAbout = smooth(0.06, 0.88, clamp(-rects.hero.top / rects.hero.height, 0, 1)));
    const up = (c.toDepth = smooth(0.08, 0.90, clamp((h - rects.depth.top) / h, 0, 1)));
    const away = (c.toWork = smooth(0.04, 0.68, clamp((h - rects.work.top) / h, 0, 1)));
    const from = up ? this.settle("about", 0) : this.settle("hero", 0), to = up ? this.settle("depth", 0) : this.settle("about", 0), t = up || down, swell = Math.sin(Math.PI * t);
    o.scale = lerp(from.k, to.k, t);
    if (!up) {
      // Down into the studio: sideways first, then down, like someone stepping off a ledge.
      o.x = lerp(from.x, to.x, lerp(t, Math.sin((t * Math.PI) / 2), 0.55));
      o.y = lerp(from.y, to.y, t) - 0.10 * swell;
      o.turn = lerp(0.42, 0.08, t) - 0.34 * swell; o.pitch = lerp(TILT, 0.05, t); o.roll = 0.06 * swell; o.lean = this.lean * 0.5;
      o.float = lerp(0.8, 0, t) + 0.4 * swell; o.plinth = 1 - smooth(0, 0.42, t);
      o.studio = smooth(0.12, 0.72, t); o.shadow = smooth(0.74, 1, t);
      this.stance.between(SEAT, STAND, smooth(0.04, 0.60, t), atOnce);
      if (t > 0.78 && !this.welcomed && !still) { this.welcomed = true; this.avatar.greet(1.6); }
    } else {
      // Off the floor, up and across to the headline.
      o.x = lerp(from.x, to.x, t);
      o.y = lerp(from.y, to.y, t) + 0.14 * swell;
      o.turn = lerp(0.08, -0.56, t) + 0.62 * swell * (1 - t); o.pitch = 0.05; o.roll = -0.09 * swell; o.lean = this.lean * lerp(0.4, 1, t);
      o.float = t; o.plinth = 0; o.studio = 1; o.shadow = 1 - smooth(0, 0.28, t);
      this.stance.between(STAND, FLOAT, smooth(0.04, 0.72, t), atOnce);
      // And out to the right, so the rail below has the stage to itself.
      o.x += away * 2.5; o.scale *= 1 - 0.12 * away; o.turn += away * 0.85; o.roll -= away * 0.13;
    }
  }

  /** He rises in the dark studio, poised, and the lattice behind his shoulders lights up last. */
  private prelude(atOnce: boolean) {
    const o = this.pose, { rects, flat } = page, t = 1 - rects.prelude.top / page.h, at = this.settle("prelude", this.floor("prelude")), enter = flat ? 1 : smooth(RISE, 0.94, t);
    o.x = at.x; o.y = at.y - (1 - enter) * 2.6; o.scale = at.k;
    o.turn = lerp(0.5, -0.30, flat ? 1 : smooth(0.46, 1.10, t)); o.pitch = 0.05; o.lean = this.lean * 0.4; o.float = 0; o.plinth = 0; o.studio = o.noir = 1; o.shadow = enter;
    // It stands well behind him, so away from the middle of the window perspective would pull it off his shoulders.
    o.haloX = 0.04 - (o.x * HALO.z) / EYE;
    o.halo = flat ? 1 : smooth(0.72, 0.98, t);
    this.stance.between(CONDUCT, CONDUCT, 1, atOnce);
  }

  /** The flat layout: he keeps to one place and moves with the page. */
  private stay(id: Place, atOnce: boolean) {
    if (id === "prelude") return this.prelude(atOnce);
    const o = this.pose, at = this.settle(id, this.floor(id)), k = POSE[id];
    o.x = at.x; o.y = at.y; o.scale = at.k; o.lean = this.lean * 0.5;
    o.turn = id === "hero" ? 0.42 : id === "about" ? 0.08 : -0.55; o.pitch = id === "hero" ? TILT : 0.05;
    o.float = id === "hero" ? 0.8 : id === "depth" ? 1 : 0; o.plinth = +(id === "hero"); o.studio = +(id !== "hero"); o.shadow = +(id === "about");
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
    const titles = lost ? 1 : 1 - smooth(0.40, 0.52, p), paper = lost || p < THROUGH ? 1 : 0, words = page.flat ? 1 : smooth(0.30, 0.68, 1 - page.rects.prelude.top / page.h);
    if (titles !== dom.titles) { dom.titles = titles; for (let i = 0; i < this.titles.length; i++) this.titles[i].style.opacity = String(titles); }
    if (paper !== dom.paper) this.paper.style.opacity = String((dom.paper = paper));
    if (words !== dom.words) this.words.style.opacity = String((dom.words = words));
  }

  /** Called by the Genie lab. The first call builds the pass. */
  drawGenie(ctx: CanvasRenderingContext2D, f: GenieFrame) { (this.genie ??= new GeniePass(this.renderer)).draw(ctx, f); this.dirty = true; }

  dispose() { this.avatar.dispose(); this.rail.dispose(); this.portal.dispose(); this.genie?.dispose(); this.grain.dispose(); this.avatar.scene.environment?.dispose(); this.renderer.dispose(); }
}
