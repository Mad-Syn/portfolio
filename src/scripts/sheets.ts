import { holdScroll, scrollToId } from "./ScrollDirector";
import { openLab } from "./lab";
import { $, $$ } from "./util";

let opener: HTMLElement | null = null;
const page = () => $$("main, .colophon, [data-bar]");
const current = () => $<HTMLDialogElement>("[data-sheet][open]");

/** One overlay at a time: whoever opens closes the rest first. The lightbox does not call this, it lies on top of what holds the picture. */
export const onlyOverlay = () => $$<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());

/** Case sheets are non-modal dialogs over a scrim. The page behind goes inert, header included. */
export function openProject(id: string) {
  const sheet = document.getElementById(`case-${id}`) as HTMLDialogElement | null;
  if (!sheet?.matches("[data-sheet]") || sheet.open) return;
  // The card's artwork is cloned on first open, so the page never ships the same SVG twice.
  const slot = $("[data-visual-clone]", sheet), source = $(`[data-visual="${id}"]`);
  if (slot && source && !slot.childElementCount) {
    slot.append(...[...source.children].map((n) => n.cloneNode(true)));
    const img = $<HTMLImageElement>("img", slot);
    if (img) { img.sizes = "(min-width: 64rem) 60rem, 100vw"; img.loading = "eager"; }
  }
  const before = current();
  $$<HTMLDialogElement>("dialog[open]:not([data-sheet])").forEach((d) => d.close());
  if (!before) opener = document.activeElement as HTMLElement | null;
  sheet.show();
  if (before) { before.dataset.chained = ""; before.close(); }
  $("[data-scrim]")?.classList.add("is-on");
  page().forEach((el) => (el.inert = true));
  holdScroll(true);
  $(".sheet-scroll", sheet)?.scrollTo(0, 0);
  $("[data-close]", sheet)?.focus({ preventScroll: true });
  history.replaceState(null, "", `#case-${id}`);
}
export const closeSheets = () => current()?.close();

function closed(d: HTMLDialogElement) {
  if (location.hash === `#${d.id}`) history.replaceState(null, "", location.pathname + location.search);
  if (d.dataset.chained !== undefined) { delete d.dataset.chained; return; }
  $("[data-scrim]")?.classList.remove("is-on");
  page().forEach((el) => (el.inert = false));
  holdScroll(false);
  // Opening the menu closes the case; the focus then belongs to the menu.
  if ($("[data-menu]")?.hidden) opener?.focus({ preventScroll: true });
  opener = null;
}

export function initSheets() {
  document.addEventListener("click", (e) => {
    const t = e.target as Element, open = t.closest<HTMLElement>("[data-open]");
    if (open) return openProject(open.dataset.open!);
    const jump = t.closest<HTMLElement>("[data-close-to]");
    if (!jump) return;
    closeSheets();
    if (jump.dataset.labOpen) openLab(jump.dataset.labOpen);
    setTimeout(() => scrollToId(jump.dataset.closeTo!), 60);
  }, true);
  $$<HTMLDialogElement>("[data-sheet]").forEach((d) => {
    $$("[data-close]", d).forEach((x) => x.addEventListener("click", () => d.close()));
    d.addEventListener("close", () => closed(d));
  });
  $("[data-scrim]")?.addEventListener("click", closeSheets);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("dialog:modal") && $("[data-menu]")?.hidden) closeSheets(); });
  const fromHash = () => { const id = location.hash.match(/^#case-([\w-]+)$/)?.[1]; if (id) openProject(id); };
  addEventListener("hashchange", fromHash);
  fromHash();
}
