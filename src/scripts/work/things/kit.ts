import { Color, ExtrudeGeometry, type Group, Mesh, MeshStandardMaterial, Shape } from "three";

export const CYAN = new Color("#1f9ab8");
/** One project as a thing: its outline as the lens sees it without its shadow (left, right, bottom, top) and how it moves. `on` runs from 0 to 1 once, while it takes shape. */
export interface Thing { group: Group; frame: [number, number, number, number]; update(time: number, on: number, split?: number): void }
/** A slab with rounded corners and a fine bevel, standing upright and centred. */
export function slab(w: number, h: number, d: number, r = 0.06, bevel = 0.012) {
  const s = new Shape(), x = w / 2 - bevel, y = h / 2 - bevel; r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new ExtrudeGeometry(s, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -d / 2 + bevel);
  return g;
}
const paints = new Map<string, MeshStandardMaterial>();
/** Plain paint. Everything of the same colour shares it, so nobody may change it later. */
export function matte(color: string | Color, roughness = 0.55, metalness = 0) {
  const c = new Color(color), key = [c.getHex(), roughness, metalness].join(); let m = paints.get(key);
  if (!m) paints.set(key, (m = new MeshStandardMaterial({ color: c, roughness, metalness })));
  return m;
}
export const solid = (m: Mesh) => { m.castShadow = m.receiveShadow = true; return m; };
export const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const part = (on: number, a: number, b: number) => ease((on - a) / (b - a));
