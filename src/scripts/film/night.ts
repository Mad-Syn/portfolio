import { AddEquation, BoxGeometry, CustomBlending, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OneFactor, PlaneGeometry, ShaderMaterial, type Texture, Vector2, Vector3, Vector4, ZeroFactor } from "three";
import { CYAN } from "./world";

/** The front of a plate: where it stands, and what it shows. */
export interface Lit { x: number; w: number; top: number; h: number; z: number; map: Texture | null; other: Texture | null; crop: Vector4; flip: Vector2; mix: number }

/** Only light: it is added to what is there and never covers it. The large words lie behind the canvas, and they stay as white as they are. */
const light = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;
const rand = (i: number) => { const s = Math.sin(i * 91.73) * 43758.5453; return s - Math.floor(s); };

/** The pictures on the plates are printed in black, cyan and white. The floor needs the same print for what it mirrors. */
export const PRINT = /* glsl */ `
vec3 print_(vec3 t, float flip, vec3 cyan) {
  float l = dot(t, vec3(0.30, 0.59, 0.11)); l = smoothstep(0.02, 0.92, sqrt(l)); l = mix(l, pow(1.0 - l, 0.8), flip);
  return l < 0.5 ? mix(vec3(0.012, 0.020, 0.024), cyan * 0.95, l * 2.0) : mix(cyan * 0.95, vec3(1.0), l * 2.0 - 1.0);
}`;
/** Dark gradients show steps on a screen with 256 greys. A little noise, smaller than one step, hides them. */
const GRAIN = /* glsl */ `uniform vec2 uKeep;
float free_() { return 1.0 - smoothstep(uKeep.x - uKeep.y, uKeep.x, gl_FragCoord.y); }
float grain() { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }
// Whole numbers, not a sine: with a sine two neighbouring cells may disagree about the corner they share, and the air shows tiles.
float corner(ivec2 i) { uint n = uint(i.x) * 1597334673u ^ uint(i.y) * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; return float((n ^ (n >> 13)) & 65535u) / 65535.0; }
float noise(vec2 p) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(corner(i), corner(i + ivec2(1, 0)), f.x), mix(corner(i + ivec2(0, 1)), corner(i + ivec2(1, 1)), f.x), f.y); }`;

/** The ground under the plates in the dark: a floor that mirrors the one he stands on, and round UrbanPulse a city that lies on it. */
export class Night {
  readonly group = new Group();
  private readonly u = {
    uOn: { value: 0 }, uLit: { value: 0 }, uTime: { value: 0 }, uCyan: { value: CYAN }, uMap: { value: null as Texture | null }, uOther: { value: null as Texture | null }, uMix: { value: 0 }, uFlip: { value: new Vector2() }, uCrop: { value: new Vector4(1, 1, 1, 1) },
    /** Left, bottom, right, top of the plate, and how far in front its face is. */
    uPlate: { value: new Vector4() }, uFace: { value: 0 }, uFloor: { value: 0 }, uMiddle: { value: new Vector3() }, uCity: { value: 0 },
    /** On a tall screen the words stand above him. Where they end, in pixels of the picture from below, and how softly the light stops there. */ uKeep: { value: new Vector2(1e6, 1) },
  };
  private readonly floor: Mesh; private readonly city = new Group(); private placed = false;

