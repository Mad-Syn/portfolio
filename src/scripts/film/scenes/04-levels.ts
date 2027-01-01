import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, type Texture, Vector2, Vector3 } from "three";
import { type Actor, RIGHT } from "../Actor";
import { at as when } from "../pace";
import { page } from "../Timeline";
import { canvasTexture, CYAN, type Film, find, picture, type Scene, shade, shadows } from "../world";

const DEEP = 1.5;
/** The box of the medal: how far behind him its lid turns, how deep the box is, and how far the open lid leans back (see scripts/build_sets.py). */
const BACK = -2.75, BOX = 3.9, LEAN = -0.21;
/** The plates in the order he reaches them: his research at BRIN, weak lensing, UrbanPulse, and the day of PIMNAS 37 as the podium. The first is drawn here, the second in the shader. */
const COVERS = [null, null, "media/urbanpulse/overview-800.webp", "media/moments/pimnas-37.webp"] as const;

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

/** Levels in the dark, like the ones in an energy diagram. The one he stands on glows and shows its project. */
export function levels(f: Film): Scene {
  const group = new Group(), { levels: at, wall, thick } = f.plan, faces: ShaderMaterial[] = [], rims: MeshStandardMaterial[] = [], plates: Mesh[][] = [];
  const chest = new Group(), hinge = new Group();
  /** The highest level he has stood on: what lies below it steps back into the dark, so the words stand free. */
  let reached = 0;
  at.forEach((l, i) => {
    const h = l.h, rim = new MeshStandardMaterial({ color: "#06080a", roughness: 0.95, envMapIntensity: 0.4, transparent: true, emissive: CYAN, emissiveIntensity: 0 });
    const slab = new Mesh(new BoxGeometry(l.w, h, DEEP), new MeshStandardMaterial({ color: "#090c0e", roughness: 0.9, envMapIntensity: 0.5, transparent: true }));
    slab.position.set(l.x + l.w / 2, l.top - h / 2 - 0.05, 0); slab.receiveShadow = true;
    const top = new Mesh(new BoxGeometry(l.w + 0.03, 0.05, DEEP + 0.03), rim);
    top.position.set(l.x + l.w / 2, l.top - 0.025, 0); top.receiveShadow = true;
    const face = new ShaderMaterial({ uniforms: { uMap: { value: null as Texture | null }, uOn: { value: 0 }, uCyan: { value: CYAN }, uTime: { value: 0 }, uShape: { value: l.w / h }, uFlip: { value: +(i === 2) }, uSky: { value: +(i === 1) }, uMass: { value: new Vector2(0.95, 0.52) }, uShown: { value: 1 }, uSoft: { value: i === 3 ? 0.84 : 1 } }, transparent: true, vertexShader: V, fragmentShader: F });
    const plate = new Mesh(new PlaneGeometry(l.w - 0.1, h - 0.1), face);
    plate.position.set(l.x + l.w / 2, l.top - h / 2 - 0.05, DEEP / 2 + 0.004);
    // The last one is no plate: he stands on the box of the medal, and the picture of his team is inside its lid.
    if (i === 3) { chest.position.set(l.x + l.w / 2, l.top, 0); plate.geometry = new PlaneGeometry(5.92, 3.32); plate.position.set(0, (BOX - 0.02) / 2, -0.118); hinge.position.z = BACK; hinge.add(plate); chest.add(hinge); group.add(chest); faces.push(face); rims.push(rim); plates.push([plate]); return; }
    group.add(slab, top, plate); faces.push(face); rims.push(rim); plates.push([slab, top, plate]);
  });
  COVERS.forEach((c, i) => { if (c) void picture(c).then((t) => { faces[i].uniforms.uMap.value = t; }); else if (!i) faces[i].uniforms.uMap.value = andreev(); });
  const mass = faces[1].uniforms.uMass.value as Vector2, low = new Vector3(), high = new Vector3();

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
  return {
    group,
    props(_f, props) { const box = find(props, "MedalBox"), lid = find(props, "MedalLid"); for (const o of [box, lid]) { shade(o, "models/medal-shade.webp"); shadows(o); } chest.add(box); hinge.add(lid); },
    beats: [
      leap(0, when("barrier", 2.52)), leap(1, when("levels", 1)), leap(2, when("levels", 2.28)),
    ],
    update({ fx, S, cam }, dt, time) {
      group.visible = S > when("barrier", 2.45) && S < when("ring", 0.55); chest.visible = S > when("levels", 2.9);
      const e = fx.get("chest"), o = e * e * (3 - 2 * e); hinge.rotation.x = Math.PI / 2 * (1 - o) + LEAN * o;
      const on = fx.get("level");
      if (on) reached = on;
      const back = reached;
      // The mass before the galaxies drifts, or stands where the pointer is on the plate.
      if (on === 2) {
        const l = at[1], p = page.pointer, hand = performance.now() - p.moved < 6000; let x = 0.86 + 0.42 * Math.sin(time * 0.31), y = 0.50 + 0.20 * Math.sin(time * 0.47 + 1);
        if (hand) { low.set(l.x, l.top - l.h, DEEP / 2).project(cam.lens); high.set(l.x + l.w, l.top, DEEP / 2).project(cam.lens); x = Math.min(1.45, Math.max(0.15, ((p.x - low.x) / (high.x - low.x)) * 1.6)); y = Math.min(0.88, Math.max(0.12, (p.y - low.y) / (high.y - low.y))); }
        const soft = 1 - Math.exp(-dt * 3); mass.x += (x - mass.x) * soft; mass.y += (y - mass.y) * soft;
      }
      faces.forEach((m, i) => { const u = m.uniforms, want = on === i + 1 ? 1 : 0.03; u.uOn.value += (want - u.uOn.value) * (1 - Math.exp(-dt * 6)); u.uTime.value = time;
        u.uShown.value += (+(i >= back - 1) - u.uShown.value) * (1 - Math.exp(-dt * 6));
        for (const m of plates[i]) { m.visible = u.uShown.value > 0.03; if (m.material !== faces[i]) (m.material as MeshStandardMaterial).opacity = u.uShown.value; }
        rims[i].emissiveIntensity = Math.max(0, u.uOn.value - 0.08) * 1.7; });
    },
  };
}

