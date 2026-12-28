import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial } from "three";
import { CYAN, matte, part, slab, solid, type Thing } from "./kit";

/** A nanowire on its chip, held by two superconducting contacts, and the state that is caught in the gap between them. */
export function wire(): Thing {
  const group = new Group(), all = new Group(), flat = (w: number, d: number, h: number, x: number, y: number, m: MeshStandardMaterial, r = 0.05) => { const b = solid(new Mesh(slab(w, d, h, r, 0.014), m)); b.rotation.x = -Math.PI / 2; b.position.set(x, y + h / 2, 0); all.add(b); };
  flat(4.5, 2.3, 0.16, 0, 0, matte("#eef2f3", 0.6), 0.16); flat(4.1, 1.9, 0.05, 0, 0.16, matte("#cfd8dc", 0.5), 0.1);
  for (const s of [-1, 1]) { flat(1.15, 1.35, 0.36, s * 1.32, 0.21, matte("#1b2125", 0.28, 0.55)); flat(0.42, 0.42, 0.05, s * 1.62, 0.57, matte("#c9d2d6", 0.22, 0.9)); }
  const rod = solid(new Mesh(new CylinderGeometry(0.105, 0.105, 4.0, 6), matte("#aebac0", 0.3, 0.4))); rod.rotation.z = Math.PI / 2; rod.position.y = 0.33; all.add(rod);
  const N = 240, D = 0.13, pos = new Float32Array((N + 1) * 6), index: number[] = []; for (let i = 0; i < N; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(pos, 3)).setIndex(index), wave = new Mesh(g, new MeshStandardMaterial({ color: CYAN, roughness: 0.35, side: DoubleSide, emissive: CYAN, emissiveIntensity: 0.3 })); wave.position.y = 1.12; wave.castShadow = true; wave.frustumCulled = false; all.add(wave);
  all.rotation.set(0.30, -0.50, 0); group.add(all);
  // Full height between the contacts, dying away inside them.
  const hull = (x: number) => { const out = Math.max(0, Math.abs(x) - 0.72); return Math.exp(-out * 2.6); };
  return { group, frame: [-2.46, 2.49, -1.19, 1.44], update(time, on) { const k = part(on, 0.1, 0.8); for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * 3.7, y = hull(x) * Math.cos(x * 8.7) * Math.cos(time * 1.4) * 0.46 * k; pos.set([x, y, -D, x, y, D], i * 6); } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } };
}