  constructor(lite: boolean) {
    this.floor = new Mesh(new PlaneGeometry(46, 26).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: this.u, vertexShader: WORLD, fragmentShader: FLOOR, ...light })); this.floor.renderOrder = -2;
    this.build(lite); this.group.add(this.floor, this.city); this.group.traverse((o) => { o.frustumCulled = false; });
  }

  /** Surabaya at night, seen as what is lit in it: the windows, the lamps along the streets, and the traffic. The blocks themselves are only there to hide what stands behind them. */
  private build(lite: boolean) {
    const STEP = 1.16, X = lite ? 8 : 12, Z = lite ? 11 : 15, blocks: [number, number, number, number, number][] = [], m = new Matrix4();
    for (let i = -X; i <= X; i++) for (let j = 0; j < Z; j++) {
      const k = (i + 40) * 37 + j * 11, x = (i + 0.5) * STEP, z = -1.75 - j * STEP; if (rand(k) < 0.10) continue;
      const middle = Math.exp(-((x - 5.5) ** 2 + (z + 8.5) ** 2) * 0.022), tall = 0.28 + 0.75 * rand(k + 5) + 5.4 * middle * (0.25 + 0.75 * rand(k + 9));
      blocks.push([x, z, 0.58 + 0.2 * rand(k + 2), 0.58 + 0.2 * rand(k + 3), tall]);
    }
    const shape = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), seeds = new Float32Array(blocks.length), hide = new InstancedMesh(shape, new MeshBasicMaterial({ colorWrite: false }), blocks.length), glow = new InstancedMesh(shape.clone(), new ShaderMaterial({ uniforms: this.u, vertexShader: BLOCK_V, fragmentShader: BLOCK_F, ...light }), blocks.length);
    blocks.forEach(([x, z, w, d, h], i) => { m.makeScale(w, h, d).setPosition(x, 0, z); hide.setMatrixAt(i, m); glow.setMatrixAt(i, m.makeScale(w * 1.004, h * 1.002, d * 1.004).setPosition(x, 0, z)); seeds[i] = rand(i + 77); });
    glow.geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1)); glow.renderOrder = -1;
    // Cars run along the streets between the blocks, both ways, and out of the picture.
    const n = lite ? 90 : 200, cars = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: this.u, vertexShader: CAR_V, fragmentShader: CAR_F, ...light }), n), lane = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const along = i % 5 < 3, back = i % 2 ? 1 : -1, street = along ? -1.17 - Math.floor(rand(i + 5) ** 1.5 * Z) * STEP : (Math.floor(rand(i + 5) * (2 * X)) - X) * STEP; lane.set([+along, street + back * 0.10, rand(i + 50), back * (0.018 + 0.02 * rand(i + 90))], i * 4); cars.setMatrixAt(i, new Matrix4()); }
    cars.geometry.setAttribute("aLane", new InstancedBufferAttribute(lane, 4)); cars.renderOrder = -1;
    this.city.add(hide, glow, cars);
  }

  /** `lit` is the plate that shines and `bright` how much, `on` whether the dark is there at all, `city` whether he stands over the city, `words` where they end on a tall screen, as a share of its height. */
  update(dt: number, time: number, lit: Lit | null, on: boolean, bright: number, city: number, height: number, words: number | null) {
    const { u, group } = this, soft = (r: number) => 1 - Math.exp(-dt * r);
    u.uOn.value += (+on - u.uOn.value) * soft(on ? 2.4 : 7); group.visible = u.uOn.value > 0.004;
    if (!group.visible) { this.placed = false; return; }
    u.uTime.value = time; u.uLit.value = bright; u.uCity.value += (city - u.uCity.value) * soft(city ? 1.8 : 6);
    { const k = u.uKeep.value, to = words === null ? 1e6 : (1 - words) * height; k.x = k.x > 1e5 || to > 1e5 ? to : k.x + (to - k.x) * soft(6); k.y = height * 0.11; }
    if (lit) {
      const f = this.placed ? soft(4.5) : 1, x = lit.x + lit.w / 2, low = lit.top - 0.05 - lit.h; this.placed = true;
      u.uMap.value = lit.map; u.uOther.value = lit.other ?? lit.map; u.uMix.value = lit.mix; u.uFlip.value.copy(lit.flip); u.uCrop.value.copy(lit.crop); u.uPlate.value.set(lit.x + 0.05, low, lit.x + lit.w - 0.05, lit.top - 0.05); u.uFace.value = lit.z;
      u.uFloor.value += (low - u.uFloor.value) * f; u.uMiddle.value.x += (x - u.uMiddle.value.x) * f; u.uMiddle.value.y += (lit.top - 1.1 - u.uMiddle.value.y) * f;
    }
    const { x } = u.uMiddle.value, ground = u.uFloor.value;
    this.floor.position.set(x, ground, -4); this.city.position.set(x - 2.6, ground, 0); this.city.visible = u.uCity.value > 0.01;
  }
}

