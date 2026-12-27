import { BufferAttribute, BufferGeometry, CustomBlending, DirectionalLight, Group, HemisphereLight, Mesh, type MeshStandardMaterial, type Object3D, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PointLight, Points, Scene, ShaderMaterial, type Texture, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { asset } from "../../lib/asset";
import { page } from "../ScrollDirector";
import type { Engine } from "../wasm";
import { dressStone, softDisc } from "./Avatar";
import { smooth } from "./kit";
import { LIVE, portalScreen } from "./screens";

const FOV = 30, TAN = Math.tan((FOV * Math.PI) / 360);
/** From here on the glass covers the whole window, so everything around it can go. */
export const THROUGH = 0.785;
/** Half the width of the lid, in the model's units. */
const LID = 0.8;

/** Light under the keys: it comes up with the lid, and while the lid opens a ripple of white and emerald runs over the keyboard from the hinge. */
function lightKeys(m: MeshStandardMaterial, keys: { uKeys: { value: number }; uWave: { value: number } }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, keys);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vKey;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvKey = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vKey; uniform float uKeys, uWave;").replace("#include <emissivemap_fragment>", `
      float away = length((vKey.xz - vec2(0.0, -0.48)) * vec2(1.0, 1.35)), front = away - uWave * 1.75, trail = away - uWave * 1.75 + 0.30;
      float ripple = exp(-front * front * 70.0) + 0.55 * exp(-trail * trail * 60.0);
      totalEmissiveRadiance *= uKeys * (1.0 + 0.5 * ripple);
      totalEmissiveRadiance += mix(vec3(0.10, 0.95, 0.62), vec3(0.92, 1.0, 0.98), exp(-front * front * 260.0)) * ripple * uKeys * 1.5 * smoothstep(0.0, 0.06, uWave) * (1.0 - smoothstep(0.86, 1.0, uWave));`);
  };
}

const MOTES = 48;
/** Gold and emerald dust over the plinth. One draw call: every mote's whole path is worked out in the vertex shader. */
function dust() {
  const seed = new Float32Array(MOTES * 4);
  for (let i = 0; i < MOTES; i++) seed.set([(i * 2.39996) % 6.28318, Math.sqrt((i + 0.5) / MOTES), (i * 0.618034) % 1, (i * 0.754877) % 1], i * 4);
  // Three reads the number of points off `position`; the shader itself only needs the seeds.
  const geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(MOTES * 3), 3)).setAttribute("seed", new BufferAttribute(seed, 4));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uShow: { value: 0 }, uDive: { value: 0 }, uLow: { value: 0 }, uPx: { value: 900 }, uAspect: { value: 1.6 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTime, uShow, uDive, uLow, uPx, uAspect; varying vec3 vColor; varying float vGlow; varying vec2 vDir;
      void main() {
        float life = fract(seed.z + uTime * (0.035 + 0.045 * seed.w)), r = 0.25 + 1.45 * seed.y, a = seed.x + uTime * 0.09 * (seed.w - 0.4);
        vec3 at = vec3(cos(a) * r, uLow + 0.15 + life * 2.1, sin(a) * r * 0.75 + 0.25);
        at.x += 0.07 * sin(uTime * 0.8 + seed.x * 5.0);
        vec4 view = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * view;
        vec2 far = gl_Position.xy / gl_Position.w * vec2(uAspect, 1.0);
        vDir = normalize(far + 1e-4);
        vGlow = uShow * smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.62, 1.0, life)) * (0.6 + 0.4 * seed.w) * smoothstep(0.1, 0.5, -view.z);
        vColor = mix(vec3(0.831, 0.706, 0.459), vec3(0.208, 0.769, 0.576), step(0.58, fract(seed.w * 7.0)));
        gl_PointSize = min((0.030 + 0.042 * seed.w * seed.w) * uPx / max(-view.z, 0.25) * (1.0 + 3.0 * uDive), 130.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDive; varying vec3 vColor; varying float vGlow; varying vec2 vDir;
      void main() {
        vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0), along = vec2(dot(q, vDir), dot(q, vec2(-vDir.y, vDir.x)));
        /* Falling through the glass, each mote is drawn out along its way from the middle of the window. */
        along.y *= 1.0 + 6.0 * uDive;
        float d = length(along), glow = min(1.0, exp(-d * d * 6.0) + 0.6 * exp(-d * d * 60.0)) * (1.0 - smoothstep(0.8, 1.0, d)) * vGlow;
        /* Added light, with just enough cover to stay visible over white paper. */
        gl_FragColor = vec4(vColor * glow, glow * 0.8);
      }`,
    transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return points;
}

