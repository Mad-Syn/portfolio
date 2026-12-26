import { gsap } from "./ScrollDirector";
import { $$, reducedMotion } from "./util";

export function initReveals() {
  const idle = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("is-away", !e.isIntersecting)));
  $$("[data-idle]").forEach((el) => idle.observe(el));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    // Anything already scrolled past counts as seen, so a jump down never leaves gaps above.
    if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
    e.target.classList.add("in");
    io.unobserve(e.target);
    // Half above the window already, the number has been read or passed: it stays as it is.
    if (e.isIntersecting && e.boundingClientRect.top >= 0) $$("[data-count]", e.target).forEach(count);
  }), { rootMargin: "0px 0px -3% 0px" });
  $$("[data-reveal]").forEach((el) => io.observe(el));
}

/** "12", "4×", "99 TAs": the leading number counts up, the rest stays put. Quick, so nobody scrolls by with a wrong number on the screen,
 *  and the true text is kept on the element, so no second run can lose it. */
function count(el: HTMLElement) {
  const text = (el.dataset.final ??= el.textContent!), m = text.match(/^\d+/);
  if (!m || reducedMotion()) return;
  const v = { n: 0 };
  let shown = -1;
  gsap.to(v, { n: Number(m[0]), duration: 0.55, ease: "power2.out", onUpdate: () => { const n = Math.round(v.n); if (n !== shown) el.textContent = (shown = n) + text.slice(m[0].length); }, onComplete: () => (el.textContent = text) });
}

/** Surabaya and Tokyo, on the second. */
export function initClock() {
  const zone = { wib: "Asia/Jakarta", jst: "Asia/Tokyo" } as const, two = "2-digit" as const;
  const clocks = $$("[data-clock]").map((el) => {
    const f = new Intl.DateTimeFormat("en-GB", { timeZone: zone[el.dataset.clock as keyof typeof zone], hour: two, minute: two, second: two });
    return () => { const t = f.format(); if (el.textContent !== t) el.textContent = t; };
  });
  const beat = () => { clocks.forEach((c) => c()); setTimeout(beat, 1000 - (Date.now() % 1000)); };
  beat();
}