const WORLD = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** The way of sight is thrown back by the floor. Where it then meets the face of the plate, the plate is seen; the farther away, the softer. */
const FLOOR = /* glsl */ `
uniform sampler2D uMap, uOther; uniform float uOn, uLit, uTime, uMix, uFace, uFloor, uCity; uniform vec2 uFlip; uniform vec4 uPlate, uCrop; uniform vec3 uCyan, uMiddle; varying vec3 vW;
${PRINT}${GRAIN}
vec3 seen(vec2 at, float blur) {
  vec2 a = (at - 0.5) * uCrop.xy + 0.5, b = (at - 0.5) * uCrop.zw + 0.5; vec3 one = print_(textureLod(uMap, a, blur).rgb, uFlip.x, uCyan);
  return uMix < 0.01 ? one : mix(one, print_(textureLod(uOther, b, blur).rgb, uFlip.y, uCyan), uMix);
}
void main() {
  vec3 to = normalize(vW - cameraPosition), n = normalize(vec3((noise(vW.xz * 2.3) - 0.5) * 0.030, 1.0, (noise(vW.xz * 2.3 + 40.0) - 0.5) * 0.030)), back = reflect(to, n), c = vec3(0.0);
  vec2 size = uPlate.zw - uPlate.xy; float ahead = vW.z - uFace;
  if (ahead > 0.0 && back.z < -0.001) {
    float t = ahead / -back.z; vec2 hit = vW.xy + back.xy * t, at = (hit - uPlate.xy) / size; float up = max(0.0, hit.y - uFloor), soft = 0.012 + 0.030 * up;
    vec2 in_ = smoothstep(vec2(-soft), vec2(soft), at) * smoothstep(vec2(-soft), vec2(soft), 1.0 - at);
    c += seen(clamp(at, 0.0, 1.0), 1.6 + up * 1.5) * in_.x * in_.y * exp(-up * 0.75) * 0.34;
  }
  // The streets of the city are a little lighter than what lies between them.
  if (uCity > 0.01) { float mist = exp(-max(0.0, -vW.z) * 0.10); c += uCyan * uCity * 0.032 * mist * smoothstep(-9.0, 1.0, vW.x - uMiddle.x); }
  c *= max(uLit, 0.25 * uCity) * uOn * smoothstep(23.0, 9.0, abs(vW.x - uMiddle.x));
  gl_FragColor = vec4(c * free_(), 0.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb = max(vec3(0.0), gl_FragColor.rgb + grain() * step(0.004, gl_FragColor.g));
}`;
const BLOCK_V = /* glsl */ `
attribute float aSeed; uniform float uCity; varying vec3 vP, vN, vW; varying float vSeed; varying vec3 vSize;
void main() { vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vP = position * vSize; vN = normal; vSeed = aSeed; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BLOCK_F = /* glsl */ `
uniform float uCity, uOn, uTime; uniform vec3 uCyan, uMiddle; varying vec3 vP, vN, vW, vSize; varying float vSeed;
${GRAIN}
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  float away = max(0.0, -vW.z), mist = exp(-away * 0.085), right = smoothstep(-8.0, -1.5, vW.x - uMiddle.x); vec3 c = uCyan * (vN.y > 0.5 ? 0.085 : vN.z > 0.5 ? 0.036 : 0.060);
  if (vN.y < 0.5) {
    vec2 q = vec2(vN.z > 0.5 ? vP.x + vSize.x * 0.5 : vP.z + vSize.z * 0.5, vP.y) / vec2(0.105, 0.135), cell = floor(q), f = fract(q); float w = fwidth(q.y) + fwidth(q.x);
    float in_ = smoothstep(0.18, 0.18 + w, f.x) * smoothstep(0.18, 0.18 + w, 1.0 - f.x) * smoothstep(0.24, 0.24 + w, f.y) * smoothstep(0.24, 0.24 + w, 1.0 - f.y), r = h1(vec3(cell, vSeed * 91.0));
    float lit = step(0.62, r) * (0.55 + 0.45 * sin(uTime * (0.10 + 0.25 * vSeed) + r * 90.0)) * step(0.10, vP.y);
    // Far away the windows are smaller than a pixel. There only their average is left.
    c += mix(uCyan * 0.9, vec3(0.70, 0.90, 0.96), step(0.86, r)) * mix(in_ * max(0.0, lit), 0.13, smoothstep(0.5, 1.3, w)) * 1.25;
  }
  // The city comes on from the front to the back.
  c *= mist * (0.10 + 0.90 * right) * uOn * smoothstep(0.0, 0.35, uCity * 1.35 - away * 0.055);
  gl_FragColor = vec4(c * free_(), 0.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb = max(vec3(0.0), gl_FragColor.rgb + grain() * step(0.004, gl_FragColor.g));
}`;
const CAR_V = /* glsl */ `
attribute vec4 aLane; uniform float uTime, uCity; varying vec2 vUv; varying float vA, vWay;
void main() {
  float s = (fract(aLane.z + uTime * aLane.w) - 0.5), w = aLane.x > 0.5 ? 30.0 : 19.0; vec3 p = position * vec3(0.34, 1.0, 0.055); if (aLane.x < 0.5) p = p.zyx;
  vec3 at = aLane.x > 0.5 ? vec3(s * w, 0.03, aLane.y) : vec3(aLane.y, 0.03, s * w - 8.6); vUv = uv; vWay = sign(aLane.w); vec4 v = modelMatrix * vec4(p + at, 1.0);
  vA = smoothstep(0.5, 0.42, abs(s)) * exp(-max(0.0, -v.z) * 0.07) * uCity; gl_Position = projectionMatrix * viewMatrix * v;
}`;
const CAR_F = `${GRAIN}
uniform vec3 uCyan; uniform float uOn; varying vec2 vUv; varying float vA, vWay; void main() { float u = vWay > 0.0 ? vUv.x : 1.0 - vUv.x, a = 1.5 * pow(u, 1.8) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.0, 0.3, 1.0 - vUv.y); gl_FragColor = vec4(mix(uCyan * 1.1, vec3(0.9, 1.0, 1.0), pow(u, 9.0)) * a * vA * uOn * free_(), 0.0);
  #include <colorspace_fragment>
}`;
