import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { weld } from "../../film/fuse";
import { CYAN, matte, part, slab, solid, type Thing } from "./kit";

const N = 9, CELL = 0.52, ROAD = 0.17;
/** Surabaya as an architect's model: white blocks, traffic as points of light, cameras over the crossings. */
export function city(): Thing {
  const group = new Group(), turn = new Group(), rand = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); }, half = (N * CELL) / 2, m = new Matrix4(), q = new Quaternion(), v = new Vector3(), s = new Vector3();
  const base = solid(new Mesh(slab(N * CELL + 0.5, N * CELL + 0.5, 0.12, 0.22, 0.02), matte("#b4c0c5", 0.85))); base.rotation.x = -Math.PI / 2; base.position.y = 0.06;
  const lots: [number, number, number, number, number][] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const d = Math.hypot(i - 5.2, j - 3.4), k = i * 31 + j * 7, tall = Math.max(0.10, 0.95 * Math.exp(-d * d * 0.13) + 0.26 * rand(k)); if (rand(k + 5) < 0.09) continue; const x = -half + (i + 0.5) * CELL, z = -half + (j + 0.5) * CELL, w = CELL - ROAD; if (rand(k + 9) < 0.4) { lots.push([x - w / 4, z, w / 2 - 0.02, w, tall], [x + w / 4, z, w / 2 - 0.02, w, tall * (0.5 + 0.5 * rand(k + 3))]); } else lots.push([x, z, w, w, tall]); }
  const blocks = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), matte("#e4eaec", 0.72), lots.length); blocks.castShadow = blocks.receiveShadow = true;
  const cars = new InstancedMesh(new BoxGeometry(0.095, 0.045, 0.05), new MeshBasicMaterial({ color: new Color("#1f9ab8"), toneMapped: false }), 120);
  const eyes: Mesh[] = [], poles = new Group(), glow = new MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.24, side: DoubleSide, depthWrite: false });
  for (const [i, j] of [[2, 2], [6, 3], [4, 6], [7, 7], [2, 7], [5, 1]]) { const x = -half + i * CELL, z = -half + j * CELL, stick = solid(new Mesh(new CylinderGeometry(0.012, 0.012, 0.86, 10), matte("#15181b", 0.4))); stick.position.set(x, 0.55, z); const head = solid(new Mesh(new BoxGeometry(0.10, 0.055, 0.055), matte("#15181b", 0.4))); head.position.set(x, 0.99, z); const beam = new Mesh(new ConeGeometry(0.30, 0.82, 32, 1, true), glow); beam.position.set(x, 0.55, z); poles.add(stick, head); turn.add(beam); eyes.push(beam); }
  weld(poles, [...poles.children] as Mesh[]); turn.add(poles);
  // A report comes in, and the way to it lights up street by street.
  const way: [number, number][] = [[1, 8], [1, 6], [3, 6], [3, 4], [6, 4], [6, 2], [8, 2]], legs = way.slice(1).map(([i, j], n) => { const [a, b] = way[n], x0 = -half + a * CELL, z0 = -half + b * CELL, x1 = -half + i * CELL, z1 = -half + j * CELL, long = Math.hypot(x1 - x0, z1 - z0) + 0.055, leg = new Mesh(new BoxGeometry(1, 0.02, 0.055).translate(0.5, 0, 0), new MeshBasicMaterial({ color: new Color("#22b3d6"), toneMapped: false })); leg.position.set(x0, 0.136, z0); leg.rotation.y = -Math.atan2(z1 - z0, x1 - x0); leg.userData.long = long; turn.add(leg); return leg; });
  const goal = solid(new Mesh(new ConeGeometry(0.11, 0.34, 24).rotateX(Math.PI).translate(0, 0.17, 0), new MeshBasicMaterial({ color: CYAN, toneMapped: false }))); goal.position.set(-half + 8 * CELL, 0.16, -half + 2 * CELL); turn.add(goal);
  turn.scale.setScalar(0.80); turn.add(base, blocks, cars); group.add(turn);
  return {
    group, frame: [-2.76, 2.64, -1.05, 2.53],
    update(time, on) {
      turn.rotation.set(0.50, -0.62 + 0.10 * Math.sin(time * 0.18) + on * 0.10, 0); turn.position.y = 0.92 + 0.02 * Math.sin(time * 0.9);
      lots.forEach(([x, z, w, d, h], i) => { const up = part(on, 0.02 + 0.34 * rand(i + 77), 0.40 + 0.34 * rand(i + 77)); blocks.setMatrixAt(i, m.compose(v.set(x, 0.12, z), q.identity(), s.set(w, Math.max(0.012, h * up), d))); }); blocks.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 120; i++) { const lane = i % N, along = ((rand(i) + time * (0.030 + 0.03 * rand(i + 40)) * (i % 2 ? 1 : -1)) % 1 + 1) % 1, p = -half + along * N * CELL, k = -half + lane * CELL + (i % 2 ? 0.03 : -0.03), across = i % 4 < 2; q.setFromAxisAngle(v.set(0, 1, 0), across ? 0 : Math.PI / 2); cars.setMatrixAt(i, m.compose(v.set(across ? p : k, 0.142, across ? k : p), q, s.setScalar(lane === 0 ? 0.001 : part(on, 0.5, 0.8) + 0.001))); } cars.instanceMatrix.needsUpdate = true;
      legs.forEach((l, i) => { l.scale.x = Math.max(0.0001, l.userData.long * part(on, 0.50 + i * 0.075, 0.60 + i * 0.075)); });
      const here = part(on, 0.92, 1); goal.scale.setScalar(Math.max(0.0001, here)); goal.position.y = 0.17 + 0.05 * Math.abs(Math.sin(time * 2.4));
      eyes.forEach((e, i) => { e.scale.setScalar(Math.max(0.001, part(on, 0.55 + i * 0.05, 0.85 + i * 0.02))); });
    },
  };
}
