import { type Camera, NeutralToneMapping, type Object3D, PerspectiveCamera, PMREMGenerator, type Scene, type Texture, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { asset } from "../../lib/links";
import { type Box, inView, page, type Slot } from "../ScrollDirector";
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
const TURNED: Record<number, Partial<Frame>> = { [FLOAT]: { left: 0.84, right: 0.56 }, [CONDUCT]: { top: HALO.y + HALO.reach * 0.88, left: HALO.reach, right: HALO.reach } };
/** The header, with a little air below it. In About nothing of him ever goes under it. */
const CLEAR = 72 + 10;

type Place = "hero" | "about" | "depth" | "prelude";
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
  /** One stance per chapter he lives in. A chapter that comes into view takes over from the one he was last drawn in. */
  readonly stances: Record<Place, Stance> = { hero: new Stance(), about: new Stance(), depth: new Stance(), prelude: new Stance() };
  private last = this.stances.hero;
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
      if (!(el.dataset.slot! in this.stances)) continue;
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
    this.avatar.update(Object.assign(this.pose, { halo: 1, foot: true }), this.last, true);
    await this.prime(this.avatar.scene, this.camera);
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
    const r = this.renderer, still = reducedMotion() || motion.paused;
    if (this.stale) this.resize();
    const hero = inView("hero"), about = inView("about"), depth = inView("depth"), work = inView("work") && !page.flat, prelude = inView("prelude"), portal = inView("portal") && !page.flat && this.portal.loaded && page.p.portal < 0.96;
    this.syncDom();
    if (!hero && !about && !depth && !work && !prelude && !portal) { if (this.dirty) { r.setScissorTest(false); r.clear(); this.dirty = false; } return; }
    this.dirty = true;
    r.setScissorTest(false);
    r.clear();
    if (hero) this.drawHero(still); else this.stances.hero.live = false;
    if (about) this.drawAbout(still); else this.stances.about.live = false;
    if (work) this.drawRail();
    if (depth) this.drawDepth(still); else this.stances.depth.live = false;
    if (prelude) this.drawPrelude(still); else this.stances.prelude.live = false;
    if (portal) this.drawPortal();
    r.setScissorTest(false);
  }

  /** The stance for a chapter, moved on by one frame. */
  private enter(place: Place, pose: number, still: boolean) {
    const s = this.stances[place];
    if (!s.live) { if (s !== this.last) s.copy(this.last); s.live = true; }
    s.towards(pose, still);
    return s;
  }
  /** The room his current mix of poses takes. The plinth counts while he sits. */
  private room(stance: Stance, foot: boolean): Frame {
    const f = this.avatar.frames, m = stance.mix, out = this.box;
    out.top = 1.26 * m[SEAT]; out.base = (foot ? PLINTH.foot : PLINTH.base) * m[SEAT]; out.left = out.right = (PLINTH.wide / 2) * m[SEAT];
    for (let k = 1; k < 4; k++) if (f[k]) { const r = TURNED[k], w = m[k]; out.top += (r?.top ?? f[k].top) * w; out.base += f[k].base * w; out.left += (r?.left ?? f[k].left) * w; out.right += (r?.right ?? f[k].right) * w; }
    return out;
  }
  private readonly box: Frame = { top: 0, base: 0, left: 0, right: 0 };
  private readonly spot: Slot = { x: 0, y: 0, w: 0, h: 0 };

  /** Stands the figure in a slot the layout has reserved: soles or the last step on its lower edge, hair or fingertips at the upper one. */
  private stand(s: Slot, top: number, stance: Stance) {
    const o = this.pose, h = (s.h / this.h) * VIEW, w = (s.w / this.h) * VIEW, room = this.room(stance, o.foot), seat = stance.mix[SEAT], out = PLINTH.reach * seat;
    const low = room.base + out * Math.sin(o.pitch) + 0.03 * (1 - seat), across = (room.left + room.right) * 1.03;
    let k = h / 2.1, base = low;
    // The front corner of the plinth is nearer than the rest and tips towards the camera, so it reaches lower. Three rounds settle it.
    for (let i = 0; i < 3; i++) { base = (low * EYE) / (EYE - out * k); k = Math.min((h * (0.965 + 0.035 * seat)) / (room.top + base), w / across); }
    o.scale = k; o.x = this.wx(s.x + s.w / 2) + ((room.left - room.right) / 2) * k;
    // Standing, his soles are a little in front of the plane the page is measured on. Without this they would slide over the floor line.
    o.y = this.wy(top + s.y + s.h) * (1 - (0.24 * k * (1 - seat)) / EYE) + base * k;
  }
  private show(still: boolean, top: number, bottom: number, stance: Stance) {
    this.last = stance;
    // Still behind an edge of the window, on his way in or out: nothing to draw.
    const o = this.pose, { box } = this, k = o.scale * 1.2, half = ((this.w / this.h) * VIEW) / 2;
    if (o.x - box.left * k > half || o.x + box.right * k < -half || o.y + box.top * k < -VIEW / 2 || o.y - box.base * k > VIEW / 2) return;
    this.avatar.update(o, stance, still);
    this.clip(top, bottom);
    this.renderer.render(this.avatar.scene, this.camera);
  }
  /** He leans into the scroll. */
  private get lean() { return clamp(page.velocity * 0.004, -0.18, 0.18); }

  private drawHero(still: boolean) {
    const b = page.rects.hero, s = page.slots.hero, o = this.pose, p = clamp(-b.top / b.height, 0, 1);
    if (!s) return;
    const stance = this.enter("hero", SEAT, still);
    o.foot = true;
    this.stand(s, b.top, stance);
    o.y += p * 0.18;
    o.turn = 0.50 - p * 0.55; o.pitch = 0.09; o.lean = this.lean * 0.6; o.float = 0.8; o.halo = 0; o.studio = 0; o.shadow = 0;
    this.show(still, b.top, b.bottom, stance);
  }

  /** The studio stage in About: he gets up from the plinth as the stage comes in, waves hello once, then stays to chat. When the chapter
   *  scrolls away he takes off and drifts out to the left. His hair stays below the header the whole time: the box he stands in gives way
   *  from the bottom, never at the top. */
  private drawAbout(still: boolean) {
    const b = page.rects.about, s = page.slots.about, o = this.pose;
    if (!s || s.h < 40) return void (this.stances.about.live = false);
    const top = this.top(b), seen = page.h - top - s.y, high = Math.max(top + s.y, CLEAR), out = smooth(0, 0.40, (high - top - s.y) / page.h), left = top + s.y + s.h - high;
    if (seen < 0 || out >= 1 || left < 40) return void (this.stances.about.live = false);
    const stance = this.enter("about", out > 0.06 && !still ? FLOAT : still || seen > s.h * 0.22 ? STAND : SEAT, still);
    if (!this.welcomed && !still && seen > s.h * 0.7 && stance.mix[STAND] > 0.8) { this.welcomed = true; this.avatar.greet(1.8); }
    o.foot = false;
    const spot = this.spot; spot.x = s.x; spot.y = high - top; spot.w = s.w; spot.h = left;
    this.stand(spot, top, stance);
    o.x -= out * ((s.x + s.w) / this.h) * VIEW * 1.15;
    o.turn = lerp(lerp(0.42, 0.08, 1 - stance.mix[SEAT]), -0.85, out); o.pitch = 0.05; o.lean = this.lean * 0.4; o.float = out; o.halo = 0; o.studio = 1; o.shadow = 1 - smooth(0, 0.3, out);
    this.show(still, Math.max(0, b.top), b.bottom, stance);
    this.renderer.clearDepth();
  }

  private drawDepth(still: boolean) {
    const b = page.rects.depth, s = page.slots.depth, o = this.pose, { flat } = page;
    if (!s) return;
    const stance = this.enter("depth", FLOAT, still);
    o.foot = false;
    this.stand(s, flat ? b.top : this.top(b), stance);
    // He glides in from the right as the words arrive and leaves the same way, so the rail below has the room to itself.
    const away = flat ? 0 : 1 - smooth(-0.80, 0.24, b.top > 0 ? -b.top / page.h : page.p.depth), leave = flat ? 0 : smooth(0.02, 0.85, 1 - page.rects.work.top / page.h);
    o.x += away * 1.9 + leave * 2.6;
    o.turn = (flat ? -0.55 : lerp(-0.72, -0.56, smooth(0, 1, page.p.depth))) - away * 0.4 + leave * 0.8;
    o.pitch = 0.05; o.lean = this.lean; o.float = 1; o.halo = 0; o.studio = 1; o.shadow = 0; // nothing under him: he is in the air
    this.show(still, Math.max(0, b.top), b.bottom, stance);
    this.renderer.clearDepth();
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

  private drawPrelude(still: boolean) {
    const b = page.rects.prelude, s = page.slots.prelude, o = this.pose, { flat } = page, t = 1 - b.top / page.h;
    if (!s) return;
    const stance = this.enter("prelude", CONDUCT, still);
    o.foot = false;
    this.stand(s, flat ? b.top : this.top(b), stance);
    // He rises out of the cloud while the room turns from aurora to stone; the light on him turns with it, the lattice behind his
    // shoulders opens last. He stands turned towards the words, both feet on the ground.
    const enter = flat ? 1 : smooth(0.62, 0.98, t);
    if (!enter) return; // still a whole figure's height below the window
    o.y -= (1 - enter) * 2.6;
    o.turn = lerp(0.5, -0.30, flat ? 1 : smooth(0.62, 1.12, t)); o.pitch = 0.05; o.lean = this.lean * 0.4; o.float = 0;
    // It stands well behind him, so away from the middle of the window perspective would pull it off his shoulders.
    o.haloX = 0.04 - (o.x * HALO.z) / EYE;
    o.halo = flat ? 1 : smooth(0.84, 1.0, t); o.studio = flat ? 1 : smooth(0.70, 0.92, t); o.shadow = o.studio * enter;
    this.show(still, Math.max(0, b.top), b.bottom, stance);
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
    const titles = lost ? 1 : 1 - smooth(0.40, 0.52, p), paper = lost || p < THROUGH ? 1 : 0, words = page.flat ? 1 : smooth(0.78, 0.96, 1 - page.rects.prelude.top / page.h);
    if (titles !== dom.titles) { dom.titles = titles; for (let i = 0; i < this.titles.length; i++) this.titles[i].style.opacity = String(titles); }
    if (paper !== dom.paper) this.paper.style.opacity = String((dom.paper = paper));
    if (words !== dom.words) this.words.style.opacity = String((dom.words = words));
  }

  /** Called by the Genie lab. The first call builds the pass. */
  drawGenie(ctx: CanvasRenderingContext2D, f: GenieFrame) { (this.genie ??= new GeniePass(this.renderer)).draw(ctx, f); this.dirty = true; }

  dispose() { this.avatar.dispose(); this.rail.dispose(); this.portal.dispose(); this.genie?.dispose(); this.grain.dispose(); this.avatar.scene.environment?.dispose(); this.renderer.dispose(); }
}
