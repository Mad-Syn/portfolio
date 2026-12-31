import { Mesh, PlaneGeometry, type Scene, ShaderMaterial, type Texture, Vector2 } from "three";
import { clamp } from "../util";

const TIME = { rise: 1.15, stand: 0.5, part: 1.9 };
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/**
 * How one enters. Two batik cloths hang closed; the gunungan rises before them, as it does at the beginning of every shadow play, turns once and leaves,
 * and the cloths are drawn aside. While the first set is still on its way the gunungan stands there and sways.
 */
export class Opening {
  /** 0 while the cloths are shut, 1 when they are gone. */
  parted = 0; done = false; onpart: (() => void) | null = null;
  private t = 0; private open = 0; private go = false; private rush = 1; private readonly cloth: Mesh; private readonly kayon: Mesh; private readonly size = new Vector2(2, 2);
  constructor(private scene: Scene, cloth: Texture, kayon: Texture, private short: boolean) {
    const quad = (fragmentShader: string, map: Texture, order: number) => { const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uSize: { value: this.size }, uMap: { value: map }, uTime: { value: 0 }, uP: { value: 0 }, uTurn: { value: 0 }, uY: { value: -3 }, uHigh: { value: 1.62 } }, vertexShader: "varying vec2 vP; uniform vec2 uSize; void main() { vP = position.xy * uSize; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }", fragmentShader })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
    this.cloth = quad(CLOTH, cloth, 1); this.kayon = quad(KAYON, kayon, 2); if (short) this.t = TIME.rise;
    for (const e of ["wheel", "touchmove", "keydown", "pointerdown"] as const) addEventListener(e, this.skip, { passive: true });
  }
  ready() { this.go = true; }
  private skip = (e: Event) => { if (!(e.target as Element | null)?.closest?.("[data-sound-toggle]")) this.rush = 2.4; };
  update(dt: number, aspect: number, time: number) {
    if (this.done) return; this.t += dt * this.rush; const wait = TIME.rise + (this.short ? 0.2 : TIME.stand);
    if (this.go && this.t > wait) { if (!this.open) this.onpart?.(); this.open = Math.min(1, this.open + (dt * this.rush) / TIME.part); }
    this.parted = smooth((this.open - 0.16) / 0.84); this.size.set(2 * aspect, 2);
    const c = (this.cloth.material as ShaderMaterial).uniforms, k = (this.kayon.material as ShaderMaterial).uniforms, up = 1 - (1 - clamp(this.t / TIME.rise, 0, 1)) ** 3, away = smooth(this.open / 0.42);
    c.uTime.value = k.uTime.value = time; c.uP.value = this.parted; k.uHigh.value = Math.min(1.62, (2 * aspect * 0.86 * 1440) / 800);
    k.uY.value = -2.1 * (1 - up) - 0.02 + 0.10 * Math.sin(this.open * 9) * (1 - away) * +(this.open > 0) + 2.4 * away ** 2; k.uTurn.value = (1 - up) * 5.2 + 0.10 * Math.sin(time * 1.3) * (1 - away) + this.open * 9.4;
    if (this.open >= 1) this.end();
  }
  private end() { this.done = true; this.parted = 1; for (const e of ["wheel", "touchmove", "keydown", "pointerdown"] as const) removeEventListener(e, this.skip); for (const m of [this.cloth, this.kayon]) { this.scene.remove(m); m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }
}
const OUT = "\n#include <colorspace_fragment>\n}";
/** Cloth hangs in folds, and lies in more of them the farther it is drawn together. Its hem is a dark band with a line of gold. */
const CLOTH = `varying vec2 vP; uniform vec2 uSize; uniform sampler2D uMap; uniform float uTime, uP;
void main() { float half_ = uSize.x * 0.5, best = 0.0; vec4 c = vec4(0.0);
  for (float s = -1.0; s <= 1.0; s += 2.0) {
    float pull = uP * (half_ + 0.42), sway = 0.020 * sin(vP.y * 2.1 + uTime * 0.9 + s) + uP * (1.0 - uP) * (0.34 * (vP.y + 0.4) * 0.6 + 0.10 * sin(vP.y * 3.2 - uTime * 3.0)), d = s * vP.x - pull - sway + (s > 0.0 ? 0.052 : 0.026) * (1.0 - smoothstep(0.0, 0.2, uP));
    if (d < 0.0) { float k = 0.42 * exp(d * 13.0) * smoothstep(0.0, 0.05, uP); if (c.a < 1.0) c = vec4(vec3(0.0), max(c.a, k)); continue; }
    float tight = 1.0 + 1.5 * uP, x = d * tight, a = x * 17.0 + 0.9 * sin(vP.y * 0.8 + x * 2.0) + s, f = cos(a) + 0.42 * cos(a * 0.47 + 2.0) + 0.2 * cos(a * 2.1), deep = 0.10 + 0.16 * uP; vec2 uv = vec2(s * (x + 0.020 * sin(a)) * 0.56 + 0.13 * s, vP.y * 0.56 + 0.010 * sin(a));
    vec3 t = texture2D(uMap, uv).rgb; float hem = smoothstep(0.075, 0.068, d), gold = smoothstep(0.006, 0.003, abs(d - 0.052)); t = mix(t, vec3(0.030, 0.012, 0.010), hem); t = mix(t, vec3(0.62, 0.32, 0.055), gold); t *= 0.90 + deep * f + 0.10 * smoothstep(-1.0, 1.0, vP.y); t *= 1.0 - 0.45 * exp(-d * 30.0) * step(0.5, -s) * (1.0 - uP); c = vec4(t, 1.0);
  }
  if (c.a <= 0.003) discard; gl_FragColor = c;${OUT}`;
/** Leather that turns about its horn; behind it, on the cloth, its shadow. */
const KAYON = `varying vec2 vP; uniform sampler2D uMap; uniform float uTurn, uY, uHigh, uTime;
vec4 at(vec2 p, float c) { vec2 q = vec2(p.x / (uHigh * 800.0 / 1440.0 * c), p.y / uHigh) + 0.5; if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec4(0.0); return texture2D(uMap, q); }
void main() { float lean = 0.035 * sin(uTime * 1.1), c = cos(uTurn), a = max(abs(c), 0.02); vec2 p = vP - vec2(0.0, uY); p = vec2(p.x + p.y * lean, p.y); vec4 k = at(p, a); float s = 0.0; for (float i = 0.0; i < 5.0; i++) s += at(p - vec2(0.030 + 0.009 * i, -0.040 - 0.009 * i), a).a; s *= 0.085;
  vec2 h = vP - vec2(0.0, uY - uHigh * 0.5 - 0.30); float horn = step(abs(h.x + 0.006 * sin(h.y * 14.0)), 0.011) * step(abs(h.y), 0.32); vec3 t = k.rgb * (0.72 + 0.40 * abs(c)) * (c < 0.0 ? vec3(0.92, 0.80, 0.74) : vec3(1.0)); vec4 o = vec4(t, k.a); if (o.a < 0.5 && horn > 0.5) o = vec4(vec3(0.42, 0.24, 0.10) * (1.2 - 40.0 * abs(h.x)), 1.0); float al = o.a + s * (1.0 - o.a); if (al < 0.004) discard; gl_FragColor = vec4(o.rgb * o.a / al, al);${OUT}`;
