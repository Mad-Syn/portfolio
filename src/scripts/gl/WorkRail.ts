import { BufferAttribute, type BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, type Intersection, Mesh, MeshBasicMaterial, type Object3D, Path, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Shape, ShaderChunk, ShapeGeometry, SRGBColorSpace, type Texture, Vector2 } from "three";
import { cards } from "./cards";
import { gsap, inView, page } from "../ScrollDirector";
import { tick } from "../SoundEngine";
import { $, clamp, reducedMotion } from "../util";
import type { OrbitCore } from "../wasm";
import { softDisc } from "./Avatar";
import { COVER, cover } from "./covers";
import { damp, pause, smooth } from "./kit";

const CARD = { w: 2, h: 2 / 1.6 }, FOV = 26, VIEW = 4;
/** Six and a half degrees: how far a plate banks at full speed. */
const BANK = 0.115;
const N = cards.length, YAW = 0.42, CONTROLS = "button, a, .chips";
/** Covers carry small type, so they sample a slightly sharper mip level than the default. */
const CRISP = ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, -0.75 )");
type Sheet = Mesh<BufferGeometry, MeshBasicMaterial>;

/** A card with round corners, cut `inset` units inside the plate's edge. */
function outline<T extends Path>(p: T, inset: number) {
  const x = CARD.w / 2 - inset, y = CARD.h / 2 - inset, r = (COVER.r / COVER.w) * CARD.w - inset, q = Math.PI / 2;
  p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -q, 0, false); p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, q, false);
  p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, q, 2 * q, false); p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, 2 * q, 3 * q, false);
  return p;
}
/** The plate itself. Its edge is geometry, so it stays crisp at every size and the pointer meets the card and not its corners. */
function plateShape() {
  const g = new ShapeGeometry(outline(new Shape(), 0), 10), { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD.w + 0.5, p.getY(i) / CARD.h + 0.5);
  return g;
}
/** Brushed gold along the inside of that edge: the light runs across the metal, so it is brighter at two corners. */
function rimShape() {
  const s = outline(new Shape(), 0.004);
  s.holes.push(outline(new Path(), 0.0125));
  const g = new ShapeGeometry(s, 10), p = g.attributes.position, tone: number[] = [], a = new Color("#c0944a"), b = new Color("#ffeab8"), c = new Color();
  for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin((p.getX(i) / CARD.w) * 5 - (p.getY(i) / CARD.h) * 4 + 0.9)).toArray(tone, i * 3);
  return g.setAttribute("color", new Float32BufferAttribute(tone, 3) as BufferAttribute);
}

