import { tick } from "./SoundEngine";
import { $, $$, onlyOverlay } from "./util";

let shut = () => {};
/** One overlay at a time: any dialog that opens closes the menu. */
export const closeMenu = () => shut();

export function initMenu() {
  const menu = $("[data-menu]")!, toggle = $<HTMLButtonElement>("[data-menu-toggle]")!, close = $<HTMLButtonElement>("[data-menu-close]")!;
  // The picture beside the list belongs to the line last pointed at; at first, to the page that is open.
  const lines = $$("li", menu), here = Math.max(0, lines.findIndex((l) => l.querySelector("[aria-current]")));
  const show = (i: number) => lines.forEach((l, k) => l.classList.toggle("is-up", k === i));
  lines.forEach((l, i) => { l.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(i); }); l.addEventListener("focusin", () => show(i)); });
  // The pictures are fetched when a hand comes near the button, so that they are there when the menu opens.
  const fetchAll = () => $$<HTMLImageElement>("img", menu).forEach((i) => (i.loading = "eager"));
  toggle.addEventListener("pointerenter", fetchAll, { once: true }); toggle.addEventListener("focus", fetchAll, { once: true });
  const set = (open: boolean, back = true) => {
    if (open === !menu.hidden) return;
    if (open) { fetchAll(); show(here); }
    if (open) onlyOverlay();
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    dispatchEvent(new CustomEvent("overlay"));
    tick(open ? "open" : "shut");
    if (open) close.focus({ preventScroll: true });
    else if (back) toggle.focus({ preventScroll: true });
  };
  shut = () => set(false, false);
  toggle.addEventListener("click", () => set(!!menu.hidden));
  close.addEventListener("click", () => set(false));
  menu.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) set(false, false); });
  document.addEventListener("pointerdown", (e) => { const t = e.target as Element; if (!menu.hidden && !menu.contains(t) && !toggle.contains(t)) set(false, false); });
  addEventListener("keydown", (e) => {
    if (menu.hidden) return;
    if (e.key === "Escape") { e.stopPropagation(); return set(false); }
    if (e.key !== "Tab") return;
    // Focus walks round inside the menu while it is open.
    const stops = $$("a[href], button", menu), first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }, true);
}
