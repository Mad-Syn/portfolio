import { asset } from "../lib/asset";
import { model, REGIMES, type Solution, type Width, WIDTHS } from "./quantum-model";

export interface Engine {
  readonly wasm: boolean;
  readonly bytes: number;
  solve(width: Width, cells: number, energy: number): Solution;
  /** T(E) at `steps` even energies. The view is reused: copy it to keep it. */
  sweep(width: Width, cells: number, from: number, to: number, steps: number): Float32Array;
}

type Fn = (...n: number[]) => number;
type Exports = { memory: WebAssembly.Memory } & Record<"buffer_ptr" | "quantum_setup" | "quantum_load_ribbon" | "quantum_solve_point" | "quantum_sweep", Fn>;

/** Wraps the flat C interface of rust-engine/. The engine never grows its memory, so these views stay valid for good. */
function wrap(x: Exports, bytes: number): Engine {
  const at = (i: number) => x.buffer_ptr(i), heap = x.memory.buffer as ArrayBuffer;
  const input = new Float64Array(heap, at(0), 4096), curve = new Float32Array(heap, at(1), 1024);
  x.quantum_setup(model.a_nm, model.e0, model.de);
  WIDTHS.forEach((w, i) => {
    const { bulk, channels } = model.widths[w], flat = [...bulk];
    for (const c of channels) flat.push(c.i, c.k.length, c.D, c.phi, ...(c.k as number[]), ...(c.v as number[]));
    input.set(flat);
    if (x.quantum_load_ribbon(i, bulk.length, channels.length) !== flat.length) throw new Error(`Ribbon ${w} does not fit the engine`);
  });
  const answer: Solution = { t: 0, regime: "gap" }, views = new Map<number, Float32Array>();
  return {
    wasm: true, bytes,
    solve(w, cells, e) { const v = x.quantum_solve_point(WIDTHS.indexOf(w), cells, e), r = Math.floor(v / 16); answer.t = v - r * 16; answer.regime = REGIMES[r]; return answer; },
    sweep(w, cells, from, to, steps) {
      x.quantum_sweep(WIDTHS.indexOf(w), cells, from, to, steps, at(1));
      let view = views.get(steps);
      if (!view) views.set(steps, (view = curve.subarray(0, steps)));
      return view;
    },
  };
}

async function instantiate() {
  const answer = await fetch(asset("wasm/engine.wasm"));
  if (!answer.ok) throw new Error(`${answer.status} for the engine`);
  const copy = answer.clone().arrayBuffer();
  // Streaming needs the application/wasm type; a server without it still gets the plain route.
  const made = await WebAssembly.instantiateStreaming(answer).catch(async () => WebAssembly.instantiate(await copy));
  return wrap(made.instance.exports as unknown as Exports, (await copy).byteLength);
}

/** The compute core. Browsers that refuse WebAssembly get the same functions in TypeScript, downloaded only then. */
export const engine: Promise<Engine> = instantiate().catch(async (e: unknown) => {
  console.warn("WebAssembly engine unavailable, using the TypeScript solver.", e);
  return (await import("./engine-fallback")).fallback();
});
