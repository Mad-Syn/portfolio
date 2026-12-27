import { Color, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, ShaderMaterial, Vector3 } from "three";

/** Distance between neighbours in the honeycomb, in the film's metres. Close enough together to run on. */
const D = 0.42, ROW = D * Math.sqrt(3) / 2;

/** Which atoms spell the name: the word is painted once and every atom looks up its own pixel. */
function letters(rows: { text: string; x: number; z: number; w: number; h: number }[]) {
  const S = 24, c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!;
  const maps = rows.map((r) => {
    c.width = Math.ceil(r.w * S); c.height = Math.ceil(r.h * S);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    // Heavy and wide apart: a stroke has to be at least two atoms across.
    g.font = `800 100px "Plus Jakarta Sans Variable", sans-serif`;
    const m = g.measureText("H"), size = (c.height / (m.actualBoundingBoxAscent || 72)) * 100;
    g.font = `800 ${size}px "Plus Jakarta Sans Variable", sans-serif`;
    const cell = c.width / r.text.length;
    [...r.text].forEach((ch, i) => {
      const w = g.measureText(ch).width, room = cell * 0.86;
      g.save(); g.translate(cell * (i + 0.5), c.height); g.scale(Math.min(1.12, room / w), 1); g.fillText(ch, 0, 0); g.restore();
    });
    return { r, w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  });
  return (x: number, z: number) => maps.some(({ r, w, h, data }) => {
    const u = Math.floor((x - r.x) * S), v = Math.floor((z - r.z) * S);
    return u >= 0 && v >= 0 && u < w && v < h && data[(v * w + u) * 4 + 3] > 110;
  });
}

export interface LatticePlan { from: number; to: number; half: number; name: { text: string; x: number; z: number; w: number; h: number }[]; seat: Vector3; wall: number; thick: number }

/**
 * The sheet he runs on: molybdenum and sulfur in a honeycomb, each atom a ball drawn on two triangles. It answers him: a wave from his
 * landing, a dent under his feet, light where he has been.
 */
export class Lattice {
  readonly mesh: Mesh;
  readonly u = {
    uTime: { value: 0 }, uDark: { value: 0 }, uActor: { value: new Vector3(0, 0, 0) }, uWeight: { value: 0 }, uWave: { value: 99 }, uOrigin: { value: new Vector3() }, uTrail: { value: -99 }, uRun: { value: 0 }, uOver: { value: 0 }, uSize: { value: 1 },
    uCyan: { value: new Color("#1f9ab8") }, uKey: { value: new Vector3(0.45, 0.8, 0.4).normalize() },
  };
  readonly count: number;

  constructor(p: LatticePlan) {
    const pos: number[] = [], info: number[] = [], inName = letters(p.name);
    const rand = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const put = (x: number, y: number, z: number, kind: number, size: number, glyph: number) => { pos.push(x, y, z, size); info.push(kind, glyph, rand(x, z), 0); };
    for (let j = 0, z = -p.half; z <= p.half; j++, z = -p.half + j * ROW) {
      const shift = (j % 2) * D * 1.5;
      for (let x = p.from + shift; x < p.to; x += D * 3) {
        for (const [dx, kind] of [[0, 1], [D, 0]] as const) {
          const X = x + dx, r = rand(X * 1.7, z * 2.3);
          // Frayed edges: the sheet thins out instead of ending on a line.
          const edge = Math.min(p.half - Math.abs(z), X - p.from, p.to - X), keep = Math.min(1, edge / 2.4 + 0.25);
          if (r > keep) continue;
          // Between the walls the crystal is in its other phase: the sulfur sits higher, the ground turns dense.
          const phase = X > p.wall && X < p.wall + p.thick;
          put(X, kind ? -0.255 : -0.235 - 0.03 * +!phase, z, kind, (kind ? 0.250 : 0.232) * (0.55 + 0.45 * keep), +inName(X, z));
        }
      }
    }
    // The flake he sits on: a small triangle of a second layer, the way MoS2 islands really grow.
    for (let j = 0; j < 7; j++) for (let i = 0; i <= 12 - j * 2; i++) {
      const x = p.seat.x + (i - 6 + j) * D * 0.866, z = p.seat.z - 0.22 - j * D * 0.78;
      put(x, p.seat.y - 0.24, z, (i + j) % 2, 0.245, 0);
      if (j === 0 || i === 0 || i === 12 - j * 2) put(x, p.seat.y - 0.50, z, (i + j + 1) % 2, 0.235, 0);
    }
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("aAtom", new InstancedBufferAttribute(new Float32Array(pos), 4));
    g.setAttribute("aInfo", new InstancedBufferAttribute(new Float32Array(info), 4));
    this.count = g.instanceCount = pos.length / 4;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, alphaToCoverage: true }));
    this.mesh.frustumCulled = false;
  }
}

