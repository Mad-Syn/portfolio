import { tabs } from "./lab";
import { $$ } from "./util";

/** The award stage in Honors: four photographs and their stories lie on top of each other, and a tab fades one pair in. */
export function initMoments() {
  const buttons = $$("[data-moment-tab]"), layers = [$$("[data-moment-shot]"), $$("[data-moment-panel]")];
  if (!buttons.length) return;
  tabs(buttons, (i) => {
    for (const set of layers) set.forEach((el, k) => { el.classList.toggle("is-on", k === i); el.inert = k !== i; });
  });
}
