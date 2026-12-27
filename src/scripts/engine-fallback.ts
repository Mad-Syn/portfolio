import { CELL, type Channel, model, type Solution, type Width } from "./quantum-model";
import { type Engine, PANELS, SKY_SIZE } from "./wasm";

/** The Rust engine again in TypeScript, for browsers that block WebAssembly. Same formulas, same buffers, nothing extra. */

/* ── quantum.rs ── */
/**
 * Each edge channel is a Fabry–Pérot cavity between the two 1T/2H interfaces:
 * T = 1 / (1 + F sin²(k(E)·L + φ)), F = 4(1 - D)/D², where D is how open one interface is.
 * k(E) comes from the thesis ribbon bands; D and φ of the two channels at the Fermi level are fitted to
 * the 300 Kwant points in the ±60 meV window. The other channels use a plain default.
 */
function edge(c: Channel, x: number, cells: number) {
  const at = x - c.i, j = Math.floor(at + 1e-9), f = Math.max(0, at - j);
  if (j < 0 || j >= c.k.length || (f > 1e-6 && j + 1 >= c.k.length)) return null;
  const mix = (a: (number | null)[]) => a[j]! + (f > 1e-6 ? (a[j + 1]! - a[j]!) * f : 0);
  const v = Math.max(0, mix(c.v)), D = Math.max(1e-3, (c.D * v) / (v + 0.004));
  return 1 / (1 + ((4 * (1 - D)) / (D * D)) * Math.sin(mix(c.k) * cells + c.phi) ** 2);
}

/** Bulk 2H valence subband: the textbook barrier. Decays as sinh² while closed, rings as sin² once open. */
function bulk(top: number, e: number, nm: number) {
  const V = 0.4, u = top - e, K = u + V;
  if (K <= 0) return 0;
  const q = 5.1232 * Math.sqrt(0.55 * Math.max(Math.abs(u), 1e-7));
  const s = u >= 0 ? Math.sin(q * nm) : Math.sinh(Math.min(q * nm, 40));
  return 1 / (1 + (V * V * s * s) / (4 * K * Math.max(Math.abs(u), 1e-7)));
}

function solve(n: Width, cells: number, e: number): Solution {
  const r = model.widths[n], x = (e - model.e0) / model.de;
  let t = 0, open = 0, best = 0;
  for (const c of r.channels) {
    const part = edge(c, x, cells);
    if (part === null) continue;
    t += part;
    open++;
    best += part;
  }
  for (const top of r.bulk) t += bulk(top, e, cells * CELL);
  // The last channel is the conduction band edge; above it, or below a valence top, the bulk itself conducts.
  const metal = r.bulk.some((top) => e < top) || edge(r.channels[r.channels.length - 1], x, cells) !== null;
  return { t, regime: metal ? "metal" : open && best / open > 0.93 ? "resonance" : "gap" };
}

/* ── noise.rs ── */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(seed, 0xc2b2ae3d);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
const unit = (h: number) => (h & 0xffff) / 65535, wrapTo = (v: number, f: number) => ((v % f) + f) % f;

