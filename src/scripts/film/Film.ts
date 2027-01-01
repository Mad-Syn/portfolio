import { type Group, Mesh, PlaneGeometry, ShadowMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ready } from "../arrive";
import { asset } from "../../lib/asset";
import { clamp, covered, motion } from "../util";
import { play as chime } from "../SoundEngine";
import { type Act, Actor, bodyUniforms } from "./Actor";
import { Camera } from "./Camera";
import { loadClips } from "./clips";
import { cameraKeys } from "./keys";
import { Lattice } from "./Lattice";
import { fall } from "./scenes/01-fall";
import { name } from "./scenes/02-name";
import { its } from "./scenes/its";
import { barrier } from "./scenes/03-barrier";
import { levels } from "./scenes/04-levels";
import { medal } from "./scenes/05-medal";
import { door } from "./scenes/06-door";
import { hall } from "./scenes/07-class";
import { chip } from "./scenes/08-chip";
import { gallery } from "./scenes/gallery";
import { ring } from "./scenes/ring";
import { rehearse } from "./rehearse";
import { Stage } from "./Stage";
import { at, LONG } from "./pace";
import { onFrame, onResize, page, stageIs, yOf } from "./Timeline";
import { type Beat, Effects, type Film, plan, type Scene } from "./world";

/** From the wall to the podium the page is black; at the desk the second of him takes over. */
const DARK_FROM = at("its", 1.72), DARK_TO = at("medal", 1.5), DESK = at("chip", 0.7);
const v = new Vector3(), focus = new Vector3();

/** Runs the beats in order, each to its end. The page may be ahead of the stage; then the stage hurries, and if it falls too far behind it cuts. */
class Director {
  k = -1; wanted = 0; act: Act | null = null; cuts = 0;
  /** A short reaction to a click, played in place of the running rest. */
  private aside: Act | null = null;
  constructor(readonly beats: Beat[], private f: Film, private cut: () => void) {}
  get idle() { return !this.act; }
  get beat() { return this.beats[Math.max(0, this.k)]; }

  /** The running beat has let the camera go. */
  freed = false;
  /** How far the camera may go: up to the first place where somebody still has to be watched. */
  get gate() { for (let i = Math.max(0, this.k); i < this.beats.length; i++) { const { hold } = this.beats[i]; if (hold !== undefined && !(i === this.k && (this.freed || !this.act))) return hold; } return Infinity; }

  private start(k: number) { this.k = k; this.aside = null; this.freed = false; this.act = this.beats[k].play(this.f); this.act.next(); }
  /** The stage as it looks once beat `k` is over. */
  private settle(k: number) {
    v.copy(this.f.him.pos);
    for (let i = 0; i <= k; i++) this.beats[i].end(this.f);
    this.k = k; this.act = null; this.aside = null; this.cuts++;
    if (v.distanceTo(this.f.him.pos) > 3) this.cut();
  }
  react(make: () => Act) { if (!this.act && !this.aside) { this.aside = make(); this.aside.next(); } }

  /** The reader has been in the next moment for two thirds of a screen, or for as long as the beat allows, while he is still busy with the last one. */
  private late(S: number) { const next = this.beats[this.k + 1]; return !!next && !!this.act && (S - next.from) * LONG[Math.min(LONG.length - 1, Math.floor(S))] > (this.beats[this.k].late ?? 0.66); }

  update(dt: number, S: number) {
    let want = 0;
    while (want < this.beats.length - 1 && this.beats[want + 1].from <= S) want++;
    this.wanted = want;
    if (this.k < 0) { if (want) this.settle(want - 1); this.start(want); }
    else if (want < this.k) this.settle(want);
    else if (want - this.k > 2 || this.late(S)) { this.settle(want - 1); this.start(want); }
    else if (want > this.k && !this.act) this.start(this.k + 1);
    const hurry = want > this.k ? this.beats[this.k].hurry ?? 3.2 : 1, step = dt * hurry;
    if (this.act) { if (this.act.next(step).done) this.act = null; }
    else if (this.aside && this.aside.next(step).done) this.aside = null;
    return step;
  }
}

