interface Window {
  /** Set by main.ts once the engine runs; the inline boot script shows everything if it never appears. */
  __engine?: boolean;
  /** Preloader hook: call when the figure and the fonts are in. */
  __introReady?: () => void;
  /** Read-only numbers for the audit script. */
  __studio?: { contexts: number; lost: number; fps: number; ratio: number; chapter: string; calls: number; triangles: number; ready: boolean; wasm: boolean; wasmBytes: number; /** Greetings so far, and how open his eyes are. */ readonly greets: number; readonly eyes: number; /** The one figure: where he is, how often this frame drew him, the most any frame did, and how far he is into each pose. */ readonly companion: { place: string; draws: number; most: number; toAbout: number; toDepth: number; toWork: number; mix: Float32Array; pose: { x: number; y: number; scale: number } } };
}
