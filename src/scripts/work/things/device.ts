import { Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import data from "../../../data/thesis.generated.json";
import type { Thing } from "./kit";
import { part } from "./kit";

/** A ball whose faces share their corners: a fifth of the work for the graphics card. */
const ball = (detail: number) => { const g = new IcosahedronGeometry(1, detail); g.deleteAttribute("uv"); return mergeVertices(g); };
/** The device of the thesis, atom by atom: the 1920 sites of the n = 10, L = 24 junction, coloured by the density of states that
 *  was calculated on each (the only geometry whose states were kept). */
export function device(): Thing {
  const group = new Group(), tilt = new Group(), S = 5.3 / 2166, sites = data.sites as unknown as [number, number, number, number, number][];
  // In the ring an atom is a few pixels wide: eighty faces are round enough, and there are 1920 of them. Held up close they showed their corners, so there it is 320.
  const far = ball(1), near = ball(3), balls = new InstancedMesh(far, new MeshStandardMaterial({ roughness: 0.36, metalness: 0.1, envMapIntensity: 1.2 }), sites.length), m = new Matrix4(), c = new Color(), lit = new Color("#16a9cf");
  const base = { lead: [new Color("#aab6bb"), new Color("#e3e9eb")], gate: [new Color("#1d2327"), new Color("#3a4449")] };
  const lay = (split: number) => { sites.forEach(([x, y, orbitals, region], i) => { const mo = orbitals === 5, r = mo ? 0.044 : 0.034; balls.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x * S + (region === 1 ? 0 : Math.sign(x) * 0.55 * split), (mo ? 0 : i % 2 ? 0.045 : -0.045) + (region === 1 ? 0.30 * split : 0), y * S * 2.4)); }); balls.instanceMatrix.needsUpdate = true; };
  let was = 0; lay(0);
  sites.forEach(([, , orbitals, region, v], i) => {
    const mo = orbitals === 5;
    balls.setColorAt(i, c.copy(base[region === 1 ? "gate" : "lead"][mo ? 0 : 1]).lerp(lit, Math.pow(v / 99, 0.62)));
  });
  balls.castShadow = true; tilt.add(balls); group.add(tilt);
  return { group, frame: [-2.75, 2.86, -0.32, 2.11], update(time, on, split = 0) { const form = (group.parent?.scale.x ?? 0) > 0.7 ? near : far; if (balls.geometry !== form) balls.geometry = form; if (Math.abs(split - was) > 0.002) lay((was = split)); tilt.rotation.set(0.86, -0.36 + 0.05 * Math.sin(time * 0.35), 0.10); tilt.position.y = 0.95 + 0.02 * Math.sin(time * 0.8); tilt.scale.set(part(on, 0, 0.7) || 0.001, 1, 1); } };
}
