type Sky = "day" | "sunset" | "night";
import { $$ } from "./util";

/**
 * On from the start, and off only for somebody who turns it off; that is remembered on every page. Most browsers let no page make a sound before the visitor
 * has touched it once, so the page asks at once and, where that is refused, the first tap, click or key brings the sound in. Everything is synthesized.
 */
const KEY = "sound", remembered = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** One open chord per sky, in hertz. */
const CHORDS: Record<Sky, number[]> = { day: [146.83, 220, 277.18, 369.99], sunset: [130.81, 196, 246.94, 329.63], night: [110, 164.81, 220, 261.63] };

let audio: AudioContext | null = null, master: GainNode | null = null, on = true;
const sky = () => (document.documentElement.dataset.sky as Sky) ?? "day";
/** The one-page film has its own music, and one tuning at any hour. */
const journey = () => document.documentElement.dataset.journey !== undefined, chord = () => (journey() ? [146.6, 220.8, 293.1, 369.2] : CHORDS[sky()]);
let drum: (() => void) | null = null;

function build() {
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);
  if (journey()) { const [a, out] = [audio, master]; void import("./journey/gamelan").then((m) => { m.begin(a, out); drum = m.dhol; }); return; }
  const pad = audio.createBiquadFilter();
  // The speaker of a phone is silent below some 400 hertz. There the chord stands an octave higher and is more open, or nobody would hear it.
  const small = matchMedia("(pointer: coarse)").matches;
  pad.type = "lowpass"; pad.frequency.value = small ? 1150 : 520; pad.Q.value = 0.4;
  pad.connect(master);
  // A slow swell on the filter keeps the chord from sitting still.
  const lfo = audio.createOscillator(), depth = audio.createGain();
  lfo.frequency.value = 0.07; depth.gain.value = 190;
  lfo.connect(depth).connect(pad.frequency); lfo.start();
  CHORDS[sky()].forEach((f, i) => {
    for (const detune of [-5, 5]) {
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = i % 2 ? "sine" : "triangle"; o.frequency.value = small ? f * 2 : f; o.detune.value = detune + i;
      g.gain.value = 0.028 / (1 + i * 0.35);
      o.connect(g).connect(pad); o.start();
    }
  });
}

/** One voice: a pitch, how loud, how long it rings, and where it slides to. */
function voice(at: number, pitch: number, volume: number, tail: number, { type = "sine" as OscillatorType, to = pitch, attack = 0.008 } = {}) {
  const t = audio!.currentTime + 0.01 + at, o = audio!.createOscillator(), g = audio!.createGain();
  o.type = type; o.frequency.setValueAtTime(pitch, t); if (to !== pitch) o.frequency.exponentialRampToValueAtTime(to, t + tail * 0.8);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + tail);
  o.connect(g).connect(audio!.destination);
  o.start(t); o.stop(t + tail + 0.05);
}
/** A breath of filtered noise: steam, and the air round a spin. */
function breath(at: number, length: number, volume: number, from: number, to: number) {
  const n = Math.ceil(audio!.sampleRate * length), buffer = audio!.createBuffer(1, n, audio!.sampleRate), d = buffer.getChannelData(0), t = audio!.currentTime + 0.01 + at;
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = audio!.createBufferSource(), f = audio!.createBiquadFilter(), g = audio!.createGain();
  src.buffer = buffer; f.type = "bandpass"; f.Q.value = 1.4;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + length * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(f).connect(g).connect(audio!.destination); src.start(t);
}

const thump = (volume: number, pitch: number) => { voice(0, pitch, volume, 0.32, { to: pitch * 0.42, attack: 0.004 }); breath(0, 0.10, volume * 0.35, 900, 260); };
let row = 0, foot = 0;
/** What the film sounds like: every sound belongs to something he does, and is tuned to the sky's own chord. Silent while Sound is off. */
const SCORE = {
  step: (r: number) => { const at = performance.now(); if (at - foot < 90) return; foot = at; voice(0, r * (2 + (at % 3)), 0.012, 0.16); thump(0.040, 130); },
  land: () => { thump(0.20, 118); breath(0.02, 0.7, 0.020, 500, 1800); },
  hit: (r: number) => { thump(0.26, 92); [1, 1.5, 2.02].forEach((k, i) => voice(i * 0.01, r * k * 0.5, 0.05, 1.5)); },
  pass: (r: number) => { breath(0, 1.2, 0.040, 380, 4200); [1, 1.25, 1.5, 2, 3].forEach((k, i) => voice(i * 0.07, r * k, 0.030, 1.1, { type: "triangle" })); },
  hop: () => breath(0, 0.35, 0.026, 420, 1500),
  level: (r: number) => { thump(0.13, 140); [1, 1.5].forEach((k, i) => voice(i * 0.05, r * k, 0.036, 0.9)); },
  door: (r: number) => { breath(0, 0.8, 0.020, 240, 700); voice(0.05, r * 0.5, 0.030, 0.9, { type: "triangle", to: r * 0.75, attack: 0.1 }); },
  line: (r: number) => { for (let i = 0; i < 11; i++) voice(i * 0.075, r * (1 + i * 0.25), 0.016, 0.5); },
  row: (r: number) => { row = (row + 1) % 9; voice(0, r * [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5, 3][row], 0.024, 0.5, { type: "triangle" }); },
  wave: (r: number) => [1, 1.5, 2].forEach((k, i) => { voice(i * 0.085, r * k, 0.05, 0.9); voice(i * 0.085, r * k * 2.76, 0.012, 0.35); }),
  chip: (r: number) => { [1, 1.25, 1.5, 2, 2.5, 3, 4].forEach((k, i) => voice(i * 0.06, r * k, 0.030, 0.9, { type: "triangle" })); },
  copy: (r: number) => { voice(0, r * 3, 0.040, 0.22); voice(0.07, r * 4, 0.040, 0.40); },
};
/** The dhol, when the cloth is drawn. */
export const beat = () => { if (ready()) drum?.(); };
export type Sound = keyof typeof SCORE;
export function play(kind: Sound) { if (ready()) SCORE[kind](chord()[2] * (journey() ? 1 : 2)); }

