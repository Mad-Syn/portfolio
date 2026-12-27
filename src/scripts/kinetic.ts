import { currentSky, inView, onFrame, onMeasure, page, type Sky } from "./ScrollDirector";
import { play } from "./SoundEngine";
import { $, $$, clamp, copyText, finePointer, motion, onView, reducedMotion } from "./util";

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

/** Puts every word of a heading behind a mask with room for descenders; CSS lets it rise, on the compositor. */
function masks(h: HTMLElement) {
  words(h).forEach((w, i) => {
    const inner = document.createElement("span");
    inner.textContent = w.textContent; inner.style.setProperty("--i", String(i));
    w.className = "rise-word"; w.replaceChildren(inner);
  });
  h.classList.add("is-split");
}
/* ── Every chapter heading rises the same way once it comes into view ── */
function headings() {
  if (reducedMotion()) return;
  for (const h of $$("[data-rise]")) {
    masks(h);
    const eye = onView((e) => { if (!e.isIntersecting && e.boundingClientRect.top > 0) return; h.classList.add("is-up"); eye.disconnect(); }, { rootMargin: "0px 0px -6% 0px" });
    eye.observe(h);
  }
}

/* ── Hero: the headline rises word by word as the preloader lifts ── */
function hero() {
  const el = $(".hero"), h1 = $(".hero h1");
  if (!el || !h1) return;
  const light = () => el.classList.add("is-lit");
  if (reducedMotion()) return light();
  masks(h1);
  const root = document.documentElement;
  if (root.classList.contains("intro") && !root.classList.contains("intro-lift")) addEventListener("intro:lift", light, { once: true });
  else void document.fonts.ready.then(() => requestAnimationFrame(light));
}

/* ── Hero: the note beside him. It follows the sky, answers every trick, and is gone before he gets up ── */
function note() {
  const box = $("[data-hero-note]"), say = $("[data-hero-say]"), line = $("[data-hero-line]"), foot = $(".hero-foot");
  if (!box || !say || !line) return;
  let sky: Sky = currentSky(), back = 0, want = (line.textContent = say.dataset[sky]!), turning = false;
  /** Lifts off, changes the words while nobody can read them, and is written anew. */
  const tell = (key: string) => {
    want = say.dataset[key]!;
    clearTimeout(back);
    box.classList.toggle("is-told", !(key in page.sky));
    if (!(key in page.sky)) back = window.setTimeout(() => tell(sky), key === "overdrive" ? 3400 : 2600);
    if (turning || line.textContent === want) return;
    if (reducedMotion()) { line.textContent = want; return; }
    turning = true;
    say.animate({ opacity: [1, 0], translate: ["0 0", "0 -6px"] }, { duration: 130, easing: "ease-in", fill: "forwards" }).finished.then((out) => {
      // Whatever was asked for last, however fast somebody clicks through the skies.
      line.textContent = want; turning = false;
      say.animate({ opacity: [0, 1], translate: ["0 10px", "0 0"], scale: [0.94, 1] }, { duration: 560, easing: "cubic-bezier(0.32, 1.5, 0.42, 1)" });
      out.cancel();
    }, () => { turning = false; });
  };
  addEventListener("sky", (e) => tell((sky = (e as CustomEvent<Sky>).detail)));
  addEventListener("trick", (e) => tell((e as CustomEvent<string>).detail));
  let was = -1;
  onFrame(() => {
    const t = smooth(0.02, 0.18, page.y / Math.max(1, page.rects.hero.height));
    if (t === was || (Math.abs(t - was) < 0.004 && t > 0 && t < 1)) return;
    if ((t === 1) !== (was === 1)) box.style.visibility = t === 1 ? "hidden" : "";
    was = t;
    box.style.opacity = t ? (1 - t).toFixed(3) : "";
    // The sky switch goes with it: he passes right over that corner on his way to About. On a phone he stays, and so does the switch.
    if (foot && !page.flat) { foot.style.opacity = box.style.opacity; foot.style.visibility = box.style.visibility; }
    box.style.transform = t && !reducedMotion() ? `translate3d(0, ${(-14 * t).toFixed(2)}px, 0)` : "";
  });
}

/* ── Depth: three large words slide past each other behind him ── */
function depth() {
  const list = $$("[data-depth-word]").map((el) => ({ way: Number(el.dataset.depthWord), move: new Mover(el, 0.25) }));
  onFrame(() => {
    if (!list.length || !inView("depth")) return;
    const r = page.rects.depth, at = reducedMotion() || page.flat ? 0.5 : clamp((page.h - r.top) / (page.h + r.height), 0, 1);
    for (const w of list) w.move.to(w.way * (at - 0.5) * page.w * 0.34);
  });
}

