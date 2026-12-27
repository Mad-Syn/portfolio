import type { Trick } from "./gl/Avatar";
import type { Sky } from "./ScrollDirector";
import { $$ } from "./util";

/** Off until the visitor clicks SOUND: no AudioContext exists before that. Everything is synthesized. */
const CUES = { tab: [620, 0.05], snap: [980, 0.03], detent: [1500, 0.018], genie: [260, 0.07] } as const;
/** One open chord per sky, in hertz. */
const CHORDS: Record<Sky, number[]> = { day: [146.83, 220, 277.18, 369.99], sunset: [130.81, 196, 246.94, 329.63], night: [110, 164.81, 220, 261.63] };

let audio: AudioContext | null = null, master: GainNode | null = null, on = false, last = 0;
const voices: OscillatorNode[] = [];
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
      voices.push(o);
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

/** What each trick, a change of sky and a copied address sound like, all tuned to the sky's own chord. Silent while SOUND is off. */
const SCORE: Record<Trick | "sky" | "copy", (root: number) => void> = {
  // Three soft bells, a fifth and an octave.
  wave: (r) => [1, 1.5, 2].forEach((k, i) => { voice(i * 0.085, r * k, 0.05, 0.9); voice(i * 0.085, r * k * 2.76, 0.012, 0.35); }),
  // Two cups touch, and steam.
  coffee: (r) => { voice(0.10, r * 4, 0.045, 0.5); voice(0.10, r * 6.27, 0.020, 0.28); voice(0.30, r * 4.5, 0.032, 0.6); breath(0.28, 0.8, 0.030, 1800, 4200); },
  // Air, and a glide up and over.
  spin: (r) => { breath(0, 1.1, 0.050, 380, 2400); voice(0.05, r, 0.034, 1.0, { type: "triangle", to: r * 2, attack: 0.12 }); voice(0.72, r * 3, 0.026, 0.6); },
  // A climbing arpeggio over a swelling fifth.
  overdrive: (r) => { [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8].forEach((k, i) => { voice(i * 0.095, r * k, 0.040, 0.7, { type: "triangle" }); voice(i * 0.095 + 0.012, r * k * 1.005, 0.018, 0.9); }); voice(0, r / 2, 0.050, 2.8, { type: "sawtooth", to: r / 2 * 1.5, attack: 0.9 }); breath(0.1, 2.2, 0.028, 300, 5200); [2, 3, 4].forEach((k) => voice(1.25, r * k, 0.030, 1.8)); },
  sky: (r) => { voice(0, r, 0.030, 0.8, { to: r * 1.5, attack: 0.05 }); breath(0, 0.7, 0.014, 900, 2600); },
  copy: (r) => { voice(0, r * 3, 0.040, 0.22); voice(0.07, r * 4, 0.040, 0.40); voice(0.13, r * 6, 0.016, 0.35); },
};
export function play(kind: keyof typeof SCORE) { if (on && audio) SCORE[kind](CHORDS[sky()][2] * 2); }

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
  addEventListener("sky", () => {
    if (!audio) return;
    CHORDS[sky()].forEach((f, i) => [0, 1].forEach((k) => voices[i * 2 + k].frequency.setTargetAtTime(f, audio!.currentTime, 0.6)));
    play("sky");
  });
  document.addEventListener("visibilitychange", () => { if (audio && on) void (document.hidden ? audio.suspend() : audio.resume()); });
}
