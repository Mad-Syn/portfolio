import { type Camera, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, WebGLRenderer, WebGLRenderTarget } from "three";

/** What each step looks like: samples per pixel, and the share of the full number of pixels. The first one is for graphics cards, the second for the graphics inside a processor. */
const STEPS = [[4, 1], [0, 1], [0, 0.85], [0, 0.72], [0, 0.6]] as const;
/** A phone starts from more pixels, so its steps are wider: the last one is as light as it is for everybody. */
const PHONE = [[4, 1], [0, 1], [0, 0.8], [0, 0.62], [0, 0.42]] as const;

/** Four samples per pixel double the time of a picture on the graphics inside a processor. There the edges are smoothed afterwards instead. */
function builtIn(g: WebGL2RenderingContext) {
  const plain = String(g.getParameter(g.RENDERER)), more = /webkit/i.test(plain) ? g.getExtension("WEBGL_debug_renderer_info") : null, name = more ? String(g.getParameter(more.UNMASKED_RENDERER_WEBGL)) : plain;
  return /intel|iris|\buhd\b|vega \d+ |radeon(\(tm\))? graphics|llvmpipe|swiftshader/i.test(name) && !/\barc\b/i.test(name);
}

/** The picture between the stage and the page. It is drawn at whatever quality this machine keeps up with, then laid over the page in full size, so that a change of quality never touches the layout. */
export class Screen {
  /** 0 is best. Each step gives up something nobody looks at first; he is never one of them. */
  step: number;
  private best: number; private raised = -1e9; private slow = 0; private quick = 0; private clock = 0; private mean = 1 / 60; private fast = 0; private rest = 0; private trial: { at: number; was: number } | null = null;
  /** `?quality=0` holds one step, for the scripts that take pictures. */
  private readonly pinned: boolean;
  private readonly steps: typeof STEPS | typeof PHONE; private readonly most: number;
  private target!: WebGLRenderTarget; private w = 1; private h = 1; private ratio = 0;
  private readonly u = { uMap: { value: null as unknown }, uTexel: { value: new Vector2() }, uPaper: { value: 1 } };
  private readonly plain = new ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: COPY, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
  private readonly smooth = new ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: SMOOTH, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
  private readonly sheet = new Mesh(new PlaneGeometry(2, 2), this.plain); private readonly flat = new Scene(); private readonly eye = new OrthographicCamera();

  constructor(private readonly r: WebGLRenderer, lite: boolean) {
    const weak = lite && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    this.steps = lite && !weak ? PHONE : STEPS; this.most = !lite ? 1.75 : weak ? 1.5 : 2.25;
    const asked = new URLSearchParams(location.search).get("quality"); this.pinned = asked !== null;
    this.best = this.step = asked !== null ? Math.min(STEPS.length - 1, Math.max(0, Math.floor(Number(asked)) || 0)) : weak || builtIn(r.getContext() as WebGL2RenderingContext) ? 1 : 0;
    this.sheet.frustumCulled = false; this.flat.add(this.sheet); this.flat.matrixWorldAutoUpdate = false;
  }
  /** Height of the picture in its own pixels. */
  get height() { return this.target.height; }
  /** True while every pixel has several samples. Without them an edge is either there or not. */
  get sampled() { return this.steps[this.step][0] > 0; }
  /** How bright the page behind the canvas is: an edge against it counts like any other. */
  paper(light: number) { this.u.uPaper.value = light; }

