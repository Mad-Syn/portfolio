import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture, Vector2, Vector3, Vector4 } from "three";
import { cell } from "../../work/things/cell";
import type { Thing } from "../../work/things/kit";
import { lens as net } from "../../work/things/lens";
import { wire } from "../../work/things/wire";
import { type Actor, RIGHT } from "../Actor";
import { type Lit, Night, PRINT } from "../night";
import { at as when } from "../pace";
import { page, words } from "../Timeline";
import { canvasTexture, CYAN, type Film, picture, type Scene } from "../world";

const DEEP = 1.5;
/** The plates in the order he reaches them: his research at BRIN, weak lensing, UrbanPulse, and the day of PIMNAS 37 as the podium. The first two are drawn here. */
const COVERS = [null, null, "media/urbanpulse/overview-800.webp", "media/moments/pimnas-37.webp"] as const;
/** After a while three of them turn into the people behind the project, and back again. The number is how wide the photograph is for its height. */
const PEOPLE = [["media/moments/brin-2026-720.webp", 720 / 405], ["media/moments/gyiif-2026-720.webp", 720 / 540], ["media/leadership/gemastik-final-720.webp", 720 / 540], null] as const;
/** Seconds that a plate shows its first picture and then its photograph, and how long the change takes. */
const FIRST = 5.2, SECOND = 4.4, TURN = 0.9;
/** The page of the project on each plate. */
const LINKS = ["brin-andreev", "weak-lensing", "urbanpulse", "pemfc"] as const;
const p0 = new Vector3(), p1 = new Vector3();

/** Andreev levels against the phase, E = ±Δ√(1 − τ sin²(φ/2)): the textbook result for a short junction, as on the case page. */
const andreev = () => canvasTexture(1000, 625, (g, w, h) => {
  g.fillStyle = "#03070a"; g.fillRect(0, 0, w, h);
  const L = 90, R = w - 60, M = h / 2, A = 215, x = (p: number) => L + (p / (2 * Math.PI)) * (R - L);
  g.strokeStyle = "rgba(255,255,255,.30)"; g.lineWidth = 2;
  for (const s of [-1, 0, 1]) { g.setLineDash(s ? [10, 10] : []); g.beginPath(); g.moveTo(L, M - s * A); g.lineTo(R, M - s * A); g.stroke(); }
  g.setLineDash([]);
  [0.30, 0.60, 0.85, 0.97, 1].forEach((t, i, l) => { for (const s of [-1, 1]) { g.strokeStyle = i === l.length - 1 ? "#ffffff" : `rgba(120,205,225,${0.35 + i * 0.16})`; g.lineWidth = i === l.length - 1 ? 7 : 3.5; g.beginPath(); for (let k = 0; k <= 160; k++) { const p = (k / 160) * 2 * Math.PI, y = M - s * A * Math.sqrt(1 - t * Math.sin(p / 2) ** 2); if (k) g.lineTo(x(p), y); else g.moveTo(x(p), y); } g.stroke(); } });
  g.fillStyle = "rgba(255,255,255,.85)"; g.font = '500 32px "JetBrains Mono Variable", monospace'; g.textAlign = "right"; g.fillText("+Δ", L - 16, M - A + 11); g.fillText("−Δ", L - 16, M + A + 11); g.textAlign = "center"; g.fillText("0", L, h - 26); g.fillText("π", x(Math.PI), h - 26); g.fillText("2π", R, h - 26);
});

/** A field of galaxies, only for the floor, which mirrors it out of focus. The plate itself works the sky out (see `sky` in its shader). */
const field = () => canvasTexture(512, 320, (g, w, h) => { g.fillStyle = "#020405"; g.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 37.3) * 24634.6, c = Math.sin(i * 11.9) * 9631.2, x = (a - Math.floor(a)) * w, y = (b - Math.floor(b)) * h, r = 9 + 13 * (c - Math.floor(c)) ** 3, soft = g.createRadialGradient(x, y, 0, x, y, r); soft.addColorStop(0, i % 3 ? "rgba(255,255,255,.75)" : "rgba(127,211,230,.75)"); soft.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = soft; g.fillRect(x - r, y - r, 2 * r, 2 * r); } });

