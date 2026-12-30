import { AddEquation, BufferAttribute, type Camera, Color, CustomBlending, GreaterDepth, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, Vector3, ZeroFactor } from "three";

/** Where its light comes from, and how many directions it is sorted for. */
const KEY = new Vector3(0.45, 0.8, 0.4).normalize(), UP = new Vector3(0, 1, 0), WAYS = 8, look = new Vector3();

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
    uCyan: { value: new Color("#1f9ab8") }, uKey: { value: KEY.clone() }, uUp: { value: UP.clone() }, uSoft: { value: 1 },
  };
  readonly count: number;
  readonly face: (camera: Camera) => void;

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
    const n = (this.count = g.instanceCount = pos.length / 4);
    /** The atoms from the nearest to the farthest, seen from one side. What is hidden then costs nothing, because the ball in front is there first. */
    const sorted = (way: number) => {
      const a = (way / WAYS) * 2 * Math.PI, x = Math.sin(a), z = Math.cos(a), far = Float32Array.from({ length: n }, (_, i) => pos[i * 4] * x + pos[i * 4 + 2] * z + pos[i * 4 + 1] * 0.5), order = Array.from({ length: n }, (_, i) => i).sort((i, j) => far[j] - far[i]);
      const at = new Float32Array(n * 4), what = new Float32Array(n * 4);
      order.forEach((from, to) => { for (let k = 0; k < 4; k++) { at[to * 4 + k] = pos[from * 4 + k]; what[to * 4 + k] = info[from * 4 + k]; } });
      return [new InstancedBufferAttribute(at, 4), new InstancedBufferAttribute(what, 4)] as const;
    };
    const ways: ReturnType<typeof sorted>[] = []; let way = 0;
    const turn = (to: number) => { way = to; const [atoms, what] = (ways[to] ??= sorted(to)); g.setAttribute("aAtom", atoms); g.setAttribute("aInfo", what); };
    turn(0);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, alphaToCoverage: true }));
    /** Called with the camera of every frame: the light as this camera sees it, and the order that suits it. */
    this.face = (camera) => {
      this.u.uKey.value.copy(KEY).transformDirection(camera.matrixWorldInverse); this.u.uUp.value.copy(UP).transformDirection(camera.matrixWorldInverse);
      camera.getWorldDirection(look); const a = (Math.atan2(-look.x, -look.z) / (2 * Math.PI)) * WAYS, off = Math.abs(((a - way + WAYS * 1.5) % WAYS) - WAYS / 2);
      if (off > 0.6 && Math.hypot(look.x, look.z) > 0.15) turn((Math.round(a) + WAYS) % WAYS);
    };
    this.mesh.frustumCulled = false;
    // The share of a pixel that the edge of a ball covers is told in alpha, and that number stays behind in the picture: every ball got a thin rim
    // through which the white page was seen. This sheet lies behind everything and makes each sample solid where something has been drawn.
    const seal = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      vertexShader: "void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }", fragmentShader: "void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }",
      depthFunc: GreaterDepth, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: ZeroFactor,
    }));
    seal.frustumCulled = false; seal.renderOrder = 0.5; this.mesh.add(seal); this.seal = seal;
  }
  /** Only needed while edges cover parts of a pixel. */
  readonly seal: Mesh;
}

const VERT = /* glsl */ `
attribute vec4 aAtom, aInfo;
uniform float uTime, uDark, uWeight, uWave, uTrail, uRun, uOver, uSize; uniform vec3 uActor, uOrigin;
varying vec2 vUv; flat varying vec3 vBase; flat varying vec2 vLit;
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
  float step_ = uRun * smoothstep(0.55, 0.18, abs(c.z - uActor.z)) * smoothstep(-0.25, 0.0, behind) * smoothstep(4.2, 0.2, behind);
  float lit = max(name, step_);
  c.y += 0.12 * name * (0.75 + 0.25 * sin(uTime * 2.6 + c.x * 1.3)); R *= 1.0 + 0.10 * name;
  vUv = position.xy;
  // Whatever is the same all over one ball is worked out here, once, and not again for every pixel of it.
  // Molybdenum darker, sulfur white. In the dark both sink, and only an edge of light is left.
  vec3 day = mix(vec3(0.93, 0.95, 0.96), vec3(0.52, 0.57, 0.60), aInfo.x), night = mix(vec3(0.075, 0.10, 0.115), vec3(0.030, 0.038, 0.045), aInfo.x);
  vBase = mix(day, night, uDark);
  // The dark under him.
  vec2 under = c.xz - uActor.xz - vec2(-0.10, -0.08);
  vLit = vec2(lit, 1.0 - 0.55 * uWeight * exp(-dot(under, under) * 5.5) * (1.0 - 0.6 * step_));
  vec4 mv = viewMatrix * vec4(c, 1.0);
  // Seen from an angle a ball is a little larger than its middle section, and it hides what lies behind that section.
  mv.xy += position.xy * R * 1.04;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uDark, uSoft; uniform vec3 uCyan, uKey, uUp;
varying vec2 vUv; flat varying vec3 vBase; flat varying vec2 vLit;
void main() {
  float r2 = dot(vUv, vUv), soft = fwidth(r2) + 1e-4;
  // Its edge covers a part of the samples, where there are any.
  if (r2 > 1.0 + soft * uSoft) discard;
  vec3 n = vec3(vUv, sqrt(max(0.0, 1.0 - r2)));
  // uKey and uUp already are as the camera sees them.
  float side = dot(n, uKey), light = max(0.0, side), sky = 0.5 + 0.5 * dot(n, uUp), rim = 1.0 - n.z;
  float spec = pow(max(0.0, 2.0 * side * n.z - uKey.z), 38.0);
  vec3 c = vBase * (0.40 + 0.34 * sky + 0.46 * light) + spec * mix(0.22, 0.17, uDark) + uCyan * (rim * rim * rim * 0.55 * uDark);
  vec3 lit = uCyan * (0.62 + 0.55 * light + 0.18 * sky + 0.10 * uDark) + spec * 0.5;
  c = mix(c, lit, vLit.x) * vLit.y;
  gl_FragColor = vec4(c, 1.0 - uSoft * smoothstep(1.0 - soft, 1.0 + soft, r2));
  #include <colorspace_fragment>
}`;
