const media = window.matchMedia("(prefers-reduced-motion: reduce)");
export const reducedMotion = () => media.matches;
export const finePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Leaving and coming back within one frame arrives as one batch, oldest first. Only the last entry is true now. */
export const onView = (fn: (entry: IntersectionObserverEntry) => void, options?: IntersectionObserverInit) => new IntersectionObserver((entries) => fn(entries[entries.length - 1]), options);

/** Background motion (the two canvases, the tilting cards) listens here, so one button can stop all of it. */
export const motion = { paused: false, listeners: new Set<() => void>() };
/** True while the menu lies over the whole page: then the scenes under it are not drawn. */
export const covered = { on: false };
export function toggleMotion() {
  motion.paused = !motion.paused;
  document.documentElement.classList.toggle("motion-paused", motion.paused);
  $$("[data-motion-toggle]").forEach((b) => {
    b.setAttribute("aria-pressed", String(motion.paused));
    b.setAttribute("aria-label", motion.paused ? "Resume background motion" : "Pause background motion");
  });
  motion.listeners.forEach((fn) => fn());
  toast(motion.paused ? "Motion paused" : "Motion running");
}

let toastTimer = 0;
export function toast(message: string) {
  const el = $("[data-toast]");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("is-on"), 2200);
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`Copied ${text}`);
    return true;
  } catch {
    toast(`Copy blocked. The address is ${text}`);
    return false;
  }
}

/** One overlay at a time: whoever opens closes the rest first. The lightbox does not call this, it lies on top of what holds the picture. */
export const onlyOverlay = () => $$<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());