const VERT = /* glsl */ `
attribute vec4 aAtom, aInfo;
uniform float uTime, uWeight, uWave, uTrail, uRun, uOver, uSize; uniform vec3 uActor, uOrigin;
varying vec2 vUv; varying vec4 vInfo; varying vec3 vMid; varying float vLit, vR, vStep;
void main() {
  // Once he has left the sheet it goes atom by atom, and the words of the first level stand free.
  vec3 c = aAtom.xyz; float R = aAtom.w * smoothstep(0.0, 0.45, uSize * 1.45 - aInfo.z);
  float d = distance(c.xz, uActor.xz), r = distance(c.xz, uOrigin.xz);
  // Landing: one ring runs outwards and dies.
  float w = r - uWave * 8.5;
  c.y += 0.62 * exp(-w * w * 0.55) * exp(-r * 0.055) * smoothstep(0.0, 0.12, uWave) * step(uWave, 9.0);
  // Its own slow breath, still where he stands.
  float calm = smoothstep(1.2, 4.5, d);
  c.y += calm * (0.075 * sin(uTime * 1.05 + c.x * 0.55 + c.z * 0.35) + 0.05 * sin(uTime * 0.8 - c.x * 0.32 + c.z * 0.8));
  c.y += uOver * calm * 0.30 * sin(uTime * 7.0 - d * 1.5) * exp(-d * 0.10);
  // Bends under his weight.
  c.y -= uWeight * 0.055 * exp(-d * d * 1.1);
  float name = aInfo.y * smoothstep(-0.2, 0.5, uTrail - c.x + (aInfo.z - 0.5) * 0.9);
  float behind = uActor.x - c.x;
  vStep = uRun * smoothstep(0.55, 0.18, abs(c.z - uActor.z)) * smoothstep(-0.25, 0.0, behind) * smoothstep(4.2, 0.2, behind);
  vLit = max(name, vStep);
  c.y += 0.12 * name * (0.75 + 0.25 * sin(uTime * 2.6 + c.x * 1.3)); R *= 1.0 + 0.10 * name;
  vUv = position.xy; vInfo = aInfo; vMid = c; vR = R;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  // Seen from an angle a ball is a little larger than its middle section, and it hides what lies behind that section.
  mv.xy += position.xy * R * 1.04;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uDark, uTime, uWeight; uniform vec3 uCyan, uKey, uActor;
varying vec2 vUv; varying vec4 vInfo; varying vec3 vMid; varying float vLit, vR, vStep;
void main() {
  float r2 = dot(vUv, vUv), soft = fwidth(r2) + 1e-4;
  if (r2 > 1.0 + soft) discard;
  vec3 n = vec3(vUv, sqrt(max(0.0, 1.0 - r2)));
  vec3 key = normalize((viewMatrix * vec4(uKey, 0.0)).xyz), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float light = max(0.0, dot(n, key)), sky = 0.5 + 0.5 * dot(n, up), rim = pow(1.0 - n.z, 3.0);
  float spec = pow(max(0.0, dot(reflect(-key, n), vec3(0.0, 0.0, 1.0))), 38.0);
  // Molybdenum darker, sulfur white. In the dark both sink, and only an edge of light is left.
  vec3 day = mix(vec3(0.93, 0.95, 0.96), vec3(0.52, 0.57, 0.60), vInfo.x), night = mix(vec3(0.075, 0.10, 0.115), vec3(0.030, 0.038, 0.045), vInfo.x);
  vec3 base = mix(day, night, uDark);
  vec3 c = base * (0.40 + 0.34 * sky + 0.46 * light) + spec * mix(0.22, 0.17, uDark) + rim * mix(vec3(0.0), uCyan * 0.55, uDark);
  vec3 lit = uCyan * (0.62 + 0.55 * light + 0.18 * sky) + spec * 0.5;
  c = mix(c, lit, vLit);
  c += uCyan * uDark * vLit * 0.10;
  // The dark under him.
  vec2 d = vMid.xz - uActor.xz - vec2(-0.10, -0.08);
  c *= 1.0 - 0.55 * uWeight * exp(-dot(d, d) * 5.5) * (1.0 - 0.6 * vStep);
  gl_FragColor = vec4(c, 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r2));
  #include <colorspace_fragment>
}`;
