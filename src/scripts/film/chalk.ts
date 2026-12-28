import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial } from "three";

type Point = readonly [number, number];
type Stroke = readonly Point[];
/** His handwriting: one glyph is a few strokes of the chalk, in the order in which a hand makes them. A capital is one high. */
const GLYPHS: Record<string, [width: number, ...strokes: Stroke[]]> = {
  L: [0.56, [[0.05, 1], [0.03, 0]], [[0.03, 0], [0.52, 0.02]]], K: [0.64, [[0.06, 1], [0.05, 0]], [[0.56, 1], [0.08, 0.46]], [[0.2, 0.56], [0.6, 0]]], V: [0.62, [[0.02, 1], [0.3, 0]], [[0.3, 0], [0.6, 1]]],
  T: [0.62, [[0, 0.98], [0.62, 1]], [[0.31, 0.99], [0.29, 0]]], I: [0.4, [[0.02, 1], [0.36, 1]], [[0.19, 1], [0.18, 0]], [[0, 0], [0.37, 0]]],
  "=": [0.52, [[0.02, 0.58], [0.48, 0.6]], [[0.02, 0.32], [0.48, 0.34]]], "-": [0.5, [[0.02, 0.46], [0.46, 0.47]]], "+": [0.52, [[0.02, 0.46], [0.48, 0.47]], [[0.25, 0.72], [0.24, 0.2]]], "~": [0.54, [[0.02, 0.56], [0.14, 0.66], [0.28, 0.6], [0.4, 0.54], [0.5, 0.64]], [[0.02, 0.3], [0.14, 0.4], [0.28, 0.34], [0.4, 0.28], [0.5, 0.38]]],
  "(": [0.27, [[0.25, 1.1], [0.07, 0.74], [0.06, 0.26], [0.25, -0.12]]], ")": [0.28, [[0.03, 1.1], [0.21, 0.74], [0.22, 0.26], [0.03, -0.12]]], "/": [0.4, [[0.38, 1.05], [0.02, -0.08]]],
  m: [0.8, [[0.04, 0.6], [0.05, 0]], [[0.05, 0.4], [0.2, 0.62], [0.36, 0.5], [0.37, 0]], [[0.37, 0.4], [0.54, 0.62], [0.7, 0.5], [0.72, 0]]], g: [0.54, [[0.46, 0.5], [0.28, 0.64], [0.06, 0.44], [0.1, 0.1], [0.3, 0.04], [0.46, 0.28]], [[0.47, 0.62], [0.47, -0.1], [0.36, -0.36], [0.1, -0.3]]], d: [0.54, [[0.44, 0.46], [0.26, 0.62], [0.05, 0.4], [0.08, 0.08], [0.28, 0], [0.45, 0.22]], [[0.46, 1.05], [0.46, 0]]],
  c: [0.46, [[0.42, 0.5], [0.28, 0.62], [0.07, 0.44], [0.07, 0.14], [0.26, 0], [0.43, 0.12]]], o: [0.5, [[0.26, 0.62], [0.06, 0.42], [0.08, 0.1], [0.27, 0], [0.45, 0.2], [0.42, 0.5], [0.26, 0.62]]], s: [0.42, [[0.36, 0.52], [0.2, 0.63], [0.06, 0.48], [0.2, 0.33], [0.35, 0.17], [0.2, 0], [0.03, 0.1]]],
  "θ": [0.52, [[0.26, 1], [0.07, 0.72], [0.06, 0.28], [0.25, 0], [0.44, 0.28], [0.45, 0.72], [0.26, 1]], [[0.08, 0.5], [0.44, 0.52]]], "ℓ": [0.44, [[0.04, 0.2], [0.26, 0.55], [0.34, 0.92], [0.22, 1.02], [0.13, 0.75], [0.14, 0.2], [0.26, 0], [0.42, 0.16]]], "Δ": [0.72, [[0.34, 1], [0.02, 0]], [[0.34, 1], [0.68, 0]], [[0.02, 0], [0.68, 0.01]]], "π": [0.64, [[0.02, 0.52], [0.14, 0.62], [0.6, 0.6]], [[0.22, 0.6], [0.16, 0.02]], [[0.44, 0.6], [0.44, 0.16], [0.56, 0.02]]],
  "1": [0.32, [[0.04, 0.78], [0.2, 1]], [[0.2, 1], [0.2, 0]]], "2": [0.52, [[0.05, 0.78], [0.2, 1], [0.42, 0.86], [0.36, 0.5], [0.04, 0.02]], [[0.04, 0.02], [0.48, 0.04]]], " ": [0.24],
};

