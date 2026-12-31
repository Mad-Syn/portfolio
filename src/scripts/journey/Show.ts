import { BoxGeometry, BufferAttribute, type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, RepeatWrapping, ShadowMaterial, TubeGeometry, Vector2, Vector3, CatmullRomCurve3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { asset } from "../../lib/asset";
import { type Act, Actor, bodyUniforms } from "../film/Actor";
import { loadClips } from "../film/clips";
import { Stage } from "../film/Stage";
import wallData from "../../data/wall.json";
import { onFrame, onResize, page, reel, scrollToY, yOf } from "../film/Timeline";
import { play as chime } from "../SoundEngine";
import { clamp, motion } from "../util";
import { Opening } from "./Opening";
import { at, LONG, type SceneName, SCENES, SPAN } from "./pace";
import { type Look, picture, SetPiece } from "./Sets";
import { G, gate, NOOK, SEAT, type Stagehand, STORY } from "./story";
import { Wall } from "./Wall";
import { IN_FRONT, ORDER, Wipes } from "./wipes";

const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Move = (p: number, q: number, tall: boolean) => { from?: [number, number, number]; at?: [number, number, number]; zoom?: number };
/** How the camera moves in each set while the page passes through it, counted from where the picture was taken. `p` runs from 0 to 1, `q` in screens. */
const MOVES: Partial<Record<SceneName, Move>> = {
  awal: (p) => ({ from: [0, -0.06 * p, -1.7 * smooth(p)], at: [0, -0.10 * p, 0] }),
  sandi: (p) => ({ from: [mix(0.55, -0.15, smooth(p)), 0.10 * p, -0.7 * p], at: [mix(0.25, -0.1, p), 0, 0] }),
  kota: (p, _q, tall) => ({ from: [mix(-0.8, 0.7, p), mix(0.5, -0.4, p), mix(0.4, -0.2, p)], at: [mix(-0.15, 0.1, p), 0, tall ? -0.6 - 9 * clamp(page.w / page.deep - 0.47, 0, 0.12) : 0] }),
  rak: (p) => ({ from: [mix(-0.9, 0.5, p), 0.05, -1.2 * smooth(p)], at: [mix(-0.1, 0.15, p), 0, 0] }),
  mos2: (p, _q, tall) => ({ from: [mix(-0.9, 0.9, p), mix(0.12, -0.12, p), -0.5 * p], at: [mix(-0.2, 0.2, p), tall ? 0.7 : 0, 0] }),
  brin: (p) => ({ from: [mix(0.9, -0.8, p), mix(0.2, -0.15, p), mix(0.3, -0.5, p)], at: [mix(0.1, -0.1, p), 0, 0] }),
  pimnas: (p) => ({ from: [mix(0.7, -0.55, p), 0.12 * (1 - p), -0.95 * smooth(p)], at: [0, 0, 0] }),
  rektorat: (p) => ({ from: [0, mix(0.15, -0.25, p), -2.3 * smooth(p)], at: [0, 0, 0] }),
  temu: (_p, q) => ({ from: [mix(0.8, 0, smooth(q / 1.1)), 0.1 * (1 - smooth(q)), mix(0.6, -0.2, smooth(q / 1.4))], at: [0, 0, 0] }),
};
/** The sun of each set, where the photographs had it. */
const SUN: Record<SceneName, [number, number, number]> = { awal: [0.52, 1, 0.72], sandi: [0.75, 1, 0.65], kota: [-0.6, 1, 0.35], rak: [-0.3, 0.9, 1.25], mos2: [0.9, 1, -0.35], brin: [-0.45, 1, 1], pimnas: [0.55, 1, 0.85], rektorat: [0.62, 1, 0.7], dinding: [-0.42, 1.2, 0.95], riwayat: [0, 1, 1], temu: [-0.75, 1, 0.75] };
/** A click on these opens what they stand for; the shelf is asked compartment by compartment. */
const OPENS: Partial<Record<SceneName, [part: string, id: string]>> = { kota: ["tray", "urbanpulse"], pimnas: ["kotak", "pemfc"], mos2: ["atoms", "mos2-thesis"] };
const SHELF = [["cvd", 0, 1], ["weak-lensing", 1, 1], ["thm-lab", 2, 1], ["wayland-desktop", 0, 0], ["biosensor", 1, 0]] as const;
const compartment = (i: number, j: number) => { const W = 3 * 2.35 + 0.5; return { x: -W / 2 + 0.06 + ((i + 0.5) * (W - 0.12)) / 3 + 1.6, y: 0.46 + j * 2.4 }; };

export async function mountShow(host: HTMLElement, { opens, again }: { opens: boolean; again: boolean }) {
  const root = document.documentElement, stage = new Stage(host), r = stage.renderer, wipes = new Wipes(), lens = new PerspectiveCamera(38, 1, 0.05, 300), look = (): Look => (page.tall ? "tall" : "wide"); host.classList.add("is-live");
  const breathe = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
  let opening: Opening | null = null;
  if (opens) { const [cloth, kayon] = await Promise.all([picture("media/nusantara/film/cloth.webp"), picture("media/nusantara/film/kayon.webp")]); cloth.wrapS = cloth.wrapT = RepeatWrapping; cloth.needsUpdate = true; opening = new Opening(wipes.scene, cloth, kayon, again); opening.onpart = () => { root.dataset.open = "1"; dispatchEvent(new CustomEvent("curtain")); }; } else root.dataset.open = "1";

  /* ── The sets come and go: the one that is on, its neighbours, and no more ── */
  const sets = new Map<number, SetPiece | Wall>(), asked = new Map<number, string>(); let here = -1;
  const name = (k: number) => SCENES[k], has = (k: number) => k >= 0 && k < SCENES.length && name(k) !== "riwayat";
  const need = async (k: number) => {
    if (!has(k) || asked.get(k) === look()) return; const mine = look(); asked.set(k, mine); const old = sets.get(k);
    try {
      const s = name(k) === "dinding" ? await Wall.load(mine) : await SetPiece.load(name(k), mine); if (asked.get(k) !== mine) return s.dispose();
      await s.warm(r, breathe); if (asked.get(k) !== mine) return s.dispose(); old?.dispose(); sets.set(k, s); stage.add(s.group); if (ORDER[k]) await wipes.ready(ORDER[k]!);
    } catch (why) { console.warn(`The set ${name(k)} did not come`, why); asked.delete(k); }
  };
  /** The gate as it looks from nearer by, photographed again: where the keepers go by, and in front of the door. The camera changes from one to the next on its way in. */
  const NEAR = [["dekat", 0.10, 0.17], ["masuk", 0.35, 0.44]] as const, close = new Map<string, SetPiece>(); let closeIs = "";
  const nearer = async (k: number) => {
    if (Math.abs(k - 1) > 1) { for (const s of close.values()) s.dispose(); close.clear(); closeIs = ""; return; } if (closeIs === look()) return; const mine = (closeIs = look());
    for (const [i, [n]] of NEAR.entries()) { if (n === "dekat" && mine === "tall") { close.get(n)?.dispose(); close.delete(n); continue; } try { const s = await SetPiece.load(n, mine); if (closeIs !== mine) return s.dispose(); await s.warm(r, breathe); close.get(n)?.dispose(); close.set(n, s); stage.add(s.group); for (const [p, m] of Object.entries(s.parts)) { m.renderOrder += 20 * (i + 1); if (p === "floor") m.visible = false; } } catch (why) { console.warn("The gate from near did not come", why); closeIs = ""; } }
  };
  const keep = async (k: number) => { const tight = stage.lite || page.tall, reach = tight ? 1 : 2; for (const [n, s] of sets) if (Math.abs(n - k) > reach) { s.dispose(); sets.delete(n); asked.delete(n); } // Somebody who jumps goes by many sets, and none of those is worth fetching.
    const on = () => here === k || here < 0; for (const n of tight ? [k, k + 1, k - 1] : [k, k + 1, k - 1, k + 2]) { await need(n); if (!on()) return; if (n === k) await nearer(k); if (!on()) return; }
  };

  /* ── He, his shadow, and three things that are not photographs: the string, his stool, his laptop ── */
  const loader = new GLTFLoader(), first = clamp(Math.floor(page.S), 0, SCENES.length - 1);
  const [body, moves] = await Promise.all([loader.loadAsync(asset(stage.lite ? "models/actor-lite.glb" : "models/actor.glb")), loadClips(), need(has(first) ? first : first + 1), document.fonts.load('800 100px "Plus Jakarta Sans Variable"')]);
  const him = new Actor(body.scene, moves.clips, moves.bones, false), floor = new Mesh(new PlaneGeometry(7, 7), new ShadowMaterial({ opacity: 0.34, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; him.group.visible = false; stage.add(him.group, floor);
  him.group.traverse((o) => o.layers.enable(3)); for (const l of [stage.key, stage.rim, stage.sky]) l.layers.enable(3); const alone = new PerspectiveCamera(); alone.layers.set(3);
  const brass = new MeshStandardMaterial({ color: "#c98f3a", metalness: 0.75, roughness: 0.3 }), wire = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(-2.54, 0, 0), new Vector3(2.54, 0, 0)]), 160, 0.02, 7) as BufferGeometry, brass), still = (wire.geometry.getAttribute("position") as BufferAttribute).clone(); wire.position.set(0, 1.285, 0); wire.rotation.y = 0.42; wire.visible = false; wire.renderOrder = 30; wire.castShadow = false;
  const stool = new Mesh(new BoxGeometry(0.62, 0.44, 0.42), new MeshStandardMaterial({ color: "#6a4024", roughness: 0.75 })); stool.position.set(NOOK.x - 0.03, NOOK.y + 0.21, NOOK.z - 0.10); stool.rotation.y = -0.22; stool.visible = false; stool.receiveShadow = true;
  const laptop = new Group(), shell = new MeshStandardMaterial({ color: "#3b3a3a", roughness: 0.45, metalness: 0.3 }), base = new Mesh(new BoxGeometry(0.36, 0.018, 0.25), shell), lid = new Mesh(new BoxGeometry(0.36, 0.235, 0.012), shell); lid.position.set(0, 0.118, -0.155); lid.rotation.x = -0.32; for (const m of [base, lid]) m.castShadow = true; laptop.add(base, lid); laptop.visible = false; stage.add(wire, stool, laptop);
  let shake = 0, mode = 1, swing = 0, struck = 0;
  const pluck = () => { mode = (mode % 4) + 1; swing = 1; struck = page.time; chime("line"); };
  // The room behind the gate has the green floor of the next set. The camera goes in after him and looks down on it, and the next set begins with that same look.
  const inner = await picture("media/nusantara/wipes/kawung.webp"); inner.wrapS = inner.wrapT = RepeatWrapping; inner.repeat.set(16, 20); inner.anisotropy = 8; inner.needsUpdate = true;
  const room = new Mesh(new PlaneGeometry(12, 15), new MeshBasicMaterial({ map: inner, depthWrite: false, toneMapped: false })), [rx, rz] = gate(0, -7.1); room.rotation.set(-Math.PI / 2, 0, G.a); room.position.set(rx, 0.565, rz); room.renderOrder = 12; (room.material as MeshBasicMaterial).transparent = true; room.visible = false; stage.add(room);

  /* ── The acting ── */
  let q = 0, down = true, act: Act | null = null; const v = new Vector3(), w = new Vector3();
  const hand: Stagehand = { him, get q() { return q; }, get left() { return LONG[here] - q; }, get tall() { return page.tall; }, get down() { return down; }, get entered() { return !opening || opening.done || opening.parted > 0.42; }, sound: (k) => chime(k === "string" ? "line" : k), shake: (k) => { shake = k; }, pluck, front: (x, y, far, out) => out.set(x, y, 0.5).unproject(lens).sub(lens.position).normalize().multiplyScalar(far).add(lens.position).add(w.set(0, -0.95, 0)) };
  him.onStep = () => chime("step");
  const enter = (k: number) => {
    down = k > here || here < 0; here = k; const n = name(k); root.dataset.scene = n; q = down ? 0 : LONG[k]; him.group.visible = n !== "riwayat"; him.watch = null; him.speed = 0; him.nod = 0; him.mood.up = 0; act = null;
    if (n !== "riwayat" && n !== "dinding") { act = STORY[n].play(hand); act.next(); } else if (n === "dinding") { him.place(down ? -2.5 : 44, 0, 1.9, Math.PI / 2, "Idle", 0); him.mood.smile = 0.5; }
    wire.visible = n === "brin"; room.visible = n === "sandi"; for (const c of close.values()) c.group.visible = false; stool.visible = n === "rak"; laptop.visible = n === "temu"; for (const [i, s] of sets) s.group.visible = i === k; void keep(k);
  };
  /** Along the wall he walks as far as the page has come. */
  const stroll = (dt: number, x: number) => { const far = page.tall ? 4 : 7.5; if (Math.abs(him.pos.x - x) > far) him.pos.x = x + Math.sign(him.pos.x - x) * far; him.grounded = true; const left = him.step(dt, x, page.tall ? 2.4 : 1.7, 6.5); if (left < 0.05) { him.grounded = false; him.aim = 0.25; him.gaze = 1; } else him.gaze = 0; };

  /* ── The camera ── */
  /** On a bend from where it is, by way of `mid`, to `end`. */
  const through = (p: Vector3, t: number, mid: Vector3, end: Vector3) => { mid.multiplyScalar(2).addScaledVector(p, -0.5).addScaledVector(end, -0.5); p.multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(end, t * t); };
  const from = new Vector3(), goal = new Vector3(), wallX = (p: number) => mix(page.tall ? 0.5 : 2.8, (sets.get(8) as Wall | undefined)?.long ?? 49.7, p) - (page.tall ? 0 : 1.5) * smooth(p);
  const aim = (k: number, dt: number) => {
    const n = name(k), s = sets.get(k), aspect = page.w / page.deep, long = LONG[k], p = clamp(q / long, 0, 1); let mm = 36;
    if (n === "dinding") { const x = wallX(clamp((q - 0.75) / (long - 0.95), 0, 1)), tall = page.tall; from.set(x + 0.4, tall ? 2.5 : 2.4, tall ? 14 : 11.4); goal.set(x, tall ? 2.75 : 2.55, 0); mm = tall ? 33 : 35.5; }
    else if (s instanceof SetPiece) {
      const { shot } = s, m = MOVES[n]?.(p, q, page.tall) ?? {}, calm = page.tall ? 0.6 : 1; from.set(shot.from[0], shot.from[1], shot.from[2]); goal.set(shot.at[0], shot.at[1], shot.at[2]); if (m.from) from.add(v.set(...m.from).multiplyScalar(calm)); if (m.at) goal.add(v.set(...m.at).multiplyScalar(calm)); mm = shot.mm;
      // The pictures reach a little past the window they were taken for. A window that is wider still sees a little less of their height.
      const native = shot.size[0] / shot.size[1], room = page.tall ? 1.24 : 1.13; mm *= Math.max(1, aspect / (native * room)); if (!page.tall && aspect < native * 0.9) mm *= Math.max(0.90, aspect / (native * 0.9));
    }
    if (n === "sandi") { const go = clamp((q - long + 1.2) / 1.2, 0, 1) ** 1.45, on = NEAR.map(([n, u, v]) => (close.has(n) ? smooth((go - u) / (v - u)) : 0)), solid = on.lastIndexOf(1); NEAR.forEach(([n], i) => { const c = close.get(n); if (!c) return; c.group.visible = on[i] > 0 && i >= solid; for (const m of Object.values(c.parts)) if (m.renderOrder > 19) (m.material as MeshBasicMaterial).opacity = on[i]; }); if (s) for (const [k, m] of Object.entries((s as SetPiece).parts)) if (k !== "floor") m.visible = solid < 0; const [ax, az] = gate(0, 4.4), [bx, bz] = gate(0, -2.6), [cx, cz] = gate(0, -1), [dx, dz] = gate(0, -4.1); through(from, go, v.set(ax, 1.55, az), w.set(bx, 2.75, bz)); through(goal, go, v.set(cx, 2.35, cz), w.set(dx, 0.56, dz)); mm = mix(mm, 31, go); }
    if (n === "kota") { const low = (1 - clamp(q / 1.05, 0, 1)) ** 2; from.lerp(v.set(-0.7, 2.25, 3.55), low); goal.lerp(v.set(-0.7, 0, 2.05), low); mm = mix(mm, 31, low); }
    const t = page.time, sway = reduced ? 0 : 1; from.x += Math.sin(t * 0.43) * 0.035 * sway; from.y += Math.sin(t * 0.31 + 1.3) * 0.022 * sway; const fine = performance.now() - page.pointer.moved < 1e5 && !page.tall; lean.x += ((fine ? page.pointer.x : 0) - lean.x) * (1 - Math.exp(-dt * 2.2)); lean.y += ((fine ? page.pointer.y : 0) - lean.y) * (1 - Math.exp(-dt * 2.2)); from.x += lean.x * 0.22; from.y += lean.y * 0.09;
    if (opening && !opening.done) from.z += 2.6 * (1 - opening.parted) ** 2; shake *= Math.exp(-dt * 7); if (shake > 0.002) { from.x += Math.sin(t * 71) * shake * 0.05; from.y += Math.sin(t * 93) * shake * 0.06; }
    lens.position.copy(from); lens.up.set(0, 1, 0); lens.lookAt(goal); lens.fov = (2 * Math.atan(12 / mm) * 180) / Math.PI; lens.aspect = aspect; lens.setViewOffset(page.w, page.deep, 0, page.deep * 0.026, page.w, page.deep); lens.updateProjectionMatrix(); lens.updateMatrixWorld();
  };
  const lean = new Vector2(), reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── A hand on the set ── */
  const ray = new Raycaster(), nose = new Vector2(), hit = new Vector3();
  let hot = "";
  const under = (x: number, y: number): (() => void) | null => {
    hot = ""; if (!sets.get(here)) return null; nose.set((x / page.w) * 2 - 1, 1 - (y / page.deep) * 2); ray.setFromCamera(nose, lens); const n = name(here), open = (id: string) => { hot = id; return () => void dispatchEvent(new CustomEvent("open-case", { detail: id })); }, plane = (z: number) => ray.ray.at((z - ray.ray.origin.z) / ray.ray.direction.z, hit);
    if (n === "dinding") { const id = (sets.get(here) as Wall).find(plane(0.03)); hot = id ?? ""; return id ? () => void dispatchEvent(new CustomEvent("open-photo", { detail: id })) : null; }
    if (n === "rak") { plane(0.5); for (const [id, i, j] of SHELF) { const c = compartment(i, j); if (Math.abs(hit.x - c.x) < 1.1 && hit.y > c.y && hit.y < c.y + 2.1) return open(id); } return null; }
    if (n === "brin") { wire.updateMatrixWorld(); const a = v.set(-2.5, 0, 0).applyMatrix4(wire.matrixWorld).project(lens), ax = a.x, ay = a.y, b = w.set(2.5, 0, 0).applyMatrix4(wire.matrixWorld).project(lens), k = clamp(((nose.x - ax) * (b.x - ax) + (nose.y - ay) * (b.y - ay)) / ((b.x - ax) ** 2 + (b.y - ay) ** 2), 0, 1); return Math.hypot((nose.x - mix(ax, b.x, k)) * lens.aspect, nose.y - mix(ay, b.y, k)) < 0.11 ? pluck : null; }
    const o = OPENS[n], s = sets.get(here); if (!o || !(s instanceof SetPiece) || !s.parts[o[0]]) return null; return ray.intersectObject(s.parts[o[0]], false).length && inPicture(s, o[0]) ? open(o[1]) : null;
  };
  const inPicture = (s: SetPiece, part: string) => { const h = ray.intersectObject(s.parts[part], false)[0]; if (!h?.uv) return false; const image = (s.parts[part].material as unknown as { map: { image: ImageBitmap } }).map.image, c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d")!; g.drawImage(image, -Math.floor(h.uv.x * image.width), -Math.floor(h.uv.y * image.height)); return g.getImageData(0, 0, 1, 1).data[3] > 40; };
  const busy = (e: Event) => !!(e.target as Element).closest?.("a, button, input, dialog, .riwayat"); let asked_ = 0;
  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || performance.now() - asked_ < 90) return; asked_ = performance.now(); const was = hot, on = !busy(e) && !!under(e.clientX, e.clientY); if (!on) hot = ""; root.classList.toggle("on-thing", on); if (hot !== was) document.querySelectorAll<HTMLElement>("[data-open-case]").forEach((a) => a.classList.toggle("is-hot", a.dataset.openCase === hot)); }, { passive: true });
  // From the keyboard: the page goes along the wall to the photograph that has the focus.
  addEventListener("focusin", (e) => { const id = (e.target as HTMLElement).dataset?.photo, f = id && wallData.frames.find((x) => x.id === id); if (!f || !(e.target as HTMLElement).matches(":focus-visible")) return; hot = id; let a = 0.7, b: number = LONG[8]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (wallX(clamp((m - 0.75) / (LONG[8] - 0.95), 0, 1)) < f.x) a = m; else b = m; } scrollToY(yOf(at(8, a))); });
  addEventListener("click", (e) => { if (!busy(e)) under(e.clientX, e.clientY)?.(); });

  /* ── Every frame ── */
  const stats = (window.__film = { ready: false, lost: 0, fps: 0, step: 0, calls: 0, triangles: 0, lite: stage.lite, get S() { return page.S; }, get scene() { return name(here); }, get q() { return q; }, get sets() { return [...sets.keys()].map(name); }, get him() { return { x: him.pos.x, y: him.pos.y, z: him.pos.z, clip: him.clip.name, seen: him.group.visible, slide: him.slide }; }, get here() { return sets.has(here) || !has(here); }, get opened() { return !opening || opening.done; }, get wiping() { return wiping; }, yOf, at, under, get cast() { return { him, stage, sets, wipes, lens, motion }; } });
  r.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stats.lost++; });
  let frames = 0, since = performance.now(), wiping = 0, warmed = false; let count = 0;
  const frame = () => {
    if (motion.paused) return; const { dt } = page, soft = page.soft, last = SCENES.length - 1, raw = clamp(Math.floor(soft), 0, last), ahead = raw === last - 1 && yOf(last) - page.y < page.h * 1.05, k = ahead ? last : raw; if (k !== here) enter(k); q = ahead ? 0 : (soft - k) * (k === last ? LONG[k] + 1 : LONG[k]); const n = name(here), s = sets.get(here);
    if (s && !s.group.visible) { s.group.visible = true; r.domElement.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); }
    aim(here, dt);
    if (n === "dinding") (s as Wall | undefined)?.update(dt, hot); if (n === "dinding") stroll(dt, wallX(clamp((q - 0.6) / (LONG[here] - 0.95), 0, 1)) + (page.tall ? -0.2 : -1.6)); else if (act?.next(dt).done) act = null;
    him.look.copy(lens.position); if (performance.now() - page.pointer.moved < 3500 && !page.tall) him.look.set(page.pointer.x, page.pointer.y, 0.5).unproject(lens).sub(lens.position).normalize().multiplyScalar(6).add(lens.position); him.group.visible = n !== "riwayat" && !(n === "sandi" && Math.hypot(him.pos.x - lens.position.x, him.pos.z - lens.position.z) < 1.25); if (him.group.visible) him.update(dt);
    // What passes between this scene and the one before or after it.
    const before = q < SPAN && ORDER[here], after = LONG[here] - q < SPAN && ORDER[here + 1], kind = before || after || null, t = before ? 0.5 + q / SPAN / 2 : after ? 0.5 - (LONG[here] - q) / SPAN / 2 : 0;
    const covers = wipes.set(kind, t, lens.aspect, page.time); wiping = covers ? t : 0; opening?.update(dt, lens.aspect, page.time); if (opening?.done) opening = null;
    // His shadow lies on whatever he stands on.
    const high = him.pos.y, flat = n === "sandi" ? STORY.sandi.ground!(him.pos.x, him.pos.z) : n === "rak" ? NOOK.y : n === "temu" ? SEAT.y : n === "mos2" ? 0.12 : n === "rektorat" ? 0.07 : 0; floor.position.set(him.pos.x, flat + 0.006, him.pos.z); floor.visible = him.group.visible && high < flat + 3 && n !== "temu"; floor.renderOrder = n === "rak" || n === "mos2" ? 45 : 15; floor.scale.setScalar(n === "rak" ? 0.22 : n === "sandi" && flat > 0 ? 0.2 : 1);
    if (laptop.visible) { laptop.position.set(0, 0.668, 0.05).applyAxisAngle(w.set(0, 1, 0), him.yaw).add(him.pos); laptop.rotation.y = him.yaw + Math.PI; }
    if (wire.visible) { swing *= Math.exp(-dt * 0.55); const pos = wire.geometry.getAttribute("position") as BufferAttribute, wave = (0.035 + 0.15 * swing) * Math.cos((page.time - struck) * (9 + mode * 3)) * (reduced ? 0.4 : 1); for (let i = 0; i < pos.count; i++) pos.setY(i, still.getY(i) + wave * Math.sin(((still.getX(i) + 2.54) / 5.08) * Math.PI * mode)); pos.needsUpdate = true; }
    v.copy(him.pos).setY(him.pos.y + 0.7); stage.light(v, 2.6, 0); stage.key.position.set(...SUN[n]).normalize().multiplyScalar(7.5).add(v); bodyUniforms.uDark.value = 0; stage.screen.paper(0.8);
    const shows = n !== "riwayat" || q < 0.05; host.style.visibility = shows ? "" : "hidden"; if (!shows) { warmed = stats.ready = true; opening?.ready(); return; }
    stage.screen.draw(stage.scene, lens, covers || opening ? (g) => { g.render(wipes.scene, wipes.lens); if (covers && kind && IN_FRONT.has(kind) && him.group.visible) { alone.copy(lens, false); alone.layers.set(3); g.clearDepth(); const auto = g.shadowMap.autoUpdate; g.shadowMap.autoUpdate = false; g.render(stage.scene, alone); g.shadowMap.autoUpdate = auto; } } : undefined);
    frames++; if (++count > 6 && sets.has(here) && !warmed) { warmed = true; opening?.ready(); } if (warmed && !stats.ready) stats.ready = true; if (stats.ready && !opening) stage.screen.watch(dt);
    const now = performance.now(); if (now - since > 500) { Object.assign(stats, { fps: Math.round((frames * 1000) / (now - since)), step: stage.screen.step, calls: stage.screen.calls, triangles: stage.screen.triangles }); frames = 0; since = now; }
  };
  reel.wait = () => has(here + 1) && !sets.has(here + 1) && asked.has(here + 1) && LONG[here] - q < 0.95;
  lens.position.set(0, 1.5, 11); aim(first, 0.016); void wipes.ready("tiles"); await r.compileAsync(stage.scene, lens); onFrame(frame);
  let shape = page.tall; onResize(() => { stage.resize(); if (shape !== page.tall) { shape = page.tall; void keep(here); } });
}
