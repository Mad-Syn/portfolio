import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, Vector2, Vector3, WebGLRenderer } from "three";
import { inView, page } from "../ScrollDirector";
import { clamp } from "../util";
import { type Engine, SKY_SIZE } from "../wasm";
import { ScreenPass, smooth } from "./kit";
import { SKY } from "./shaders";

/** The dark half of the page, from the laptop's screen to the last line. All of it lies on one night. */
const NIGHT = ["honors", "services", "prelude", "lab", "contact"];

/** Layer 0: sky and cloud sea in the hero, aurora in the archive, and the calm obsidian it settles into. All soft gradients, so one pixel
 *  per CSS pixel is plenty. */
export class BackdropCanvas {
  readonly renderer: WebGLRenderer;
  private readonly lut: DataTexture;
  private readonly uniforms = {
    uSkyLut: { value: null as DataTexture | null }, uRes: { value: new Vector2() }, uRatio: { value: 1 }, uTime: { value: 0 },
    uDeep: { value: 0 }, uCalm: { value: 1 }, uStill: { value: 0 }, uGlow: { value: new Vector3() }, uLift: { value: 0 }, uMix: { value: new Vector3(1, 0, 0) },
  };
  private readonly sky = new ScreenPass({ fragmentShader: SKY, uniforms: this.uniforms });
  private stale = true;
  private odd = false;
  /** Once the night has settled its picture depends on these alone, and stays on screen without being drawn again. */
  private settled = false;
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
    const { p, flat, sky, rects, slots, h } = page, u = this.uniforms, hero = rects.hero.bottom + clamp(h * 0.26, 140, 260), portal = inView("portal") && (flat ? rects.portal.bottom < h + 270 : p.portal > 0.72);
    let night = false;
    for (const id of NIGHT) if (inView(id)) night = true;
    if (hero <= 0 && !night && !portal) { this.settled = false; return; }

    if (night || portal) {
      // The aurora calms down behind running text, and from the Services on it sinks into plain obsidian that lasts to the end of the page.
      const { top, bottom } = rects.prelude, t = 1 - top / h, still = smooth(-0.10, 0.75, t), slot = slots.prelude;
      // A glow stands behind the figure in the Prelude and travels with him.
      const glow = slot && bottom > -h * 0.5 ? smooth(0.25, 0.95, t) : 0, pinned = flat ? top : top > 0 ? top : Math.min(0, bottom - h);
      const gx = glow ? ((slot.x + slot.w / 2 - page.w / 2) / h) * 2 : 0, gy = glow ? 1 - ((pinned + slot.y + slot.h * 0.36) / h) * 2 : 0, g = u.uGlow.value;
      if (this.settled && still === 1 && !this.stale && g.x === gx && g.y === gy && g.z === glow) return;
      // Only the aurora moves here, over minutes. Every second frame of it is plenty, and the text above gets the time.
      if (!portal && !this.stale && (this.odd = !this.odd)) return;
      if (this.stale) this.resize();
      g.set(gx, gy, glow);
      u.uDeep.value = 1; u.uStill.value = still;
      u.uCalm.value = 1 - 0.5 * smooth(0.25, 0.95, -rects.honors.top / h);
      this.settled = still === 1;
      this.draw(0, h);
      return;
    }
    this.settled = false;
    if (this.stale) this.resize();
    u.uDeep.value = 0;
    u.uLift.value = Math.min(1, -rects.hero.top / h) * 0.35;
    u.uMix.value.set(sky.day, sky.sunset, sky.night);
    // The clouds are the most expensive picture on the page, so only the strip that the stone does not cover is drawn.
    this.draw(0, hero);
  }

  private draw(from: number, to: number) {
    this.uniforms.uTime.value = page.time;
    const a = Math.max(0, Math.floor(from) - 4), b = to >= page.h ? this.tall : Math.min(this.tall, Math.ceil(to) + 4);
    this.renderer.setScissor(0, this.tall - b, page.w, b - a);
    this.renderer.setScissorTest(true);
    this.sky.render(this.renderer);
  }

  dispose() { this.sky.dispose(); this.lut.dispose(); this.renderer.dispose(); }
}
