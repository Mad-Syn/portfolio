import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, Vector2, Vector3, WebGLRenderer } from "three";
import { inView, page } from "../ScrollDirector";
import { type Engine, SKY_SIZE } from "../wasm";
import { ScreenPass, smooth } from "./kit";
import { SKY } from "./shaders";

/** Chapters that let the sky through. */
const OPEN = ["hero", "honors", "services", "contact"];

/** Layer 0: sky, cloud sea, aurora, stars and the veil. All soft gradients, so one pixel per CSS pixel is plenty. */
export class BackdropCanvas {
  readonly renderer: WebGLRenderer;
  private readonly lut: DataTexture;
  private readonly uniforms = {
    uSkyLut: { value: null as DataTexture | null }, uRes: { value: new Vector2() }, uRatio: { value: 1 }, uTime: { value: 0 },
    uDeep: { value: 0 }, uCalm: { value: 1 }, uVeil: { value: 0 }, uLift: { value: 0 }, uMix: { value: new Vector3(1, 0, 0) },
  };
  private readonly sky = new ScreenPass({ fragmentShader: SKY, uniforms: this.uniforms });
  /** The studio wall that takes over from the veil. */
  private readonly paper = document.querySelector<HTMLElement>("[data-prelude-paper]");
  private stale = true;
  private shown = -1;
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
    const { p, flat, sky, rects, h } = page, u = this.uniforms, veiled = inView("prelude"), above = inView("portal") || inView("honors") || inView("services");
    // Prelude: the veil starts to rise with the section, closes just before its stage pins, then the paper takes over so the grid lines appear out of the cloud.
    const { top } = rects.prelude, t = 1 - top / h;
    const veil = !veiled ? 0 : flat ? smooth(h, h * 0.35, top) : 0.36 * smooth(0.10, 0.62, t) + 0.64 * smooth(0.52, 0.92, t);
    const paper = !veiled ? 0 : Math.min(1, (flat ? smooth(h * 0.4, 0, top) : smooth(0.84, 0.98, t)) / 0.99);
    if (this.paper && paper !== this.shown) this.paper.style.opacity = String((this.shown = paper));
    const needed = inView("hero") || inView("contact") || inView("honors") || inView("services") || (veiled && paper < 1) || (inView("portal") && !flat && p.portal > 0.72);
    if (!needed) return;
    // The sky is the most expensive picture on the page, so only the strip that no opaque chapter covers is drawn.
    let from = 0, to = h;
    if (!veiled && !inView("portal")) {
      from = h; to = 0;
      for (const id of OPEN) if (inView(id)) { from = Math.min(from, rects[id].top); to = Math.max(to, rects[id].bottom); }
    }
    // In the archive only the aurora moves, over minutes. Every second frame of it is plenty, and the text above gets the time.
    if (above && !veiled && !inView("portal") && from <= 0 && to >= h && !this.stale && (this.odd = !this.odd)) return;
    if (this.stale) this.resize();
    u.uTime.value = page.time;
    u.uMix.value.set(sky.day, sky.sunset, sky.night);
    u.uDeep.value = above || veiled ? 1 : 0;
    u.uVeil.value = veil;
    // Behind running text the aurora steps back; the first screen of Honors gets all of it.
    u.uCalm.value = 1 - 0.5 * smooth(0.25, 0.95, -rects.honors.top / h);
    u.uLift.value = inView("hero") ? Math.min(1, -rects.hero.top / h) * 0.35 : 0;
    const a = Math.max(0, Math.floor(from) - 4), b = Math.min(this.tall, to >= h ? this.tall : Math.ceil(to) + 4);
    this.renderer.setScissor(0, this.tall - b, page.w, b - a);
    this.renderer.setScissorTest(true);
    this.sky.render(this.renderer);
  }

  dispose() { this.sky.dispose(); this.lut.dispose(); this.renderer.dispose(); }
}
