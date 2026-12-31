import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, type Texture, Vector2 } from "three";
import { picture } from "./Sets";

/**
 * What passes between two scenes. Each of them covers the whole picture for a moment, and in that moment the set is changed: tiles that turn over, the ground he falls through, a mat that weaves itself, a ball that rolls by, a cloth, the lid of a box, the water of the pool.
 * `t` runs with the page from 0 to 1; between 0.42 and 0.58 nothing of the picture can be seen.
 */
export type Kind = "tiles" | "soil" | "weave" | "ball" | "cloth" | "lid" | "water";
/** Before scene 1 to 8. Nothing passes before the city: there the camera itself goes through the gate, looks down, and rises over it (see `Show`). */
export const ORDER: (Kind | null)[] = [null, "tiles", null, "soil", "weave", "ball", "cloth", "lid", "water", null, null];
/** In these he stays in front. */
export const IN_FRONT = new Set<Kind>(["tiles", "soil"]);
const FILES: Record<string, string> = { tileA: "wipes/bintang.webp", tileB: "wipes/kubus.webp", soil: "wipes/soil.webp", strip: "wipes/strip.webp", tileC: "wipes/sulur.webp", cloth: "wipes/cloth.webp", lid: "wipes/lid.webp" };
const NEEDS: Record<Kind, string[]> = { tiles: ["tileA", "tileB"], soil: ["soil"], weave: ["strip"], ball: ["tileC"], cloth: ["cloth"], lid: ["lid"], water: ["tileC"] };
const QUAD = "varying vec2 vP; uniform vec2 uSize; void main() { vP = position.xy * uSize; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }";
const OUT = "\n#include <colorspace_fragment>\n}";

export class Wipes {
  readonly scene = new Scene(); readonly lens = new OrthographicCamera(-1, 1, 1, -1, -5, 5); private made = new Map<Kind, Mesh>(); private maps = new Map<string, Promise<Texture>>(); private now: Kind | null = null;
  private map(key: string) { let m = this.maps.get(key); if (!m) this.maps.set(key, (m = picture(`media/nusantara/${FILES[key]}`).then((t) => { t.wrapS = t.wrapT = RepeatWrapping; t.needsUpdate = true; return t; }))); return m; }
  /** Fetches and builds one of them ahead of its time. */
  async ready(kind: Kind) {
    if (this.made.has(kind)) return; const t = await Promise.all(NEEDS[kind].map((k) => this.map(k))); if (this.made.has(kind)) return;
    const m = kind === "tiles" ? tiles(t[0], t[1]) : new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uSize: { value: new Vector2(2, 2) }, uT: { value: 0 }, uTime: { value: 0 }, uMap: { value: t[0] ?? null } }, vertexShader: QUAD, fragmentShader: HEAD + SHADERS[kind as keyof typeof SHADERS] + OUT }));
    m.frustumCulled = false; m.visible = false; this.scene.add(m); this.made.set(kind, m);
  }
  set(kind: Kind | null, t: number, aspect: number, time: number) {
    if (kind !== this.now) { for (const m of this.made.values()) m.visible = false; this.now = kind; }
    const m = kind && this.made.get(kind); if (!m || t <= 0 || t >= 1) { if (m) m.visible = false; return false; }
    m.visible = true; const u = (m.material as ShaderMaterial).uniforms; u.uSize.value.set(2 * aspect, 2); u.uT.value = t; u.uTime.value = time; return true;
  }
}

