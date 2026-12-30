import { CELL, G0, kwant, mend, ribbon, type Width } from "./quantum-model";
import { tick } from "./SoundEngine";
import { $, $$, clamp, onView, reducedMotion } from "./util";
import type { Engine } from "./wasm";

const TOP = 3.15, /** Four to every row of the thesis bands (5 meV), about one for every pixel: with one to a row the narrow resonances were cut off at different heights. */ POINTS = 961, BATCH = 8;
const REGIME = { gap: "2H gap, edge channels only", resonance: "Fabry–Pérot resonance", metal: "Metallic, bulk band open" };

export function initQuantumLab(engine: Engine) {
  const solve = engine.solve;
  const root = $("[data-quantum]"), canvas = $<HTMLCanvasElement>("[data-q-canvas]"), ctx = canvas?.getContext("2d");
  if (!root || !canvas || !ctx) return;
  const energy = $<HTMLInputElement>("[data-q-energy]", root)!, length = $<HTMLInputElement>("[data-q-length]", root)!;
  const widths = $$<HTMLButtonElement>("[data-q-width]", root), zoomBtn = $("[data-q-zoom]", root)!, badge = $("[data-q-regime]", root)!;
  const out = (k: string) => $(`[data-q-${k}]`, root)!;
  const state = { e: 0, cells: 12, n: "12" as Width, zoom: false };
  const span = () => (state.zoom ? 0.06 : 0.6);

  /* ── Curve: eases from the old shape to the new one ── */
  const curve = new Float32Array(POINTS), from = new Float32Array(POINTS), goal = new Float32Array(POINTS);
  let morph = 1, W = 0, H = 0;
  const clock = $("[data-q-ms]", root)!;
  $("[data-q-solver]", root)!.textContent = engine.wasm ? "Rust/WASM" : "TypeScript";
  /** One sweep takes a few microseconds, far below the browser's clock, so a batch is timed and divided. */
  const sweep = () => {
    let view: Float32Array = goal;
    const t0 = performance.now();
    for (let i = 0; i < BATCH; i++) view = engine.sweep(state.n, state.cells, -span(), span(), POINTS);
    clock.textContent = `${((performance.now() - t0) / BATCH).toFixed(3)} ms`;
    goal.set(view); mend(goal, state.n, -span(), span(), (e) => solve(state.n, state.cells, e).t);
  };
  let ink: Record<string, string> = {};
  const theme = () => {
    ink = { ink: "#0f0f0f", cyan: "#1f9ab8", soft: "rgba(31,154,184,.15)", muted: "#5c6468", line: "#e4e9eb", edge: "#9aa5aa", well: "#ffffff" };
  };

  /* ── Carriers, a snapshot: of those that reach the 2H channel, the share T / channels is in it or past it, the rest is on its way back.
     They stand still between two settings, so an untouched lab costs nothing. ── */
  const CARRIERS = 18;
  const carrier = (i: number, pass: number, a: number) => {
    const u = (i + 0.5) / CARRIERS, back = ((i * 7) % CARRIERS) / CARRIERS >= pass;
    return { x: back ? a * (0.04 + 0.90 * ((i * 0.618) % 1)) : u, back, lane: (i * 0.618 + 0.21) % 1 };
  };
  /** Left and right end of the axis. */
  const sides = () => (W < 460 ? [22, W - 34] : [34, W - 46]);
  const barrier = () => { const half = 0.06 + (state.cells / 50) * 0.24; return [0.5 - half, 0.5 + half]; };

  const draw = () => {
    if (!W) return;
    const small = W < 460, [L, R] = sides(), /* Where there is little room, the curve gets all of it. */ strip = H > 230, stripY = 2, stripH = clamp(H * 0.13, 20, 74), under = stripY + stripH + 17, T0 = strip ? under + (small ? 26 : 40) : 24, B = H - (small ? 32 : 42);
    const X = (e: number) => L + ((e / span() + 1) / 2) * (R - L), Y = (t: number) => B - (t / TOP) * (B - T0);
    ctx.clearRect(0, 0, W, H);
    const font = (px: number) => { ctx.font = `500 ${px}px "JetBrains Mono Variable", monospace`; }; font(small ? 11 : 13);

    // Device: 1T lead | 2H channel | 1T lead
    if (strip) {
    const [a, b] = barrier(), sx = (u: number) => L + u * (R - L);
    ctx.fillStyle = ink.soft;
    ctx.beginPath(); ctx.rect(L, stripY, R - L, stripH); ctx.fill();
    ctx.fillStyle = ink.well;
    ctx.beginPath(); ctx.rect(sx(a), stripY - 1, sx(b) - sx(a), stripH + 2); ctx.fill();
    ctx.strokeStyle = ink.edge; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(sx(a) + 0.5, stripY - 0.5, sx(b) - sx(a) - 1, stripH + 1); ctx.stroke();
    const { t: open } = solve(state.n, state.cells, state.e), pass = clamp(open / Math.max(2, Math.ceil(open)), 0.03, 1);
    for (let i = 0; i < CARRIERS; i++) {
      const c = carrier(i, pass, a), y = stripY + stripH * (0.16 + c.lane * 0.68);
      ctx.globalAlpha = c.x > a && c.x < b ? 0.55 : 0.95;
      ctx.fillStyle = c.back ? ink.ink : ink.cyan;
      ctx.beginPath(); ctx.arc(sx(c.x), y, small ? 1.9 : 2.5, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink.muted; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillText("1T lead", sx(a / 2), under); ctx.fillText("2H", sx(0.5), under); ctx.fillText("1T lead", sx((1 + b) / 2), under);
    }

    // One scale, two units: T on the left, the same height as G on the right.
    ctx.fillStyle = ink.muted; ctx.lineWidth = 1; ctx.textBaseline = "middle";
    for (let t = 0; t <= 3; t++) {
      ctx.strokeStyle = t ? ink.line : ink.edge;
      ctx.beginPath(); ctx.moveTo(L, Math.round(Y(t)) + 0.5); ctx.lineTo(R, Math.round(Y(t)) + 0.5); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(String(t), L - 9, Y(t));
      ctx.textAlign = "left"; ctx.fillText(String(Math.round(t * G0)), R + 9, Y(t));
    }
    ctx.textAlign = "right"; ctx.fillText("T", L - 9, T0 - 16);
    ctx.textAlign = "left"; ctx.fillText("µS", R + 9, T0 - 16);
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    for (const f of small ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1]) {
      const e = f * span();
      ctx.fillText(state.zoom ? `${Math.round(e * 1000)}`.replace("-", "−") : e.toFixed(1).replace("-", "−"), X(e), B + 17);
    }
    // E − E_F: the F stands a little lower, as in the thesis.
    { const y = B + (small ? 30 : 37), unit = state.zoom ? ", meV" : ", eV", px = small ? 11 : 13, a = ctx.measureText("E − E").width, c = ctx.measureText(unit).width, f = a * 0.15, x = X(0) - (a + f + c) / 2; ctx.textAlign = "left"; ctx.fillText("E − E", x, y); font(px * 0.72); ctx.fillText("F", x + a + 1, y + px * 0.24); font(px); ctx.fillText(unit, x + a + f, y); ctx.textAlign = "center"; }

    // The calibrated window, so the rest reads as extrapolation.
    if (!state.zoom) {
      ctx.fillStyle = ink.soft; ctx.fillRect(X(-0.06), T0, X(0.06) - X(-0.06), B - T0);
      ctx.fillStyle = ink.muted; ctx.fillText("calibrated", X(0), T0 - 4);
    }

    // T(E), filled up to the cursor.
    const e = clamp(state.e, -span(), span()), cx = X(e);
    const px = (i: number) => L + (i / (POINTS - 1)) * (R - L);
    const path = () => { ctx.beginPath(); for (let i = 0; i < POINTS; i++) i ? ctx.lineTo(px(i), Y(curve[i])) : ctx.moveTo(px(i), Y(curve[i])); };
    ctx.save();
    ctx.beginPath(); ctx.rect(L, 0, cx - L, H); ctx.clip();
    path(); ctx.lineTo(R, B); ctx.lineTo(L, B); ctx.closePath();
    ctx.fillStyle = ink.soft; ctx.fill();
    ctx.restore();
    path(); ctx.strokeStyle = ink.cyan; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();

    // Thesis points for this geometry.
    const dots = state.zoom ? kwant(state.n, state.cells) : undefined;
    dots?.forEach((d) => { ctx.beginPath(); ctx.arc(X(d.e), Y(d.t), 3.6, 0, 7); ctx.fillStyle = ink.ink; ctx.fill(); ctx.strokeStyle = ink.well; ctx.lineWidth = 1.5; ctx.stroke(); });
    if (state.zoom) {
      ctx.textAlign = "left"; ctx.fillStyle = ink.cyan; ctx.fillRect(L + 4, T0 - 9, 14, 2);
      ctx.fillStyle = ink.muted; ctx.fillText("model", L + 24, T0 - 4);
      if (dots) { const at = L + 24 + ctx.measureText("model").width + 18; ctx.fillStyle = ink.ink; ctx.beginPath(); ctx.arc(at, T0 - 8, 3.6, 0, 7); ctx.fill(); ctx.fillStyle = ink.muted; ctx.fillText("Kwant, thesis", at + 9, T0 - 4); }
      else ctx.fillText("Kwant points exist at 12, 24 and 36 cells", L + 24 + ctx.measureText("model").width + 14, T0 - 4);
    }

    // Cursor
    const y = Y(solve(state.n, state.cells, e).t);
    ctx.strokeStyle = ink.cyan; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, T0); ctx.lineTo(cx, B); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, morph < 1 ? Y(curve[Math.round(((e / span() + 1) / 2) * (POINTS - 1))]) : y, 6, 0, 7);
    ctx.fillStyle = ink.cyan; ctx.fill(); ctx.strokeStyle = ink.well; ctx.lineWidth = 3; ctx.stroke();
  };

  const minus = (v: string) => v.replace("-", "−");
  const read = () => {
    const { t, regime } = solve(state.n, state.cells, state.e), nm = state.cells * CELL;
    out("e").textContent = `${minus((Math.abs(state.e) < 5e-4 ? 0 : state.e).toFixed(3))} eV`;
    out("t").textContent = t.toFixed(3);
    out("g").textContent = `${(t * G0).toFixed(3)} µS`;
    out("lnm").textContent = `${nm.toFixed(1)} nm`;
    out("wnm").textContent = `${ribbon(state.n).nm.toFixed(2)} nm`;
    badge.textContent = REGIME[regime];
    badge.dataset.tone = regime;
    energy.setAttribute("aria-valuetext", `${state.e.toFixed(3)} electronvolts, transmission ${t.toFixed(2)}, conductance ${(t * G0).toFixed(1)} microsiemens, ${REGIME[regime]}`);
    length.setAttribute("aria-valuetext", `${state.cells} cells, ${nm.toFixed(1)} nanometers`);
  };

  /* ── The loop runs for the 0.28 s in which one curve turns into the next, and only then ── */
  let id = 0, last = 0, onScreen = false;
  const alive = () => onScreen && !document.hidden && morph < 1;
  const frame = (now: number) => {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    if (morph < 1) {
      morph = Math.min(1, morph + dt / 0.28);
      const k = 1 - (1 - morph) ** 3;
      for (let i = 0; i < POINTS; i++) curve[i] = from[i] + (goal[i] - from[i]) * k;
    }
    draw();
    id = alive() ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!id && alive()) { last = performance.now(); id = requestAnimationFrame(frame); } };
  const reshape = () => {
    from.set(curve); sweep();
    morph = reducedMotion() || !onScreen ? 1 : 0;
    if (morph === 1) curve.set(goal);
    read(); draw(); wake();
  };
  const setE = (e: number) => { state.e = clamp(e, -span(), span()); energy.value = String(state.e); read(); draw(); };
  const setN = (n: Width) => {
    state.n = n;
    widths.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.qWidth === n)));
  };
  const setZoom = (on: boolean) => {
    state.zoom = on;
    zoomBtn.setAttribute("aria-pressed", String(on));
    zoomBtn.textContent = on ? "Full range" : "Compare with Kwant";
    Object.assign(energy, { min: String(-span()), max: String(span()), step: on ? "0.001" : "0.005" });
    setE(state.e);
  };

  energy.addEventListener("input", () => { setE(Number(energy.value)); tick("detent"); });
  length.addEventListener("input", () => { state.cells = Number(length.value); reshape(); tick("detent"); });
  widths.forEach((b) => b.addEventListener("click", () => { setN(b.dataset.qWidth as Width); reshape(); }));
  zoomBtn.addEventListener("click", () => { setZoom(!state.zoom); reshape(); });
  $("[data-q-reset]", root)!.addEventListener("click", () => {
    state.cells = 12; length.value = "12";
    setN("12"); setE(0); reshape();
  });

  // Dragging across the plot moves the Fermi level. Vertical swipes still scroll the page.
  const point = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), [L, R] = sides();
    setE((((ev.clientX - r.left) - L) / (R - L) * 2 - 1) * span());
  };
  canvas.addEventListener("pointerdown", (ev) => { if (ev.button) return; canvas.setPointerCapture(ev.pointerId); point(ev); });
  canvas.addEventListener("pointermove", (ev) => { if (canvas.hasPointerCapture(ev.pointerId)) { point(ev); } });

  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }).observe(canvas);
  onView((en) => { onScreen = en.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener("visibilitychange", wake);
  void document.fonts.ready.then(draw);
  theme();
  sweep(); curve.set(goal); from.set(goal);
  read();
}