/** The laptop you fall into. Past the glass the canvas simply turns clear, and the aurora already running behind it takes over. */
export class PortalRig {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1.6, 0.02, 30);
  loaded = false;
  private readonly rig = new Group();
  private readonly glow = new PointLight("#8fe0c6", 0, 2.6, 1.7);
  private readonly floor = softDisc(6.2, 4.6, 0.62);
  private readonly motes = dust();
  private readonly around: Object3D[] = [];
  private lid?: Object3D;
  private screen?: Awaited<ReturnType<typeof portalScreen>>;
  private lastDraw = 0;
  private readonly keys = { uKeys: { value: 0 }, uWave: { value: 0 } };
  private readonly material = new ShaderMaterial({
    uniforms: { uMap: { value: null }, uLive: { value: null }, uOn: { value: 0 }, uShut: { value: 0 }, uAlpha: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap, uLive; uniform float uOn, uShut, uAlpha; varying vec2 vUv;
      vec3 encode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(0.41666)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec2 q = (vUv - vec2(${LIVE.x / 1600}, ${LIVE.y / 1000})) / vec2(${LIVE.w / 1600}, ${LIVE.h / 1000}), d = (vUv - 0.5) * 2.0;
        float live = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
        vec3 col = mix(vec3(0.020, 0.026, 0.024), encode(mix(texture2D(uMap, vUv).rgb, texture2D(uLive, q).rgb, live)), uOn);
        /* The desktop dims to deep emerald from the edges in, then the glass clears. */
        float shut = smoothstep(0.0, 1.0, uShut * 2.1 - 1.1 * (1.0 - smoothstep(0.0, 1.35, length(d))));
        gl_FragColor = vec4(mix(col, vec3(0.022, 0.048, 0.040), shut), uAlpha);
      }`,
    transparent: true, toneMapped: false,
  });

  constructor(private readonly engine: Engine, private readonly grain: Texture) {
    const key = new DirectionalLight("#fff4e4", 3.0), rim = new DirectionalLight("#f6f2ea", 3.4), gold = new DirectionalLight("#e9c98a", 2.6);
    key.position.set(2.2, 4, 3.2); rim.position.set(-3, 2.6, -3); gold.position.set(3.4, 1.6, -2);
    this.scene.add(key, rim, gold, new HemisphereLight("#f1eee6", "#d0cabc", 0.95), this.rig);
    this.scene.environmentIntensity = 0.75;
  }

  async load() {
    const [gltf, screen] = await Promise.all([new GLTFLoader().loadAsync(asset("models/laptop-portal.glb")), portalScreen(this.engine, asset("media/ryoku/workspace-2.webp"))]);
    this.screen = screen;
    this.material.uniforms.uMap.value = screen.desk;
    this.material.uniforms.uLive.value = screen.live;
    const lid = gltf.scene.getObjectByName("LidPivot")!, plane = gltf.scene.getObjectByName("ScreenPlane") as Mesh;
    let low = 0;
    gltf.scene.traverse((o) => {
      if (!(o instanceof Mesh) || o === plane) return;
      this.around.push(o);
      const m = o.material as MeshStandardMaterial;
      dressStone(m, this.grain);
      if (m.name === "KeyGlow" || m.name === "KeyLegend") lightKeys(m, this.keys);
      if (m.name === "LaptopBody" || m.name === "LaptopMark") m.envMapIntensity = 1.35;
      if (m.name === "PlinthBasalt") { o.geometry.computeBoundingBox(); low = Math.min(low, o.geometry.boundingBox!.min.y); }
    });
    plane.material = this.material;
    this.lid = lid;

    // The engine flies the camera, so it needs to know where the glass is: read once, with the lid closed.
    gltf.scene.updateMatrixWorld(true);
    plane.geometry.computeBoundingBox();
    const box = plane.geometry.boundingBox!, size = box.getSize(new Vector3()), pivot = lid.getWorldPosition(new Vector3()), centre = plane.localToWorld(box.getCenter(new Vector3())).sub(pivot);
    // The glass is flat, so its thinnest side is its normal, whichever way the exporter laid it out.
    const normal = new Vector3(+(size.x < size.y && size.x < size.z), +(size.y <= size.x && size.y < size.z), +(size.z <= size.x && size.z <= size.y)).transformDirection(plane.matrixWorld);
    this.engine.portal.setup([...pivot, ...centre, ...normal, Math.max(size.x, size.y, size.z), Math.min(size.x, Math.max(size.y, size.z))]);

    this.glow.position.set(0, 0.42, 0.1);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = low + 0.004;
    this.floor.visible = true;
    this.floor.renderOrder = -1;
    this.around.push(this.floor);
    this.motes.material.uniforms.uLow.value = low;
    gltf.scene.add(this.glow, this.floor, this.motes);
    this.rig.add(gltf.scene);
    this.loaded = true;
  }

  /** `entry` runs 0..1 while the stage slides in from below; `p` is progress through the sticky part. */
  update(p: number, entry: number) {
    if (!this.lid) return;
    const u = this.material.uniforms, cam = this.camera, aspect = page.w / page.h, o = this.engine.portal.out;
    this.engine.portal.step(p, entry, aspect, TAN);
    this.rig.position.y = o[0]; this.rig.rotation.y = o[1]; this.lid.rotation.x = o[2];
    cam.position.set(o[3], o[4], o[5]);
    cam.lookAt(o[6], o[7], o[8]);
    if (cam.aspect !== aspect) { cam.aspect = aspect; cam.updateProjectionMatrix(); }

    // Half the laptop's apparent width, against the distance from the middle of the window to the monogram.
    page.behindGlass = p > 0.5 && ((LID / Math.hypot(o[3] - o[6], o[4] - o[7], o[5] - o[8]) / TAN) * page.h) / 2 > page.w / 2 - 40;
    const outside = p < THROUGH;
    if (outside !== this.around[0].visible) for (let i = 0; i < this.around.length; i++) this.around[i].visible = outside;
    u.uOn.value = smooth(0.16, 0.36, p);
    u.uShut.value = smooth(0.66, 0.82, p);
    u.uAlpha.value = 1 - smooth(THROUGH, 0.94, p);
    this.keys.uKeys.value = smooth(0.07, 0.24, p); this.keys.uWave.value = Math.min(1, Math.max(0, (p - 0.13) / 0.33));
    // Dust rises with the lid, streaks past on the way down, and is gone before the glass clears.
    const m = this.motes.material.uniforms;
    m.uShow.value = smooth(0.06, 0.30, p) * (1 - smooth(0.70, THROUGH, p));
    if ((this.motes.visible = m.uShow.value > 0.001)) { m.uTime.value = page.time; m.uDive.value = smooth(0.46, 0.74, p); m.uPx.value = page.h / TAN / 2 * Math.min(devicePixelRatio || 1, 1.5); m.uAspect.value = aspect; }
    this.glow.intensity = 1.7 * u.uOn.value * (1 - smooth(0.5, 0.7, p));
    if (u.uOn.value > 0 && u.uShut.value < 1 && page.time - this.lastDraw > 0.08) { this.lastDraw = page.time; this.screen!.draw(page.time); }
  }
  dispose() { this.screen?.desk.dispose(); this.screen?.live.dispose(); this.material.dispose(); this.motes.material.dispose(); this.scene.traverse((o) => { if (o instanceof Mesh || o instanceof Points) o.geometry.dispose(); }); }
}
