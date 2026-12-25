import { BufferAttribute, BufferGeometry, type Camera, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, RedFormat, RepeatWrapping, Scene, ShaderMaterial, type ShaderMaterialParameters, type WebGLRenderer } from "three";
import { FULLSCREEN } from "./shaders";

/** One triangle over the whole viewport: every full-screen shader on the page goes through here. */
export class ScreenPass {
  readonly material: ShaderMaterial;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  constructor(params: ShaderMaterialParameters) {
    this.material = new ShaderMaterial({ vertexShader: FULLSCREEN, depthTest: false, depthWrite: false, toneMapped: false, ...params });
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }
  render(renderer: WebGLRenderer) { renderer.render(this.scene, this.camera); }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

/** Hands the thread back to the browser between heavy setup steps, so input and scrolling stay responsive. */
export const pause = () => new Promise<void>((done) => { setTimeout(done); });
/** Off the main thread where the driver can, in one go where it cannot. */
export const compile = async (r: WebGLRenderer, scene: Scene, camera: Camera) => void (r.extensions.has("KHR_parallel_shader_compile") ? await r.compileAsync(scene, camera) : r.compile(scene, camera));
export const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent damping. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));

/** The fine cells of the engine's noise as a tiling grey texture: the grain of every stone on the page. */
export function grainTexture(sky: Uint8Array, size: number) {
  const t = new DataTexture(Uint8Array.from({ length: size * size }, (_, i) => sky[i * 4 + 1]), size, size, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
