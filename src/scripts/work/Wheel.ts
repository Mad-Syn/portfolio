import { clamp } from "../util";

const TAU = Math.PI * 2;
/** A circle of places that turns by one place, by hand, and always comes to rest with one of them in front. */
export class Wheel {
  private goal = 0; private held: number | null = null; turn = 0; front = -1; readonly step: number; onFront: (i: number) => void = () => {};
  constructor(readonly places: number) { this.step = TAU / places; }
  by(n: number) { this.goal = Math.round(this.goal / this.step + n) * this.step; }
  /** The short way round to one place. */
  to(i: number) { const now = this.goal / this.step, at = Math.round(now), n = this.places, half = Math.floor(n / 2); this.goal = (at + ((((i - at + half) % n) + n) % n) - half) * this.step; }
  drag(angle: number) { this.held ??= Math.round(this.goal / this.step); this.goal -= angle; this.turn += (this.goal - this.turn) * 0.6; }
  /** The hand lets go at this speed, in angle per second. A short pull is enough for one place. */
  rest(speed: number) { const at = (this.goal - clamp(speed, -6, 6) * 0.16) / this.step, from = this.held ?? Math.round(at), by = at - from; this.held = null; this.goal = (from + (Math.abs(by) > 0.15 && Math.abs(by) < 1 ? Math.sign(by) : Math.round(by))) * this.step; }
  /** Where place `i` stands: 0 is in front, a full turn is written from -π to π. */
  angle(i: number) { const a = i * this.step - this.turn; return a - TAU * Math.round(a / TAU); }
  update(soft: number) { this.turn += (this.goal - this.turn) * soft; const n = this.places, first = ((Math.round(this.turn / this.step) % n) + n) % n; if (first !== this.front) this.onFront((this.front = first)); }
}
