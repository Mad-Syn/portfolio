import { $, finePointer } from "./util";

/** The system cursor stays. A small chip beside it names what a spatial target does, then gets out of the way. */
const REST = 1000, DX = 20, DY = 22;
let hide = () => {};
export const hideHint = () => hide();

export function initHint() {
  const chip = $("[data-hint-chip]");
  if (!chip || !finePointer()) return;
  let label = "", shown = false, timer = 0, w = 0;
  hide = () => { clearTimeout(timer); if (shown) chip.classList.remove("is-on"); shown = false; };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) return hide();
    const el = e.target instanceof Element ? e.target : null, host = el?.closest<HTMLElement>("[data-hint]"), text = host?.dataset.hint;
    if (!text) return hide();
    if (text !== label) { chip.textContent = label = text; w = chip.offsetWidth; }
    // Near the right edge the chip moves to the other side of the pointer.
    const x = e.clientX + DX + w > innerWidth - 8 ? e.clientX - DX - w : e.clientX + DX;
    chip.style.transform = `translate3d(${x}px, ${Math.min(e.clientY + DY, innerHeight - 40)}px, 0)`;
    if (!shown) chip.classList.add("is-on");
    shown = true;
    clearTimeout(timer);
    timer = window.setTimeout(hide, REST);
  }, { passive: true });
  for (const kind of ["scroll", "pointerdown", "keydown", "blur"]) addEventListener(kind, hide, { passive: true, capture: true });
  document.documentElement.addEventListener("pointerleave", hide);
}
