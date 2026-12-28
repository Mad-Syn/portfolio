import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Chalk } from "./chalk";
import { DoublePendulum, PhysicalPendulum } from "./pendulum";
import { weld } from "./fuse";
import { shadows } from "./world";

/** The writing surface in metres, its middle above the floor, and how far away the board waits before it rolls in. */
const W = 3.2, H = 1.45, UP = 1.52, AWAY = 11, WHEEL = 0.055, TRAIL = 120, CHALK = "#eef4f5", BLUE = "#5cc4dd";
const smooth = (t: number) => t * t * (3 - 2 * t), clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** A blackboard on wheels: his notes on the double pendulum, and next to them two pendulums that swing by the equations in the notes. */
export class Board {
  readonly group = new Group();
  private wheels: Mesh[] = []; private rolling = new Group();
  private notes: Mesh; private live = new Group();
  private double = new DoublePendulum(0.285, [1.95, 2.5, 0, 0]); private bar = new PhysicalPendulum(0.54, 0.55);
  private arms: Mesh[] = []; private bobs: Mesh[] = []; private plate = new Group();
  private trail: Mesh; private track: [number, number][] = [];
  /** Where the double pendulum and the bar hang, from the middle of the board. */
  private static A = [0.36, 0.05] as const; private static B = [1.21, 0.42] as const;