/* ── About: the statement lights up as it is read ── */
function statement() {
  const el = $(".about-statement");
  if (!el) return;
  const list = words(el), n = list.length, soft = 5, box = { at: 0, h: 0 }, last = new Float32Array(n).fill(1);
  onMeasure(() => { const r = el.getBoundingClientRect(); box.at = r.top + scrollY; box.h = r.height; });
  // Words before the window are lit, words after it are dim, and only the few between are fading. Each frame touches the stretch the
  // window has moved across and nothing else.
  let head = n + soft;
  onFrame(() => {
    // From the lower edge of the window to just above its middle, a few words at a time.
    const top = box.at - page.y, p = reducedMotion() ? 1 : clamp((page.h * 0.94 - top) / (page.h * 0.44 + box.h * 0.6), 0, 1), next = p * (n + soft);
    if (next === head) return;
    const lo = Math.max(0, Math.floor(Math.min(head, next) - soft)), hi = Math.min(n - 1, Math.ceil(Math.max(head, next)));
    head = next;
    for (let i = lo; i <= hi; i++) {
      const v = 0.22 + 0.78 * clamp((next - i) / soft, 0, 1);
      if (Math.abs(v - last[i]) < 0.03 && !((v === 1 || v === 0.22) && last[i] !== v)) continue;
      last[i] = v;
      list[i].style.opacity = v === 1 ? "" : v.toFixed(3);
    }
  });
}

/* ── Footer: the large mark drifts against the scroll ── */
function drift() {
  const mark = $(".mono-mark"), brand = mark && new Mover(mark);
  onFrame(() => { if (brand && inView("contact")) brand.to(reducedMotion() ? 0 : -70 * clamp(page.rects.contact.top / page.h, 0, 1), reducedMotion() ? 0 : 56 * clamp(page.rects.contact.top / page.h, 0, 1)); });
}

/* ── Cards that tip towards the pointer, with a rim of gold light ── */
interface Tilt { el: HTMLElement; sheen: HTMLElement; glow: HTMLElement; x: number; y: number; w: number; h: number; tx: number; ty: number; rx: number; ry: number; lift: number; on: boolean; /** The pointer, and whether it lies on a corner the card has just tipped away from. */ px: number; py: number; loose: boolean }
function tilt() {
  if (!finePointer() || reducedMotion()) return;
  const live = new Set<Tilt>();
  const aim = (t: Tilt, e: PointerEvent) => { t.px = e.clientX; t.py = e.clientY; t.tx = clamp(((e.clientX - t.x) / t.w) * 2 - 1, -1, 1); t.ty = clamp(((e.clientY + page.y - t.y) / t.h) * 2 - 1, -1, 1); };
  const drop = (t: Tilt) => { t.on = t.loose = false; t.tx = t.ty = 0; };
  /** Inside the place the card takes up while it lies flat. */
  const within = (t: Tilt) => t.px >= t.x && t.px <= t.x + t.w && t.py + page.y >= t.y && t.py + page.y <= t.y + t.h;
  for (const el of $$("[data-tilt]")) {
    const sheen = document.createElement("i"), glow = document.createElement("i");
    sheen.className = "sheen"; sheen.setAttribute("aria-hidden", "true"); sheen.append(glow); el.append(sheen);
    const t: Tilt = { el, sheen, glow, x: 0, y: 0, w: 1, h: 1, tx: 0, ty: 0, rx: 0, ry: 0, lift: 0, on: false, px: 0, py: 0, loose: false };
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || motion.paused) return;
      if (t.loose) { t.loose = false; return; }
      const r = el.getBoundingClientRect(); // once per visit, in the event and not in the frame
      Object.assign(t, { x: r.left, y: r.top + page.y, w: r.width, h: r.height, on: true });
      live.add(t);
    });
    el.addEventListener("pointermove", (e) => aim(t, e), { passive: true });
    // A tipped card draws its round corner away from under the pointer. If that alone ended the visit, it would fall back, catch the
    // pointer and tip again, for ever. So as long as only the ground behind the card shows there, the visit goes on.
    el.addEventListener("pointerleave", (e) => { t.px = e.clientX; t.py = e.clientY; if (t.on && e.relatedTarget instanceof Node && e.relatedTarget.contains(el) && within(t)) t.loose = true; else drop(t); });
  }
  addEventListener("pointermove", (e) => { for (const t of live) if (t.loose) { aim(t, e); if (!within(t) || !(e.target instanceof Node && e.target.contains(t.el))) drop(t); } }, { passive: true });
  onFrame(() => {
    // While the page flies past, cards only slip under a resting pointer. They tip once it slows down.
    const calm = Math.abs(page.velocity) < 4;
    for (const t of live) {
      if (t.loose && (motion.paused || !within(t))) drop(t);
      const on = t.on && calm;
      if (t.on && !on && !t.lift) continue;
      t.rx = damp(t.rx, on ? -t.ty * 5.5 : 0, 9); t.ry = damp(t.ry, on ? t.tx * 7 : 0, 9); t.lift = damp(t.lift, on ? 1 : 0, 9);
      if (t.on && !on && t.lift < 0.004) { t.lift = t.rx = t.ry = 0; t.el.style.transform = t.sheen.style.opacity = ""; continue; }
      if (!t.on && t.lift < 0.004) { live.delete(t); t.el.style.transform = t.sheen.style.opacity = ""; continue; }
      t.el.style.transform = `perspective(900px) rotateX(${t.rx.toFixed(3)}deg) rotateY(${t.ry.toFixed(3)}deg) translate3d(0, ${(-5 * t.lift).toFixed(2)}px, 0)`;
      t.sheen.style.opacity = t.lift.toFixed(3);
      // The light lies right under the pointer: half the card each way, in shares of a glow that is 160 % of it.
      t.glow.style.transform = `translate3d(${((t.ry / 7) * 31).toFixed(1)}%, ${((-t.rx / 5.5) * 31).toFixed(1)}%, 0)`;
    }
  });
}

