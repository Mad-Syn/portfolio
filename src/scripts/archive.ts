import { gsap } from "./ScrollDirector";
import { onlyOverlay } from "./sheets";
import { tick } from "./SoundEngine";
import { $, $$, reducedMotion } from "./util";

let open = (_part?: string) => {};
/** Opens the full archive at one of its parts: story, vault, record, roles, services or process. */
export const openArchive = (part?: string) => open(part);

export function initArchive() {
  const box = $<HTMLDialogElement>("[data-archive]");
  if (!box) return;
  const scroll = $("[data-archive-scroll]", box)!, parts = $$("[data-archive-part]", box), jumps = $$("[data-archive-go]", box);
  let opener: HTMLElement | null = null;
  const go = (id: string, smooth = false) => {
    const part = parts.find((p) => p.dataset.archivePart === id) ?? parts[0];
    scroll.scrollTo({ top: part === parts[0] ? 0 : part.offsetTop + 1, behavior: smooth && !reducedMotion() ? "smooth" : "instant" });
  };
  open = (part = "story") => {
    if (box.open) return go(part);
    opener = document.activeElement as HTMLElement | null;
    onlyOverlay();
    box.showModal();
    go(part);
    // The part itself, not the close button: Space and the arrows scroll it straight away.
    scroll.focus({ preventScroll: true });
  };
  box.addEventListener("close", () => {
    // The menu closes when the archive opens, so its own link can no longer take the focus back.
    const back = opener?.checkVisibility() ? opener : $("[data-menu-toggle]");
    opener = null;
    // Another overlay may have taken over; then the focus belongs to it.
    if (!$("dialog[open]")) back?.focus({ preventScroll: true });
  });
  $("[data-archive-close]", box)!.addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  $$("[data-archive-open]").forEach((a) => {
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openArchive(a.dataset.archiveOpen); });
  });
  jumps.forEach((b) => b.addEventListener("click", () => go(b.dataset.archiveGo!, true)));

  // The entry in the bar follows the part that is being read.
  const eye = new IntersectionObserver((entries) => {
    const now = entries.find((e) => e.isIntersecting)?.target as HTMLElement | undefined;
    if (!now) return;
    for (const b of jumps) {
      if (b.dataset.archiveGo !== now.dataset.archivePart) { b.removeAttribute("aria-current"); continue; }
      b.setAttribute("aria-current", "true");
      b.parentElement!.scrollTo({ left: b.offsetLeft - 16 }); // on a phone the row is wider than the window
    }
  }, { root: scroll, rootMargin: "-20% 0px -75% 0px" });
  parts.forEach((p) => eye.observe(p));

  filters(box);
}

/** All, HKI / IP, Awards, Academic. The lightbox browses what the filter leaves. */
function filters(box: HTMLElement) {
  const cards = $$("[data-cert]", box), pills = $$("[data-vault-filter]", box), status = $("[data-vault-status]", box)!;
  pills.forEach((p) => p.addEventListener("click", () => {
    const want = p.dataset.vaultFilter!, shown = cards.filter((c) => want === "all" || c.dataset.cert === want);
    pills.forEach((x) => x.setAttribute("aria-pressed", String(x === p)));
    cards.forEach((c) => (c.hidden = !shown.includes(c)));
    status.textContent = `${shown.length} certificates shown`;
    tick("tab");
    if (!reducedMotion()) gsap.fromTo(shown, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.025, ease: "power3.out", clearProps: "opacity,transform", overwrite: true });
  }));
}
