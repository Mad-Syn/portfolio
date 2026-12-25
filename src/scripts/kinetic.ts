import { inView, onFrame, onMeasure, page } from "./ScrollDirector";
import { $, $$, clamp, finePointer, motion, reducedMotion } from "./util";

/**
 * Everything that moves with the scroll or the pointer outside the two canvases.
 * Three rules keep it cheap: only transform and opacity are written, only when the value really changed, and the DOM is measured in
 * `onMeasure` or in a pointer event, never inside a frame.
 */
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a: number, b: number, rate: number) => a + (b - a) * (1 - Math.exp(-rate * page.dt));

/** Moves one element, and leaves it alone while it would land within `step` pixels of where it already is. */
class Mover {
  private x = 0; private y = 0;
  constructor(readonly el: HTMLElement, private readonly step = 0.1) {}
  to(x: number, y = 0) {
    if (Math.abs(x - this.x) < this.step && Math.abs(y - this.y) < this.step) return;
    this.x = x; this.y = y;
    this.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  }
  /** Out of view a line gives its layer back. */
  rest() { if (this.x || this.y) { this.x = this.y = 0; this.el.style.transform = ""; } }
}

/** Wraps every word in a span of its own. Accents and formulas keep their elements, screen readers keep the sentence. */
function words(root: HTMLElement) {
  const out: HTMLElement[] = [], texts: Text[] = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) texts.push(walk.currentNode as Text);
  for (const t of texts) {
    // The small 2 of a formula belongs to the word before it.
    if (t.parentElement!.closest(".sub2")) { out.push(t.parentElement as HTMLElement); continue; }
    t.replaceWith(...t.data.split(/(\s+)/).filter(Boolean).map((part) => {
      if (!part.trim()) return part;
      const s = document.createElement("span");
      s.className = "scrub-word"; s.textContent = part;
      out.push(s);
      return s;
    }));
  }
  return out;
}

/* ── Hero: the headline rises word by word as the preloader lifts ── */
function hero() {
  const el = $(".hero"), h1 = $(".hero h1");
  if (!el || !h1) return;
  const light = () => el.classList.add("is-lit");
  if (reducedMotion()) return light();
  // Each word gets a mask with room for descenders and the tails of the italics; CSS moves it, on the compositor.
  words(h1).forEach((w, i) => {
    const inner = document.createElement("span");
    inner.textContent = w.textContent; inner.style.setProperty("--i", String(i));
    w.className = "rise-word"; w.replaceChildren(inner);
  });
  h1.classList.add("is-split");
  const root = document.documentElement;
  if (root.classList.contains("intro") && !root.classList.contains("intro-lift")) addEventListener("intro:lift", light, { once: true });
  else void document.fonts.ready.then(() => requestAnimationFrame(light));
}

/* ── About: the statement lights up as it is read ── */
function statement() {
  const el = $(".about-statement");
  if (!el) return;
  const list = words(el), last = new Float32Array(list.length).fill(1), box = { at: 0, h: 0 };
  onMeasure(() => { const r = el.getBoundingClientRect(); box.at = r.top + scrollY; box.h = r.height; });
  onFrame(() => {
    if (!inView("about", 200) && last[0] === 1) return;
    // From the lower edge of the window to just above its middle, a few words at a time.
    const top = box.at - page.y, p = reducedMotion() ? 1 : clamp((page.h * 0.94 - top) / (page.h * 0.44 + box.h * 0.6), 0, 1), n = list.length, soft = 7;
    for (let i = 0; i < n; i++) {
      const v = 0.22 + 0.78 * clamp((p * (n + soft) - i) / soft, 0, 1);
      if (Math.abs(v - last[i]) < 0.03 && !((v === 1 || v === 0.22) && last[i] !== v)) continue;
      last[i] = v;
      list[i].style.opacity = v === 1 ? "" : v.toFixed(3);
    }
  });
}

/* ── Depth, Prelude, Footer: lines of type that drift against the scroll ── */
function drift() {
  const [quantum, security, systems] = $$(".depth-words > span").map((el) => new Mover(el));
  const theory = $(".prelude h2 > span"), [running, live] = $$(".prelude h2 > em").map((el) => new Mover(el)), first = theory && new Mover(theory);
  const mark = $(".mono-mark"), brand = mark && new Mover(mark);
  onFrame(() => {
    const vw = page.flat ? 0 : page.w / 100, { depth, prelude } = page.p;
    if (inView("depth")) {
      quantum?.to((-2.5 + 6 * depth) * vw);
      security?.to((3.5 - 7.5 * depth) * vw);
      systems?.to((-2 + 4.5 * depth) * vw);
    } else { quantum?.rest(); security?.rest(); systems?.rest(); }
    if (inView("prelude")) {
      // The sentence closes in from both sides and keeps opening a little while the stage is held.
      const far = 1 - smooth(0.66, 1.12, 1 - page.rects.prelude.top / page.h);
      first?.to((-4 * far - 0.6 * prelude) * vw);
      running?.to((-6 * far - 0.6 * prelude) * vw);
      live?.to((6 * far + 0.6 * prelude) * vw);
    } else { first?.rest(); running?.rest(); live?.rest(); }
    const c = page.rects.contact;
    if (brand && inView("contact")) brand.to(0, reducedMotion() ? 0 : -24 + 48 * clamp(c.top / page.h, 0, 1));
  });
}