export async function mountFilm(host: HTMLElement) {
  const loads = Promise.all(["props", "sets"].map((n) => new GLTFLoader().loadAsync(asset(`models/${n}.glb`)))).then(([a, b]) => { a.scene.add(...b.scene.children); return a; }), nowhere = new Vector3();
  await ready(() => new Camera(cameraKeys(plan(page.tall), { scale: 1, origin: nowhere, middle: nowhere })).end);
  const root = document.documentElement, stage = new Stage(host), loader = new GLTFLoader();
  const canvas = stage.renderer.domElement;
  const later = loads;
  const [body, moves] = await Promise.all([loader.loadAsync(asset(stage.lite ? "models/actor-lite.glb" : "models/actor.glb")), loadClips(), document.fonts.load('800 100px "Plus Jakarta Sans Variable"')]);
  // Two of him: one lives through the film, the other has been sitting at the desk all along.
  const twin = new Actor(clone(body.scene) as Group, moves.clips, moves.bones, false), him = new Actor(body.scene, moves.clips, moves.bones);

  const fx = new Effects(), late: ((dt: number) => boolean)[] = [];
  let S = page.S;
  const make = () => {
    const p = plan(page.tall), lattice = new Lattice({ from: p.from, to: p.wall + p.thick + 9.6, half: stage.lite ? 8.4 : 11, name: p.name, seat: new Vector3(0, 0.46, 0), wall: p.wall, thick: p.thick });
    const f: Film = {
      him, twin, stage, lattice, fx, plan: p, cam: null as unknown as Camera,
      sound: (kind) => chime(kind),
      staying: () => director.wanted === director.k, free: () => { director.freed = true; }, prepare: (o) => void late.push(rehearse(stage.screen, stage.scene, f.cam.lens, o)),
      get S() { return S; },
    };
    const end = chip(f), scenes: Scene[] = [fall(), name(), its(f), barrier(f), levels(f), medal(f), ring(f), door(f), hall(f), gallery(f), end];
    f.cam = new Camera(cameraKeys(p, end));
    return { f, scenes, end };
  };
  let director: Director;
  const cut = () => canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  let { f, scenes, end } = make(), props: Group | null = null;
  // Where there is no sheet of atoms, only his shadow says that there is a floor.
  const ground = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.20 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const enter = () => {
    director = new Director(scenes.flatMap((s) => s.beats), f, cut);
    stage.add(him.group, twin.group, f.lattice.mesh, ground, ...scenes.flatMap((s) => (s.group ? [s.group] : [])));
    ground.scale.set(128, 46, 1); ground.position.set(f.plan.edge + 64, f.plan.floor, 0);
    if (props) scenes.forEach((s) => s.props?.(f, props!));
  };
  enter();
  him.onStep = () => f.sound("step");

  let shape = page.tall;
  onResize(() => {
    stage.resize();
    if (shape === page.tall) return;
    // A phone that is turned gets the other cut of the film.
    shape = page.tall;
    stage.scene.remove(f.lattice.mesh, ...scenes.flatMap((s) => (s.group ? [s.group] : [])));
    ({ f, scenes, end } = make());
    enter();
  });

  let tone = "", over = 0, clicks: number[] = [];
  // At the end his laptop leads to Work. Under the pointer it already turns a little.
  addEventListener("pointermove", (e) => {
    const reach = S > DESK && e.pointerType === "mouse" && !!page.w && !(e.target as Element).closest?.("a, button, dialog, [data-menu]") && end.laptopAt(f.cam.lens, (e.clientX / page.w) * 2 - 1, 1 - (e.clientY / page.deep) * 2);
    if (reach !== end.reach) document.documentElement.classList.toggle("on-laptop", (end.reach = reach));
  }, { passive: true });
  addEventListener("click", (e) => {
    if ((e.target as Element).closest("a, button, input, dialog, [data-menu]") || !page.w) return;
    if (S > DESK && end.laptopAt(f.cam.lens, (e.clientX / page.w) * 2 - 1, 1 - (e.clientY / page.deep) * 2)) return void document.querySelector<HTMLElement>("[data-leave]")?.click();
    const who = S > DESK ? twin : him, lens = f.cam.lens, a = who.headAt(new Vector3()).project(lens), b = who.pos.clone().project(lens), at = { x: (e.clientX / page.w) * 2 - 1, y: 1 - (e.clientY / page.deep) * 2 };
    const high = Math.abs(a.y - b.y) || 0.2, aspect = page.w / page.deep;
    if (a.z > 1 || Math.abs(at.x - (a.x + b.x) / 2) * aspect > high * 0.42 || at.y > Math.max(a.y, b.y) + high * 0.2 || at.y < Math.min(a.y, b.y) - high * 0.1) return;
    const now = performance.now();
    clicks = [...clicks.filter((t) => now - t < 2600), now];
    stats.clicks++;
    if (clicks.length >= 5) { clicks = []; over = 5; f.sound("chip"); stats.overdrive++; return; }
    f.sound("wave");
    who.mood.smile = 1;
    director.react(function* () {
      const back = who.clip.name;
      // Somebody who sits waves sitting.
      yield* who.act(who === twin || back === "Type" || back === "DeskWave" ? "DeskWave" : clicks.length % 2 ? "Wave" : "Yes", { fade: 0.25 });
      who.play(back.startsWith("Wave") || back === "Yes" ? "Idle" : back === "DeskWave" && who === him ? "Type" : back, { fade: 0.3 });
    });
  });

  // Play is pressed: he looks up, greets, and off it goes.
  addEventListener("reel", (e) => { if ((e as CustomEvent<boolean>).detail && S < 0.4) director.react(function* () { const back = him.clip.name; him.gaze = 1; him.mood.smile = 1; yield* him.act("DeskWave", { fade: 0.2, until: 1.5 }); him.play(back, { fade: 0.3 }); }); });
  const lead = () => (S > DESK ? twin : him);
  const stats = (window.__film = {
    ready: false, contexts: 1, lost: 0, fps: 0, calls: 0, triangles: 0, step: 0, clicks: 0, overdrive: 0, lite: stage.lite, atoms: f.lattice.count,
    get S() { return page.S; }, get beat() { return director.beat.name; }, get settled() { return director.idle || (director.beat.name === "chip" && twin.gaze > 0) || (["name", "gallery"].includes(director.beat.name) && him.speed < 0.1 && director.wanted === director.k); }, get cuts() { return director.cuts; }, get behind() { return director.wanted - director.k; },
    get clip() { return lead().clip.name; }, get clipSeconds() { return lead().clip.seconds; }, get fx() { return { ...fx.now }; }, get him() { return { x: him.pos.x, y: him.pos.y, z: him.pos.z, speed: him.speed, size: him.size, slide: him.slide, down: him.grounded }; }, get desk() { return twin.group.visible; },
    /** Groups of other scenes that are drawn during the pull-back. There should be none. */
    get stray() { return S < at("chip", 0) ? 0 : +f.lattice.mesh.visible + scenes.filter((s) => s.group?.visible && !["class", "gallery", "chip"].includes(s.beats[0].name)).length; }, get plan() { return f.plan; },
    /** His box on the screen in pixels, for the audit. */
    get box() {
      const lens = f.cam.lens, xs: number[] = [], ys: number[] = [];
      for (const b of Object.values(lead().bones)) { b.getWorldPosition(v).project(lens); if (v.z < 1) { xs.push((v.x + 1) * page.w / 2); ys.push((1 - v.y) * page.deep / 2); } }
      return xs.length ? { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) } : null;
    },
    /** For arrive.ts: how the last picture lies in the window, and whether the desk is drawn there and the camera has arrived. */
    get end() { return f.cam.end; }, get set() { return drawn > 3; },
    yOf, resetSlide() { him.slide = 0; },
    /** For scripts/menu_stills.mjs, which holds the film and directs him by hand. */
    get lens() { return f.cam.lens; }, get cast() { return { f, him, twin, fx, scenes, stage, motion }; },
  });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stats.lost++; });

  const record = document.querySelector<HTMLElement>("[data-record]"); let drawn = 0, frames = 0, since = performance.now(), gate = Infinity, lag = 0, sun = 1, old = 0, under = false, rest: ((dt: number) => boolean) | null = null;
  const frame = () => {
    // Under the written part nobody sees the stage.
    const hidden = record ? page.y > record.offsetTop - 2 : false; if (hidden !== under) { under = hidden; host.style.visibility = hidden ? "hidden" : ""; }
    if (motion.paused || covered.on || hidden) return;
    S = page.S;
    const dt = page.dt, step = director.update(dt, S);
    stageIs.behind = director.wanted > director.k;
    him.update(step); fx.update(step);
    if (twin.group.visible) twin.update(step);
    const dark = S > DARK_FROM && S < DARK_TO, night = S < 0.9 && root.dataset.sky === "night", want = dark || night ? "dark" : "light";
    if (want !== tone) root.dataset.tone = tone = want;
    root.dataset.scene !== String(Math.floor(S) + 1) && (root.dataset.scene = String(Math.floor(S) + 1));
    bodyUniforms.uDark.value += (+(want === "dark") - bodyUniforms.uDark.value) * (1 - Math.exp(-dt * 5));
    over = Math.max(0, over - dt);
    bodyUniforms.uOver.value += (Math.min(1, over) - bodyUniforms.uOver.value) * (1 - Math.exp(-dt * 4));
    bodyUniforms.uTime.value = page.time; bodyUniforms.uPixel.value = stage.screen.height * 1.4;

    const { cam, lattice: { u } } = f;
    // Where the camera had to wait it catches up softly once it may go on.
    const next = director.gate; if (next !== gate) { lag += Math.min(page.soft, gate) - Math.min(page.soft, next); gate = next; }
    lag *= root.dataset.viaOver === undefined ? Math.exp(-dt * 2.6) : 0;
    cam.still = root.dataset.viaOver !== undefined;
    cam.update(Math.min(page.soft, gate) + lag, him.pos, him.headAt(focus), dt, page.time);
    f.lattice.face(cam.lens);
    // He looks at the visitor, or at the pointer while it is moving.
    const p0 = page.pointer, fresh = performance.now() - p0.moved < 3500 && root.dataset.viaOver === undefined;
    if (fresh) him.look.set(p0.x, p0.y, 0.5).unproject(cam.lens).sub(cam.lens.position).normalize().multiplyScalar(cam.now.far * 0.55).add(cam.lens.position); else him.look.copy(cam.lens.position);
    twin.look.copy(him.look);

    u.uTime.value = page.time; u.uDark.value = bodyUniforms.uDark.value; u.uActor.value.copy(him.pos); u.uWeight.value = fx.get("weight") * +(him.pos.y < 0.3); u.uWave.value += step; u.uTrail.value = fx.get("trail");
    u.uRun.value += (clamp(him.speed / 5, 0, 1) * +(him.pos.y < 0.1) - u.uRun.value) * (1 - Math.exp(-dt * 5)); u.uOver.value = bodyUniforms.uOver.value;
    u.uSize.value += ((him.pos.y > 0.9 && him.pos.x > f.plan.wall ? 0 : 1) - u.uSize.value) * (1 - Math.exp(-dt * 3.2));
    f.lattice.mesh.visible = S < at("levels", 2.17) && u.uSize.value > 0.01;
    ground.visible = S > at("medal", 1) && cam.now.far < 60;
    for (const s of scenes) s.update?.(f, step, page.time);
    const big = twin.group.visible && cam.now.far > 60;
    if (big) focus.set(end.origin.x, end.origin.y + end.scale * 0.8, end.origin.z); else focus.copy(him.pos).setY(him.pos.y + 0.6);
    // Before the rectorate the sun stands on the other side, where its front is, and lights all of it.
    const home = S > at("name", 1.0) && S < at("its", 1.7); if (home) focus.set(f.plan.campus, 4, 0); sun += ((home ? -1.35 : 1) - sun) * (1 - Math.exp(-dt * 6));
    stage.light(focus, big ? end.scale * 1.5 : home ? 15 : S > at("medal", 1.5) && S < at("door", 1.8) ? 7.5 : 5, bodyUniforms.uDark.value, sun);
    if (rest?.(dt)) { rest = null; stats.ready = true; } else if (!rest && late[0]?.(dt)) late.shift();
    u.uSoft.value = +stage.screen.sampled; f.lattice.seal.visible = stage.screen.sampled; stage.screen.paper(1 - bodyUniforms.uDark.value);
    // Between nine things that hang almost still, shadows that are two frames old are as good as new ones, and they cost more than half of the picture.
    const { shadowMap } = stage.renderer; shadowMap.autoUpdate = false; if (!(S > at("ring", 0.2) && S < at("ring", 3.3)) || ++old > 2) { shadowMap.needsUpdate = true; old = 0; }
    stage.screen.draw(stage.scene, cam.lens);
    frames++; drawn = props && twin.group.visible && Math.abs(Math.min(page.soft, gate) + lag - S) < 0.003 ? drawn + 1 : 0;
    if (stats.ready) stage.screen.watch(dt);
    const now = performance.now();
    if (now - since > 500) { Object.assign(stats, { fps: Math.round((frames * 1000) / (now - since)), calls: stage.screen.calls, triangles: stage.screen.triangles, step: stage.screen.step }); frames = 0; since = now; }
  };

  // Everything of the first scene is compiled before he falls, so the fall itself never waits.
  him.group.position.set(0, -50, 0);
  twin.update(0.01);
  await stage.renderer.compileAsync(stage.scene, f.cam.lens);
  onFrame(frame);
  host.classList.add("is-live");
  void later.then(async (g) => { props = g.scene; scenes.forEach((s) => s.props?.(f, props!)); await stage.renderer.compileAsync(stage.scene, f.cam.lens); stage.warm(); setTimeout(() => stage.warm(), 1800); rest = rehearse(stage.screen, stage.scene, f.cam.lens); });
  return f;
}