  constructor() {
    const face = new MeshStandardMaterial({ color: "#15191c", roughness: 0.92, metalness: 0 }), frame = new MeshStandardMaterial({ color: "#cdd6d9", roughness: 0.38, metalness: 0.35 }), rubber = new MeshStandardMaterial({ color: "#22282c", roughness: 0.7 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m = frame, r = 0.014) => { const b = new Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); b.position.set(x, y, z); this.rolling.add(b); return b; };
    box(W, H, 0.03, 0, UP, 0, face, 0.004);
    for (const s of [-1, 1]) { box(W + 0.08, 0.045, 0.055, 0, UP + s * (H / 2 + 0.018), 0); box(0.045, H + 0.08, 0.055, s * (W / 2 + 0.018), UP, 0); box(0.045, UP + H / 2, 0.04, s * (W / 2 - 0.16), (UP + H / 2) / 2 + 0.09, -0.05); box(0.05, 0.045, 0.72, s * (W / 2 - 0.16), 0.13, -0.05); }
    box(W - 0.32, 0.035, 0.035, 0, 0.42, -0.05); box(W * 0.5, 0.02, 0.09, 0, UP - H / 2 - 0.02, 0.06);
    const sticks = { [CHALK]: new MeshStandardMaterial({ color: CHALK, roughness: 1 }), [BLUE]: new MeshStandardMaterial({ color: BLUE, roughness: 1 }) };
    for (const [x, c] of [[-0.3, CHALK], [-0.18, CHALK], [0.22, BLUE]] as const) { const stick = new Mesh(new CylinderGeometry(0.008, 0.008, 0.08, 10), sticks[c]); stick.rotation.z = Math.PI / 2; stick.position.set(x, UP - H / 2, 0.065); this.rolling.add(stick); }
    for (const sx of [-1, 1]) for (const z of [-0.36, 0.26]) { const w = new Mesh(new TorusGeometry(WHEEL - 0.018, 0.018, 10, 22), rubber), hub = new Mesh(new CylinderGeometry(0.03, 0.03, 0.03, 14), frame), dot = new Mesh(new CylinderGeometry(0.006, 0.006, 0.034, 8), rubber); hub.rotation.x = Math.PI / 2; dot.rotation.x = Math.PI / 2; dot.position.set(0.018, 0, 0); const at = [sx * (W / 2 - 0.16), WHEEL, z] as const, turning = new Group(); turning.add(w, dot); const [wheel] = weld(turning, [w, dot]); wheel.position.set(...at); this.wheels.push(wheel); hub.position.set(...at); this.rolling.add(hub); }
    // The hub looks the same however far it has turned, so it may stay with the frame.
    weld(this.rolling, [...this.rolling.children] as Mesh[]); this.rolling.add(...this.wheels);
    shadows(this.rolling);
    const sheet = new Group(); sheet.position.set(0, UP, 0.0165); this.rolling.add(sheet);

    // What he writes. Both rods are as long as each other and both masses equal, as in pendulum.ts.
    const c = new Chalk(), left = -W / 2 + 0.13, s = 0.125;
    c.write("L = K - V", left, 0.44, s * 1.12); c.write("K = mℓ^2(θ'_1^2 + hθ'_2^2", left, 0.13, s); c.write("+ θ'_1θ'_2 cos Δ)", left + 0.30, -0.14, s); c.write("V = -mgℓ(2 cos θ_1 + cos θ_2)", left, -0.45, s * 0.86);
    // Two supports to hang them from.
    for (const [x, y, w] of [[Board.A[0], Board.A[1], 0], [Board.B[0], Board.B[1], 0.17]] as const) if (w) { c.line([[x - w, y + 0.03], [x + w, y + 0.03]]); for (let i = 0; i < 6; i++) c.line([[x - w + i * 0.06, y + 0.03], [x - w + 0.045 + i * 0.06, y + 0.085]], 0.008); }
    const r = c.write("T ~ 2π", 0.70, -0.57, s * 0.86) + 0.005, root = [[r, -0.522], [r + 0.022, -0.510], [r + 0.042, -0.595], [r + 0.075, -0.435], [r + 0.46, -0.432]] as const; for (let i = 1; i < root.length; i++) c.line([root[i - 1], root[i]], 0.011); c.write("I/mgd", r + 0.095, -0.565, s * 0.82, 0.011);
    this.notes = c.mesh(CHALK); this.notes.renderOrder = 3; sheet.add(this.notes, this.live);

    const chalk = new MeshBasicMaterial({ color: CHALK, toneMapped: false, transparent: true }), blue = new MeshBasicMaterial({ color: BLUE, toneMapped: false, transparent: true });
    const flat = (g: BufferGeometry, m: MeshBasicMaterial, z: number, to: Group = this.live) => { const o = new Mesh(g, m); o.position.z = z; o.renderOrder = 4; to.add(o); return o; };
    for (let i = 0; i < 2; i++) { const g = new PlaneGeometry(0.013, this.double.length); g.translate(0, -this.double.length / 2, 0); this.arms.push(flat(g, chalk, 0.001)); }
    flat(new CircleGeometry(0.014, 18), chalk, 0.002).position.set(...Board.A, 0.002);
    this.bobs = [flat(new CircleGeometry(0.036, 28), chalk, 0.002), flat(new CircleGeometry(0.036, 28), blue, 0.0025)];
    // The bar: an outline, its pivot, and the centre of mass that the notes call d away from it.
    const l = this.bar.length, w = 0.052, edge = (x: number, y: number, a: number, b: number) => { const g = new PlaneGeometry(a, b); g.translate(x, y, 0); flat(g, chalk, 0.001, this.plate); };
    edge(-w, -l / 2 + 0.02, 0.011, l); edge(w, -l / 2 + 0.02, 0.011, l); edge(0, 0.02, 2 * w + 0.011, 0.011); edge(0, 0.02 - l, 2 * w + 0.011, 0.011);
    flat(new CircleGeometry(0.013, 18), chalk, 0.002, this.plate); flat(new RingGeometry(0.018, 0.027, 26), blue, 0.002, this.plate).position.set(0, -l / 2, 0.002); flat(new CircleGeometry(0.008, 14), blue, 0.002, this.plate).position.set(0, -l / 2, 0.002);
    weld(this.plate, [...this.plate.children] as Mesh[]);
    this.plate.position.set(...Board.B, 0); this.live.add(this.plate);

    const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(TRAIL * 6), 3)), age = new Float32Array(TRAIL * 2), index: number[] = [];
    for (let i = 0; i < TRAIL; i++) { age[i * 2] = age[i * 2 + 1] = i / (TRAIL - 1); if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    g.setAttribute("aAge", new BufferAttribute(age, 1)).setIndex(index);
    this.trail = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uShow: { value: 0 } }, vertexShader: "attribute float aAge; varying float vAge; void main() { vAge = aAge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uShow; varying float vAge; void main() { gl_FragColor = vec4(0.108, 0.552, 0.723, vAge * vAge * 0.85 * uShow);\n#include <colorspace_fragment>\n}" }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 3; this.live.add(this.trail);
    this.group.add(this.rolling);
    this.place();
  }

  private tips() { const l = this.double.length, [a, b] = this.double.state, x1 = Board.A[0] + l * Math.sin(a), y1 = Board.A[1] - l * Math.cos(a); return [x1, y1, x1 + l * Math.sin(b), y1 - l * Math.cos(b)] as const; }
  private place() {
    const [x1, y1, x2, y2] = this.tips(), [a, b] = this.double.state;
    this.arms[0].position.set(...Board.A, 0.001); this.arms[0].rotation.z = a; this.arms[1].position.set(x1, y1, 0.001); this.arms[1].rotation.z = b;
    this.bobs[0].position.set(x1, y1, 0.002); this.bobs[1].position.set(x2, y2, 0.0025); this.plate.rotation.z = this.bar.angle;
  }

  /** `rolled` 0 waits out of the picture, 1 stands; `drawn` is how much is written; `swing` lets the pendulums go. */
  update(dt: number, rolled: number, drawn: number, swing: number) {
    const k = 1 - (1 - rolled) ** 3, x = (1 - k) * AWAY;
    this.rolling.visible = rolled > 0.001;
    this.rolling.position.x = x; this.rolling.rotation.z = -0.02 * Math.sin(Math.PI * clamp01((rolled - 0.72) / 0.28)) * (1 - rolled) * 3;
    for (const w of this.wheels) w.rotation.z = -x / WHEEL;
    (this.notes.material as ShaderMaterial).uniforms.uDrawn.value = drawn;
    const seen = smooth(clamp01((drawn - 0.72) / 0.28)); this.live.visible = seen > 0.001;
    for (const o of [this.arms[0], this.bobs[1]]) (o.material as MeshBasicMaterial).opacity = seen;
    if (!this.live.visible) return;
    if (swing > 0 && dt > 0) {
      // A little slower than on earth, so the eye can follow. They keep the pace of the clock, not of a hurrying stage.
      const t = Math.min(dt, 0.05) * 0.62 * swing; this.double.step(t); this.bar.step(t); this.place();
      const [, , x2, y2] = this.tips(), last = this.track[this.track.length - 1];
      if (!last || Math.hypot(x2 - last[0], y2 - last[1]) > 0.011) { this.track.push([x2, y2]); if (this.track.length > TRAIL) this.track.shift(); }
      const p = this.trail.geometry.attributes.position as BufferAttribute, from = TRAIL - this.track.length;
      for (let i = 0; i < TRAIL; i++) {
        const j = Math.max(0, i - from), a = this.track[Math.max(0, j - 1)], b = this.track[Math.min(this.track.length - 1, j + 1)], [cx, cy] = i === TRAIL - 1 ? [x2, y2] : this.track[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * 0.0055, ny = ((b[0] - a[0]) / l) * 0.0055;
        p.setXYZ(i * 2, cx + nx, cy + ny, 0); p.setXYZ(i * 2 + 1, cx - nx, cy - ny, 0);
      }
      p.needsUpdate = true;
    }
    (this.trail.material as ShaderMaterial).uniforms.uShow.value = swing * seen;
  }
}
