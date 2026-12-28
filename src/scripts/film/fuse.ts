import { type BufferAttribute, BufferGeometry, DoubleSide, type Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, type Object3D, SkinnedMesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Several shapes as one, so that they are drawn in one go. Every shape brings the place where it belongs. */
export function fuse(parts: readonly (readonly [BufferGeometry, Matrix4])[]) {
  const all = parts.map(([g, at]) => { const own = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(at); for (const k of Object.keys(own.attributes)) if (k !== "position" && k !== "normal") own.deleteAttribute(k); own.clearGroups(); return own; });
  const one = mergeGeometries(all); if (!one) throw new Error("These shapes do not fit together");
  all.forEach((g) => g.dispose());
  return one;
}

/** Meshes that never move against each other, as one mesh per material. They are taken out of `group`, and the new ones are put in. */
export function weld(group: Object3D, meshes: Mesh[]) {
  const by = new Map<Mesh["material"], Mesh[]>(); meshes.forEach((m) => { m.updateMatrix(); by.set(m.material, [...(by.get(m.material) ?? []), m]); });
  return [...by].map(([material, list]) => {
    const one = new Mesh(fuse(list.map((m) => [m.geometry, m.matrix] as const)), material); one.renderOrder = list[0].renderOrder; one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    list.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); group.add(one); return one;
  });
}

/** His body is eighteen meshes with eighteen materials. A shadow has no colour, so one mesh is enough for it: it is drawn into the shadow and left out of the picture. */
export function shadowOf(body: SkinnedMesh[]) {
  const plain = body.map((m) => { const g = new BufferGeometry(); for (const k of ["position", "skinIndex", "skinWeight"]) g.setAttribute(k, m.geometry.attributes[k] as BufferAttribute); return g.setIndex(m.geometry.index); });
  const g = mergeGeometries(plain); if (!g) return null;
  const one = new SkinnedMesh(g, new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false })); one.customDepthMaterial = new MeshDepthMaterial();
  one.bind(body[0].skeleton, body[0].bindMatrix); one.frustumCulled = false; one.castShadow = true;
  one.onBeforeShadow = () => { g.setDrawRange(0, Infinity); }; one.onBeforeRender = () => { g.setDrawRange(0, 0); };
  body.forEach((m) => { m.castShadow = false; });
  return one;
}
