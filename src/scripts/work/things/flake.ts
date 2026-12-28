import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry } from "three";
import type { Thing } from "./kit";
import { part } from "./kit";

const D = 0.42;
/** The first thing on the page is himself, sitting on a flake of the sheet he ran on in the film. */
export function flake(): Thing {
  const group = new Group(), at: { x: number; y: number; z: number; r: number; mo: boolean; late: number }[] = [];
  for (let l = 0; l < 2; l++) { const n = l ? 4 : 5; for (let j = 0; j < n; j++) for (let i = 0; i <= (n - 1 - j) * 1.5; i++) { const x = (i - (n - 1 - j) * 0.75) * D * 0.9, z = (l ? -0.03 : 0.62) - j * D * 0.78; at.push({ x, y: l ? 0.275 : -0.06, z, r: 0.189, mo: (i + j) % 2 === 0, late: (Math.abs(x) + j * 0.3) / 5 }); } }
  const balls = new InstancedMesh(new SphereGeometry(1, 28, 20), new MeshStandardMaterial({ roughness: 0.34, metalness: 0.05, envMapIntensity: 1.2 }), at.length), m = new Matrix4(), c = new Color();
  at.forEach((a, i) => balls.setColorAt(i, c.set(a.mo ? "#8f9ba1" : "#f3f6f7"))); balls.castShadow = balls.receiveShadow = true; group.add(balls);
  return {
    group, frame: [-1.41, 1.42, -0.64, 1.61],
    update(time, on) { at.forEach((a, i) => { const k = part(on, a.late * 0.5, a.late * 0.5 + 0.35), r = a.r * k + 0.0001; balls.setMatrixAt(i, m.makeScale(r, r, r).setPosition(a.x, a.y - (1 - k) * 0.5 + 0.012 * Math.sin(time * 1.1 + a.x * 2 + a.z * 1.4) * (a.y < 0 ? 1 : 0), a.z)); }); balls.instanceMatrix.needsUpdate = true; },
  };
}
