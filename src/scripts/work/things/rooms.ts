import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Mesh, MeshStandardMaterial, BoxGeometry } from "three";
import { matte, part, solid, slab, type Thing } from "./kit";

/** Fifty rooms, all of them finished: the light is on in every one. */
export function rooms(): Thing {
  const group = new Group(), W = 10, H = 5, C = 0.44, m = new Matrix4(), c = new Color();
  const back = solid(new Mesh(slab(W * C + 0.14, H * C + 0.14, 0.06, 0.05, 0.01), matte("#23292d", 0.5))); back.position.set(0, (H * C + 0.14) / 2, -0.24); group.add(back);
  const wall = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: "#2b3236", roughness: 0.55 }), W + H + 2); let n = 0; wall.castShadow = wall.receiveShadow = true;
  for (let i = 0; i <= W; i++) wall.setMatrixAt(n++, m.makeScale(0.045, H * C + 0.045, 0.46).setPosition((i - W / 2) * C, (H * C) / 2 + 0.07, 0)); for (let j = 0; j <= H; j++) wall.setMatrixAt(n++, m.makeScale(W * C + 0.045, 0.045, 0.46).setPosition(0, j * C + 0.07, 0));
  const light = new InstancedMesh(new PlaneGeometry(C - 0.045, C - 0.045), new MeshBasicMaterial({ toneMapped: false }), W * H); for (let i = 0; i < W * H; i++) light.setMatrixAt(i, m.makeTranslation(((i % W) - (W - 1) / 2) * C, (Math.floor(i / W) + 0.5) * C + 0.07, -0.19));
  group.add(wall, light); group.rotation.y = -0.42;
  const off = new Color("#14191c"), warm = new Color("#d9f4fb"), cyan = new Color("#1f9ab8");
  return { group, frame: [-2.10, 2.34, -0.26, 2.47], update(time, on) { for (let i = 0; i < W * H; i++) { const k = part(on, (i / 50) * 0.8, (i / 50) * 0.8 + 0.14), own = Math.abs(Math.sin(i * 12.9)) ; light.setColorAt(i, c.copy(off).lerp(own > 0.62 ? cyan : warm, k * (0.93 + 0.07 * Math.sin(time * (0.7 + own) + i)))); } light.instanceColor!.needsUpdate = true; } };
}
