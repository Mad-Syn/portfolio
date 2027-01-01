import { holdScroll, page, playFilm, reel, scrollToY, startTimeline } from "./film/Timeline";
import { at } from "./film/pace";
import { initLightbox } from "./lightbox";
import { tick } from "./SoundEngine";
import { $, $$, onlyOverlay } from "./util";

window.__engine = true;
const root = document.documentElement;
initLightbox();

/* ── A project opens over the film, on a sheet, and closing it leaves the page where it was ── */
const sheet = $<HTMLDialogElement>("#case")!, cases = $$("[data-case]", sheet); let last: HTMLElement | null = null;
function openCase(id: string) {
  const it = cases.find((x) => x.dataset.case === id); if (!it) return;
  cases.forEach((x) => (x.hidden = x !== it)); sheet.setAttribute("aria-labelledby", `case-${id}`);
  if (!sheet.open) { last = document.activeElement as HTMLElement; onlyOverlay(); sheet.showModal(); tick("open"); } else tick("next");
  $("[data-case-scroll]", sheet)!.scrollTop = 0; $("h2", it)!.focus({ preventScroll: true });
}
addEventListener("open-case", (e) => openCase((e as CustomEvent<string>).detail));
document.addEventListener("click", (e) => { const a = (e.target as Element).closest<HTMLElement>("[data-open-case]"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); openCase(a.dataset.openCase!); });
$("[data-case-close]", sheet)!.addEventListener("click", () => sheet.close());
$("[data-case-next]", sheet)!.addEventListener("click", () => { const k = cases.findIndex((x) => !x.hidden); openCase(cases[(k + 1) % cases.length].dataset.case!); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { tick("shut"); last?.focus({ preventScroll: true }); });

/** Seven pictures instead of the film. The words are all there already. */
function stills(why: unknown) {
  if (why) console.warn("The film needs WebGL 2, showing its pictures instead.", why);
  root.classList.remove("is-film"); delete root.dataset.tone; delete root.dataset.scene;
  dispatchEvent(new Event("resize"));
}

if (root.classList.contains("is-film")) {
  startTimeline();
  // The landing lifts the headline. Where he is late, it does not wait for him.
  setTimeout(() => (root.dataset.landed ??= "1"), 2600);
  addEventListener("overlay", () => holdScroll(!!$("dialog[open]") || !$("[data-menu]")!.hidden));
  addEventListener("load", () => {
    const el = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (el) setTimeout(() => scrollToY(el.getBoundingClientRect().top + scrollY + Number(el.dataset.enter ?? 0) * page.h, true));
  });
  // The film plays by itself once it is asked to, and whoever touches the page takes over. From then on its button waits in the header.
  const button = $("[data-reel]")!;
  $$("[data-play]").forEach((b) => b.addEventListener("click", () => playFilm(!reel.playing)));
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"] as const) addEventListener(type, (e) => { if (reel.playing && !(e.target as Element).closest?.("[data-play], [data-sound-toggle]")) playFilm(false); }, { capture: true, passive: true });
  addEventListener("reel", (e) => { const on = (e as CustomEvent<boolean>).detail, over = !on && page.S > at("chip", 1.6); button.hidden = over; button.textContent = on ? "Pause" : "Play"; });
  // At the end the way to Work leads over his laptop: he turns it round, the page fades to white, and Work begins on white.
  $<HTMLAnchorElement>("[data-leave]")?.addEventListener("click", (e) => {
    if (!window.__film?.ready || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); const to = (e.currentTarget as HTMLAnchorElement).href;
    dispatchEvent(new CustomEvent("film-leave", { detail: true })); root.classList.add("is-turning");
    setTimeout(() => root.classList.add("is-leaving"), 1250); setTimeout(() => (location.href = to), 1590);
  });
  addEventListener("pageshow", (e) => { if (e.persisted) { root.classList.remove("is-turning", "is-leaving"); dispatchEvent(new CustomEvent("film-leave", { detail: false })); } });
  import("./film/Film").then(({ mountFilm }) => mountFilm($("[data-stage]")!)).catch(stills);
}
// Somebody who asks for less motion while the film runs gets it at once.
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