/** Levels in the dark, like the ones in an energy diagram. The one he stands on glows and shows its project, and what belongs to the project is there with him. */
export function levels(f: Film): Scene & { under(lens: PerspectiveCamera, x: number, y: number): number; link(i: number): string; over: number } {
  const group = new Group(), { levels: at, wall, thick } = f.plan, faces: ShaderMaterial[] = [], rims: MeshStandardMaterial[] = [], plates: Mesh[][] = [];
  /** The highest level he has stood on: what lies below it steps back into the dark, so the words stand free. */
  let reached = 0, since = 0, shown = -1;
  const night = new Night(f.stage.lite); group.add(night.group);
  at.forEach((l, i) => {
    const h = l.h, rim = new MeshStandardMaterial({ color: "#06080a", roughness: 0.95, envMapIntensity: 0.4, transparent: true, emissive: CYAN, emissiveIntensity: 0 });
    const slab = new Mesh(new BoxGeometry(l.w, h, DEEP), new MeshStandardMaterial({ color: "#090c0e", roughness: 0.9, envMapIntensity: 0.5, transparent: true }));
    slab.position.set(l.x + l.w / 2, l.top - h / 2 - 0.05, 0); slab.receiveShadow = true;
    const top = new Mesh(new BoxGeometry(l.w + 0.03, 0.05, DEEP + 0.03), rim);
    top.position.set(l.x + l.w / 2, l.top - 0.025, 0); top.receiveShadow = true;
    const wide = PEOPLE[i]?.[1] ?? 1, shape = l.w / h;
    const face = new ShaderMaterial({ uniforms: { uMap: { value: null as Texture | null }, uOther: { value: null as Texture | null }, uMix: { value: 0 }, uCrop: { value: new Vector4(1, 1, Math.min(1, shape / wide), Math.min(1, wide / shape)) }, uOn: { value: 0 }, uCyan: { value: CYAN }, uTime: { value: 0 }, uShape: { value: shape }, uFlip: { value: new Vector2(+(i === 2), 0) }, uPhase: { value: -1 }, uSky: { value: +(i === 1) }, uMass: { value: new Vector2(0.95, 0.52) }, uHover: { value: 0 }, uShown: { value: 0 }, uSoft: { value: i === 3 ? 0.88 : 1 } }, vertexShader: V, fragmentShader: F, transparent: true });
    const plate = new Mesh(new PlaneGeometry(l.w - 0.1, h - 0.1), face);
    plate.position.set(l.x + l.w / 2, l.top - h / 2 - 0.05, DEEP / 2 + 0.004);
    group.add(slab, top, plate); faces.push(face); rims.push(rim); plates.push([slab, top, plate]);
  });
  COVERS.forEach((c, i) => { if (c) void picture(c).then((t) => { faces[i].uniforms.uMap.value = t; }); else faces[i].uniforms.uMap.value = i ? field() : andreev(); });
  PEOPLE.forEach((c, i) => { if (c) void picture(c[0]).then((t) => { faces[i].uniforms.uOther.value = t; }); });

  // Behind the plate, on a plain dark stand, is what the project is about. His way runs along the plate in front of it, so he never touches it.
  const show = (thing: Thing, i: number, dx: number, size: number, tilt: number, sink = 0.02, back = 1.85) => {
    const [l, r, lo] = thing.frame, l0 = at[i], turn = new Group(), post = new Mesh(new BoxGeometry((r - l) * size * 0.62, l0.h, 0.9), new MeshStandardMaterial({ color: "#12171a", roughness: 0.85, envMapIntensity: 0.5 })), all = new Group();
    turn.add(thing.group); turn.scale.setScalar(size); turn.rotation.x = tilt; turn.position.set(-((l + r) / 2) * size, -lo * size - sink, 0); post.position.y = -l0.h / 2; const neck = new Mesh(new BoxGeometry((r - l) * size * 0.30, 0.26, 0.42), post.material); neck.position.y = 0.05; /* Only what is let into its stand needs one: the net stands on its mass. */ neck.visible = sink > 0.1; all.add(turn, post, neck); all.position.set(l0.x + dx, l0.top - 0.02, -back); all.visible = false; group.add(all);
    return { thing, all, on: 0 };
  };
  const chip = show(wire(), 0, 3.75, 0.56, -0.14, 0.27), web = show(net(), 1, 3.80, 0.50, 0.10, 0.02, 2.45), stack = show(cell(), 3, 5.05, 0.52, 0, 0.20); let beat = 0;

  const spot = (i: number) => at[i].x + 1.7;
  const arrive = (him: Actor, i: number) => { him.speed = 0; f.fx.to("level", i + 1, 0); f.fx.to("weight", 0, 0); f.cam.shake = 0.35; f.sound("level"); };
  const leap = (i: number, from: number) => ({
    name: `level-${i + 1}`, from,
    *play({ him, sound }: Film) {
      him.grounded = true; him.gaze = 0; him.mood.smile = 0.7;
      if (i === 0) f.fx.to("weight", 1, 0);
      yield* him.go(i ? at[i - 1].x + at[i - 1].w - 0.35 : wall + thick + 8.0, 0, 7.5);
      him.aim = RIGHT; him.yaw = RIGHT; sound("hop");
      f.fx.to("level", 0, 0);
      yield* him.hop(spot(i), at[i].top, 0, () => arrive(him, i), 0.75);
      him.grounded = true; him.play("Idle", { fade: 0.25 }); him.gaze = 0.6; him.aim = RIGHT * 0.45;
    },
    end({ him, fx }: Film) {
      him.grounded = true; him.gaze = 0.6; him.mood.smile = 0.7; him.mood.down = 0;
      him.place(spot(i), at[i].top, 0, RIGHT * 0.45, "Idle");
      fx.to("level", i + 1, 0); fx.to("weight", 0, 0);
    },
  });
  /** Which plate lies under a point of the screen (from -1 to 1), or -1. Only the one that shines counts. */
  const under = (lens: PerspectiveCamera, x: number, y: number) => {
    const i = f.fx.get("level") - 1; if (i < 0 || !group.visible) return -1; const l = at[i];
    p0.set(l.x, l.top - l.h - 0.05, DEEP / 2).project(lens); p1.set(l.x + l.w, l.top, DEEP / 2).project(lens);
    return p0.z < 1 && x > p0.x && x < p1.x && y > p0.y && y < p1.y ? i : -1;
  };
  const scene = {
    group, under, link: (i: number) => `work/${LINKS[i]}/`, over: -1,
    beats: [
      leap(0, when(2, 2.52)), leap(1, when(3, 1)), leap(2, when(3, 2.28)),
    ],
    update({ fx, S, cam }: Film, dt: number, time: number) {
      group.visible = S > when(2, 2.45) && S < when(5, 0.65);
      const on = fx.get("level"), soft = (r: number) => 1 - Math.exp(-dt * r);
      if (on) reached = on;
      if (on !== shown) { if (on) since = 0; shown = on; }
      since += dt;
      const back = reached, hand = performance.now() - page.pointer.moved < 6000 ? page.pointer : null;
      faces.forEach((m, i) => { const u = m.uniforms, mine = on === i + 1, want = mine ? 1 : 0.03; u.uOn.value += (want - u.uOn.value) * soft(6); u.uTime.value = time;
        u.uShown.value += (+(i >= back - 1) - u.uShown.value) * soft(6); u.uHover.value += (+(scene.over === i) - u.uHover.value) * soft(9);
        // First the project, then its people, and round again.
        const t = since % (FIRST + SECOND); u.uMix.value = !mine || !u.uOther.value ? (mine ? 0 : u.uMix.value) : Math.min(1, Math.max(0, (t - FIRST) / TURN)) - Math.min(1, Math.max(0, (t - (FIRST + SECOND - TURN)) / TURN));
        for (const m of plates[i]) { m.visible = u.uShown.value > 0.03; if (m.material !== faces[i]) (m.material as MeshStandardMaterial).opacity = u.uShown.value; }
        rims[i].emissiveIntensity = Math.max(0, u.uOn.value - 0.08) * (1.7 + 0.5 * u.uHover.value); });
      if (!group.visible) return;

      // The phase between the two contacts runs by itself, or follows the pointer from left to right. The dots on the plate show its energy, and the wave in the wire beats with it.
      const phase = hand ? (hand.x * 0.5 + 0.5) * 2 * Math.PI : Math.PI + Math.PI * 0.92 * Math.sin(time * 0.55), u0 = faces[0].uniforms; u0.uPhase.value = u0.uPhase.value < 0 ? phase : u0.uPhase.value + (phase - u0.uPhase.value) * soft(4);
      // The mass before the galaxies drifts, or stands where the pointer is on the plate.
      if (on === 2) { const l = at[1], m = faces[1].uniforms.uMass.value as Vector2; if (hand) { p0.set(l.x, l.top - l.h, DEEP / 2).project(cam.lens); p1.set(l.x + l.w, l.top, DEEP / 2).project(cam.lens); } const x = hand ? Math.min(1.45, Math.max(0.15, ((hand.x - p0.x) / (p1.x - p0.x)) * 1.6)) : 0.86 + 0.42 * Math.sin(time * 0.31), y = hand ? Math.min(0.88, Math.max(0.12, (hand.y - p0.y) / (p1.y - p0.y))) : 0.50 + 0.20 * Math.sin(time * 0.47 + 1); m.x += (x - m.x) * soft(3); m.y += (y - m.y) * soft(3); }
      const dark = S < when(4, 1.46);
      // A state of higher energy beats faster. The beat is added up, so that a hand that moves changes its pace and never its place.
      beat = on === 1 ? beat + dt * (0.45 + 1.15 * Math.abs(Math.cos(u0.uPhase.value / 2))) : 0;
      for (const [it, i] of [[chip, 1], [web, 2], [stack, 4]] as const) { const here = on === i && dark; it.on += (+here - it.on) * soft(here ? 2.4 : 10); it.all.visible = it.on > 0.02; if (!it.all.visible) continue; it.all.scale.set(1, Math.max(0.001, Math.min(1, it.on * 1.03)), 1); it.thing.update(i === 1 ? beat : time, i === 4 ? 0.62 : it.on); }

      const i = Math.max(0, reached - 1), l = at[i], u = faces[i].uniforms, lit: Lit | null = reached ? { x: l.x, w: l.w, top: l.top, h: l.h, z: DEEP / 2, map: u.uMap.value, other: u.uOther.value, crop: u.uCrop.value, flip: u.uFlip.value, mix: u.uMix.value } : null;
      night.update(dt, time, lit, !!reached && f.him.pos.y > 0.9 && dark, Math.max(0, u.uOn.value - 0.03) * (i === 3 ? 0.88 : 1), +(on === 3), f.stage.screen.height, f.plan.tall ? (words[i === 3 ? "medal" : `level-${i + 1}`]?.[1] ?? 0) / page.deep : null);
    },
  };
  return scene;
}