/** A key that is pressed: a dry tap, and the body of the key under it. */
const tap = (volume: number, pitch: number) => { breath(0, 0.022, volume * 4, pitch * 2.6, pitch * 1.5); voice(0, pitch, volume * 1.8, 0.055, { type: "triangle", to: pitch * 0.62, attack: 0.002 }); };
/** What the page sounds like under the hand. The notes come from the sky's own chord, so they go with whatever is playing. */
const KEYS = {
  down: () => tap(0.028, 620),
  click: () => tap(0.060, 1250),
  tab: (r: number) => { tap(0.050, 1250); voice(0.01, r * 2, 0.018, 0.16); },
  next: (r: number) => { tap(0.055, 1350); voice(0.01, r * 2.5, 0.026, 0.22); },
  back: (r: number) => { tap(0.055, 1100); voice(0.01, r * 2, 0.026, 0.22); },
  open: (r: number) => { tap(0.060, 1250); [2, 3].forEach((k, i) => voice(0.015 + i * 0.07, r * k, 0.030, 0.34)); },
  shut: (r: number) => { tap(0.060, 1050); [3, 2].forEach((k, i) => voice(0.015 + i * 0.07, r * k, 0.026, 0.28)); },
  detent: () => tap(0.016, 1500),
  genie: () => { tap(0.050, 900); breath(0, 0.45, 0.030, 300, 1500); },
};
let last = 0;
export function tick(kind: keyof typeof KEYS) {
  if (!ready()) return;
  const now = performance.now();
  // One press, one sound: what it sets off on the page does not click a second time.
  if (kind !== "down" && kind !== "genie") { if (now - last < (kind === "detent" ? 45 : 70)) return; last = now; }
  KEYS[kind](chord()[2]);
}

/** Only a context that runs may be played on. On a sleeping one the notes would pile up and all sound at once when it wakes. */
const ready = () => on && audio?.state === "running";
/** The button tells the truth: its bars only move while there is something to hear, and beckon while the browser still holds it back. */
const label = () => $$("[data-sound-toggle]").forEach((b) => { b.setAttribute("aria-pressed", String(on)); b.dataset.state = !on ? "off" : audio?.state === "running" ? "on" : "wait"; });
const fade = () => master?.gain.setTargetAtTime(on ? 1 : 0, audio!.currentTime, on ? 0.45 : 0.18);

let touch = -1e9, asked = false, playing = false;
/** Runs whenever the browser lets it start or takes it away. */
function changed() {
  const runs = audio!.state === "running"; label();
  if (runs === playing) return;
  playing = runs; if (!runs) return;
  asked = false; fade();
  // The tap that woke it was too early to be heard itself. The first one of a visit is greeted, later ones only click.
  if (performance.now() - touch > 1500) return;
  let met = false; try { met = !!sessionStorage.getItem(KEY); sessionStorage.setItem(KEY, "heard"); } catch { /* Then every page says hello. */ }
  if (met) tick("click"); else { const r = chord()[2]; tap(0.060, 1250); [1, 1.5, 2, 3].forEach((k, i) => voice(0.03 + i * 0.085, r * k * 1.5, 0.045, 0.9, { type: "triangle" })); }
}
/** Starts it if this browser allows that now. */
function wake() {
  if (!on || document.hidden || audio?.state === "running") return;
  if (!audio) { build(); audio!.addEventListener("statechange", changed); }
  void audio!.resume().then(changed).catch(() => {});
}
/** The button decides for itself. The rest of the page keeps listening: a phone call or another tab may take the sound away at any time. */
const touched = (e: Event) => { if (!on || audio?.state === "running" || (e.target as Element).closest?.("[data-sound-toggle]") || !(navigator.userActivation?.hasBeenActive ?? true)) return; touch = performance.now(); wake(); };

export function toggleSound() {
  // It says "on" and nothing has been heard yet: whoever presses it now wants to hear it. Only if that fails does the next press turn it off.
  if (on && audio?.state !== "running" && !asked) { asked = true; touch = performance.now(); wake(); return; }
  if (on) { tick("shut"); on = false; fade(); setTimeout(() => { if (!on) void audio?.suspend(); }, 900); }
  else { on = true; touch = performance.now(); if (audio?.state === "running") { fade(); tick("open"); } else wake(); }
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* Then it is remembered for this page only. */ }
  asked = false; label();
}

export function initSound() {
  on = journey() ? remembered() === "on" : remembered() !== "off";
  $$("[data-sound-toggle]").forEach((b) => b.addEventListener("click", toggleSound));
  document.addEventListener("visibilitychange", () => { if (!audio || !on) return; if (document.hidden) void audio.suspend(); else void audio.resume(); });
  for (const g of ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const) addEventListener(g, touched, { capture: true, passive: true });
  // Some browsers allow it at once: on a site that is visited often, on the way from one page to the next, or where the visitor has said so. Asking costs nothing.
  wake(); label();
}
