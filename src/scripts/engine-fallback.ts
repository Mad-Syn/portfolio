import { CELL, type Channel, model, type Solution, type Width } from "./quantum-model";
import type { Engine } from "./wasm";

/** The Rust engine again in TypeScript, for browsers that block WebAssembly. Same formulas, nothing extra. */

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

export function fallback(): Engine {
  const curve = new Float32Array(1024);
  return {
    wasm: false, bytes: 0, solve,
    sweep(w, cells, from, to, steps) { for (let i = 0; i < steps; i++) curve[i] = solve(w, cells, from + ((to - from) * i) / (steps - 1)).t; return curve.subarray(0, steps); },
  };
}