const V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// The film knows black, white and one cyan, so the pictures are printed in those. The case pages show them in their own colours.
const F = /* glsl */ `
uniform sampler2D uMap; uniform float uOn, uTime, uShape, uFlip, uShown, uSoft, uSky; uniform vec2 uMass; uniform vec3 uCyan; varying vec2 vUv;
vec3 dice(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }
/** Galaxies behind a mass. What is seen in one place left from another, nearer to the mass or beyond it: the equation of a gravitational lens with a soft core. Far from the mass every galaxy is only a little stretched round it, and that little is what the project measured. */
vec3 sky(vec2 at) {
  vec2 d = at - uMass; float bend = 0.036 / (dot(d, d) + 0.007), px = fwidth(at.x) * 17.0; vec2 cell = (at - d * bend) * 17.0, home = floor(cell); vec3 c = vec3(0.004, 0.010, 0.013);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 q = home + vec2(i, j); vec3 k = dice(q), l = dice(q + 71.0); if (k.z < 0.10) continue;
    float turn = l.x * 6.2831853, big = mix(0.065, 0.26, l.y * l.y * l.y); vec2 o = cell - q - 0.2 - 0.6 * k.xy; o = vec2(o.x * cos(turn) + o.y * sin(turn), (o.y * cos(turn) - o.x * sin(turn)) * 1.35);
    float r = length(o) / max(big, px * 0.8); c += mix(uCyan * 1.3, vec3(1.0), step(0.38, l.z)) * exp(-r * r * 1.3) * mix(0.35, 1.0, k.z);
  }
  // Where the mass is: nobody sees it, so it is only marked.
  float ring = abs(length(d) - 0.075), w = fwidth(at.x); return c + vec3(0.55, 0.70, 0.76) * (1.0 - smoothstep(w * 0.6, w * 1.7, ring)) * step(0.5, fract(atan(d.y, d.x) * 3.8197186));
}
void main() {
  vec3 t = texture2D(uMap, vUv).rgb;
  float l = dot(t, vec3(0.30, 0.59, 0.11)); l = smoothstep(0.02, 0.92, sqrt(l)); l = mix(l, pow(1.0 - l, 0.8), uFlip);
  vec3 c = l < 0.5 ? mix(vec3(0.012, 0.020, 0.024), uCyan * 0.95, l * 2.0) : mix(uCyan * 0.95, vec3(1.0), l * 2.0 - 1.0);
  if (uSky > 0.5) c = sky(vUv * vec2(uShape, 1.0));
  float scan = smoothstep(0.06, 0.0, abs(vUv.y - fract(uTime * 0.11) * 1.3 + 0.15));
  c = c * uOn * uSoft + uCyan * scan * 0.16 * uOn;
  vec2 b = min(vUv, 1.0 - vUv) * vec2(uShape, 1.0);
  c += uCyan * smoothstep(0.010, 0.0, min(b.x, b.y)) * (0.35 + uOn);
  gl_FragColor = vec4(c, uShown);
  #include <colorspace_fragment>
}`;