function sky() {
  const S = SKY_SIZE, n = S * S, field = () => new Float32Array(n);
  const perlin = (out: Float32Array, f: number, seed: number, gain: number, warp?: [Float32Array, Float32Array, number]) => {
    const g = new Float32Array(f * f * 2), ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    for (let i = 0; i < f * f; i++) { const a = unit(hash(i % f, Math.floor(i / f), seed)) * Math.PI * 2; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
    for (let i = 0; i < n; i++) {
      const px = ((i % S) * f) / S + (warp ? warp[0][i] * warp[2] : 0), py = (Math.floor(i / S) * f) / S + (warp ? warp[1][i] * warp[2] : 0);
      const cx = Math.floor(px), cy = Math.floor(py), fx = px - cx, fy = py - cy, u = ease(fx);
      const x0 = wrapTo(cx, f), y0 = wrapTo(cy, f), x1 = (x0 + 1) % f, y1 = (y0 + 1) % f;
      const at = (gx: number, gy: number, dx: number, dy: number) => g[(gy * f + gx) * 2] * dx + g[(gy * f + gx) * 2 + 1] * dy;
      out[i] += lerp(lerp(at(x0, y0, fx, fy), at(x1, y0, fx - 1, fy), u), lerp(at(x0, y1, fx, fy - 1), at(x1, y1, fx - 1, fy - 1), u), ease(fy)) * gain;
    }
  };
  const worley = (out: Float32Array, f: number, seed: number, gain: number) => {
    for (let i = 0; i < n; i++) {
      const px = ((i % S) * f) / S, py = (Math.floor(i / S) * f) / S, cx = Math.floor(px), cy = Math.floor(py);
      let best = 1;
      for (let oy = -1; oy < 2; oy++) for (let ox = -1; ox < 2; ox++) {
        const h = hash(wrapTo(cx + ox, f), wrapTo(cy + oy, f), seed), dx = cx + ox - px + unit(h), dy = cy + oy - py + unit(h >>> 16);
        best = Math.min(best, dx * dx + dy * dy);
      }
      out[i] += (1 - Math.sqrt(best)) * gain;
    }
  };
  const normalize = (a: Float32Array) => { let lo = Infinity, hi = -Infinity; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n; i++) a[i] = (a[i] - lo) / (hi - lo); };
  const wx = field(), wy = field(), b = field(), r = field(), g = field();
  perlin(wx, 3, 31, 1); perlin(wy, 3, 57, 1); perlin(b, 4, 11, 1, [wx, wy, 1.5]); perlin(b, 9, 83, 0.22, [wy, wx, 1.2]);
  [[4, 0.62], [8, 0.3], [16, 0.15], [32, 0.07]].forEach(([f, k], i) => perlin(r, f, 101 + i, k));
  [[5, 0.46], [11, 0.24], [23, 0.1]].forEach(([f, k], i) => worley(r, f, 201 + i, k));
  [[13, 0.5], [27, 0.32], [55, 0.18]].forEach(([f, k], i) => worley(g, f, 301 + i, k));
  normalize(r); normalize(g);
  // Three wrapped box blurs each way, close to a Gaussian.
  let a = r.slice(); const rad = Math.floor(S / 20);
  for (let pass = 0; pass < 6; pass++) {
    const src = a, out = field(), along = pass % 2 === 0;
    const read = (line: number, k: number) => (along ? src[line * S + wrapTo(k, S)] : src[wrapTo(k, S) * S + line]);
    for (let line = 0; line < S; line++) {
      let sum = 0;
      for (let k = -rad; k <= rad; k++) sum += read(line, k);
      for (let k = 0; k < S; k++) { out[along ? line * S + k : k * S + line] = sum / (2 * rad + 1); sum += read(line, k + rad + 1) - read(line, k - rad); }
    }
    a = out;
  }
  const px = new Uint8Array(n * 4), byte = (v: number) => clamp01(v) * 255 + 0.5;
  for (let i = 0; i < n; i++) { px[i * 4] = byte(r[i]); px[i * 4 + 1] = byte(g[i]); px[i * 4 + 2] = byte(0.5 + b[i] * 1.25); px[i * 4 + 3] = byte(a[i]); }
  return px;
}