const HEAD = `varying vec2 vP; uniform vec2 uSize; uniform float uT, uTime; uniform sampler2D uMap;
float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); } float up() { return ease(uT / 0.42); } float down() { return ease((uT - 0.58) / 0.42); }
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); } vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
`;
const SHADERS = {
  // Tiles, sand, bricks and roots go by while he falls.
  soil: `void main() { float high = 3.9, y = mix(-1.0 - high * 0.5, 1.0 + high * 0.5, uT), v = (vP.y - y) / high + 0.5; if (v < 0.0 || v > 1.0) discard; gl_FragColor = vec4(texture2D(uMap, vec2(vP.x / max(4.6, uSize.x) + 0.5, v)).rgb, 1.0);`,
  // Strips slide in from every side, over and under one another, and out again.
  weave: `void main() { float w = 0.25; vec2 c = vP / w + 40.0, i = floor(c), f = fract(c) - 0.5; float hx = hash(i.x), hy = hash(i.y + 9.0), sx = mod(i.x, 2.0) < 1.0 ? 1.0 : -1.0, sy = mod(i.y, 2.0) < 1.0 ? 1.0 : -1.0; float in_ = uT / 0.42 * 1.5, out_ = (uT - 0.58) / 0.42 * 1.5; vec2 e = uSize * 0.5 + 0.2;
    float fv = mix(-e.y, e.y, ease(in_ - hx * 0.5)), bv = mix(-e.y, e.y, ease(out_ - hx * 0.5)), fh = mix(-e.x, e.x, ease(in_ - hy * 0.5)), bh = mix(-e.x, e.x, ease(out_ - hy * 0.5)); float yy = vP.y * sx, xx = vP.x * sy;
    bool vv = yy < fv && (uT < 0.58 || yy > bv), hh = xx < fh && (uT < 0.58 || xx > bh), V = vv && abs(f.x) < 0.47, H = hh && abs(f.y) < 0.47; if (!V && !H) { if (vv && hh) { gl_FragColor = vec4(lin(vec3(0.20, 0.13, 0.08)), 1.0);\n#include <colorspace_fragment>\nreturn; } discard; }
    bool top = V && (!H || mod(i.x + i.y, 2.0) < 1.0); vec2 q = top ? vec2(f.x + 0.5, vP.y * 0.42 + hx * 7.0) : vec2(f.y + 0.5, vP.x * 0.42 + hy * 7.0); float along = top ? f.y : f.x; bool both = V && H; vec3 t = texture2D(uMap, q).rgb * (top ? 1.0 : 0.90) * (0.88 + 0.24 * hash(top ? i.x + 3.0 : i.y + 5.0)); float lift = both ? 1.0 : 0.72 + 0.28 * smoothstep(0.5, 0.18, abs(along)); t *= lift * (0.80 + 0.20 * smoothstep(0.5, 0.36, abs(top ? f.x : f.y))); gl_FragColor = vec4(t, 1.0);`,
  // One of the blue atoms, close by. The tiles of the floor lie in its mirror.
  ball: `void main() { float far = length(uSize) * 0.5, R = far * 1.22, x = mix(-(uSize.x * 0.5 + R), uSize.x * 0.5 + R, uT); vec2 d = (vP - vec2(x, -0.10)) / R; float r = length(d), w = fwidth(r); if (r > 1.0 + w) discard; vec3 n = vec3(d, sqrt(max(0.0, 1.0 - r * r))), v = vec3(0.0, 0.0, 1.0), m = reflect(-v, n);
    vec3 wall = lin(vec3(0.95, 0.90, 0.81)), c; if (m.y < -0.02) { vec2 g = m.xz / -m.y * 1.15 + vec2(x * 0.8, 0.0); c = texture2D(uMap, g).rgb * smoothstep(-0.02, -0.16, m.y) + wall * 0.35 * (1.0 - smoothstep(-0.02, -0.16, m.y)); } else c = wall * (0.55 + 0.45 * smoothstep(0.0, 0.8, m.y)); float lamp = smoothstep(0.986, 0.989, dot(m, normalize(vec3(0.42, 0.72, 0.55)))); float edge = pow(1.0 - n.z, 4.0); c = c * mix(lin(vec3(0.13, 0.31, 0.51)), vec3(0.42), edge) + lamp * vec3(1.6, 1.5, 1.3); gl_FragColor = vec4(c, smoothstep(1.0 + w, 1.0 - w, r));`,
  // A printed cloth is drawn past, with the folds that has.
  cloth: `void main() { float wide = uSize.x * 1.75, x0 = mix(uSize.x * 0.5 + wide * 0.52, -uSize.x * 0.5 - wide * 0.52, uT), sway = 0.05 * sin(vP.y * 2.3 + uTime * 2.0) + 0.09 * vP.y * (uT - 0.5), u = (vP.x - x0 - sway) / wide + 0.5; float hem = 0.005 * sin(vP.y * 4.1 + uTime); if (u < hem || u > 1.0 - hem) { float s = max(u - 1.0, -u); if (s > 0.05) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.30 * (1.0 - s / 0.05));\n#include <colorspace_fragment>\nreturn; }
    float a = u * 46.0 + 1.1 * sin(vP.y * 0.9 + u * 9.0), fold = cos(a) + 0.35 * cos(a * 2.3 + 1.0), bend = 0.030 * sin(a); vec3 t = texture2D(uMap, vec2((u * wide + bend) * 0.62, vP.y * 0.62)).rgb; t *= 0.74 + 0.27 * fold * 0.8 + 0.10; gl_FragColor = vec4(t, 1.0);`,
  // The lid of the box comes down, and is lifted again.
  lid: `void main() { float y = uT < 0.5 ? mix(2.25, 0.0, up()) : mix(0.0, 2.25, down()), v = (vP.y - y) * 0.5 + 0.5; if (v < 0.0) { float s = -v; if (s > 0.14) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.45 * (1.0 - s / 0.14));\n#include <colorspace_fragment>\nreturn; } float asp = uSize.x * 0.5 / 1.6; gl_FragColor = vec4(texture2D(uMap, vec2(vP.x / 3.2 / max(1.0, asp) + 0.5, clamp(v, 0.0, 1.0))).rgb, 1.0);`,
  // The pool rises over the camera, and falls.
  water: `void main() { float l = uT < 0.5 ? mix(-1.25, 1.25, up()) : mix(1.25, -1.25, down()), wave = 0.035 * sin(vP.x * 3.1 + uTime * 2.6) + 0.018 * sin(vP.x * 7.7 - uTime * 3.4), d = l + wave - vP.y; if (d < 0.0) discard; vec2 q = vP * 1.1 + 0.05 * vec2(sin(vP.y * 9.0 + uTime * 1.7), cos(vP.x * 8.0 - uTime * 1.3)); float net = 0.0; for (float i = 1.0; i < 4.0; i++) { q += vec2(sin(q.y * 2.3 * i + uTime * 0.7), cos(q.x * 2.1 * i - uTime * 0.6)) * 0.35 / i; } net = pow(0.5 + 0.5 * sin(q.x * 5.0 + q.y * 3.0), 9.0);
    vec3 deep = lin(vec3(0.05, 0.33, 0.31)), top = lin(vec3(0.16, 0.60, 0.55)); vec3 c = mix(top, deep, smoothstep(0.0, 1.7, d)) + net * 0.10 * lin(vec3(0.75, 1.0, 0.9)); c = mix(c, texture2D(uMap, vP * 1.6 + 0.022 * vec2(sin(vP.y * 11.0 + uTime * 2.1), cos(vP.x * 9.0 - uTime * 1.6))).rgb * lin(vec3(0.30, 0.74, 0.70)), 0.30); c = mix(vec3(0.92), c, smoothstep(0.0, 0.022, d)); gl_FragColor = vec4(c, 0.985);`,
};

