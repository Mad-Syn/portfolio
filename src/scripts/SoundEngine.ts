import type { Sky } from "./ScrollDirector";
import { $$ } from "./util";

/** Off until the visitor clicks SOUND: no AudioContext exists before that. Everything is synthesized. */
const CUES = { tab: [620, 0.05], sky: [420, 0.06], snap: [980, 0.03], detent: [1500, 0.018], genie: [260, 0.07], copy: [880, 0.05] } as const;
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

/** Hello: three soft bells, a fifth and an octave over the sky's own chord. Silent while SOUND is off. */
export function chime() {
  if (!on || !audio) return;
  const root = CHORDS[sky()][2] * 2;
  [1, 1.5, 2].forEach((ratio, i) => {
    const t = audio!.currentTime + 0.01 + i * 0.085;
    for (const [partial, volume, tail] of [[1, 0.05, 0.9], [2.76, 0.012, 0.35]]) {
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = "sine"; o.frequency.value = root * ratio * partial;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + tail);
      o.connect(g).connect(audio!.destination);
      o.start(t); o.stop(t + tail + 0.05);
    }
  });
}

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
    tick("sky");
  });
  document.addEventListener("visibilitychange", () => { if (audio && on) void (document.hidden ? audio.suspend() : audio.resume()); });
}