/** Warm light round the plate in front: a blurred rounded frame, drawn once and shared by all nine. */
function goldGlow() {
  const c = document.createElement("canvas"), W = 488, H = 338, m = 44;
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.shadowColor = "rgba(214,164,74,.95)"; g.shadowBlur = 30; g.fillStyle = "rgba(214,164,74,.9)";
  g.beginPath(); g.roundRect(m, m, W - 2 * m, H - 2 * m, 12); g.fill();
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

/** Nine plates on one rail: the middle one faces the visitor, its neighbours stand back and turn in. The engine moves them; this class draws them and listens. */
export class WorkRail {
  readonly scene = new Scene();
  /** Its own camera: the optical axis runs through the middle of the rail, so the plates never keystone. */
  readonly camera = new PerspectiveCamera(FOV, 1.6, 1, 40);
  private readonly rail = new Group();
  private readonly plates: Group[] = [];
  private readonly faces: Sheet[] = [];
  private readonly rims: Sheet[] = [];
  private readonly halos: Sheet[] = [];
  private readonly shades: ReturnType<typeof softDisc>[] = [];
  private readonly ray = new Raycaster();
  private readonly aim = new Vector2();
  private readonly hits: Intersection<Object3D>[] = [];
  private order = cards.map((c) => c.id);
  private hover = -1;
  private active = -1;
  private slot = 1;
  private readonly drag = { id: -1, x: 0, moved: 0, by: 0, velocity: 0, t: 0 };
  private readonly fade = { value: 1 };
  private readonly stage = $("[data-rail]")!;
  private readonly hud = Object.fromEntries(["index", "tag", "title", "kicker", "period", "metric", "label"].map((k) => [k, $(`[data-hud-${k}]`)]));
  private readonly line = $("[data-rail-progress]");
  /** The entrance: every plate springs from a closed fan to its place, the middle one first. */
  private readonly fan = new Float32Array(N * 2);
  private fanned = -1;
  private bank = 0; private was = 0; private drawn = -1;
  onOpen: (id: string) => void = () => {};

  constructor(private readonly core: OrbitCore) {
    this.scene.add(this.rail);
    const face = plateShape(), rim = rimShape(), glowPlane = new PlaneGeometry(CARD.w + 0.44, CARD.h + 0.44), glowInk = goldGlow();
    for (let i = 0; i < N; i++) {
      const plate = new Group(), a: Sheet = new Mesh(face, new MeshBasicMaterial({ color: "#0a100e", transparent: true, toneMapped: false })), c: Sheet = new Mesh(rim, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })), shade = softDisc(CARD.w * 1.16, 0.30, 0.62), halo: Sheet = new Mesh(glowPlane, glowInk.clone());
      a.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", CRISP); };
      a.userData.i = i;
      c.position.z = 0.002;
      c.renderOrder = 1;
      shade.position.set(0, -CARD.h / 2 - 0.10, -0.02);
      shade.visible = true;
      halo.position.z = -0.012;
      halo.renderOrder = -1;
      plate.add(shade, halo, a, c);
      this.rail.add(plate);
      this.plates.push(plate); this.faces.push(a); this.rims.push(c); this.halos.push(halo); this.shades.push(shade);
      core.panel(i, i, 1);
    }
    this.listen();
  }

  /** Covers arrive one by one, the ones in view first. */
  async load(each: (map: Texture) => void) {
    for (const i of [0, 1, N - 1, 2, N - 2, 3, 4, 5, 6]) {
      const m = this.faces[i].material;
      m.map = await cover(cards[i]);
      m.color.setScalar(1);
      m.needsUpdate = true;
      each(m.map);
      await pause();
    }
  }

  /** The recruiter lens: matching projects move to the front, the rest step back. */
  arrange(picks: string[], instant: boolean) {
    const rank = (id: string) => { const i = picks.indexOf(id); return i < 0 ? picks.length : i; };
    const order = cards.map((c) => c.id).sort((a, b) => rank(a) - rank(b));
    const apply = () => {
      this.order = order;
      cards.forEach((c, i) => this.core.panel(i, order.indexOf(c.id), !picks.length || picks.includes(c.id) ? 1 : 0.42));
      this.core.home(this.scrollPart);
      this.active = -1;
    };
    if (instant || reducedMotion()) return apply();
    const reveal = () => this.core.reveal(this.fade.value);
    gsap.timeline({ overwrite: true }).to(this.fade, { value: 0, duration: 0.22, ease: "power2.in", onUpdate: reveal }).add(() => { apply(); this.fan.fill(0); this.fanned = 0; }).to(this.fade, { value: 1, duration: 0.5, ease: "power3.out", onUpdate: reveal });
  }

  /** Scrolling adds a slight glide, no more: the hand is what moves the rail. */
  private get scrollPart() { return page.p.work * 0.65; }
  get position() { return this.core.position(); }
  get current() { return this.order[((Math.round(this.position) % N) + N) % N]; }
  step(by: number) { this.core.nudge(by); tick("snap"); }

  /** Which plate is under a point of the window, or -1. Runs only when a pointer event arrives. */
  private hit(x: number, y: number) {
    this.aim.set((x / page.w) * 2 - 1, 1 - (y / page.h) * 2);
    this.ray.setFromCamera(this.aim, this.camera);
    this.hits.length = 0;
    for (const h of this.ray.intersectObjects(this.faces as Object3D[], false, this.hits)) if (h.object.visible && h.object.parent?.visible) return h.object.userData.i as number; // a ray also meets plates whose group is hidden
    return -1;
  }
  private point(hover: number) {
    if (hover === this.hover) return;
    this.hover = hover;
    this.stage.classList.toggle("is-over", hover >= 0);
    if (hover >= 0) this.stage.dataset.hint = "Drag · Click"; else delete this.stage.dataset.hint;
  }

  /** Everything hangs on the stage element; the canvas above it never takes the pointer. */
  private listen() {
    const { stage, core, drag } = this, control = (e: Event) => !!(e.target as Element).closest(CONTROLS);
    stage.addEventListener("pointerdown", (e) => {
      if (page.flat || e.button || control(e)) return;
      Object.assign(drag, { id: e.pointerId, x: e.clientX, moved: 0, by: 0, velocity: 0, t: performance.now() });
      core.grab();
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("is-held");
    });
    stage.addEventListener("pointermove", (e) => {
      if (page.flat) return;
      if (drag.id !== e.pointerId) return void (e.pointerType === "mouse" && drag.id < 0 && this.point(control(e) ? -1 : this.hit(e.clientX, e.clientY)));
      const dx = e.clientX - drag.x, by = -dx / this.slot, now = performance.now();
      drag.moved = Math.max(drag.moved, Math.abs(dx));
      drag.velocity = drag.velocity * 0.6 + ((by - drag.by) / Math.max(0.008, (now - drag.t) / 1000)) * 0.4;
      drag.by = by; drag.t = now;
      core.drag(by);
    });
    const up = (e: PointerEvent) => {
      if (drag.id !== e.pointerId) return;
      drag.id = -1;
      stage.classList.remove("is-held");
      if (performance.now() - drag.t <= 90) core.fling(drag.velocity);
      if (drag.moved > 6 || e.type === "pointercancel") return;
      // A click: open the plate in front, or bring a neighbour to the front first.
      const i = this.hit(e.clientX, e.clientY);
      if (i < 0) return;
      const away = core.away(i);
      if (Math.abs(away) < 0.5) { this.point(-1); this.onOpen(cards[i].id); } else this.step(Math.round(away));
    };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("pointerleave", () => this.point(-1));
    stage.addEventListener("wheel", (e) => {
      if (page.flat || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      core.push(clamp(e.deltaX, -120, 120) * 0.0032);
    }, { passive: false });
  }

  /** One step of the entrance springs. They start when a third of the rail is in view and are armed again once it has left. */
  private unfold(y: number, h: number) {
    const { fan } = this;
    if (y > h * 1.45) { if (this.fanned >= 0) { fan.fill(0); this.fanned = -1; } return; }
    if (this.fanned < 0) { if (y > h * 1.12) return; this.fanned = 0; }
    if (this.fanned > 3) return;
    this.fanned += page.dt;
    // Two half steps keep the spring stable when a frame takes long.
    for (let half = 0; half < 2; half++) for (let i = 0; i < N; i++) {
      if (this.fanned < Math.min(3, Math.abs(this.core.away(i))) * 0.09) continue;
      fan[N + i] += ((1 - fan[i]) * 88 - fan[N + i] * 10.5) * page.dt * 0.5;
      fan[i] += fan[N + i] * page.dt * 0.5;
    }
    if (this.fanned > 3) fan.fill(1, 0, N);
  }

  /** `y` is the middle of the rail in window pixels, `room` the height the layout leaves for a plate. */
  update(y: number, room: number, w: number, h: number, eye: number) {
    const o = this.core.out, cam = this.camera, half = ((w / h) * VIEW) / 2, unit = VIEW / h;
    // The middle plate takes the height it is given, up to just under half the window's width.
    const wide = Math.min(room * 1.6 * unit * 0.915, half * 0.94), scale = wide / CARD.w, gap = 0.035 * wide;
    // Each neighbour stands back just far enough to be whole inside the window.
    const side = half - wide / 2 - gap - 0.05 * half, k = clamp(side / (wide * Math.cos(YAW)), 0.42, 0.8);
    const first = (wide / 2 + gap + (wide * Math.cos(YAW) * k) / 2) / k, recede = eye / k - eye;
    this.slot = (first * k) / unit;
    this.core.step(page.dt, this.scrollPart, this.drag.id >= 0, this.hover, first / scale, (first * 0.8) / scale, recede / scale, YAW);
    this.unfold(y, h);
    // Plates bank into the movement, whether a hand, a flick or the page causes it.
    const at = this.position, speed = clamp((at - this.was) / Math.max(page.dt, 0.004), -8, 8);
    this.was = at;
    this.bank = damp(this.bank, clamp(speed * 0.030 + page.velocity * 0.0014, -BANK, BANK), 9, page.dt);
    // 1/9 to 9/9, and back to the start while the ninth plate hands over to the first.
    const f = ((at % N) + N) % N, share = (f > N - 1 ? N - (f - N + 1) * (N - 1) : f + 1) / N;
    if (this.line && Math.abs(share - this.drawn) > 0.0004) this.line.style.transform = `scaleX(${(this.drawn = share).toFixed(4)})`;
    cam.position.z = eye;
    cam.aspect = w / h;
    cam.setViewOffset(w, h, 0, h / 2 - y, w, h);
    this.rail.scale.setScalar(scale);
    for (let i = 0; i < N; i++) {
      const n = i * 8, plate = this.plates[i];
      if (!(plate.visible = o[n + 7] > 0)) continue;
      const s = this.fan[i], shut = 1 - s, dir = Math.sign(o[n]) || 0;
      plate.position.set(o[n] * (0.22 + 0.78 * s), o[n + 1] - shut * 0.34, o[n + 2] - shut * 0.5);
      plate.rotation.set(o[n + 3], o[n + 4] * s + this.bank, shut * dir * -0.22 - this.bank * 0.55);
      this.faces[i].material.opacity = o[n + 5] * clamp(s * 2.2, 0, 1);
      this.rims[i].visible = (this.rims[i].material.opacity = o[n + 6] * smooth(0.7, 1, s)) > 0.01;
      this.halos[i].visible = (this.halos[i].material.opacity = o[n + 6] * smooth(0.6, 1, s) * (0.62 + 0.10 * Math.sin(page.time * 1.6))) > 0.01;
      this.shades[i].material.opacity = o[n + 5] * clamp(s, 0, 1);
    }
    const front = ((Math.round(this.position) % N) + N) % N;
    if (front !== this.active) this.readout(front);
  }

  private readout(at: number) {
    const first = this.active < 0, c = cards.find((x) => x.id === this.order[at])!, { index, tag, title, kicker, period, metric, label } = this.hud;
    this.active = at;
    index!.textContent = `${c.index} / 09`; tag!.textContent = c.tag; kicker!.textContent = c.kicker; period!.textContent = c.period; metric!.textContent = c.big.replaceAll("\u03bc", "\u00b5"); label!.textContent = c.label;
    title!.replaceChildren(...c.title.split("₂").flatMap((t, i) => { if (!i) return [t]; const s = document.createElement("span"); s.className = "sub2"; s.textContent = "2"; return [s, t]; }));
    if (!first && inView("work")) tick("snap");
  }
  dispose() { for (const m of [...this.faces, ...this.rims, ...this.halos, ...this.shades]) { m.material.map?.dispose(); m.material.dispose(); m.geometry.dispose(); } }
}
