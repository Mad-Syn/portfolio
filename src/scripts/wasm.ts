import { asset } from "../lib/links";
import { model, REGIMES, type Solution, type Width, WIDTHS } from "./quantum-model";

export const PANELS = 9, SKY_SIZE = 256;

/** The exhibition rail. Everything it knows lives in the engine; the page only sends gestures and reads transforms. */
export interface OrbitCore {
  /** Eight numbers per plate: x, y, z, rotX, rotY, opacity, rim opacity, visible. Rewritten by every `step`. */
  readonly out: Float32Array;
  panel(i: number, slot: number, fit: number): void;
  home(scroll: number): void;
  reveal(v: number): void;
  grab(): void;
  drag(by: number): void;
  fling(velocity: number): void;
  push(by: number): void;
  nudge(by: number): void;
  position(): number;
  away(i: number): number;
  /** `first` and `next` space the plates, `recede` and `yaw` set the neighbours back and turn them in. */
  step(dt: number, scroll: number, dragging: boolean, hover: number, first: number, next: number, recede: number, yaw: number): void;
}
export interface PortalCore {
  /** rig y, rig yaw, lid angle, camera x y z, target x y z. */
  readonly out: Float32Array;
  /** Pivot, glass centre, glass normal (lid closed, relative to the pivot), glass width and height. */
  setup(numbers: ArrayLike<number>): void;
  step(p: number, entry: number, aspect: number, tanHalfFov: number): void;
}
export interface Engine {
  readonly wasm: boolean;
  readonly bytes: number;
  solve(width: Width, cells: number, energy: number): Solution;
  /** T(E) at `steps` even energies. The view is reused: copy it to keep it. */
  sweep(width: Width, cells: number, from: number, to: number, steps: number): Float32Array;
  sky(): Uint8Array<ArrayBuffer>;
  readonly orbit: OrbitCore;
  readonly portal: PortalCore;
}

type Fn = (...n: number[]) => number;
type Exports = { memory: WebAssembly.Memory } & Record<
  "buffer_ptr" | "quantum_setup" | "quantum_load_ribbon" | "quantum_solve_point" | "quantum_sweep" | "generate_sky_lut" | "portal_setup" | "portal_camera_step" |
  "orbit_set_panel" | "orbit_home" | "orbit_reveal" | "orbit_grab" | "orbit_drag" | "orbit_fling" | "orbit_push" | "orbit_nudge" | "orbit_position" | "orbit_away" | "orbit_step", Fn>;

/** Wraps the flat C interface of rust-engine/. The engine never grows its memory, so these views stay valid for good. */
function wrap(x: Exports, bytes: number): Engine {
  const at = (i: number) => x.buffer_ptr(i), heap = x.memory.buffer as ArrayBuffer;
  const input = new Float64Array(heap, at(0), 4096), curve = new Float32Array(heap, at(1), 1024), out = new Float32Array(heap, at(2), PANELS * 8), camera = new Float32Array(heap, at(3), 9);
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
    sky() { x.generate_sky_lut(SKY_SIZE, at(4)); return new Uint8Array(heap, at(4), SKY_SIZE * SKY_SIZE * 4).slice(); },
    orbit: {
      out,
      panel: x.orbit_set_panel, home: x.orbit_home, reveal: x.orbit_reveal, grab: x.orbit_grab, drag: x.orbit_drag, fling: x.orbit_fling, push: x.orbit_push, nudge: x.orbit_nudge, position: x.orbit_position, away: x.orbit_away,
      step: (dt, scroll, dragging, hover, first, next, recede, yaw) => void x.orbit_step(dt, scroll, +dragging, hover, first, next, recede, yaw, at(2)),
    },
    portal: { out: camera, setup(n) { input.set(n); x.portal_setup(); }, step: (p, entry, aspect, tan) => void x.portal_camera_step(p, entry, aspect, tan, at(3)) },
  };
}

async function instantiate() {
  const answer = await fetch(asset("wasm/ryoku_engine.wasm"));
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
