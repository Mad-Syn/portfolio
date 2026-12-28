import { CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry } from "three";
import { weld } from "../../film/fuse";
import { CYAN, matte, part, slab, solid, type Thing } from "./kit";

/** A fuel cell taken apart: plate, electrode, the keratin membrane, electrode, plate. Only protons go through the middle. */
export function cell(): Thing {
  const group = new Group(), all = new Group(), sheet = (x: number, d: number, m: MeshStandardMaterial, s = 1.9) => { const g = new Mesh(slab(s, s, d, 0.09, 0.012), m); g.rotation.y = Math.PI / 2; g.userData.x = x; all.add(solid(g)); return g; };
  const dark = matte("#262d31", 0.34, 0.5), grey = matte("#aebac0", 0.8), film = new MeshPhysicalMaterial({ color: CYAN, roughness: 0.18, transparent: true, opacity: 0.62, clearcoat: 1 });
  const parts = [sheet(-1.75, 0.20, dark, 2.0), sheet(-0.88, 0.09, grey), sheet(0, 0.045, film), sheet(0.88, 0.09, grey), sheet(1.75, 0.20, dark, 2.0)];
  for (const s of [-1, 1]) { const side = new Group(), bolts = [[0.8, 0.8], [0.8, -0.8], [-0.8, 0.8], [-0.8, -0.8]].map(([y, z]) => { const bolt = solid(new Mesh(new CylinderGeometry(0.055, 0.055, 0.12, 20), matte("#d3dbde", 0.25, 0.9))); bolt.rotation.z = Math.PI / 2; bolt.position.set(0, y, z); side.add(bolt); return bolt; }), [four] = weld(side, bolts); four.userData = { s }; all.add(four); }
  const N = 26, m = new Matrix4(), protons = new InstancedMesh(new SphereGeometry(0.052, 16, 12), new MeshStandardMaterial({ color: "#20b4db", roughness: 0.25, emissive: CYAN, emissiveIntensity: 0.5 }), N); protons.castShadow = true; all.add(protons);
  all.position.y = 1.10; all.rotation.y = -0.62; group.add(all); const rand = (i: number) => { const s = Math.sin(i * 78.23) * 43758.5; return s - Math.floor(s); };
  return { group, frame: [-2.10, 2.19, -0.43, 2.31], update(time, on) { const apart = 0.18 + 0.82 * part(on, 0, 0.7); for (const p of parts) p.position.x = p.userData.x * apart; for (const b of all.children) if (b.userData.s) b.position.x = b.userData.s * (1.75 * apart + 0.14); for (let i = 0; i < N; i++) { const q = (rand(i) + time * 0.09) % 1, x = (-1 + 2 * q) * 1.6 * apart, r = Math.sin(q * Math.PI) ** 0.5; protons.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, (rand(i + 40) - 0.5) * 1.35, (rand(i + 80) - 0.5) * 1.35)); } protons.instanceMatrix.needsUpdate = true; } };
}
