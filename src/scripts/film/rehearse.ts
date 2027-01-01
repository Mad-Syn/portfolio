import type { Camera, InstancedMesh, Light, Mesh, MeshStandardMaterial, Object3D, Scene, ShaderMaterial, SkinnedMesh } from "three";
import type { Screen } from "./Screen";

/** A layer that nothing else uses. */
const LAYER = 31;
/** Two things with the same key are the same work for the graphics card, apart from their size. */
function kind(o: Mesh) {
  const paint = [o.material].flat().map((m) => { const { map, emissiveMap } = m as MeshStandardMaterial; return [m.type, m.side, m.transparent, m.blending, m.vertexColors, m.alphaToCoverage, map?.uuid, emissiveMap?.uuid, (m as ShaderMaterial).isShaderMaterial ? m.uuid : m.customProgramCacheKey()].join(); }).join(";");
  return [o.type, (o as SkinnedMesh).isSkinnedMesh, (o as InstancedMesh).isInstancedMesh, !!(o as InstancedMesh).instanceColor, o.castShadow, o.receiveShadow, !!o.customDepthMaterial, !!o.morphTargetInfluences?.length, Object.keys(o.geometry.attributes).sort().join(), paint].join("|");
}
/**
 * The first time something is drawn the graphics card has to get ready for it, and that takes as long as several frames. So one of each
 * kind is drawn beforehand, on a single pixel that the real picture then covers: one per frame, and none right after a frame that was late.
 */
export function rehearse(screen: Screen, scene: Scene, lens: Camera, /** Something that came later: then every part of it, because its shapes have to be sent, too. */ late?: Object3D) {
  const seen = new Set<string>(), waiting: Mesh[] = [], eye = lens.clone(); eye.layers.set(LAYER);
  if (late) scene.traverse((o) => { if ((o as Light).isLight) o.layers.enable(LAYER); });
  (late ?? scene).traverse((o) => {
    if ((o as Light).isLight) return void o.layers.enable(LAYER);
    if (!(o as Mesh).material) return;
    const k = late ? o.uuid : kind(o as Mesh); if (!seen.has(k)) { seen.add(k); waiting.push(o as Mesh); }
  });
  let patience = 4;
  /** Call it inside a frame, before the real picture is drawn, with the seconds since the last one. True when there is nothing left to do. */
  return (dt: number) => {
    if (dt > 0.024 && patience-- > 0) return false;
    patience = 4;
    const o = waiting.shift(); if (!o) return true;
    const culled = o.frustumCulled, hidden: Object3D[] = []; o.frustumCulled = false; o.layers.enable(LAYER);
    for (let p: Object3D | null = o; p && p !== scene; p = p.parent) if (!p.visible) { hidden.push(p); p.visible = true; }
    screen.rehearse(scene, eye);
    o.frustumCulled = culled; o.layers.disable(LAYER); for (const p of hidden) p.visible = false;
    return !waiting.length;
  };
}
