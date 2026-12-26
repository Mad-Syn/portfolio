import { pauseGenie, refreshGenie } from "./genie-lab";
import { tick } from "./SoundEngine";
import { $, $$ } from "./util";

/** Roving tabs: one tab stop, arrows move, Home and End jump. */
export function tabs(buttons: HTMLElement[], pick: (i: number) => void) {
  const go = (i: number, focus: boolean) => {
    const at = (i + buttons.length) % buttons.length;
    buttons.forEach((b, n) => { b.setAttribute("aria-selected", String(n === at)); b.tabIndex = n === at ? 0 : -1; });
    if (focus) buttons[at].focus();
    pick(at);
  };
  buttons.forEach((b, i) => {
    b.addEventListener("click", () => { go(i, false); tick("tab"); });
    b.addEventListener("keydown", (e) => {
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      go(to, true);
    });
  });
  return go;
}

let show = (_id: string) => {};
export const openLab = (id: string) => show(id);

export function initLab() {
  const buttons = $$("[data-lab-tab]"), panels = $$("[data-lab-panel]");
  const go = tabs(buttons, (i) => {
    panels.forEach((p) => p.toggleAttribute("data-on", p.dataset.labPanel === buttons[i].dataset.labTab));
    dispatchEvent(new Event("lab:tab"));
    if (buttons[i].dataset.labTab === "genie") refreshGenie(); else pauseGenie();
  });
  show = (id) => go(Math.max(0, buttons.findIndex((b) => b.dataset.labTab === id)), false);

  const steps = $$("[data-proc-tab]"), views = $$("[data-proc-panel]"), view = $(".proc-view");
  tabs(steps, (i) => { views.forEach((v, n) => v.toggleAttribute("data-on", n === i)); view?.style.setProperty("--step", String(i)); });
}
