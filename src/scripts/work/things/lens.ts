import { BufferAttribute, BufferGeometry, Group, LineBasicMaterial, LineSegments, Mesh, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry, Vector3, Quaternion } from "three";
import { CYAN, matte, part, solid, type Thing } from "./kit";

/** Mass bends space, and the light of galaxies behind it bends with it. */
export function lens(): Thing {
  const group = new Group(), N = 34, R = 2.55, K = 84, seg = new Float32Array(N * K * 2 * 2 * 3), g = new BufferGeometry().setAttribute("position", new BufferAttribute(seg, 3)), net = new LineSegments(g, new LineBasicMaterial({ color: "#7e8d94", transparent: true, opacity: 0.85 }));
  const mass = solid(new Mesh(new SphereGeometry(0.46, 48, 32), matte("#15191c", 0.16, 0.6))); group.add(net, mass);
  const G = 90, m = new Matrix4(), q = new Quaternion(), v = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), stars = new InstancedMesh(new SphereGeometry(1, 14, 10), new MeshStandardMaterial({ color: CYAN, roughness: 0.4, emissive: CYAN, emissiveIntensity: 0.25 }), G), rand = (i: number) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); }; stars.castShadow = true; group.add(stars);
  const deep = (r: number, k: number) => 1.30 - k * 1.15 / (0.55 + r * r * 1.5); let was = -1;
  return { group, frame: [-2.62, 2.61, -0.79, 1.62], update(time, on) {
    const k = part(on, 0.05, 0.8); mass.position.y = deep(0, k) + 0.44; mass.rotation.y = time * 0.2; group.rotation.y = 0.3 + 0.04 * Math.sin(time * 0.3);
    if (Math.abs(k - was) < 1e-4) return; was = k; let n = 0;
    for (const flip of [0, 1]) for (let i = 0; i < N; i++) { const a = (i / (N - 1) * 2 - 1) * R; for (let j = 0; j < K; j++) for (const e of [j, j + 1]) { const b = (e / K * 2 - 1) * R, x = flip ? b : a, z = flip ? a : b, r = Math.hypot(x, z), inside = r < R; seg[n++] = inside ? x : (x / r) * R; seg[n++] = deep(Math.min(r, R), k); seg[n++] = inside ? z : (z / r) * R; } }
    g.attributes.position.needsUpdate = true;
    for (let i = 0; i < G; i++) { const a = rand(i) * 6.283, r = 0.75 + rand(i + 99) * 1.7, pull = (k * 0.9) / (0.4 + r * r), b = 0.030 + 0.018 * rand(i + 7); q.setFromAxisAngle(up, -a); stars.setMatrixAt(i, m.compose(v.set(Math.cos(a) * r, deep(r, k) + 0.05, Math.sin(a) * r), q, s.set(b * (1 - 0.35 * Math.min(1, pull)), b * 0.8, b * (1 + 3.2 * pull)))); } stars.instanceMatrix.needsUpdate = true;
  } };
}
