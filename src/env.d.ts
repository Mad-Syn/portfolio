interface Window {
  /** Set by main.ts once the engine runs; intro.js shows everything if it never appears. */
  __engine?: boolean;
  /** Preloader hook: call when the figure and the fonts are in. */
  __introReady?: () => void;
  /** Read-only numbers for the audit script. */
  __studio?: { contexts: number; lost: number; fps: number; ratio: number; chapter: string; calls: number; triangles: number; ready: boolean; wasm: boolean; wasmBytes: number; /** Greetings and tricks so far, the trick he is at, how open his eyes are and how high his brows. */ readonly greets: number; readonly tricks: number; readonly trick: string; readonly eyes: number; readonly brow: number; /** 0..1: the overdrive, how busy the Lab is, and how far he has turned to a card; `react` is that card or -1. */ readonly overdrive: number; readonly conduct: number; readonly attention: number; readonly react: number; /** The one figure: where he is, how often this frame drew him, the most any frame did, and how far he is into each pose. */ readonly companion: { place: string; draws: number; most: number; toAbout: number; toDepth: number; toWork: number; sway: number; mix: Float32Array; pose: { x: number; y: number; scale: number } } };
}
