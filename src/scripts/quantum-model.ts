import raw from "../data/quantum.generated.json";

/** Conductance quantum per spin, e²/h, in microsiemens. The thesis is spinless: G = (e²/h) · T. */
export const G0 = 38.74045865;
export type Width = "6" | "8" | "12";
export interface Channel { i: number; k: (number | null)[]; v: (number | null)[]; D: number; phi: number; fit: boolean }
interface Ribbon { nm: number; bulk: number[]; channels: Channel[]; kwant: Record<string, number[]> }
export const model = raw as unknown as { a_nm: number; e0: number; de: number; widths: Record<Width, Ribbon> };
export const CELL = model.a_nm;
export const ribbon = (n: Width) => model.widths[n];

/** Thesis results for this exact geometry (every 5 meV from -60 to +60 meV), if it was computed. */
export const kwant = (n: Width, cells: number) => model.widths[n].kwant[cells]?.map((t, i) => ({ e: -0.06 + i * 0.005, t }));

export const WIDTHS: Width[] = ["6", "8", "12"];
export const REGIMES = ["gap", "resonance", "metal"] as const;
export type Regime = (typeof REGIMES)[number];
/** Transmission T and what carries it. The solver itself lives in rust-engine/src/quantum.rs. */
export interface Solution { t: number; regime: Regime }

/**
 * The bands are tabulated every 5 meV. Where one channel ends at one row and another begins at the next, the solver finds neither of them in between, and the
 * curve fell towards zero in a gap that the ribbon does not have. In such a cell it runs straight from row to row; the rows themselves are never touched.
 */
export function mend(line: Float32Array, n: Width, from: number, to: number, at: (e: number) => number) {
  const { channels } = ribbon(n), through = (a: number, b: number) => channels.reduce((sum, c) => sum + +(a >= c.i && b < c.i + c.k.length), 0);
  let cell = NaN, hole = false, left = 0, right = 0;
  line.forEach((_, i) => {
    const x = (from + ((to - from) * i) / (line.length - 1) - model.e0) / model.de, j = Math.floor(x + 1e-4), f = x - j;
    if (j !== cell) { cell = j; hole = through(j, j + 1) < Math.min(through(j, j), through(j + 1, j + 1)); if (hole) { left = at(model.e0 + j * model.de); right = at(model.e0 + (j + 1) * model.de); } }
    if (hole && f > 1e-4) line[i] = left + (right - left) * f;
  });
  return line;
}