/* ── Primary buttons lean towards the pointer, nine pixels at most ── */
function magnets() {
  if (!finePointer() || reducedMotion()) return;
  const live = new Set<{ el: HTMLElement; x: number; y: number; tx: number; ty: number }>();
  for (const el of $$("[data-magnetic]")) {
    const m = { el, x: 0, y: 0, tx: 0, ty: 0 };
    let r = { x: 0, y: 0, w: 1, h: 1 };
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; const b = el.getBoundingClientRect(); r = { x: b.left, y: b.top + page.y, w: b.width, h: b.height }; live.add(m); });
    el.addEventListener("pointermove", (e) => { m.tx = clamp(((e.clientX - r.x) / r.w - 0.5) * 18, -9, 9); m.ty = clamp(((e.clientY + page.y - r.y) / r.h - 0.5) * 18, -9, 9); }, { passive: true });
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

/* ── Segmented controls ── */
/** Lab: two tabs of one width, so the highlight needs only a step number and CSS springs it there. */
function labTabs() {
  const row = $("[data-lab-tabs]"), tabs = $$("[data-lab-tab]");
  addEventListener("lab:tab", () => row?.style.setProperty("--at", String(Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true")))));
}

/** For entries of different widths: one pill lies behind the chosen one. It takes the new size at once and springs over from the old
 *  place, so only a transform ever runs. The row is measured when the choice changes, never in a frame. */
export function glide(row: HTMLElement | null, attr: "aria-pressed" | "aria-current") {
  if (!row) return;
  const pill = document.createElement("i");
  pill.className = "glide"; pill.setAttribute("aria-hidden", "true");
  row.append(pill);
  row.classList.add("has-glide");
  let was: { x: number; y: number; w: number; h: number } | null = null;
  const move = () => {
    const el = row.querySelector<HTMLElement>(`[${attr}="true"]`);
    if (!el?.offsetWidth) { if (!el) pill.style.opacity = "0"; was = null; return; }
    const at = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    if (was && was.x === at.x && was.w === at.w && was.y === at.y) return;
    pill.style.cssText = `width:${at.w}px;height:${at.h}px;transform:translate3d(${at.x}px,${at.y}px,0)`;
    if (was && !reducedMotion()) pill.animate({ transform: [`translate3d(${was.x}px,${was.y}px,0) scale(${was.w / at.w}, ${was.h / at.h})`, `translate3d(${at.x}px,${at.y}px,0)`] }, { duration: 520, easing: "cubic-bezier(0.32, 1.32, 0.42, 1)" });
    was = at;
  };
  new MutationObserver(move).observe(row, { subtree: true, attributes: true, attributeFilter: [attr] });
  // Also when a dialog opens or the fonts arrive: then the row gets its size.
  new ResizeObserver(() => { was = null; move(); }).observe(row);
}

/* ── Copy: the word turns into a tick, and a handful of gold and emerald sparks fly off the button ── */
const SPARKS = 12, INKS = ["#d4b475", "#f0d99e", "#45b48d", "#b8934f"];
function sparks(b: HTMLElement) {
  for (let i = 0; i < SPARKS; i++) {
    const s = document.createElement("i"), a = (i / SPARKS) * Math.PI * 2 + (i % 2) * 0.24, far = 38 + ((i * 7) % 5) * 3.6, x = Math.cos(a) * far * 1.15, y = Math.sin(a) * far * 0.8;
    s.className = "spark"; s.setAttribute("aria-hidden", "true"); s.style.background = INKS[i % INKS.length];
    b.append(s);
    s.animate({ transform: ["translate3d(0, 0, 0) scale(0.4)", `translate3d(${(x * 0.86).toFixed(1)}px, ${(y * 0.86).toFixed(1)}px, 0) scale(1) rotate(${i * 50}deg)`, `translate3d(${x.toFixed(1)}px, ${(y + 9).toFixed(1)}px, 0) scale(0.2) rotate(${i * 80}deg)`], opacity: [1, 1, 0] }, { duration: 650, easing: "cubic-bezier(0.16, 0.9, 0.36, 1)", fill: "forwards" }).finished.finally(() => s.remove());
  }
}
function copies() {
  for (const b of $$("[data-copy]")) {
    let timer = 0;
    b.addEventListener("click", async () => {
      const done = await copyText(b.dataset.copy!);
      play("copy");
      if (!done) return;
      clearTimeout(timer);
      b.classList.add("is-done");
      timer = window.setTimeout(() => b.classList.remove("is-done"), 1800);
      if (!reducedMotion()) sparks(b);
    });
  }
}

export function initKinetic() {
  hero(); headings(); note(); depth(); statement(); drift(); tilt(); magnets(); labTabs(); copies();
}
