import { onFrame, page } from "./ScrollDirector";
import { $, finePointer } from "./util";

/** The system cursor stays. A small pill trails it on a soft spring and names what a spatial target does, then gets out of the way. */
const REST = 1000, DX = 20, DY = 22, RATE = 14;
let hide = () => {};
export const hideHint = () => hide();

export function initHint() {
  const chip = $("[data-hint-chip]");
  if (!chip || !finePointer()) return;
  let label = "", shown = false, timer = 0, w = 0, x = 0, y = 0, tx = 0, ty = 0, still = true;
  const put = () => { chip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  hide = () => { clearTimeout(timer); if (shown) chip.classList.remove("is-on"); shown = false; };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) return hide();
    const el = e.target instanceof Element ? e.target : null, host = el?.closest<HTMLElement>("[data-hint]"), text = host?.dataset.hint;
    if (!text) return hide();
    if (text !== label) { chip.textContent = label = text; w = chip.offsetWidth; }
    // Near the right edge the chip moves to the other side of the pointer.
    tx = e.clientX + DX + w > page.w - 8 ? e.clientX - DX - w : e.clientX + DX; ty = Math.min(e.clientY + DY, page.h - 40);
    still = false;
    if (!shown) { x = tx; y = ty; put(); chip.classList.add("is-on"); }
    shown = true;
    clearTimeout(timer);
    timer = window.setTimeout(hide, REST);
  }, { passive: true });
  onFrame(() => {
    if (still) return;
    const k = 1 - Math.exp(-RATE * page.dt);
    x += (tx - x) * k; y += (ty - y) * k;
    if (Math.abs(tx - x) + Math.abs(ty - y) < 0.2) { x = tx; y = ty; still = true; }
    put();
  });
  for (const kind of ["scroll", "pointerdown", "keydown", "blur"]) addEventListener(kind, hide, { passive: true, capture: true });
  document.documentElement.addEventListener("pointerleave", hide);
}
