import { Box2, BufferAttribute, BufferGeometry, Color, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, type WebGLRenderer } from "three";
import { asset } from "../../lib/asset";

interface Part { box: [number, number, number, number]; grid?: [number, number, number] }
export interface Shot { from: number[]; at: number[]; mm: number; size: [number, number]; parts: Record<string, Part> }
export type Look = "wide" | "tall";
const DIR = "media/nusantara/film/";
/** The far wall of each set, where the floor ends and the plinth stands. */
const WALL: Record<string, number> = { awal: -21, sandi: -26, dekat: -26, masuk: -26, kota: -14, rak: -1.6, mos2: -26, brin: -9, pimnas: -8, rektorat: -13, temu: -21 };

let book: Promise<Record<string, Shot>> | null = null;
export const loadBook = () => (book ??= fetch(asset(`${DIR}film.json`)).then((r) => r.json()));

/** Decoded away from the main thread, so a picture that arrives never costs the film a frame. */
export async function picture(path: string, mips = true) {
  const blob = await (await fetch(asset(path))).blob(), t = new Texture(await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" }) as unknown as HTMLImageElement);
  t.flipY = false; t.colorSpace = SRGBColorSpace; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.magFilter = LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Sends a picture to the graphics card in strips, one in each frame: a whole one at once would hold the film up for three frames. */
export async function send(r: WebGLRenderer, t: Texture, breathe: () => Promise<void>) {
  const all = t.image as unknown as ImageBitmap, { width, height } = all; if (width * height < 7e5) { r.initTexture(t); await breathe(); return; }
  // The strips are read out of the one picture. Cutting it up with createImageBitmap gives the wrong rows in Firefox when the picture was turned upside down.
  const mips = t.generateMipmaps, rows = Math.ceil(6e5 / width), at = new Vector2(), part = new Box2(), whole = new Texture(t.image as HTMLImageElement); whole.colorSpace = t.colorSpace; whole.flipY = false; t.source.dataReady = false; r.initTexture(t); await breathe();
  for (let y = 0; y < height; y += rows) { const end = Math.min(height, y + rows); part.min.set(0, y); part.max.set(width, end); t.generateMipmaps = mips && end === height; r.copyTextureToTexture(whole, t, part, at.set(0, y)); await breathe(); }
  t.generateMipmaps = mips; t.source.dataReady = true;
}

/** One set of the film: photographs of its parts, each given back its depth, and the floor laid flat again. */
export class SetPiece {
  readonly group = new Group(); readonly parts: Record<string, Mesh> = {}; readonly eye: PerspectiveCamera; private textures: Texture[] = [];
  private constructor(readonly name: string, readonly look: Look, readonly shot: Shot) {
    this.eye = new PerspectiveCamera((2 * Math.atan(12 / shot.mm) * 180) / Math.PI, shot.size[0] / shot.size[1], 0.05, 400); this.eye.position.set(...(shot.from as [number, number, number])); this.eye.lookAt(...(shot.at as [number, number, number])); this.eye.updateMatrixWorld(); this.group.visible = false;
  }
  static async load(name: string, look: Look) {
    const shot = (await loadBook())[`${name}-${look}`], names = Object.keys(shot.parts), set = new SetPiece(name, look, shot);
    const [deep, ...maps] = await Promise.all([fetch(asset(`${DIR}${name}-${look}.bin`)).then((r) => r.arrayBuffer()), ...names.map((n) => picture(`${DIR}${name}-${look}-${n}.webp`))]);
    const far = new Uint16Array(deep); let order = 20;
    names.forEach((n, i) => { const m = n === "floor" ? set.floor(shot.parts[n], maps[i]) : set.relief(shot.parts[n], maps[i], far); m.renderOrder = n === "floor" ? 10 : order++; m.frustumCulled = false; set.parts[n] = m; set.textures.push(maps[i]); set.group.add(m); });
    return set;
  }
    async warm(r: WebGLRenderer, breathe: () => Promise<void>) { for (const t of this.textures) await send(r, t, breathe); }
  dispose() { this.group.removeFromParent(); for (const m of Object.values(this.parts)) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } for (const t of this.textures) { (t.image as ImageBitmap).close?.(); t.dispose(); } }

  private relief({ box: [l, t, r, b], grid }: Part, map: Texture, far: Uint16Array) {
    const [gw, gh, at] = grid!, n = (gw + 1) * (gh + 1), p = new Float32Array(n * 3), uv = new Float32Array(n * 2), index: number[] = [], v = new Vector3(), e = this.eye.position;
    for (let j = 0, k = 0; j <= gh; j++) for (let i = 0; i <= gw; i++, k++) {
      const x = l + ((r - l) * i) / gw, y = t + ((b - t) * j) / gh; v.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(this.eye).sub(e).normalize().multiplyScalar(far[at + k] / 1000).add(e);
      p.set([v.x, v.y, v.z], k * 3); uv.set([i / gw, 1 - j / gh], k * 2); if (i < gw && j < gh) index.push(k, k + gw + 1, k + gw + 2, k, k + gw + 2, k + 1);
    }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(index);
    return new Mesh(g, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  }
  private floor({ box }: Part, map: Texture) {
    const z1 = WALL[this.name], g = new BufferGeometry(), at: number[] = [], index: number[] = [], rows = [26, 14, 8, 4, 1, -2, -5, -9, -14, -20, -26].filter((z) => z > z1); rows.push(z1);
    const line = (y: number, z: number) => { for (let i = 0; i <= 16; i++) at.push((i / 16 - 0.5) * 120, y, z); }; rows.forEach((z) => line(0, z)); line(0.62, z1);
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < 16; i++) { const k = j * 17 + i; index.push(k, k + 1, k + 18, k, k + 18, k + 17); }
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
    return new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uMap: { value: map }, uEye: { value: new Matrix4().multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse) }, uBox: { value: new Vector4(...box) } },
      vertexShader: "uniform mat4 uEye; varying vec4 vSeen; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vSeen = uEye * w; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "uniform sampler2D uMap; uniform vec4 uBox; varying vec4 vSeen; void main() { vec2 p = vSeen.xy / vSeen.w * vec2(0.5, -0.5) + 0.5, q = (p - uBox.xy) / (uBox.zw - uBox.xy); if (vSeen.w < 0.0 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0) discard; gl_FragColor = texture2D(uMap, vec2(q.x, 1.0 - min(q.y, 0.998)));\n#include <colorspace_fragment>\n}" }));
  }
}
export const paper = new Color("#f3e9d6");
