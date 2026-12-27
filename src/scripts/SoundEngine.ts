type Sky = "day" | "sunset" | "night";
import { $$ } from "./util";

/** Off until the visitor clicks SOUND: no AudioContext exists before that. Everything is synthesized. */
const CUES = { tab: [620, 0.05], snap: [980, 0.03], detent: [1500, 0.018], genie: [260, 0.07] } as const;
/** One open chord per sky, in hertz. */
const CHORDS: Record<Sky, number[]> = { day: [146.83, 220, 277.18, 369.99], sunset: [130.81, 196, 246.94, 329.63], night: [110, 164.81, 220, 261.63] };

let audio: AudioContext | null = null, master: GainNode | null = null, on = false, last = 0;
const sky = () => (document.documentElement.dataset.sky as Sky) ?? "day";

function build() {
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);
  const pad = audio.createBiquadFilter();
  pad.type = "lowpass"; pad.frequency.value = 520; pad.Q.value = 0.4;
  pad.connect(master);
  // A slow swell on the filter keeps the chord from sitting still.
  const lfo = audio.createOscillator(), depth = audio.createGain();
  lfo.frequency.value = 0.07; depth.gain.value = 190;
  lfo.connect(depth).connect(pad.frequency); lfo.start();
  CHORDS[sky()].forEach((f, i) => {
    for (const detune of [-5, 5]) {
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = i % 2 ? "sine" : "triangle"; o.frequency.value = f; o.detune.value = detune + i;
      g.gain.value = 0.028 / (1 + i * 0.35);
      o.connect(g).connect(pad); o.start();
    }
  });
}

export function tick(kind: keyof typeof CUES) {
  if (!on || !audio) return;
  const now = performance.now();
  if (kind === "detent" && now - last < 45) return;
  last = now;
  const [pitch, volume] = CUES[kind], t = audio.currentTime + 0.002, o = audio.createOscillator(), g = audio.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(pitch * 1.6, t); o.frequency.exponentialRampToValueAtTime(pitch, t + 0.025);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + 0.06);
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
export type Sound = keyof typeof SCORE;
export function play(kind: Sound) { if (on && audio) SCORE[kind](CHORDS[sky()][2] * 2); }

export function toggleSound() {
  on = !on;
  if (on && !audio) build();
  if (on) void audio!.resume();
  master!.gain.setTargetAtTime(on ? 1 : 0, audio!.currentTime, on ? 1.1 : 0.18);
  $$("[data-sound-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(on)));
  tick("tab");
}

export function initSound() {
  $$("[data-sound-toggle]").forEach((b) => b.addEventListener("click", toggleSound));
  document.addEventListener("visibilitychange", () => { if (audio && on) void (document.hidden ? audio.suspend() : audio.resume()); });
}
