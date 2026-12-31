import { Color, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from "three";

/** Atoms that have come loose from the sheet he sits on. They hang in the air round him and give way to the pointer. */
export class Loose {
  readonly mesh: InstancedMesh; private readonly at: { home: Vector3; off: Vector3; r: number; seed: number }[] = []; private readonly m = new Matrix4();
  constructor(tall: boolean) {
    const n = tall ? 6 : 11, rand = (i: number) => { const s = Math.sin(i * 57.31 + 3.7) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < n; i++) {
      // On a circle round him, wider than high, and none before his face.
      const a = (i / n) * Math.PI * 2 + rand(i) * 0.5, far = 1.75 + 1.15 * rand(i + 20);
      this.at.push({ home: new Vector3(Math.cos(a) * far * (tall ? 0.72 : 0.62), /* On a tall screen the words begin right below him. */ Math.max(tall ? -0.25 : -9, 0.72 + Math.sin(a) * far * (tall ? 0.5 : 0.62)), -1.5 + 1.9 * rand(i + 40)), off: new Vector3(), r: 0.045 + 0.105 * rand(i + 60) ** 2, seed: rand(i + 80) });
    }
    this.mesh = new InstancedMesh(new SphereGeometry(1, 24, 16), new MeshStandardMaterial({ roughness: 0.34, metalness: 0.05, envMapIntensity: 1.2 }), n);
    const c = new Color(); this.at.forEach((_, i) => this.mesh.setColorAt(i, c.set(i % 5 === 1 ? "#1f9ab8" : i % 2 ? "#8f9ba1" : "#f3f6f7"))); this.mesh.frustumCulled = false;
  }
  /** `show` from 0 to 1; `x` and `y` are the pointer in the metres of the sheet he sits on. */
  update(time: number, show: number, x: number, y: number, soft: number) {
    this.mesh.visible = show > 0.004; if (!this.mesh.visible) return;
    this.at.forEach((o, i) => {
      const px = o.home.x + 0.10 * Math.sin(time * 0.31 + o.seed * 30), py = o.home.y + 0.13 * Math.sin(time * 0.43 + o.seed * 50), dx = px - x, dy = py - y, d = Math.hypot(dx, dy) + 1e-3, push = 0.62 * Math.exp(-d * d * 1.5);
      o.off.x += ((dx / d) * push - o.off.x) * soft; o.off.y += ((dy / d) * push - o.off.y) * soft;
      const k = o.r * Math.min(1, Math.max(0, show * 1.6 - o.seed * 0.6)) + 1e-5; this.mesh.setMatrixAt(i, this.m.makeScale(k, k, k).setPosition(px + o.off.x, py + o.off.y, o.home.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A soft shadow on nothing: under a thing that is held up close, and under him in the middle of the ring. */
export const underneath = () => { const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { uShow: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: "varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uShow; varying vec2 vP; void main() { float d = dot(vP, vP); gl_FragColor = vec4(0.10, 0.26, 0.32, uShow * exp(-d * 3.4) * smoothstep(1.0, 0.7, d)); }" })); m.renderOrder = -4; m.visible = false; return m; };
