import { onlyOverlay } from "./sheets";
import { tick } from "./SoundEngine";
import { $, $$ } from "./util";

let shut = () => {};
/** One overlay at a time: any dialog that opens closes the drawer. */
export const closeMenu = () => shut();

export function initMenu() {
  const menu = $("[data-menu]")!, toggle = $<HTMLButtonElement>("[data-menu-toggle]")!, close = $<HTMLButtonElement>("[data-menu-close]")!;
  const set = (open: boolean, back = true) => {
    if (open === !menu.hidden) return;
    if (open) onlyOverlay();
    menu.hidden = !open;
    $("[data-drawer-scrim]")?.classList.toggle("is-on", open);
    toggle.setAttribute("aria-expanded", String(open));
    tick("tab");
    if (open) close.focus({ preventScroll: true });
    else if (back) toggle.focus({ preventScroll: true });
  };
  shut = () => set(false, false);
  toggle.addEventListener("click", () => set(!!menu.hidden));
  close.addEventListener("click", () => set(false));
  menu.addEventListener("click", (e) => { if ((e.target as Element).closest('a[href^="#"], [data-cv-open], [data-palette-open]')) set(false, false); });
  document.addEventListener("pointerdown", (e) => { const t = e.target as Element; if (!menu.hidden && !menu.contains(t) && !toggle.contains(t)) set(false, false); });
  addEventListener("keydown", (e) => {
    if (menu.hidden) return;
    if (e.key === "Escape") { e.stopPropagation(); return set(false); }
    if (e.key !== "Tab") return;
    // Focus walks round inside the drawer while it is open.
    const stops = $$("a[href], button", menu), first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }, true);
}
