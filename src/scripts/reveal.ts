import { SplitText } from "gsap/SplitText";
import { gsap } from "./ScrollDirector";
import { $$, onView, reducedMotion } from "./util";

gsap.registerPlugin(SplitText);

export function initReveals() {
  const idle = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("is-away", !e.isIntersecting)));
  $$("[data-idle]").forEach((el) => idle.observe(el));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    // Anything already scrolled past counts as seen, so a jump down never leaves gaps above.
    if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
    e.target.classList.add("in");
    io.unobserve(e.target);
    if (e.isIntersecting) $$("[data-count]", e.target).forEach(count);
  }), { rootMargin: "0px 0px -10% 0px" });
  $$("[data-reveal], [data-draw]").forEach((el) => io.observe(el));

  for (const el of $$("[data-lines]")) {
    if (reducedMotion()) { el.classList.add("is-split"); continue; }
    let seen = false, rise: gsap.core.Tween | undefined;
    const eye = onView((e) => { if (!e.isIntersecting && e.boundingClientRect.top > 0) return; seen = true; rise?.play(); eye.disconnect(); }, { rootMargin: "0px 0px -16% 0px" });
    void document.fonts.ready.then(() => SplitText.create(el, {
      type: "lines", mask: "lines", autoSplit: true, linesClass: "split-line",
      onSplit(self) {
        el.classList.add("is-split");
        return (rise = gsap.from(self.lines, { yPercent: 128, duration: 1.1, stagger: 0.085, ease: "power4.out", paused: !seen }));
      },
    })).then(() => eye.observe(el));
  }
}

/** "12", "4 / 11", "99 TAs": the leading number counts up, the rest stays put. */
function count(el: HTMLElement) {
  const text = el.textContent!, m = text.match(/^\d+/);
  if (!m || reducedMotion()) return;
  const v = { n: 0 };
  let shown = -1;
  gsap.to(v, { n: Number(m[0]), duration: 1.3, ease: "power3.out", onUpdate: () => { const n = Math.round(v.n); if (n !== shown) el.textContent = (shown = n) + text.slice(m[0].length); }, onComplete: () => (el.textContent = text) });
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
