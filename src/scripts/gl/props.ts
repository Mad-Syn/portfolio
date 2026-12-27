import { BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CustomBlending, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, SRGBColorSpace, TorusGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lerp, smooth } from "./kit";

const BONE = "#efeae0", GOLD = "#b8892f";

/** Three intersecting orbits and a nucleus, printed on the front of the mug. The wall of the mug is the lower four fifths of the picture;
 *  above it lie the coffee and a spare corner of plain glaze for the handle and the inside. */
function print() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = BONE; g.fillRect(0, 0, 1024, 512);
  g.save();
  g.translate(512, 512 - 208); g.scale(0.87, 1);
  g.strokeStyle = GOLD; g.lineWidth = 11;
  for (let i = 0; i < 3; i++) { g.save(); g.rotate((i * Math.PI) / 3 + Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 112, 42, 0, 0, 7); g.stroke(); g.restore(); }
  g.fillStyle = GOLD; g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fill();
  g.restore();
  const r = g.createRadialGradient(900, 51, 4, 900, 51, 48);
  r.addColorStop(0, "#2b160b"); r.addColorStop(0.72, "#3a2010"); r.addColorStop(0.9, "#8a5a30"); r.addColorStop(1, "#a87a48");
  g.fillStyle = r; g.fillRect(848, 0, 104, 102);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  return map;
}
/** Body, handle and espresso in one mesh: one material, one draw call. */
function mug() {
  const TALL = 0.250, wall = [[0, 0], [0.086, 0], [0.105, 0.012], [0.115, 0.045], [0.120, 0.238]], inside = [[0.1185, 0.246], [0.113, TALL], [0.107, 0.244], [0.103, 0.195]];
  const body = new LatheGeometry([...wall, ...inside].map(([x, y]) => new Vector2(x, y)), 40), { position: p, uv } = body.attributes;
  for (let i = 0; i < p.count; i++) uv.setY(i, i % (wall.length + inside.length) < wall.length ? (p.getY(i) / TALL) * 0.78 : 0.79);
  const coffee = new CircleGeometry(0.1045, 32).rotateX(-Math.PI / 2).translate(0, 0.204, 0), cu = coffee.attributes.uv;
  for (let i = 0; i < cu.count; i++) cu.setXY(i, 900 / 1024 + (cu.getX(i) - 0.5) * 0.09, 1 - 51 / 512 + (cu.getY(i) - 0.5) * 0.18);
  const handle = new TorusGeometry(0.064, 0.0165, 10, 26, Math.PI * 1.16).rotateZ(Math.PI * 0.42).translate(-0.108, 0.128, 0), hu = handle.attributes.uv;
  for (let i = 0; i < hu.count; i++) hu.setXY(i, 0.02, 0.88);
  const m = new Mesh(mergeGeometries([body, coffee, handle])!, new MeshStandardMaterial({ map: print(), roughness: 0.52, transparent: true }));
  m.name = "Mug"; m.frustumCulled = false;
  return m;
}

const SHARDS = 4;
/** Hexagonal prisms of dark basalt. Their edges catch a light of their own, gold on two of them and cyan on the others. */
function shards() {
  const r = 0.052, h = 0.150, c = 0.014, g = new LatheGeometry([[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]].map(([x, y]) => new Vector2(x, y)), 6).toNonIndexed();
  g.computeVertexNormals();
  const glow = new Float32Array(SHARDS * 3), a = new Color("#f2c66d"), b = new Color("#5fd8e8");
  for (let i = 0; i < SHARDS; i++) (i % 2 ? b : a).toArray(glow, i * 3);
  g.setAttribute("glow", new InstancedBufferAttribute(glow, 3));
  const m = new MeshStandardMaterial({ color: "#23292c", roughness: 0.38, metalness: 0.3 }), uFlare = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlare = uFlare;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 glow; varying vec3 vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGlow; uniform float uFlare;").replace("#include <emissivemap_fragment>", "float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));\ntotalEmissiveRadiance += vGlow * (0.012 + pow(rim, 3.6) * 1.25) * (1.0 + 2.6 * uFlare);");
  };
  const mesh = new InstancedMesh(g, m, SHARDS);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  return { mesh, uFlare };
}

/** Everything that is only light, in one transparent mesh: three wisps of steam, two rings with their halos and twelve lattice nodes.
 *  `spec` says what a vertex belongs to: kind (0 steam, 1 and 2 the rings, 3 a node), a seed or angle, and two coordinates across it. */
