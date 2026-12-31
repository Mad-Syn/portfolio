import { Vector3 } from "three";
import type { Act, Actor } from "./Actor";
import type { Beat } from "./world";

const v = new Vector3();

/** Runs the beats in order, each to its end. The page may be ahead of the stage; then the stage hurries, and if it falls too far behind it cuts. */
export class Director<F extends { him: Actor }> {
  k = -1; wanted = 0; act: Act | null = null; cuts = 0;
  /** A short reaction to a click, played in place of the running rest. */
  private aside: Act | null = null;
  constructor(readonly beats: Beat<F>[], private f: F, private cut: () => void, private long: readonly number[]) {}
  get idle() { return !this.act; }
  get beat() { return this.beats[Math.max(0, this.k)]; }

  /** The running beat has let the camera go. */
  freed = false;
  /** How far the camera may go: up to the first place where somebody still has to be watched. */
  get gate() { for (let i = Math.max(0, this.k); i < this.beats.length; i++) { const { hold } = this.beats[i]; if (hold !== undefined && !(i === this.k && (this.freed || !this.act))) return hold; } return Infinity; }

  private start(k: number) { this.k = k; this.aside = null; this.freed = false; this.act = this.beats[k].play(this.f); this.act.next(); }
  /** The stage as it looks once beat `k` is over. */
  private settle(k: number) {
    v.copy(this.f.him.pos);
    for (let i = 0; i <= k; i++) this.beats[i].end(this.f);
    this.k = k; this.act = null; this.aside = null; this.cuts++;
    if (v.distanceTo(this.f.him.pos) > 3) this.cut();
  }
  react(make: () => Act) { if (!this.act && !this.aside) { this.aside = make(); this.aside.next(); } }

  /** The reader has been in the next moment for two thirds of a screen, or for as long as the beat allows, while he is still busy with the last one. */
  private late(S: number) { const next = this.beats[this.k + 1]; return !!next && !!this.act && (S - next.from) * this.long[Math.min(this.long.length - 1, Math.floor(S))] > (this.beats[this.k].late ?? 0.66); }

  update(dt: number, S: number) {
    let want = 0;
    while (want < this.beats.length - 1 && this.beats[want + 1].from <= S) want++;
    this.wanted = want;
    if (this.k < 0) { if (want) this.settle(want - 1); this.start(want); }
    else if (want < this.k) this.settle(want);
    else if (want - this.k > 2 || this.late(S)) { this.settle(want - 1); this.start(want); }
    else if (want > this.k && !this.act) this.start(this.k + 1);
    const hurry = want > this.k ? this.beats[this.k].hurry ?? 3.2 : 1, step = dt * hurry;
    if (this.act) { if (this.act.next(step).done) this.act = null; }
    else if (this.aside && this.aside.next(step).done) this.aside = null;
    return step;
  }
}
