import { type BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, ShadowMaterial, Shape, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import wall from "../../../data/wall.json";
import { asset } from "../../../lib/asset";
import { $$, clamp } from "../../util";
import { RIGHT } from "../Actor";
import { at } from "../pace";
import { page, scrollToY, yOf } from "../Timeline";
import { canvasTexture, CYAN, type Film, map, type Scene } from "../world";

/** Where the wall stands behind him, and how deep a frame is. */
const WALL = -1.55, THICK = 0.075;
/** The stretch of the page on which he walks along it, in screens. */
const WALK = [0.62, 3.5] as const;
/** How far along the wall its first photograph begins: what is left of it is the headline's. */
const LEAD = 4.2;

const oblong = (w: number, h: number) => { const s = new Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); return s; };
/** A frame sawn in one piece, `wide` metres broad, round an opening of w by h. */
function bar(w: number, h: number, wide: number, deep: number, z: number, bevel = 0.01) {
  const s = oblong(w + wide * 2 - bevel * 2, h + wide * 2 - bevel * 2), hole = new Path(); const x = w / 2 + bevel, y = h / 2 + bevel; hole.moveTo(-x, -y); hole.lineTo(-x, y); hole.lineTo(x, y); hole.lineTo(x, -y); hole.closePath(); s.holes.push(hole);
  return new ExtrudeGeometry(s, { depth: deep - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, z + bevel);
}
/** The carved crest on some of them: a half flower with seven petals. */
function crest(y: number): [board: BufferGeometry, petals: BufferGeometry] {
  const s = new Shape(); ([[-0.62, 0], [0.62, 0], [0.50, 0.10], [0.34, 0.12], [0.24, 0.25], [0, 0.36], [-0.24, 0.25], [-0.34, 0.12], [-0.50, 0.10]] as const).forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  const leaves = Array.from({ length: 7 }, (_, i) => { const t = (Math.PI * (i + 0.5)) / 7, l = new Shape(), f = (r: number, o: number): [number, number] => [r * Math.cos(t) - o * Math.sin(t), 0.05 + r * Math.sin(t) + o * Math.cos(t)]; l.moveTo(...f(0.03, 0)); l.quadraticCurveTo(...f(0.10, -0.042), ...f(0.22, 0)); l.quadraticCurveTo(...f(0.10, 0.042), ...f(0.03, 0)); return new ExtrudeGeometry(l, { depth: 0.014, bevelEnabled: false, curveSegments: 5 }).translate(0, y, THICK + 0.012); });
  return [new ExtrudeGeometry(s, { depth: THICK, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }).translate(0, y, 0), mergeGeometries(leaves)];
}

/** The people he did it with. The photographs hang in white frames on a long wall, and he walks along it as far as the page has come. */
export function gallery(f: Film): Scene {
  const group = new Group(), { gallery: x0, floor, tall } = f.plan, white: BufferGeometry[] = [], black: BufferGeometry[] = [], cyan: BufferGeometry[] = []; group.position.set(x0, floor, WALL);
  const prints = wall.frames.map((p, i) => {
    const x = p.x - LEAD, style = i % 4, put = (list: BufferGeometry[], g: BufferGeometry) => list.push(g.translate(x, p.y, 0)), mat = style === 1 || style === 3 ? 0.10 : 0, w = p.w - mat * 2, h = p.h - mat * 2;
    if (style === 0) { put(white, bar(p.w, p.h, 0.15, THICK, 0)); put(cyan, bar(p.w, p.h, 0.018, 0.02, THICK - 0.006, 0.003)); const [b, l] = crest(p.h / 2 + 0.11); put(white, b); put(cyan, l); }
    else if (style === 1) put(black, bar(p.w, p.h, 0.045, THICK, 0)); else if (style === 2) { put(white, bar(p.w, p.h, 0.13, THICK, 0)); put(white, bar(p.w, p.h, 0.045, 0.04, THICK - 0.006)); } else put(white, bar(p.w, p.h, 0.075, THICK, 0));
    if (mat) put(white, new PlaneGeometry(p.w, p.h).translate(0, 0, 0.018).toNonIndexed());
    /* Photographs keep their own colours, untouched by the light of the film. */ const m = new MeshBasicMaterial({ color: "#d5dcdf", toneMapped: false });
    const print = new Mesh(new PlaneGeometry(w, h), m); print.position.set(x, p.y, 0.024); group.add(print); return { ...p, x, print, m };
  });
  const paint = (list: BufferGeometry[], m: MeshStandardMaterial) => { const flat = list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; }), o = new Mesh(mergeGeometries(flat), m); o.castShadow = o.receiveShadow = true; group.add(o); };
  paint(white, new MeshStandardMaterial({ color: "#f1f4f5", roughness: 0.55 })); paint(black, new MeshStandardMaterial({ color: "#15181b", roughness: 0.5 })); paint(cyan, new MeshStandardMaterial({ color: CYAN, roughness: 0.55 }));
  // The wall itself is the white of the page; only what falls on it is drawn.
  const back = new Mesh(new PlaneGeometry(wall.long + 30, 9), new ShadowMaterial({ opacity: 0.16 })); back.position.set(wall.long / 2 - 2, 4.5, 0); back.receiveShadow = true; group.add(back);
  const signs: MeshBasicMaterial[] = []; for (const k of wall.kinds) { const t = canvasTexture(1024, 160, (g, _w, h) => { g.fillStyle = "#0f0f0f"; g.textBaseline = "middle"; g.font = '600 104px "Plus Jakarta Sans Variable", sans-serif'; g.letterSpacing = "-4px"; g.fillText(k.kind, 4, h / 2); }), s = new Mesh(new PlaneGeometry(3.2, 0.5), new MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); s.position.set(k.x - LEAD + 1.6, 5.02, 0.006); group.add(s); signs.push(s.material); }
  /** Fetched when he sits in the ring; the nearest first, one after the other. */
  let asked = false; const hang = async () => { asked = true; for (const p of prints) try { const t = await new TextureLoader().loadAsync(asset(document.querySelector<HTMLElement>(`[data-photo="${p.id}"]`)!.dataset.small!)); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; p.m.map = t; p.m.color.set("#ffffff"); p.m.needsUpdate = true; f.stage.renderer.initTexture(t); await new Promise(requestAnimationFrame); } catch { /* Its caption still says what it shows. */ } };
  const end = wall.long - LEAD - 1.2, goal = (S: number) => x0 + map(S, at("gallery", WALK[0]), at("gallery", WALK[1]), tall ? -0.35 : -3.0, end), lines = $$("[data-photo-line]"); let near = -1, hot = -1; const v = new Vector3();
  const under = (x: number, y: number) => prints.findIndex((p) => { v.set(x0 + p.x - p.w / 2, floor + p.y + p.h / 2, WALL).project(f.cam.lens); const l = v.x, t = v.y; v.set(x0 + p.x + p.w / 2, floor + p.y - p.h / 2, WALL).project(f.cam.lens); return x > l && x < v.x && y < t && y > v.y; });
  const on = (S: number) => S > at("gallery", 0.1) && S < at("gallery", 3.65), busy = (e: Event) => !!(e.target as Element).closest?.("a, button, dialog, [data-menu], .record"); let bound = false;
  const bind = () => {
    bound = true; const spot = (e: MouseEvent) => under((e.clientX / page.w) * 2 - 1, 1 - (e.clientY / page.deep) * 2);
    addEventListener("pointermove", (e) => { const was = hot; hot = e.pointerType === "mouse" && on(f.S) && !busy(e) ? spot(e) : -1; if (hot !== was) document.documentElement.classList.toggle("on-photo", hot >= 0); }, { passive: true });
    addEventListener("click", (e) => { if (!on(f.S) || busy(e)) return; const i = spot(e); if (i >= 0) document.querySelector<HTMLElement>(`[data-photo="${prints[i].id}"]`)?.click(); });
    // From the keyboard the page goes to the photograph that has the focus.
    addEventListener("focusin", (e) => { const b = e.target as HTMLElement, p = b.dataset?.photo && b.matches(":focus-visible") ? prints.find((q) => q.id === b.dataset.photo) : null; if (!p) return; const t = clamp((p.x - (tall ? -0.35 : -3.0)) / (end - (tall ? -0.35 : -3.0)), 0.01, 1); scrollToY(yOf(at("gallery", WALK[0] + (WALK[1] - WALK[0]) * t))); });
  };
  return {
    group,
    beats: [{
      name: "gallery", from: at("class", 1.52),
      *play(f) {
        const { him } = f; him.grounded = true; him.gaze = 0; him.mood.smile = 0.7; him.mood.down = 0; let still = 0;
        do {
          const x = goal(f.S), dt: number = yield; if (Math.abs(him.pos.x - x) > 15) him.pos.x = x - Math.sign(x - him.pos.x) * 9;
          const left = him.step(dt, x, 0, 7.5); him.pos.y = floor; still = left < 0.05 ? still + dt : 0;
          // Standing, he turns to the photograph behind him, and then to whoever is with him.
          if (still > 0.15) { const p = prints[near]; him.gaze = 1; if (still < 2.2 && p) { him.watch = new Vector3(x0 + p.x, floor + p.y, WALL); him.aim = 2.5 * Math.sign(him.watch.x - him.pos.x + 0.3); } else { him.watch = null; him.aim = 0.15; } } else { him.watch = null; him.gaze = 0; }
        } while (f.staying()); him.watch = null;
      },
      end({ him, S }) { him.grounded = true; him.watch = null; him.gaze = 0.6; him.mood.smile = 0.8; him.mood.down = 0; him.place(goal(S), floor, 0, RIGHT, "Idle"); },
    }],
    update({ S, him }, dt) {
      if (!asked && S > at("ring", 0.5)) { void hang(); if (!bound) bind(); }
      group.visible = S > at("class", 1.1) && S < at("chip", 0.5); if (!group.visible) { if (hot >= 0) { hot = -1; document.documentElement.classList.remove("on-photo"); } return; }
      // When the camera rises, nothing written may pass behind the head of the page; on a phone that lies on its side there is no room for it at all.
      for (const s of signs) s.opacity = page.h < 432 ? 0 : map(S, at("gallery", 3.35), at("gallery", 3.6), 1, 0);
      const x = him.pos.x - x0 + (tall ? 0.2 : 0.6); let best = 9e9, who = -1; prints.forEach((p, i) => { const d = Math.abs(p.x - x) + (Math.abs(p.y - 3.2) > 0.3 ? 0.25 : 0) + (p.y < 3 ? 0.12 : 0); if (d < best) { best = d; who = i; } });
      if (hot >= 0) who = hot; if (who !== near) { near = who; const id = prints[near].id; lines.forEach((l) => l.classList.toggle("is-on", l.dataset.photoLine === id)); }
      // The one under the hand comes a little nearer.
      prints.forEach((p, i) => { const s = p.print.scale.x + ((i === hot ? 1.03 : 1) - p.print.scale.x) * (1 - Math.exp(-dt * 12)); p.print.scale.setScalar(s); });
    },
  };
}
