import { cover, lift, send, uncover } from "./arrive";
import { tick } from "./SoundEngine";
import { $, $$, covered, onlyOverlay, reducedMotion } from "./util";

let shut = () => {};
/** One overlay at a time: any dialog that opens closes the menu. */
export const closeMenu = () => shut();

export function initMenu() {
  const menu = $("[data-menu]")!, toggle = $<HTMLButtonElement>("[data-menu-toggle]")!, close = $<HTMLButtonElement>("[data-menu-close]")!;
  const lines = $$("[data-line]", menu), here = $("[aria-current]", menu)?.closest<HTMLElement>("[data-line]") ?? lines[0];
  // The scenes are fetched when a hand comes near the button, so that they are there when the menu opens.
  let scenes: Promise<typeof import("./menu-scene")> | null = null, wait = 0, going = false;
  const near = () => (scenes ??= import("./menu-scene"));
  toggle.addEventListener("pointerenter", near, { once: true }); toggle.addEventListener("focus", near, { once: true });
  const mark = (line: HTMLElement) => lines.forEach((l) => l.classList.toggle("is-up", l === line));
  /** The scene of one line comes up. Lines the pointer only passes do not count. */
  const show = (line: HTMLElement, pause = 0) => { if (going) return; mark(line); clearTimeout(wait); wait = window.setTimeout(() => void near().then((s) => { if (!menu.hidden && !going) { s.show(line.dataset.line!); s.loadRest(); } }), pause); };
  // The pages themselves are fetched while the menu is open.
  const ahead = () => { if (ahead.done) return; ahead.done = true; for (const l of lines) { const a = $<HTMLAnchorElement>("a", l)!; if (a.pathname === location.pathname) continue; const p = document.createElement("link"); p.rel = "prefetch"; p.href = a.href.split("#")[0]; document.head.append(p); } }; ahead.done = false;
  lines.forEach((l) => { l.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(l, 90); }); l.addEventListener("focusin", () => show(l)); });

  const set = (open: boolean, back = true) => {
    if (open === !menu.hidden) return;
    if (open) onlyOverlay();
    menu.hidden = !open; going = false; menu.classList.remove("is-going"); clearTimeout(wait);
    if (open) { show(here); ahead(); } else void scenes?.then((s) => { if (menu.hidden) s.rest(); });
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
   * A line is picked: the words step aside and he sets off. To the film and to Work he jumps up and away, because there he falls from the sky himself.
   * At the desk and in the Lab he arrives while the menu is still open. Then the page begins under the scene, and the scene gives way.
   */
  let passing = false;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function go(link: HTMLAnchorElement, line: HTMLElement) {
    const id = line.dataset.line!, stay = link.pathname === location.pathname && !!window.__film, s = await near();
    if (going || menu.hidden) return; going = true; clearTimeout(wait); mark(line); menu.classList.add("is-going");
    const falls = !stay && (id === "film" || id === "work"), was = s.isUp(id);
    if (falls && was) await Promise.all([s.jump(), sleep(420)]); else { s.show(id, !falls); await sleep(falls ? 860 : was ? 420 : 1350); }
    if (menu.hidden) return;
    const picture = s.picture();
    if (!stay) { if (picture) send(id, picture); location.href = link.href; return; }
    if (picture) cover(id, picture); passing = true; link.click(); passing = false; setTimeout(lift, 200);
  }
  menu.addEventListener("click", (e) => {
    const link = (e.target as Element).closest("a"), line = link?.closest<HTMLElement>("[data-line]"); if (!link) return;
    if (!line || passing || reducedMotion() || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return set(false, false);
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
