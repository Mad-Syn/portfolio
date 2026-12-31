import { cover, lift, send, uncover } from "./arrive";
import { tick } from "./SoundEngine";
import { $, $$, covered, onlyOverlay, reducedMotion } from "./util";

let shut = () => {};
/** One overlay at a time: any dialog that opens closes the menu. */
export const closeMenu = () => shut();

export function initMenu() {
  // The new page is one long way and has no menu.
  if (!$("[data-menu]")) return;
  const menu = $("[data-menu]")!, toggle = $<HTMLButtonElement>("[data-menu-toggle]")!, close = $<HTMLButtonElement>("[data-menu-close]")!;
  const lines = $$("[data-line]", menu), here = $("[aria-current]", menu)?.closest<HTMLElement>("[data-line]") ?? lines[0];
  // The scenes are fetched when a hand comes near the button, so that they are there when the menu opens.
  let scenes: Promise<typeof import("./menu-scene")> | null = null, wait = 0, gone = 0, going = false, passing = false;
  const near = () => (scenes ??= import("./menu-scene"));
  toggle.addEventListener("pointerenter", near, { once: true }); toggle.addEventListener("focus", near, { once: true });
  const mark = (line: HTMLElement) => lines.forEach((l) => l.classList.toggle("is-up", l === line));
  /** The scene of one line comes up. Lines the pointer only passes do not count. */
  const show = (line: HTMLElement, pause = 0) => { if (going) return; mark(line); clearTimeout(wait); wait = window.setTimeout(() => void near().then((s) => { if (!menu.hidden && !going) { void s.show(line.dataset.line!); s.loadRest(); } }), pause); };
  // The pages themselves are fetched while the menu is open.
  const ahead = () => { if (ahead.done) return; ahead.done = true; for (const l of lines) { const a = $<HTMLAnchorElement>("a", l)!; if (a.pathname === location.pathname) continue; const p = document.createElement("link"); p.rel = "prefetch"; p.href = a.href.split("#")[0]; document.head.append(p); } }; ahead.done = false;
  lines.forEach((l) => { l.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(l, 90); }); l.addEventListener("focusin", () => show(l)); });

  const set = (open: boolean, back = true) => {
    if (open === !menu.hidden) return;
    if (open) onlyOverlay();
    menu.hidden = !open; going = false; clearTimeout(wait);
    // It fades as it came, unless a picture of it already lies over the page.
    clearTimeout(gone); menu.classList.toggle("is-shutting", !open && !passing && !reducedMotion()); if (open || passing) menu.classList.remove("is-going"); else gone = window.setTimeout(() => menu.classList.remove("is-shutting", "is-going"), 330);
    if (open) { show(here); ahead(); } else void scenes?.then((s) => (passing ? s.rest() : setTimeout(() => { if (menu.hidden) s.rest(); }, 340)));
    // What is drawn under the menu cannot be seen.
    covered.on = false; if (open) setTimeout(() => (covered.on = !menu.hidden), 420);
    toggle.setAttribute("aria-expanded", String(open));
    dispatchEvent(new CustomEvent("overlay"));
    tick(open ? "open" : "shut");
    if (open) close.focus({ preventScroll: true });
    else if (back) toggle.focus({ preventScroll: true });
  };
  shut = () => set(false, false);
  toggle.addEventListener("click", () => set(!!menu.hidden));
  close.addEventListener("click", () => set(false));

  /**
   * A line is picked: the words step aside, he jumps up and out of the picture, and only the ground is left on which the page begins; there he comes down again.
   * The desk is different, because it is a scene of the film's last screen: he sits down at it here, and the page takes the picture over.
   */
  async function go(link: HTMLAnchorElement, line: HTMLElement) {
    const id = line.dataset.line!, stay = link.pathname === location.pathname && !!window.__film, desk = id === "contact", s = await near();
    if (going || menu.hidden) return; going = true; clearTimeout(wait); mark(line); menu.classList.add("is-going");
    const words = new Promise((r) => setTimeout(r, 380)), floating = stay ? null : s.floating(id); await Promise.race([Promise.all([words, desk ? s.isIn(id) || s.show(id, true) : s.away(id)]), new Promise((r) => setTimeout(r, 3500))]);
    if (menu.hidden) return;
    const picture = desk ? s.desk() : await floating;
    if (!stay) { send(id, picture); location.href = link.href; return; }
    cover(id, picture); passing = true; link.click(); passing = false; lift();
  }
  menu.addEventListener("click", (e) => {
    const link = (e.target as Element).closest("a"), line = link?.closest<HTMLElement>("[data-line]"); if (!link) return;
    if (!line || link.closest(".menu-ways") || passing || reducedMotion() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return set(false, false);
    e.preventDefault(); e.stopPropagation(); void go(link, line);
  });
  // Somebody who comes back finds the page, not the menu that led away from it.
  addEventListener("pageshow", (e) => { if (e.persisted) { set(false, false); uncover(); } });
  lift();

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
