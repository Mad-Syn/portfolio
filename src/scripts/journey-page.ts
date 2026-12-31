import { holdScroll, onFrame, page, playFilm, reel, scrollToY, startTimeline } from "./film/Timeline";
import { WORDS } from "./journey/pace";
import { initLightbox } from "./lightbox";
import { beat, tick } from "./SoundEngine";
import { $, $$, onlyOverlay } from "./util";

window.__engine = true;
const root = document.documentElement, KEY = "entered";
initLightbox();

/* ── The project sheets ── */
const sheet = $<HTMLDialogElement>("#case")!, articles = $$("[data-case]", sheet); let last: HTMLElement | null = null;
function openCase(id: string) {
  const a = articles.find((x) => x.dataset.case === id); if (!a) return;
  articles.forEach((x) => (x.hidden = x !== a)); sheet.setAttribute("aria-labelledby", `case-${id}`);
  if (!sheet.open) { last = document.activeElement as HTMLElement; onlyOverlay(); sheet.showModal(); tick("open"); }
  $("[data-case-scroll]", sheet)!.scrollTop = 0; $("h2", a)!.focus({ preventScroll: true });
}
addEventListener("curtain", beat);
addEventListener("open-case", (e) => openCase((e as CustomEvent<string>).detail));
addEventListener("open-photo", (e) => $(`[data-photo="${(e as CustomEvent<string>).detail}"]`)?.click());
document.addEventListener("click", (e) => { const a = (e.target as Element).closest<HTMLElement>("[data-open-case]"); if (!a || (e as MouseEvent).ctrlKey || (e as MouseEvent).metaKey || (e as MouseEvent).shiftKey) return; e.preventDefault(); openCase(a.dataset.openCase!); });
$("[data-case-close]", sheet)!.addEventListener("click", () => sheet.close());
$("[data-case-next]", sheet)!.addEventListener("click", () => { const k = articles.findIndex((x) => !x.hidden); openCase(articles[(k + 1) % articles.length].dataset.case!); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { tick("shut"); last?.focus({ preventScroll: true }); });

/** No WebGL 2, or less motion asked for: pictures of the sets and the same words. */
function flat(why?: unknown) { if (why) console.warn("The film needs WebGL 2, showing its pictures instead.", why); root.classList.remove("is-film"); delete root.dataset.scene; dispatchEvent(new Event("resize")); }

if (root.classList.contains("is-film")) {
  startTimeline(WORDS);
  let been = false; try { been = !!sessionStorage.getItem(KEY); sessionStorage.setItem(KEY, "1"); } catch { /* Then it opens in full every time. */ }
  const hash = location.hash.slice(1), opens = !hash && scrollY < innerHeight * 0.5 && !new URLSearchParams(location.search).has("open");
  // Whatever happens, the words are never kept from anybody.
  setTimeout(() => { root.dataset.open ??= "1"; root.dataset.landed ??= "1"; }, 9000);
  if (!opens) { root.dataset.open = "1"; root.dataset.landed = "1"; }
  addEventListener("overlay", () => holdScroll(!!$("dialog[open]")));
  addEventListener("load", () => { const el = hash ? document.getElementById(hash === "contact" ? "temu" : hash) : null; if (el) setTimeout(() => scrollToY(el.getBoundingClientRect().top + scrollY + Number(el.dataset.enter ?? 0) * page.h, true)); });
  const button = $("[data-reel]")!; $$("[data-play]").forEach((b) => b.addEventListener("click", () => playFilm(!reel.playing)));
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"] as const) addEventListener(type, (e) => { if (reel.playing && !(e.target as Element).closest?.("[data-play], [data-sound-toggle]")) playFilm(false); }, { capture: true, passive: true });
  addEventListener("reel", (e) => { const on = (e as CustomEvent<boolean>).detail; button.hidden = !on && page.S > 10; button.textContent = on ? "Pause" : "Play"; });
  // The line of the chapters: how far along the way he is, and where that is.
  const way = $("[data-way]")!, stops = $$("li", way), from = stops.map((l) => Number(l.dataset.from)); let on = -2;
  onFrame(() => {
    let k = -1; from.forEach((s, i) => { if (page.S >= s - 0.02) k = i; }); const a = k < 0 ? 0 : from[k], b = k < 0 ? from[0] : (from[k + 1] ?? from[k] + 0.6), p = Math.min(1, (page.S - a) / (b - a)); way.style.setProperty("--at", Math.max(0, Math.min(1, (k + p) / (from.length - 1))).toFixed(4)); way.style.setProperty("--lead", (k < 0 ? p : 1).toFixed(3));
    if (k !== on) { on = k; stops.forEach((l, i) => { l.classList.toggle("is-here", i === k); const link = $("a", l)!; if (i === k) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); }); }
  });
  import("./journey/Show").then(({ mountShow }) => mountShow($("[data-stage]")!, { opens, again: been })).catch(flat);
}
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
