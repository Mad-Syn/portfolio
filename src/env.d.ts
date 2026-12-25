interface Window {
  /** Set by main.ts once the engine runs; the inline boot script shows everything if it never appears. */
  __engine?: boolean;
  /** Preloader hook: call when the figure and the fonts are in. */
  __introReady?: () => void;
  /** Read-only numbers for the audit script. */
  __studio?: { contexts: number; lost: number; fps: number; ratio: number; chapter: string; calls: number; triangles: number; ready: boolean; wasm: boolean; wasmBytes: number; /** Greetings so far, and how far the figure is into each pose, per place on the page. */ readonly greets: number; stances: Record<string, { live: boolean; mix: Float32Array }> };
}
