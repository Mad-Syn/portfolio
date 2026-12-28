import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { cycle } from "../../../lib/voltammetry";
import { CYAN, matte, part, slab, solid, type Thing } from "./kit";

/** A test strip with one drop on it, and the current that answers when the voltage goes up and comes back. */
export function electrode(): Thing {
  const group = new Group(), strip = solid(new Mesh(slab(4.3, 1.45, 0.10, 0.12, 0.014), matte("#eef2f3", 0.6))); strip.rotation.x = -Math.PI / 2; strip.position.y = 0.05; group.add(strip);
  const track = (x: number, z: number, w: number, d: number) => { const t = new Mesh(slab(w, d, 0.02, Math.min(w, d) / 2, 0.003), matte("#2a3135", 0.3, 0.6)); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.105, z); t.receiveShadow = true; group.add(t); };
  track(0.55, 0, 3.0, 0.16); track(0.75, 0.42, 2.6, 0.13); track(0.75, -0.42, 2.6, 0.13);
  const pad = solid(new Mesh(new CylinderGeometry(0.40, 0.40, 0.03, 48), matte("#c9d2d6", 0.22, 0.9))); pad.position.set(-1.28, 0.115, 0); group.add(pad);
  const drop = new Mesh(new SphereGeometry(0.60, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new MeshPhysicalMaterial({ color: "#bfeaf5", transparent: true, opacity: 0.42, roughness: 0.04, clearcoat: 1, metalness: 0 })); drop.scale.y = 0.55; drop.position.set(-1.28, 0.10, 0); group.add(drop);
  const points = cycle(600).filter((_, i) => i % 6 === 0 && i > 6).map(([v, c]) => new Vector3(v * 1.75, 1.55 + c * 0.72, 0)), tube = solid(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 420, 0.034, 10), matte(CYAN, 0.35))); tube.position.z = -0.15; group.add(tube);
  const total = tube.geometry.index!.count, bead = solid(new Mesh(new SphereGeometry(0.085, 24, 16), matte("#15191c", 0.3))); group.add(bead);
  group.rotation.y = -0.32;
  return { group, frame: [-2.23, 2.24, -0.38, 2.30], update(time, on) { tube.geometry.setDrawRange(0, Math.floor((total * part(on, 0.05, 0.9)) / 60) * 60); const p = points[Math.floor((((time * 0.10) % 1) + 1) % 1 * (points.length - 1))]; bead.position.set(p.x, p.y, -0.15); bead.scale.setScalar(on > 0.95 ? 1 : 0.001); drop.scale.y = 0.55 + 0.012 * Math.sin(time * 2); } };
}