function lights() {
  const parts: BufferGeometry[] = [], tag = (g: BufferGeometry, fn: (i: number) => [number, number, number, number]) => {
    const n = g.attributes.position.count, spec = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) spec.set(fn(i), i * 4);
    const out = new BufferGeometry().setAttribute("position", g.attributes.position).setAttribute("spec", new BufferAttribute(spec, 4));
    out.setIndex(g.index);
    parts.push(out);
  };
  const strip = (cells: number, at: (u: number, v: number) => number[]) => {
    const p: number[] = [], index: number[] = [];
    for (let j = 0; j <= cells; j++) for (let i = 0; i < 2; i++) p.push(...at(i, j / cells));
    for (let j = 0; j < cells; j++) index.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
    return new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(p), 3)).setIndex(index);
  };
  for (let k = 0; k < 3; k++) tag(strip(14, (u, v) => [u, v, 0]), (i) => [0, k / 3 + 0.1, i % 2, Math.floor(i / 2) / 14]);
  for (const ring of [1, 2]) {
    tag(strip(120, (u, v) => { const a = v * Math.PI * 2, r = 1 + (u - 0.5) * 0.24; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), (i) => [ring, Math.floor(i / 2) / 120, i % 2, 0]);
    const tube = new TorusGeometry(1, 0.0085, 6, 120), p = tube.attributes.position;
    tag(tube, (i) => [ring, (Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2) + 1) % 1, 0.5, 1]);
  }
  for (let k = 0; k < 12; k++) tag(strip(1, (u, v) => [u - 0.5, v - 0.5, 0]), (i) => [3, k / 12, i % 2, Math.floor(i / 2)]);
  const uniforms = {
    uTime: { value: 0 }, uMug: { value: new Vector3() }, uSteam: { value: 0 }, uPuff: { value: 0 }, uSize: { value: 1 },
    uHub: { value: new Vector3() }, uRing: { value: 0 }, uOpen: { value: 1 }, uSpin: { value: 0 }, uHot: { value: 0 }, uWisp: { value: new Color("#ffffff") },
  };
  const m = new Mesh(mergeGeometries(parts)!, new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 spec; uniform float uTime, uPuff, uOpen, uSpin, uSize; uniform vec3 uMug, uHub; varying vec4 vS;
      mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      vec3 lay(vec3 p, float ring) { p.yz = turn(ring < 1.5 ? 0.42 : 0.56) * p.yz; p.xy = turn(ring < 1.5 ? -0.26 : 0.34) * p.xy; return p; }
      void main() {
        vS = spec; vec3 at; float kind = spec.x;
        if (kind < 0.5) {
          float s = spec.y, u = spec.z * 2.0 - 1.0, v = spec.w, high = 0.40 + 0.34 * uPuff;
          float sway = 0.030 * v * sin(v * 5.5 - uTime * 1.25 + s * 19.0) + 0.018 * v * sin(v * 11.0 - uTime * 0.8 + s * 7.0);
          at = uMug + uSize * vec3((s - 0.43) * 0.13 + sway + u * (0.014 + 0.040 * v) * (1.0 + 0.6 * uPuff), 0.21 + v * high, 0.0);
        } else if (kind < 2.5) {
          vec3 p = position; float r = kind < 1.5 ? 0.54 : 0.70;
          at = uHub + lay(p * r * uOpen, kind);
        } else {
          float ring = mod(floor(spec.y * 12.0 + 0.5), 2.0) + 1.0, r = ring < 1.5 ? 0.54 : 0.70, a = spec.y * 6.28318 + uSpin * (ring < 1.5 ? 1.0 : -0.72);
          at = uHub + lay(vec3(cos(a), sin(a), 0.0) * r * uOpen, ring);
          at.xy += position.xy * 0.13;
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSteam, uPuff, uRing, uSpin, uHot; uniform vec3 uWisp; varying vec4 vS;
      const vec3 EMERALD = vec3(0.150, 0.640, 0.480), GOLD = vec3(0.890, 0.740, 0.440);
      void main() {
        vec3 col; float a, kind = vS.x;
        if (kind < 0.5) {
          float u = vS.z * 2.0 - 1.0, v = vS.w, edge = 1.0 - u * u;
          float curl = 0.62 + 0.38 * sin(v * 9.0 - uTime * 1.7 + vS.y * 23.0);
          a = edge * edge * smoothstep(0.0, 0.16, v) * (1.0 - smoothstep(0.45, 1.0, v)) * curl * uSteam * (0.46 + 0.4 * uPuff); col = uWisp;
        } else if (kind < 2.5) {
          float first = step(kind, 1.5), d = abs(vS.z - 0.5) * 2.0, run = vS.y * 6.28318 - uSpin * (first > 0.5 ? 1.0 : -0.72) * 1.6;
          float pulse = 0.55 + 0.45 * pow(0.5 + 0.5 * cos(run * 3.0), 5.0) * (0.5 + 1.6 * uHot);
          col = mix(GOLD, EMERALD, first);
          a = vS.w > 0.5 ? 0.92 * pulse + 0.1 : (0.16 + 0.30 * uHot) * exp(-d * d * 5.5) * (1.0 - smoothstep(0.75, 1.0, d)) * pulse;
          a *= uRing;
        } else {
          vec2 q = vS.zw * 2.0 - 1.0; float d = length(q);
          col = mix(GOLD, vec3(0.62, 0.98, 0.86), step(0.5, mod(floor(vS.y * 12.0 + 0.5), 2.0)));
          a = (exp(-d * d * 42.0) + (0.20 + 0.30 * uHot) * exp(-d * d * 7.0)) * (1.0 - smoothstep(0.8, 1.0, d)) * uRing;
        }
        a = clamp(a, 0.0, 1.0);
        gl_FragColor = vec4(col * a, a * (kind < 0.5 ? 1.0 : 0.72));
      }`,
    transparent: true, depthWrite: false, toneMapped: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true,
  }));
  m.frustumCulled = false; m.renderOrder = 3;
  return { mesh: m, uniforms };
}

/** What the props have to show in this frame. `mug`, `shards` and `rings` run from 0, gone, to 1. */
export interface Scene3 { time: number; mug: number; cheer: number; shards: number; flare: number; rings: number; hub: number; open: number; spin: number; hot: number; night: number; /** Half the window, in his own units: nothing may hang further out. */ room: number }
const at = new Vector3(), size = new Vector3(), q = new Quaternion(), m4 = new Matrix4(), axis = new Vector3();

/** A mug of coffee, four shards and two rings of light. Three draw calls at most, and none for what is not there. */
export class Props {
  readonly group = new Group();
  private readonly mug = mug();
  private readonly shard = shards();
  private readonly light = lights();
  constructor() { this.group.add(this.mug, this.shard.mesh, this.light.mesh); }
  update(s: Scene3) {
    const { mug, shard, light } = this, t = s.time, u = light.uniforms;
    // The mug hangs beside the laptop. For a toast it swings out in an arc towards the visitor and comes back.
    mug.visible = s.mug > 0.004;
    if (mug.visible) {
      const c = s.cheer, arc = Math.sin(Math.PI * c);
      // In a narrow window it moves in and sinks to his knees, clear of the laptop.
      const x = Math.min(0.735, s.room - 0.245), in_ = 0.735 - x;
      mug.position.set(x + 0.012 * Math.sin(t * 0.7) - 0.16 * arc, 0.115 - in_ * 1.25 + 0.026 * Math.sin(t * 1.05) + 0.20 * arc - (1 - s.mug) * 0.2, 0.34 + 0.95 * arc);
      mug.rotation.set(0.10 + 0.05 * Math.sin(t * 0.8) + 0.34 * arc, Math.PI - 0.16 + 0.12 * Math.sin(t * 0.45), 0.07 * Math.sin(t * 0.9) - 0.30 * arc);
      mug.scale.setScalar(lerp(0.86, 1, s.mug));
      mug.material.opacity = s.mug;
      u.uMug.value.copy(mug.position); u.uSize.value = mug.scale.x;
    }
    // One slow orbit, each shard on its own height. A spin flings them outwards.
    shard.mesh.visible = s.shards > 0.004;
    if (shard.mesh.visible) {
      for (let i = 0; i < SHARDS; i++) {
        const a = t * 0.26 + s.spin * 0.35 + (i * Math.PI) / 2, wide = Math.min(0.74 + 0.34 * s.flare, s.room - 0.08);
        at.set(Math.cos(a) * wide, 0.36 + (i - 1.5) * 0.235 + 0.05 * Math.sin(t * 0.8 + i * 1.9), Math.sin(a) * wide * 0.72 - 0.05);
        axis.set(Math.sin(i * 2.1), 1, Math.cos(i * 1.3)).normalize();
        shard.mesh.setMatrixAt(i, m4.compose(at, q.setFromAxisAngle(axis, t * (0.35 + i * 0.07) + s.spin * 0.8 + i), size.setScalar(s.shards * (0.82 + (i % 3) * 0.16) * (1 + 0.25 * s.flare))));
      }
      shard.mesh.instanceMatrix.needsUpdate = true;
      shard.uFlare.value = s.flare;
    }
    u.uTime.value = t; u.uSteam.value = s.mug; u.uPuff.value = smooth(0, 1, Math.sin(Math.PI * s.cheer));
    u.uRing.value = s.rings; u.uHub.value.set(0, s.hub, -0.52); u.uOpen.value = s.open; u.uSpin.value = s.spin; u.uHot.value = s.hot;
    u.uWisp.value.setRGB(lerp(1, 0.72, s.night), lerp(1, 0.86, s.night), lerp(1, 0.80, s.night));
    light.mesh.visible = s.mug > 0.004 || s.rings > 0.004;
  }
}