  /** A phone has up to three pixels for each one of the page and is held close: with 1.5 his face was soft, with 2.25 it is not. Monitors do with 1.75, phones with little memory with 1.5. */
  resize(w: number, h: number) {
    // A phone reports a new size whenever its address bar moves. The canvas has not changed then, and setting its size again would empty it.
    if (w === this.w && h === this.h && devicePixelRatio === this.ratio) return;
    this.w = w; this.h = h; this.ratio = devicePixelRatio;
    this.r.setPixelRatio(Math.min(devicePixelRatio, this.most)); this.r.setSize(w, h, false);
    this.fit();
  }
  private fit() {
    const [samples, share] = this.steps[this.step], k = Math.max(0.6, this.r.getPixelRatio() * share), w = Math.max(1, Math.round(this.w * k)), h = Math.max(1, Math.round(this.h * k));
    if (this.target?.width !== w || this.target.height !== h || this.target.samples !== samples) {
      this.target?.dispose();
      const t = (this.target = new WebGLRenderTarget(w, h, { samples, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, internalFormat: "RGBA8", colorSpace: SRGBColorSpace }));
      // Colours are finished when they arrive here, exactly as on a canvas: this flag is how three.js knows not to leave that to a later pass.
      (t as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    }
    this.u.uMap.value = this.target.texture; this.u.uTexel.value.set(1 / w, 1 / h); this.sheet.material = samples ? this.plain : this.smooth;
  }

  /** `more` may draw over the finished scene, into the same picture. */
  draw(scene: Scene, lens: Camera, more?: (r: WebGLRenderer) => void) {
    const { r } = this;
    r.setRenderTarget(this.target); r.render(scene, lens);
    if (more) { const { autoClear } = r; r.autoClear = false; more(r); r.autoClear = autoClear; }
    const { calls, triangles } = r.info.render, { autoUpdate } = r.shadowMap;
    r.setRenderTarget(null); r.shadowMap.autoUpdate = false; r.render(this.flat, this.eye); r.shadowMap.autoUpdate = autoUpdate;
    this.calls = calls; this.triangles = triangles;
  }
  calls = 0; triangles = 0;
  /** Draws on one pixel that the next picture covers. */
  rehearse(scene: Scene, lens: Camera) {
    const { r, target: t } = this; t.viewport.set(0, 0, 1, 1); r.setRenderTarget(t); r.render(scene, lens); r.setRenderTarget(null); t.viewport.set(0, 0, t.width, t.height);
  }

  /**
   * Watches the average over half a second, not single frames: one step down after a stretch that is too slow, one back up only after a long quick one,
   * and not again to a step that was too much. A step down that does not help is taken back: then something else is slow, and a coarser picture would be for nothing.
   */
  watch(dt: number) {
    if (this.pinned) return;
    this.clock += dt; this.mean += (dt - this.mean) * Math.min(1, dt * 2);
    // A monitor that shows more than ninety pictures a second makes sixty look like stumbling. For that alone the picture never becomes soft, though.
    if (dt < 1 / 90 && this.fast < 60) this.fast++;
    const { trial } = this, late = this.mean > 1 / (this.fast < 60 || this.step - +!!trial > 1 ? 55 : 70);
    if (late) { this.slow += dt; this.quick = 0; } else { this.slow = Math.max(0, this.slow - dt); this.quick += dt; }
    if (trial) {
      if (this.clock - trial.at < 1.6) return;
      this.trial = null; this.slow = 0;
      if (late && this.mean > trial.was * 0.92) { this.to(this.step - 1); this.rest = this.clock + 20; }
    } else if (this.slow > 0.9 && this.step < this.steps.length - 1 && this.clock > this.rest) {
      if (this.clock - this.raised < 20) this.best = this.step + 1;
      this.trial = { at: this.clock, was: this.mean }; this.to(this.step + 1);
    } else if (this.quick > 12 && this.step > this.best) { this.raised = this.clock; this.to(this.step - 1); }
  }
  private to(step: number) { this.step = step; this.slow = this.quick = 0; this.fit(); }
}

const V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COPY = `uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = textureLod(uMap, vUv, 0.0); }`;
/** Smooths edges in the finished picture (the idea is FXAA): it looks for a jump in brightness, follows it both ways to its ends, and moves the pixel over by as much as the edge would cover of it. */
const SMOOTH = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uTexel; uniform float uPaper; varying vec2 vUv;
// How far it looks for the ends of an edge: forty pixels. With twenty, edges that are nearly upright or level (the legs of a desk, a door frame) came out wavy.
const int WAYS = 10; const float WAY[WAYS] = float[WAYS](1.0, 1.0, 1.5, 2.0, 2.0, 2.0, 4.0, 6.0, 8.0, 12.0);
float see(vec2 p) { vec4 c = textureLod(uMap, p, 0.0); return dot(c.rgb, vec3(0.299, 0.587, 0.114)) + (1.0 - c.a) * uPaper; }
void main() {
  vec4 own = textureLod(uMap, vUv, 0.0); vec2 t = uTexel;
  float M = dot(own.rgb, vec3(0.299, 0.587, 0.114)) + (1.0 - own.a) * uPaper;
  float N = see(vUv + vec2(0.0, t.y)), S = see(vUv - vec2(0.0, t.y)), E = see(vUv + vec2(t.x, 0.0)), W = see(vUv - vec2(t.x, 0.0));
  float hi = max(M, max(max(N, S), max(E, W))), range = hi - min(M, min(min(N, S), min(E, W)));
  // Where there is no edge, what little contrast there is becomes a little stronger: strands of hair, folds, the lines of a face.
  if (range < max(0.035, hi * 0.09)) { gl_FragColor = vec4(clamp(own.rgb + (M - 0.25 * (N + S + E + W)) * 0.55 * own.a, 0.0, own.a), own.a); return; }
  float NE = see(vUv + t), SW = see(vUv - t), NW = see(vUv + vec2(-t.x, t.y)), SE = see(vUv + vec2(t.x, -t.y));
  float soft = smoothstep(0.0, 1.0, min(1.0, abs((2.0 * (N + S + E + W) + NE + NW + SE + SW) / 12.0 - M) / range)); soft *= soft * 0.32;
  bool lying = 2.0 * abs(N + S - 2.0 * M) + abs(NE + SE - 2.0 * E) + abs(NW + SW - 2.0 * W) >= 2.0 * abs(E + W - 2.0 * M) + abs(NE + NW - 2.0 * N) + abs(SE + SW - 2.0 * S);
  float one = lying ? N : E, two = lying ? S : W, d1 = abs(one - M), d2 = abs(two - M), over = lying ? t.y : t.x;
  if (d1 < d2) over = -over;
  float line = 0.5 * (M + (d1 < d2 ? two : one)), enough = 0.25 * max(d1, d2), a = 0.0, b = 0.0, da = 0.0, db = 0.0;
  vec2 side = lying ? vec2(0.0, over) : vec2(over, 0.0), along = lying ? vec2(t.x, 0.0) : vec2(0.0, t.y), from = vUv + side * 0.5;
  bool endA = false, endB = false;
  for (int i = 0; i < WAYS && !(endA && endB); i++) {
    if (!endA) { a += WAY[i]; da = see(from + along * a) - line; endA = abs(da) >= enough; }
    if (!endB) { b += WAY[i]; db = see(from - along * b) - line; endB = abs(db) >= enough; }
  }
  float last = a < b ? da : db, move = (last >= 0.0) == (M - line >= 0.0) ? 0.0 : 0.5 - min(a, b) / (a + b);
  gl_FragColor = textureLod(uMap, vUv + side * max(move, soft), 0.0);
}`;