/* ── Honors: two rows of tools that run with the scroll and turn round with it ── */
function marquee() {
  const rows = $$(".tools-row").map((el, i) => ({ el, home: i ? 1 : -1, at: 0, half: 1, pace: i ? 21 : 25 }));
  if (!rows.length || reducedMotion()) return;
  let end = 0, way = 1;
  onMeasure(() => { for (const r of rows) r.half = (r.el.firstElementChild as HTMLElement).offsetWidth || 1; end = rows[0].el.parentElement!.getBoundingClientRect().bottom + scrollY; });
  onFrame(() => {
    if (motion.paused || !inView("honors") || end < page.y) return;
    const v = page.velocity;
    if (Math.abs(v) > 1.5) way = damp(way, Math.sign(v), 4); else way = damp(way, way < 0 ? -1 : 1, 2);
    for (const r of rows) {
      r.at += r.home * way * r.pace * (1 + clamp(Math.abs(v) * 0.12, 0, 4.5)) * page.dt;
      const x = ((r.at % r.half) - r.half) % r.half;
      r.el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
    }
  });
}

/* ── Cards that tip towards the pointer, with a rim of gold light ── */
interface Tilt { el: HTMLElement; sheen: HTMLElement; glow: HTMLElement; x: number; y: number; w: number; h: number; tx: number; ty: number; rx: number; ry: number; lift: number; on: boolean }
function tilt() {
  if (!finePointer() || reducedMotion()) return;
  const live = new Set<Tilt>();
  for (const el of $$("[data-tilt]")) {
    const sheen = document.createElement("i"), glow = document.createElement("i");
    sheen.className = "sheen"; sheen.setAttribute("aria-hidden", "true"); sheen.append(glow); el.append(sheen);
    const t: Tilt = { el, sheen, glow, x: 0, y: 0, w: 1, h: 1, tx: 0, ty: 0, rx: 0, ry: 0, lift: 0, on: false };
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || motion.paused) return;
      const r = el.getBoundingClientRect(); // once per visit, in the event and not in the frame
      Object.assign(t, { x: r.left, y: r.top + page.y, w: r.width, h: r.height, on: true });
      live.add(t);
    });
    el.addEventListener("pointermove", (e) => { t.tx = clamp(((e.clientX - t.x) / t.w) * 2 - 1, -1, 1); t.ty = clamp(((e.clientY + page.y - t.y) / t.h) * 2 - 1, -1, 1); }, { passive: true });
    el.addEventListener("pointerleave", () => { t.on = false; t.tx = t.ty = 0; });
  }
  onFrame(() => {
    // While the page flies past, cards only slip under a resting pointer. They tip once it slows down.
    const calm = Math.abs(page.velocity) < 4;
    for (const t of live) {
      const on = t.on && calm;
      if (t.on && !on && !t.lift) continue;
      t.rx = damp(t.rx, on ? -t.ty * 4.5 : 0, 9); t.ry = damp(t.ry, on ? t.tx * 5.5 : 0, 9); t.lift = damp(t.lift, on ? 1 : 0, 9);
      if (t.on && !on && t.lift < 0.004) { t.lift = t.rx = t.ry = 0; t.el.style.transform = t.sheen.style.opacity = ""; continue; }
      if (!t.on && t.lift < 0.004) { live.delete(t); t.el.style.transform = t.sheen.style.opacity = ""; continue; }
      t.el.style.transform = `perspective(900px) rotateX(${t.rx.toFixed(3)}deg) rotateY(${t.ry.toFixed(3)}deg) translate3d(0, ${(-3 * t.lift).toFixed(2)}px, 0)`;
      t.sheen.style.opacity = t.lift.toFixed(3);
      t.glow.style.transform = `translate3d(${(t.ry * 9).toFixed(1)}%, ${(-t.rx * 11).toFixed(1)}%, 0)`;
    }
  });
}

/* ── Primary buttons lean towards the pointer, six pixels at most ── */
function magnets() {
  if (!finePointer() || reducedMotion()) return;
  const live = new Set<{ el: HTMLElement; x: number; y: number; tx: number; ty: number }>();
  for (const el of $$("[data-magnetic]")) {
    const m = { el, x: 0, y: 0, tx: 0, ty: 0 };
    let r = { x: 0, y: 0, w: 1, h: 1 };
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; const b = el.getBoundingClientRect(); r = { x: b.left, y: b.top + page.y, w: b.width, h: b.height }; live.add(m); });
    el.addEventListener("pointermove", (e) => { m.tx = clamp(((e.clientX - r.x) / r.w - 0.5) * 12, -6, 6); m.ty = clamp(((e.clientY + page.y - r.y) / r.h - 0.5) * 12, -6, 6); }, { passive: true });
    el.addEventListener("pointerleave", () => { m.tx = m.ty = 0; });
  }
  onFrame(() => {
    for (const m of live) {
      m.x = damp(m.x, m.tx, 12); m.y = damp(m.y, m.ty, 12);
      const home = !m.tx && !m.ty && Math.hypot(m.x, m.y) < 0.05;
      // `translate` and not `transform`: the entrance of the same button already uses that one.
      m.el.style.translate = home ? "" : `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
      if (home) live.delete(m);
    }
  });
}

/* ── Lab: one gold line slides under the chosen tab ── */
function labLine() {
  const line = $<HTMLElement>("[data-lab-line]"), tabs = $$("[data-lab-tab]");
  if (!line) return;
  let spots: { x: number; y: number; w: number }[] = [];
  const move = () => {
    const s = spots[tabs.findIndex((t) => t.getAttribute("aria-selected") === "true")];
    if (s) line.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) scaleX(${s.w / 100})`;
  };
  onMeasure(() => { spots = tabs.map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth })); move(); });
  addEventListener("lab:tab", move);
}

export function initKinetic() {
  hero(); statement(); drift(); marquee(); tilt(); magnets(); labLine();
}
