/** The music of the film, struck and not recorded: a row of small bossed gongs (kulintang) played softly, a large one under them, and the dhol, the two-headed drum of the coast of Bengkulu. Fetched only when Sound is on. */
/** Five notes to the octave, each a little off, as gongs that were hammered by hand are. */
const ROW = [293.1, 330.8, 369.2, 441.6, 492.7, 588.4, 658.1, 741.5];
/** Four bars of eight, over and over, and each time a few notes are left out. */
const TUNE = [0, -1, 2, 3, 2, -1, 4, -1, 3, -1, 2, 1, 2, -1, 0, -1, 4, -1, 5, 4, 3, -1, 2, -1, 3, 4, 2, -1, 1, -1, 0, -1], UNDER = [0, 3, 2, 3], STEP = 0.36;
let a: AudioContext, dry: GainNode, noise: AudioBuffer;

function ring(at: number, pitch: number, loud: number, tail: number, out: AudioNode = dry) {
  for (const [ratio, part, short] of [[1, 1, 1], [1.004, 0.55, 0.9], [2.03, 0.34, 0.5], [2.98, 0.15, 0.3], [4.21, 0.07, 0.16]]) {
    const o = a.createOscillator(), g = a.createGain(); o.frequency.value = pitch * ratio; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud * part, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + tail * short); o.connect(g).connect(out); o.start(at); o.stop(at + tail * short + 0.05);
  }
}
function skin(at: number, low: boolean, loud: number) {
  const o = a.createOscillator(), g = a.createGain(), n = a.createBufferSource(), f = a.createBiquadFilter(), k = a.createGain(), pitch = low ? 74 : 212, tail = low ? 0.42 : 0.13;
  o.frequency.setValueAtTime(pitch * 1.7, at); o.frequency.exponentialRampToValueAtTime(pitch, at + 0.05); g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0001, at + tail); o.connect(g).connect(a.destination); o.start(at); o.stop(at + tail + 0.02);
  n.buffer = noise; f.type = "bandpass"; f.frequency.value = low ? 420 : 1900; f.Q.value = 0.8; k.gain.setValueAtTime(loud * (low ? 0.35 : 0.5), at); k.gain.exponentialRampToValueAtTime(0.0001, at + 0.06); n.connect(f).connect(k).connect(a.destination); n.start(at, Math.random() * 0.5, 0.08);
}
/** The cloth is drawn: a call of the drum. */
export function dhol(loud = 0.30) { if (a?.state !== "running") return; const t = a.currentTime + 0.02; [[0, 1], [0.24, 0], [0.36, 0], [0.48, 1], [0.72, 0], [0.84, 0], [0.96, 1], [1.08, 0], [1.20, 1], [1.32, 0], [1.44, 1]].forEach(([at, low], i) => skin(t + at, !!low, loud * (0.45 + 0.05 * i))); ring(t + 1.44, 73.4, loud * 0.5, 4.5, a.destination); }

export function begin(context: AudioContext, out: AudioNode) {
  a = context; dry = a.createGain(); dry.gain.value = matchMedia("(pointer: coarse)").matches ? 1.15 : 0.8; noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const soft = a.createBiquadFilter(), room = a.createDelay(1), back = a.createGain(), wet = a.createGain(); soft.type = "lowpass"; soft.frequency.value = 2300; room.delayTime.value = 0.27; back.gain.value = 0.34; wet.gain.value = 0.3; dry.connect(soft).connect(out); soft.connect(room).connect(back).connect(room); room.connect(wet).connect(out);
  let next = a.currentTime + 0.4, n = 0;
  setInterval(() => {
    if (a.state !== "running") return; if (next < a.currentTime - 0.5) next = a.currentTime + 0.1;
    for (; next < a.currentTime + 0.7; next += STEP, n++) { const k = n % 32, turn = Math.floor(n / 32) % 4, note = TUNE[k], late = Math.random() * 0.014; if (k % 8 === 0) ring(next, ROW[UNDER[k / 8]] / 4, 0.055, 3.4); if (note >= 0 && !(turn === 3 && k % 4 === 2) && (k % 8 === 0 || Math.random() > 0.14)) ring(next + late, ROW[note + (turn === 2 && k > 15 ? 2 : 0)], k % 8 === 0 ? 0.030 : 0.019, 1.5); if (turn === 1 && k % 8 === 6) ring(next + STEP / 2 + late, ROW[5], 0.010, 0.9); }
  }, 200);
}
