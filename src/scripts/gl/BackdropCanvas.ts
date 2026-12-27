import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, LinearFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Points, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from "three";
import { inView, page } from "../ScrollDirector";
import { clamp } from "../util";
import { type Engine, SKY_SIZE } from "../wasm";
import { ScreenPass, smooth } from "./kit";
import { SKY } from "./shaders";

/** The dark half of the page, from the laptop's screen to the last line. All of it lies on one night. */
const NIGHT = ["honors", "lab", "contact"];
/** The last card begins this far below the top of its chapter, clear of the header, with a little to spare. */
const HEAD = 92;

const MOTES = 112;
/** Dust in the sun, embers at dusk, fireflies at night: one draw call. Every mote's path is worked out in the vertex shader; the pointer and
 *  the scroll shift near ones more than far ones, and the overdrive blows all of them outwards. */
function motes(mix: { value: Vector3 }) {
  const seed = new Float32Array(MOTES * 4);
  for (let i = 0; i < MOTES; i++) seed.set([(i * 0.754877) % 1, (i * 0.569840) % 1, (i * 0.381966) % 1, (i * 0.618034) % 1], i * 4);
  const geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(MOTES * 3), 3)).setAttribute("seed", new BufferAttribute(seed, 4));
  const uniforms = { uTime: { value: 0 }, uMix: mix, uDeep: { value: 0 }, uPointer: { value: new Vector2() }, uScroll: { value: 0 }, uSpeed: { value: 0 }, uOver: { value: 0 }, uAspect: { value: 1.6 }, uEdge: { value: 0.96 }, uPx: { value: 1 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime, uDeep, uScroll, uOver, uAspect, uEdge, uPx; uniform vec3 uMix; uniform vec2 uPointer; varying vec3 vColor; varying float vGlow;
      void main() {
        vec3 mood = mix(uMix, vec3(0.0, 0.0, 1.0), uDeep);
        float near = 0.35 + 0.65 * seed.w * seed.w, climb = dot(mood, vec3(0.006, 0.030, 0.009)) * (0.6 + seed.z);
        vec2 at = vec2(seed.x, fract(seed.y + uTime * climb + uScroll * 0.16 * near)) * 2.0 - 1.0;
        at.x += 0.05 * sin(uTime * (0.16 + 0.22 * seed.z) + seed.x * 40.0) + mood.z * 0.03 * sin(uTime * 0.7 + seed.y * 60.0);
        at.y += 0.02 * cos(uTime * (0.3 + 0.3 * seed.w) + seed.z * 50.0);
        at += uPointer * vec2(-0.045, 0.045) * near;
        /* The bloom: outwards from where he sits, the near ones furthest. */
        vec2 out_ = at - vec2(0.0, -0.12); float far = length(out_ * vec2(uAspect, 1.0));
        at += out_ / max(far, 0.12) * uOver * (0.16 + 0.42 * near) * (1.0 - 0.35 * sin(uTime * 9.0 + seed.x * 30.0) * uOver);
        at.x = clamp(at.x, -uEdge, uEdge); /* never on the outermost pixels, where a cut mote would show */
        float edge = smoothstep(1.0, 0.86, abs(at.y)), beat = 0.55 + 0.45 * sin(uTime * (0.7 + 1.9 * seed.z) + seed.w * 60.0);
        vGlow = edge * mix(0.75, beat, max(mood.z, mood.y * 0.6)) * dot(mood, vec3(0.50, 0.82, 0.80)) * (1.0 + 0.9 * uOver);
        vec3 firefly = mix(vec3(0.24, 0.86, 0.62), vec3(0.93, 0.78, 0.46), step(0.56, fract(seed.z * 7.0)));
        vColor = vec3(1.0, 0.965, 0.85) * mood.x + mix(vec3(1.0, 0.55, 0.24), vec3(1.0, 0.80, 0.46), seed.z) * mood.y + firefly * mood.z;
        gl_Position = vec4(at, 0.0, 1.0);
        gl_PointSize = uPx * (3.0 + 8.5 * near) * (1.0 + 1.3 * uOver);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uSpeed; varying vec3 vColor; varying float vGlow;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; q.x *= 1.0 + 2.2 * uSpeed; /* a fast scroll draws them out into streaks */
        float d = dot(q, q), a = (exp(-d * 5.0) * 0.55 + exp(-d * 40.0)) * (1.0 - smoothstep(0.7, 1.0, d)) * vGlow;
        gl_FragColor = vec4(vColor * a, a * 0.55);
      }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true,
  });
  const points = new Points(geometry, material), scene = new Scene();
  points.frustumCulled = false;
  scene.add(points);
  return { scene, uniforms, dispose() { geometry.dispose(); material.dispose(); } };
}

/** Layer 0: sky and cloud sea in the hero, aurora in the Honors, the calm obsidian it settles into, and the aurora once more around the
 *  last card. All soft gradients, so one pixel per CSS pixel is plenty. */
