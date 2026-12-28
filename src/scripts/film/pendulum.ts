/** The two pendulums on the board, moved by their own equations. */
const G = 9.81;

/** Two equal masses on two equal rods. The state is both angles from the vertical and both angular speeds. */
export class DoublePendulum {
  readonly length: number; state: [number, number, number, number];
  constructor(length: number, state: [number, number, number, number]) { this.length = length; this.state = state; }
  private slope([a, b, u, v]: readonly number[]) {
    const { length: l } = this, d = a - b, down = l * (3 - Math.cos(2 * d));
    return [u, v, (-3 * G * Math.sin(a) - G * Math.sin(a - 2 * b) - 2 * Math.sin(d) * l * (v * v + u * u * Math.cos(d))) / down, (2 * Math.sin(d) * (2 * u * u * l + 2 * G * Math.cos(a) + v * v * l * Math.cos(d))) / down];
  }
  /** Runge-Kutta of fourth order in steps of at most four milliseconds. */
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const s = this.state, to = (k: number[], w: number) => s.map((x, j) => x + k[j] * w), k1 = this.slope(s), k2 = this.slope(to(k1, h / 2)), k3 = this.slope(to(k2, h / 2)), k4 = this.slope(to(k3, h));
      this.state = s.map((x, j) => x + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) as typeof this.state;
    }
  }
  /** Per unit of mass. It stays what it was, which is how the audit knows that the motion is right. */
  get energy() { const [a, b, u, v] = this.state, l = this.length; return l * l * (u * u + v * v / 2 + u * v * Math.cos(a - b)) - G * l * (2 * Math.cos(a) + Math.cos(b)); }
}

/** A uniform bar that swings about its upper end: I = ml²/3, and its centre hangs half a length below the pivot. */
export class PhysicalPendulum {
  readonly length: number; angle: number; speed = 0;
  constructor(length: number, angle: number) { this.length = length; this.angle = angle; }
  step(dt: number) { const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (let i = 0; i < n; i++) { this.speed -= ((1.5 * G) / this.length) * Math.sin(this.angle) * h; this.angle += this.speed * h; } }
}
