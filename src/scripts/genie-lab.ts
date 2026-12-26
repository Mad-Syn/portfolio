import type { ForegroundCanvas } from "./gl/ForegroundCanvas";
import { tick } from "./SoundEngine";
import { $, $$, clamp, reducedMotion } from "./util";

/** The desktop pours in 840 ms and comes back in 760; every preset keeps that ratio. */
const MINIMIZE_MS = 840, RESTORE = 760 / 840;
let play = () => {}, redraw = () => {}, settle = () => {};
export const playGenie = () => play();
/** The lab panel was hidden until now, so its size may have changed. */
export const refreshGenie = () => redraw();
/** Another tab covers the exhibit: a running animation jumps to its end instead of drawing where nobody sees it. */
export const pauseGenie = () => settle();

export function genieWithoutGl() {
  const root = $("[data-genie]");
  if (!root) return;
  $(".genie-off", root)!.hidden = false;
  $$<HTMLButtonElement>("[data-genie-toggle], [data-genie-range], [data-genie-ms]", root).forEach((b) => (b.disabled = true));
}

/** Everything here is the exhibit's behaviour; `gl` only turns numbers into pixels. */
export function initGenieLab(gl: ForegroundCanvas) {
  const root = $("[data-genie]")!, canvas = $<HTMLCanvasElement>("[data-genie-canvas]", root)!, ctx = canvas.getContext("2d")!;
  const button = $<HTMLButtonElement>("[data-genie-toggle]", root)!, range = $<HTMLInputElement>("[data-genie-range]", root)!;
  const phase = $("[data-genie-phase]", root)!, slot = $<HTMLButtonElement>("[data-genie-slot]", root)!;

  // Window rectangle in 0..1 of the screen. The screen is 16:10 and so is the window, so width equals height.
  const SIZE = 0.6, HOME = { x: 0.2, y: 0.08 }, win = { ...HOME };
  let p = 0, raf = 0, ms = MINIMIZE_MS;
  const draw = (value = p) => {
    p = value;
    const c = canvas.getBoundingClientRect(), s = slot.getBoundingClientRect();
    if (c.width) gl.drawGenie(ctx, { progress: p, win: [win.x, win.y, SIZE, SIZE], target: [(s.left + s.width / 2 - c.left) / c.width, (s.top - c.top) / c.height, s.width / c.width, (s.bottom - c.top) / c.height] });
    range.value = String(Math.round(p * 1000));
    root.style.setProperty("--p", String(p));
    phase.textContent = p <= 0 ? "open" : p < 0.36 ? `pinch ${p.toFixed(2)}` : p < 0.92 ? `slide ${p.toFixed(2)}` : p < 1 ? `seat ${p.toFixed(2)}` : "docked";
    button.textContent = p > 0.5 ? "Restore" : "Minimize";
    slot.style.setProperty("--fill", p > 0.9 ? "1" : "0");
    // Once docked the canvas steps aside, so the dock slot itself takes the click.
    canvas.style.pointerEvents = p >= 1 ? "none" : "";
    root.dataset.genieState = p <= 0 ? "open" : p >= 1 ? "docked" : "moving";
  };
  /** Eases the window and the progress together; every gesture ends here. */
  const animate = (to: number, target: { x: number; y: number } | null, length: number) => {
    cancelAnimationFrame(raf);
    tick("genie");
    const from = p, start = { ...win };
    let done = false;
    const place = (k: number) => { done = k >= 1; if (target) { win.x = start.x + (target.x - start.x) * k; win.y = start.y + (target.y - start.y) * k; } draw(from + (to - from) * k); };
    if (reducedMotion()) return place(1);
    const t0 = performance.now();
    const step = (t: number) => { const k = clamp((t - t0) / length, 0, 1); place(0.5 - 0.5 * Math.cos(Math.PI * k)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    settle = () => { if (done) return; cancelAnimationFrame(raf); place(1); };
  };
  const minimize = () => animate(1, null, ms * (1 - p)), restore = () => animate(0, HOME, ms * RESTORE * Math.max(p, 0.35));
  play = () => (p > 0.5 ? restore() : minimize());
  redraw = () => draw();

  button.addEventListener("click", play);
  slot.addEventListener("click", restore);
  // A preset sets the speed and shows it straight away.
  const presets = $$<HTMLButtonElement>("[data-genie-ms]", root);
  presets.forEach((b) => b.addEventListener("click", () => { ms = Number(b.dataset.genieMs); presets.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); play(); }));
  range.addEventListener("input", () => { cancelAnimationFrame(raf); settle = () => {}; draw(Number(range.value) / 1000); tick("detent"); });

  type Point = { x: number; y: number };
  const uv = (e: MouseEvent): Point => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const inside = (q: Point) => p < 0.02 && q.x > win.x && q.x < win.x + SIZE && q.y > win.y && q.y < win.y + SIZE;
  /** Traffic lights sit in the top-left 14% of the title bar. */
  const onLight = (q: Point) => inside(q) && q.x < win.x + SIZE * 0.15 && q.y < win.y + SIZE * 0.115;
  let held: { dx: number; dy: number } | null = null;
  canvas.addEventListener("pointermove", (e) => {
    const q = uv(e);
    if (!held) { canvas.style.cursor = onLight(q) ? "pointer" : inside(q) ? "grab" : "default"; return; }
    win.x = clamp(q.x - held.dx, -0.12, 1.12 - SIZE);
    win.y = clamp(q.y - held.dy, 0.01, 0.62);
    draw(0);
  });
  canvas.addEventListener("pointerdown", (e) => {
    const q = uv(e);
    if (onLight(q)) return minimize();
    if (!inside(q)) return;
    cancelAnimationFrame(raf); settle = () => {};
    held = { dx: q.x - win.x, dy: q.y - win.y };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  });
  const release = () => {
    if (!held) return;
    held = null;
    canvas.style.cursor = "grab";
    // Dropped low enough to touch the dock: pour it in from right where it was let go.
    if (win.y + SIZE > 0.88) minimize();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("dblclick", (e) => { if (inside(uv(e))) minimize(); });
  canvas.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
    if (move && p < 0.02) { e.preventDefault(); win.x = clamp(win.x + move[0], -0.12, 1.12 - SIZE); win.y = clamp(win.y + move[1], 0.01, 0.36); draw(0); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(); }
  });
  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr)); canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    draw();
  }).observe(canvas);
}
