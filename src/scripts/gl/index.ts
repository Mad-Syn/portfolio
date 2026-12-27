import { cards } from "./cards";
import { onFrame, page } from "../ScrollDirector";
import { $, reducedMotion } from "../util";
import type { Engine } from "../wasm";
import { BackdropCanvas } from "./BackdropCanvas";
import { pause } from "./kit";
import { ForegroundCanvas } from "./ForegroundCanvas";

/** Mounts both canvases. Rejects when WebGL2 is missing, and the page then keeps its flat layout. */
export async function mountStage(engine: Engine, onOpen: (id: string) => void) {
  const back = new BackdropCanvas($("[data-backdrop]")!, engine);
  await pause();
  let front: ForegroundCanvas;
  try { front = new ForegroundCanvas($("[data-foreground]")!, engine, back.noise); } catch (e) { back.dispose(); throw e; }
  const stats: NonNullable<Window["__studio"]> = (window.__studio = { contexts: 2, lost: 0, fps: 0, ratio: 0, chapter: "hero", calls: 0, triangles: 0, ready: false, wasm: engine.wasm, wasmBytes: engine.bytes, get greets() { return front.avatar.greets; }, get tricks() { return front.avatar.tricks; }, get trick() { return front.avatar.trick; }, get overdrive() { return front.avatar.overdrive; }, get conduct() { return front.avatar.conduct; }, get react() { return front.avatar.react; }, get attention() { return front.avatar.attention; }, get brow() { return front.avatar.brow; }, get eyes() { return front.avatar.eyes; }, companion: front.companion });
  for (const r of [back.renderer, front.renderer]) r.domElement.addEventListener("webglcontextlost", () => stats.lost++);

  await pause();

  let warm = false, frames = 0, since = performance.now();
  onFrame(() => {
    back.frame();
    if (warm) front.frame();
    frames++;
    const now = performance.now();
    if (now - since > 500) {
      Object.assign(stats, { fps: Math.round((frames * 1000) / (now - since)), ratio: front.renderer.getPixelRatio(), chapter: page.chapter, calls: front.renderer.info.render.calls, triangles: front.renderer.info.render.triangles });
      frames = 0; since = now;
    }
  });
  front.rail.onOpen = onOpen;
  addEventListener("pagehide", (e) => { if (!e.persisted) { front.dispose(); back.dispose(); } });

  await Promise.all([front.warm(), document.fonts.ready]);
  warm = true;
  // On a slow line the page may be up before he is. Then he fades in, he does not pop up.
  const intro = document.documentElement.classList;
  if (!reducedMotion() && (!intro.contains("intro") || intro.contains("intro-lift"))) front.renderer.domElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
  window.__introReady?.();
  // The rest is below the fold: covers and the portal laptop load once the hero is up.
  const later = (async () => {
    // The flat layout has its own carousel and portal picture, so phones skip the rail and the laptop until the window turns wide.
    if (page.flat) { stats.ready = true; await new Promise((wide) => addEventListener("staged", wide, { once: true })); stats.ready = false; }
    // With a sample of what is drawn: without one, every alphabet of both families would be downloaded, as each of them holds a space.
    await Promise.all(['600 40px "Plus Jakarta Sans Variable"', '500 24px "Plus Jakarta Sans Variable"', '400 24px "JetBrains Mono Variable"'].map((f) => document.fonts.load(f, "MoS2 68.057")));
    let n = 0;
    await front.loadRest(() => n++);
    stats.ready = n === cards.length;
  })();
  return { back, front, later };
}
export type Stage = Awaited<ReturnType<typeof mountStage>>;