export class BackdropCanvas {
  readonly renderer: WebGLRenderer;
  private readonly lut: DataTexture;
  private readonly uniforms = {
    uSkyLut: { value: null as DataTexture | null }, uRes: { value: new Vector2() }, uRatio: { value: 1 }, uTime: { value: 0 },
    uDeep: { value: 0 }, uCalm: { value: 1 }, uStill: { value: 0 }, uLift: { value: 0 }, uMix: { value: new Vector3(1, 0, 0) },
  };
  private readonly sky = new ScreenPass({ fragmentShader: SKY, uniforms: this.uniforms });
  private readonly motes = motes(this.uniforms.uMix);
  private readonly flat = new OrthographicCamera();
  private stale = true;
  private odd = false;
  private tall = 1;

  constructor(private readonly host: HTMLElement, engine: Engine) {
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    // The one noise texture behind every sky: made by the engine in a few milliseconds, nothing to download.
    const t = (this.lut = this.uniforms.uSkyLut.value = new DataTexture(engine.sky(), SKY_SIZE, SKY_SIZE, RGBAFormat));
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = t.magFilter = LinearFilter;
    t.needsUpdate = true;
    new ResizeObserver(() => (this.stale = true)).observe(host);
    host.append(this.renderer.domElement);
  }

  /** The raw noise, for anything else that wants a cheap grain. */
  get noise() { return this.lut.image.data as Uint8Array; }

  private resize() {
    this.stale = false;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1));
    this.renderer.setSize(this.host.clientWidth, (this.tall = this.host.clientHeight));
    this.renderer.getDrawingBufferSize(this.uniforms.uRes.value);
    this.uniforms.uRatio.value = this.renderer.getPixelRatio();
  }

  frame() {
    const { p, flat, sky, rects, h } = page, u = this.uniforms, hero = rects.hero.bottom + clamp(h * 0.26, 140, 260), portal = inView("portal") && (flat ? rects.portal.bottom < h + 270 : p.portal > 0.72);
    let night = false;
    for (const id of NIGHT) if (inView(id)) night = true;
    if (hero <= 0 && !night && !portal) return;

    if (night || portal) {
      // Only the aurora and the fireflies move here, slowly. Every second frame of them is plenty, and the text above gets the time.
      if (!portal && !this.stale && (this.odd = !this.odd)) return;
      if (this.stale) this.resize();
      // The aurora calms down behind running text, sinks into plain obsidian as the Lab comes up, and returns to frame the last card.
      const dawn = smooth(0.05, 0.75, 1 - rects.contact.top / h);
      u.uDeep.value = 1; u.uStill.value = smooth(-0.15, 0.55, 1 - rects.lab.top / h) * (1 - dawn);
      u.uCalm.value = Math.max(1 - 0.5 * smooth(0.25, 0.95, -rects.honors.top / h), dawn);
      const top = rects.contact.top;
      if (top > h * 0.6) return this.draw(0, h);
      // The card hides most of the window: only what shows around it is drawn, a strip above and below and one at either side.
      const m = clamp(page.w * 0.022, 12, 28) + 4, round = 34, low = rects.contact.bottom - m - round, high = Math.max(0, top + HEAD + round);
      this.draw(0, high); this.draw(low, h);
      this.draw(high, low, 0, m); this.draw(high, low, page.w - m, page.w);
      return;
    }
    if (this.stale) this.resize();
    u.uDeep.value = 0;
    u.uLift.value = Math.min(1, -rects.hero.top / h) * 0.35;
    u.uMix.value.set(sky.day, sky.sunset, sky.night);
    // The clouds are the most expensive picture on the page, so only the strip that the stone does not cover is drawn.
    this.draw(0, hero);
  }

  /** Sky and motes between two heights of the window, and between two columns of it. */
  private draw(from: number, to: number, left = 0, right = page.w) {
    const a = Math.max(0, Math.floor(from) - 4), b = to >= page.h ? this.tall : Math.min(this.tall, Math.ceil(to) + 4), m = this.motes.uniforms;
    if (b <= a) return;
    this.uniforms.uTime.value = m.uTime.value = page.time;
    m.uDeep.value = this.uniforms.uDeep.value; m.uPointer.value.set(page.pointer.x, page.pointer.y); m.uScroll.value = page.y / page.h; m.uSpeed.value = Math.min(1, Math.abs(page.velocity) / 60); m.uOver.value = page.overdrive;
    m.uAspect.value = page.w / page.h; m.uEdge.value = 1 - 44 / page.w; m.uPx.value = this.uniforms.uRatio.value;
    this.renderer.setScissor(left, this.tall - b, right - left, b - a);
    this.renderer.setScissorTest(true);
    this.sky.render(this.renderer);
    this.renderer.render(this.motes.scene, this.flat);
  }

  dispose() { this.sky.dispose(); this.motes.dispose(); this.lut.dispose(); this.renderer.dispose(); }
}
