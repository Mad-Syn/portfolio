import { gsap, refreshScroll, scrollToId } from "./ScrollDirector";
import { tick } from "./SoundEngine";
import { $, $$, reducedMotion } from "./util";

export function initVault() {
  const root = $("[data-vault]")!, cards = $$("[data-cert]", root), pills = $$<HTMLButtonElement>("[data-vault-filter]", root);
  const more = $<HTMLButtonElement>("[data-vault-more]", root)!, label = $("[data-vault-more-label]", root)!, status = $("[data-vault-status]", root)!;
  const top = Number(root.dataset.top), closed = label.textContent!;
  let filter = "all", expanded = false;
  const layout = (from = 0) => {
    const shown = cards.filter((c, i) => (filter === "all" ? expanded || i < top : c.dataset.cert === filter));
    cards.forEach((c) => (c.hidden = !shown.includes(c)));
    // Any filter already shows everything it matches, so the toggle only belongs to "All".
    more.hidden = filter !== "all";
    more.setAttribute("aria-expanded", String(expanded));
    label.textContent = expanded ? `Show the top ${top} only` : closed;
    status.textContent = `${shown.length} certificates shown`;
    refreshScroll();
    if (!reducedMotion()) gsap.fromTo(shown.slice(from), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.035, ease: "power3.out", clearProps: "opacity,transform", overwrite: true });
    return shown;
  };
  pills.forEach((p) => p.addEventListener("click", () => {
    filter = p.dataset.vaultFilter!; expanded = false;
    pills.forEach((x) => x.setAttribute("aria-pressed", String(x === p)));
    layout(); tick("tab");
  }));
  more.addEventListener("click", () => {
    expanded = !expanded;
    const shown = layout(expanded ? top : 0);
    if (!expanded) return scrollToId("vault");
    // The new cards appear above the button; keyboard focus goes to the first of them.
    $("button", shown[top])?.focus({ preventScroll: true });
  });
}