/* ── orbit.rs ── */
function orbit(): Engine["orbit"] {
  const out = new Float32Array(PANELS * 8), panel = Array.from({ length: PANELS }, () => ({ slot: 0, fit: 1, lift: 0 }));
  let position = 0, speed = 0, offset = 0, velocity = 0, from = 0, idle = 0, reveal = 1, last = 0;
  const away = (slot: number) => wrapTo(slot - position + PANELS / 2, PANELS) - PANELS / 2;
  return {
    out,
    panel(i, slot, fit) { panel[i].slot = slot; panel[i].fit = fit; },
    home(scroll) { offset = -scroll; position = speed = velocity = 0; },
    reveal(v) { reveal = v; },
    grab() { from = offset; velocity = 0; },
    drag(by) { offset = from + by; idle = 0; },
    fling(v) { velocity = Math.min(9, Math.max(-9, v)); },
    push(by) { offset += by; idle = 0; },
    nudge(by) { offset = Math.round(offset + last) + by - last; velocity = 0; },
    position: () => position,
    away: (i) => away(panel[i].slot),
    step(dt, scroll, dragging, hover, first, next, recede, yaw) {
      if (Math.abs(scroll - last) > 0.0004) idle = 0;
      last = scroll; idle += dt;
      if (!dragging) {
        offset += velocity * dt; velocity *= Math.exp(-3.4 * dt);
        if (idle > 0.12 && Math.abs(velocity) < 1.1) { velocity = 0; offset = damp(offset, Math.round(offset + scroll) - scroll, 7, dt); }
      }
      const parts = Math.min(16, Math.max(1, Math.ceil(dt * 240))), h = dt / parts;
      for (let i = 0; i < parts; i++) { speed += (430 * (offset + scroll - position) - 1.36 * Math.sqrt(430) * speed) * h; position += speed * h; }
      for (let i = 0; i < PANELS; i++) {
        const p = panel[i], gap = away(p.slot), side = Math.sign(gap), far = Math.abs(gap), near = Math.min(far, 1), beyond = Math.max(far - 1, 0);
        p.lift = damp(p.lift, +(i === hover), 9, dt);
        const turn = smooth(0, 1, near), front = 1 - near, edge = 1 - smooth(1.18, 1.62, far), hidden = 1 - reveal, shown = reveal * p.fit * edge;
        out.set([side * (near * first + beyond * next), p.lift * 0.045 - hidden * 0.20, -recede * (turn + beyond * 0.5) + p.lift * lerp(0.12, 0.62, turn) + front * front * 0.05 - hidden * 1.1, 0, -side * yaw * turn * (1 - p.lift * 0.45), shown, reveal * edge * Math.max(p.lift, front * front) * (p.fit < 1 ? 0.4 : 1), +(shown > 0.004)], i * 8);
      }
    },
  };
}

/* ── portal.rs ── */
function portal(): Engine["portal"] {
  type V3 = [number, number, number];
  const out = new Float32Array(9), OPEN = (112 * Math.PI) / 180;
  let pivot: V3 = [0, 0, 0], glass: V3 = [0, 0, 0], normal: V3 = [0, -1, 0], width = 1.5, height = 0.94;
  const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mix = (a: V3, b: V3, t: number) => add(scale(a, 1 - t), scale(b, t)), norm = (a: V3) => scale(a, 1 / Math.max(1e-6, Math.sqrt(dot(a, a))));
  const rotX = (a: V3, r: number): V3 => [a[0], a[1] * Math.cos(r) - a[2] * Math.sin(r), a[1] * Math.sin(r) + a[2] * Math.cos(r)], rotY = (a: V3, r: number): V3 => [a[0] * Math.cos(r) + a[2] * Math.sin(r), a[1], a[2] * Math.cos(r) - a[0] * Math.sin(r)];
  return {
    out,
    setup(n) { pivot = [n[0], n[1], n[2]]; glass = [n[3], n[4], n[5]]; normal = [n[6], n[7], n[8]]; width = n[9]; height = n[10]; },
    step(p, entry, aspect, tan) {
      const open = smooth(0.08, 0.4, p), dive = smooth(0.42, 0.84, p), lid = -OPEN * open, y = lerp(-0.42, 0, entry) - 0.02, yaw = lerp(-0.6, -0.3, smooth(0, 0.2, p)) * (1 - smooth(0.28, 0.54, p));
      const centre = add(rotY(add(pivot, rotX(glass, lid)), yaw), [0, y, 0]), eye: V3 = add([0, 1.12, Math.max(4.7, 3.6 / Math.min(1, aspect * 0.8))], scale(centre, -1));
      let axis = norm(rotY(rotX(normal, lid), yaw));
      if (dot(axis, eye) < 0) axis = scale(axis, -1);
      const fill = Math.min(height / (2 * tan), width / (2 * tan * aspect)) * 0.9, far = Math.exp(lerp(Math.log(Math.sqrt(dot(eye, eye))), Math.log(fill), dive));
      out.set([y, yaw, lid, ...add(centre, scale(norm(mix(norm(eye), axis, smooth(0, 0.62, dive))), far)), ...mix([0, -0.06 + 0.6 * smooth(0.02, 0.26, p), 0], centre, smooth(0, 0.45, dive))]);
    },
  };
}

export function fallback(): Engine {
  const curve = new Float32Array(1024);
  return {
    wasm: false, bytes: 0, solve,
    sweep(w, cells, from, to, steps) { for (let i = 0; i < steps; i++) curve[i] = solve(w, cells, from + ((to - from) * i) / (steps - 1)).t; return curve.subarray(0, steps); },
    sky, orbit: orbit(), portal: portal(),
  };
}