/** Collects strokes and turns them into one ribbon that can be drawn up to any point of the writing. */
export class Chalk {
  private strokes: { points: Point[]; at: number; wide: number }[] = [];
  private far = 0;

  line(points: Stroke, wide = 0.0135) {
    // More than two points are a curve that passes through all of them.
    const out: Point[] = [];
    if (points.length < 3) out.push(...points);
    else for (let i = 0; i < points.length - 1; i++) { const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]; for (let k = 0; k < 5; k++) { const t = k / 5, w = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); out.push([w(0), w(1)]); } if (i === points.length - 2) out.push(c); }
    this.strokes.push({ points: out, at: this.far, wide });
    for (let i = 1; i < out.length; i++) this.far += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
    this.far += 0.02;
    return this;
  }

  /** `^` lifts the next sign, `_` lowers it, `'` puts a dot over the one before, `h` is one half. Returns where the line ends. */
  write(text: string, x: number, y: number, size: number, wide = 0.0135) {
    const put = (sign: string, px: number, py: number, s: number) => { const [w, ...lines] = GLYPHS[sign]; for (const l of lines) this.line(l.map(([a, b]) => [px + a * s, py + b * s] as const), wide); return w * s; };
    let last = 0, under = -1;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === "^" || c === "_") { const high = c === "^", s = size * 0.5, from = high && under >= 0 ? under : x, w = put(text[++i], from, y + (high ? 0.66 : -0.24) * size, s); under = high ? -1 : x; x = Math.max(x, from + w + size * 0.05); continue; }
      under = -1;
      if (c === "'") { const m = last + size * 0.27, r = size * 0.02; this.line([[m - r, y + size * 1.2], [m + r, y + size * 1.2]], wide * 1.7); continue; }
      if (c === "h") { put("1", x + size * 0.06, y + size * 0.56, size * 0.46); this.line([[x, y + size * 0.47], [x + size * 0.34, y + size * 0.48]], wide); put("2", x + size * 0.04, y - size * 0.1, size * 0.46); x += size * 0.46; continue; }
      last = x; x += put(c, x, y, size) + size * 0.1;
    }
    return x;
  }

  /** How many metres the chalk has travelled. */
  get length() { return this.far; }

  mesh(color: string) {
    const pos: number[] = [], own: number[] = [], index: number[] = [];
    for (const { points: p, at, wide } of this.strokes) {
      let far = at;
      p.forEach(([x, y], i) => {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, n = pos.length / 3;
        if (i) far += Math.hypot(x - p[i - 1][0], y - p[i - 1][1]);
        for (const s of [-1, 1]) { pos.push(x + nx * s * wide / 2, y + ny * s * wide / 2, 0); own.push(far / this.far, s); }
        if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      });
    }
    const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)).setAttribute("aOwn", new BufferAttribute(new Float32Array(own), 2)).setIndex(index);
    return new Mesh(g, chalkMaterial(color));
  }
}

/** Dry chalk: grain inside the line and a crumbling edge. `uDrawn` is the share that has been written. */
export const chalkMaterial = (color: string) => new ShaderMaterial({
  uniforms: { uDrawn: { value: 1 }, uColor: { value: new Color(color) } }, transparent: true, depthWrite: false, side: DoubleSide,
  vertexShader: "attribute vec2 aOwn; varying vec2 vOwn, vAt; void main() { vOwn = aOwn; vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform float uDrawn; uniform vec3 uColor; varying vec2 vOwn, vAt;
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  if (vOwn.x > uDrawn) discard;
  float g = 0.5 * grain(vAt * 320.0) + 0.5 * grain(vAt * 130.0), a = (1.0 - smoothstep(0.45, 1.0, abs(vOwn.y) + g * 0.35)) * (0.72 + 0.28 * g);
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`,
});