const V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// The film knows black, white and one cyan, so the pictures are printed in those. The case pages show them in their own colours.
const F = /* glsl */ `
uniform sampler2D uMap, uOther; uniform float uOn, uTime, uShape, uShown, uSoft, uMix, uPhase, uHover, uSky; uniform vec2 uMass; uniform vec2 uFlip; uniform vec4 uCrop; uniform vec3 uCyan; varying vec2 vUv;
${PRINT}
vec3 dice(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }
/** Galaxies behind a mass. What is seen in one place left from another, nearer to the mass or beyond it: the equation of a gravitational lens with a soft core. Far from the mass every galaxy is only a little stretched round it, and that little is what the project measured. */
vec3 sky(vec2 at) {
  vec2 d = at - uMass; float bend = 0.036 / (dot(d, d) + 0.007); vec2 from = at - d * bend, cell = from * 17.0, home = floor(cell); vec3 c = vec3(0.004, 0.010, 0.013); float px = fwidth(at.x) * 17.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 q = home + vec2(i, j); vec3 k = dice(q), l = dice(q + 71.0); if (k.z < 0.10) continue;
    float turn = l.x * 6.2831853, big = mix(0.065, 0.26, l.y * l.y * l.y); vec2 o = cell - q - 0.2 - 0.6 * k.xy; o = vec2(o.x * cos(turn) + o.y * sin(turn), (o.y * cos(turn) - o.x * sin(turn)) * 1.35);
    float r = length(o) / max(big, px * 0.8); c += mix(uCyan * 1.3, vec3(1.0), step(0.38, l.z)) * exp(-r * r * 1.3) * mix(0.35, 1.0, k.z);
  }
  // Where the mass is: nobody sees it, so it is only marked.
  float ring = abs(length(d) - 0.075), w = fwidth(at.x); return c + vec3(0.55, 0.70, 0.76) * (1.0 - smoothstep(w * 0.6, w * 1.7, ring)) * step(0.5, fract(atan(d.y, d.x) * 3.8197186));
}
void main() {
  vec3 c = uSky > 0.5 ? sky(vUv * vec2(uShape, 1.0)) : print_(texture2D(uMap, vUv).rgb, uFlip.x, uCyan);
  // The state itself, on the curve of a perfect contact: E = cos(phase / 2), and its twin below.
  if (uPhase >= 0.0) { float e = 215.0 * cos(uPhase * 0.5), x = 90.0 + uPhase / 6.2831853 * 850.0; vec2 p = vUv * vec2(1000.0, 625.0) - vec2(0.0, 312.5); float d = min(distance(p, vec2(x, e)), distance(p, vec2(x, -e))); c = mix(c, vec3(1.0), smoothstep(17.0, 14.0, d)); c += uCyan * exp(-d * d * 0.0011) * 0.9; }
  // A line of light goes over the plate, and behind it is the other picture.
  if (uMix > 0.0) { float edge = uMix * 1.10 - 0.05, over = smoothstep(0.004, -0.004, vUv.x - edge); c = mix(c, print_(texture2D(uOther, (vUv - 0.5) * uCrop.zw + 0.5).rgb, uFlip.y, uCyan), over); c += vec3(0.75, 0.95, 1.0) * exp(-abs(vUv.x - edge) * 90.0) * step(uMix, 0.999); }
  float scan = smoothstep(0.06, 0.0, abs(vUv.y - fract(uTime * 0.11) * 1.3 + 0.15));
  c = c * uOn * uSoft * (1.0 + 0.12 * uHover) + uCyan * scan * 0.16 * uOn * (1.0 - uSky);
  vec2 b = min(vUv, 1.0 - vUv) * vec2(uShape, 1.0);
  c += uCyan * smoothstep(0.010, 0.0, min(b.x, b.y)) * (0.35 + uOn + uHover);
  gl_FragColor = vec4(c, uShown);
  #include <colorspace_fragment>
}`;