/** Cement tiles, one after the other from the lower left: each turns up, turns over to the floor of the next set, and turns away. */
function tiles(a: Texture, b: Texture) {
  const g = new InstancedBufferGeometry(), nx = 26, ny = 7, at = new Float32Array(nx * ny * 2); g.setIndex([0, 1, 2, 0, 2, 3]); const q = new PlaneGeometry(1, 1); g.setAttribute("position", q.getAttribute("position")); g.setIndex(q.getIndex());
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) at.set([i - (nx - 1) / 2, j - (ny - 1) / 2], (j * nx + i) * 2); g.setAttribute("aAt", new InstancedBufferAttribute(at, 2)); g.instanceCount = nx * ny;
  return new Mesh(g, new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { uSize: { value: new Vector2(2, 2) }, uT: { value: 0 }, uTime: { value: 0 }, uA: { value: a }, uB: { value: b } },
    vertexShader: `attribute vec2 aAt; uniform vec2 uSize; uniform float uT; varying vec2 vUv; varying float vTurn, vLit; float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
      void main() { float s = 0.30 * 2.0 / 2.0; vec2 c = aAt * s; float late = clamp((c.x / uSize.x + 0.5) * 0.7 + (c.y / uSize.y + 0.5) * 0.3, 0.0, 1.0); float in_ = ease((uT - late * 0.24) / 0.15), over = ease((uT - 0.42 - late * 0.06) / 0.10), out_ = ease((uT - 0.60 - late * 0.24) / 0.15), a = (1.0 - in_) * 1.5708 + over * 3.14159 + out_ * 1.5708; vTurn = over; vLit = cos(a); float x = position.x * s * cos(a), z = position.x * s * sin(a); vUv = position.xy + 0.5; if (over > 0.5) vUv.x = 1.0 - vUv.x; vec2 p = c + vec2(x, position.y * s) * (1.0 + z * 0.9); if (in_ <= 0.001 || out_ >= 0.999) p = vec2(9.0); gl_Position = vec4(p / (uSize * 0.5), 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D uA, uB; varying vec2 vUv; varying float vTurn, vLit; void main() { vec2 e = min(vUv, 1.0 - vUv); vec3 c = (vTurn > 0.5 ? texture2D(uB, vUv) : texture2D(uA, vUv)).rgb; float l = abs(vLit); c *= 0.55 + 0.45 * l; c = mix(c, vec3(0.10, 0.085, 0.07), smoothstep(0.012, 0.004, min(e.x, e.y))); gl_FragColor = vec4(c, 1.0);${OUT}` }));
}
