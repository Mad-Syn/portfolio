import { initArchive, openArchive } from "./archive";
import { hideHint, initHint } from "./Cursor";
import { initCv } from "./cv";
import { genieWithoutGl, initGenieLab } from "./genie-lab";
import { glide, initKinetic } from "./kinetic";
import { initLab } from "./lab";
import { connectRail, initLens } from "./lens";
import { initLightbox } from "./lightbox";
import { closeMenu, initMenu } from "./menu";
import { initPalette } from "./palette";
import { initQuantumLab } from "./quantum-lab";
import { initClock, initReveals } from "./reveal";
import { holdScroll, refreshScroll, scrollToId, setSky, type Sky, startDirector } from "./ScrollDirector";
import { initSheets, openProject } from "./sheets";
import { initSound, tick } from "./SoundEngine";
import { initMoments } from "./moments";
import { $, $$, copyText } from "./util";
import { engine } from "./wasm";

window.__engine = true;
const root = document.documentElement;

startDirector();
initKinetic(); initReveals(); initClock(); initMenu(); initSound(); initLab(); initLens(); initMoments(); initCv(); initArchive(); initLightbox(); initPalette(); initSheets(); initHint();
void engine.then(initQuantumLab);

glide($("[data-lens-group]"), "aria-pressed"); glide($("[data-vault-filters]"), "aria-pressed"); glide($("[data-archive-nav]"), "aria-current");

$$("[data-sky-set]").forEach((b) => b.addEventListener("click", () => setSky(b.dataset.skySet as Sky)));
$$("[data-copy]").forEach((b) => b.addEventListener("click", () => { void copyText(b.dataset.copy!); tick("copy"); }));

// Any open dialog holds the page still and closes the menu, so two overlays never stack.
new MutationObserver(() => {
  const open = !!$("dialog[open]");
  holdScroll(open);
  hideHint();
  if (open) closeMenu();
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

const rail = $("[data-rail]")!;
Promise.all([import("./gl/index"), engine]).then(([{ mountStage }, core]) => mountStage(core, openProject)).then(({ front, later }) => {
  connectRail((picks, instant) => front.rail.arrange(picks, instant));
  $("[data-rail-prev]")!.addEventListener("click", () => front.rail.step(-1));
  $("[data-rail-next]")!.addEventListener("click", () => front.rail.step(1));
  $("[data-rail-open]")!.addEventListener("click", () => openProject(front.rail.current));
  rail.addEventListener("keydown", (e) => {
    if (root.classList.contains("is-flat") || (e.target !== rail && !(e.target as Element).closest(".hud"))) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); front.rail.step(e.key === "ArrowLeft" ? -1 : 1); }
    else if (e.key === "Enter" && e.target === rail) openProject(front.rail.current);
  });
  initGenieLab(front);
  preDecode();
  return later;
}).catch((e: unknown) => {
  // No WebGL: gradients for the sky, the snap carousel for the rail, a still frame for the portal.
  console.warn("3D layer unavailable, using the flat layout.", e);
  root.classList.add("no-webgl", "is-flat");
  window.__introReady?.();
  dispatchEvent(new Event("resize"));
  genieWithoutGl();
});

/** The photographs and the four certificates are decoded while nothing moves, so scrolling into the archive never waits for them. */
function preDecode() {
  const queue = $$<HTMLImageElement>("[data-predecode]");
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 300));
  const next = () => {
    const img = queue.shift();
    if (!img) return;
    img.loading = "eager";
    void img.decode().catch(() => {}).then(() => idle(next));
  };
  idle(next);
}

addEventListener("load", () => {
  refreshScroll();
  const id = location.hash.slice(1);
  if (id === "archive") openArchive();
  else if (id && !id.startsWith("case-") && document.getElementById(id)) setTimeout(() => scrollToId(id, true));
});
