import { tick } from "./SoundEngine";
import { reducedMotion } from "./util";

/** Everything that can be pressed gives way under the finger, springs back, and answers with a click. */
const KEYS = "a[href], button, label";
/** What a press leads to decides how it sounds. The first one that fits counts. */
const KINDS = [
  ["shut", "[data-menu-close], [data-cv-close], [data-card-shut], [data-lb-close], [data-shut]"],
  ["back", "[data-prev], [data-lb-prev], [data-turn='-1']"],
  ["next", "[data-next], [data-lb-next], [data-turn='1'], [data-to]"],
  ["open", "[data-menu-toggle], [data-cv-open], [data-more], [data-zoom], [data-papers], [data-pick], [data-go], [data-visit], [data-leave], .play"],
] as const;
const key = (e: Event) => (e.target as Element).closest?.<HTMLElement>(KEYS) ?? null;

/** The shortest time a key stays down: a quick tap would otherwise be over before anybody has seen it. */
const HOLD = 90;
interface Held { el: HTMLElement; at: number; low: Keyframe; down: Animation; loose: boolean }
let held: Held | null = null, up = -1e9;

function sink(pressed: HTMLElement) {
  release();
  // A line of the menu holds a picture that stands elsewhere on the screen: only its word gives way.
  const el = pressed.querySelector<HTMLElement>("[data-gives]") ?? pressed;
  const css = getComputedStyle(el), far = reducedMotion() ? 0 : 1, loose = css.display === "inline" && el.tagName === "A";
  // A link in the middle of a sentence cannot be scaled, only moved. A wide row would jump if it shrank as much as a word.
  if (loose && css.position === "static") el.style.position = "relative";
  const low: Keyframe = loose ? { top: `${2 * far}px` } : { scale: String(1 - far * (el.offsetWidth > 260 ? 0.015 : 0.06)) };
  // Some pictures are held in their place by `translate` itself: those only shrink.
  if (!loose && css.translate === "none") low.translate = `0 ${2 * far}px`;
  // The word is pushed onto its line, and the line gives way.
  if (el.classList.contains("link")) { low.backgroundSize = "100% 4px"; low.backgroundPosition = "0 100%"; }
  held = { el, at: performance.now(), low, loose, down: el.animate([{}, low], { duration: 60, easing: "ease-out", fill: "forwards" }) };
}
function release() {
  if (!held) return;
  const { el, at, low, loose, down } = held; held = null; up = performance.now();
  setTimeout(() => {
    // A little too far back, then to rest.
    const over: Keyframe = { offset: 0.45 }; if (!reducedMotion()) { if (loose) over.top = "-1px"; else over.scale = "1.015"; if (low.translate) over.translate = "0 -1px"; }
    const back = el.animate([low, over, {}], { duration: 340, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" });
    down.cancel();
    if (loose) back.onfinish = back.oncancel = () => { if (held?.el !== el) el.style.position = ""; };
  }, Math.max(0, HOLD - (performance.now() - at)));
}

export function initPress() {
  addEventListener("pointerdown", (e) => { const el = e.button ? null : key(e); if (!el) return; sink(el); if (e.pointerType === "mouse" && !el.matches("[data-sound-toggle]")) tick("down"); }, { capture: true, passive: true });
  for (const type of ["pointerup", "pointercancel"] as const) addEventListener(type, release, { capture: true, passive: true });
  addEventListener("blur", (e) => { if (e.target === window) release(); });
  addEventListener("click", (e) => {
    const el = key(e); if (!el) return;
    // The keyboard has no finger that goes down and up again. A click on a label comes twice, once more for its button.
    if (!e.detail && performance.now() - up > 400 && el.checkVisibility?.()) { sink(el); release(); }
    // Sound speaks for itself.
    if (!el.matches("[data-sound-toggle]")) tick(KINDS.find(([, s]) => el.matches(s))?.[0] ?? "click");
  }, true);
  // Escape and a click beside a dialog close it too.
  addEventListener("close", () => tick("shut"), true);
}
