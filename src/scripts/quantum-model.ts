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
